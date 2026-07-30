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
            // No token - user must log in again, but don't trigger a redirect loop
            set({ user: null, isAuthenticated: false, isLoading: false });
          }
        } catch {
          localStorage.removeItem("user");
          set({ user: null, isAuthenticated: false, isLoading: false });
        }
      } else {
        set({ user: null, isAuthenticated: false, isLoading: false });
      }

      // Only attach token expiry listener once - prevent duplicate listeners
      if (!window._authTokenListenerAttached) {
        // Listen for token expiry events from api.ts — but only act when
        // outside the post-login cooldown window. The dashboard makes many
        // parallel API calls on mount; if any return 401 during the cooldown,
        // we ignore them because we KNOW the token was just obtained.
        window.addEventListener('auth:token-expired', () => {
          // CRITICAL: Ignore auth:token-expired within 30 seconds of login.
          // The dashboard fires multiple parallel API calls on mount and some
          // may spuriously 401; we must not destroy the session for that.
          if (isWithinPostLoginCooldown()) {
            console.log(
              '[AuthStore] Ignoring auth:token-expired — within post-login cooldown',
              `(${Math.round((Date.now() - getLoginTimestamp()) / 1000)}s since login)`
            );
            // handleAuthError in api.ts already removed the token from
            // localStorage before dispatching this event. Restore it from
            // the backup that was saved when the user successfully logged
            // in (see login/page.tsx).
            const backup = localStorage.getItem(TOKEN_BACKUP_KEY);
            if (backup) {
              localStorage.setItem('token', backup);
              console.log('[AuthStore] Restored token from backup (post-login cooldown)');
            }
            return;
          }

          const currentUser = localStorage.getItem("user");
          if (currentUser) {
            // Token expired but user still exists — clear user and redirect
            localStorage.removeItem("user");
            localStorage.removeItem("token");
            localStorage.removeItem(TOKEN_BACKUP_KEY);
            clearLoginTimestamp();
            set({ user: null, isAuthenticated: false, isLoading: false });
            if (!window.location.pathname.includes('/login')) {
              window.location.href = '/login?redirect=' + encodeURIComponent(window.location.pathname);
            }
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
