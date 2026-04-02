import { create } from "zustand";
import { authApi } from "@/lib/api";

export type UserRole = "admin" | "encoder" | "teacher" | "student";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  is_active?: boolean;
  must_change_password?: boolean;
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

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,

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

      if (storedUser && token) {
        try {
          const user = JSON.parse(storedUser);
          set({ user, isAuthenticated: true, isLoading: false });
        } catch {
          set({ user: null, isAuthenticated: false, isLoading: false });
        }
      } else {
        set({ user: null, isAuthenticated: false, isLoading: false });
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

// =====================================================
// DEMO HELPERS - Development only
// =====================================================

// Only include demo helpers in development
const isDev = process.env.NODE_ENV === "development";

// Demo admin user
const demoAdminUser: User | null = isDev ? {
  id: "1",
  name: "Admin User",
  email: "admin@ofijan.com",
  role: "admin",
} : null;

// Demo encoder user
const demoEncoderUser: User | null = isDev ? {
  id: "2",
  name: "Encoder User",
  email: "encoder@ofijan.com",
  role: "encoder",
} : null;

// Demo teacher user
const demoTeacherUser: User | null = isDev ? {
  id: "3",
  name: "Teacher User",
  email: "teacher@ofijan.com",
  role: "teacher",
} : null;

// Helper to switch between admin, encoder, and teacher for demo purposes
// Only works in development mode
export const switchRole = (role: UserRole) => {
  if (!isDev) {
    console.warn("Demo role switching is only available in development mode");
    return;
  }
  let user: User | null = null;
  if (role === "admin") {
    user = demoAdminUser;
  } else if (role === "encoder") {
    user = demoEncoderUser;
  } else if (role === "teacher") {
    user = demoTeacherUser;
  }
  if (user) {
    useAuthStore.getState().login(user);
  }
};
