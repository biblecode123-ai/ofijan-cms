// API Service for Ofijan CMS Backend

// Backend configuration - always point to the Laravel backend
const LARAVEL_API_URL = (process.env.NEXT_PUBLIC_API_URL || 'https://ofijan.barakaagroplc.com')
  .replace(/\/api\/?$/, '');
const API_URL = `${LARAVEL_API_URL}/api/v1`;

// Fallback fetch function with timeout
async function fetchWithTimeout(
  url: string, 
  options: RequestInit, 
  timeout: number = 5000
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);
  
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    return response;
  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
}

// Intelligent backend fetch with fallback
async function fetchWithFallback(
  primaryUrl: string,
  fallbackUrl: string,
  options: RequestInit,
  endpoint: string
): Promise<{ response: Response; backend: string }> {
  console.log(`[API] Trying primary backend: ${primaryUrl}`);
  
  // Try primary backend first with timeout
  try {
    const response = await fetchWithTimeout(primaryUrl, options, 3000);
    if (response.ok) {
      console.log(`[API] Primary backend successful for ${endpoint}`);
      return { response, backend: 'primary' };
    }
    console.warn(`[API] Primary backend failed (${response.status}), trying fallback...`);
  } catch (error: any) {
    console.warn(`[API] Primary backend unreachable, trying fallback:`, error.message);
  }

  // Try fallback backend
  console.log(`[API] Trying fallback backend: ${fallbackUrl}`);
  try {
    const response = await fetchWithTimeout(fallbackUrl, options, 5000);
    if (response.ok) {
      console.log(`[API] Fallback backend successful for ${endpoint}`);
      return { response, backend: 'fallback' };
    }
    throw new Error(`Fallback backend returned ${response.status}`);
  } catch (error: any) {
    console.error(`[API] Both backends failed for ${endpoint}:`, error);
    throw new Error(`Both primary and fallback backends failed: ${error.message}`);
  }
}

// Max retries for failed requests
const MAX_RETRIES = 2;
const RETRY_DELAY = 1000; // ms

/**
 * Laravel Pagination Response Interface
 */
export interface PaginatedResponse<T> {
  current_page: number;
  data: T[];
  first_page_url: string;
  from: number;
  last_page: number;
  last_page_url: string;
  next_page_url: string | null;
  path: string;
  per_page: number;
  prev_page_url: string | null;
  to: number;
  total: number;
}

// Auth token storage - with better error handling for SSR
export const getToken = () => {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return localStorage.getItem("token");
  } catch (error) {
    console.error("[API] Error accessing localStorage:", error);
    return null;
  }
};

const setToken = (token: string) => {
  if (typeof window !== "undefined") {
    localStorage.setItem("token", token);
  }
};

const removeToken = () => {
  if (typeof window !== "undefined") {
    localStorage.removeItem("token");
  }
};

// Cache options for Next.js fetch API
interface FetchCacheOptions {
  /**
   * Cache mode for Next.js fetch
   * - 'force-cache': Use cached data if available (default)
   * - 'no-store': Don't cache, always fetch fresh data
   * - 'no-cache': Cache but revalidate every time
   * - 'only-if-cached': Only return cached data, don't fetch
   * - 'reload': Bypass cache and fetch fresh data
   */
  cache?: RequestCache;
  /**
   * Revalidation time in seconds
   * After this time, the cached data will be revalidated in the background
   */
  revalidate?: number;
  /**
   * Tags for cache invalidation
   * Can be used to invalidate specific cached requests
   */
  tags?: string[];
}

// Cache presets for different data types
const CACHE_PRESETS = {
  // Static data that rarely changes (categories, etc.) - cache for 15 minutes
  static: { cache: 'force-cache' as RequestCache, revalidate: 900 },

  // Semi-static data - cache for 5 minutes
  semiStatic: { cache: 'force-cache' as RequestCache, revalidate: 300 },

  // Dynamic data - don't cache (user-specific, real-time)
  dynamic: { cache: 'no-store' as RequestCache, revalidate: 0 },

  // User-specific data - cache briefly
  userSpecific: { cache: 'no-store' as RequestCache, revalidate: 60 },
};

/**
 * Sanitize error messages to prevent binary/base64 data from being displayed
 */
const sanitizeErrorMessage = (msg: any): string => {
  if (!msg) return '';
  const str = typeof msg === 'object' ? JSON.stringify(msg) : String(msg);
  return str
    .replace(/[A-Za-z0-9+/]{50,}[A-Za-z0-9+/=]*/g, '[DATA]')
    .replace(/[a-f0-9]{40,}/gi, '[DATA]')
    .replace(/0x[0-9a-f]+/gi, '[BIN]')
    .slice(0, 500);
};

/**
 * Handle authentication errors (401) - clear token and signal redirect to login.
 * Debounced so multiple parallel 401s only trigger one redirect.
 */
let _lastAuthErrorTime = 0;
const handleAuthError = () => {
  if (typeof window !== "undefined") {
    localStorage.removeItem("token");
    // Debounce: only dispatch event once per 2 seconds to avoid redirect storms
    const now = Date.now();
    if (now - _lastAuthErrorTime > 2000) {
      _lastAuthErrorTime = now;
      window.dispatchEvent(new CustomEvent('auth:token-expired'));
    }
  }
};

/**
 * Delay function for retries
 */
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Production-ready API fetch function with retry logic and comprehensive error handling
 * @param endpoint - API endpoint (e.g., /users, /admin/dashboard)
 * @param options - Fetch options
 * @param cacheMode - Cache preset for Next.js
 * @param retryCount - Current retry attempt (internal use)
 */
export async function fetchApi<T>(
  endpoint: string,
  options: RequestInit = {},
  cacheMode?: keyof typeof CACHE_PRESETS,
  retryCount: number = 0
): Promise<T> {
  const token = getToken();
  
  // Build headers — skip Content-Type for FormData (browser sets multipart boundary)
  const isFormData = options.body instanceof FormData;
  const headers: HeadersInit = {
    ...(!isFormData ? { "Content-Type": "application/json" } : {}),
    "Accept": "application/json",
    "X-Requested-With": "XMLHttpRequest",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  // Get cache options
  const cacheOptions = cacheMode ? CACHE_PRESETS[cacheMode] : CACHE_PRESETS.dynamic;

  let response: Response;
  let backendUsed: string;

  // Always hit Laravel backend directly
  {
    const fullUrl = `${API_URL}${endpoint}`;
    
    try {
      response = await fetch(fullUrl, {
        ...options,
        headers,
        credentials: 'include',
        next: cacheMode ? {
          revalidate: cacheOptions.revalidate,
        } : undefined,
      });
      backendUsed = 'primary';
    } catch (networkError: any) {
      console.error(`[API] Network error for ${endpoint}:`, networkError);

      if (retryCount < MAX_RETRIES && typeof navigator !== 'undefined' && navigator.onLine) {
        console.log(`[API] Retrying ${endpoint} (attempt ${retryCount + 1}/${MAX_RETRIES})...`);
        await delay(RETRY_DELAY * (retryCount + 1));
        return fetchApi<T>(endpoint, options, cacheMode, retryCount + 1);
      }

      throw new Error(
        `Network error: Unable to connect to API server. ` +
        `Please check your internet connection and verify the server is accessible.`
      );
    }
  }

  // Handle HTTP errors
  if (!response.ok) {
    // Parse error response
    let errorData: any = {};
    try {
      errorData = await response.json();
    } catch (e) {
      // If JSON parsing fails, use status text
      errorData = { message: response.statusText };
    }

    console.error(`[API] Backend returned ${response.status}:`, {
      endpoint,
      backend: backendUsed,
      status: response.status,
      statusText: response.statusText,
      parsed: errorData
    });

    // Handle specific status codes
    switch (response.status) {
      case 401:
<<<<<<< HEAD
        // Clear token and trigger re-authentication for ALL 401 errors
        // This ensures invalid/expired tokens are cleaned up and user is redirected
=======
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
        handleAuthError();
        throw new Error(errorData.message || "Authentication required. Please log in again.");

      case 403:
        throw new Error(errorData.message || "You don't have permission to access this resource.");

      case 404:
        throw new Error(errorData.message || `Resource not found: ${endpoint}`);

      case 405:
        // Method Not Allowed - backend doesn't support this HTTP method
        throw new Error(
          errorData.message || 
          `Method not allowed: The API endpoint doesn't support this operation. Please check backend configuration.`
        );

      case 422:
        // Validation errors - check both new and old formats
        if (errorData.errors) {
          const validationMessages = Object.entries(errorData.errors)
            .map(([field, messages]: [string, any]) => 
              `${field}: ${Array.isArray(messages) ? messages.join(', ') : messages}`
            )
            .join(' | ');
          throw new Error(`Validation failed: ${validationMessages}`);
        }
        // Also check for success=false format
        if (errorData.success === false && errorData.message) {
          throw new Error(errorData.message);
        }
        throw new Error(errorData.message || "Validation failed");

      case 502:
      case 503:
      case 504:
      case 522:
      case 524:
        // Gateway/timeout errors - retry
        if (retryCount < MAX_RETRIES) {
          console.log(`[API] Gateway/timeout error ${response.status}, retrying ${endpoint}...`);
          await delay(RETRY_DELAY * (retryCount + 1));
          return fetchApi<T>(endpoint, options, cacheMode, retryCount + 1);
        }
        throw new Error(
          response.status === 522
            ? `Connection timeout (522): The API server is not responding. Please try again later.`
            : response.status === 524
            ? `Origin timeout (524): The API server took too long to respond. Please try again later.`
            : `Server error (${response.status}): The API server is temporarily unavailable.`
        );

      default:
        // 500+ errors and others
        if (response.status >= 500) {
          const detail = sanitizeErrorMessage(errorData.error || errorData.message);
          throw new Error(
            detail 
              ? `Server error (${response.status}): ${detail} (Backend: ${backendUsed})` 
              : `Server error (${response.status}). Backend: ${backendUsed}`
          );
        }
        
        // Client errors (400-499) excluding those handled above
        throw new Error(
          sanitizeErrorMessage(errorData.message || errorData.error) || 
          `Request failed (${response.status}): ${response.statusText} (Backend: ${backendUsed})`
        );
    }
  }

  // Parse successful response
  let data: any;
  try {
    data = await response.json();
  } catch (e) {
    // If JSON parsing fails, return empty object
    console.warn(`[API] Non-JSON response from ${endpoint}`);
    return {} as T;
  }

  // Handle Laravel API response format
  // Laravel typically wraps responses in { success: true, data: [...] } or { data: [...] }
  if (data && data.data !== undefined) {
    // If it's a paginated response (has current_page), return the full object
    if (typeof data.current_page !== 'undefined' && Array.isArray(data.data)) {
      return data as T;
    }
    // Also keep full response if it has custom pagination/metadata at top level
    if (data.pagination || data.counts || data.meta) {
      return data as T;
    }
    // Otherwise return just the data property
    return data.data as T;
  }

  return data as T;
}

/**
 * Fetch all pages of a paginated endpoint with retry logic.
 * The backend ignores per_page param, so we must fetch each page sequentially.
 * Returns a flat array of all items across all pages.
 */
async function fetchAllPages<T>(endpoint: string, maxPages: number = 50): Promise<T[]> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "Accept": "application/json",
    "X-Requested-With": "XMLHttpRequest",
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

<<<<<<< HEAD
    try {
      const response = await fetch(pageUrl, { 
        headers,
        cache: 'no-store', // Ensure we always get fresh data for admin pages
        // Using proxy - no need for CORS or credentials
      });

      if (!response.ok) {
        // Handle 502/503/504 with retry
        if ([502, 503, 504].includes(response.status) && retryCount < MAX_RETRIES) {
          await delay(RETRY_DELAY * (retryCount + 1));
          return fetchPage(pageNum, retryCount + 1);
        }
        
        // Don't call handleAuthError here — it forcefully removes token + user and redirects.
        // Just throw so the caller can handle gracefully.
        throw new Error(`Failed to fetch page ${pageNum}: ${response.status}`);
      }

      return await response.json();
    } catch (error: any) {
      // Retry on network errors
      if (retryCount < MAX_RETRIES) {
        await delay(RETRY_DELAY * (retryCount + 1));
        return fetchPage(pageNum, retryCount + 1);
      }
      throw error;
    }
=======
  const fetchRaw = async (pageNum: number): Promise<any> => {
    const sep = endpoint.includes('?') ? '&' : '?';
    const url = `${API_URL}${endpoint}${sep}page=${pageNum}`;
    const response = await fetch(url, { headers, credentials: 'include' });
    if (!response.ok) throw new Error(`Failed to fetch ${endpoint} page ${pageNum}: ${response.status}`);
    return await response.json();
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
  };

  try {
    const firstData = await fetchRaw(1);
    
    // Check if response is paginated (Laravel common formats)
    const paginationMeta = firstData.meta?.pagination;
    const isPaginated = (firstData.meta && firstData.meta.last_page) || 
                        (paginationMeta && paginationMeta.total_pages) ||
                        (typeof firstData.current_page !== 'undefined' && typeof firstData.last_page !== 'undefined') ||
                        (firstData.pagination && typeof firstData.pagination.total_pages !== 'undefined');
    
    if (!isPaginated) {
      // Not paginated - return data directly
      if (firstData.data && Array.isArray(firstData.data)) return firstData.data;
      if (Array.isArray(firstData)) return firstData;
      return firstData.data || firstData;
    }

    // Paginated response - collect first page items
    const allItems: T[] = Array.isArray(firstData.data) ? [...firstData.data] : [];
    const lastPage = Math.min(
      firstData.meta?.last_page || 
      paginationMeta?.total_pages ||
      firstData.last_page || 
      firstData.pagination?.total_pages || 
      1, 
      maxPages
    );
    
    // Fetch remaining pages in parallel for performance
    const pagePromises = [];
    for (let page = 2; page <= lastPage; page++) {
      const sep = endpoint.includes('?') ? '&' : '?';
      const url = `${API_URL}${endpoint}${sep}page=${page}`;
      pagePromises.push(
        fetch(url, { headers, credentials: 'include' })
          .then(async (resp) => {
            if (!resp.ok) throw new Error(`Page ${page} failed`);
            return await resp.json();
          })
          .catch(e => {
            console.warn(`[API] Failed to fetch page ${page}, continuing...`, e);
            return { data: [] };
          })
      );
    }

    const results = await Promise.all(pagePromises);

    results.forEach((pageData) => {
      const items = pageData.data || pageData;
      if (Array.isArray(items)) {
        allItems.push(...items);
      }
    });

    return allItems;
  } catch (error) {
    console.error(`[API] Failed to fetch all pages for ${endpoint}:`, error);
    throw error;
  }
}

// ============ AUTHENTICATION ============

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "admin" | "encoder";
}

export interface AuthResponse {
  user: AuthUser;
  token: string;
}

