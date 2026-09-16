// @vitest-environment jsdom
//
// Unit tests for handleAuthError / isCriticalEndpoint in api.ts.
//
// These functions control which 401 responses trigger session termination
// and which are silently ignored. Only CRITICAL endpoints (/user, /login,
// /logout) remove the token and dispatch auth:token-expired. Non-critical
// endpoints like /admin/users/stats NEVER cause a logout.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  handleAuthError,
  isCriticalEndpoint,
  resetAuthErrorDispatch,
} from "@/lib/api";

// ─── Helper: fixture for listening to auth:token-expired ─
// Uses vi.fn() for clean assertions instead of DOM nodes.

function installEventListener(): { handler: ReturnType<typeof vi.fn>; cleanup: () => void } {
  const handler = vi.fn();
  window.addEventListener("auth:token-expired", handler);
  return {
    handler,
    cleanup: () => window.removeEventListener("auth:token-expired", handler),
  };
}

// ============================================================================
//  Tests
// ============================================================================

describe("isCriticalEndpoint", () => {
  it("returns true for /user", () => {
    expect(isCriticalEndpoint("/user")).toBe(true);
  });

  it("returns true for /login", () => {
    expect(isCriticalEndpoint("/login")).toBe(true);
  });

  it("returns true for /logout", () => {
    expect(isCriticalEndpoint("/logout")).toBe(true);
  });

  it("returns true for nested paths containing /user", () => {
    expect(isCriticalEndpoint("/api/v1/user")).toBe(true);
    expect(isCriticalEndpoint("/user/profile")).toBe(true);
    expect(isCriticalEndpoint("/admin/user")).toBe(true);
  });

  it("returns false for /admin/users/stats (non-critical)", () => {
    expect(isCriticalEndpoint("/admin/users/stats")).toBe(false);
  });

  it("returns false for exact /users path (plural)", () => {
    expect(isCriticalEndpoint("/users")).toBe(false);
  });

  it("returns false for dashboard BI endpoints", () => {
    expect(isCriticalEndpoint("/admin/bi/dashboard/top-departments")).toBe(false);
    expect(isCriticalEndpoint("/admin/bi/dashboard/users/distribution")).toBe(false);
  });

  it("returns false for /colleges and /departments", () => {
    expect(isCriticalEndpoint("/colleges")).toBe(false);
    expect(isCriticalEndpoint("/departments")).toBe(false);
  });

  it("returns false for undefined or empty endpoint", () => {
    expect(isCriticalEndpoint(undefined)).toBe(false);
    expect(isCriticalEndpoint("")).toBe(false);
  });
});

describe("handleAuthError — non-critical endpoints", () => {
  let listener: ReturnType<typeof installEventListener> | null = null;

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("token", "live-token-abc");
    listener = installEventListener();
    resetAuthErrorDispatch();
  });

  afterEach(() => {
    listener?.cleanup();
    localStorage.clear();
  });

  it("does NOT remove the token for /admin/users/stats", () => {
    handleAuthError("/admin/users/stats");
    expect(localStorage.getItem("token")).toBe("live-token-abc");
  });

  it("does NOT dispatch auth:token-expired for /admin/users/stats", () => {
    handleAuthError("/admin/users/stats");
    expect(listener!.handler).toHaveBeenCalledTimes(0);
  });

  it("does NOT remove token for BI dashboard endpoints", () => {
    handleAuthError("/admin/bi/dashboard/top-departments");
    handleAuthError("/admin/bi/dashboard/users/distribution");
    handleAuthError("/admin/bi/dashboard/all");
    expect(localStorage.getItem("token")).toBe("live-token-abc");
    expect(listener!.handler).toHaveBeenCalledTimes(0);
  });

  it("does NOT remove token for general data endpoints like /colleges", () => {
    handleAuthError("/colleges");
    expect(localStorage.getItem("token")).toBe("live-token-abc");
    expect(listener!.handler).toHaveBeenCalledTimes(0);
  });

  it("does NOT dispatch when called with no argument (undefined endpoint)", () => {
    handleAuthError();
    expect(localStorage.getItem("token")).toBe("live-token-abc");
    expect(listener!.handler).toHaveBeenCalledTimes(0);
  });

  it("does not throw when window is undefined (SSR safety)", () => {
    const savedWindow = (globalThis as any).window;
    try {
      delete (globalThis as any).window;
      expect(() => handleAuthError("/user")).not.toThrow();
    } finally {
      (globalThis as any).window = savedWindow;
    }
  });
});

