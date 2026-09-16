/**
 * Unit tests for src/lib/auth-expiry.ts
 *
 * The module exports:
 *   - isIdentityEndpoint(endpoint)      -> is this 401 a dead-session signal?
 *   - storeRefreshToken(token|null)     -> persist/clear the refresh token
 *   - trySilentRefresh()                -> re-authenticate via refresh token
 *   - handleIdentity401()               -> identity 401 gate: refresh, else wipe
 *   - verifySessionOnData401()          -> verify a data-endpoint 401 against
 *                                          /user before ever logging out.
 *
 * Coverage:
 *   1. identity endpoints are recognized as session-expiry signals,
 *   2. a single data-endpoint 401 does NOT log the user out (/user returns 200),
 *   3. a genuinely dead token (identity check 401s) DOES log the user out,
 *   4. the verification is debounced (no storm from parallel dashboard 401s),
 *   5. network errors never log the user out,
 *   6. silent refresh: success replaces the token (no logout), failure or
 *      missing refresh token falls back to logout, in-flight calls are shared,
 *      and a failed refresh is cooldown-gated.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Load a FRESH module instance per test so the module-level state
// (_lastVerifyTime, _verificationInFlight, _refreshInFlight,
// _lastRefreshFailure) doesn't leak between tests.
async function loadAuthExpiry() {
  vi.resetModules();
  return await import("./auth-expiry");
}

/** Flush the fire-and-forget fetch .then/.finally chain. */
const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

let dispatchSpy: ReturnType<typeof vi.fn>;
let store: Map<string, string>;

beforeEach(() => {
  dispatchSpy = vi.fn();
  store = new Map<string, string>([["token", "test-token"]]);
  vi.stubGlobal("window", { dispatchEvent: dispatchSpy });
  vi.stubGlobal("localStorage", {
    getItem: vi.fn((k: string) => store.get(k) ?? null),
    setItem: vi.fn((k: string, v: string) => { store.set(k, v); }),
    removeItem: vi.fn((k: string) => { store.delete(k); }),
  });
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("isIdentityEndpoint", () => {
  it("returns true for identity endpoints with and without leading slashes", async () => {
    const { isIdentityEndpoint } = await loadAuthExpiry();
    for (const ep of ["/user", "user", "/auth/me", "auth/me", "/auth/check", "auth/check", "/auth/user", "auth/user", "/me", "me", "/profile", "profile"]) {
      expect(isIdentityEndpoint(ep), ep).toBe(true);
    }
  });

  it("strips query strings before matching", async () => {
    const { isIdentityEndpoint } = await loadAuthExpiry();
    expect(isIdentityEndpoint("/user?page=1")).toBe(true);
    expect(isIdentityEndpoint("auth/me?foo=bar")).toBe(true);
  });

  it("treats auth/* sub-paths as identity, but NOT user/* sub-paths", async () => {
    const { isIdentityEndpoint } = await loadAuthExpiry();
    // auth/* prefix matches (e.g. /auth/check/verify)
    expect(isIdentityEndpoint("/auth/check/anything")).toBe(true);
    // user/cv-data etc. are DATA endpoints — must NOT count as identity
    expect(isIdentityEndpoint("/user/cv-data")).toBe(false);
    expect(isIdentityEndpoint("user/job-preferences")).toBe(false);
    expect(isIdentityEndpoint("/user/generate-application-letter")).toBe(false);
  });

  it("returns false for data endpoints, unknown paths, and empty input", async () => {
    const { isIdentityEndpoint } = await loadAuthExpiry();
    for (const ep of ["/admin/users", "admin/users", "/users", "users", "/exams", "/admin/dashboard", "/notifications"]) {
      expect(isIdentityEndpoint(ep), String(ep)).toBe(false);
    }
    expect(isIdentityEndpoint(undefined)).toBe(false);
    expect(isIdentityEndpoint("")).toBe(false);
    expect(isIdentityEndpoint("/")).toBe(false);
  });
});

describe("verifySessionOnData401 (single data-endpoint 401)", () => {
  it("does NOT log out when /user returns 200 (endpoint-specific 401)", async () => {
    const { verifySessionOnData401 } = await loadAuthExpiry();
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ data: { id: 1 } }), { status: 200 }));

    verifySessionOnData401(); // e.g. one dashboard widget 401'd
    await flush();

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(dispatchSpy).not.toHaveBeenCalled();
  });

  it("sends the Bearer token plus JSON headers on the verification request", async () => {
    const { verifySessionOnData401 } = await loadAuthExpiry();
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ data: { id: 1 } }), { status: 200 }));

    verifySessionOnData401();
    await flush();

    const [url, init] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/v1/user");
    expect(init.headers).toMatchObject({
      "Accept": "application/json",
      "X-Requested-With": "XMLHttpRequest",
      "Authorization": "Bearer test-token",
    });
    expect(init.credentials).toBe("include");
  });

  it("dispatches auth:token-expired when /user also 401s AND refresh fails", async () => {
    const { verifySessionOnData401 } = await loadAuthExpiry();
    store.set("refresh_token", "dead-refresh");
    // First fetch = /user verification (401), second = /auth/refresh (401)
    vi.mocked(fetch)
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: "Unauthenticated." }), { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: "Unauthenticated." }), { status: 401 }));

    verifySessionOnData401();
    await flush();

    expect(dispatchSpy).toHaveBeenCalledTimes(1);
    expect(dispatchSpy.mock.calls[0][0].type).toBe("auth:token-expired");
  });

  it("keeps the session when /user 401s but silent refresh succeeds", async () => {
    const { verifySessionOnData401 } = await loadAuthExpiry();
    store.set("refresh_token", "valid-refresh");
    // First fetch = /user verification (401), second = /auth/refresh (200)
    vi.mocked(fetch)
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: "Unauthenticated." }), { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: { token: "fresh-token" } }), { status: 200 }));

    verifySessionOnData401();
    await flush();

    // A successful refresh dispatches auth:token-refreshed — but must NOT
    // dispatch auth:token-expired (i.e. no logout).
    const dispatchedTypes = dispatchSpy.mock.calls.map((c: any[]) => c[0]?.type);
    expect(dispatchedTypes).not.toContain("auth:token-expired");
    expect(store.get("token") ?? null).toBe("fresh-token");
  });

  it("does NOT log out on a network error", async () => {
    const { verifySessionOnData401 } = await loadAuthExpiry();
    vi.mocked(fetch).mockRejectedValue(new TypeError("Failed to fetch"));

    verifySessionOnData401();
    await flush();

    expect(dispatchSpy).not.toHaveBeenCalled();
  });
});