export const authApi = {
  login: async (credentials: LoginCredentials): Promise<AuthResponse> => {
    try {
      const response = await fetch(`${API_URL}/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
          "X-Requested-With": "XMLHttpRequest"
        },
        credentials: 'include',
        mode: 'cors',
        body: JSON.stringify(credentials),
      });

      if (!response.ok) {
        let errorData: any = {};
        try {
          errorData = await response.json();
        } catch (e) {
          errorData = { message: response.statusText };
        }

        // Handle specific error codes
        if (response.status === 401) {
          throw new Error(errorData.message || "Invalid email or password");
        }
        if (response.status === 422 && errorData.errors) {
          const validationErrors = Object.values(errorData.errors).flat().join(', ');
          throw new Error(`Validation error: ${validationErrors}`);
        }
        if (response.status >= 500) {
          throw new Error("Server error. Please try again later.");
        }
        
        throw new Error(errorData.message || "Login failed");
      }

      const data = await response.json();
      // API returns { success, message, data: { user, token } }
      const token = data.data?.token || data.token;
      const userData = data.data?.user || data.user;
      
      if (!token) {
        throw new Error("No token received from server");
      }
      
      setToken(token);
      return { user: userData, token };
    } catch (error: any) {
      // Re-throw network errors with helpful message
      if (error.message?.includes('fetch') || error.message?.includes('network')) {
        throw new Error(`Network error: Unable to connect to server at ${API_URL}`);
      }
      throw error;
    }
  },

  logout: async () => {
    try {
      const token = getToken();
      if (!token) {
        removeToken();
        return;
      }

      const response = await fetch(`${API_URL}/logout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        credentials: 'include',
        mode: 'cors',
      });

      // Handle 401 gracefully - token is already invalid/expired
      if (response.status === 401) {
        removeToken();
        return;
      }
    } catch (error) {
      // Network error - just clean up locally
      console.warn('[Auth] Logout request failed, cleaning up locally');
    } finally {
      removeToken();
    }
  },

  getCurrentUser: async (): Promise<AuthUser> => {
    return fetchApi<AuthUser>("/user");
  },

  register: async (data: { name: string; email: string; password: string; role?: string }) => {
    try {
      const response = await fetch(`${API_URL}/register`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        credentials: 'include',
        mode: 'cors',
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        let errorData: any = {};
        try {
          errorData = await response.json();
        } catch (e) {
          errorData = { message: response.statusText };
        }

        if (response.status === 422 && errorData.errors) {
          const validationErrors = Object.values(errorData.errors).flat().join(', ');
          throw new Error(`Validation error: ${validationErrors}`);
        }
        
        throw new Error(errorData.message || "Registration failed");
      }

      const result = await response.json();
      // API returns { success, message, data: { user, token } }
      const token = result.data?.token || result.token;
      const userData = result.data?.user || result.user;
      
      if (token) {
        setToken(token);
      }
      
      return { user: userData, token };
    } catch (error: any) {
      if (error.message?.includes('fetch') || error.message?.includes('network')) {
        throw new Error(`Network error: Unable to connect to server at ${API_URL}`);
      }
      throw error;
    }
  },

  verifyEmail: async (token: string) => {
    const response = await fetch(`${API_URL}/verify-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || "Email verification failed");
    }

    return response.json();
  },

  resendVerification: async () => {
    const response = await fetch(`${API_URL}/resend-verification`, {
      method: "POST",
      headers: { 
        "Content-Type": "application/json",
        Authorization: `Bearer ${getToken()}`
      },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || "Failed to resend verification email");
    }

    return response.json();
  },
};

// Types for API responses
// Admin Dashboard - uses snake_case to match API response
export interface AdminDashboardData {
  total_users: number;
  total_questions: number;
  total_exams: number;
  total_categories: number;
  active_students: number;
  pending_questions: number;
  total_exam_attempts: number;
  completed_attempts: number;
}

// Admin Stats - growth percentages
export interface AdminStatsData {
  total_users: { count: number; percentage: number; vs_last_month: string };
  total_questions: { count: number; percentage: number; vs_last_month: string };
  active_exams: { count: number; percentage: number; vs_last_month: string };
}

// Detailed Analytics - temporal and categorical
export interface JobAnalyticsData {
  total_jobs: number;
  departments: Record<string, number>;
  skills: Record<string, number>;
  locations: Record<string, number>;
  salaries: Array<{ range: string; count: number }>;
  hiring_trends: Array<{ month: string; jobs: number }>;
  recent_jobs: Array<{
    id: number;
    title: string;
    department: string;
    date: string;
    status?: string;
    ai_match?: number;
  }>;
}

export interface CareerAnalyticsData {
  total_cvs: number;
  total_preferences: number;
  cv_activity_trends: Array<{ month: string; cvs: number }>;
  top_career_categories: Array<{ name: string; value: number }>;
  summary: {
    active_profiles: number;
    market_interest: number;
    completion_rate: number;
  };
}

export interface DetailedAnalyticsData {
  attempts: {
    daily: number;
    weekly: number;
    monthly: number;
    lifetime: number;
  };
  categories: Array<{
    id: number;
    name: string;
    exam_count: number;
    question_count: number;
    student_engagement: number;
    total_attempts: number;
  }>;
}

// Legacy DashboardStats for backwards compatibility
export interface DashboardStats {
  totalUsers: number;
  totalQuestions: number;
  totalExams: number;
  totalQuizzes: number;
  userGrowthPercentage: number;
  questionGrowthPercentage: number;
  examGrowthPercentage: number;
  userGrowth: { month: string; users: number }[];
  examAttempts: { day: string; attempts: number }[];
  submissions: { month: string; submissions: number }[];
  recentActivity: Activity[];
}

export interface Activity {
  id: number;
  user: string;
  action: string;
  type: string;
  time: string;
  status: string;
}

export interface QuestionStats {
  total: number;
  approved: number;
  pending: number;
  rejected: number;
  byDifficulty: { difficulty: string; count: number; color: string }[];
  bySubject: { subject: string; total: number; approved: number; pending: number; rejected: number }[];
}

export interface ExamStats {
  total: number;
  active: number;
  byCategory: { category: string; count: number }[];
}

export interface UserStats {
  total: number;
  active: number;
  inactive: number;
  byRole: { role: string; total: number; active: number; inactive: number }[];
  growth: { month: string; users: number }[];
}

export interface TopicStats {
  total: number;
  active: number;
  byDifficulty: { difficulty: string; count: number }[];
}

export interface CategoryStats {
  total: number;
  withExams: number;
  withQuestions: number;
}

// ============ USER MANAGEMENT ============

export interface User {
  id: string;
  name: string;
  email: string;
  role: "student" | "encoder" | "admin" | "teacher";
  user_type?: "student" | "encoder" | "admin" | "teacher";
  type?: "student" | "encoder" | "admin" | "teacher";
  is_active: boolean;
  is_premium: boolean;
  premium_expires_at?: string;
  subscription_plan_id?: number;
  must_change_password: boolean;
  created_at: string;
  updated_at: string;
}

// ============ PROFILE (Authenticated User) ============

export interface ProfileUser {
  id: string;
  name: string;
  email: string;
  role: "admin" | "encoder" | "teacher" | "student";
  phone_number?: string | null;
  gender?: string | null;
  department?: string | null;
  university_id?: number | null;
  university?: University | null;
  profile_completion_percentage?: number;
  avatar?: string;
  is_active?: boolean;
  is_premium?: boolean;
  premium_expires_at?: string;
  must_change_password?: boolean;
  email_verified_at?: string | null;
  created_at: string;
  updated_at: string;
}

export const profileApi = {
  get: () => fetchApi<ProfileUser>("/user"),
  update: (data: {
    name?: string;
    phone_number?: string | null;
    gender?: string | null;
    department?: string | null;
    university_id?: number | null;
  }) => fetchApi<ProfileUser>("/user/update-profile", {
    method: "PUT",
    body: JSON.stringify(data),
  }),
};

export const userApi = {
  getAll: (params?: { page?: number; limit?: number; role?: string; q?: string }) => {
    const searchParams = new URLSearchParams();
    if (params?.page) searchParams.append("page", params.page.toString());
    if (params?.limit) searchParams.append("per_page", params.limit.toString());
    if (params?.role && params.role !== "all" && params.role !== "premium") {
      searchParams.append("role", params.role);
    }
    if (params?.role === "premium") {
      searchParams.append("is_premium", "1");
    }
    if (params?.q) {
      searchParams.append("q", params.q);
    }
    const query = searchParams.toString();
    return fetchApi<PaginatedResponse<User>>(`/users${query ? `?${query}` : ""}`);
  },
  getAllAdmin: (params?: { page?: number; limit?: number; role?: string; q?: string }) => {
    const searchParams = new URLSearchParams();
    if (params?.page) searchParams.append("page", params.page.toString());
    if (params?.limit) searchParams.append("limit", params.limit.toString());
    if (params?.role && params.role !== "all" && params.role !== "premium") {
      searchParams.append("role", params.role);
    }
    if (params?.role === "premium") {
      searchParams.append("is_premium", "1");
    }
    if (params?.q) {
      searchParams.append("search", params.q);
    }
    const query = searchParams.toString();
    return fetchApi<PaginatedResponse<User>>(`/admin/users${query ? `?${query}` : ""}`);
  },
  getAllNoPagination: async (): Promise<User[]> => {
    try {
      // Use the dedicated fetchAllPages helper to get ALL records across all pages
      return await fetchAllPages<User>("/users");
    } catch (error) {
      console.error("[API] getAllNoPagination error:", error);
      
      // Fallback
      try {
        const response = await fetchApi<any>("/users?per_page=500");
        if (!response) return [];
        if (Array.isArray(response)) return response;
        if (response.data && Array.isArray(response.data)) return response.data;
        return [];
      } catch (innerError) {
        return [];
      }
    }
  },
  getStats: () => fetchApi<any>("/admin/users/stats"),
  getById: (id: string) => fetchApi<User>(`/users/${id}`),
  create: async (data: any): Promise<User> => {
    const payloads = [
      { endpoint: "/admin/users", body: data },
      { endpoint: "/users", body: data },
      { endpoint: "/register", body: { ...data, password_confirmation: data.password } },
    ];
    let lastErr: any;
    for (const p of payloads) {
      try {
        return await fetchApi<User>(p.endpoint, { method: "POST", body: JSON.stringify(p.body) });
      } catch (err: any) {
        lastErr = err;
      }
    }
    throw lastErr || new Error("All user creation endpoints failed");
  },
  update: (id: string, data: Partial<User>) =>
    fetchApi<User>(`/users/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: string) => fetchApi<void>(`/users/${id}`, { method: "DELETE" }),
  activate: (id: string) => fetchApi<User>(`/users/${id}/activate`, { method: "PUT" }),
  deactivate: (id: string) => fetchApi<User>(`/users/${id}/deactivate`, { method: "PUT" }),
  changePassword: (id: string, data: { current_password?: string; password: string; password_confirmation: string }) =>
    fetchApi<User>(`/users/${id}/change-password`, { method: "PUT", body: JSON.stringify(data) }),
  // Get all users with role info
  getEncoders: async (): Promise<User[]> => {
    try {
      const response: any = await fetchApi<any>("/users");
      const users: User[] = Array.isArray(response) ? response : response?.data || [];
      return users.filter((u) => u.role === "encoder");
    } catch {
      try {
        const paged = await userApi.getAll({ role: "encoder", limit: 500 });
        const list: User[] = Array.isArray(paged) ? paged : paged?.data || [];
        return list;
      } catch {
        return [];
      }
    }
  },

  // CV & Career Features
  saveCvData: (data: any) =>
    fetchApi<any>("/user/cv-data", { method: "POST", body: JSON.stringify({ cv_data: data }) }),
  getCvData: () => fetchApi<any>("/user/cv-data"),
  saveJobPreferences: (data: any) =>
    fetchApi<any>("/user/job-preferences", { method: "POST", body: JSON.stringify(data) }),
  getJobPreferences: () => fetchApi<any>("/user/job-preferences"),
  generateApplicationLetter: (jobDescription: string, tone: string = "professional") =>
    fetchApi<{ letter: string }>("/user/generate-application-letter", {
      method: "POST",
      body: JSON.stringify({ 
        job_description: jobDescription,
        tone: tone
      })
    }),
  refineCvContent: (content: string) =>
    fetchApi<string>("/user/refine-cv-content", {
      method: "POST",
      body: JSON.stringify({ content })
    }),
};

// ============ MILESTONES ============

export interface Milestone {
  id: number;
  encoder_id: string;
  encoder_name?: string;
  encoder_email?: string;
  title: string;
  description?: string;
  target_type: "questions" | "exams" | "quizzes" | "students";
  target_count: number;
  current_count: number;
  start_date: string;
  end_date: string;
  status: "active" | "completed" | "failed";
  is_achieved: boolean;
  created_at: string;
  updated_at: string;
}

export interface MilestoneCreatePayload {
  encoder_id: string;
  title: string;
  description?: string;
  target_type: "questions" | "exams" | "quizzes" | "students";
  target_count: number;
  start_date: string;
  end_date: string;
  period_start?: string;
  period_end?: string;
}

// ============ COLLEGES & DEPARTMENTS ============

export interface College {
  id: number;
  name: string;
  abbreviation?: string;
  description?: string;
  created_at: string;
}

export interface Department {
  id: number;
  name: string;
  college_id: number;
  college?: College;
  category_id?: number;
  category?: ExamCategory;
  description?: string;
  created_at: string;
}

export interface University {
  id: number;
  name_en: string;
  name_am?: string;
  institution_type?: string;
  generation?: number;
  distance_from_aa_km?: number;
  weather_description?: string;
  cafe_quality_info?: string;
  restroom_condition?: string;
  utilities_status?: string;
  cost_of_living_index?: string;
  official_website?: string;
  general_notes?: string;
  reviews_count?: number;
  reviews_avg_rating?: number;
  campuses?: any[];
  created_at?: string;
}

export const universityApi = {
  getAll: () => fetchAllPages<University>("/universities"),
  getById: (id: number) => fetchApi<University>(`/universities/${id}`),
  create: (data: Partial<University>) =>
    fetchApi<University>("/universities", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<University>) =>
    fetchApi<University>(`/universities/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/universities/${id}`, { method: "DELETE" }),
};

export const collegeApi = {
  getAll: () => fetchAllPages<College>("/colleges"),
<<<<<<< HEAD
  getPaginated: (page = 1, perPage = 10) => fetchApi<PaginatedResponse<College>>(`/colleges?page=${page}&per_page=${perPage}`),
  getAllSimple: () => fetchApi<College[]>("/colleges/list-all"),
=======
  getAllSimple: () => fetchAllPages<College>("/colleges"),
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
  getById: (id: number) => fetchApi<College>(`/colleges/${id}`),
  create: async (data: Partial<College>) => {
    const endpoints = ["/colleges", "/admin/colleges", "/colleges/create"];
    for (const ep of endpoints) {
      try {
        return await fetchApi<College>(ep, { method: "POST", body: JSON.stringify(data) });
      } catch { /* try next */ }
    }
    throw new Error("All college creation endpoints failed");
  },
  update: (id: number, data: Partial<College>) =>
    fetchApi<College>(`/colleges/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/colleges/${id}`, { method: "DELETE" }),
};

export const departmentApi = {
  getAll: () => fetchAllPages<Department>("/departments"),
<<<<<<< HEAD
  getPaginated: (page = 1, perPage = 10) => fetchApi<PaginatedResponse<Department>>(`/departments?page=${page}&per_page=${perPage}`),
  getAllSimple: async () => { try { return await fetchApi<Department[]>("/departments/list-all"); } catch { return await fetchAllPages<Department>("/departments"); } },
=======
  getAllSimple: () => fetchAllPages<Department>("/departments"),
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
  getById: (id: number) => fetchApi<Department>(`/departments/${id}`),
  getByCollege: (collegeId: number) => fetchApi<Department[]>(`/colleges/${collegeId}/departments`),
  create: async (data: Partial<Department>) => {
    const endpoints = ["/departments", "/admin/departments", "/departments/create"];
    for (const ep of endpoints) {
      try {
        return await fetchApi<Department>(ep, { method: "POST", body: JSON.stringify(data) });
      } catch { /* try next */ }
    }
    throw new Error("All department creation endpoints failed");
  },
  update: async (id: number, data: Partial<Department>) => {
    const endpoints = [`/departments/${id}`, `/admin/departments/${id}`];
    for (const ep of endpoints) {
      try {
        return await fetchApi<Department>(ep, { method: "PUT", body: JSON.stringify(data) });
      } catch {
        try {
          return await fetchApi<Department>(ep, { method: "PATCH", body: JSON.stringify(data) });
        } catch { /* try next endpoint */ }
      }
    }
    throw new Error("All department update endpoints failed");
  },
  delete: (id: number) => fetchApi<void>(`/departments/${id}`, { method: "DELETE" }),
};

// ============ COURSES & CHAPTERS ============

export interface Course {
  id: number;
  code?: string;
  name: string;
  description?: string;
  credit_hours?: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  departments?: Department[];
  chapters?: Chapter[];
}

export interface Chapter {
  id: number;
  course_id: number;
  name: string;
  order_index: number;
  description?: string;
  learning_objectives?: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
  course?: Course;
  topics_count?: number;
  topics?: Topic[];
}

export const courseApi = {
  getAll: (params?: { department_id?: number; search?: string; per_page?: number; region?: string }) => {
    if (params?.department_id && params?.region) {
      const query = new URLSearchParams();
      query.append('region', params.region);
      if (params?.search) query.append('search', params.search);
      if (params?.per_page) query.append('per_page', String(params.per_page));
      const qs = query.toString();
      return fetchApi<any>(`/courses/department/${params.department_id}${qs ? `?${qs}` : ''}`);
    }
    const query = new URLSearchParams();
    if (params?.department_id) query.append('department_id', String(params.department_id));
    if (params?.search) query.append('search', params.search);
    if (params?.per_page) query.append('per_page', String(params.per_page));
    const qs = query.toString();
    return fetchApi<any>(`/courses${qs ? `?${qs}` : ''}`);
  },
  getByDepartment: (departmentId: number) =>
    fetchApi<Course[]>(`/courses/department/${departmentId}`),
  getById: (id: number) => fetchApi<Course>(`/courses/${id}`),
  create: (data: Partial<Course> & { department_ids?: number[]; department_id?: number }) =>
    fetchApi<Course>("/courses", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<Course> & { department_ids?: number[]; department_id?: number }) =>
    fetchApi<Course>(`/courses/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/courses/${id}`, { method: "DELETE" }),
};

export const chapterApi = {
  getAll: (params?: { course_id?: number; search?: string; per_page?: number }) => {
    const query = new URLSearchParams();
    if (params?.course_id) query.append('course_id', String(params.course_id));
    if (params?.search) query.append('search', params.search);
    if (params?.per_page) query.append('per_page', String(params.per_page));
    const qs = query.toString();
    return fetchApi<any>(`/chapters${qs ? `?${qs}` : ''}`);
  },
  getByCourse: (courseId: number) =>
    fetchApi<Chapter[]>(`/chapters/course/${courseId}`),
  getById: (id: number) => fetchApi<Chapter>(`/chapters/${id}`),
  create: (data: Partial<Chapter>) =>
    fetchApi<Chapter>("/chapters", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<Chapter>) =>
    fetchApi<Chapter>(`/chapters/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/chapters/${id}`, { method: "DELETE" }),
};

export const subtopicApi = {
  getAll: (params?: { topic_id?: number; per_page?: number }) => {
    const query = new URLSearchParams();
    if (params?.topic_id) query.append('topic_id', String(params.topic_id));
    if (params?.per_page) query.append('per_page', String(params.per_page));
    const qs = query.toString();
    return fetchApi<any>(`/subtopics${qs ? `?${qs}` : ''}`);
  },
  getByTopic: (topicId: number) =>
    fetchApi<any[]>(`/subtopics/topic/${topicId}`),
  getById: (id: number) => fetchApi<any>(`/subtopics/${id}`),
  create: (data: any) =>
    fetchApi<any>("/subtopics", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<any>) =>
    fetchApi<any>(`/subtopics/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/subtopics/${id}`, { method: "DELETE" }),
};

export const milestoneApi = {
  getAll: async () => { try { return await fetchApi<Milestone[]>("/milestones"); } catch { return []; } },
  getById: async (id: number) => { try { return await fetchApi<Milestone>(`/milestones/${id}`); } catch { return null as any; } },
  create: async (data: MilestoneCreatePayload) => {
    const endpoints = ["/milestones", "/admin/milestones", "/milestones/create"];
    for (const ep of endpoints) {
      try {
        return await fetchApi<Milestone>(ep, { method: "POST", body: JSON.stringify(data) });
      } catch { /* try next */ }
    }
    return null as any;
  },
  update: async (id: number, data: Partial<MilestoneCreatePayload>) => { try { return await fetchApi<Milestone>(`/milestones/${id}`, { method: "PUT", body: JSON.stringify(data) }); } catch { return null as any; } },
  delete: async (id: number) => { try { await fetchApi<void>(`/milestones/${id}`, { method: "DELETE" }); } catch { /* noop */ } },
  getByEncoder: async (encoderId: string) => { try { return await fetchApi<Milestone[]>(`/milestones/encoder/${encoderId}`); } catch { return []; } },
  getActive: async () => { try { return await fetchApi<Milestone[]>("/milestones/active"); } catch { return []; } },
  getCompleted: async () => { try { return await fetchApi<Milestone[]>("/milestones/completed"); } catch { return []; } },
  markAchieved: async (id: number) => { try { return await fetchApi<Milestone>(`/milestones/${id}/mark-achieved`, { method: "POST" }); } catch { return null as any; } },
  resetProgress: async (id: number) => { try { return await fetchApi<Milestone>(`/milestones/${id}/reset-progress`, { method: "POST" }); } catch { return null as any; } },
};

// ============ EXAM CATEGORIES ============

export interface ExamCategory {
  id: number;
  name?: string;
  category_name?: string;
  slug?: string;
  description?: string;
  is_active?: boolean; // Backend doesn't support this, but keep for compatibility
  created_at: string;
}

export const categoryApi = {
  getAll: () => fetchAllPages<ExamCategory>("/exam-categories"),
  getById: (id: number) => fetchApi<ExamCategory>(`/exam-categories/${id}`),
  create: (data: Partial<ExamCategory>) =>
    fetchApi<ExamCategory>("/exam-categories", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<ExamCategory>) =>
    fetchApi<ExamCategory>(`/exam-categories/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/exam-categories/${id}`, { method: "DELETE" }),
  getStatistics: () => fetchApi<any>("/exam-categories/statistics"),
  search: (query: string) => fetchApi<ExamCategory[]>(`/exam-categories/search?q=${query}`),
  getByName: (name: string) => fetchApi<ExamCategory[]>(`/exam-categories/name/${name}`),
  getWithTopicsQuestions: () => fetchApi<any>("/exam-categories/distribution"),
  getDashboard: () => fetchApi<any>("/exam-categories/dashboard"),
  test: () => fetchApi<any>("/exam-categories/test"),
};

// Exam Types API - fetch from database or use defaults
interface ExamType {
  id: number;
  name: string;
  description?: string;
  is_active: boolean;
  question_groups?: QuestionGroup[];
  instructions?: Instruction[];
}

export interface QuestionGroup {
  id: number;
  exam_id: number;
  title: string;
  description?: string;
  order_index: number;
  questions?: Question[];
  instructions?: Instruction[];
}

export interface Instruction {
  id: number;
  content: string;
  type: "global" | "exam" | "passage" | "group" | "question";
  context_type?: string | null;
  context_id?: number | null;
  order_index: number;
  is_active: boolean;
}

// Default exam types (fallback if API doesn't exist)
const DEFAULT_EXAM_TYPES = [
  { id: 1, name: "practice", description: "Practice exams for learning", is_active: true },
  { id: 2, name: "mock", description: "Mock exams simulating real tests", is_active: true },
  { id: 3, name: "live", description: "Live competitive exams", is_active: true },
];

// ============ UNIVERSITIES ============

export interface University {
  id: number;
  name_am: string;
  name_en: string;
  institution_type: 'Public' | 'Private';
  generation?: number | null;
  distance_from_aa_km: number;
  weather_description: string;
  cafe_quality_info: string;
  restroom_condition?: string | null;
  utilities_status: string;
  cost_of_living_index: 'Low' | 'Medium' | 'High';
  official_website?: string | null;
  general_notes?: string | null;
  created_at: string;
  updated_at: string;
  campuses?: Campus[];
  travel_route?: TravelRoute;
  social_media_handles?: SocialMediaHandle[];
  reviews_count?: number;
  reviews_avg_rating?: number;
}

export interface Campus {
  id: number;
  university_id: number;
  campus_name: string;
  city: string;
  departments_summary?: string | null;
  created_at: string;
  updated_at: string;
}

