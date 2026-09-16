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
    vi.useRealTimers(); // safety net: restore real timers even if a test fails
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
  //  Scenario 3: Cooldown expires — real 401 triggers logout
  // ────────────────────────────────────────────────────────

  describe("After cooldown expires (30s+)", () => {
    it("clears session when auth:token-expired fires after cooldown", () => {
      vi.useFakeTimers();

      localStorage.setItem("token", MOCK_TOKEN);
      localStorage.setItem("token_last_successful", MOCK_TOKEN);
      useAuthStore.getState().login(MOCK_USER);
      useAuthStore.getState().initializeAuth();

      vi.advanceTimersByTime(35_000);

      localStorage.removeItem("token");
      dispatchTokenExpired();

      expect(lsGet("token")).toBeNull();
      expect(lsGet("user")).toBeNull();
      expect(lsGet("token_last_successful")).toBeNull();
      expect(lsGet("login_timestamp")).toBeNull();
      expect(useAuthStore.getState().isAuthenticated).toBe(false);
      expect(useAuthStore.getState().user).toBeNull();

      vi.useRealTimers();
    });
  });

  // ────────────────────────────────────────────────────────
  //  Scenario 4: Backup missing during cooldown
  // ────────────────────────────────────────────────────────

  describe("Backup missing during cooldown", () => {
    it("survives gracefully when token_last_successful does not exist", () => {
      // Login but DON'T set the token backup
      localStorage.setItem("token", MOCK_TOKEN);
      useAuthStore.getState().login(MOCK_USER);
      useAuthStore.getState().initializeAuth();

      // Verify backup was never stored
      expect(lsGet("token_last_successful")).toBeNull();

      // Simulate handleAuthError: removes token, dispatches event
      localStorage.removeItem("token");
      dispatchTokenExpired();

      // Cooldown ignores the event — user stays authenticated in Zustand
      // even though the token can't be restored (no backup).
      // This is an acceptable degraded state: the current page keeps
      // working, but the next full-page navigation will log the user out.
      expect(useAuthStore.getState().isAuthenticated).toBe(true);
      expect(lsGet("user")).toBe(JSON.stringify(MOCK_USER));

      // Token was NOT restored (no backup to restore from)
      expect(lsGet("token")).toBeNull();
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
      localStorage.setItem("token", MOCK_TOKEN);
      localStorage.setItem("token_last_successful", MOCK_TOKEN);
      localStorage.setItem("user", JSON.stringify(MOCK_USER));
      localStorage.setItem("login_timestamp", String(Date.now() - 10_000));

      useAuthStore.getState().initializeAuth();

      expect(useAuthStore.getState().isAuthenticated).toBe(true);
      expect(useAuthStore.getState().user).toEqual(MOCK_USER);
    });

    it("marks as unauthenticated when token is missing from localStorage", () => {
      localStorage.setItem("user", JSON.stringify(MOCK_USER));

      useAuthStore.getState().initializeAuth();

      expect(useAuthStore.getState().isAuthenticated).toBe(false);
      expect(useAuthStore.getState().user).toBeNull();
    });

    it("attaches the auth:token-expired listener only once (no duplicate listeners)", () => {
      useAuthStore.getState().initializeAuth();
      expect((window as any)._authTokenListenerAttached).toBe(true);

      const addEventListenerSpy = vi.spyOn(window, "addEventListener");
      useAuthStore.getState().initializeAuth();

      const tokenExpiredCalls = addEventListenerSpy.mock.calls.filter(
        ([event]) => event === "auth:token-expired"
      );
      expect(tokenExpiredCalls).toHaveLength(0);
    });
  });
});