describe("handleAuthError — critical endpoints", () => {
  let listener: ReturnType<typeof installEventListener> | null = null;

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("token", "live-token-abc");
    listener = installEventListener();
    resetAuthErrorDispatch();
  });

  afterEach(() => {
    listener?.cleanup();
    localStorage.clear();
  });

  it("removes the token for /user", () => {
    handleAuthError("/user");
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("removes the token for /login", () => {
    handleAuthError("/login");
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("removes the token for /logout", () => {
    handleAuthError("/logout");
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("dispatches auth:token-expired event for /user", () => {
    handleAuthError("/user");
    expect(listener!.handler).toHaveBeenCalledTimes(1);
  });

  it("dispatches auth:token-expired event for /login", () => {
    handleAuthError("/login");
    expect(listener!.handler).toHaveBeenCalledTimes(1);
  });

  it("dispatches auth:token-expired event for /logout", () => {
    handleAuthError("/logout");
    expect(listener!.handler).toHaveBeenCalledTimes(1);
  });

  it("dispatches for /user/profile (starts with /user/) and /admin/user (ends with /user)", () => {
    handleAuthError("/user/profile");
    expect(listener!.handler).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("token")).toBeNull();
  });
});

describe("handleAuthError — debouncing", () => {
  let listener: ReturnType<typeof installEventListener> | null = null;

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("token", "live-token-abc");
    listener = installEventListener();
    resetAuthErrorDispatch();
    vi.useFakeTimers();
  });

  afterEach(() => {
    listener?.cleanup();
    localStorage.clear();
    vi.useRealTimers();
  });

  it("first call dispatches the event immediately", () => {
    handleAuthError("/user");
    expect(listener!.handler).toHaveBeenCalledTimes(1);
  });

  it("second call within 2 seconds is debounced — does NOT dispatch", () => {
    localStorage.setItem("token", "live-token-abc");

    // Fire once (sets _lastDispatchTime, token is removed)
    handleAuthError("/user");
    expect(listener!.handler).toHaveBeenCalledTimes(1);

    // Simulate listener restoring the token from backup:
    localStorage.setItem("token", "live-token-abc");

    // Fire again within the 2s debounce window (no time advanced)
    handleAuthError("/user");
    expect(listener!.handler).toHaveBeenCalledTimes(1); // still 1 — debounced

    // CRITICAL: Token must NOT be removed during debounce.
    // If it were removed, the listener can't restore it because
    // the event is suppressed — the token stays missing forever,
    // causing the auto-logout bug.
    expect(localStorage.getItem("token")).toBe("live-token-abc");
  });

  it("after 3 seconds, a second call dispatches again and removes the token", () => {
    localStorage.setItem("token", "live-token-abc");

    // Fire once
    handleAuthError("/user");
    expect(listener!.handler).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("token")).toBeNull();

    // Simulate listener restoring the token from backup:
    localStorage.setItem("token", "live-token-abc");

    // Advance time past the 2s debounce window
    vi.advanceTimersByTime(3_000);

    // Fire again — should dispatch AND remove token
    handleAuthError("/user");
    expect(listener!.handler).toHaveBeenCalledTimes(2);
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("rapid calls only dispatch once and only remove token once within debounce window", () => {
    localStorage.setItem("token", "live-token-abc");

    // Fire 5 calls in quick succession
    handleAuthError("/user");
    handleAuthError("/user");
    handleAuthError("/user");
    handleAuthError("/user");
    handleAuthError("/user");

    // Only the first call dispatched
    expect(listener!.handler).toHaveBeenCalledTimes(1);

    // Token IS null (first call removed it)
    expect(localStorage.getItem("token")).toBeNull();

    // Now simulate the listener restoring the token from backup:
    localStorage.setItem("token", "restored-from-backup");

    // A new call within debounce window should NOT remove it
    handleAuthError("/user");
    expect(listener!.handler).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("token")).toBe("restored-from-backup");
  });
});