export interface TravelRoute {
  id: number;
  university_id: number;
  primary_transport: 'Bus' | 'Flight' | 'Both';
  aa_departure_terminal?: string | null;
  major_transit_cities?: any;
  estimated_duration?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SocialMediaHandle {
  id: number;
  university_id: number;
  platform_name: 'Telegram' | 'Facebook' | 'TikTok' | 'YouTube' | 'X';
  handle_url: string;
  created_at: string;
  updated_at: string;
}

export const universityApi = {
  getAll: (params?: { type?: 'Public' | 'Private' }) => {
    const queryParams = new URLSearchParams();
    if (params?.type) queryParams.append('type', params.type);
    const queryString = queryParams.toString();
    return fetchApi<University[]>(`/universities${queryString ? `?${queryString}` : ''}`);
  },
  getById: (id: number) => fetchApi<University>(`/universities/${id}`),
  create: async (data: Partial<University>) => {
    const endpoints = ["/admin/universities", "/universities"];
    for (const ep of endpoints) {
      try {
        return await fetchApi<University>(ep, { method: "POST", body: JSON.stringify(data) });
      } catch { /* try next */ }
    }
    throw new Error("All university creation endpoints failed");
  },
  update: async (id: number, data: Partial<University>) => {
    const endpoints = [`/admin/universities/${id}`, `/universities/${id}`];
    for (const ep of endpoints) {
      try {
        return await fetchApi<University>(ep, { method: "PUT", body: JSON.stringify(data) });
      } catch { /* try next */ }
    }
    throw new Error("All university update endpoints failed");
  },
  delete: async (id: number) => {
    const endpoints = [`/admin/universities/${id}`, `/universities/${id}`];
    for (const ep of endpoints) {
      try {
        return await fetchApi<void>(ep, { method: "DELETE" });
      } catch { /* try next */ }
    }
    throw new Error("All university delete endpoints failed");
  },
};

export const examTypeApi = {
  getAll: async (): Promise<ExamType[]> => {
    try {
      const data = await fetchApi<ExamType[]>("/exam-types");
      return data || DEFAULT_EXAM_TYPES;
    } catch {
      return DEFAULT_EXAM_TYPES;
    }
  },
  getActive: async (): Promise<ExamType[]> => {
    try {
      const data = await fetchApi<ExamType[]>("/exam-types/active");
      return data || DEFAULT_EXAM_TYPES;
    } catch (error) {
      return DEFAULT_EXAM_TYPES.filter(t => t.is_active);
    }
  },
};

// ============ TOPICS ============

export interface Topic {
  id: number;
  name?: string;
  topic_name?: string;
  category_id: number;
  difficulty?: "easy" | "medium" | "hard";
  difficulty_level?: "beginner" | "intermediate" | "advanced";
  is_active: boolean;
  tags?: string[];
  created_at: string;
}

export interface TopicGroupedWithStats {
  id: number;
  topic_id: number;
  topic_name: string;
  category_id?: number;
  category_name?: string;
  difficulty?: "easy" | "medium" | "hard";
  is_active: boolean;
  questions_count: number;
  exams_count: number;
  approved_questions?: number;
  pending_questions?: number;
  avg_exam_duration?: number;
  avg_points?: number;
  popularity_score?: number;
  exam_categories?: string[];
  question_types?: string[];
  student_attempts?: number;
  difficulty_distribution?: {
    easy: number;
    medium: number;
    hard: number;
  };
  created_at: string;
}

export const topicApi = {
  getAll: (params?: { chapter_id?: number; search?: string; per_page?: number }) => {
    const query = new URLSearchParams();
    if (params?.chapter_id) query.append('chapter_id', String(params.chapter_id));
    if (params?.search) query.append('search', params.search);
    if (params?.per_page) query.append('per_page', String(params.per_page));
    const qs = query.toString();
    return fetchApi<any>(`/topics${qs ? `?${qs}` : ''}`);
  },
  getAllNoPagination: async (): Promise<Topic[]> => {
    try {
      const response = await fetchApi<any>("/topics?per_page=500");
      if (!response) return [];
      if (Array.isArray(response)) return response;
      if (response.data && Array.isArray(response.data)) return response.data;
      return [];
    } catch (error) {
      console.error("[API] getAllNoPagination error:", error);
      return [];
    }
  },
  getById: (id: number) => fetchApi<Topic>(`/topics/${id}`),
  getByChapter: (chapterId: number) => fetchApi<any>(`/topics/chapter/${chapterId}`),
  create: (data: Partial<Topic>) =>
    fetchApi<Topic>("/topics", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<Topic>) =>
    fetchApi<Topic>(`/admin/topics/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/admin/topics/${id}`, { method: "DELETE" }),
  getByCategory: (categoryId: number) => fetchApi<Topic[]>(`/topics/category/${categoryId}`),
  getByDifficulty: (difficulty: string) => fetchApi<Topic[]>(`/topics/difficulty/${difficulty}`),
  getActive: () => fetchApi<Topic[]>("/topics/active"),
  search: (query: string, categoryId?: number) => {
    const params = new URLSearchParams({ query, admin: "true" });
    if (categoryId) params.append("category_id", String(categoryId));
    return fetchApi<Topic[]>(`/topics/search?${params.toString()}`);
  },
  getStatistics: () => fetchApi<any>("/topics/statistics"),
  getDashboard: () => fetchApi<any>("/topics/dashboard"),
  activate: (id: number) => fetchApi<Topic>(`/topics/${id}/activate`, { method: "POST" }),
  deactivate: (id: number) => fetchApi<Topic>(`/topics/${id}/deactivate`, { method: "POST" }),
  getWithQuestionsCount: () => fetchApi<any>("/topics?per_page=100"),
  getAnalytics: (id: number) => fetchApi<any>(`/admin/topics/${id}/analytics`),
  getQuestions: (id: number) => fetchApi<any>(`/admin/topics/${id}/questions`),
  getApprovedQuestions: (id: number) => fetchApi<any>(`/admin/topics/${id}/questions/approved`),
  getQuestionsByDifficulty: (id: number, difficulty: string) =>
    fetchApi<any>(`/topics/${id}/questions/difficulty/${difficulty}`),
  getGroupedWithStats: (categoryId?: number) => {
    const params = new URLSearchParams();
    if (categoryId) params.append("category_id", categoryId.toString());
    const query = params.toString();
    return fetchApi<TopicGroupedWithStats[]>(`/topics/grouped${query ? `?${query}` : ""}`);
  },
  getTopPopular: (limit: number = 5, categoryId?: number) => {
    const params = new URLSearchParams();
    params.append("limit", limit.toString());
    if (categoryId) params.append("category_id", categoryId.toString());
    return fetchApi<TopicGroupedWithStats[]>(`/topics/popular?${params.toString()}`);
  },
  // NEW: Get topics with many questions (from API documentation)
  getWithManyQuestions: (minQuestions: number = 3, categoryId?: number) => {
    const params = new URLSearchParams();
    params.append("min_questions", minQuestions.toString());
    if (categoryId) params.append("category_id", categoryId.toString());
    return fetchApi<any>(`/topics/with-many-questions?${params.toString()}`);
  },
  // NEW: Get topics with question count (CORE FEATURE)
  getWithCount: () => fetchApi<any>("/topics-with-count"),
  // NEW: Get topic questions (public endpoint)
  getQuestionsPublic: (id: number) => fetchApi<any>(`/topics/${id}/questions`),
  // NEW: Create exam from topic
  createExamFromTopic: (data: { topic_id: number; category_id?: number; limit?: number }) =>
    fetchApi<any>("/exams/from-topic", { method: "POST", body: JSON.stringify(data) }),
};

// ============ QUESTIONS ============

export interface QuestionOption {
  id: number;
  question_id: number;
  option_text: string;
  is_correct: boolean;
  order_number?: number;
}

export interface MatchingPair {
  id?: number;
  question_id?: number;
  left_item: string;
  right_item: string;
}

export interface Question {
  id: number;
  question_text: string;
  question_type: "mcq" | "true_false" | "short_answer" | "essay" | "matching";
  exam_id: number;
  topic_id?: number;
  sub_topic_id?: number; // NEW: Primary curriculum anchor
  exam?: Exam;
  topic?: Topic;
  sub_topic?: SubTopic; // NEW: SubTopic relationship
  course_id?: number; // Legacy field (kept for backward compatibility)
  chapter_id?: number; // Legacy field (kept for backward compatibility)
  course?: Course; // NEW: Course relationship
  chapter?: Chapter; // NEW: Chapter relationship
  creator_id: number;
  status?: "pending" | "approved" | "rejected" | "draft" | "published";
  is_complete?: boolean;
  approved?: boolean;
  points?: number;
  question_image?: string;
  explanation?: string;
  answer?: string;
  options?: QuestionOption[];
  matching_pairs?: MatchingPair[];
  images?: Array<{
    id: number;
    url: string;
    image_url: string;
    sort_order: number;
  }>;
<<<<<<< HEAD
  difficulty?: "easy" | "medium" | "hard"; // NEW: Admin-controlled difficulty
  domain?: "cognitive" | "affective" | "psychomotor"; // NEW: Learning domain
=======
  difficulty?: string;
  knowledge_domain?: string;
  bloom_level?: string;
  sub_topic_id?: number;
  sub_topic?: { id: number; name: string; topic_name?: string };
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
  group_id?: number;
  group?: QuestionGroup;
  instructions?: Instruction[];
  merged_instructions?: Array<{
    id: number;
    content: string;
    type: string;
    order_index: number;
  }>;
  passage_id?: number;
  passage?: Passage;
  created_at: string;
  updated_at: string;
}


export interface QuestionWithOptions extends Question {
  options: QuestionOption[];
}

export interface QuestionOption {
  id: number;
  question_id: number;
  option_text: string;
  is_correct: boolean;
  column_a?: string; // For matching questions
  column_b?: string; // For matching questions
  order: number;
}

export const questionApi = {
  // Admin endpoints
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    course_id?: number;
    chapter_id?: number;
    topic_id?: number;
    sub_topic_id?: number;
    domain?: string;
    difficulty?: string;
    question_type?: string;
  }): Promise<PaginatedResponse<Question>> => {
    try {
      const queryParams = new URLSearchParams();
      if (params?.page) queryParams.append('page', params.page.toString());
      if (params?.limit) queryParams.append('limit', params.limit.toString());
      if (params?.search) queryParams.append('search', params.search);
      if (params?.course_id) queryParams.append('course_id', params.course_id.toString());
      if (params?.chapter_id) queryParams.append('chapter_id', params.chapter_id.toString());
      if (params?.topic_id) queryParams.append('topic_id', params.topic_id.toString());
      if (params?.sub_topic_id) queryParams.append('sub_topic_id', params.sub_topic_id.toString());
      if (params?.domain) queryParams.append('domain', params.domain);
      if (params?.difficulty) queryParams.append('difficulty', params.difficulty);
      if (params?.question_type) queryParams.append('question_type', params.question_type);

      const url = queryParams.toString() ? `/questions?${queryParams.toString()}` : '/questions';
      const response = await fetchApi<PaginatedResponse<Question>>(url);
      return response || { data: [], current_page: 1, per_page: 20, total: 0, last_page: 1, first_page_url: '', from: 1, last_page_url: '', next_page_url: null, path: '', prev_page_url: null, to: 0 };
    } catch (error) {
      console.error("[API] questionApi.getAll error:", error);
      return { data: [], current_page: 1, per_page: 20, total: 0, last_page: 1, first_page_url: '', from: 1, last_page_url: '', next_page_url: null, path: '', prev_page_url: null, to: 0 };
    }
  },
  getById: (id: number) => fetchApi<Question>(`/questions/${id}`),
  create: (data: Partial<Question>) =>
    fetchApi<Question>("/questions", { method: "POST", body: JSON.stringify(data) }),
  createMultiple: (data: { questions: any[] }) =>
    fetchApi<any>("/questions/multiple", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<Question>) =>
    fetchApi<Question>(`/questions/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/questions/${id}`, { method: "DELETE" }),
  approve: (id: number) => fetchApi<Question>(`/questions/${id}/approve`, { method: "PUT" }),
  reject: (id: number) => fetchApi<Question>(`/questions/${id}/reject`, { method: "PUT" }),

  // Query endpoints
  getByTopic: (topicId: number) => fetchApi<PaginatedResponse<Question>>(`/questions/topic/${topicId}`),
  getBySubTopic: (subTopicId: number) => fetchApi<PaginatedResponse<Question>>(`/questions/sub-topic/${subTopicId}`),
  getByType: (type: string) => fetchApi<PaginatedResponse<Question>>(`/questions/type/${type}`),
  getApproved: () => fetchApi<PaginatedResponse<Question>>("/questions/approved"),
  getPending: () => fetchApi<PaginatedResponse<Question>>("/questions/pending"),
  getByCreator: (creatorId: number) => fetchApi<PaginatedResponse<Question>>(`/questions/creator/${creatorId}`),
  search: (query: string) => fetchApi<PaginatedResponse<Question>>(`/questions/search?q=${query}`),
  getWithOptions: () => fetchApi<PaginatedResponse<QuestionWithOptions>>("/questions/with-options"),
  getWithoutOptions: () => fetchApi<PaginatedResponse<Question>>("/questions/without-options"),
  getStatistics: () => fetchApi<QuestionStats>("/questions/statistics"),
  getRandom: (limit?: number) => fetchApi<Question[]>(`/questions/random${limit ? `?limit=${limit}` : ""}`),
  getExamPrep: () => fetchApi<Question[]>("/questions/exam-prep"),
  bulkApprove: (ids: number[]) => fetchApi<any>("/questions/bulk-approve", { method: "POST", body: JSON.stringify({ ids }) }),
  bulkReject: (ids: number[]) => fetchApi<any>("/questions/bulk-reject", { method: "POST", body: JSON.stringify({ ids }) }),

  // Question Shuffle Rules
  getShuffleRule: (questionId: number) => fetchApi<any>(`/questions/${questionId}/shuffle-rule`),
  saveShuffleRule: (questionId: number, data: any) => fetchApi<any>(`/questions/${questionId}/shuffle-rule`, {
    method: "POST",
    body: JSON.stringify(data)
  }),

  // New topic analytics endpoints
  getQuestionsByTopicAnalytics: (limit?: number, includeInactive?: boolean) => {
    const params = new URLSearchParams();
    if (limit) params.append("limit", limit.toString());
    if (includeInactive !== undefined) params.append("include_inactive", includeInactive.toString());
    const query = params.toString();
    return fetchApi<any>(`/admin/questions/by-topic-analytics${query ? `?${query}` : ""}`);
  },
  getTopicQuestions: (topicId: number, page?: number, perPage?: number, includeUnapproved?: boolean, sortBy?: string, sortOrder?: string, difficulty?: string) => {
    const params = new URLSearchParams();
    if (page) params.append("page", page.toString());
    if (perPage) params.append("per_page", perPage.toString());
    if (includeUnapproved !== undefined) params.append("include_unapproved", includeUnapproved.toString());
    if (sortBy) params.append("sort_by", sortBy);
    if (sortOrder) params.append("sort_order", sortOrder);
    if (difficulty) params.append("difficulty", difficulty);
    const query = params.toString();
    return fetchApi<any>(`/admin/questions/topic/${topicId}${query ? `?${query}` : ""}`);
  },
  createExamFromTopic: (topicId: number, examData: {
    exam_title: string;
    category_id: number;
    exam_type: "practice" | "test" | "gaming" | "study";
    total_time: number;

    use_all_questions?: boolean;
    question_count?: number;
    randomize_questions?: boolean;
    is_active?: boolean;
  }) => fetchApi<any>(`/admin/topics/${topicId}/create-exam`, { 
    method: "POST", 
    body: JSON.stringify(examData) 
  }),
};

// ============ QUESTION QUALITY ============

export interface QuestionQualityLabel {
  label: string;
  type: "complete" | "incomplete" | "missing_correct_answer" | "missing_explanation" | "missing_topic";
}

export interface QuestionQuality {
  id: number;
  question_id: number;
  labels: QuestionQualityLabel[];
  is_complete: boolean;
}

export interface QuestionQualityStatistics {
  complete: number;
  incomplete: number;
  missing_correct_answer: number;
  missing_explanation: number;
  missing_topic: number;
}

export const questionQualityApi = {
  getAll: (params?: { search?: string; quality?: string[]; page?: number; limit?: number }) => {
    const searchParams = new URLSearchParams();
    if (params?.search) searchParams.append("search", params.search);
    if (params?.quality && params.quality.length > 0) {
      params.quality.forEach(q => searchParams.append("quality[]", q));
    }
    if (params?.page) searchParams.append("page", params.page.toString());
    if (params?.limit) searchParams.append("per_page", params.limit.toString());
    const query = searchParams.toString();
    return fetchApi<any>(`/questions/quality${query ? `?${query}` : ""}`);
  },
  getStatistics: () =>
    fetchApi<QuestionQualityStatistics>("/questions/quality/statistics"),
};

// ============ AI CONTENT READINESS ============

