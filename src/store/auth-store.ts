import { create } from "zustand";
import { authApi } from "@/lib/api";

export type UserRole = "admin" | "encoder" | "teacher" | "student" | "promoter";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  is_active?: boolean;
  must_change_password?: boolean;
  email_verified_at?: string | null;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setUser: (user: User | null) => void;
  login: (user: User) => void;
  logout: () => void;
  initializeAuth: () => void;
}

// =====================================================
// AUTHENTICATION STORE
// Handles user authentication state
// Integrates with Laravel Sanctum backend
// =====================================================

// =====================================================
// Post-login cooldown (prevents auth:token-expired from
// triggering within 30 seconds of a successful login).
//
// The dashboard makes many parallel API calls on mount;
// some may return 401 even with a valid token (backend
// routes that don't exist or require different auth).
// Without this cooldown, those spurious 401s cause
// handleAuthError to dispatch auth:token-expired, which
// clears localStorage and redirects back to login.
//
// The login timestamp is persisted to localStorage so
// the cooldown survives the hard (window.location.href)
// redirect from the login page to the dashboard.
// =====================================================

const POST_LOGIN_COOLDOWN_MS = 30_000; // 30 seconds

const LOGIN_TS_KEY = 'login_timestamp';
const TOKEN_BACKUP_KEY = 'token_last_successful';

/** Read the login timestamp from localStorage (module-level cache + fallback). */
let _sessionLoginTime: number = 0;

const getLoginTimestamp = (): number => {
  if (_sessionLoginTime > 0) return _sessionLoginTime;
  try {
    const stored = localStorage.getItem(LOGIN_TS_KEY);
    if (stored) {
      _sessionLoginTime = parseInt(stored, 10) || 0;
    }
  } catch { /* ignore */ }
  return _sessionLoginTime;
};

const setLoginTimestamp = () => {
  _sessionLoginTime = Date.now();
  try {
    localStorage.setItem(LOGIN_TS_KEY, String(_sessionLoginTime));
  } catch { /* ignore */ }
};

const clearLoginTimestamp = () => {
  _sessionLoginTime = 0;
  try {
    localStorage.removeItem(LOGIN_TS_KEY);
  } catch { /* ignore */ }
};

// =====================================================
// Password-changed marker (per user)
//
// Distinguishes true first-login enforcement from a stale
// `must_change_password` flag. After a user successfully changes
// their password we set a per-user marker; if the backend then
// re-sends must_change_password=true on the /user response (i.e. it
// ignored the flag flip), the CMS shows a warning banner instead of
// hard-redirecting the user into an endless /change-password loop.
// =====================================================

const PASSWORD_CHANGED_PREFIX = 'pwd_changed_';

/**
 * Record that the given user has completed a password change in this browser.
 */
export const markPasswordChanged = (userId: string | undefined): void => {
  if (typeof window === 'undefined' || !userId) return;
  try {
    localStorage.setItem(PASSWORD_CHANGED_PREFIX + userId, '1');
  } catch { /* ignore */ }
};

/**
 * True if the user has completed a password change in this browser before.
 */
export const hasPasswordChanged = (userId: string | undefined): boolean => {
  if (typeof window === 'undefined' || !userId) return false;
  try {
    return localStorage.getItem(PASSWORD_CHANGED_PREFIX + userId) === '1';
  } catch {
    return false;
  }
};

/**
 * True if we are still inside the post-login cooldown window.
 * When true, auth:token-expired events are IGNORED to prevent
 * spurious 401s on the dashboard from logging the user out.
 */
const isWithinPostLoginCooldown = (): boolean => {
  const loginTs = getLoginTimestamp();
  return loginTs > 0 && (Date.now() - loginTs) < POST_LOGIN_COOLDOWN_MS;
};

// Helper to get initial state from localStorage safely
const getInitialState = () => {
  if (typeof window === "undefined") {
    return { user: null, isAuthenticated: false, isLoading: true };
  }
  try {
    const storedUser = localStorage.getItem("user");
    const token = localStorage.getItem("token");
    if (storedUser && token) {
      return { 
        user: JSON.parse(storedUser), 
        isAuthenticated: true, 
        isLoading: false 
      };
    }
  } catch (error) {
    console.error("[AuthStore] Error parsing stored user:", error);
  }
  return { user: null, isAuthenticated: false, isLoading: false };
};