describe("verifySessionOnData401 (debounce — parallel dashboard 401s)", () => {
  it("verifies only ONCE for a burst of data-endpoint 401s within the debounce window", async () => {
    const { verifySessionOnData401 } = await loadAuthExpiry();
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ data: { id: 1 } }), { status: 200 }));

    // Simulate ~13 parallel dashboard queries 401ing in the same tick
    verifySessionOnData401();
    verifySessionOnData401();
    verifySessionOnData401();
    verifySessionOnData401();
    await flush();

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(dispatchSpy).not.toHaveBeenCalled();
  });

  it("verifies again after the debounce window elapses", async () => {
    const { verifySessionOnData401 } = await loadAuthExpiry();
    // Stub Date.now (NOT fake timers — setTimeout must stay real so flush()
    // works, and _verificationInFlight must reset between calls). Base time is
    // non-zero because the module's initial _lastVerifyTime is 0; starting at 0
    // would make the FIRST call look debounced (0 - 0 < 5000).
    const nowSpy = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ data: { id: 1 } }), { status: 200 }));

    verifySessionOnData401();
    await flush(); // lets .finally() reset _verificationInFlight
    expect(fetch).toHaveBeenCalledTimes(1);

    // Within the 5s window -> debounced
    nowSpy.mockReturnValue(1_003_000);
    verifySessionOnData401();
    await flush();
    expect(fetch).toHaveBeenCalledTimes(1);

    // After the window -> verifies again
    nowSpy.mockReturnValue(1_006_000);
    verifySessionOnData401();
    await flush();
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});