export const aiContentReadinessApi = {
  contentAnalysis: (questionId: number) =>
    fetchApi<any>(`/questions/${questionId}/content-analysis`),

  aiImprove: (questionId: number, generate: string[]) =>
    fetchApi<any>(`/questions/${questionId}/ai-improve`, {
      method: "POST",
      body: JSON.stringify({ generate }),
    }),

  bulkScan: (examId: number, filters?: { missing_explanation?: boolean; missing_answer?: boolean }) =>
    fetchApi<any>("/content-readiness/ai-scan", {
      method: "POST",
      body: JSON.stringify({ filters: { exam_id: examId, ...filters }, limit: 200 }),
    }),

  getSuggestions: (params?: { status?: string; question_id?: number; per_page?: number }) => {
    const searchParams = new URLSearchParams();
    if (params?.status) searchParams.append("status", params.status);
    if (params?.question_id) searchParams.append("question_id", params.question_id.toString());
    if (params?.per_page) searchParams.append("per_page", params.per_page.toString());
    const query = searchParams.toString();
    return fetchApi<any>(`/ai-suggestions${query ? `?${query}` : ""}`);
  },

  approveSuggestion: (suggestionId: number, apply = true) =>
    fetchApi<any>(`/ai-suggestions/${suggestionId}/approve`, {
      method: "POST",
      body: JSON.stringify({ apply }),
    }),

  rejectSuggestion: (suggestionId: number, reason?: string) =>
    fetchApi<any>(`/ai-suggestions/${suggestionId}/reject`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
};

// ============ QUESTION OPTIONS ============

export const questionOptionApi = {
  getAll: () => fetchApi<QuestionOption[]>("/question-options"),
  getById: (id: number) => fetchApi<QuestionOption>(`/question-options/${id}`),
  create: (data: Partial<QuestionOption>) =>
    fetchApi<QuestionOption>("/question-options", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<QuestionOption>) =>
    fetchApi<QuestionOption>(`/question-options/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/question-options/${id}`, { method: "DELETE" }),
  getByQuestion: (questionId: number) => fetchApi<QuestionOption[]>(`/question-options/question/${questionId}`),
  getCorrect: (questionId: number) => fetchApi<QuestionOption[]>(`/question-options/correct/${questionId}`),
  getIncorrect: (questionId: number) => fetchApi<QuestionOption[]>(`/question-options/incorrect/${questionId}`),
  getForExam: (questionId: number) => fetchApi<QuestionOption[]>(`/question-options/exam/${questionId}`),
  search: (query: string) => fetchApi<QuestionOption[]>(`/question-options/search?q=${query}`),
  validate: (questionId: number) => fetchApi<any>(`/question-options/validate/${questionId}`),
  getWithImages: () => fetchApi<any>("/question-options/with-images"),
  bulkCreate: (questionId: number, options: Partial<QuestionOption>[]) =>
    fetchApi<any>("/question-options/bulk-create", { method: "POST", body: JSON.stringify({ question_id: questionId, options }) }),
  bulkDelete: (ids: number[]) =>
    fetchApi<any>("/question-options/bulk-delete", { method: "POST", body: JSON.stringify({ ids }) }),
  setCorrect: (questionId: number, optionId: number) =>
    fetchApi<any>("/question-options/set-correct", { method: "POST", body: JSON.stringify({ question_id: questionId, option_id: optionId }) }),
};

export interface ExamMode {
  id: number;
  name: string;
  description?: string;
}

export interface Exam {
  id: number;
  exam_title: string;
  academic_year?: string;
  description?: string;
  category_id: number;
  category?: ExamCategory;
  department_id?: number;
  department?: Department;
  exam_mode_id?: number;
  exam_mode?: ExamMode;
  creator_id: number;
  has_password?: boolean;
  password?: string; // Only for admin/creation
  is_active: boolean;
  is_daily_quiz?: boolean;
  quiz_date?: string;
  topic_id?: number;
  total_time: number;
  passing_percentage?: number;
  points_per_question?: number;
  created_at: string;
  exam_questions?: ExamQuestionReference[];
  total_questions?: number; // Dynamically returned from API
}

export interface ExamQuestionReference {
  id: number;
  question_id: number;
  order_number: number;
  points: number;
  question?: QuestionWithOptions;
}

// Public exam interface for students
export interface PublicExam {
  id: number;
  exam_title: string;
  category_id: number;
  category_name?: string;
  category?: ExamCategory;
  department_id?: number;
  department_name?: string;
  has_password?: boolean;
  total_time: number;
  total_questions?: number;
  created_at: string;
}

// Exam with questions for taking exams
export interface ExamWithQuestions extends Exam {
  exam_questions: ExamQuestionReference[];
}

// Exam attempt interfaces
export interface ExamStartResponse {
  id: number;
  exam_id: number;
  student_id: number;
  mode: string;
  status: string;
  start_time: string;
}

export const examApi = {
  // ============ BASIC CRUD ============
  getAll: () => fetchApi<Exam[]>("/exams"),
  getAllNoPagination: async (includeInactive: boolean = true): Promise<Exam[]> => {
    try {
      // Use the dedicated fetchAllPages helper to get ALL records across all pages
      // Using standard /exams endpoint which works with Laravel backend
      const endpoint = includeInactive ? "/exams?include_inactive=true" : "/exams";
      return await fetchAllPages<Exam>(endpoint);
    } catch (error) {
      console.error("[API] getAllNoPagination error:", error);
      
      // Fallback: try one more time with a high per_page just in case
      try {
        const endpoint = includeInactive ? "/exams?per_page=500&include_inactive=true" : "/exams?per_page=500";
        const response = await fetchApi<any>(endpoint);
        if (Array.isArray(response)) return response;
        if (response?.data && Array.isArray(response.data)) return response.data;
        return [];
      } catch (innerError) {
        console.error("[API] getAllNoPagination fallback error:", innerError);
        return [];
      }
    }
  },
  getById: (id: number) => fetchApi<Exam>(`/exams/${id}`),
  create: (data: Partial<Exam>) =>
    fetchApi<Exam>("/exams", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<Exam>) =>
    fetchApi<Exam>(`/exams/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/exams/${id}`, { method: "DELETE" }),

  // ============ QUERY & FILTER ============
  getStatistics: () => fetchApi<any>("/admin/dashboard"),
  search: (query: string) => fetchApi<PaginatedResponse<Exam>>(`/exams/search?q=${query}`),
  getByCategory: (categoryId: number) => fetchApi<PaginatedResponse<Exam>>(`/exams/category/${categoryId}`),
  getAvailable: () => fetchApi<PaginatedResponse<Exam>>("/exams/available"),
  getDashboard: () => fetchApi<any>("/exams/dashboard"),
  getByCreator: (userId: number) => fetchApi<PaginatedResponse<Exam>>(`/exams/creator/${userId}`),
  getResults: (examId: number) => fetchApi<any>(`/exams/${examId}/results`),
  
  // ============ DAILY QUIZ EXAMS ============
  getDailyQuizzes: () => fetchApi<PaginatedResponse<Exam>>("/exams/daily-quizzes"),
  sendTelegram: (id: number, userIds?: string[]) => fetchApi<any>(`/exams/${id}/send-telegram`, {
    method: "POST",
    body: JSON.stringify({ user_ids: userIds })
  }),

// ============ EXAM QUESTIONS ============
   getQuestions: (id: number) => fetchApi<ExamWithQuestions>(`/exams/${id}/questions`),
   getAdminQuestions: (id: number) => fetchApi<ExamWithQuestions>(`/admin/exams/${id}/questions`),
   getQuestionsByTopic: (examId: number, topicId: number) =>
    fetchApi<any>(`/exams/${examId}/questions/by-topic?topic_id=${topicId}`),
  getPerformanceStats: (id: number) => fetchApi<any>(`/exams/${id}/statistics`),
  getExamStatistics: (id: number) => fetchApi<any>(`/exams/${id}/statistics`),
  getQuestionAnalytics: (id: number) => fetchApi<any>(`/exams/${id}/question-analytics`),

  // ============ EXAM ASSIGNMENTS ============
  getAssignments: (examId: number) => fetchApi<any>(`/exams/${examId}/assignments`),
  assignToStudents: (examId: number, data: {
    student_ids: number[];
    start_date: string;
    end_date: string;
    time_limit: number;
    attempts_allowed: number;
    show_results: boolean;
    randomize_questions: boolean;
    prevent_cheating: boolean;
  }) => fetchApi<any>(`/exams/${examId}/assign`, {
    method: "POST",
    body: JSON.stringify(data)
  }),
  removeAssignment: (examId: number, studentId: number) =>
    fetchApi<void>(`/exams/${examId}/assignments/${studentId}`, { method: "DELETE" }),
  getAssignmentResults: (examId: number, studentId: number) =>
    fetchApi<any>(`/exams/${examId}/results/${studentId}`),

  // ============ PUBLIC EXAM ENDPOINTS (For Students) ============
  // These endpoints allow students to browse and take exams without authentication
  getPublicExams: () => fetchApi<PublicExam[]>("/exams/public"),
  getPublicCategories: () => fetchApi<any[]>("/exams/public/categories"),
  getPublicExamsByCategory: (categoryId: number) =>
    fetchApi<PublicExam[]>(`/exams/public/category/${categoryId}`),
  getPublicExamDetails: (id: number) => fetchApi<ExamWithQuestions>(`/exams/public/${id}`),
  getPublicExamQuestions: (id: number) => fetchApi<any>(`/exams/public/${id}/questions`),

  // Start and submit exam attempts
  startPublicExam: (examId: number, mode: string = "practice", password?: string) =>
    fetchApi<ExamStartResponse>(`/exams/public/${examId}/start`, {
      method: "POST",
      body: JSON.stringify({ mode, password })
    }),
  submitPublicExam: (attemptId: number, answers: any[]) =>
    fetchApi<any>(`/exams/public/attempt/${attemptId}/submit`, {
      method: "POST",
      body: JSON.stringify({ answers })
    }),

  // ============ EXAM STATUS ============
  activate: (id: number) =>
    fetchApi<any>(`/exams/${id}/activate`, { method: "POST" }),
  deactivate: (id: number) =>
    fetchApi<any>(`/exams/${id}/deactivate`, { method: "POST" }),
  toggleStatus: (id: number) =>
    fetchApi<any>(`/exams/${id}/toggle-status`, { method: "POST" }),

  // ============ EXAM SETTINGS ============
  saveExamSettings: (id: number, data: {
    shuffle_questions?: boolean;
    question_shuffle_seed?: number | null;
  }) => fetchApi<any>(`/exams/${id}/settings`, { 
    method: "PATCH", 
    body: JSON.stringify(data) 
  }),

  // ============ TOPIC-BASED EXAM CREATION ============
  // Get topics with their question/exam counts
  getTopicsWithCounts: (categoryId?: number) => {
    const params = new URLSearchParams();
    if (categoryId) params.append("category_id", categoryId.toString());
    return fetchApi<any>(`/exams/topics-with-counts?${params.toString()}`);
  },
  // Get questions with same topic across all exams
  getExamQuestionsByTopic: (topicId?: number, categoryId?: number) => {
    const params = new URLSearchParams();
    if (topicId) params.append("topic_id", topicId.toString());
    if (categoryId) params.append("category_id", categoryId.toString());
    return fetchApi<any>(`/exams/questions-by-topic?${params.toString()}`);
  },
  // Get questions by topic and category
  getQuestionsByTopicAndCategory: (topicId: number, categoryId: number) => 
    fetchApi<any>(`/exams/topic/${topicId}/category/${categoryId}/questions`),
  // Create exam from selected questions
  createExamFromQuestions: (data: {
    question_ids: number[];
    category_id: number;
    exam_title?: string;
    password?: string;
    total_time?: number;

    is_active?: boolean;
  }) => fetchApi<any>("/exams/from-questions", { method: "POST", body: JSON.stringify(data) }),
  // NEW: Create exam from topic (from API documentation)
  createFromTopic: (data: {
    topic_id: number;
    exam_title: string;
    total_time: number;
    description?: string;
    exam_type?: string;
    category_id?: number;
  }) => fetchApi<any>("/exams/from-topic", { method: "POST", body: JSON.stringify(data) }),
  // Batch add questions to exam
  batchAddQuestionsToExam: (examId: number, questionIds: number[]) =>
    fetchApi<any>("/exam-questions/batch", { method: "POST", body: JSON.stringify({ exam_id: examId, question_ids: questionIds }) }),
};

export const examShuffleApi = {
  // Shuffle Settings
  getSettings: (examId: number) =>
    fetchApi<any>(`/admin/exams/${examId}/shuffle-settings`),
  saveSettings: (examId: number, data: {
    shuffle_questions?: boolean;
    shuffle_options?: boolean;
    shuffle_type?: 'all' | 'specific' | 'none';
    shuffle_specific_questions?: number[];
    enabled?: boolean;
  }) => fetchApi<any>(`/admin/exams/${examId}/shuffle-settings`, {
    method: "POST",
    body: JSON.stringify(data)
  }),
  deleteSettings: (examId: number) =>
    fetchApi<void>(`/admin/exams/${examId}/shuffle-settings`, { method: "DELETE" }),

  // Question Shuffle Rules
  getQuestionRules: (examId: number) =>
    fetchApi<any[]>(`/admin/exams/${examId}/shuffle-question-rules`),
  saveQuestionRule: (examId: number, questionId: number, data: any) =>
    fetchApi<any>(`/admin/exams/${examId}/questions/${questionId}/shuffle-rule`, {
      method: "POST",
      body: JSON.stringify(data)
    }),
  deleteQuestionRule: (examId: number, questionId: number) =>
    fetchApi<void>(`/admin/exams/${examId}/questions/${questionId}/shuffle-rule`, { method: "DELETE" }),
  bulkUpdateQuestionRules: (examId: number, rules: any[]) =>
    fetchApi<any>(`/admin/exams/${examId}/shuffle-question-rules/bulk`, {
      method: "POST",
      body: JSON.stringify({ rules })
    }),

  // Shuffle Preview & Statistics
  previewShuffledExam: (examId: number, studentId: number) =>
    fetchApi<any>(`/admin/exams/${examId}/shuffle-preview?student_id=${studentId}`),
  getStatistics: (examId: number) =>
    fetchApi<any>(`/admin/exams/${examId}/shuffle-statistics`),

  // Advanced MCQ Shuffle Features
  getStrategies: () =>
    fetchApi<any>("/admin/shuffle/strategies"),
  getSuggestedStrategy: (examId: number, questionId: number) =>
    fetchApi<any>(`/admin/exams/${examId}/questions/${questionId}/shuffle-suggested-strategy`),
  generateAdvancedPreview: (examId: number, questionId: number, studentId: number) =>
    fetchApi<any>(`/admin/exams/${examId}/questions/${questionId}/shuffle-advanced-preview`, {
      method: "POST",
      body: JSON.stringify({ student_id: studentId })
    }),
  validateAdvancedConfig: (examId: number, questionId: number) =>
    fetchApi<any>(`/admin/exams/${examId}/questions/${questionId}/shuffle-validate`),
};

// ============ EXAM QUESTIONS ============

export interface ExamQuestion {
  id: number;
  exam_id: number;
  question_id: number;
  order: number;
  points: number;
}

export const examQuestionApi = {
  getAll: () => fetchApi<ExamQuestion[]>("/exam-questions"),
  getByExam: (examId: number) => fetchApi<ExamQuestion[]>(`/exam-questions?exam_id=${examId}`),
  getById: (id: number) => fetchApi<ExamQuestion>(`/exam-questions/${id}`),
  create: (data: Partial<ExamQuestion>) =>
    fetchApi<ExamQuestion>("/exam-questions", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<ExamQuestion>) =>
    fetchApi<ExamQuestion>(`/exam-questions/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/exam-questions/${id}`, { method: "DELETE" }),
  batchAddQuestions: (examId: number, questionIds: number[]) =>
    fetchApi<any>("/exam-questions/batch", { method: "POST", body: JSON.stringify({ exam_id: examId, question_ids: questionIds }) }),
  batchRemoveQuestions: (examId: number, questionIds: number[]) =>
    fetchApi<any>("/exam-questions/batch-remove", { method: "POST", body: JSON.stringify({ exam_id: examId, question_ids: questionIds }) }),
  reorderQuestions: (examId: number, questionOrders: { question_id: number, order: number }[]) =>
    fetchApi<any>("/exam-questions/reorder", { method: "POST", body: JSON.stringify({ exam_id: examId, question_orders: questionOrders }) }),
};

// ============ EXAM ATTEMPTS ============

export interface ExamAttempt {
  id: number;
  exam_id: number;
  student_id: number;
  started_at: string;
  submitted_at?: string;
  score?: number;
  status: "ongoing" | "submitted" | "abandoned";
}

export interface ExamAttemptResult {
  attempt: ExamAttempt;
  answers: any[];
  correct_count: number;
  incorrect_count: number;
  total_questions: number;
}

export const examAttemptApi = {
  getAll: () => fetchApi<ExamAttempt[]>("/exam-attempts"),
  getById: (id: number) => fetchApi<ExamAttempt>(`/exam-attempts/${id}`),
  start: (examId: number) =>
    fetchApi<ExamAttempt>("/exam-attempts/start", { method: "POST", body: JSON.stringify({ exam_id: examId }) }),
  submit: (id: number, answers: any[]) =>
    fetchApi<any>(`/exam-attempts/${id}/submit`, { method: "POST", body: JSON.stringify({ answers }) }),
  abandon: (id: number) => fetchApi<ExamAttempt>(`/exam-attempts/${id}/abandon`, { method: "POST" }),
  getResult: (id: number) => fetchApi<ExamAttemptResult>(`/exam-attempts/${id}/result`),
  getByStudent: (studentId: number) => fetchApi<ExamAttempt[]>(`/exam-attempts/student/${studentId}`),
  getByExam: (examId: number) => fetchApi<ExamAttempt[]>(`/exam-attempts/exam/${examId}`),
  getOngoing: () => fetchApi<ExamAttempt[]>("/exam-attempts/ongoing"),
  getExamStatistics: (examId: number) => fetchApi<any>(`/exam-attempts/statistics/${examId}`),
  getStudentPerformance: (studentId: number) => fetchApi<any>(`/exam-attempts/performance/${studentId}`),
  getByDayOfWeek: () => fetchApi<{ day: string; attempts: number }[]>("/exam-attempts/by-day-of-week"),
};

// ============ DAILY QUIZZES ============

export interface DailyQuiz {
  id: number;
  title: string;
  category_id: number;
  topic_id?: number;
  scheduled_date?: string;
  quiz_date?: string;
  number_of_questions?: number;
  total_time?: number;
  is_published: boolean;
  source_type?: 'exam' | 'topic' | 'new_question' | 'manual';
  source_id?: number;
  created_by?: number;
  created_at: string;
  daily_quiz_questions?: Array<{
    id: number;
    question_id: number;
    question?: {
      id: number;
      question_text: string;
      question_type: string;
    }
  }>;
}

export interface DailyQuizCreatePayload {
  title: string;
  category_id: number;
  quiz_date?: string;
  number_of_questions?: number;
  total_time?: number;
  source_type?: 'exam' | 'topic' | 'new_question' | 'manual';
  source_id?: number;
  question_ids?: number[];
  is_manual?: boolean;
}

export const dailyQuizApi = {
  getAll: () => fetchApi<DailyQuiz[]>("/daily-quizzes"),
  getById: (id: number) => fetchApi<DailyQuiz>(`/daily-quizzes/${id}`),
  create: (data: DailyQuizCreatePayload) =>
    fetchApi<DailyQuiz>("/daily-quizzes", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<DailyQuiz>) =>
    fetchApi<DailyQuiz>(`/daily-quizzes/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/daily-quizzes/${id}`, { method: "DELETE" }),
  getToday: () => fetchApi<DailyQuiz[]>("/daily-quizzes/today"),
  getByDateRange: (start: string, end: string) =>
    fetchApi<DailyQuiz[]>(`/daily-quizzes/by-date-range?start=${start}&end=${end}`),
  getByCategory: (categoryId: number) => fetchApi<DailyQuiz[]>(`/daily-quizzes/category/${categoryId}`),
  getByTopic: (topicId: number) => fetchApi<DailyQuiz[]>(`/daily-quizzes/topic/${topicId}`),
  getStatistics: () => fetchApi<any>("/daily-quizzes/statistics"),
  createFromExam: (examId: number) =>
    fetchApi<DailyQuiz>("/daily-quizzes/from-exam", { method: "POST", body: JSON.stringify({ exam_id: examId }) }),
  createFromTopic: (topicId: number) =>
    fetchApi<DailyQuiz>("/daily-quizzes/from-topic", { method: "POST", body: JSON.stringify({ topic_id: topicId }) }),
  publish: (id: number) => fetchApi<DailyQuiz>(`/daily-quizzes/${id}/publish`, { method: "POST" }),
  sendTelegram: (id: number, userIds?: string[]) => fetchApi<any>(`/daily-quizzes/${id}/send-telegram`, {
    method: "POST",
    body: JSON.stringify({ user_ids: userIds })
  }),
  getAvailableQuestions: (quizId: number) => fetchApi<any>(`/daily-quizzes/${quizId}/available-questions`),
  createQuestions: (quizId: number, data: any) =>
    fetchApi<any>(`/daily-quizzes/${quizId}/create-questions`, { method: "POST", body: JSON.stringify(data) }),
  addQuestions: (quizId: number, questionIds: number[]) =>
    fetchApi<any>(`/daily-quizzes/${quizId}/add-questions`, { method: "POST", body: JSON.stringify({ question_ids: questionIds }) }),
  submitQuiz: (quizId: number, answers: any[]) =>
    fetchApi<any>(`/daily-quizzes/${quizId}/submit`, { method: "POST", body: JSON.stringify({ answers }) }),
  getLeaderboard: (quizId: number) => fetchApi<any>(`/daily-quizzes/${quizId}/leaderboard`),
};

// ============ DAILY QUIZ QUESTIONS ============

export interface DailyQuizQuestion {
  id: number;
  daily_quiz_id: number;
  question_id: number;
  order: number;
}

export const dailyQuizQuestionApi = {
  getAll: () => fetchApi<DailyQuizQuestion[]>("/daily-quiz-questions"),
  getById: (id: number) => fetchApi<DailyQuizQuestion>(`/daily-quiz-questions/${id}`),
  create: (data: Partial<DailyQuizQuestion>) =>
    fetchApi<DailyQuizQuestion>("/daily-quiz-questions", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<DailyQuizQuestion>) =>
    fetchApi<DailyQuizQuestion>(`/daily-quiz-questions/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/daily-quiz-questions/${id}`, { method: "DELETE" }),
  getByQuiz: (quizId: number) => fetchApi<DailyQuizQuestion[]>(`/daily-quiz-questions/quiz/${quizId}`),
};

// ============ TELEGRAM CAMPAIGNS ============

export interface TelegramCampaign {
  id: number;
  title: string;
  campaign_type: "quiz" | "exam" | "announcement";
  target_audience: "all" | "students" | "premium";
  message: string;
  scheduled_at?: string;
  sent_at?: string;
  status: "draft" | "scheduled" | "sent" | "failed";
  created_by: number;
}

export const telegramCampaignApi = {
  getAll: () => fetchApi<TelegramCampaign[]>("/telegram-campaigns"),
  getById: (id: number) => fetchApi<TelegramCampaign>(`/telegram-campaigns/${id}`),
  create: (data: Partial<TelegramCampaign>) =>
    fetchApi<TelegramCampaign>("/telegram-campaigns", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<TelegramCampaign>) =>
    fetchApi<TelegramCampaign>(`/telegram-campaigns/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/telegram-campaigns/${id}`, { method: "DELETE" }),
  getByType: (type: string) => fetchApi<TelegramCampaign[]>(`/telegram-campaigns/type/${type}`),
  getByAudience: (audience: string) => fetchApi<TelegramCampaign[]>(`/telegram-campaigns/audience/${audience}`),
  getActive: () => fetchApi<TelegramCampaign[]>("/telegram-campaigns/active"),
  getScheduled: () => fetchApi<TelegramCampaign[]>("/telegram-campaigns/scheduled"),
  getSent: () => fetchApi<TelegramCampaign[]>("/telegram-campaigns/sent"),
  getByCreator: (creatorId: number) => fetchApi<TelegramCampaign[]>(`/telegram-campaigns/creator/${creatorId}`),
  search: (query: string) => fetchApi<TelegramCampaign[]>(`/telegram-campaigns/search?q=${query}`),
  getStatistics: () => fetchApi<any>("/telegram-campaigns/statistics"),
  getDashboard: () => fetchApi<any>("/telegram-campaigns/dashboard"),
  send: (id: number) => fetchApi<any>(`/telegram-campaigns/${id}/send`, { method: "POST" }),
  schedule: (id: number, scheduledAt: string) =>
    fetchApi<any>(`/telegram-campaigns/${id}/schedule`, { method: "POST", body: JSON.stringify({ scheduled_at: scheduledAt }) }),
  cancel: (id: number) => fetchApi<any>(`/telegram-campaigns/${id}/cancel`, { method: "POST" }),
  duplicate: (id: number) => fetchApi<TelegramCampaign>(`/telegram-campaigns/${id}/duplicate`, { method: "POST" }),
};

// ============ ADS ============

export interface AdMedia {
  id: number;
  ad_id: number;
  url: string;
  media_type: "image" | "video";
  caption?: string;
  sort_order: number;
}

export interface Ad {
  id: number;
  title: string;
  description: string;
  ad_type: "banner" | "popup" | "video" | "text";
  media_url?: string;
  placement: "header" | "sidebar" | "footer" | "content";
  start_date: string;
  expiration_date: string;
  is_active: boolean;
  slideshow_timer?: number;
  is_slideshow: boolean;
  media?: AdMedia[];
  created_at?: string;
  updated_at?: string;
}

export const adApi = {
  getAll: async () => { try { return await fetchApi<Ad[]>("/ads"); } catch { return []; } },
  getById: async (id: number) => { try { return await fetchApi<Ad>(`/ads/${id}`); } catch { return null as any; } },
  create: async (data: any) => {
    const formData = new FormData();
    Object.keys(data).forEach((key) => {
      if (key === "media") {
        if (Array.isArray(data.media)) {
          data.media.forEach((file: File) => {
            formData.append("media[]", file);
          });
        }
      } else if (data[key] !== undefined && data[key] !== null) {
        formData.append(key, typeof data[key] === "boolean" ? (data[key] ? "1" : "0") : data[key]);
      }
    });

    const token = typeof window !== 'undefined' ? localStorage.getItem("token") : null;
    const response = await fetch(`${API_URL}/ads`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: formData,
      credentials: "include",
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || "Failed to create advertisement");
    }
    const result = await response.json();
    return result.data || result;
  },
  update: async (id: number, data: any) => {
    // Check if we have media files or media to delete - use FormData if so
    const hasMedia = data.media && data.media.length > 0;
    const hasMediaToDelete = data.media_to_delete && data.media_to_delete.length > 0;

    if (hasMedia || hasMediaToDelete) {
      const formData = new FormData();

      // Add all regular fields
      Object.keys(data).forEach((key) => {
        if (key === "media") {
          if (Array.isArray(data.media)) {
            data.media.forEach((file: File) => {
              formData.append("media[]", file);
            });
          }
        } else if (key === "media_to_delete") {
          if (Array.isArray(data.media_to_delete)) {
            data.media_to_delete.forEach((mediaId: number) => {
              formData.append("media_to_delete[]", mediaId.toString());
            });
          }
        } else if (data[key] !== undefined && data[key] !== null) {
          formData.append(key, data[key]);
        }
      });

      const token = typeof window !== 'undefined' ? localStorage.getItem("token") : null;
      const response = await fetch(`${API_URL}/ads/${id}`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: formData,
        credentials: "include",
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message || "Failed to update advertisement");
      }
      const result = await response.json();
      return result.data || result;
    }

    // Otherwise use regular JSON update
    return fetchApi<Ad>(`/ads/${id}`, { method: "PUT", body: JSON.stringify(data) });
  },
  delete: async (id: number) => { try { await fetchApi<void>(`/ads/${id}`, { method: "DELETE" }); } catch { /* noop */ } },
  toggleActive: async (id: number) => { try { return await fetchApi<Ad>(`/ads/${id}/toggle`, { method: "POST" }); } catch { return null as any; } },
  getStatistics: async () => { try { return await fetchApi<any>("/ads/statistics"); } catch { return null; } },

  // Additional utility methods
  deleteMedia: async (adId: number, mediaId: number) => {
    try { return await fetchApi<any>(`/ads/${adId}/media/${mediaId}`, { method: "DELETE" }); } catch { return null; }
  },

  // Get active ads for public display
  getActive: async () => { try { return await fetchApi<Ad[]>("/ads/active"); } catch { return []; } },

  // Get ads by placement
  getByPlacement: async (placement: string) => { try { return await fetchApi<Ad[]>(`/ads/placement/${placement}`); } catch { return []; } },
};