export const useAuthStore = create<AuthState>((set, get) => ({
  ...getInitialState(),

  setUser: (user) => set({ user, isAuthenticated: !!user }),

  login: (user) => {
    // Store in localStorage for persistence
    if (typeof window !== "undefined") {
      localStorage.setItem("user", JSON.stringify(user));
    }
    // Record login time for post-login cooldown
    setLoginTimestamp();
    set({ user, isAuthenticated: true, isLoading: false });
  },

  logout: async () => {
    try {
      await authApi.logout();
    } catch (e) {
      // Continue with local cleanup even if API fails
    }
    if (typeof window !== "undefined") {
      localStorage.removeItem("user");
      localStorage.removeItem("token");
      localStorage.removeItem("refresh_token");
      localStorage.removeItem(TOKEN_BACKUP_KEY);
    }
    clearLoginTimestamp();
    set({ user: null, isAuthenticated: false, isLoading: false });
  },

  initializeAuth: () => {
    if (typeof window !== "undefined") {
      const storedUser = localStorage.getItem("user");
      const token = localStorage.getItem("token");

      // Pre-populate the cached login timestamp so isWithinPostLoginCooldown()
      // doesn't need to read localStorage on its first call.
      getLoginTimestamp();

      if (storedUser) {
        try {
          const user = JSON.parse(storedUser);
          // Authenticate from user object even if token was cleared by a 401 on
          // a non-critical endpoint. The token will be refreshed on the next login.
          // If there's no token at all, mark as unauthenticated.
          if (token) {
            set({ user, isAuthenticated: true, isLoading: false });
          } else {
            // No token — try to restore from backup before giving up.
            // handleAuthError may have removed the token due to a spurious 401
            // on a critical endpoint, but the backup still holds the valid token.
            const backup = localStorage.getItem(TOKEN_BACKUP_KEY);
            if (backup) {
              localStorage.setItem('token', backup);
              // Refresh the cooldown timestamp so the listener can protect
              // this restored session from immediate follow-up 401s.
              setLoginTimestamp();
              set({ user, isAuthenticated: true, isLoading: false });
            } else {
              // No token and no backup — user must log in again
              set({ user: null, isAuthenticated: false, isLoading: false });
            }
          }
        } catch {
          localStorage.removeItem("user");
          set({ user: null, isAuthenticated: false, isLoading: false });
        }
      } else {
        set({ user: null, isAuthenticated: false, isLoading: false });
      }

      // Validate token by calling /user — if 401, the Sanctum token has
      // expired and the user must re-login. This catches the case where all
      // admin endpoints return 401 but handleAuthError doesn't trigger logout.
      if (token && storedUser) {
        fetch('/api/v1/user', {
          headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        })
          .then(res => {
            if (res.status === 401) {
              console.warn('[AuthStore] Token validation failed (401) — forcing logout');
              localStorage.removeItem('user');
              localStorage.removeItem('token');
              localStorage.removeItem(TOKEN_BACKUP_KEY);
              clearLoginTimestamp();
              set({ user: null, isAuthenticated: false, isLoading: false });
              if (typeof window !== 'undefined') window.location.href = '/login';
            }
          })
          .catch(() => {
            // Network error — don't force logout, the user might be offline
          });
      }

      // Only attach token expiry listener once - prevent duplicate listeners
      if (!window._authTokenListenerAttached) {
        // Silent refresh succeeded: a fresh user object may have been returned
        // with the new token — keep the store in sync with the backend.
        window.addEventListener('auth:token-refreshed', ((e: Event) => {
          const detail = (e as CustomEvent).detail;
          if (detail?.user) {
            try {
              localStorage.setItem("user", JSON.stringify(detail.user));
            } catch (err) {
              // ignore storage errors
            }
            set({ user: detail.user, isAuthenticated: true, isLoading: false });
          }
        }) as EventListener);

        // Listen for token expiry events from api.ts - only redirect when token truly expires
        window.addEventListener('auth:token-expired', () => {
          if (isWithinPostLoginCooldown()) {
            const backup = localStorage.getItem(TOKEN_BACKUP_KEY);
            if (backup) {
              localStorage.setItem('token', backup);
            }
            return;
          }

          const currentUser = localStorage.getItem("user");
          if (currentUser) {
            localStorage.removeItem("user");
            localStorage.removeItem("token");
            localStorage.removeItem("refresh_token");
            localStorage.removeItem(TOKEN_BACKUP_KEY);
            clearLoginTimestamp();
            set({ user: null, isAuthenticated: false, isLoading: false });
            // Give the CMS layout's client-side `router.replace` (triggered by the
            // unauthenticated state change) time to win the navigation before
            // falling back to a hard redirect. A synchronous `window.location.href`
            // raced the SPA redirect and caused the "logs out and back in very fast"
            // reload flicker. Re-check both the pathname AND the auth state in case
            // the user re-authenticated within the window.
            setTimeout(() => {
              if (typeof window === 'undefined') return;
              const stillLoggedOut = !useAuthStore.getState().isAuthenticated;
              const notOnLogin = !window.location.pathname.includes('/login');
              if (stillLoggedOut && notOnLogin) {
                window.location.href = '/login?redirect=' + encodeURIComponent(window.location.pathname);
              }
            }, 800);
          }
        });
        // Mark listener as attached to prevent multiple additions
        window._authTokenListenerAttached = true;
      }
    } else {
      set({ isLoading: false });
    }
  },
}));

// Helper to check if user is admin
export const isAdmin = (): boolean => {
  const { user } = useAuthStore.getState();
  return user?.role === "admin";
};

// Helper to check if user is encoder
export const isEncoder = (): boolean => {
  const { user } = useAuthStore.getState();
  return user?.role === "encoder";
};

// Helper to check if user is promoter
export const isPromoter = (): boolean => {
  const { user } = useAuthStore.getState();
  return user?.role === "promoter";
};

// Helper to check role
export const hasRole = (role: UserRole): boolean => {
  const { user } = useAuthStore.getState();
  return user?.role === role;
};

// Check if user has permission for specific action
export const canAccess = (requiredRoles: UserRole[]): boolean => {
  const { user } = useAuthStore.getState();
  if (!user) return false;
  return requiredRoles.includes(user.role);
};
