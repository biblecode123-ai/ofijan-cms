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
    }
    set({ user: null, isAuthenticated: false, isLoading: false });
  },

  initializeAuth: () => {
    if (typeof window !== "undefined") {
      const storedUser = localStorage.getItem("user");
      const token = localStorage.getItem("token");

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
        // Listen for token expiry events from api.ts - only redirect when token truly expires
        window.addEventListener('auth:token-expired', () => {
          const currentUser = localStorage.getItem("user");
          if (currentUser) {
            // Token expired but user still exists — clear user and redirect
            localStorage.removeItem("user");
            localStorage.removeItem("token");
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