// ============ FEEDBACK ============

export interface FeedbackUser {
  id: number;
  name: string;
  email: string;
  role: string;
  telegram_username?: string;
}

export interface FeedbackExam {
  id: number;
  exam_title: string;
  category_id: number;
  total_time: number;
  created_by: number;
}

export interface FeedbackQuestion {
  id: number;
  question_text: string;
  question_type: string;
  topic_id: number;
  difficulty_level: string;
}

export interface Feedback {
  id: number;
  user_id: number;
  exam_id?: number;
  question_id?: number;
  feedback_type: "bug_report" | "suggestion" | "complaint" | "compliment" | "general";
  title: string;
  description: string;
  severity?: "low" | "medium" | "high" | "critical";
  status: "pending" | "in_progress" | "resolved" | "rejected";
  rating?: number;
  admin_notes?: string;
  created_at: string;
  updated_at: string;
  // Relationships
  user?: FeedbackUser;
  exam?: FeedbackExam;
  question?: FeedbackQuestion;
  // Computed
  is_critical?: boolean;
  is_high_priority?: boolean;
  is_pending?: boolean;
  is_in_progress?: boolean;
  is_resolved?: boolean;
  is_rejected?: boolean;
  has_rating?: boolean;
  has_admin_notes?: boolean;
  is_positive?: boolean;
  is_negative?: boolean;
  is_neutral?: boolean;
  feedback_type_label?: string;
  severity_label?: string;
  status_label?: string;
  rating_stars?: Array<{ star: number; filled: boolean }>;
  urgency_level?: string;
  priority_score?: number;
  resolution_time?: number | null;
}

const feedbackFetchFallback = async <T>(singular: string, plural: string): Promise<T> => {
  const endpoints = [singular, plural, "/feedbacks/all", "/admin/feedbacks", "/admin/feedback"];
  for (const ep of endpoints) {
    try {
      const res = await fetch(`${API_URL}${ep}`, { credentials: "include" });
      if (res.ok) return await res.json() as T;
    } catch {
      // silent
    }
  }
  return (singular === "/feedback" ? [] : null) as T;
};

export const feedbackApi = {
  getAll: () => feedbackFetchFallback<Feedback[]>("/feedback", "/feedbacks") as Promise<Feedback[]>,
  getById: async (id: number) => {
    try { return await fetchApi<Feedback>(`/feedback/${id}`); } catch { try { return await fetchApi<Feedback>(`/feedbacks/${id}`); } catch { return null as any; } }
  },
  create: async (data: Partial<Feedback>) => {
    try { return await fetchApi<Feedback>("/feedback", { method: "POST", body: JSON.stringify(data) }); } catch { try { return await fetchApi<Feedback>("/feedbacks", { method: "POST", body: JSON.stringify(data) }); } catch { return null as any; } }
  },
  update: async (id: number, data: Partial<Feedback>) => {
    try { return await fetchApi<Feedback>(`/feedback/${id}`, { method: "PUT", body: JSON.stringify(data) }); } catch { try { return await fetchApi<Feedback>(`/feedbacks/${id}`, { method: "PUT", body: JSON.stringify(data) }); } catch { return null as any; } }
  },
  delete: async (id: number) => {
    try { await fetchApi<void>(`/feedback/${id}`, { method: "DELETE" }); } catch { try { await fetchApi<void>(`/feedbacks/${id}`, { method: "DELETE" }); } catch { /* noop */ } }
  },
  updateStatus: async (id: number, status: string, adminNotes?: string) => {
    try { return await fetchApi<Feedback>(`/feedback/${id}/status`, { method: "PUT", body: JSON.stringify({ status, admin_notes: adminNotes }) }); } catch { return null as any; }
  },
  getByType: async (type: string) => {
    try { return await fetchApi<Feedback[]>(`/feedback/type/${type}`); } catch { try { return await fetchApi<Feedback[]>(`/feedbacks/type/${type}`); } catch { return []; } }
  },
  getByStatus: async (status: string) => {
    try { return await fetchApi<Feedback[]>(`/feedback/status/${status}`); } catch { try { return await fetchApi<Feedback[]>(`/feedbacks/status/${status}`); } catch { return []; } }
  },
  getBySeverity: async (severity: string) => {
    try { return await fetchApi<Feedback[]>(`/feedback/severity/${severity}`); } catch { try { return await fetchApi<Feedback[]>(`/feedbacks/severity/${severity}`); } catch { return []; } }
  },
  getByUser: async (userId: number) => {
    try { return await fetchApi<Feedback[]>(`/feedback/user/${userId}`); } catch { try { return await fetchApi<Feedback[]>(`/feedbacks/user/${userId}`); } catch { return []; } }
  },
  getByExam: async (examId: number) => {
    try { return await fetchApi<Feedback[]>(`/feedback/exam/${examId}`); } catch { try { return await fetchApi<Feedback[]>(`/feedbacks/exam/${examId}`); } catch { return []; } }
  },
  getByQuestion: async (questionId: number) => {
    try { return await fetchApi<Feedback[]>(`/feedback/question/${questionId}`); } catch { try { return await fetchApi<Feedback[]>(`/feedbacks/question/${questionId}`); } catch { return []; } }
  },
  getStatistics: async () => {
    try { return await fetchApi<any>("/feedback/statistics"); } catch { try { return await fetchApi<any>("/feedbacks/statistics"); } catch { return {}; } }
  },
  search: async (query: string) => {
    try { return await fetchApi<Feedback[]>(`/feedback/search?query=${query}`); } catch { try { return await fetchApi<Feedback[]>(`/feedbacks/search?query=${query}`); } catch { return []; } }
  },
  getDashboard: async () => {
    try { return await fetchApi<any>("/feedback/dashboard"); } catch { try { return await fetchApi<any>("/feedbacks/dashboard"); } catch { return {}; } }
  },
};

// ============ USER ACTIVITY LOGS ============

export interface UserActivityLog {
  id: number;
  user_id: number; // Changed from student_id to be more general
  activity_type: string;
  description: string;
  session_id?: string;
  created_at: string;
}

export const userActivityLogApi = {
  getAll: (params?: { page?: number; limit?: number; start?: string; end?: string; type?: string; query?: string }) => {
    const queryParams = new URLSearchParams();
    if (params) {
      if (params.page) {
        queryParams.append("page", params.page.toString());
        queryParams.append("paginate", "true");
      }
      if (params.limit) queryParams.append("per_page", params.limit.toString());
      if (params.start) queryParams.append("start_date", params.start);
      if (params.end) queryParams.append("end_date", params.end);
      if (params.type) queryParams.append("activity_type", params.type);
      if (params.query) queryParams.append("query", params.query);
    }
    const queryString = queryParams.toString();
    return fetchApi<any>(`/user-activity-logs${queryString ? `?${queryString}` : ""}`);
  },
  getById: (id: number) => fetchApi<UserActivityLog>(`/user-activity-logs/${id}`),
  create: (data: Partial<UserActivityLog>) =>
    fetchApi<UserActivityLog>("/user-activity-logs", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<UserActivityLog>) =>
    fetchApi<UserActivityLog>(`/user-activity-logs/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/user-activity-logs/${id}`, { method: "DELETE" }),
  getByUser: (userId: number) => fetchApi<UserActivityLog[]>(`/user-activity-logs/student/${userId}`), // API still uses student segment for some reason but let's keep it for now or update if needed. Backend show student/{studentId}
  getByType: (type: string) => fetchApi<UserActivityLog[]>(`/user-activity-logs/type/${type}`),
  getByDateRange: (start: string, end: string) =>
    fetchApi<UserActivityLog[]>(`/user-activity-logs/date-range?start=${start}&end=${end}`),
  getRecent: (limit?: number) => fetchApi<UserActivityLog[]>(`/user-activity-logs/recent${limit ? `?limit=${limit}` : ""}`),
  getBySession: (sessionId: string) => fetchApi<UserActivityLog[]>(`/user-activity-logs/session/${sessionId}`),
  search: (query: string) => fetchApi<UserActivityLog[]>(`/user-activity-logs/search?q=${query}`),
  getStatistics: () => fetchApi<any>("/user-activity-logs/statistics"),
  getUserSummary: (userId: number) => fetchApi<any>(`/user-activity-logs/student/${userId}/summary`),
  getDashboard: () => fetchApi<any>("/user-activity-logs/dashboard"),
};

// ============ NOTIFICATIONS ============
export const notificationApi = {
  getAll: () => fetchApi<any>("/notifications"),
  getUnreadCount: () => fetchApi<{ unread_count: number }>("/notifications/unread-count"),
  markAsRead: (id: number) => fetchApi<any>(`/notifications/${id}/mark-as-read`, { method: "PUT" }),
  markAllAsRead: () => fetchApi<any>("/notifications/mark-all-as-read", { method: "PUT" }),
  delete: (id: number) => fetchApi<any>(`/notifications/${id}`, { method: "DELETE" }),
};

<<<<<<< HEAD
// ============ TELEGRAM CAMPAIGNS ============

export interface AISummaryResponse {
  summary: string;
}

export interface AIQuestionsResponse {
  questions: any[];
}

export interface AIAnswerResponse {
  answer: string;
}

export const aiService = {
  validateContent: (content: string) =>
    fetchApi<any>("/ai/validate-content", { method: "POST", body: JSON.stringify({ content }) }),
  enhanceContent: (content: string, tone: string) =>
    fetchApi<any>("/ai/enhance-content", { method: "POST", body: JSON.stringify({ content, tone }) }),
  explainQuestion: (data: { question: string, answer: string, options?: any[], level?: string }) =>
    fetchApi<any>("/ai/explain-question", { method: "POST", body: JSON.stringify(data) }),
};

=======
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
// ============ CONTENT VIEWING (SHARED) ============

export const contentApi = {
  getQuestions: () => fetchApi<any[]>("/content/questions"),
  getQuestionOptions: () => fetchApi<any[]>("/content/question-options"),
  getExams: () => fetchApi<any[]>("/content/exams"),
  getExamQuestions: () => fetchApi<any[]>("/content/exam-questions"),
  getDailyQuizzes: () => fetchApi<any[]>("/content/daily-quizzes"),
  getDailyQuizQuestions: () => fetchApi<any[]>("/content/daily-quiz-questions"),
};

// ============ EXAM MODES ============
export const examModeApi = {
  getAll: () => fetchApi<ExamMode[]>("/exam-modes"),
  getById: (id: number) => fetchApi<ExamMode>(`/exam-modes/${id}`),
};

// ============ PASSAGES ============

export interface Passage {
  id: number;
  title?: string;
  content: string;
  questions?: Question[];
  questions_count?: number;
  created_at?: string;
  updated_at?: string;
}

export const instructionApi = {
  getAll: (contextType?: string, contextId?: number) => 
    fetchApi<Instruction[]>(`/instructions${contextType ? `?context_type=${contextType}&context_id=${contextId}` : ''}`),
  getById: (id: number) => fetchApi<Instruction>(`/instructions/${id}`),
  create: (data: Partial<Instruction>) => fetchApi<Instruction>('/instructions', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number, data: Partial<Instruction>) => fetchApi<Instruction>(`/instructions/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/instructions/${id}`, { method: 'DELETE' }),
};

export const questionGroupApi = {
  getAll: (examId?: number) => fetchApi<QuestionGroup[]>(`/question-groups${examId ? `?exam_id=${examId}` : ''}`),
  getById: (id: number) => fetchApi<QuestionGroup>(`/question-groups/${id}`),
  create: (data: Partial<QuestionGroup>) => fetchApi<QuestionGroup>('/question-groups', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number, data: Partial<QuestionGroup>) => fetchApi<QuestionGroup>(`/question-groups/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/question-groups/${id}`, { method: 'DELETE' }),
};

export const passageApi = {
  getAll: (page = 1) => fetchApi<any>(`/passages?page=${page}`),
  getAllSimple: () => fetchApi<any>("/passages/list-all"),
  getById: (id: number) => fetchApi<Passage>(`/passages/${id}`),
  create: (data: { title?: string; content: string; question_ids?: number[] }) =>
    fetchApi<Passage>("/passages", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: { title?: string; content: string }) =>
    fetchApi<Passage>(`/passages/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/passages/${id}`, { method: "DELETE" }),
  getQuestions: (id: number) => fetchApi<Question[]>(`/passages/${id}/questions`),
};

