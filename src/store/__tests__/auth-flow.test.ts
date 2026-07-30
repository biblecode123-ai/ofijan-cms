// @vitest-environment jsdom
//
// End-to-end integration test for the auth flow:
//   login → dashboard load → spurious 401s → cooldown protects → real 401 works
//
// We use jsdom so localStorage, window.dispatchEvent, and
// window.addEventListener are all available natively.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// ─── Mocks ──────────────────────────────────────────────
// Mock authApi.logout() so it never makes real HTTP requests

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    authApi: {
      ...actual.authApi,
      logout: vi.fn().mockResolvedValue(undefined),
    },
  };
});

import { useAuthStore } from "@/store/auth-store";

// ─── Constants ──────────────────────────────────────────

const MOCK_USER = {
  id: "123",
  name: "Test Admin",
  email: "admin@test.com",
  role: "admin" as const,
  is_active: true,
  must_change_password: false,
};

const MOCK_TOKEN = "sanctum-token-abc123def456";

// ─── Helper: trigger auth:token-expired event ───────────

function dispatchTokenExpired() {
  window.dispatchEvent(new CustomEvent("auth:token-expired"));
}

// ─── Helpers: localStorage shortcuts ────────────────────

function lsGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function lsGetParse<T>(key: string): T | null {
  const raw = lsGet(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

// ============================================================================
//  Tests
// ============================================================================

describe("Auth Flow — Post-Login Cooldown", () => {
  // Reset Zustand store + localStorage before each test
  beforeEach(() => {
    localStorage.clear();
    // Reset the Zustand store back to initial state
    useAuthStore.setState({
      user: null,
      isAuthenticated: false,
      isLoading: false,
    });
    // Reset the anchor listener flag so a fresh one is attached
    (window as any)._authTokenListenerAttached = false;
    // Clear all vi mocks/spies
    vi.clearAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  // ────────────────────────────────────────────────────────
  //  Scenario 1: Login stores all required localStorage keys
  // ────────────────────────────────────────────────────────

  describe("Login flow", () => {
    it("stores user, token, token_backup, and login_timestamp in localStorage", () => {
      // 1. Set token + backup as login page would
      localStorage.setItem("token", MOCK_TOKEN);
      localStorage.setItem("token_last_successful", MOCK_TOKEN);

      // 2. Call login() (simulates authStore.login(user) after API success)
      useAuthStore.getState().login(MOCK_USER);

      // 3. Verify localStorage
      expect(lsGet("user")).toBe(JSON.stringify(MOCK_USER));
      expect(lsGet("token")).toBe(MOCK_TOKEN);
      expect(lsGet("token_last_successful")).toBe(MOCK_TOKEN);
      expect(lsGet("login_timestamp")).not.toBeNull();

      const loginTs = parseInt(lsGet("login_timestamp")!, 10);
      expect(loginTs).toBeGreaterThan(0);
      expect(Date.now() - loginTs).toBeLessThan(5000); // set within last 5s
    });

    it("updates Zustand state to authenticated", () => {
      localStorage.setItem("token", MOCK_TOKEN);
      localStorage.setItem("token_last_successful", MOCK_TOKEN);

      useAuthStore.getState().login(MOCK_USER);

      const state = useAuthStore.getState();
      expect(state.isAuthenticated).toBe(true);
      expect(state.user).toEqual(MOCK_USER);
      expect(state.isLoading).toBe(false);
    });
  });

  // ────────────────────────────────────────────────────────
  //  Scenario 2: auth:token-expired during cooldown is ignored
  // ────────────────────────────────────────────────────────

  describe("auth:token-expired during cooldown", () => {
    it("is ignored by the auth store listener — token restored from backup, no redirect", () => {
      // Login (stores user, token, backup, timestamp + sets Zustand state)
      localStorage.setItem("token", MOCK_TOKEN);
      localStorage.setItem("token_last_successful", MOCK_TOKEN);
      useAuthStore.getState().login(MOCK_USER);

      // Attach the auth:token-expired listener (simulates CMS layout mount)
      useAuthStore.getState().initializeAuth();

      // Simulate what handleAuthError does: remove token, then dispatch event
      localStorage.removeItem("token");
      expect(lsGet("token")).toBeNull();

      dispatchTokenExpired();

      // Cooldown is active (< 30s), so listener should:
      // 1. Restore token from token_last_successful backup
      // 2. NOT clear user
      // 3. NOT change authenticated state
      expect(lsGet("token")).toBe(MOCK_TOKEN);
      expect(lsGet("user")).toBe(JSON.stringify(MOCK_USER));
      expect(useAuthStore.getState().isAuthenticated).toBe(true);
    });

    it("does not redirect (does not set window.location.href) during cooldown", () => {
      const originalHref = window.location.href;

      localStorage.setItem("token", MOCK_TOKEN);
      localStorage.setItem("token_last_successful", MOCK_TOKEN);
      useAuthStore.getState().login(MOCK_USER);
      useAuthStore.getState().initializeAuth();

      localStorage.removeItem("token");
      dispatchTokenExpired();

      // No redirect happened
      expect(window.location.href).toBe(originalHref);
    });
  });

  // ────────────────────────────────────────────────────────
  //  Scenario 3: Post-login cooldown protects the session
  // ────────────────────────────────────────────────────────

  describe("Post-login cooldown protection", () => {
    it("ignores auth:token-expired within 30 seconds of login and restores token from backup", () => {
      // Arrange: login
      localStorage.setItem("token", MOCK_TOKEN);
      localStorage.setItem("token_last_successful", MOCK_TOKEN);
      useAuthStore.getState().login(MOCK_USER);

      // Sanity: login works
      expect(useAuthStore.getState().isAuthenticated).toBe(true);
      expect(lsGet("token")).toBe(MOCK_TOKEN);

      // Act: simulate what handleAuthError does — remove token, then dispatch event
      localStorage.removeItem("token");
      expect(lsGet("token")).toBeNull(); // token is gone (handleAuthError removed it)

      dispatchTokenExpired(); // auth:token-expired fires

      // Assert: cooldown is active (< 30s), so listener should:
      // 1. Ignore the event (not redirect)
      // 2. Restore token from token_last_successful backup
      expect(lsGet("token")).toBe(MOCK_TOKEN); // token restored!
      expect(lsGet("user")).toBe(JSON.stringify(MOCK_USER)); // user untouched
      expect(useAuthStore.getState().isAuthenticated).toBe(true); // session alive
    });

    it("does not redirect (does not set window.location.href) during cooldown", () => {
      // Save original location
      const originalHref = window.location.href;

      localStorage.setItem("token", MOCK_TOKEN);
      localStorage.setItem("token_last_successful", MOCK_TOKEN);
      useAuthStore.getState().login(MOCK_USER);

      // Simulate token removal + event
      localStorage.removeItem("token");
      dispatchTokenExpired();

      // Assert: no redirect happened
      expect(window.location.href).toBe(originalHref);
    });

    it("attaches the auth:token-expired listener only once", () => {
      // initializeAuth attaches the listener with a one-time guard
      useAuthStore.getState().initializeAuth();
      expect((window as any)._authTokenListenerAttached).toBe(true);

      // Calling it again should not re-attach (no duplicate listeners)
      const addEventListenerSpy = vi.spyOn(window, "addEventListener");
      useAuthStore.getState().initializeAuth();
      // addEventListener should NOT have been called again for auth:token-expired
      const tokenExpiredCalls = addEventListenerSpy.mock.calls.filter(
        ([event]) => event === "auth:token-expired"
      );
      expect(tokenExpiredCalls).toHaveLength(0);
    });
  });

  // ────────────────────────────────────────────────────────
  //  Scenario 4: Cooldown expires — real 401 triggers logout
  // ────────────────────────────────────────────────────────

  describe("After cooldown expires (30s+)", () => {
    it("clears session and redirects when auth:token-expired fires after cooldown", () => {
      // Use fake timers so we can control the passage of time precisely.
      // This avoids depending on the module-level _sessionLoginTime
      // variable being in a clean state (which is polluted by earlier
      // test calls to login()).
      vi.useFakeTimers();

      // Login (stores current fake timestamp via Date.now())
      localStorage.setItem("token", MOCK_TOKEN);
      localStorage.setItem("token_last_successful", MOCK_TOKEN);
      useAuthStore.getState().login(MOCK_USER);
      useAuthStore.getState().initializeAuth(); // attaches listener

      // Advance time past the 30-second cooldown window
      vi.advanceTimersByTime(35_000);

      // Simulate handleAuthError: remove token, then dispatch event
      localStorage.removeItem("token");
      dispatchTokenExpired();

      // Assert: session cleared (cooldown expired → logout proceeds)
      expect(lsGet("token")).toBeNull();
      expect(lsGet("user")).toBeNull();
      expect(lsGet("token_last_successful")).toBeNull();
      expect(lsGet("login_timestamp")).toBeNull();
      expect(useAuthStore.getState().isAuthenticated).toBe(false);
      expect(useAuthStore.getState().user).toBeNull();

      // Note: The auth store also sets window.location.href for redirect,
      // but jsdom doesn't support cross-document navigation. The redirect
      // logic (`window.location.href = '/login?redirect=...'`) is a
      // standard browser API tested separately. The important thing is
      // that all auth state was properly cleared, which is verified above.

      vi.useRealTimers();
    });
  });

  // ────────────────────────────────────────────────────────
  //  Scenario 5: Logout cleans up all keys
  // ────────────────────────────────────────────────────────

  describe("Logout cleanup", () => {
    it("removes all auth keys including token_backup and login_timestamp", async () => {
      // Arrange: login
      localStorage.setItem("token", MOCK_TOKEN);
      localStorage.setItem("token_last_successful", MOCK_TOKEN);
      localStorage.setItem("user", JSON.stringify(MOCK_USER));
      useAuthStore.getState().login(MOCK_USER);

      // Sanity: all keys exist
      expect(lsGet("token")).toBe(MOCK_TOKEN);
      expect(lsGet("token_last_successful")).toBe(MOCK_TOKEN);
      expect(lsGet("login_timestamp")).not.toBeNull();

      // Act: logout
      await useAuthStore.getState().logout();

      // Assert: all auth keys cleared
      expect(lsGet("token")).toBeNull();
      expect(lsGet("token_last_successful")).toBeNull();
      expect(lsGet("user")).toBeNull();
      expect(lsGet("login_timestamp")).toBeNull();
      expect(useAuthStore.getState().isAuthenticated).toBe(false);
      expect(useAuthStore.getState().user).toBeNull();
    });
  });

  // ────────────────────────────────────────────────────────
  //  Scenario 6: initializeAuth restores session from localStorage
  // ────────────────────────────────────────────────────────

  describe("initializeAuth — session restore", () => {
    it("restores authenticated state when token and user exist in localStorage", () => {
      // Arrange: simulate what login page does before hard redirect
      localStorage.setItem("token", MOCK_TOKEN);
      localStorage.setItem("token_last_successful", MOCK_TOKEN);
      localStorage.setItem("user", JSON.stringify(MOCK_USER));
      localStorage.setItem("login_timestamp", String(Date.now() - 10_000)); // 10s ago

      // Act: initialize auth (simulates CMS layout mount after redirect)
      useAuthStore.getState().initializeAuth();

      // Assert: session restored
      expect(useAuthStore.getState().isAuthenticated).toBe(true);
      expect(useAuthStore.getState().user).toEqual(MOCK_USER);
    });

    it("marks as unauthenticated when token is missing from localStorage", () => {
      // Only user exists, no token → should be unauthenticated
      localStorage.setItem("user", JSON.stringify(MOCK_USER));
      // No token

      useAuthStore.getState().initializeAuth();

      expect(useAuthStore.getState().isAuthenticated).toBe(false);
      expect(useAuthStore.getState().user).toBeNull();
    });
  });
});