describe("trySilentRefresh", () => {
  it("returns false WITHOUT fetching when no refresh token is stored", async () => {
    const { trySilentRefresh } = await loadAuthExpiry();
    expect(await trySilentRefresh()).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("replaces the token and dispatches auth:token-refreshed on success", async () => {
    const { trySilentRefresh } = await loadAuthExpiry();
    store.set("refresh_token", "refresh-123");
    vi.mocked(fetch).mockResolvedValue(
      new Response(
        JSON.stringify({ data: { token: "fresh-token", refresh_token: "fresh-refresh", user: { id: 1, name: "Admin" } } }),
        { status: 200 }
      )
    );

    expect(await trySilentRefresh()).toBe(true);

    const [url, init] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/v1/auth/refresh");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ refresh_token: "refresh-123" });

    expect(store.get("token")).toBe("fresh-token");
    expect(store.get("refresh_token")).toBe("fresh-refresh");
    expect(dispatchSpy).toHaveBeenCalledTimes(1);
    expect(dispatchSpy.mock.calls[0][0].type).toBe("auth:token-refreshed");
  });

  it("returns false and discards the dead refresh token when refresh 401s", async () => {
    const { trySilentRefresh } = await loadAuthExpiry();
    store.set("refresh_token", "dead-refresh");
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ message: "Unauthenticated." }), { status: 401 }));

    expect(await trySilentRefresh()).toBe(false);
    expect(store.get("refresh_token") ?? null).toBeNull();
    expect(dispatchSpy).not.toHaveBeenCalled();
  });

  it("shares a single in-flight refresh across concurrent callers", async () => {
    const { trySilentRefresh } = await loadAuthExpiry();
    store.set("refresh_token", "refresh-123");
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ data: { token: "fresh-token" } }), { status: 200 }));

    const results = await Promise.all([
      trySilentRefresh(),
      trySilentRefresh(),
      trySilentRefresh(),
    ]);

    expect(results).toEqual([true, true, true]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("is cooldown-gated after a failed refresh", async () => {
    const { trySilentRefresh } = await loadAuthExpiry();
    const nowSpy = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    store.set("refresh_token", "dead-refresh");
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ message: "Unauthenticated." }), { status: 401 }));

    expect(await trySilentRefresh()).toBe(false);
    expect(fetch).toHaveBeenCalledTimes(1);

    // A NEW refresh token arrives within the 30s cooldown — the cooldown must
    // still block the retry (no network call).
    store.set("refresh_token", "new-refresh");
    expect(await trySilentRefresh()).toBe(false);
    expect(fetch).toHaveBeenCalledTimes(1);

    // After the cooldown elapses, a refresh is attempted again.
    nowSpy.mockReturnValue(1_000_000 + 31_000);
    expect(await trySilentRefresh()).toBe(false);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});

describe("handleIdentity401", () => {
  it("keeps the session when silent refresh succeeds", async () => {
    const { handleIdentity401 } = await loadAuthExpiry();
    store.set("refresh_token", "refresh-123");
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ data: { token: "fresh-token" } }), { status: 200 }));

    handleIdentity401();
    await flush();

    expect(store.get("token") ?? null).toBe("fresh-token");
    // auth:token-refreshed is expected; auth:token-expired must NOT fire.
    const dispatchedTypes = dispatchSpy.mock.calls.map((c: any[]) => c[0]?.type);
    expect(dispatchedTypes).not.toContain("auth:token-expired");
  });

  it("wipes the session (token + auth:token-expired) when no refresh token exists", async () => {
    const { handleIdentity401 } = await loadAuthExpiry();

    handleIdentity401();
    await flush();

    expect(store.get("token") ?? null).toBeNull();
    expect(dispatchSpy).toHaveBeenCalledTimes(1);
    expect(dispatchSpy.mock.calls[0][0].type).toBe("auth:token-expired");
  });

  it("wipes the session when the refresh attempt fails", async () => {
    const { handleIdentity401 } = await loadAuthExpiry();
    store.set("refresh_token", "dead-refresh");
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ message: "Unauthenticated." }), { status: 401 }));

    handleIdentity401();
    await flush();

    expect(store.get("token") ?? null).toBeNull();
    expect(store.get("refresh_token") ?? null).toBeNull();
    expect(dispatchSpy).toHaveBeenCalledTimes(1);
    expect(dispatchSpy.mock.calls[0][0].type).toBe("auth:token-expired");
  });
});