// ============ ADMIN DASHBOARD API ============
export const adminApi = {
  getDashboard: () => fetchApi<AdminDashboardData>("/admin/dashboard"),
  getStats: () => fetchApi<AdminStatsData>("/admin/stats"),
  getDetailedAnalytics: () => fetchApi<DetailedAnalyticsData>("/admin/detailed-analytics"),
  getCareerAnalytics: () => fetchApi<CareerAnalyticsData>("/admin/career/analytics"),
  getSettings: () => fetchApi<any>("/admin/settings"),
  updateSettings: (settings: any) => fetchApi<any>("/admin/settings", { method: "PUT", body: JSON.stringify(settings) }),
  resetSettings: () => fetchApi<any>("/admin/settings/reset", { method: "POST" }),
  getRecentActivity: () => fetchApi<Activity[]>("/admin/recent-activity"),
  getAdminDashboard: () => fetchApi<AdminDashboardData>("/admin/dashboard"),
  getQuestionStats: () => fetchApi<QuestionStats>("/questions/statistics"),
  getExamStats: () => fetchApi<ExamStats>("/exams/statistics"),
  getUserStats: () => fetchApi<UserStats>("/users"),
  getTopicStats: () => fetchApi<TopicStats>("/topics/statistics"),
  getCategoryStats: () => fetchApi<CategoryStats>("/exam-categories/statistics"),
  getQuizStats: () => fetchApi<any>("/daily-quizzes/statistics"),
  getActivityLogs: (limit?: number) => fetchApi<any>(`/user-activity-logs/recent${limit ? `?limit=${limit}` : ""}`),
  getCategories: () => fetchApi<any>("/exam-categories"),
  getCategoriesWithStats: () => fetchApi<any>("/exam-categories/statistics"),
  getTopics: () => fetchApi<any>("/topics"),
  getTopicsWithQuestionsCount: () => fetchApi<any>("/topics?per_page=100"),

  // Add questions to exam
  addQuestionsToExam: (examId: number, data: any) =>
    fetchApi<any>(`/content/exams/${examId}/questions`, { method: "POST", body: JSON.stringify(data) }),

  // Feature Settings
  getFeatureSettings: () => fetchApi<any>("/admin/feature-settings"),
  createFeatureSetting: (data: any) => fetchApi<any>("/admin/feature-settings", { method: "POST", body: JSON.stringify(data) }),
  updateFeatureSetting: (id: number, data: any) => fetchApi<any>(`/admin/feature-settings/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteFeatureSetting: (id: number) => fetchApi<void>(`/admin/feature-settings/${id}`, { method: "DELETE" }),
  toggleFeature: (id: number) => fetchApi<any>(`/admin/feature-settings/${id}/toggle`, { method: "POST" }),
  setFeaturePremium: (id: number) => fetchApi<any>(`/admin/feature-settings/${id}/set-premium`, { method: "POST" }),
  setFeatureFree: (id: number) => fetchApi<any>(`/admin/feature-settings/${id}/set-free`, { method: "POST" }),
  seedDefaultFeatures: () => fetchApi<any>("/admin/feature-settings/seed-defaults", { method: "POST" }),

  // Payment Settings & Management
  getPaymentSettings: () => fetchApi<any>("/admin/payment-settings"),
  createPaymentSetting: (data: any) => fetchApi<any>("/admin/payment-settings", { method: "POST", body: JSON.stringify(data) }),
  updatePaymentSetting: (id: number, data: any) => fetchApi<any>(`/admin/payment-settings/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deletePaymentSetting: (id: number) => fetchApi<void>(`/admin/payment-settings/${id}`, { method: "DELETE" }),

  // Payment Approval
  getAllPayments: (query?: { page?: number; limit?: number; status?: string }) => {
    const params = new URLSearchParams();
    if (query?.page) params.append('page', query.page.toString());
    if (query?.limit) params.append('limit', query.limit.toString());
    if (query?.status && query.status !== 'all') params.append('status', query.status);
    const qs = params.toString();
    return fetchApi<any>(`/admin/payments${qs ? '?' + qs : ''}`);
  },
  getPendingPayments: () => fetchApi<any>("/admin/payments/pending"),
  approvePayment: (id: number) => fetchApi<any>(`/admin/payments/${id}/approve`, { method: "POST" }),
  rejectPayment: (id: number) => fetchApi<any>(`/admin/payments/${id}/reject`, { method: "POST" }),

  // Revenue & Premium Users
  getRevenue: () => fetchApi<any>("/admin/revenue"),
  getPremiumUsers: (query?: { page?: number; limit?: number; search?: string; sort_by?: string; sort_order?: string }) => {
    const params = new URLSearchParams();
    if (query?.page) params.append('page', query.page.toString());
    if (query?.limit) params.append('limit', query.limit.toString());
    if (query?.search) params.append('search', query.search);
    if (query?.sort_by) params.append('sort_by', query.sort_by);
    if (query?.sort_order) params.append('sort_order', query.sort_order);
    return fetchApi<any>(`/admin/premium-users${params.toString() ? '?' + params.toString() : ''}`);
  },

  // All Users Management (with pagination, search, role filter)
  getAllUsers: (params?: { page?: number; limit?: number; search?: string; role?: string }) => {
    const searchParams = new URLSearchParams();
    if (params?.page) searchParams.append("page", params.page.toString());
    if (params?.limit) searchParams.append("per_page", params.limit.toString());
    if (params?.search) searchParams.append("q", params.search);
    if (params?.role && params.role !== "all" && params.role !== "premium") searchParams.append("role", params.role);
    if (params?.role === "premium") searchParams.append("is_premium", "1");
    const query = searchParams.toString();
    return fetchApi<any>(`/users${query ? `?${query}` : ""}`);
  },

  // Subscription Control
  makeUserPremium: (id: string) => fetchApi<any>(`/admin/users/${id}/make-premium`, { method: "POST" }),
  removeUserPremium: (id: string) => fetchApi<any>(`/admin/users/${id}/remove-premium`, { method: "POST" }),
  giveawayPremium: (id: string) => fetchApi<any>(`/admin/users/${id}/giveaway`, { method: "POST" }),
  getAllSubscriptions: () => fetchApi<any>("/admin/subscriptions"),
  getSubscriptionPlans: () => fetchApi<any>("/admin/subscription-plans"),
<<<<<<< HEAD

=======
  
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
  // Admin Analytics APIs (New)
  getAnalyticsDashboard: () => fetchApi<any>("/admin/analytics/dashboard"),
  getAnalyticsExams: (params?: { start_date?: string; end_date?: string }) => {
    const query = new URLSearchParams();
    if (params?.start_date) query.append("start_date", params.start_date);
    if (params?.end_date) query.append("end_date", params.end_date);
    return fetchApi<any>(`/admin/analytics/exams${query.toString() ? `?${query.toString()}` : ""}`);
  },
  getAnalyticsQuestions: (params?: { category_id?: number; difficulty?: string }) => {
    const query = new URLSearchParams();
    if (params?.category_id) query.append("category_id", params.category_id.toString());
    if (params?.difficulty) query.append("difficulty", params.difficulty);
    return fetchApi<any>(`/admin/analytics/questions${query.toString() ? `?${query.toString()}` : ""}`);
  },
  getAnalyticsTopics: () => fetchApi<any>("/admin/analytics/topics"),
  getAnalyticsUsers: (params?: { role?: string; period?: string }) => {
    const query = new URLSearchParams();
    if (params?.role) query.append("role", params.role);
    if (params?.period) query.append("period", params.period);
    return fetchApi<any>(`/admin/analytics/users${query.toString() ? `?${query.toString()}` : ""}`);
  },
  getAnalyticsRevenue: (params?: { period?: 'daily' | 'weekly' | 'monthly' | 'yearly' }) => {
    const query = new URLSearchParams();
    if (params?.period) query.append("period", params.period);
    return fetchApi<any>(`/admin/analytics/revenue${query.toString() ? `?${query.toString()}` : ""}`);
  },
} as const;

// ============ ENCODER DASHBOARD ============

export const encoderApi = {
  getDashboard: () => fetchApi<any>("/encoder/dashboard"),
  getMyQuestions: () => fetchApi<any>("/content/questions"),
  getMyExams: () => fetchApi<any>("/content/exams"),
  getMyQuizzes: () => fetchApi<any>("/content/daily-quizzes"),
  getPendingQuestions: () => fetchApi<any>("/questions/pending"),
  getExamAttempts: () => fetchApi<any>("/exam-attempts"),
  getQuizStats: () => fetchApi<any>("/daily-quizzes/statistics"),

  // Encoder can create/update/delete
  createQuestion: (data: any) => fetchApi<any>("/content/questions", { method: "POST", body: JSON.stringify(data) }),
  updateQuestion: (id: number, data: any) => fetchApi<any>(`/content/questions/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteQuestion: (id: number) => fetchApi<void>(`/content/questions/${id}`, { method: "DELETE" }),
  
  // Add questions to exam
  addQuestionsToExam: (examId: number, data: any) =>
    fetchApi<any>(`/content/exams/${examId}/questions`, { method: "POST", body: JSON.stringify(data) }),

  createExam: (data: any) => fetchApi<any>("/exams", { method: "POST", body: JSON.stringify(data) }),
  updateExam: (id: number, data: any) => fetchApi<any>(`/exams/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteExam: (id: number) => fetchApi<void>(`/exams/${id}`, { method: "DELETE" }),

  createQuiz: (data: any) => fetchApi<any>("/daily-quizzes", { method: "POST", body: JSON.stringify(data) }),
  updateQuiz: (id: number, data: any) => fetchApi<any>(`/daily-quizzes/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteQuiz: (id: number) => fetchApi<void>(`/daily-quizzes/${id}`, { method: "DELETE" }),
};

// ============ TEACHER DASHBOARD ============

export const teacherApi = {
  // Dashboard
  getDashboard: () => fetchApi<any>("/teacher/dashboard"),

  // Exam Management
  getExams: (page = 1, perPage = 15) =>
    fetchApi<any>(`/teacher/exams?page=${page}&per_page=${perPage}`),
  getExam: (id: number) => fetchApi<any>(`/teacher/exams/${id}`),
  createExam: (data: any) => fetchApi<any>("/teacher/exams", { method: "POST", body: JSON.stringify(data) }),
  updateExam: (id: number, data: any) =>
    fetchApi<any>(`/teacher/exams/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteExam: (id: number) =>
    fetchApi<void>(`/teacher/exams/${id}`, { method: "DELETE" }),
  addQuestionsToExam: (examId: number, data: any) =>
    fetchApi<any>(`/teacher/exams/${examId}/questions`, { method: "POST", body: JSON.stringify(data) }),
  removeQuestionFromExam: (examId: number, questionId: number) =>
    fetchApi<void>(`/teacher/exams/${examId}/questions/${questionId}`, { method: "DELETE" }),
  updateExamTime: (examId: number, totalTime: number) =>
    fetchApi<any>(`/teacher/exams/${examId}/time`, { method: "PUT", body: JSON.stringify({ total_time: totalTime }) }),

  // Reference Data
  getTopics: () => fetchApi<any>("/teacher/topics"),
  getCategories: () => fetchApi<any>("/teacher/categories"),

  // Student Management
  getStudents: (page = 1, perPage = 15) =>
    fetchApi<any>(`/teacher/students?page=${page}&per_page=${perPage}`),
  registerStudent: (data: { name: string; email: string; password?: string; phone_number?: string }) =>
    fetchApi<any>("/teacher/students", { method: "POST", body: JSON.stringify(data) }),
  importStudents: (data: { students: any[] }) =>
    fetchApi<any>("/teacher/students/import", { method: "POST", body: JSON.stringify(data) }),
  importStudentsCsv: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    const token = getToken();
    return fetch(`${API_URL}/teacher/students/import`, {
      method: "POST",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: formData,
    }).then((res) => res.json());
  },
  removeStudent: (studentId: number) =>
    fetchApi<void>(`/teacher/students/${studentId}`, { method: "DELETE" }),
  searchStudents: (query: string) =>
    fetchApi<any>(`/teacher/students/search?q=${encodeURIComponent(query)}`),

  // Exam-Student Assignment
  assignStudents: (examId: number, studentIds: number[]) =>
    fetchApi<any>(`/teacher/exams/${examId}/assign-students`, {
      method: "POST",
      body: JSON.stringify({ student_ids: studentIds }),
    }),
  assignAllStudents: (examId: number) =>
    fetchApi<any>(`/teacher/exams/${examId}/assign-all`, { method: "POST" }),
  getAssignedStudents: (examId: number) =>
    fetchApi<any>(`/teacher/exams/${examId}/assigned-students`),
  unassignStudent: (examId: number, studentId: number) =>
    fetchApi<void>(`/teacher/exams/${examId}/students/${studentId}`, { method: "DELETE" }),
  getStudentExams: (studentId: number) =>
    fetchApi<any>(`/teacher/students/${studentId}/exams`),

  // Question Statistics
  getQuestionStats: (questionId: number) =>
    fetchApi<any>(`/teacher/questions/${questionId}/statistics`),
  getExamQuestionStats: (examId: number) =>
    fetchApi<any>(`/teacher/exams/${examId}/question-statistics`),
  getDifficultyOverview: () =>
    fetchApi<any>("/teacher/statistics/difficulty-overview"),
  getQuestionStudentAnswers: (examId: number, questionId: number) =>
    fetchApi<any>(`/teacher/exams/${examId}/questions/${questionId}/student-answers`),

  // Exam Results
  getExamResults: (examId: number) =>
    fetchApi<any>(`/teacher/exams/${examId}/results`),
  getStudentResult: (examId: number, studentId: number) =>
    fetchApi<any>(`/teacher/exams/${examId}/students/${studentId}/result`),
  getStudentAllResults: (studentId: number) =>
    fetchApi<any>(`/teacher/students/${studentId}/results`),
  getPendingStudents: (examId: number) =>
    fetchApi<any>(`/teacher/exams/${examId}/pending-students`),

  // Secure Exam Management
  createSecureExam: (data: any) => 
    fetchApi<any>("/teacher/exams/secure", { 
      method: "POST", 
      body: JSON.stringify(data) 
    }),
  
  getSecureExam: (id: number, checksum?: string) => {
    const url = checksum ? `/teacher/exams/secure/${id}?checksum=${checksum}` : `/teacher/exams/secure/${id}`;
    return fetchApi<any>(url);
  },
} as const;

// Secure Exam API for students
export const secureExamApi = {
  startSecureExam: (examId: number, password?: string) => 
    fetchApi<any>(`/student/exams/${examId}/start`, { 
      method: "POST", 
      body: JSON.stringify({ exam_password: password }) 
    }),
  
  submitSecureAnswer: (attemptId: number, answerData: any, accessToken: string) => 
    fetchApi<any>(`/student/exams/attempts/${attemptId}/answer`, { 
      method: "POST", 
      body: JSON.stringify({
        ...answerData,
        access_token: accessToken
      }) 
    }),
  
  completeSecureExam: (attemptId: number, accessToken: string) => 
    fetchApi<any>(`/student/exams/attempts/${attemptId}/complete`, { 
      method: "POST", 
      body: JSON.stringify({ access_token: accessToken }) 
    }),
};

// ============ STUDENT PERFORMANCE & CHALLENGE APIs ============

export const studentApi = {
  // Student Performance
  getMyPerformance: () => fetchApi<any>("/performance/me"),
  getPerformanceByTopic: (topicId?: number) => {
    const query = topicId ? `?topic_id=${topicId}` : "";
    return fetchApi<any>(`/performance/topics/search${query}`);
  },
  getPerformanceByQuestionType: (type?: string) => {
    const query = type ? `?type=${type}` : "";
    return fetchApi<any>(`/performance/question-types${query}`);
  },
  
  // Student Dashboard & Progress
  getMyDashboard: () => fetchApi<any>("/student/dashboard"),
  getMyProgress: () => fetchApi<any>("/student/progress"),
  getMyStats: () => fetchApi<any>("/student/stats"),
  
  // Exam History & Results
  getMyExamHistory: () => fetchApi<any>("/student/exam-history"),
  getMyExamResults: (examId: number) => fetchApi<any>(`/student/exams/${examId}/results`),
} as const;

export const challengeApi = {
  // Challenge System
  getChallengeQuestions: (params?: { topic_id?: number; difficulty?: string; limit?: number }) => {
    const query = new URLSearchParams();
    if (params?.topic_id) query.append("topic_id", params.topic_id.toString());
    if (params?.difficulty) query.append("difficulty", params.difficulty);
    if (params?.limit) query.append("limit", params.limit.toString());
    return fetchApi<any>(`/performance/challenge${query.toString() ? `?${query.toString()}` : ""}`);
  },
  startChallenge: (config?: { topic_id?: number; question_count?: number; time_limit?: number }) =>
    fetchApi<any>("/challenge/start", { 
      method: "POST", 
      body: JSON.stringify(config || {}) 
    }),
  submitChallengeAnswer: (challengeId: number, answerData: any) =>
    fetchApi<any>(`/challenge/${challengeId}/answer`, { 
      method: "POST", 
      body: JSON.stringify(answerData) 
    }),
  completeChallenge: (challengeId: number) =>
    fetchApi<any>(`/challenge/${challengeId}/complete`, { method: "POST" }),
  getChallengeResults: (challengeId: number) =>
    fetchApi<any>(`/challenge/${challengeId}/results`),
  getChallengeLeaderboard: (limit?: number) =>
    fetchApi<any>(`/challenge/leaderboard${limit ? `?limit=${limit}` : ""}`),
} as const;

// ============ LEADERBOARD ============

export interface Leaderboard {
  id: number;
  student_id: number;
  exam_id?: number;
  quiz_id?: number;
  score: number;
  rank: number;
  time_taken?: number;
  leaderboard_type: string;
  accuracy_rate?: number;
  mode?: string;
  correct_answers?: number;
  total_questions?: number;
  created_at: string;
  updated_at?: string;
  // Resource computed fields
  is_top_performer?: boolean;
  is_winner?: boolean;
  time_taken_formatted?: string;
  accuracy_percentage?: string;
  leaderboard_type_label?: string;
  rank_badge?: { type: string; label: string; color: string; css_class: string };
  performance_level?: string;
  performance_grade?: string;
  speed_rating?: string;
  // Relationships
  student?: { id: number; name: string; email?: string; profile_image?: string; telegram_username?: string; is_premium?: boolean };
  exam?: { id: number; exam_title: string; exam_type?: string };
  // Aliases used by frontend
  user_id?: number;
  user_name?: string;
  user_email?: string;
}

export const leaderboardApi = {
  getAll: () => fetchApi<Leaderboard[]>("/leaderboard"),
  getById: (id: number) => fetchApi<Leaderboard>(`/leaderboard/${id}`),
  create: (data: Partial<Leaderboard>) =>
    fetchApi<Leaderboard>("/leaderboard", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<Leaderboard>) =>
    fetchApi<Leaderboard>(`/leaderboard/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/leaderboard/${id}`, { method: "DELETE" }),
  getTop: (limit?: number) => {
    const params = new URLSearchParams();
    if (limit) params.append("limit", limit.toString());
    return fetchApi<Leaderboard[]>(`/leaderboard/top?${params.toString()}`);
  },
  getDaily: () => fetchApi<Leaderboard[]>("/leaderboard/daily"),
  getWeekly: () => fetchApi<Leaderboard[]>("/leaderboard/weekly"),
  getMonthly: () => fetchApi<Leaderboard[]>("/leaderboard/monthly"),
  getYearly: () => fetchApi<Leaderboard[]>("/leaderboard/yearly"),
  getLifetime: () => fetchApi<Leaderboard[]>("/leaderboard/lifetime"),
  getAllTime: () => fetchApi<Leaderboard[]>("/leaderboard/all-time"),
  // Exam specific
  getByExam: (examId: number) => fetchApi<Leaderboard[]>(`/leaderboard/exam/${examId}`),
  // User positions
  getUserPositions: (userId: number) => fetchApi<any>(`/leaderboard/user/${userId}`),
};


// ============ SUBSCRIPTION PLANS ============

export interface Plan {
  id: number;
  name: string;
  description?: string;
  price: number;
  duration_days: number;
  features: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export const planApi = {
  getAdminAll: () => fetchApi<Plan[]>("/admin/subscription-plans"),
  create: (data: Partial<Plan>) =>
    fetchApi<Plan>("/admin/subscription-plans", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<Plan>) =>
    fetchApi<Plan>(`/admin/subscription-plans/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/admin/subscription-plans/${id}`, { method: "DELETE" }),
};

export interface StudyMaterial {
  id: number;
  title: string;
  description: string;
  type: 'blueprint' | 'short_note' | 'book' | 'other';
  file_path: string;
  original_filename: string;
  file_extension: string;
  file_size: number;
  course_id?: number;
  chapter_id?: number;
  topic_id?: number;
  sub_topic_id?: number;
  created_by: number;
  is_active: boolean;
  download_count: number;
  created_at: string;
  updated_at: string;
  course?: { id: number; name: string };
  chapter?: { id: number; name: string };
  topic?: { id: number; name: string; topic_name?: string };
  subTopic?: { id: number; name: string };
  creator?: { id: number; name: string };
}

// ==============================================================
// SHORT NOTE ASSET TYPE
// ==============================================================
export interface ShortNoteAsset {
  id: number;
  short_note_id: number;
  language_code: 'en' | 'om' | 'am';
  type: 'pdf' | 'docx' | 'image' | 'video' | 'youtube';
  title: string;
  file_path?: string;
  url?: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

// ==============================================================
// CURRICULUM SYSTEM TYPES
// ==============================================================
export interface Curriculum {
  id: number;
  department_id: number;
  name: string;
  version?: string;
  academic_year?: string;
  description?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  courses?: Course[];
  courses_count?: number;
}

export interface Course {
  id: number;
  curriculum_id: number;
  department_id?: number;
  code?: string;
  name: string;
  credit_hours: number;
  year_level?: number;
  semester?: number;
  description?: string;
  learning_objectives?: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
  chapters?: Chapter[];
  chapters_count?: number;
  topics_count?: number;
  questions_count?: number;
  curriculum?: Curriculum;
}

export interface Chapter {
  id: number;
  course_id: number;
  name: string;
  order_index: number;
  description?: string;
  learning_objectives?: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
  topics?: CurriculumTopic[];
  topics_count?: number;
  questions_count?: number;
  course?: Course;
}

export interface CurriculumTopic {
  id: number;
  chapter_id: number;
  name: string;
  order_index: number;
  description?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  sub_topics?: SubTopic[];
  sub_topics_count?: number;
}

export interface SubTopic {
  id: number;
  topic_id: number;
  name: string;
  order_index: number;
  description?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// ==============================================================
// BLUEPRINT SYSTEM TYPES
// ==============================================================
export interface Blueprint {
  id: number;
  department_id: number;
  name: string;
  description?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  areas?: BlueprintArea[];
}

export interface BlueprintArea {
  id: number;
  blueprint_id: number;
  name: string;
  description?: string;
  weight_percentage: number;
  order_index: number;
  created_at: string;
  updated_at: string;
  competencies?: BlueprintCompetency[];
  questions_count?: number;
}

export interface BlueprintCompetency {
  id: number;
  blueprint_area_id: number;
  name: string;
  description?: string;
  order_index: number;
  created_at: string;
  updated_at: string;
  questions_count?: number;
  learning_domain?: string;
}

// ==============================================================
// WEAKNESS / PRESCRIPTION TYPES
// ==============================================================
export interface WeaknessResult {
  type: string;
  reference_id: number;
  reference_name: string;
  score: number;
  classification: 'strong' | 'average' | 'weak';
  total_questions_attempted: number;
  correct_answers: number;
}

export interface StudyPrescription {
  id: number;
  user_id: number;
  title: string;
  overall_score: number;
  weak_areas: any[];
  strong_areas: any[];
  recommended_notes: any[];
  recommended_questions: any[];
  recommended_topics: any[];
  estimated_study_minutes: number;
  status: 'active' | 'completed' | 'archived';
  generated_at: string;
  created_at: string;
  updated_at: string;
}

// ==============================================================
// CURRICULUM API
// ==============================================================
export const curriculumApi = {
  getTree: async (departmentId: number) => {
    return fetchApi<Curriculum[]>(`/curriculum/tree/${departmentId}`);
  },
  getCurricula: async (departmentId: number) => {
    return fetchApi<Curriculum[]>(`/curriculum/curricula/${departmentId}`);
  },
  getCurriculum: async (id: number) => {
    return fetchApi<Curriculum>(`/curriculum/curricula/${id}`);
  },
  createCurriculum: async (data: any) => {
    return fetchApi<Curriculum>('/curriculum/curricula', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  updateCurriculum: async (id: number, data: any) => {
    return fetchApi<Curriculum>(`/curriculum/curricula/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  deleteCurriculum: async (id: number) => {
    return fetchApi<void>(`/curriculum/curricula/${id}`, { method: 'DELETE' });
  },
  getCourses: async (curriculumId: number) => {
    return fetchApi<Course[]>(`/curriculum/courses/curriculum/${curriculumId}`);
  },
  getCourse: async (id: number) => {
    return fetchApi<Course>(`/curriculum/courses/${id}`);
  },
  createCourse: async (data: any) => {
    return fetchApi<Course>('/curriculum/courses', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  updateCourse: async (id: number, data: any) => {
    return fetchApi<Course>(`/curriculum/courses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  deleteCourse: async (id: number) => {
    return fetchApi<void>(`/curriculum/courses/${id}`, { method: 'DELETE' });
  },
  getChapters: async (courseId: number) => {
    return fetchApi<Chapter[]>(`/curriculum/chapters/course/${courseId}`);
  },
  getChapter: async (id: number) => {
    return fetchApi<Chapter>(`/curriculum/chapters/${id}`);
  },
  createChapter: async (data: any) => {
    return fetchApi<Chapter>('/curriculum/chapters', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  updateChapter: async (id: number, data: any) => {
    return fetchApi<Chapter>(`/curriculum/chapters/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  deleteChapter: async (id: number) => {
    return fetchApi<void>(`/curriculum/chapters/${id}`, { method: 'DELETE' });
  },
  getChapterTopics: async (chapterId: number) => {
    return fetchApi<CurriculumTopic[]>(`/curriculum/topics/chapter/${chapterId}`);
  },
  getTopic: async (id: number) => {
    return fetchApi<CurriculumTopic>(`/curriculum/topics/${id}`);
  },
  createTopic: async (data: any) => {
    return fetchApi<CurriculumTopic>('/curriculum/topics', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  updateTopic: async (id: number, data: any) => {
    return fetchApi<CurriculumTopic>(`/curriculum/topics/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  deleteTopic: async (id: number) => {
    return fetchApi<void>(`/curriculum/topics/${id}`, { method: 'DELETE' });
  },
  getSubTopics: async (topicId: number) => {
    return fetchApi<SubTopic[]>(`/curriculum/subtopics/topic/${topicId}`);
  },
  getSubTopic: async (id: number) => {
    return fetchApi<SubTopic>(`/curriculum/subtopics/${id}`);
  },
  createSubTopic: async (data: any) => {
    return fetchApi<SubTopic>('/curriculum/subtopics', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  updateSubTopic: async (id: number, data: any) => {
    return fetchApi<SubTopic>(`/curriculum/subtopics/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  deleteSubTopic: async (id: number) => {
    return fetchApi<void>(`/curriculum/subtopics/${id}`, { method: 'DELETE' });
  },
  departmentCourses: async (departmentId: number) => {
    return fetchApi<Course[]>(`/curriculum/department/${departmentId}/courses`);
  },
  courseAnalytics: async (courseId: number) => {
    return fetchApi<any>(`/curriculum/course/${courseId}/analytics`);
  },
  getDashboardStats: async () => {
    return fetchApi<any>('/curriculum/dashboard/stats');
  },
  getRecentActivity: async () => {
    return fetchApi<any>('/curriculum/dashboard/recent-activity');
  },
  getCoursesByDepartment: async () => {
    return fetchApi<any>('/curriculum/dashboard/courses-by-department');
  },
  getGrowthTrend: async () => {
    return fetchApi<any>('/curriculum/dashboard/growth-trend');
  },
  checkDependencies: async (type: string, id: number) => {
    return fetchApi<any>(`/curriculum/dependencies/${type}/${id}`);
  },
};

// ==============================================================
// BLUEPRINT API
// ==============================================================
export const blueprintApi = {
  getByDepartment: async (departmentId: number) => {
    return fetchApi<Blueprint[]>(`/blueprints/department/${departmentId}`);
  },
  getTree: async (departmentId: number) => {
    return fetchApi<Blueprint[]>(`/blueprints/tree/${departmentId}`);
  },
  get: async (id: number) => {
    return fetchApi<Blueprint>(`/blueprints/${id}`);
  },
  create: async (data: any) => {
    return fetchApi<Blueprint>('/blueprints', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  update: async (id: number, data: any) => {
    return fetchApi<Blueprint>(`/blueprints/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  delete: async (id: number) => {
    return fetchApi<void>(`/blueprints/${id}`, { method: 'DELETE' });
  },
  getCoverage: async (id: number) => {
    return fetchApi<any>(`/blueprints/${id}/coverage`);
  },
  getAvailableQuestions: async (id: number, courseId?: number) => {
    const params = courseId ? `?course_id=${courseId}` : '';
    return fetchApi<any[]>(`/blueprints/${id}/available-questions${params}`);
  },
  createArea: async (data: any) => {
    return fetchApi<BlueprintArea>('/blueprints/areas', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  updateArea: async (id: number, data: any) => {
    return fetchApi<BlueprintArea>(`/blueprints/areas/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  deleteArea: async (id: number) => {
    return fetchApi<void>(`/blueprints/areas/${id}`, { method: 'DELETE' });
  },
  createCompetency: async (data: any) => {
    return fetchApi<BlueprintCompetency>('/blueprints/competencies', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  updateCompetency: async (id: number, data: any) => {
    return fetchApi<BlueprintCompetency>(`/blueprints/competencies/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  deleteCompetency: async (id: number) => {
    return fetchApi<void>(`/blueprints/competencies/${id}`, { method: 'DELETE' });
  },
  linkQuestion: async (data: { question_id: number; blueprint_area_id: number; competency_id?: number; weight?: number }) => {
    return fetchApi<void>('/blueprints/link-question', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  unlinkQuestion: async (data: { question_id: number; blueprint_area_id: number }) => {
    return fetchApi<void>('/blueprints/unlink-question', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
};

// ==============================================================
// COMPETITOR INTELLIGENCE API
// ==============================================================

export interface Competitor {
  id: number;
  name: string;
  slug: string;
  description?: string;
  website?: string;
  logo_url?: string;
  headquarters?: string;
  founded_year?: number;
  employee_count?: string;
  funding_stage?: string;
  total_funding?: string;
  key_investors?: string;
  market_share?: string;
  target_audience?: string;
  business_model?: string;
  competitor_category_id?: number;
  category?: CompetitorCategory;
  is_active: boolean;
  metadata?: any;
  created_at: string;
  updated_at: string;
  features?: CompetitorFeature[];
  pricing_plans?: PricingPlan[];
  products?: CompetitorProduct[];
  ai_insights?: AIInsight[];
  reviews?: CompetitorReview[];
  social_accounts?: CompetitorSocialAccount[];
  content_items?: CompetitorContent[];
  campaigns?: CompetitorCampaign[];
  alerts?: CompetitorAlert[];
  channels?: CompetitorChannel[];
  entities?: CompetitorEntity[];
}

export interface CompetitorCategory {
  id: number;
  name: string;
  slug?: string;
  description?: string;
  parent_id?: number;
  children?: CompetitorCategory[];
  competitors_count?: number;
  created_at: string;
  updated_at: string;
}

export interface CompetitorFeature {
  id: number;
  competitor_id: number;
  feature_name: string;
  feature_category?: string;
  description?: string;
  is_supported: boolean;
  support_quality?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface PricingPlan {
  id: number;
  competitor_id: number;
  plan_name: string;
  price_monthly?: number;
  price_yearly?: number;
  currency?: string;
  billing_period?: string;
  description?: string;
  features?: string;
  is_popular: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CompetitorProduct {
  id: number;
  competitor_id: number;
  product_name: string;
  product_type?: string;
  description?: string;
  launch_date?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AIInsight {
  id: number;
  competitor_id: number;
  title: string;
  insight_type?: string;
  content: string;
  source?: string;
  confidence_score?: number;
  is_actionable: boolean;
  created_at: string;
  updated_at: string;
}

export interface CompetitorReview {
  id: number;
  competitor_id: number;
  source?: string;
  reviewer_name?: string;
  rating: number;
  title?: string;
  content?: string;
  pros?: string;
  cons?: string;
  is_verified: boolean;
  reviewed_at?: string;
  created_at: string;
  updated_at: string;
}

export interface CompetitorSocialAccount {
  id: number;
  competitor_id: number;
  platform: string;
  handle: string;
  profile_url?: string;
  followers_count?: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CompetitorContent {
  id: number;
  competitor_id: number;
  content_type?: string;
  title: string;
  url?: string;
  published_at?: string;
  summary?: string;
  engagement_count?: number;
  is_tracked: boolean;
  created_at: string;
  updated_at: string;
}

export interface CompetitorCampaign {
  id: number;
  competitor_id: number;
  campaign_name: string;
  campaign_type?: string;
  description?: string;
  start_date?: string;
  end_date?: string;
  budget?: string;
  channels?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CompetitorAlert {
  id: number;
  competitor_id: number;
  alert_type: string;
  title: string;
  description?: string;
  severity?: string;
  is_read: boolean;
  created_at: string;
  updated_at: string;
}

export interface CompetitorChannel {
  id: number;
  name: string;
  channel_type?: string;
  description?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CompetitorEntity {
  id: number;
  competitor_id: number;
  entity_type: string;
  name: string;
  role?: string;
  description?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export const competitorApi = {
  // Categories
  getCategories: () => fetchApi<CompetitorCategory[]>("/competitor-categories"),
  getCategory: (id: number) => fetchApi<CompetitorCategory>(`/competitor-categories/${id}`),
  createCategory: (data: Partial<CompetitorCategory>) =>
    fetchApi<CompetitorCategory>("/competitor-categories", { method: "POST", body: JSON.stringify(data) }),
  updateCategory: (id: number, data: Partial<CompetitorCategory>) =>
    fetchApi<CompetitorCategory>(`/competitor-categories/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteCategory: (id: number) => fetchApi<void>(`/competitor-categories/${id}`, { method: "DELETE" }),

  // Competitors
  getAll: () => fetchApi<Competitor[]>("/competitors"),
  getById: (id: number) => fetchApi<Competitor>(`/competitors/${id}`),
  create: (data: Partial<Competitor>) =>
    fetchApi<Competitor>("/competitors", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<Competitor>) =>
    fetchApi<Competitor>(`/competitors/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/competitors/${id}`, { method: "DELETE" }),

  // Features
  getFeatures: (competitorId?: number) => {
    const query = competitorId ? `?competitor_id=${competitorId}` : "";
    return fetchApi<CompetitorFeature[]>(`/competitor-features${query}`);
  },
  createFeature: (data: Partial<CompetitorFeature>) =>
    fetchApi<CompetitorFeature>("/competitor-features", { method: "POST", body: JSON.stringify(data) }),
  updateFeature: (id: number, data: Partial<CompetitorFeature>) =>
    fetchApi<CompetitorFeature>(`/competitor-features/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteFeature: (id: number) => fetchApi<void>(`/competitor-features/${id}`, { method: "DELETE" }),

  // Pricing Plans
  getPricingPlans: (competitorId?: number) => {
    const query = competitorId ? `?competitor_id=${competitorId}` : "";
    return fetchApi<PricingPlan[]>(`/pricing-plans${query}`);
  },
  createPricingPlan: (data: Partial<PricingPlan>) =>
    fetchApi<PricingPlan>("/pricing-plans", { method: "POST", body: JSON.stringify(data) }),
  updatePricingPlan: (id: number, data: Partial<PricingPlan>) =>
    fetchApi<PricingPlan>(`/pricing-plans/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deletePricingPlan: (id: number) => fetchApi<void>(`/pricing-plans/${id}`, { method: "DELETE" }),

  // Products
  getProducts: (competitorId?: number) => {
    const query = competitorId ? `?competitor_id=${competitorId}` : "";
    return fetchApi<CompetitorProduct[]>(`/products${query}`);
  },
  createProduct: (data: Partial<CompetitorProduct>) =>
    fetchApi<CompetitorProduct>("/products", { method: "POST", body: JSON.stringify(data) }),
  updateProduct: (id: number, data: Partial<CompetitorProduct>) =>
    fetchApi<CompetitorProduct>(`/products/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteProduct: (id: number) => fetchApi<void>(`/products/${id}`, { method: "DELETE" }),

  // AI Insights
  getAIInsights: (competitorId?: number) => {
    const query = competitorId ? `?competitor_id=${competitorId}` : "";
    return fetchApi<AIInsight[]>(`/ai-insights${query}`);
  },
  createAIInsight: (data: Partial<AIInsight>) =>
    fetchApi<AIInsight>("/ai-insights", { method: "POST", body: JSON.stringify(data) }),
  updateAIInsight: (id: number, data: Partial<AIInsight>) =>
    fetchApi<AIInsight>(`/ai-insights/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteAIInsight: (id: number) => fetchApi<void>(`/ai-insights/${id}`, { method: "DELETE" }),

  // Reviews
  getReviews: (competitorId?: number) => {
    const query = competitorId ? `?competitor_id=${competitorId}` : "";
    return fetchApi<CompetitorReview[]>(`/competitor-reviews${query}`);
  },
  createReview: (data: Partial<CompetitorReview>) =>
    fetchApi<CompetitorReview>("/competitor-reviews", { method: "POST", body: JSON.stringify(data) }),
  updateReview: (id: number, data: Partial<CompetitorReview>) =>
    fetchApi<CompetitorReview>(`/competitor-reviews/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteReview: (id: number) => fetchApi<void>(`/competitor-reviews/${id}`, { method: "DELETE" }),

  // Social Accounts
  getSocialAccounts: (competitorId?: number) => {
    const query = competitorId ? `?competitor_id=${competitorId}` : "";
    return fetchApi<CompetitorSocialAccount[]>(`/competitor-social-accounts${query}`);
  },
  createSocialAccount: (data: Partial<CompetitorSocialAccount>) =>
    fetchApi<CompetitorSocialAccount>("/competitor-social-accounts", { method: "POST", body: JSON.stringify(data) }),
  updateSocialAccount: (id: number, data: Partial<CompetitorSocialAccount>) =>
    fetchApi<CompetitorSocialAccount>(`/competitor-social-accounts/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteSocialAccount: (id: number) => fetchApi<void>(`/competitor-social-accounts/${id}`, { method: "DELETE" }),

  // Content
  getContentItems: (competitorId?: number) => {
    const query = competitorId ? `?competitor_id=${competitorId}` : "";
    return fetchApi<CompetitorContent[]>(`/competitor-content${query}`);
  },
  createContentItem: (data: Partial<CompetitorContent>) =>
    fetchApi<CompetitorContent>("/competitor-content", { method: "POST", body: JSON.stringify(data) }),
  updateContentItem: (id: number, data: Partial<CompetitorContent>) =>
    fetchApi<CompetitorContent>(`/competitor-content/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteContentItem: (id: number) => fetchApi<void>(`/competitor-content/${id}`, { method: "DELETE" }),

  // Campaigns
  getCampaigns: (competitorId?: number) => {
    const query = competitorId ? `?competitor_id=${competitorId}` : "";
    return fetchApi<CompetitorCampaign[]>(`/competitor-campaigns${query}`);
  },
  createCampaign: (data: Partial<CompetitorCampaign>) =>
    fetchApi<CompetitorCampaign>("/competitor-campaigns", { method: "POST", body: JSON.stringify(data) }),
  updateCampaign: (id: number, data: Partial<CompetitorCampaign>) =>
    fetchApi<CompetitorCampaign>(`/competitor-campaigns/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteCampaign: (id: number) => fetchApi<void>(`/competitor-campaigns/${id}`, { method: "DELETE" }),

  // Alerts
  getAlerts: (competitorId?: number) => {
    const query = competitorId ? `?competitor_id=${competitorId}` : "";
    return fetchApi<CompetitorAlert[]>(`/competitor-alerts${query}`);
  },
  markAlertRead: (id: number) =>
    fetchApi<CompetitorAlert>(`/competitor-alerts/${id}/read`, { method: "PUT" }),
  deleteAlert: (id: number) => fetchApi<void>(`/competitor-alerts/${id}`, { method: "DELETE" }),

  // Channels & Entities
  getChannels: () => fetchApi<CompetitorChannel[]>("/competitor-channels"),
  getEntities: (competitorId?: number) => {
    const query = competitorId ? `?competitor_id=${competitorId}` : "";
    return fetchApi<CompetitorEntity[]>(`/competitor-entities${query}`);
  },

  // Dashboard analytics
  getDashboard: () => fetchApi<any>("/competitors/dashboard"),
  getInsights: () => fetchApi<AIInsight[]>("/competitors/insights"),
};

// ==============================================================
// WEAKNESS & PRESCRIPTION API
// ==============================================================
export const weaknessApi = {
  get: async (type: string = 'topic', userId?: number) => {
    const params = new URLSearchParams({ type });
    if (userId) params.set('user_id', String(userId));
    return fetchApi<{ analysis_type: string; results: WeaknessResult[] }>(`/weaknesses?${params}`);
  },
  refresh: async (userId?: number) => {
    const params = userId ? `?user_id=${userId}` : '';
    return fetchApi<any[]>(`/weaknesses/refresh${params}`, { method: 'POST' });
  },
};

export const prescriptionApi = {
  generate: async (userId?: number) => {
    const body = userId ? JSON.stringify({ user_id: userId }) : '{}';
    return fetchApi<StudyPrescription>('/prescriptions/generate', {
      method: 'POST',
      body,
    });
  },
  latest: async () => {
    return fetchApi<StudyPrescription | null>('/prescriptions/latest');
  },
  history: async () => {
    return fetchApi<StudyPrescription[]>('/prescriptions/history');
  },
  get: async (id: number) => {
    return fetchApi<StudyPrescription>(`/prescriptions/${id}`);
  },
  markCompleted: async (id: number) => {
    return fetchApi<void>(`/prescriptions/${id}/complete`, { method: 'POST' });
  },
};

// ==============================================================
// TEST GENERATOR API
// ==============================================================
export const testGeneratorApi = {
  fromBlueprint: async (data: { blueprint_id: number; total_questions?: number; title?: string; duration_minutes?: number }) => {
    return fetchApi<any>('/test-generator/from-blueprint', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  fromWeakness: async (data: { weak_areas: { type: string; id: number; count?: number }[]; total_questions?: number; title?: string }) => {
    return fetchApi<any>('/test-generator/from-weakness', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
};

export const studyMaterialApi = {
  getAll: async (params?: any) => {
    let endpoint = "/study-materials";
    if (params) {
      const searchParams = new URLSearchParams(params);
      endpoint += `?${searchParams.toString()}`;
    }
    return fetchApi<StudyMaterial[]>(endpoint);
  },
  getById: async (id: number) => {
    return fetchApi<StudyMaterial>(`/study-materials/${id}`);
  },
  create: async (data: FormData) => {
    const token = getToken();
    const response = await fetch(`${API_URL}/study-materials`, {
      method: "POST",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: data,
      credentials: "include",
    });
    
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || "Failed to upload study material");
    }
    
    const result = await response.json();
    return result.data || result;
  },
  update: async (id: number, data: FormData) => {
    const token = getToken();
<<<<<<< HEAD
    if (!data.has("_method")) {
      data.append("_method", "PUT");
    }
    const response = await fetch(`/api/study-materials/${id}`, {
=======
    const response = await fetch(`${API_URL}/study-materials/${id}?_method=PUT`, {
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
      method: "POST",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        "X-HTTP-Method-Override": "PUT"
      },
      body: data,
      credentials: "include",
    });
    
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || "Failed to update study material");
    }
    
    const result = await response.json();
    return result.data || result;
  },
  delete: async (id: number) => {
    return fetchApi<void>(`/study-materials/${id}`, { method: "DELETE" });
  },
  download: async (id: number) => {
    const token = getToken();
    const response = await fetch(`${API_URL}/study-materials/${id}/download`, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      credentials: "include",
    });
    
    if (!response.ok) {
      throw new Error("Failed to download study material");
    }
    
    return response.blob();
  },
};

// ==============================================================
// SHORT NOTE API
// ==============================================================
export const shortNoteApi = {
  getAll: async (params?: any) => {
    let endpoint = "/short-notes";
    if (params) {
      const searchParams = new URLSearchParams();
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          searchParams.append(key, String(value));
        }
      });
      const qs = searchParams.toString();
      if (qs) endpoint += `?${qs}`;
    }
    return fetchApi<any[]>(endpoint);
  },
  getById: async (id: number) => {
    return fetchApi<any>(`/short-notes/${id}`);
  },
  create: async (data: FormData) => {
    const token = getToken();
<<<<<<< HEAD
    const response = await fetch(`/api/short-notes`, {
=======
    const response = await fetch(`${API_URL}/templates`, {
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
      method: "POST",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: data,
      credentials: "include",
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || "Failed to create short note");
    }
    const result = await response.json();
    return result.data || result;
  },
  update: async (id: number, data: FormData) => {
    const token = getToken();
<<<<<<< HEAD
    if (!data.has("_method")) {
      data.append("_method", "PUT");
    }
    const response = await fetch(`/api/short-notes/${id}`, {
      method: "POST",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        "X-HTTP-Method-Override": "PUT",
      },
      body: data,
      credentials: "include",
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || "Failed to update short note");
    }
    const result = await response.json();
    return result.data || result;
  },
  delete: async (id: number) => {
    return fetchApi<void>(`/short-notes/${id}`, { method: "DELETE" });
  },
  getAssets: async (shortNoteId: number) => {
    return fetchApi<ShortNoteAsset[]>(`/short-notes/${shortNoteId}/assets`);
  },
  addAsset: async (shortNoteId: number, data: FormData) => {
    const token = getToken();
    const response = await fetch(`/api/short-notes/${shortNoteId}/assets`, {
=======
    const response = await fetch(`${API_URL}/templates/${id}?_method=PUT`, {
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
      method: "POST",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: data,
      credentials: "include",
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || "Failed to add asset");
    }
    const result = await response.json();
    return result.data || result;
  },
  deleteAsset: async (shortNoteId: number, assetId: number) => {
    return fetchApi<void>(`/short-notes/${shortNoteId}/assets/${assetId}`, { method: "DELETE" });
  },
};

export interface StudyPlanTarget {
  id: number;
  study_plan_id: number;
  target_type: string;
  course_id?: number;
  chapter_id?: number;
  topic_id?: number;
  sub_topic_id?: number;
  course?: { id: number; name: string };
  chapter?: { id: number; name: string };
  topic?: { id: number; name: string; topic_name?: string };
  sub_topic?: { id: number; name: string };
}

export interface StudyPlanAvailability {
  id: number;
  study_plan_id: number;
  day_of_week: number;
  start_time: string;
  end_time: string;
}

export interface StudyPlanTask {
  id: number;
  study_plan_id: number;
  study_plan_target_id?: number;
  title: string;
  description?: string;
  scheduled_date: string;
  start_time?: string;
  end_time?: string;
  status: string;
  task_type?: string;
  order?: number;
  created_at?: string;
  updated_at?: string;
  target?: StudyPlanTarget;
  studyPlan?: {
    id: number;
    student_id: number;
    purpose: string;
    status: string;
    department_id?: number;
    student?: { id: number; name: string; email?: string };
    department?: { id: number; name: string };
    availabilities?: StudyPlanAvailability[];
  };
}

export interface StudyPlan {
  id: number;
  student_id: number;
  purpose: string;
  department_id: number;
  stream?: string;
  exam_date?: string;
  end_date?: string;
  status: string;
  correct_answers?: number;
  total_questions?: number;
  created_at: string;
  updated_at?: string;
  student?: {
    id: number;
    name: string;
    email?: string;
    department_id?: number;
    gender?: string;
    university?: string;
    department?: { id: number; name: string };
  };
  department?: { id: number; name: string };
  targets?: StudyPlanTarget[];
  availabilities?: StudyPlanAvailability[];
  tasks?: StudyPlanTask[];
}

export interface StudySession {
  id: number;
  study_plan_task_id: number;
  started_at: string;
  ended_at?: string;
  status: string;
  actual_minutes?: number;
  task?: StudyPlanTask & {
    studyPlan?: {
      id: number;
      student_id: number;
      department_id?: number;
      student?: { id: number; name: string; email?: string };
      department?: { id: number; name: string };
    };
  };
}

export interface StudyQuiz {
  id: number;
  study_plan_task_id: number;
  student_id: number;
  size: number;
  score?: number;
  status: string;
  correct_answers?: number;
  total_questions?: number;
  difficulty?: string;
  created_at: string;
  student?: { id: number; name: string; email?: string };
  task?: {
    id: number;
    study_plan_id: number;
    title: string;
    scheduled_date?: string;
    studyPlan?: { id: number; department_id?: number; department?: { id: number; name: string } };
  };
  answers?: StudyQuizAnswer[];
}

export interface StudyQuizAnswer {
  id: number;
  study_quiz_id: number;
  question_id: number;
  selected_option_id?: number;
  is_correct?: boolean;
  question?: {
    id: number;
    question_text: string;
    question_type?: string;
    explanation?: string;
    options?: { id: number; question_id: number; option_text: string; is_correct: boolean }[];
  };
  selectedOption?: { id: number; option_text: string; is_correct: boolean };
}

export interface StudyPlanNotification {
  id: number;
  user_id: number;
  study_plan_id?: number;
  study_plan_task_id?: number;
  type: string;
  title: string;
  message: string;
  is_read: boolean;
  status: string;
  data?: any;
  created_at: string;
  user?: { id: number; name: string; email?: string };
  studyPlan?: { id: number; purpose: string };
  studyPlanTask?: { id: number; title: string; scheduled_date?: string };
}

export const studyPlanApi = {
  getAll: () => fetchApi<StudyPlan[]>("/study-plans"),
  getById: (id: number) => fetchApi<StudyPlan>(`/study-plans/${id}`),
  create: (data: Partial<StudyPlan>) => fetchApi<StudyPlan>("/study-plans", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<StudyPlan>) => fetchApi<StudyPlan>(`/study-plans/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/study-plans/${id}`, { method: "DELETE" }),
  getProgress: (id: number) => fetchApi<any>(`/study-plans/${id}/progress`),
};

export const studyAdminApi = {
  getPlans: (params?: Record<string, any>) => {
    const q = new URLSearchParams();
    Object.entries(params || {}).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') q.append(k, String(v)); });
    return fetchApi<any>(`/admin/study/plans${q.toString() ? `?${q}` : ''}`);
  },
<<<<<<< HEAD
  getPlan: (id: number) => fetchApi<any>(`/admin/study/plans/${id}`),
  getPlanDetail: (id: number) => fetchApi<any>(`/admin/study/plans/${id}`),
  deletePlan: (id: number) => fetchApi<void>(`/admin/study/plans/${id}`, { method: "DELETE" }),
  getTasks: (params?: Record<string, any>) => {
    const q = new URLSearchParams();
    Object.entries(params || {}).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') q.append(k, String(v)); });
    return fetchApi<any>(`/admin/study/tasks${q.toString() ? `?${q}` : ''}`);
=======
  downloadFile: async (id: number) => {
    const token = getToken();
    const response = await fetch(`${API_URL}/templates/${id}/download-file`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    
    if (!response.ok) {
      throw new Error("Failed to download file");
    }
    
    return response.blob();
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
  },
  getTaskDetail: (id: number) => fetchApi<any>(`/admin/study/tasks/${id}`),
  getSessions: (params?: Record<string, any>) => {
    const q = new URLSearchParams();
    Object.entries(params || {}).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') q.append(k, String(v)); });
    return fetchApi<any>(`/admin/study/sessions${q.toString() ? `?${q}` : ''}`);
  },
  getQuizzes: (params?: Record<string, any>) => {
    const q = new URLSearchParams();
    Object.entries(params || {}).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') q.append(k, String(v)); });
    return fetchApi<any>(`/admin/study/quizzes${q.toString() ? `?${q}` : ''}`);
  },
  getQuizDetail: (id: number) => fetchApi<any>(`/admin/study/quizzes/${id}`),
  getNotifications: (params?: Record<string, any>) => {
    const q = new URLSearchParams();
    Object.entries(params || {}).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') q.append(k, String(v)); });
    return fetchApi<any>(`/admin/study/notifications${q.toString() ? `?${q}` : ''}`);
  },
  getAtRiskStudents: (params?: Record<string, any>) => {
    const q = new URLSearchParams();
    Object.entries(params || {}).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') q.append(k, String(v)); });
    return fetchApi<any>(`/admin/study/at-risk${q.toString() ? `?${q}` : ''}`);
  },
  getAnalytics: (params?: Record<string, any>) => {
    const q = new URLSearchParams();
    Object.entries(params || {}).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') q.append(k, String(v)); });
    return fetchApi<any>(`/admin/study/analytics${q.toString() ? `?${q}` : ''}`);
  },
  getBlueprintReadiness: (params?: Record<string, any>) => {
    const q = new URLSearchParams();
    Object.entries(params || {}).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') q.append(k, String(v)); });
    return fetchApi<any>(`/admin/study/blueprint-readiness${q.toString() ? `?${q}` : ''}`);
  },
  getProgress: (params?: Record<string, any>) => {
    const q = new URLSearchParams();
    Object.entries(params || {}).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') q.append(k, String(v)); });
    return fetchApi<any>(`/admin/study/progress${q.toString() ? `?${q}` : ''}`);
  },
  getSettings: () => fetchApi<any>('/admin/study/settings'),
  updateSettings: (data: any) => fetchApi<any>('/admin/study/settings', { method: 'PATCH', body: JSON.stringify(data) }),
  getStudentInsights: (studentId: number) => fetchApi<any>(`/admin/study/students/${studentId}/insights`),
};

// ============ STUDY PLANS ============

export interface StudyPlan {
  id: number;
  student_id: number;
  student_name: string;
  department: string;
  institution?: string;
  exam_type: string;
  target_duration_days: number;
  start_date: string;
  expected_completion_date: string;
  current_progress: number;
  completed_topics: number;
  remaining_topics: number;
  status: "active" | "completed" | "paused" | "expired";
  last_activity: string;
  created_at: string;
}

export interface StudyPlanDetail extends StudyPlan {
  selected_courses: string[];
  target_study_days: number;
  daily_study_goal: number;
  overall_progress: number;
  questions_answered: number;
  correct_answers: number;
  average_score: number;
  total_study_time: number;
  current_streak: number;
  estimated_completion_date: string;
  last_topic_studied?: string;
  last_question_attempted?: string;
  last_login?: string;
  last_study_session?: string;
  study_duration?: number;
  consecutive_study_streak?: number;
  learning_timeline: StudyPlanTopic[];
}

export interface StudyPlanTopic {
  id: number;
  name: string;
  type: "course" | "chapter" | "topic" | "subtopic";
  children?: StudyPlanTopic[];
  completed: boolean;
  completed_date?: string;
  progress_percentage: number;
  questions_completed: number;
  study_note_available: boolean;
  questions_count: number;
  average_score?: number;
  estimated_reading_time?: number;
  course_id?: number;
  chapter_id?: number;
  topic_id?: number;
  subtopic_id?: number;
  study_note_id?: number;
}

export interface StudyPlanAnalytics {
  active_plans: number;
  completed_plans: number;
  students_studying: number;
  average_completion_rate: number;
  average_daily_study_time: number;
  most_studied_courses: { name: string; count: number }[];
  most_skipped_topics: { name: string; count: number }[];
  topics_missing_content: number;
  total_topics: number;
  topics_with_study_notes: number;
  topics_missing_study_notes: number;
  topics_without_questions: number;
  total_study_materials: number;
  total_questions: number;
  average_questions_per_topic: number;
}

export const studyPlanApi = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    department?: string;
    institution?: string;
    exam_type?: string;
    status?: string;
    progress_min?: number;
    progress_max?: number;
    date_from?: string;
    date_to?: string;
    last_activity_from?: string;
    last_activity_to?: string;
  }) => {
    const searchParams = new URLSearchParams();
    if (params?.page) searchParams.append("page", params.page.toString());
    if (params?.limit) searchParams.append("per_page", params.limit.toString());
    if (params?.search) searchParams.append("search", params.search);
    if (params?.department) searchParams.append("department", params.department);
    if (params?.institution) searchParams.append("institution", params.institution);
    if (params?.exam_type) searchParams.append("exam_type", params.exam_type);
    if (params?.status) searchParams.append("status", params.status);
    if (params?.progress_min !== undefined) searchParams.append("progress_min", params.progress_min.toString());
    if (params?.progress_max !== undefined) searchParams.append("progress_max", params.progress_max.toString());
    if (params?.date_from) searchParams.append("date_from", params.date_from);
    if (params?.date_to) searchParams.append("date_to", params.date_to);
    if (params?.last_activity_from) searchParams.append("last_activity_from", params.last_activity_from);
    if (params?.last_activity_to) searchParams.append("last_activity_to", params.last_activity_to);
    const query = searchParams.toString();
    const endpoints = ["/study-plans", "/admin/study-plans", "/student-plans"];
    for (const ep of endpoints) {
      try {
        return await fetchApi<any>(`${ep}${query ? `?${query}` : ""}`);
      } catch { /* try next */ }
    }
    return { data: [], total: 0, last_page: 1 };
  },
  getById: async (id: number) => {
    const endpoints = [`/study-plans/${id}`, `/admin/study-plans/${id}`, `/student-plans/${id}`];
    for (const ep of endpoints) {
      try {
        return await fetchApi<StudyPlanDetail>(ep);
      } catch { /* try next */ }
    }
    return null as any;
  },
  getStatistics: async () => {
    const endpoints = ["/study-plans/statistics", "/admin/study-plans/statistics", "/student-plans/statistics"];
    for (const ep of endpoints) {
      try {
        return await fetchApi<StudyPlanAnalytics>(ep);
      } catch { /* try next */ }
    }
    return null as any;
  },
};

// =====================
// Blueprint API
// =====================
export interface BlueprintOutcome {
  id: number;
  blueprint_course_id: number;
  chapter_id?: number;
  topic_id?: number;
  subtopic_id?: number;
  objective_statement: string;
  outcome_share_percentage: number;
  chapter?: { id: number; name: string; title?: string };
  topic?: { id: number; topic_name: string };
  subtopic?: { id: number; name: string; title?: string };
}

export interface BlueprintItemDistribution {
  id: number;
  blueprint_course_id: number;
  cognitive_items: number;
  attitude_items: number;
  psychomotor_items: number;
  total_items: number;
}

export interface BlueprintCourse {
  id: number;
  blueprint_theme_id: number;
  course_id: number;
  weight_percentage: number;
  general_objective?: string;
  specific_objectives?: (string | { content: string; outcome: string; share: number })[];
  credit_hours?: number;
  course?: { id: number; name: string; code?: string };
  item_distribution?: BlueprintItemDistribution;
  outcomes?: BlueprintOutcome[];
}

export interface BlueprintTheme {
  id: number;
  blueprint_id: number;
  name: string;
  theme_share_percentage: number;
  courses?: BlueprintCourse[];
}

export interface Blueprint {
  id: number;
  department_id: number;
  academic_year_ec: string;
  published_date?: string;
  compiled_by?: string;
  created_at?: string;
  updated_at?: string;
  themes?: BlueprintTheme[];
  themes_count?: number;
}

export interface BlueprintCoverage {
  blueprint: { id: number; academic_year_ec: string; published_date?: string; compiled_by?: string };
  total_items: number;
  themes: {
    id: number;
    name: string;
    theme_share_percentage: number;
    total_items: number;
    courses: {
      id: number;
      course_name: string;
      weight_percentage: number;
      total_items: number;
      cognitive_items: number;
      attitude_items: number;
      psychomotor_items: number;
      outcomes_count: number;
    }[];
  }[];
}

export const blueprintApi = {
  listByDepartment: (departmentId: number) =>
    fetchApi<Blueprint[]>(`/blueprints/department/${departmentId}`),

  tree: (departmentId: number) =>
    fetchApi<Blueprint[]>(`/blueprints/tree/${departmentId}`),

  getById: (id: number) =>
    fetchApi<Blueprint>(`/blueprints/${id}`),

  create: (data: Partial<Blueprint>) =>
    fetchApi<Blueprint>("/blueprints", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  update: (id: number, data: Partial<Blueprint>) =>
    fetchApi<Blueprint>(`/blueprints/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  delete: (id: number) =>
    fetchApi<void>(`/blueprints/${id}`, { method: "DELETE" }),

  coverage: (id: number) =>
    fetchApi<BlueprintCoverage>(`/blueprints/${id}/coverage`),

  // Theme CRUD
  createTheme: (data: Partial<BlueprintTheme>) =>
    fetchApi<BlueprintTheme>("/blueprints/themes", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  updateTheme: (id: number, data: Partial<BlueprintTheme>) =>
    fetchApi<BlueprintTheme>(`/blueprints/themes/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  deleteTheme: (id: number) =>
    fetchApi<void>(`/blueprints/themes/${id}`, { method: "DELETE" }),

  // Blueprint Course CRUD
  createCourse: (data: Partial<BlueprintCourse>) =>
    fetchApi<BlueprintCourse>("/blueprints/courses", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  updateCourse: (id: number, data: Partial<BlueprintCourse>) =>
    fetchApi<BlueprintCourse>(`/blueprints/courses/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  deleteCourse: (id: number) =>
    fetchApi<void>(`/blueprints/courses/${id}`, { method: "DELETE" }),

  // Item Distribution
  upsertItemDistribution: (blueprintCourseId: number, data: Partial<BlueprintItemDistribution>) =>
    fetchApi<BlueprintItemDistribution>(`/blueprints/courses/${blueprintCourseId}/item-distribution`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  // Outcome CRUD
  createOutcome: (data: Partial<BlueprintOutcome>) =>
    fetchApi<BlueprintOutcome>("/blueprints/outcomes", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  updateOutcome: (id: number, data: Partial<BlueprintOutcome>) =>
    fetchApi<BlueprintOutcome>(`/blueprints/outcomes/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  deleteOutcome: (id: number) =>
    fetchApi<void>(`/blueprints/outcomes/${id}`, { method: "DELETE" }),
};

// AI Import API - document upload, processing, and question extraction
export const aiImportApi = {
  getAll: async (params?: { page?: number; per_page?: number; status?: string; search?: string }) => {
    const query = new URLSearchParams();
    if (params?.page) query.append("page", String(params.page));
    if (params?.per_page) query.append("per_page", String(params.per_page));
    if (params?.status) query.append("status", params.status);
    if (params?.search) query.append("search", params.search);
    const qs = query.toString();
    return fetchApi<any>(`/ai-import${qs ? `?${qs}` : ""}`);
  },
  getById: (id: number) => fetchApi<SourceDocument>(`/ai-import/${id}`),
  upload: (formData: FormData) => {
    const token = getToken();
    return fetchApi<SourceDocument>("/ai-import/upload", {
      method: "POST",
      body: formData,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        Accept: "application/json",
      },
    });
  },
  process: (id: number) => fetchApi<SourceDocument>(`/ai-import/${id}/process`, { method: "POST" }),
  preview: (id: number) => fetchApi<ImportPreview>(`/ai-import/${id}/preview`),
  import: (id: number) => fetchApi<{ imported: number; failed: number; errors: string[] }>(`/ai-import/${id}/import`, { method: "POST" }),
  delete: (id: number) => fetchApi<void>(`/ai-import/${id}`, { method: "DELETE" }),
  getHistory: async (params?: { page?: number; per_page?: number; search?: string }) => {
    const query = new URLSearchParams();
    if (params?.page) query.append("page", String(params.page));
    if (params?.per_page) query.append("per_page", String(params.per_page));
    if (params?.search) query.append("search", params.search);
    return fetchApi<any>(`/ai-import/history?${query.toString()}`);
  },
};

// Visualization API
export const visualizationApi = {
  getByQuestion: (questionId: number) =>
    fetchApi<{
      id: number;
      visualization_type: string | null;
      visualization_data: Record<string, any> | null;
      visualization_image_prompt: string | null;
      visualization_generated: boolean;
    }>(`/visualization/question/${questionId}`),

  generateForQuestion: (questionId: number) =>
    fetchApi<{
      concept: string;
      learning_objective: string;
      visualization_type: string;
      requires_image: boolean;
      image_prompt: string | null;
      visualization_data: Record<string, any>;
      student_focus: string[];
      keywords: string[];
      difficulty: string;
      confidence: number;
    }>(`/visualization/question/${questionId}/generate`, { method: "POST" }),

  batchGenerate: (questionIds: number[], async = true) =>
    fetchApi<any>("/visualization/batch-generate", {
      method: "POST",
      body: JSON.stringify({ question_ids: questionIds, async }),
    }),

  generateForImport: (documentId: number) =>
    fetchApi<any>(`/visualization/import/${documentId}`, { method: "POST" }),
};

// Import preview type
export interface ImportPreview {
  summary: { total: number; valid: number; duplicates: number };
  questions: any[];
}

// Source document type for AI imports
export interface SourceDocument {
  id: number;
  original_name: string;
  size_formatted: string;
  total_pages?: number;
  total_chunks?: number;
  questions_found?: number;
  questions_imported?: number;
  progress?: number;
  status: string;
  chunks?: DocumentChunk[];
  errors?: string[];
  created_at: string;
  updated_at: string;
}

// Document chunk type
export interface DocumentChunk {
  id: number;
  chunk_number: number;
  text?: string;
  start_page?: number;
  end_page?: number;
  questions_generated?: number;
  status: string;
  ai_json?: string;
  validation_result?: string;
}

// Export default
export default {
  user: userApi,
  category: categoryApi,
  topic: topicApi,
  question: questionApi,
  questionOption: questionOptionApi,
  exam: examApi,
  examQuestion: examQuestionApi,
  examAttempt: examAttemptApi,
  dailyQuiz: dailyQuizApi,
  dailyQuizQuestion: dailyQuizQuestionApi,
  telegramCampaign: telegramCampaignApi,
  ad: adApi,
  passage: passageApi,
  leaderboard: leaderboardApi,
  feedback: feedbackApi,
  userActivityLog: userActivityLogApi,
  content: contentApi,
  admin: adminApi,
  encoder: encoderApi,
  teacher: teacherApi,
  student: studentApi,
  challenge: challengeApi,
  milestone: milestoneApi,
  plan: planApi,
  studyMaterial: studyMaterialApi,
<<<<<<< HEAD
  shortNote: shortNoteApi,
  curriculum: curriculumApi,
  blueprint: blueprintApi,
  weakness: weaknessApi,
  prescription: prescriptionApi,
  testGenerator: testGeneratorApi,
  studyPlan: studyPlanApi,
  studyAdmin: studyAdminApi,
=======
  studyPlan: studyPlanApi,
  blueprint: blueprintApi,
  aiImport: aiImportApi,
  visualization: visualizationApi,
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
};

export type AIImportDocument = SourceDocument;
export type AIImportChunk = DocumentChunk;
