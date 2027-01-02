// API Service for Ofijan CMS Backend
import { isIdentityEndpoint, handleIdentity401, trySilentRefresh, resetAuthErrorState } from "@/lib/auth-expiry";

// Backend configuration
// On the client side we route through the Next.js API proxy (/api/v1/...)
// to avoid CORS errors. On the server side (SSR/SSG) we call the backend directly.
const LARAVEL_API_URL = (process.env.NEXT_PUBLIC_API_URL || 'https://2019api.ofijan.com')
  .replace(/\/api\/?$/, '');
const isClient = typeof window !== 'undefined';
const API_URL = isClient
  ? '/api/v1'  // Next.js proxy — same-origin, no CORS
  : `${LARAVEL_API_URL}/api/v1`; // Direct server-side call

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

const getBaseUrl = (useV1: boolean) => isClient
  ? (useV1 ? '/api/v1' : '/api')
  : `${LARAVEL_API_URL}/${useV1 ? 'api/v1' : 'api'}`;

// Intelligent backend fetch with fallback
async function fetchWithFallback(
  primaryUrl: string,
  fallbackUrl: string,
  options: RequestInit,
  endpoint: string
): Promise<{ response: Response; backend: string }> {
  
  // Try primary backend first with timeout. Keep its response/error so an
  // identical fallback URL is never requested a second time.
  let primaryResponse: Response | undefined;
  let primaryNetworkError: unknown;

  try {
    const response = await fetchWithTimeout(primaryUrl, options, 3000);
    primaryResponse = response;
    if (response.ok) {
      return { response, backend: 'primary' };
    }
    if (primaryUrl.includes('/api/v1/')) {
      try {
        const nonV1Res = await fetchWithTimeout(primaryUrl.replace('/api/v1/', '/api/'), options, 3000);
        if (nonV1Res.ok) return { response: nonV1Res, backend: 'primary' };
      } catch {}
    }
    console.warn(`[API] Primary backend failed (${response.status}), trying fallback...`);
  } catch (error: any) {
    primaryNetworkError = error;
    if (primaryUrl.includes('/api/v1/')) {
      try {
        const nonV1Res = await fetchWithTimeout(primaryUrl.replace('/api/v1/', '/api/'), options, 3000);
        if (nonV1Res.ok) return { response: nonV1Res, backend: 'primary' };
      } catch {}
    }
    console.warn(`[API] Primary backend unreachable, trying fallback:`, error.message);
  }

  // In the common single-backend setup BACKEND_FALLBACK_URL is unset,
  // making fallbackUrl identical to primaryUrl. Repeating the same failed
  // request adds another 5 seconds without providing redundancy.
  if (fallbackUrl === primaryUrl) {
    if (primaryResponse) return { response: primaryResponse, backend: 'primary' };
    throw primaryNetworkError instanceof Error
      ? primaryNetworkError
      : new Error(`Primary backend request failed for ${endpoint}`);
  }

  // Try a genuinely different fallback backend
  try {
    const response = await fetchWithTimeout(fallbackUrl, options, 5000);
    if (response.ok) {
      return { response, backend: 'fallback' };
    }
    if (fallbackUrl.includes('/api/v1/')) {
      try {
        const nonV1Res = await fetchWithTimeout(fallbackUrl.replace('/api/v1/', '/api/'), options, 5000);
        if (nonV1Res.ok) return { response: nonV1Res, backend: 'fallback' };
      } catch {}
    }
    throw new Error(`Fallback backend returned ${response.status}`);
  } catch (error: any) {
    if (fallbackUrl.includes('/api/v1/')) {
      try {
        const nonV1Res = await fetchWithTimeout(fallbackUrl.replace('/api/v1/', '/api/'), options, 5000);
        if (nonV1Res.ok) return { response: nonV1Res, backend: 'fallback' };
      } catch {}
    }
    console.error(`[API] Both backends failed for ${endpoint}:`, error);
    throw new Error(`Both primary and fallback backends failed: ${error.message}`);
  }
}

// Maximum retry attempts for failed requests
const MAX_RETRIES = 2;
const RETRY_DELAY = 1000; // ms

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
 * Handle 401 responses — only dispatches auth:token-expired for
 * CRITICAL endpoints (/user, /login, /logout) and IDENTITY endpoints
 * (/auth/me, /auth/check, /me, /profile) — both mean the token itself is
 * suspect. Non-critical DATA endpoints (dashboard stats, BI data, etc.)
 * NEVER trigger session termination because they may 401 when the backend
 * route doesn't exist or requires a different auth scope — not because the
 * token is actually invalid.
 *
 * Session-level endpoints first try a SILENT TOKEN REFRESH (auth-expiry):
 * the session is only wiped (debounced 2s) if no refresh token is stored or
 * the refresh fails.
 */
const isCriticalEndpoint = (endpoint?: string): boolean => {
  if (!endpoint) return false;
  // Match /login or /logout anywhere in the path
  if (endpoint.includes('/login') || endpoint.includes('/logout')) return true;
  // Match /user ONLY as a complete path segment — NOT /users or /users/*
  // This regex matches `/user`, `/user/…`, `…/user`, `…/user/…`
  // but rejects `…/users…` (plural), `…/userS…` (any casing that adds chars).
  return /(^|\/)user(\/|$)/i.test(endpoint);
};

const handleAuthError = (endpoint?: string) => {
  if (typeof window === "undefined") return;
  // Session-level 401s are CRITICAL (/user, /login, /logout) or IDENTITY
  // (/auth/me, /auth/check, /me, /profile) — both signal the token itself is
  // suspect. Everything else is a DATA endpoint and never touches the session.
  if (!isCriticalEndpoint(endpoint) && !isIdentityEndpoint(endpoint)) return;

  // Try silent refresh once (handleIdentity401); only wipe (debounced) if the
  // refresh fails.
  handleIdentity401();
};

// Exported for testing — allows tests to verify endpoint classification and
// debounce logic directly without making real HTTP requests.
export { isCriticalEndpoint, handleAuthError };

/** Reset the internal debounce timer so the next dispatch fires immediately. */
export const resetAuthErrorDispatch = () => { resetAuthErrorState(); };

/**
 * Delay function for retries
 */
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Error carrying structured backend validation data so UIs can render
 * field-level messages instead of a flat toast string. Message text is
 * identical to the previous plain-Error throws (non-breaking).
 */
export class ApiError extends Error {
  status: number;
  errorCode?: string;
  errors?: Record<string, string[]>;
  backendError?: boolean;
  /** Full error body returned by the server, so UIs can show the real cause. */
  details?: any;

  constructor(
    message: string,
    opts: { status: number; errorCode?: string; errors?: Record<string, string[]>; backendError?: boolean; details?: any } = { status: 0 }
  ) {
    super(message);
    this.name = "ApiError";
    this.status = opts.status;
    this.errorCode = opts.errorCode;
    this.errors = opts.errors;
    this.backendError = opts.backendError;
    this.details = opts.details;
  }
}

export async function fetchApiV0<T>(
  endpoint: string,
  options: RequestInit = {},
  cacheMode?: keyof typeof CACHE_PRESETS,
  retryCount: number = 0
): Promise<T> {
  return fetchApi<T>(endpoint, options, cacheMode, retryCount, false);
}

export async function fetchApi<T>(
  endpoint: string,
  options: RequestInit = {},
  cacheMode?: keyof typeof CACHE_PRESETS,
  retryCount: number = 0,
  useV1: boolean = true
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

  try {
    if (isClient) {
      // Client-side: use proxy with adaptive timeout
      const timeout = (options as any)?.timeout || (
        endpoint.includes('/import') ||
        endpoint.includes('create-new') ||
        endpoint.includes('apply-update') ||
        endpoint.includes('create-json') ||
        endpoint.includes('/batch') ||
        endpoint.includes('/ai') ||
        endpoint.includes('/admin/users') ||
        endpoint.includes('/admin/past-papers') 
          ? 300000 // Increased to 5 minutes to accommodate larger imports
          : 60000 
      );
      console.log(`[API] Fetching ${endpoint} with timeout ${timeout}ms`);
      response = await fetchWithTimeout(`${getBaseUrl(useV1)}${endpoint}`, { ...options, headers, ...cacheOptions }, timeout);
      backendUsed = 'proxy';
    } else {
      // Server-side: use direct URL with fallback logic
      const baseUrl = getBaseUrl(useV1);
      const fallbackBase = (process.env.BACKEND_FALLBACK_URL || LARAVEL_API_URL) + (useV1 ? '/api/v1' : '/api');
      const result = await fetchWithFallback(
        `${baseUrl}${endpoint}`,
        `${fallbackBase}${endpoint}`,
        { ...options, headers, ...cacheOptions },
        endpoint
      );
      response = result.response;
      backendUsed = result.backend;
    }
  } catch (networkError: any) {
    console.error(`[API] Network error for ${endpoint}:`, networkError);

    // Only retry idempotent requests (GET/HEAD). Do not auto-retry mutations (POST/PUT/DELETE) on timeout
    const isIdempotent = !options.method || options.method.toUpperCase() === 'GET' || options.method.toUpperCase() === 'HEAD';
    if (isIdempotent && retryCount < MAX_RETRIES && typeof navigator !== 'undefined' && navigator.onLine) {
      await delay(RETRY_DELAY * (retryCount + 1));
      return fetchApi<T>(endpoint, options, cacheMode, retryCount + 1);
    }

    throw new Error(
      `Network error: Unable to connect to API server. ` +
      `Please check your internet connection and verify the server is accessible.`
    );
  }

    // Handle HTTP errors
    if (!response.ok) {
      // For proxy responses, the error body may contain the original backend error
      if (isClient && (response.status === 502 || response.status === 404)) {
        try {
          const errorBody = await response.json();
          // If it's a 404, we don't necessarily want to treat it as a critical "not reachable" error
          // unless the backend didn't provide a helpful error message.
          if (response.status === 404) {
             throw new ApiError(errorBody.message || errorBody.error || `Resource not found: ${endpoint}`, { status: 404 });
          }
          throw new Error(errorBody.message || errorBody.error || "Backend server is not reachable");
        } catch (err: any) {
          if (err instanceof ApiError) throw err;
          if (err instanceof SyntaxError) {
            // Not JSON; fall through to default handling
          } else {
            throw err;
          }
        }
      }

    // Parse error response. Keep the raw text too, so a non-JSON error page
    // is shown to the user instead of only the generic status text.
    let errorData: any = {};
    let rawErrorText = "";
    try {
      if (typeof (response as any).text === "function") {
        rawErrorText = await response.text();
        try {
          errorData = rawErrorText ? JSON.parse(rawErrorText) : {};
        } catch {
          errorData = { message: response.statusText || `Request failed (${response.status})`, raw: rawErrorText };
        }
      } else {
        errorData = await response.json();
        rawErrorText = JSON.stringify(errorData);
      }
    } catch (e) {
      errorData = { message: response.statusText, raw: rawErrorText || undefined };
    }

    // Handle specific status codes
    switch (response.status) {

      case 401:
        // Identity endpoint 401: try silent refresh once and retry the request
        // with the new token before giving up (avoids dropping the user on a
        // single expired-token race). retryCount < 1 guarantees a single retry:
        // a second 401 skips refresh and falls through to handleAuthError.
        if (isIdentityEndpoint(endpoint) && retryCount < 1) {
          const refreshed = await trySilentRefresh();
          if (refreshed) {
            return fetchApi<T>(endpoint, options, cacheMode, retryCount + 1);
          }
        }
        // NOTE: when the refresh above failed, handleAuthError -> handleIdentity401
        // calls trySilentRefresh again — harmless because the failure cooldown in
        // auth-expiry blocks a second network call.
        handleAuthError(endpoint);
        throw new Error(errorData.message || "Authentication required. Please log in again.");

      // 403/404/405 are thrown as ApiError (not plain Error) so the `status`
      // survives to the caller — admin pages branch on it to show a specific
      // message ("endpoint not found", "no permission", "POST not supported")
      // instead of a generic failure toast.
      case 403:
        throw new ApiError(
          errorData.message || errorData.error || "You don't have permission to access this resource.",
          { status: 403 }
        );

      case 404:
        throw new ApiError(
          errorData.message || errorData.error || `Resource not found: ${endpoint}`,
          { status: 404 }
        );

      case 405:
        // Method Not Allowed - backend doesn't support this HTTP method
        throw new ApiError(
          errorData.message || errorData.error ||
          `Method not allowed: The API endpoint doesn't support this operation. Please check backend configuration.`,
          { status: 405 }
        );

      case 422:
        // Validation errors - check both new and old formats
        if (errorData.errors || errorData.error || errorData.message) {
          let validationMessages = "";
          if (Array.isArray(errorData.errors)) {
            validationMessages = errorData.errors.join(' | ');
          } else if (errorData.errors && typeof errorData.errors === 'object') {
            validationMessages = Object.entries(errorData.errors)
              .map(([field, messages]: [string, any]) => 
                `${field}: ${Array.isArray(messages) ? messages.join(', ') : messages}`
              )
              .join(' | ');
          }
          const message = errorData.error || errorData.message || (validationMessages ? `Validation failed: ${validationMessages}` : "Validation failed");
          const errorObj = Array.isArray(errorData.errors) ? { _general: errorData.errors } : errorData.errors;
          throw new ApiError(message, {
            status: 422,
            errorCode: errorData.error_code,
            errors: errorObj,
            backendError: Boolean(errorData.backend_error),
            details: errorData,
          });
        }
        throw new ApiError(errorData.message || errorData.error || "Validation failed", {
          status: 422,
          errorCode: errorData.error_code,
          backendError: Boolean(errorData.backend_error),
          details: errorData,
        });

      case 429:
        // Rate limited — retry with exponential backoff + jitter
        if (retryCount < MAX_RETRIES) {
          const baseDelay = RETRY_DELAY * Math.pow(2, retryCount); // 1s, 2s
          const jitter = Math.random() * 1000; // up to 1s jitter
          const waitMs = baseDelay + jitter;
          await delay(waitMs);
          return fetchApi<T>(endpoint, options, cacheMode, retryCount + 1);
        }
        throw new Error(
          `Rate limited: Too many requests. The server is overloaded or the request rate exceeds the allowed limit.`
        );

      case 502:
      case 503:
      case 504:
      case 522:
      case 524:
        // Gateway/timeout errors - retry
        if (retryCount < MAX_RETRIES) {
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
          // Prefer `message` over `error`: the proxy always puts the REAL
          // backend error in `message` while `error` is a generic label
          // ("Backend server error"). This surfaces e.g. a Laravel exception
          // message instead of hiding it behind the generic text.
          const detail = sanitizeErrorMessage(errorData.message || errorData.error);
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

  // No Content (204/205): the request SUCCEEDED but there is no body to parse
  // — department creation answers this way. Return early so response.json()
  // doesn't throw and log a misleading "Non-JSON response" warning.
  if (response.status === 204 || response.status === 205) {
    return {} as T;
  }

  // Parse successful response
  let data: any;
  try {
    data = await response.json();
    // Check for explicit API failure in success: false response
    if (data && data.success === false) {
        throw new Error(data.message || data.error || "Operation failed");
    }
  } catch (e) {
    // If JSON parsing fails, return empty object
    console.warn(`[API] Non-JSON response from ${endpoint}`);
    return {} as T;
  }

  // Exam export deliberately returns both a top-level metadata envelope and a
  // legacy "data" alias. Do not unwrap it: callers need total_exams,
  // total_questions, schema_version, and the complete exams array.
  if (endpoint.split("?")[0] === "/admin/exams/export") {
    return data as T;
  }

  // The question quality list paginates in meta.total without meta.last_page, so
  // the generic Laravel unwrapping below would drop its pagination envelope.
  // Keep the wrapper (callers still accept either shape) so pages can page.
  if (endpoint.split("?")[0] === "/questions/quality") {
    return data as T;
  }

  // Handle Laravel API response format
  // Laravel typically wraps responses in { success: true, data: [...] } or { data: [...] }
  if (data && data.data != null) {
    // Paginated responses have either:
    //   - Legacy: { success, data, current_page, last_page, total }  (flat)
    //   - V1:     { success, data, meta: { pagination: { current_page, total_pages, total } } }  (nested)
    // In both cases we must preserve the wrapper so the caller gets pagination meta.
    const hasFlatPagination = typeof data.current_page !== 'undefined';
    const hasNestedPagination = !!(data.meta?.pagination?.current_page);
    // Laravel ResourceCollection pagination uses meta.current_page / meta.last_page.
    const hasResourcePagination = typeof data.meta?.current_page !== 'undefined'
      && typeof data.meta?.last_page !== 'undefined';
    if (Array.isArray(data.data) && (hasFlatPagination || hasNestedPagination || hasResourcePagination)) {
      return data as T;
    }
    // Otherwise return just the data property
    return data.data as T;
  }

  return data as T;
}

/**
 * Simple in-memory cache for fetchAllPages results.
 * Keyed by endpoint string, entries expire after TTL milliseconds.
 */
const _fetchAllPagesCache = new Map<string, { data: any; expiresAt: number }>();
const _fetchAllPagesInflight = new Map<string, Promise<any>>();
const DEFAULT_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

/**
 * Fetch all pages of a paginated endpoint with retry logic.
 * Pages are requested with per_page=100 (the backend cap) to cut the number of
 * round-trips; endpoints that ignore per_page simply return their default page.
 * Returns a flat array of all items across all pages.
 * @param cacheTTL - Cache TTL in ms. Set to 0 to disable caching.
 */
export async function fetchAllPages<T>(
  endpoint: string, 
  maxPages: number = 50, 
  cacheTTL: number = DEFAULT_CACHE_TTL,
  headers?: Record<string, string>
): Promise<T[]> {
  // Return cached result if still valid
  if (cacheTTL > 0) {
    const cached = _fetchAllPagesCache.get(endpoint);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data as T[];
    }
  }

  // Deduplicate concurrent calls for the same endpoint
  const inflight = _fetchAllPagesInflight.get(endpoint);
  if (inflight) {
    return inflight as Promise<T[]>;
  }

  const token = getToken();
  const requestHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    "Accept": "application/json",
    "X-Requested-With": "XMLHttpRequest",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...headers
  };

  // Wrap entire fetch in a deduplication promise
  const fetchPromise = (async () => {
    const fetchRaw = async (pageNum: number): Promise<any> => {
      const sep = endpoint.includes('?') ? '&' : '?';
      const url = `${API_URL}${endpoint}${sep}page=${pageNum}${endpoint.includes('per_page=') ? '' : '&per_page=100'}`;
      const response = await fetch(url, { headers: requestHeaders });
      if (!response.ok) {
        // Include the backend's error message (e.g. "A database error occurred")
        // so callers can show WHY the fetch failed instead of only the status.
        let detail = `Failed to fetch ${endpoint} page ${pageNum}: ${response.status}`;
        try {
          const errBody = await response.json();
          if (errBody?.message) detail += ` — ${errBody.message}`;
        } catch {
          // non-JSON error body — keep the status-only message
        }
        throw new Error(detail);
      }
      return await response.json();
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
        const result = firstData.data && Array.isArray(firstData.data) ? firstData.data
          : Array.isArray(firstData) ? firstData
          : firstData.data || firstData;
        if (cacheTTL > 0 && Array.isArray(result)) {
          _fetchAllPagesCache.set(endpoint, { data: result, expiresAt: Date.now() + cacheTTL });
        }
        return result;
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
      
      // Fetch remaining pages sequentially with a 1000ms delay between
      // each page to avoid overwhelming the backend and hitting rate limits.
      // Laravel's default rate limiter is 60 req/min (1 req/sec). At 300ms
      // between pages (3.3 req/sec) the crawl immediately triggers 429.
      for (let page = 2; page <= lastPage; page++) {
        try {
          // Throttle — at least 1000ms between pages
          await delay(1000);

          const sep = endpoint.includes('?') ? '&' : '?';
          const url = `${API_URL}${endpoint}${sep}page=${page}${endpoint.includes('per_page=') ? '' : '&per_page=100'}`;
          const resp = await fetch(url, { headers: requestHeaders });
          if (!resp.ok) {
            // On 429, abort the page crawl entirely — the rate limit will
            // only get worse if we keep paging.
            if (resp.status === 429) {
              console.warn(`[API] Rate limited on page ${page}, stopping page crawl (got ${allItems.length} items)`);
              break;
            }
            throw new Error(`Page ${page} failed: ${resp.status}`);
          }
          const pageData = await resp.json();
          const items = pageData.data || pageData;
          if (Array.isArray(items)) {
            allItems.push(...items);
          }
        } catch (e) {
          console.warn(`[API] Failed to fetch page ${page}, continuing...`, e);
        }
      }

      if (cacheTTL > 0) {
        _fetchAllPagesCache.set(endpoint, { data: allItems, expiresAt: Date.now() + cacheTTL });
      }
      return allItems;
    } catch (error) {
      console.error(`[API] Failed to fetch all pages for ${endpoint}:`, error);
      throw error;
    }
  })();

  _fetchAllPagesInflight.set(endpoint, fetchPromise);
  // `.finally()` re-throws the original rejection into a NEW promise that
  // nobody awaits — without this catch every list-load failure also surfaces
  // as an unhandled rejection (browser console noise / test failures).
  // Callers still receive `fetchPromise` unchanged, so errors propagate as
  // before; only the bookkeeping branch swallows its own copy.
  fetchPromise
    .finally(() => _fetchAllPagesInflight.delete(endpoint))
    .catch(() => {});
  return fetchPromise;
}

/**
 * Drop cached fetchAllPages results so the next read sees a fresh list.
 * Call after a mutation: without it, a just-edited row can keep rendering
 * its pre-edit state for the whole cache TTL.
 * @param match - only clear endpoints containing this substring (e.g. "/exams");
 *                omit to clear everything.
 */
export function invalidateFetchAllPagesCache(match?: string): void {
  if (!match) {
    _fetchAllPagesCache.clear();
    return;
  }
  for (const key of Array.from(_fetchAllPagesCache.keys())) {
    if (key.includes(match)) _fetchAllPagesCache.delete(key);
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
  /** Present when the backend issues a refresh token for silent re-auth. */
  refresh_token?: string;
}

export interface ExamConfigData {
  exam_title: string;
  seo_title?: string | null;
  seo_description?: string | null;
  seo_slug?: string | null;
  description?: string;
  category_id: number;
  department_id?: number | null;
  total_time: number;
  passing_percentage?: number;
  is_active?: boolean;
  is_premium?: boolean;
  audience?: "public" | "premium" | "department";
  academic_year?: string | null;
  password?: string | null;
  instructions?: string[] | string;
  [key: string]: any;
}

export const examImportApi = {
  export: (params: { exam_ids?: number[], department_id?: number }) => {
    const query = new URLSearchParams();
    if (params.exam_ids) params.exam_ids.forEach(id => query.append('exam_ids[]', id.toString()));
    if (params.department_id) query.append('department_id', params.department_id.toString());
    return fetchApi<any>(`/admin/exams/export?${query.toString()}`, { cache: 'no-store' });
  },
  // Legacy JSON import (POST /exams/import) — still used by /admin/exams/import.
  import: (data: any) => {
    return fetchApi<any>('/exams/import', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  createNew: (file: File, config?: Partial<ExamConfigData> | Record<string, any>) => {
    const formData = new FormData();
    formData.append('json_file', file);
    if (config) {
      formData.append('config', JSON.stringify(config));
      for (const [key, value] of Object.entries(config)) {
        if (value !== undefined && value !== null) {
          formData.append(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
        }
      }
    }
    return fetchApi<any>('/admin/exams/create-new', {
      method: 'POST',
      body: formData,
    });
  },
  /**
   * Validate an exam JSON file. Pass department_id / course_id to check the
   * questions' curriculum mapping against what the admin picked in the form
   * (otherwise the file's own department/course are used).
   */
  validateNew: (file: File, context?: { department_id?: number | null; course_id?: number | null }) => {
    const formData = new FormData();
    formData.append('json_file', file);
    if (context?.department_id) formData.append('department_id', String(context.department_id));
    if (context?.course_id) formData.append('course_id', String(context.course_id));
    return fetchApi<any>('/admin/exams/validate-json', {
      method: 'POST',
      body: formData,
    });
  },
  previewUpdate: (data: any) => {
    return fetchApi<any>('/admin/exams/preview', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  applyUpdate: (file: File, examId?: number) => {
    const formData = new FormData();
    formData.append('json_file', file);
    const url = examId ? `/admin/exams/apply-update?exam_id=${examId}` : '/admin/exams/apply-update';
    return fetchApi<any>(url, {
      method: 'POST',
      body: formData,
    });
  },
  departmentPreview: (departmentId: number, file: File) => {
    const formData = new FormData();
    formData.append('json_file', file);
    formData.append('department_id', String(departmentId));
    return fetchApi<any>(`/admin/departments/${departmentId}/exams/preview-import`, {
      method: 'POST',
      body: formData,
    });
  },
  departmentApply: (departmentId: number, file: File) => {
    const formData = new FormData();
    formData.append('json_file', file);
    formData.append('department_id', String(departmentId));
    return fetchApi<any>(`/admin/departments/${departmentId}/exams/apply-import`, {
      method: 'POST',
      body: formData,
    });
  },
};

// ─── Question → curriculum mapping (backend: /api/v1/admin/question-mapping) ──
// Export a department's real curriculum + questions, check a mapped file
// (dry run), apply it (only course/chapter/topic/sub-topic IDs change), undo.
export type QuestionMappingRowStatus = 'will_update' | 'unchanged' | 'skipped' | 'error';

export interface QuestionMappingIds {
  course_id: number | null;
  chapter_id: number | null;
  topic_id: number | null;
  sub_topic_id: number | null;
}

export interface QuestionMappingRow {
  row: number;
  question_id: number | null;
  status: QuestionMappingRowStatus;
  message: string | null;
  current?: QuestionMappingIds;
  new?: QuestionMappingIds;
  confidence?: string | null;
  note?: string | null;
}

export interface QuestionMappingSummary {
  total: number;
  will_update: number;
  unchanged: number;
  skipped: number;
  errors: number;
  updated?: number;
}

export interface QuestionMappingReport {
  ok: boolean;
  message?: string | null;
  file_name?: string | null;
  file_errors: string[];
  summary: QuestionMappingSummary | null;
  rows: QuestionMappingRow[];
  rows_truncated: boolean;
  batch_id?: number | null;
}

export interface QuestionMappingBatch {
  id: number;
  department_id: number;
  source: string;
  file_name: string | null;
  status: 'applied' | 'reverted' | 'partially_reverted';
  total_rows: number;
  updated_count: number;
  unchanged_count: number;
  skipped_count: number;
  error_count: number;
  created_at: string;
  reverted_at: string | null;
}

export const questionMappingApi = {
  exportDepartment: (departmentId: number) =>
    fetchApi<any>(`/admin/question-mapping/departments/${departmentId}/export`, { timeout: 300000 } as any),

  validate: (departmentId: number, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return fetchApi<QuestionMappingReport>(`/admin/question-mapping/departments/${departmentId}/validate`, {
      method: 'POST',
      body: formData,
      timeout: 300000,
    } as any);
  },

  apply: (departmentId: number, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return fetchApi<QuestionMappingReport>(`/admin/question-mapping/departments/${departmentId}/apply`, {
      method: 'POST',
      body: formData,
      timeout: 300000,
    } as any);
  },

  // fetchApi unwraps { data: [...] }, so this resolves to the batch array.
  batches: (departmentId?: number) =>
    fetchApi<QuestionMappingBatch[]>(
      `/admin/question-mapping/batches${departmentId ? `?department_id=${departmentId}` : ''}`
    ),

  revert: (batchId: number) =>
    fetchApi<{ ok: boolean; reverted: number; conflicts: number[]; already: number }>(
      `/admin/question-mapping/batches/${batchId}/revert`,
      { method: 'POST' }
    ),
};

export const questionBankImportApi = {
  /**
   * Dry run: resolves every question against the backend curriculum and
   * reports counts, mapping coverage, duplicates and per-question errors.
   * Never writes.
   */
  validate: (payload: {
    department_id: number;
    department_name?: string;
    strategy?: string;
    document: any;
  }) =>
    fetchApi<any>('/questions/import/validate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  /** Validates again, then creates/updates questions in one backend pass. */
  import: (payload: {
    department_id: number;
    department_name?: string;
    strategy?: string;
    document: any;
  }) =>
    fetchApi<any>('/questions/import', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const authApi = {
  login: async (credentials: LoginCredentials): Promise<AuthResponse> => {
    // Uses fetchApi to go through the proxy on client side, avoiding CORS
    return fetchApi<AuthResponse>('/staff-login', {
      method: "POST",
      body: JSON.stringify(credentials),
    });
  },

  logout: async () => {
    try {
      const token = getToken();
      if (!token) {
        removeToken();
        return;
      }

      try {
        // Use fetchApi so it goes through the proxy on client side
        await fetchApi<any>('/logout', { method: "POST" });
      } catch {
        // Network error - just clean up locally
        console.warn('[Auth] Logout request failed, cleaning up locally');
      }
    } finally {
      removeToken();
    }
  },

  getCurrentUser: async (): Promise<AuthUser> => {
    return fetchApi<AuthUser>("/user");
  },

  register: async (data: { name: string; email: string; password: string; role?: string }) => {
    // Uses fetchApi to go through the proxy on client side, avoiding CORS
    return fetchApi<AuthResponse>('/register', {
      method: "POST",
      body: JSON.stringify(data),
    });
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
  /** Email verification + Telegram connection status (Phase C) — absent on older payloads. */
  email_verified?: boolean;
  telegram_linked?: boolean;
  telegram_username?: string | null;
}

export const userApi = {
  getAll: (params?: {
    page?: number; limit?: number; role?: string; q?: string;
    plan?: "all" | "free" | "premium" | "tutorial";
    registered_period?: string; date_from?: string; date_to?: string;
  }) => {
    const searchParams = new URLSearchParams();
    if (params?.page) searchParams.set("page", String(params.page));
    if (params?.limit) searchParams.set("per_page", String(params.limit));
    if (params?.role && params.role !== "all") searchParams.set("role", params.role);
    if (params?.plan && params.plan !== "all") searchParams.set("plan", params.plan);
    if (params?.q?.trim()) searchParams.set("search", params.q.trim());
    if (params?.registered_period) searchParams.set("registered_period", params.registered_period);
    if (params?.date_from) searchParams.set("date_from", params.date_from);
    if (params?.date_to) searchParams.set("date_to", params.date_to);
    const query = searchParams.toString();
    // The admin endpoint is the canonical paginated users API. Do not
    // silently retry the generic endpoint: it can return a different response
    // contract and mask the original admin endpoint error.
    return fetchApi<any>(`/admin/users${query ? `?${query}` : ""}`);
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
    // Priority order:
    //   1. /admin/users — the dedicated admin creation endpoint that honours the role field
    //   2. /users — generic users endpoint (may not support POST, returns 405)
    //   3. Never fall back to /register, which always creates a "student" regardless
    //      of the role sent.
    //
    // Each attempt logs the endpoint tried and the status so we can diagnose
    // silently failing backends.
    const endpoints = ["/admin/users", "/users"];
    let lastErr: any;
    for (const ep of endpoints) {
      try {
        const result = await fetchApi<User>(ep, { method: "POST", body: JSON.stringify(data) });
        return result;
      } catch (err: any) {
        console.warn(`[userApi.create] ${ep} failed:`, err.message || err);
        lastErr = err;
      }
    }
    const msg = lastErr?.message || "Unknown error";
    console.error("[userApi.create] All endpoints failed:", msg);
    throw new Error(`Failed to create user: ${msg}`);
  },
  update: (id: string, data: Partial<User>) =>
    fetchApi<User>(`/users/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: string) => fetchApi<void>(`/users/${id}`, { method: "DELETE" }),
  activate: (id: string) => fetchApi<User>(`/users/${id}/activate`, { method: "PUT" }),
  deactivate: (id: string) => fetchApi<User>(`/users/${id}/deactivate`, { method: "PUT" }),
  changePassword: async (userId: string | number, data: { current_password?: string; password: string; password_confirmation: string }) => {
    // Correct endpoint for password reset is /change-password
    // The backend expects current_password to be provided
    return await fetchApi<User>(`/change-password`, { 
      method: "POST", 
      body: JSON.stringify(data) 
    });
  },
  // Admin-only reset for another user's password; does not require their current password.
  resetUserPassword: (
    userId: string | number,
    data: { password: string; password_confirmation: string }
  ) =>
    fetchApi<{ message: string }>(`/users/${userId}/reset-password`, {
      method: "POST",
      body: JSON.stringify(data),
    }),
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
  // The backend serializes the department's exam-category link as
  // exam_category_id / exam_category (NOT category_id / category). Sending
  // category_id is silently ignored by the API, so these must match.
  exam_category_id?: number | null;
  exam_category?: ExamCategory | null;
  // Deprecated aliases — some legacy consumers still read these, but the
  // backend never returns them.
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
  // ── University Profile (backend source of truth) ──
  slug?: string;
  short_name?: string;
  logo?: string | null;
  cover_image?: string | null;
  description?: string | null;
  history?: string | null;
  mission?: string | null;
  vision?: string | null;
  email?: string | null;
  phone?: string | null;
  phone_alternative?: string | null;
  address?: string | null;
  city?: string | null;
  region?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  established_year?: number | null;
  is_published?: boolean;
  student_life?: any | null;
  gallery?: any[];
}

export const universityApi = {
  // include_unpublished lets admins see drafts; the backend only honors it
  // for users with the admin role, so it's safe to always send.
  getAll: () => fetchAllPages<University>("/universities?include_unpublished=1"),
  getById: (id: number) => fetchApi<University>(`/universities/${id}`),
  create: async (data: Partial<University> & { logo_file?: File | null; cover_image_file?: File | null; gallery_files?: File[] }) => {
    const { logo_file, cover_image_file, gallery_files, ...rest } = data as any;
    const hasFiles = (logo_file instanceof File) || (cover_image_file instanceof File) || (Array.isArray(gallery_files) && gallery_files.length > 0);
    if (!hasFiles) {
      return fetchApi<University>("/universities", { method: "POST", body: JSON.stringify(rest) });
    }
    const formData = new FormData();
    Object.keys(rest).forEach((key) => {
      if (rest[key] !== undefined && rest[key] !== null) {
        formData.append(key, typeof rest[key] === "boolean" ? (rest[key] ? "1" : "0") : String(rest[key]));
      }
    });
    if (logo_file instanceof File) formData.append("logo", logo_file);
    if (cover_image_file instanceof File) formData.append("cover_image", cover_image_file);
    if (Array.isArray(gallery_files)) {
      gallery_files.forEach((f) => { if (f instanceof File) formData.append("gallery[]", f); });
    }
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    const response = await fetch(`${API_URL}/universities`, {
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
      throw new Error(error.message || "Failed to create university");
    }
    const result = await response.json();
    return result.data || result;
  },
  update: async (id: number, data: Partial<University> & { logo_file?: File | null; cover_image_file?: File | null; gallery_files?: File[] }) => {
    const { logo_file, cover_image_file, gallery_files, ...rest } = data as any;
    const hasFiles = (logo_file instanceof File) || (cover_image_file instanceof File) || (Array.isArray(gallery_files) && gallery_files.length > 0);
    if (!hasFiles) {
      return fetchApi<University>(`/universities/${id}`, { method: "PUT", body: JSON.stringify(rest) });
    }
    const formData = new FormData();
    formData.append("_method", "PUT"); // Laravel spoofing
    Object.keys(rest).forEach((key) => {
      if (rest[key] !== undefined && rest[key] !== null) {
        formData.append(key, typeof rest[key] === "boolean" ? (rest[key] ? "1" : "0") : String(rest[key]));
      }
    });
    if (logo_file instanceof File) formData.append("logo", logo_file);
    if (cover_image_file instanceof File) formData.append("cover_image", cover_image_file);
    if (Array.isArray(gallery_files)) {
      gallery_files.forEach((f) => { if (f instanceof File) formData.append("gallery[]", f); });
    }
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    const response = await fetch(`${API_URL}/universities/${id}`, {
      method: "POST", // POST with _method=PUT for FormData
      headers: {
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: formData,
      credentials: "include",
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || "Failed to update university");
    }
    const result = await response.json();
    return result.data || result;
  },
  delete: (id: number) => fetchApi<void>(`/universities/${id}`, { method: "DELETE" }),
};

// ── University JSON import / export + programs ──────────────────────
// Backend contract: ofijan-backend docs/UNIVERSITY_JSON_IMPORT.md

export const DEGREE_LEVELS = ["Certificate", "Diploma", "Bachelor", "Master", "PhD", "Specialty"] as const;
export const STUDY_MODES = ["Regular", "Extension", "Weekend", "Summer", "Distance", "Online"] as const;

export interface UniversityProgram {
  id?: number;
  name: string;
  college?: string | null;
  degree_level: string;
  study_modes?: string[];
  duration_years?: number | null;
  campus?: string | null;
  description?: string | null;
  admission_requirements?: string | null;
  is_active?: boolean;
}

export interface UniversityImportResult {
  ok: boolean;
  dry_run: boolean;
  summary: { total: number; created: number; updated: number };
  results: Array<{
    index: number;
    action: "created" | "updated";
    university: { id: number; slug: string; name: string };
    fields_updated: string[];
    sections: Record<string, Record<string, number | boolean>>;
    warnings: string[];
  }>;
  errors: Array<{ index: number | null; name?: string | null; messages: string[] }>;
}

async function rawJson(endpoint: string, init: RequestInit): Promise<{ status: number; body: any }> {
  const token = getToken();
  const response = await fetchWithTimeout(
    `${API_URL}${endpoint}`,
    {
      ...init,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-Requested-With": "XMLHttpRequest",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init.headers || {}),
      },
      credentials: "include",
    },
    300000
  );
  const body = await response.json().catch(() => ({ message: response.statusText }));
  return { status: response.status, body };
}

export const universityImportApi = {
  /**
   * Import one university object, a list, or {"universities": [...]}.
   * Never throws on validation problems — returns them in `errors`.
   */
  import: async (payload: unknown, dryRun: boolean): Promise<UniversityImportResult & { message?: string }> => {
    const { status, body } = await rawJson(`/universities/import${dryRun ? "?dry_run=1" : ""}`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    if (body?.data && typeof body.data === "object" && "ok" in body.data) {
      return { ...(body.data as UniversityImportResult), message: body.message };
    }
    const message =
      status === 401 ? "Your session has expired. Please log in again."
      : status === 403 ? "You don't have permission to import universities."
      : status === 404 ? "The backend doesn't have the import endpoint yet. Deploy the backend first."
      : body?.message || `Import failed (HTTP ${status}).`;
    return {
      ok: false, dry_run: dryRun, summary: { total: 0, created: 0, updated: 0 }, results: [],
      errors: [{ index: null, messages: [message] }],
    };
  },
  export: (idOrSlug: number | string) => fetchApi<Record<string, unknown>>(`/universities/${idOrSlug}/export`),
  getPrograms: (idOrSlug: number | string) =>
    fetchApi<UniversityProgram[]>(`/universities/${idOrSlug}/programs?include_inactive=1`),
  savePrograms: (idOrSlug: number | string, programs: UniversityProgram[]) =>
    fetchApi<{ summary: Record<string, number>; programs: UniversityProgram[] }>(`/universities/${idOrSlug}/programs`, {
      method: "PUT",
      body: JSON.stringify({ programs }),
    }),
};

export const collegeApi = {
  getAll: () => fetchAllPages<College>("/colleges"),
  // Flat list endpoint is the reliable one for dropdowns (the paginated
  // /colleges list has sometimes returned a shape fetchAllPages can't crawl).
  // Falls back to /colleges so an older backend without list-all still works.
  getAllSimple: async (): Promise<College[]> => {
    try {
      const flat = await fetchAllPages<College>("/colleges/list-all");
      if (Array.isArray(flat) && flat.length > 0) return flat;
    } catch {
      // fall through to /colleges
    }
    return fetchAllPages<College>("/colleges");
  },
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

/**
 * Error for the "try several endpoint shapes, then give up" helpers.
 *
 * Keeps the LAST attempt's message and HTTP status so callers keep their
 * specific handling (`error.status === 404|405|403` branches) and the toast
 * shows the real cause. The bare "All ... endpoints failed" made every
 * failure look the same — including a backend that answered 204/502.
 */
function endpointsFailedError(fallbackMessage: string, lastError: unknown): Error {
  const last = lastError as (Error & { status?: number }) | null;
  const message = last?.message
    ? `${fallbackMessage} — ${last.message}`
    : fallbackMessage;
  const error = new Error(message) as Error & { status?: number };
  if (typeof last?.status === "number") error.status = last.status;
  return error;
}

export const departmentApi = {
  getStatistics: () => fetchApi<any>("/admin/departments/statistics", { cache: "no-store" }),
  getAll: () => fetchAllPages<Department>("/departments"),
  getAllSimple: () => fetchAllPages<Department>("/departments"),
  getPaginated: (page: number = 1, perPage: number = 12, search?: string) =>
    fetchApi<{ data: Department[]; current_page: number; last_page: number; total: number }>(
      `/departments?page=${page}&per_page=${perPage}${search?.trim() ? `&search=${encodeURIComponent(search.trim())}` : ""}`
    ),
  getById: (id: number) => fetchApi<Department>(`/departments/${id}`),
  getByCollege: (collegeId: number) => fetchApi<Department[]>(`/colleges/${collegeId}/departments`),
  create: async (data: Partial<Department>) => {
    const endpoints = ["/departments", "/admin/departments", "/departments/create"];
    let lastError: unknown = null;
    for (const ep of endpoints) {
      try {
        return await fetchApi<Department>(ep, { method: "POST", body: JSON.stringify(data) });
      } catch (err) {
        // Keep the real cause — dropping it made every failure (404, 405, a
        // backend 204/502) look identical in the toast.
        lastError = err;
      }
    }
    throw endpointsFailedError("All department creation endpoints failed", lastError);
  },
  update: async (id: number, data: Partial<Department>) => {
    const endpoints = [`/departments/${id}`, `/admin/departments/${id}`];
    let lastError: unknown = null;
    for (const ep of endpoints) {
      try {
        return await fetchApi<Department>(ep, { method: "PUT", body: JSON.stringify(data) });
      } catch (putErr) {
        try {
          return await fetchApi<Department>(ep, { method: "PATCH", body: JSON.stringify(data) });
        } catch (patchErr) {
          lastError = patchErr ?? putErr;
        }
      }
    }
    throw endpointsFailedError("All department update endpoints failed", lastError);
  },
  delete: async (id: number) => {
    const endpoints = [`/departments/${id}`, `/admin/departments/${id}`];
    let lastError: unknown = null;
    for (const ep of endpoints) {
      try {
        return await fetchApi<void>(ep, { method: "DELETE" });
      } catch (err) {
        // Fallback: try POST with _method=DELETE if DELETE is not allowed (405)
        if ((err as any)?.status === 405) {
          try {
            return await fetchApi<void>(ep, { 
              method: "POST", 
              body: JSON.stringify({ _method: "DELETE" }) 
            });
          } catch (postErr) {
            lastError = postErr;
          }
        } else {
          lastError = err;
        }
      }
    }
    throw endpointsFailedError("All department deletion endpoints failed", lastError);
  },
  export: (id: number) => fetchApi<any>(`/departments/${id}/export`, { cache: 'no-store' }),
};

// ============ COURSES & CHAPTERS ============

export interface Course {
  id: number;
  code?: string;
  name: string;
  description?: string;
  credit_hours?: number;
  year_level?: number;
  semester?: string;
  learning_objectives?: string[];
  chapters_count?: number;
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
  getAll: async (params?: { department_id?: number; search?: string; per_page?: number; page?: number; region?: string }) => {
    const query = new URLSearchParams();
    if (params?.region) query.append('region', params.region);
    if (params?.search) query.append('search', params.search);
    if (params?.per_page) query.append('per_page', String(params.per_page));
    if (params?.page) query.append('page', String(params.page));
    const qs = query.toString();

    if (params?.department_id) {
      const deptId = params.department_id;
      const endpoints = [
        `/curriculum/department/${deptId}/courses${qs ? `?${qs}` : ''}`,
        `/courses?department_id=${deptId}${qs ? `&${qs}` : ''}`,
        `/courses/department/${deptId}${qs ? `?${qs}` : ''}`,
        `/departments/${deptId}/courses${qs ? `?${qs}` : ''}`,
        `/curriculum/courses?department_id=${deptId}${qs ? `&${qs}` : ''}`,
      ];
      let lastError: unknown = null;
      for (const ep of endpoints) {
        try {
          return await fetchApi<any>(ep);
        } catch (err) {
          lastError = err;
        }
      }
      throw endpointsFailedError(`All course endpoints for department ${deptId} failed`, lastError);
    }
    const endpoints = [
      `/curriculum/courses${qs ? `?${qs}` : '?per_page=100'}`,
      `/courses${qs ? `?${qs}` : '?per_page=100'}`,
    ];
    let lastError: unknown = null;
    for (const ep of endpoints) {
      try {
        return await fetchApi<any>(ep);
      } catch (err) {
        lastError = err;
      }
    }
    throw endpointsFailedError(`All course list endpoints failed`, lastError);
  },
  getByDepartment: async (departmentId: number) => {
    const endpoints = [
      `/curriculum/department/${departmentId}/courses`,
      `/courses?department_id=${departmentId}&per_page=100`,
      `/courses/department/${departmentId}`,
      `/departments/${departmentId}/courses`,
      `/curriculum/courses?department_id=${departmentId}&per_page=100`,
    ];
    let lastError: unknown = null;
    for (const ep of endpoints) {
      try {
        return await fetchApi<Course[]>(ep);
      } catch (err) {
        lastError = err;
      }
    }
    throw endpointsFailedError(`All course endpoints for department ${departmentId} failed`, lastError);
  },
  getById: async (id: number) => {
    const endpoints = [`/curriculum/courses/${id}`, `/courses/${id}`];
    let lastError: unknown = null;
    for (const ep of endpoints) {
      try {
        return await fetchApi<Course>(ep);
      } catch (err) {
        lastError = err;
      }
    }
    throw endpointsFailedError(`All course endpoints for course ${id} failed`, lastError);
  },
  create: (data: Partial<Course> & { department_ids?: number[]; department_id?: number }) =>
    fetchApi<Course>("/curriculum/courses", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<Course> & { department_ids?: number[]; department_id?: number }) =>
    fetchApi<Course>(`/curriculum/courses/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/curriculum/courses/${id}`, { method: "DELETE" }),
};

export const chapterApi = {
  getAll: async (params?: { course_id?: number; search?: string; per_page?: number }) => {
    const query = new URLSearchParams();
    if (params?.search) query.append('search', params.search);
    if (params?.per_page) query.append('per_page', String(params.per_page));
    const qs = query.toString();

    if (params?.course_id) {
      const courseId = params.course_id;
      const endpoints = [
        `/curriculum/chapters/course/${courseId}${qs ? `?${qs}` : ''}`,
        `/chapters?course_id=${courseId}${qs ? `&${qs}` : ''}`,
        `/chapters/course/${courseId}${qs ? `?${qs}` : ''}`,
        `/courses/${courseId}/chapters${qs ? `?${qs}` : ''}`,
      ];
      let lastError: unknown = null;
      for (const ep of endpoints) {
        try {
          return await fetchApi<any>(ep);
        } catch (err) {
          lastError = err;
        }
      }
      throw endpointsFailedError(`All chapter endpoints for course ${courseId} failed`, lastError);
    }
    const endpoints = [
      `/curriculum/chapters${qs ? `?${qs}` : ''}`,
      `/chapters${qs ? `?${qs}` : ''}`,
    ];
    let lastError: unknown = null;
    for (const ep of endpoints) {
      try {
        return await fetchApi<any>(ep);
      } catch (err) {
        lastError = err;
      }
    }
    throw endpointsFailedError(`All chapter list endpoints failed`, lastError);
  },
  getByCourse: async (courseId: number) => {
    const endpoints = [
      `/curriculum/chapters/course/${courseId}`,
      `/chapters?course_id=${courseId}`,
      `/chapters/course/${courseId}`,
      `/courses/${courseId}/chapters`,
    ];
    let lastError: unknown = null;
    for (const ep of endpoints) {
      try {
        return await fetchApi<Chapter[]>(ep);
      } catch (err) {
        lastError = err;
      }
    }
    throw endpointsFailedError(`All chapter endpoints for course ${courseId} failed`, lastError);
  },
  getById: async (id: number) => {
    const endpoints = [`/curriculum/chapters/${id}`, `/chapters/${id}`];
    let lastError: unknown = null;
    for (const ep of endpoints) {
      try {
        return await fetchApi<Chapter>(ep);
      } catch (err) {
        lastError = err;
      }
    }
    throw endpointsFailedError(`All chapter endpoints for chapter ${id} failed`, lastError);
  },
  create: (data: Partial<Chapter>) =>
    fetchApi<Chapter>("/curriculum/chapters", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<Chapter>) =>
    fetchApi<Chapter>(`/curriculum/chapters/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/curriculum/chapters/${id}`, { method: "DELETE" }),
};

export const subtopicApi = {
  getAll: async (params?: { topic_id?: number; per_page?: number }) => {
    const query = new URLSearchParams();
    if (params?.per_page) query.append('per_page', String(params.per_page));
    const qs = query.toString();

    if (params?.topic_id) {
      const topicId = params.topic_id;
      const endpoints = [
        `/curriculum/subtopics/topic/${topicId}${qs ? `?${qs}` : ''}`,
        `/subtopics?topic_id=${topicId}${qs ? `&${qs}` : ''}`,
        `/subtopics/topic/${topicId}${qs ? `?${qs}` : ''}`,
        `/topics/${topicId}/subtopics${qs ? `?${qs}` : ''}`,
      ];
      let lastError: unknown = null;
      for (const ep of endpoints) {
        try {
          return await fetchApi<any>(ep);
        } catch (err) {
          lastError = err;
        }
      }
      throw endpointsFailedError(`All subtopic endpoints for topic ${topicId} failed`, lastError);
    }
    const endpoints = [
      `/curriculum/subtopics${qs ? `?${qs}` : ''}`,
      `/subtopics${qs ? `?${qs}` : ''}`,
    ];
    let lastError: unknown = null;
    for (const ep of endpoints) {
      try {
        return await fetchApi<any>(ep);
      } catch (err) {
        lastError = err;
      }
    }
    throw endpointsFailedError(`All subtopic list endpoints failed`, lastError);
  },
  getByTopic: async (topicId: number) => {
    const endpoints = [
      `/subtopics/topic/${topicId}`,
      `/subtopics?topic_id=${topicId}`,
      `/curriculum/subtopics/topic/${topicId}`,
      `/topics/${topicId}/subtopics`,
    ];
    let lastError: unknown = null;
    for (const ep of endpoints) {
      try {
        return await fetchApi<any[]>(ep);
      } catch (err) {
        lastError = err;
      }
    }
    throw endpointsFailedError(`All subtopic endpoints for topic ${topicId} failed`, lastError);
  },
  getById: async (id: number) => {
    const endpoints = [`/curriculum/subtopics/${id}`, `/subtopics/${id}`];
    let lastError: unknown = null;
    for (const ep of endpoints) {
      try {
        return await fetchApi<any>(ep);
      } catch (err) {
        lastError = err;
      }
    }
    throw endpointsFailedError(`All subtopic endpoints for subtopic ${id} failed`, lastError);
  },
  create: (data: any) =>
    fetchApi<any>("/curriculum/subtopics", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<any>) =>
    fetchApi<any>(`/curriculum/subtopics/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/curriculum/subtopics/${id}`, { method: "DELETE" }),
};

// ============ CURRICULUM VERSIONS (admin) ============
// Saved copies of a department's curriculum. Backend: /api/curriculum/versions.

export interface CurriculumVersionSummary {
  id: number;
  department_id: number;
  version_number: number;
  label: string | null;
  source: "manual" | "before_import" | "import" | string;
  schema_version: string;
  checksum: string;
  counts: Partial<Record<"courses" | "chapters" | "topics" | "subtopics", number>> | null;
  note: string | null;
  created_by: number | null;
  created_at: string | null;
}

export type CurriculumDiffLevel = "course" | "chapter" | "topic" | "subtopic";

export interface CurriculumDiffRecord {
  level: CurriculumDiffLevel;
  id: number;
  parent_id: number | null;
  name: string | null;
  fields?: Record<string, { from: unknown; to: unknown }>;
}

export interface CurriculumVersionComparison {
  department_id: number;
  from: { id: number | null; version_number: number | null; label: string | null };
  to: { id: number | null; version_number: number | null; label: string | null };
  diff: {
    summary: Record<CurriculumDiffLevel, { added: number; removed: number; changed: number }>;
    added: CurriculumDiffRecord[];
    removed: CurriculumDiffRecord[];
    changed: CurriculumDiffRecord[];
  };
}

// ── Question curriculum places and revision history (staff only) ──────────
export type QuestionMappingRole = "primary" | "secondary";
export type QuestionMappingStatus = "suggested" | "approved" | "rejected" | "removed";

export interface QuestionCurriculumMapping {
  id: number;
  question_id: number;
  department_id: number | null;
  course_id: number | null;
  chapter_id: number | null;
  topic_id: number | null;
  sub_topic_id: number | null;
  role: QuestionMappingRole;
  status: QuestionMappingStatus;
  source: string;
  confidence: number | string | null;
  note: string | null;
  course_name: string | null;
  chapter_name: string | null;
  topic_name: string | null;
  sub_topic_name: string | null;
  created_at?: string;
}

export interface QuestionRevisionSummary {
  id: number;
  question_id: number;
  revision_number: number;
  status: string;
  source: string;
  reason: string | null;
  changed_fields: string[] | null;
  batch_id: number | null;
  submitted_by: number | null;
  reviewed_by: number | null;
  reviewed_at: string | null;
  created_at: string;
  is_current: boolean;
}

export interface QuestionRevisionSnapshot {
  question_text?: string | null;
  question_type?: string | null;
  explanation?: string | null;
  answer?: string | null;
  options?: { id: number; label: string | null; text: string | null; is_correct: boolean }[];
  matching_pairs?: { left: string | null; right: string | null }[];
  blank_answer?: string | null;
  essay_reference?: string | null;
  difficulty?: string | null;
  domain?: string | null;
  bloom_level?: string | null;
  [key: string]: unknown;
}

export interface QuestionRevisionComparison {
  from: { id: number; revision_number: number; snapshot: QuestionRevisionSnapshot };
  to: { id: number | null; revision_number: number | null; label: string | null; snapshot: QuestionRevisionSnapshot };
  changed_fields: string[];
}

export const questionCurriculumApi = {
  list: (questionId: number, includeRemoved = false) =>
    fetchApi<QuestionCurriculumMapping[]>(
      `/questions/${questionId}/curriculum-mappings${includeRemoved ? "?include_removed=1" : ""}`,
      { cache: "no-store" }
    ),
  add: (
    questionId: number,
    data: { department_id?: number; course_id?: number; chapter_id?: number; topic_id: number; sub_topic_id?: number; note?: string }
  ) =>
    fetchApi<QuestionCurriculumMapping>(`/questions/${questionId}/curriculum-mappings`, {
      method: "POST",
      body: JSON.stringify(data),
    }),
  update: (
    questionId: number,
    mappingId: number,
    data: { role?: "primary"; status?: QuestionMappingStatus; note?: string | null }
  ) =>
    fetchApi<QuestionCurriculumMapping>(`/questions/${questionId}/curriculum-mappings/${mappingId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  revisions: (questionId: number) =>
    fetchApi<QuestionRevisionSummary[]>(`/questions/${questionId}/revisions`, { cache: "no-store" }),
  revision: (questionId: number, revisionId: number) =>
    fetchApi<QuestionRevisionSummary & { snapshot: QuestionRevisionSnapshot }>(
      `/questions/${questionId}/revisions/${revisionId}`,
      { cache: "no-store" }
    ),
  /** `to` is another revision id, or "current" for the question as it is now. */
  compare: (questionId: number, fromId: number, to: number | "current" = "current") =>
    fetchApi<QuestionRevisionComparison>(
      `/questions/${questionId}/revisions/compare?from=${fromId}&to=${encodeURIComponent(String(to))}`,
      { cache: "no-store" }
    ),
};

// ── Department question review: AI processing batches (admin only) ───────
export interface QuestionReviewExportSummary {
  department: { id: number; name: string };
  questions: number;
  protected_questions_left_out: number;
  per_page: number;
  pages: number;
}

export interface QuestionReviewPackageDocument {
  manifest: Record<string, any> & { batch_code: string; page: { number: number; of: number } };
  curriculum: Record<string, any>;
  questions: any[];
  instructions: string;
}

export interface QuestionReviewPreview {
  file_errors: string[];
  file_warnings: string[];
  summary: {
    questions_in_file: number;
    unchanged: number;
    to_review: number;
    with_errors: number;
    with_warnings: number;
    stale: number;
    content_changes: number;
    place_changes: number;
    flags: number;
  } | null;
  items: Array<{
    position: number;
    question_id: number | null;
    action: string | null;
    errors: string[];
    warnings: string[];
    is_stale: boolean;
    changed_fields: string[];
    places: any[];
    quality_flags: string[];
  }>;
}

export type QuestionReviewBatchStatus = "in_review" | "completed" | "cancelled";
export type QuestionReviewItemStatus = "pending" | "approved" | "rejected" | "skipped" | "flagged" | "invalid";
export type QuestionReviewDecision = "approve" | "reject" | "skip" | "flag";

export interface QuestionReviewBatch {
  id: number;
  department_id: number;
  department?: { id: number; name: string } | null;
  batch_code: string;
  file_name: string | null;
  status: QuestionReviewBatchStatus;
  total_items: number;
  unchanged_items: number;
  error_items: number;
  warning_items: number;
  stale_items: number;
  pending_items: number;
  approved_items: number;
  rejected_items: number;
  skipped_items: number;
  flagged_items: number;
  created_at: string;
  completed_at: string | null;
  actions?: Record<string, number>;
}

export interface QuestionReviewItem {
  id: number;
  batch_id: number;
  question_id: number;
  action: "update" | "flag" | "keep";
  status: QuestionReviewItemStatus;
  revision_id: number | null;
  is_stale: boolean;
  changed_fields: string[] | null;
  places: Array<{ course_id: number; chapter_id: number; topic_id: number; sub_topic_id: number | null; role: string; confidence: number | null }> | null;
  quality_flags: string[] | null;
  confidence: number | null;
  note: string | null;
  errors: string[] | null;
  warnings: string[] | null;
  review_note: string | null;
  reviewed_at: string | null;
  question?: { preview: string; type: string } | null;
}

export interface QuestionReviewItemDetail {
  item: QuestionReviewItem;
  current: QuestionRevisionSnapshot | null;
  proposed: QuestionRevisionSnapshot | null;
  proposed_revision: { id: number; revision_number: number; status: string } | null;
  changed_fields: string[];
  changed_since_upload: boolean;
  current_places: Array<{ course_id: number | null; chapter_id: number | null; topic_id: number | null; sub_topic_id: number | null; role: string }>;
  proposed_places: QuestionReviewItem["places"];
}

interface Paginated<T> {
  data: T[];
  current_page: number;
  last_page: number;
  total: number;
  per_page: number;
}

function reviewExportQuery(filters: { scope?: "all" | "unmapped"; course_id?: number; include_protected?: boolean; page?: number; per_page?: number }) {
  const params = new URLSearchParams();
  if (filters.scope) params.set("scope", filters.scope);
  if (filters.course_id) params.set("course_id", String(filters.course_id));
  if (filters.include_protected) params.set("include_protected", "1");
  if (filters.page) params.set("page", String(filters.page));
  if (filters.per_page) params.set("per_page", String(filters.per_page));
  return params;
}

export type QuestionQualityMetric =
  | "missing_text" | "invalid_options" | "missing_answer" | "missing_explanation" | "short_explanation"
  | "fully_mapped" | "partially_mapped" | "unmapped" | "multiple_places" | "invalid_places" | "places_awaiting_review"
  | "verified_answer" | "unverified_answer" | "answer_needs_correction" | "needs_academic_review"
  | "review_pending" | "review_flagged" | "review_approved" | "review_rejected" | "review_skipped" | "review_invalid"
  | "missing_difficulty" | "missing_bloom_level" | "underfilled_subtopic";

export interface QuestionQualityFilters {
  department_id?: number;
  course_id?: number;
  chapter_id?: number;
  topic_id?: number;
  sub_topic_id?: number;
  exam_id?: number;
  batch_id?: number;
  question_type?: string;
  review_status?: QuestionReviewItemStatus;
}

export interface QuestionQualitySummary {
  filters: QuestionQualityFilters;
  generated_at: string;
  /** False when the question list has no AI review data to count. */
  review_data_available?: boolean;
  /** False when the question list has no batch/export data to count. */
  batch_data_available?: boolean;
  partial?: boolean;
  progress?: { loaded: number; total: number };
  total: number;
  underfilled_subtopics: Array<{ id: number; name: string; question_count: number }>;
  completeness: {
    with_text: number; missing_text: number; options_apply: number; with_valid_options: number; invalid_options: number;
    answer_needed: number; with_answer: number; missing_answer: number; answer_not_needed: number;
    with_explanation: number; missing_explanation: number; missing_difficulty: number; missing_bloom_level: number; underfilled_subtopic: number;
  };
  classification: {
    fully_mapped: number; partially_mapped: number; unmapped: number; multiple_places: number;
    invalid_places: number; places_awaiting_review: number;
  };
  verification: {
    verified_answer: number; unverified_answer: number; answer_needs_correction: number;
    complete_explanation: number; short_explanation: number; needs_academic_review: number;
  };
  workflow: {
    exported_packages: number; exported_questions: number; imported_questions: number; awaiting_approval: number;
    flagged: number; approved: number; rejected: number; skipped: number; failed_validation: number;
    batches: { in_review: number; completed: number; cancelled: number };
  };
  by_course: Array<{ course_id: number | null; course_name: string; total: number; missing_answer: number; missing_explanation: number; fully_mapped: number; needs_academic_review: number }>;
  by_type: Record<string, number>;
  by_difficulty: Record<string, number>;
  definitions: Record<string, string>;
}

export interface QuestionQualityRow {
  id: number;
  preview: string;
  question_type: string | null;
  course_id: number | null;
  chapter_id: number | null;
  topic_id: number | null;
  difficulty: string | null;
  bloom_level?: string | null;
  sub_topic_id?: number | null;
}

function qualityQuery(filters: QuestionQualityFilters, extra: Record<string, string | number | undefined> = {}) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...filters, ...extra })) {
    if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
  }
  return params.toString();
}

// ---------------------------------------------------------------------------
// Short Notes review workflow, curriculum places, history and JSON import.
// Staff can view, set places and send for review; only an admin publishes,
// sends back, archives, applies revisions or imports (the backend enforces it).
// ---------------------------------------------------------------------------

export type ShortNoteStatus = "draft" | "in_review" | "published" | "archived";

export interface ShortNotePlace {
  course_id: number;
  chapter_id: number | null;
  topic_id: number | null;
  sub_topic_id: number | null;
  role: "primary" | "secondary";
  label?: string;
  course_name?: string | null;
  chapter_name?: string | null;
  topic_name?: string | null;
  sub_topic_name?: string | null;
}

export interface ShortNoteRevisionSummary {
  id: number;
  revision_number: number;
  status: "applied" | "proposed" | "rejected" | "accepted";
  note_status: string | null;
  title: string | null;
  source: string;
  reason: string | null;
  created_by: number | null;
  created_by_name?: string | null;
  decided_by?: number | null;
  decided_by_name?: string | null;
  decided_at?: string | null;
  created_at: string | null;
}

export interface ShortNoteWorkflowDetail {
  note: {
    id: number;
    title: string;
    description: string | null;
    learning_objectives: string | null;
    content: string | null;
    status: ShortNoteStatus;
    is_active: boolean;
    department_id: number | null;
    revision_number: number;
    author: { id: number | null; name: string | null };
    submitted_by: { id: number | null; name: string | null };
    submitted_at: string | null;
    reviewer: { id: number | null; name: string | null };
    reviewed_at: string | null;
    review_note: string | null;
    has_file: boolean;
  };
  places: ShortNotePlace[];
  revisions: ShortNoteRevisionSummary[];
  related_question_count: number;
}

export interface ShortNoteRevisionDetail extends ShortNoteRevisionSummary {
  description: string | null;
  content: string | null;
  learning_objectives: string | null;
  places: ShortNotePlace[];
  current: { title: string; description: string | null; content: string | null; learning_objectives: string | null; places: ShortNotePlace[] };
}

export interface ShortNoteQueueRow {
  id: number;
  title: string;
  status: ShortNoteStatus | null;
  department_id: number | null;
  department?: { id: number; name: string } | null;
  course?: { id: number; name: string } | null;
  revision_number: number;
  submitted_at: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  updated_at: string;
  proposed_revisions: number;
}

export interface ShortNoteQueue {
  items: ShortNoteQueueRow[];
  total: number;
  current_page: number;
  last_page: number;
  counts: Record<string, number>;
  proposed_notes: number;
}

export interface ShortNoteImportRow {
  index: number;
  id: number | null;
  title: string | null;
  action: "create" | "update" | "propose" | "unchanged" | "error";
  errors: string[];
  warnings: string[];
  places: ShortNotePlace[];
}

export interface ShortNoteImportPreview {
  ok: boolean;
  file_errors: string[];
  summary: { total: number; create: number; update: number; propose: number; unchanged: number; error: number };
  rows: ShortNoteImportRow[];
}

export interface ShortNoteStateResult {
  id: number;
  status: ShortNoteStatus;
  revision_number: number;
  reviewed_at: string | null;
  review_note: string | null;
}

const noteActionPost = <T,>(path: string, body: Record<string, unknown> = {}) =>
  fetchApi<T>(path, { method: "POST", body: JSON.stringify(body) });

export const shortNoteWorkflowApi = {
  queue: (filters: { status?: ShortNoteStatus | "proposed"; department_id?: number; search?: string; page?: number } = {}) => {
    const params = new URLSearchParams();
    if (filters.status) params.set("status", filters.status);
    if (filters.department_id) params.set("department_id", String(filters.department_id));
    if (filters.search) params.set("search", filters.search);
    if (filters.page) params.set("page", String(filters.page));
    return fetchApi<ShortNoteQueue>(`/admin/short-notes/queue?${params}`, { cache: "no-store" });
  },
  detail: (noteId: number) => fetchApi<ShortNoteWorkflowDetail>(`/admin/short-notes/${noteId}/workflow`, { cache: "no-store" }),
  revision: (noteId: number, revisionId: number) =>
    fetchApi<ShortNoteRevisionDetail>(`/admin/short-notes/${noteId}/revisions/${revisionId}`, { cache: "no-store" }),
  setPlaces: (noteId: number, places: Array<Partial<ShortNotePlace>>) =>
    fetchApi<{ places: ShortNotePlace[] }>(`/admin/short-notes/${noteId}/places`, { method: "PUT", body: JSON.stringify({ places }) }),
  submit: (noteId: number, note?: string) => noteActionPost<ShortNoteStateResult>(`/admin/short-notes/${noteId}/submit`, note ? { note } : {}),
  publish: (noteId: number, note?: string) => noteActionPost<ShortNoteStateResult>(`/admin/short-notes/${noteId}/publish`, note ? { note } : {}),
  returnForChanges: (noteId: number, note: string) => noteActionPost<ShortNoteStateResult>(`/admin/short-notes/${noteId}/return`, { note }),
  archive: (noteId: number, note?: string) => noteActionPost<ShortNoteStateResult>(`/admin/short-notes/${noteId}/archive`, note ? { note } : {}),
  applyRevision: (noteId: number, revisionId: number) =>
    noteActionPost<ShortNoteStateResult>(`/admin/short-notes/${noteId}/revisions/${revisionId}/apply`),
  rejectRevision: (noteId: number, revisionId: number, note?: string) =>
    noteActionPost<unknown>(`/admin/short-notes/${noteId}/revisions/${revisionId}/reject`, note ? { note } : {}),
  relatedQuestions: (noteId: number, page = 1) =>
    fetchApi<{ items: Array<{ id: number; question_type: string | null; question_text: string | null }>; total: number; current_page?: number; last_page?: number }>(
      `/admin/short-notes/${noteId}/related-questions?page=${page}`,
      { cache: "no-store" }
    ),
  exportDepartment: async (departmentId: number, filters: { status?: ShortNoteStatus; course_id?: number } = {}) => {
    const params = new URLSearchParams();
    if (filters.status) params.set("status", filters.status);
    if (filters.course_id) params.set("course_id", String(filters.course_id));
    return fetchApi<any>(`/admin/short-notes/departments/${departmentId}/export?${params}`, { cache: "no-store", timeout: 300000 } as any);
  },
  /** Sent as a file so the note HTML reaches the server exactly as written. */
  previewImport: (departmentId: number, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return fetchApi<ShortNoteImportPreview>(`/admin/short-notes/departments/${departmentId}/import/preview`, {
      method: "POST",
      body: form,
      timeout: 300000,
    } as any);
  },
  importFile: (departmentId: number, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return fetchApi<{ created: number[]; updated: number[]; proposed: Array<{ note_id: number; revision_id: number }>; unchanged: number }>(
      `/admin/short-notes/departments/${departmentId}/import`,
      { method: "POST", body: form, timeout: 300000 } as any
    );
  },
};

export const questionQualityDashboardApi = {
  // Summary and lists come from a locally computed snapshot. The first call
  // builds it, which can take a few minutes for the full question bank.
  summary: (filters: QuestionQualityFilters, fresh = false) =>
    fetchApi<QuestionQualitySummary>(`/admin/question-quality/summary?${qualityQuery(filters, { fresh: fresh ? 1 : undefined })}`, { cache: "no-store", timeout: 300000 } as any),
  questions: (filters: QuestionQualityFilters, metric: QuestionQualityMetric, page = 1, perPage = 25) =>
    fetchApi<Paginated<QuestionQualityRow>>(`/admin/question-quality/questions?${qualityQuery(filters, { metric, page, per_page: perPage })}`, { cache: "no-store", timeout: 300000 } as any),
};

export const questionReviewApi = {
  exportSummary: (departmentId: number, filters: Parameters<typeof reviewExportQuery>[0] = {}) =>
    fetchApi<QuestionReviewExportSummary>(
      `/admin/question-review/departments/${departmentId}/export/summary?${reviewExportQuery(filters)}`,
      { cache: "no-store" }
    ),
  /** The package as JSON (the CMS proxy only passes JSON); the page zips it. */
  exportPackage: async (departmentId: number, filters: Parameters<typeof reviewExportQuery>[0] = {}) => {
    const params = reviewExportQuery(filters);
    params.set("format", "json");
    const raw = await fetchApi<any>(`/admin/question-review/departments/${departmentId}/export?${params}`, {
      cache: "no-store",
      timeout: 300000,
    } as any);
    return (raw?.manifest ? raw : raw?.data) as QuestionReviewPackageDocument;
  },
  /** Check a filled package (ZIP or JSON file) without saving anything. */
  preview: (departmentId: number, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return fetchApi<QuestionReviewPreview>(`/admin/question-review/departments/${departmentId}/preview`, {
      method: "POST",
      body: form,
      timeout: 300000,
    } as any);
  },
  import: (departmentId: number, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return fetchApi<{ batch: QuestionReviewBatch; created: boolean; file_warnings: string[] }>(
      `/admin/question-review/departments/${departmentId}/import`,
      { method: "POST", body: form, timeout: 300000 } as any
    );
  },
  batches: (filters: { department_id?: number; status?: QuestionReviewBatchStatus } = {}) => {
    const params = new URLSearchParams();
    if (filters.department_id) params.set("department_id", String(filters.department_id));
    if (filters.status) params.set("status", filters.status);
    return fetchApi<Paginated<QuestionReviewBatch>>(`/admin/question-review/batches?${params}`, { cache: "no-store" });
  },
  batch: (batchId: number) =>
    fetchApi<QuestionReviewBatch>(`/admin/question-review/batches/${batchId}`, { cache: "no-store" }),
  items: (
    batchId: number,
    filters: { status?: QuestionReviewItemStatus; action?: string; stale?: boolean; with_warnings?: boolean; page?: number; per_page?: number } = {}
  ) => {
    const params = new URLSearchParams();
    if (filters.status) params.set("status", filters.status);
    if (filters.action) params.set("action", filters.action);
    if (filters.stale !== undefined) params.set("stale", filters.stale ? "1" : "0");
    if (filters.with_warnings) params.set("with_warnings", "1");
    if (filters.page) params.set("page", String(filters.page));
    params.set("per_page", String(filters.per_page ?? 50));
    return fetchApi<Paginated<QuestionReviewItem>>(`/admin/question-review/batches/${batchId}/items?${params}`, { cache: "no-store" });
  },
  item: (batchId: number, itemId: number) =>
    fetchApi<QuestionReviewItemDetail>(`/admin/question-review/batches/${batchId}/items/${itemId}`, { cache: "no-store" }),
  decide: (batchId: number, data: { item_ids: number[]; decision: QuestionReviewDecision; allow_stale?: boolean; note?: string }) =>
    fetchApi<{ done: number; refused: Record<string, string>; batch: QuestionReviewBatch }>(
      `/admin/question-review/batches/${batchId}/decide`,
      { method: "POST", body: JSON.stringify(data), timeout: 300000 } as any
    ),
  approveAll: (batchId: number) =>
    fetchApi<{ approved: number; left_for_review: number; failed: Record<string, string>; batch: QuestionReviewBatch }>(
      `/admin/question-review/batches/${batchId}/approve-all`,
      { method: "POST", timeout: 300000 } as any
    ),
  cancel: (batchId: number) =>
    fetchApi<QuestionReviewBatch>(`/admin/question-review/batches/${batchId}/cancel`, { method: "POST" }),
};

export const curriculumVersionApi = {
  list: (departmentId: number) =>
    fetchApi<CurriculumVersionSummary[]>(`/curriculum/versions/department/${departmentId}`),
  save: (departmentId: number, data: { label?: string; note?: string } = {}) =>
    fetchApi<CurriculumVersionSummary>(`/curriculum/versions/department/${departmentId}`, {
      method: "POST",
      body: JSON.stringify(data),
    }),
  /** `to` is another version id, or "current" for the live curriculum. */
  compare: (fromId: number, to: number | "current" = "current") =>
    fetchApi<CurriculumVersionComparison>(
      `/curriculum/versions/compare?from=${fromId}&to=${encodeURIComponent(String(to))}`
    ),
};

// ============ CURRICULUM IMPORT / EXPORT ============

export interface CurriculumValidationMessage {
  path: string;
  message: string;
}

export type CurriculumTopic = Topic;
export type SubTopic = any;

export interface CurriculumDuplicate {
  path: string;
  level: "course" | "chapter" | "topic" | "subtopic" | string;
  name: string;
  existing_id: number;
  match: "code" | "name" | string;
}

export type CurriculumCounts = Record<"courses" | "chapters" | "topics" | "subtopics", number>;

export interface CurriculumStrategyProjection {
  created: CurriculumCounts;
  updated: CurriculumCounts;
  skipped: CurriculumCounts;
}

export interface CurriculumValidationReport {
  valid: boolean;
  schema_version: string | null;
  totals: CurriculumCounts;
  errors: CurriculumValidationMessage[];
  warnings: CurriculumValidationMessage[];
  duplicates: CurriculumDuplicate[];
  detected_department?: { id?: number; name: string; abbreviation?: string | null; is_new?: boolean } | null;
  detected_curriculum?: string | null;
  unsupported_fields?: { field: string; level: string; sample_value?: string; notes?: string }[];
  /** Per-strategy record projection returned by the backend preview. */
  strategy_preview?: Record<CurriculumImportStrategy, CurriculumStrategyProjection>;
}

export type CurriculumImportStrategy = "create" | "create_only" | "skip" | "update" | "update_existing" | "preview" | "preview_only";

export interface CurriculumImportResult {
  success: boolean;
  strategy: CurriculumImportStrategy;
  /** Present on error payloads returned instead of thrown. */
  message?: string;
  created: CurriculumCounts;
  updated: CurriculumCounts;
  skipped: CurriculumCounts;
  detected_department?: { id?: number; name: string; abbreviation?: string | null; is_new?: boolean } | null;
  detected_curriculum?: string | null;
  unsupported_fields?: { field: string; level: string; sample_value?: string; notes?: string }[];
  preview_only?: boolean;
}

/** Shape of the export documents produced by the curriculum store. */
export interface CurriculumExportTotals {
  courses: number;
  chapters: number;
  topics: number;
  subtopics: number;
}

export interface CurriculumExportDocument {
  type: string;
  schema_version: string;
  scope: "all" | "course" | "department";
  department?: { id: number; name: string } | null;
  course?: {
    id: number;
    department_id?: number;
    code?: string | null;
    name: string;
  } | null;
  totals: CurriculumExportTotals;
  curriculum: unknown[];
  /** Error payloads returned by the export route instead of a document. */
  success?: boolean;
  message?: string;
  error?: string;
}

export const curriculumApi = {
  exportAll: () => fetchApi<CurriculumExportDocument>("/curriculum/export"),
  exportCourse: (courseId: number) =>
    fetchApi<CurriculumExportDocument>(`/curriculum/export/${courseId}`),
  exportDepartment: (departmentId: number) =>
    fetchApi<CurriculumExportDocument>(`/curriculum/export/department/${departmentId}`),
  validateImport: (payload: unknown, departmentId?: number) => {
    const qs = departmentId ? `?department_id=${departmentId}` : "";
    return fetchApi<CurriculumValidationReport>(`/curriculum/import/validate${qs}`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  import: (payload: unknown, strategy: CurriculumImportStrategy = "create", departmentId?: number) => {
    const qs = new URLSearchParams({ strategy });
    if (departmentId) qs.append("department_id", String(departmentId));
    return fetchApi<CurriculumImportResult>(`/curriculum/import?${qs.toString()}`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  // The department route refuses to create a department that doesn't exist and
  // saves a curriculum version before and after the import.
  importDepartment: (departmentId: number, payload: unknown, strategy: CurriculumImportStrategy = "create") =>
    fetchApi<CurriculumImportResult>(`/curriculum/import/department/${departmentId}?strategy=${encodeURIComponent(strategy)}`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  departmentCourses: (departmentId: number) => courseApi.getByDepartment(departmentId),
  getCourses: (departmentId: number) => courseApi.getByDepartment(departmentId),
  getChapters: (courseId: number) => chapterApi.getByCourse(courseId),
  getChapterTopics: (chapterId: number) => topicApi.getByChapter(chapterId),
  getSubTopics: (topicId: number) => subtopicApi.getByTopic(topicId),
  createCurriculum: (data: any) => fetchApi<any>("/curriculum", { method: "POST", body: JSON.stringify(data) }),
  createCourse: (data: any) => courseApi.create(data),
  updateCourse: (id: number, data: any) => courseApi.update(id, data),
  deleteCourse: (id: number) => courseApi.delete(id),
  createChapter: (data: any) => chapterApi.create(data),
  updateChapter: (id: number, data: any) => chapterApi.update(id, data),
  deleteChapter: (id: number) => chapterApi.delete(id),
  createTopic: (data: any) => topicApi.create(data),
  updateTopic: (id: number, data: any) => topicApi.update(id, data),
  deleteTopic: (id: number) => topicApi.delete(id),
  createSubTopic: (data: any) => subtopicApi.create(data),
  updateSubTopic: (id: number, data: any) => subtopicApi.update(id, data),
  deleteSubTopic: (id: number) => subtopicApi.delete(id),
};


export const milestoneApi = {
  getAll: async (): Promise<Milestone[]> => {
    // No client-side fake fallback: backend failures must surface so they are
    // fixed, not masked with fabricated milestones.
    const result = await fetchApi<Milestone[]>("/milestones");
    return Array.isArray(result) ? result : (result as any)?.data || [];
  },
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
  // Only returned by newer backends (/teacher/categories); the public
  // /exam-categories catalogue omits it, so callers must fall back to slug/name.
  is_real_exam?: boolean | number;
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
  heading_style?: 'part' | 'section' | 'custom';
  numbering_style?: 'roman' | 'arabic' | 'none';
  passage_id?: number | null;
  passage?: Passage | null;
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
  /** Returned by the curriculum endpoints (store-backed) but not by /topics. */
  order_index?: number;
  description?: string;
  /** Attached client-side after /subtopics/topic/{id} is loaded for a topic. */
  sub_topics?: SubTopic[];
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
  getAll: async (params?: { chapter_id?: number; search?: string; per_page?: number }) => {
    const query = new URLSearchParams();
    if (params?.search) query.append('search', params.search);
    if (params?.per_page) query.append('per_page', String(params.per_page));
    const qs = query.toString();

    if (params?.chapter_id) {
      const chapterId = params.chapter_id;
      const endpoints = [
        `/curriculum/topics/chapter/${chapterId}${qs ? `?${qs}` : ''}`,
        `/topics?chapter_id=${chapterId}${qs ? `&${qs}` : ''}`,
        `/topics/chapter/${chapterId}${qs ? `?${qs}` : ''}`,
        `/chapters/${chapterId}/topics${qs ? `?${qs}` : ''}`,
      ];
      let lastError: unknown = null;
      for (const ep of endpoints) {
        try {
          return await fetchApi<any>(ep);
        } catch (err) {
          lastError = err;
        }
      }
      throw endpointsFailedError(`All topic endpoints for chapter ${chapterId} failed`, lastError);
    }
    const endpoints = [
      `/curriculum/topics${qs ? `?${qs}` : ''}`,
      `/topics${qs ? `?${qs}` : ''}`,
    ];
    let lastError: unknown = null;
    for (const ep of endpoints) {
      try {
        return await fetchApi<any>(ep);
      } catch (err) {
        lastError = err;
      }
    }
    throw endpointsFailedError(`All topic list endpoints failed`, lastError);
  },
  getAllNoPagination: async (): Promise<Topic[]> => {
    try {
      // Updated route to match backend
      const response = await fetchApiV0<any>("/curriculum/topics?per_page=500");
      if (!response) return [];
      if (Array.isArray(response)) return response;
      if (response.data && Array.isArray(response.data)) return response.data;
      return [];
    } catch (error) {
      console.error("[API] getAllNoPagination error:", error);
      return [];
    }
  },
  getById: async (id: number) => {
    try {
      return await fetchApi<Topic>(`/topics/${id}`);
    } catch (err) {
      try {
        return await fetchApiV0<Topic>(`/curriculum/topics/${id}`);
      } catch {
        throw endpointsFailedError(`All topic endpoints for topic ${id} failed`, err);
      }
    }
  },
  getByChapter: async (chapterId: number) => {
    const endpoints = [
      `/topics?chapter_id=${chapterId}&per_page=100`,
      `/curriculum/topics/chapter/${chapterId}`,
      `/topics/chapter/${chapterId}`,
      `/chapters/${chapterId}/topics`,
    ];
    let lastError: unknown = null;
    for (const ep of endpoints) {
      try {
        return await fetchApi<any>(ep);
      } catch (err) {
        lastError = err;
      }
    }
    throw endpointsFailedError(`All topic endpoints for chapter ${chapterId} failed`, lastError);
  },
  create: (data: Partial<Topic>) =>
    fetchApiV0<Topic>("/curriculum/topics", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<Topic>) =>
    fetchApiV0<Topic>(`/curriculum/topics/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: number) => fetchApiV0<void>(`/curriculum/topics/${id}`, { method: "DELETE" }),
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
  // Topics list. The backend has no /topics-with-count route, so use /topics
  // and normalize the paginated payload to an array.
  getWithCount: async () => {
    const res: any = await fetchApi<any>("/topics?per_page=100");
    return Array.isArray(res) ? res : (res?.data ?? []);
  },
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
  question_type: "multiple_choice" | "true_false" | "essay" | "blank" | "matching";
  exam_id: number;
  topic_id?: number;
  exam?: Exam;
  topic?: Topic;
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
  difficulty?: string;
  knowledge_domain?: string;
  bloom_level?: string;
  sub_topic_id?: number;
  sub_topic?: { id: number; name: string; topic_name?: string };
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
  getAll: async (): Promise<Question[]> => {
    try {
      const response = await fetchApi<any>("/questions");
      if (!response) return [];
      if (Array.isArray(response)) return response;
      if (response.data && Array.isArray(response.data)) return response.data;
      return [];
    } catch (error) {
      console.error("[API] questionApi.getAll error:", error);
      return [];
    }
  },
  getAllNoPagination: async (): Promise<Question[]> => {
    try {
      // maxPages must cover the whole corpus (15k+ questions ÷ per_page=100
      // ≈ 160 pages); the default of 50 silently truncated the stats the
      // departments/exams pages compute from this list.
      return await fetchAllPages<Question>("/questions", 200);
    } catch (error) {
      console.error("[API] questionApi.getAllNoPagination error:", error);
      return [];
    }
  },
  getById: (id: number) => fetchApi<Question>(`/questions/${id}`),
  create: (data: Partial<Question>) =>
    fetchApi<Question>("/questions", { method: "POST", body: JSON.stringify(data) }),
  checkDuplicates: (data: { exam_id: number; question_text: string; exclude_question_id?: number }) =>
    fetchApi<any>("/questions/duplicate-check", { method: "POST", body: JSON.stringify(data) }),
  createMultiple: (data: { questions: any[] }) =>
    fetchApi<any>("/questions/multiple", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<Question>) =>
    fetchApi<Question>(`/questions/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/questions/${id}`, { method: "DELETE" }),
  approve: (id: number) => fetchApi<Question>(`/questions/${id}/approve`, { method: "PUT" }),
  reject: (id: number) => fetchApi<Question>(`/questions/${id}/reject`, { method: "PUT" }),

  // Query endpoints
  getByTopic: (topicId: number) => fetchApi<Question[]>(`/questions/topic/${topicId}`),
  getByType: (type: string) => fetchApi<Question[]>(`/questions/type/${type}`),
  getApproved: () => fetchApi<Question[]>("/questions/approved"),
  getPending: () => fetchApi<Question[]>("/questions/pending"),
  getByCreator: (creatorId: number) => fetchApi<Question[]>(`/questions/creator/${creatorId}`),
  search: (query: string) => fetchApi<Question[]>(`/questions/search?q=${query}`),
  getWithOptions: (page?: number, perPage?: number) => {
    const params = new URLSearchParams();
    if (page) params.set("page", String(page));
    if (perPage) params.set("per_page", String(perPage));
    const qs = params.toString();
    return fetchApi<any>(`/questions/with-options${qs ? `?${qs}` : ""}`);
  },
  getWithoutOptions: () => fetchApi<Question[]>("/questions/without-options"),
  getStatistics: () => fetchApi<QuestionStats>("/questions/statistics"),
  getRandom: (limit?: number) => fetchApi<Question[]>(`/questions/random${limit ? `?limit=${limit}` : ""}`),
  getExamPrep: () => fetchApi<Question[]>("/questions/exam-prep"),
  bulkApprove: (ids: number[]) => fetchApi<any>("/questions/bulk-approve", { method: "POST", body: JSON.stringify({ ids }) }),
  bulkReject: (ids: number[]) => fetchApi<any>("/questions/bulk-reject", { method: "POST", body: JSON.stringify({ ids }) }),
  bulkUpdateMetadata: (questionIds: number[], metadata: Record<string, any>) =>
    fetchApi<any>("/questions/bulk-update-metadata", {
      method: "POST",
      body: JSON.stringify({ question_ids: questionIds, ...metadata }),
    }),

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
  partial?: boolean;
  progress?: { loaded: number; total: number };
}

/**
 * One row of GET /questions/quality (the paginated quality list). It carries the
 * question id and text plus course/chapter/topic names and quality labels; it
 * does not include question_type, exam, difficulty, status or timestamps.
 */
export interface QuestionQualityListItem {
  id: number;
  question: string | null;
  course: string | null;
  chapter: string | null;
  topic: string | null;
  labels: Array<string | QuestionQualityLabel>;
  is_complete: boolean;
}

export interface QuestionQualityListResponse {
  data: QuestionQualityListItem[];
  meta?: { current_page?: number; per_page?: number; total?: number };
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
    // Quality statistics/search may need a full question scan on the first call
    // (the route is computed locally with a cached snapshot), so allow 5 minutes.
    return fetchApi<any>(`/questions/quality${query ? `?${query}` : ""}`, { timeout: 300000 } as any);
  },
  // The backend answers complete_questions / incomplete_questions; map them to
  // the names the questions page reads (it showed "-" before).
  getStatistics: async (): Promise<QuestionQualityStatistics> => {
    const raw = await fetchApi<any>("/questions/quality/statistics", { timeout: 300000 } as any);
    return {
      complete: Number(raw?.complete ?? raw?.complete_questions ?? 0),
      incomplete: Number(raw?.incomplete ?? raw?.incomplete_questions ?? 0),
      missing_correct_answer: Number(raw?.missing_correct_answer ?? 0),
      missing_explanation: Number(raw?.missing_explanation ?? 0),
      missing_topic: Number(raw?.missing_topic ?? 0),
      partial: Boolean(raw?.partial),
      progress: raw?.progress,
    };
  },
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
  seo_title?: string | null;
  seo_description?: string | null;
  seo_slug?: string | null;
  academic_year?: string;
  description?: string;
  category_id: number;
  category?: ExamCategory;
  department_id?: number | null;
  department?: Department;
  course_id?: number | null;
  course?: any;
  exam_mode_id?: number;
  exam_mode?: ExamMode;
  question_mode?: "text" | "image"; // Question mode: text-based or image-based
  creator_id: number;
  has_password?: boolean;
  password?: string; // Only for admin/creation
  is_active: boolean;
  is_daily_quiz?: boolean;
  quiz_date?: string;
  topic_id?: number;
  total_time: number;
  is_premium?: boolean;
  audience?: 'public' | 'premium' | 'tutorial';
  /** Present on the student-facing /exams/available payload. */
  user_attempted?: boolean;
  passing_percentage?: number;
  points_per_question?: number;
  /** League attached to quiz-category exams (backend exams.league_id, nullable). */
  league_id?: number | null;
  /** Availability window start (quiz-category exams); null = always available. */
  active_from?: string | null;
  /** Availability window end (quiz-category exams); null = always available. */
  active_until?: string | null;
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
  academic_year?: string | null;
  department_id?: number | null;
  department_name?: string | null;
  department?: { id: number; name: string } | null;
  course_id?: number | null;
  course?: { id: number; name: string } | null;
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
  // Backend caps per_page at 100 (ExamController::index), so limit/per_page
  // above that are clamped rather than silently ignored.
  getAll: (params?: { page?: number; per_page?: number; limit?: number }) => {
    const perPage = params?.per_page ?? params?.limit;
    const query = new URLSearchParams();
    if (params?.page) query.set("page", String(params.page));
    if (perPage) query.set("per_page", String(Math.min(Math.max(perPage, 1), 100)));
    const qs = query.toString();
    return fetchApi<Exam[]>(`/exams${qs ? `?${qs}` : ""}`);
  },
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
  create: async (data: Partial<Exam>) => {
    const created = await fetchApi<Exam>("/exams", { method: "POST", body: JSON.stringify(data) });
    invalidateFetchAllPagesCache("/exams");
    return created;
  },
  update: async (id: number, data: Partial<Exam>) => {
    const updated = await fetchApi<Exam>(`/exams/${id}`, { method: "PUT", body: JSON.stringify(data) });
    invalidateFetchAllPagesCache("/exams");
    return updated;
  },
  delete: async (id: number) => {
    const res = await fetchApi<void>(`/exams/${id}`, { method: "DELETE" });
    invalidateFetchAllPagesCache("/exams");
    return res;
  },

  // Import/Export
  export: (params: { exam_ids?: number[], department_id?: number }) => {
    const query = new URLSearchParams();
    if (params.exam_ids) params.exam_ids.forEach(id => query.append('exam_ids[]', id.toString()));
    if (params.department_id) query.append('department_id', params.department_id.toString());
    return fetchApi<any>(`/admin/exams/export?${query.toString()}`, { cache: 'no-store' });
  },
  previewUpdate: (file: File) => {
    const formData = new FormData();
    formData.append('json_file', file);
    return fetchApi<any>('/admin/exams/preview-update', { method: 'POST', body: formData });
  },
  applyUpdate: (file: File) => {
    const formData = new FormData();
    formData.append('json_file', file);
    return fetchApi<any>('/admin/exams/apply-update', { method: 'POST', body: formData });
  },
  createNew: (file: File, config?: Partial<ExamConfigData> | Record<string, any>) => {
    const formData = new FormData();
    formData.append('json_file', file);
    if (config) {
      formData.append('config', JSON.stringify(config));
      for (const [key, value] of Object.entries(config)) {
        if (value !== undefined && value !== null) {
          formData.append(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
        }
      }
    }
    return fetchApi<any>('/admin/exams/create-new', { method: 'POST', body: formData });
  },
  validateNew: (file: File) => {
    const formData = new FormData();
    formData.append('json_file', file);
    return fetchApi<any>('/admin/exams/validate-json', { method: 'POST', body: formData });
  },

  // ============ QUERY & FILTER ============
  getStatistics: () => fetchApi<any>("/admin/dashboard"),
  search: (query: string) => fetchApi<Exam[]>(`/exams/search?q=${query}`),
  getByCategory: (categoryId: number) => fetchApi<Exam[]>(`/exams/category/${categoryId}`),
  getAvailable: async () => {
    const res: any = await fetchApi<any>("/exams/public?per_page=100");
    const list = Array.isArray(res) ? res : (res?.exams ?? res?.data ?? []);
    return list as Exam[];
  },
  getDashboard: () => fetchApi<any>("/exams/dashboard"),
  getByCreator: (userId: number) => fetchApi<Exam[]>(`/exams/creator/${userId}`),
  getResults: (examId: number) => fetchApi<any>(`/exams/${examId}/results`),

  // ============ DAILY QUIZ EXAMS ============
  getDailyQuizzes: () => fetchApi<Exam[]>("/exams/daily-quizzes"),
  sendTelegram: (id: number, userIds?: Array<string | number>) => fetchApi<any>(`/exams/${id}/send-telegram`, {
    method: "POST",
    body: JSON.stringify({ user_ids: userIds })
  }),

  // ============ EXAM QUESTIONS ============
  getQuestions: (id: number) => fetchApi<ExamWithQuestions>(`/exams/${id}/questions`),
  getByExam: (id: number) => fetchApi<Question[]>(`/exams/question/by-exam/${id}`),
  getQuestionsByTopic: (examId: number, topicId: number) =>
    fetchApi<any>(`/exams/${examId}/questions/by-topic?topic_id=${topicId}`),
  getPerformanceStats: (id: number) => fetchApi<any>(`/exams/${id}/statistics`),
  getExamStatistics: (id: number) => fetchApi<any>(`/exams/${id}/statistics`),
  getQuestionAnalytics: (id: number) => fetchApi<any>(`/exams/${id}/question-analytics`),
  inheritCurriculum: (id: number) =>
    fetchApi<any>(`/exams/${id}/inherit-curriculum`, { method: "POST" }),
  detectDuplicates: (id: number, threshold?: number) =>
    fetchApi<any>(`/exams/${id}/detect-duplicates${threshold ? `?threshold=${threshold}` : ""}`),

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
    // Real-exam protection subset (merged server-side over stored config).
    real_exam_settings?: {
      attempt_limit?: number;
      violation_threshold?: number;
      auto_submit_on_threshold?: boolean;
      randomize_questions?: boolean;
      randomize_options?: boolean;
      fullscreen_required?: boolean;
      tab_switch_detection?: boolean;
      copy_paste_detection?: boolean;
      right_click_detection?: boolean;
      multiple_tab_detection?: boolean;
      network_disconnect_policy?: string;
      result_visibility?: string;
      escalation_warn_at?: number;
      escalation_lock_at?: number;
      watermark_enabled?: boolean;
      watermark_text?: string;
      violation_weights?: Record<string, number>;
    };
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
  getEvents: (id: number) => fetchApi<{ data: any[]; meta: any }>(`/exam-attempts/${id}/events`),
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
  sendTelegram: (id: number, userIds?: Array<string | number>) => fetchApi<any>(`/daily-quizzes/${id}/send-telegram`, {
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
  campaign_type: "scholarship" | "quiz" | "exam" | "announcement";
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

export interface AdListParams {
  page?: number;
  per_page?: number;
  search?: string;
  placement?: string;
  ad_type?: string;
  status?: "active" | "inactive" | "expired" | "";
}

export interface AdListResult {
  data: Ad[];
  pagination: { current_page: number; per_page: number; total: number; total_pages: number };
}

export interface AdStatistics {
  total_ads: number;
  active_ads: number;
  expired_ads: number;
  ads_by_type?: { ad_type: string; count: number }[];
  ads_by_placement?: { placement: string; count: number }[];
}

/** Query string for GET /ads. Empty filters are left out. */
export function buildAdListQuery(params: AdListParams = {}): string {
  const q = new URLSearchParams();
  q.set("page", String(Math.max(1, Math.floor(params.page || 1))));
  q.set("per_page", String(params.per_page || 10));
  const search = (params.search || "").trim();
  if (search) q.set("search", search.slice(0, 100));
  if (params.placement) q.set("placement", params.placement);
  if (params.ad_type) q.set("ad_type", params.ad_type);
  if (params.status) q.set("status", params.status);
  return q.toString();
}

/**
 * Multipart body for a legacy ad. Booleans go as 1/0 (Laravel's boolean rule
 * rejects the strings "true"/"false"), media files as media[] and removed
 * media ids as media_to_delete[]. The backend sets created_by from the login;
 * a created_by sent by older callers is harmless.
 */
export function buildAdFormData(data: Record<string, any>, method?: "PUT"): FormData {
  const formData = new FormData();
  if (method) formData.append("_method", method);
  Object.keys(data).forEach((key) => {
    const value = data[key];
    if (key === "media") {
      if (Array.isArray(value)) value.forEach((file: File) => formData.append("media[]", file));
      return;
    }
    if (key === "media_to_delete") {
      if (Array.isArray(value)) value.forEach((id: number) => formData.append("media_to_delete[]", String(id)));
      return;
    }
    if (value === undefined || value === null) return;
    if (typeof value === "boolean") formData.append(key, value ? "1" : "0");
    else formData.append(key, String(value));
  });
  return formData;
}

function toAdListResult(raw: any, perPage: number): AdListResult {
  const list: Ad[] = Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : [];
  const p = raw?.meta?.pagination;
  if (p) {
    return {
      data: list,
      pagination: {
        current_page: Number(p.current_page) || 1,
        per_page: Number(p.per_page) || perPage,
        total: Number(p.total) || 0,
        total_pages: Math.max(1, Number(p.total_pages ?? p.last_page) || 1),
      },
    };
  }
  const flat = raw?.meta?.current_page !== undefined ? raw.meta : raw?.current_page !== undefined ? raw : null;
  if (flat) {
    return {
      data: list,
      pagination: {
        current_page: Number(flat.current_page) || 1,
        per_page: Number(flat.per_page) || perPage,
        total: Number(flat.total) || list.length,
        total_pages: Math.max(1, Number(flat.last_page ?? flat.total_pages) || 1),
      },
    };
  }
  return { data: list, pagination: { current_page: 1, per_page: list.length || perPage, total: list.length, total_pages: 1 } };
}

export const adApi = {
  /** One page of legacy ads with the backend's pagination meta. */
  list: async (params: AdListParams = {}): Promise<AdListResult> =>
    toAdListResult(await fetchApi<any>(`/ads?${buildAdListQuery(params)}`), params.per_page || 10),
  /** @deprecated use list(); kept for older callers. Returns the first page only. */
  getAll: async () => (await adApi.list({ per_page: 100 })).data,
  getById: (id: number) => fetchApi<Ad>(`/ads/${id}`),
  create: (data: Record<string, any>) =>
    fetchApi<Ad>("/ads", { method: "POST", body: buildAdFormData(data) }),
  /**
   * With new media or removed media the update goes as multipart: POST with
   * _method=PUT (PHP only parses multipart bodies on POST). Otherwise JSON PUT.
   */
  update: (id: number, data: Record<string, any>) => {
    const hasMedia = Array.isArray(data.media) && data.media.length > 0;
    const hasMediaToDelete = Array.isArray(data.media_to_delete) && data.media_to_delete.length > 0;
    if (hasMedia || hasMediaToDelete) {
      return fetchApi<Ad>(`/ads/${id}`, { method: "POST", body: buildAdFormData(data, "PUT") });
    }
    const { media: _m, media_to_delete: _d, ...json } = data;
    return fetchApi<Ad>(`/ads/${id}`, { method: "PUT", body: JSON.stringify(json) });
  },
  delete: (id: number) => fetchApi<void>(`/ads/${id}`, { method: "DELETE" }),
  toggleActive: (id: number) => fetchApi<Ad>(`/ads/${id}/toggle-active`, { method: "POST" }),
  getStatistics: () => fetchApi<AdStatistics>("/ads/statistics"),
  deleteMedia: (adId: number, mediaId: number) =>
    fetchApi<any>(`/ads/${adId}/media/${mediaId}`, { method: "DELETE" }),
  // Get ads by placement
  getByPlacement: async (placement: string) => { try { return await fetchApi<Ad[]>(`/ads/active/${placement}`); } catch { return []; } },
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

// Exam feedback (question reports) lives in src/lib/question-feedback.ts and
// student reviews in src/lib/student-testimonials.ts. The old feedbackApi
// probed five guessed endpoints with an unauthenticated fetch, which only
// produced 401s; it has been removed.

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
    fetchApi<Instruction[]>(`/instructions${contextType ? `?context_type=${encodeURIComponent(contextType)}&context_id=${contextId}` : ''}`),
  /** Instructions of one kind, such as the global ones (which have no context). */
  getByType: (type: Instruction["type"]) =>
    fetchApi<Instruction[]>(`/instructions?type=${encodeURIComponent(type)}`),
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
  requestReUpload: (id: number, data: { notes?: string }) => fetchApi<any>(`/admin/payments/${id}/re-upload-request`, { method: "POST", body: JSON.stringify(data) }),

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

  // Tutorial Package — derived from existing subscriptions/payments (no separate store)
  getTutorialStudents: (params?: {
    page?: number;
    per_page?: number;
    department_id?: number;
    search?: string;
    status?: "active" | "pending" | "expired" | "all";
  }) => {
    const sp = new URLSearchParams();
    if (params?.page) sp.append("page", String(params.page));
    if (params?.per_page) sp.append("per_page", String(params.per_page));
    if (params?.department_id) sp.append("department_id", String(params.department_id));
    if (params?.search) sp.append("search", params.search);
    if (params?.status && params.status !== "all") sp.append("status", params.status);
    const q = sp.toString();
    return fetchApi<any>(`/admin/tutorial-students${q ? `?${q}` : ""}`);
  },
  getTutorialStudentsAnalytics: () => fetchApi<any>("/admin/tutorial-students/analytics"),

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

  // Student Engagement & Activity Analytics (derived from domain records)
  getEngagementOverview: (params?: {
    period?: string;
    start_date?: string;
    end_date?: string;
    university_id?: number;
    department_id?: number;
  }) => {
    const query = new URLSearchParams();
    if (params?.period) query.append("period", params.period);
    if (params?.start_date) query.append("start_date", params.start_date);
    if (params?.end_date) query.append("end_date", params.end_date);
    if (params?.university_id) query.append("university_id", String(params.university_id));
    if (params?.department_id) query.append("department_id", String(params.department_id));
    return fetchApi<any>(`/admin/analytics/student-engagement/overview${query.toString() ? `?${query.toString()}` : ""}`);
  },
  getEngagementDepartments: (params?: {
    period?: string;
    start_date?: string;
    end_date?: string;
    university_id?: number;
    search?: string;
    sort?: string;
    direction?: "asc" | "desc";
    page?: number;
    per_page?: number;
  }) => {
    const query = new URLSearchParams();
    Object.entries(params ?? {}).forEach(([k, v]) => {
      if (v !== undefined && v !== "" && v !== null) query.append(k, String(v));
    });
    return fetchApi<any>(`/admin/analytics/student-engagement/departments${query.toString() ? `?${query.toString()}` : ""}`);
  },
  getEngagementUniversities: (params?: {
    period?: string;
    start_date?: string;
    end_date?: string;
    department_id?: number;
    search?: string;
    sort?: string;
    direction?: "asc" | "desc";
    page?: number;
    per_page?: number;
  }) => {
    const query = new URLSearchParams();
    Object.entries(params ?? {}).forEach(([k, v]) => {
      if (v !== undefined && v !== "" && v !== null) query.append(k, String(v));
    });
    return fetchApi<any>(`/admin/analytics/student-engagement/universities${query.toString() ? `?${query.toString()}` : ""}`);
  },
  getEngagementTrend: (params?: {
    period?: string;
    start_date?: string;
    end_date?: string;
    university_id?: number;
    department_id?: number;
  }) => {
    const query = new URLSearchParams();
    Object.entries(params ?? {}).forEach(([k, v]) => {
      if (v !== undefined && v !== "" && v !== null) query.append(k, String(v));
    });
    return fetchApi<any>(`/admin/analytics/student-engagement/trend${query.toString() ? `?${query.toString()}` : ""}`);
  },
  getEngagementFeatures: (params?: {
    period?: string;
    start_date?: string;
    end_date?: string;
    university_id?: number;
    department_id?: number;
  }) => {
    const query = new URLSearchParams();
    Object.entries(params ?? {}).forEach(([k, v]) => {
      if (v !== undefined && v !== "" && v !== null) query.append(k, String(v));
    });
    return fetchApi<any>(`/admin/analytics/student-engagement/features${query.toString() ? `?${query.toString()}` : ""}`);
  },
  /** Single-call dashboard payload (overview + trend + features) — keeps the page to one request per filter change. */
  getEngagementBreakdown: (params?: {
    period?: string;
    start_date?: string;
    end_date?: string;
    university_id?: number;
    department_id?: number;
  }) => {
    const query = new URLSearchParams();
    Object.entries(params ?? {}).forEach(([k, v]) => {
      if (v !== undefined && v !== "" && v !== null) query.append(k, String(v));
    });
    return fetchApi<any>(`/admin/analytics/student-engagement/breakdown${query.toString() ? `?${query.toString()}` : ""}`);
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
  updateExam: (id: number, data: any) => fetchApi<any>(`/exams/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteExam: (id: number) => fetchApi<void>(`/exams/${id}`, { method: "DELETE" }),

  createQuiz: (data: any) => fetchApi<any>("/daily-quizzes", { method: "POST", body: JSON.stringify(data) }),
  updateQuiz: (id: number, data: any) => fetchApi<any>(`/daily-quizzes/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteQuiz: (id: number) => fetchApi<void>(`/daily-quizzes/${id}`, { method: "DELETE" }),
};

// ============ TEACHER DASHBOARD ============

// Fetch helper for legacy API routes (prefixed with /api instead of /api/v1)
async function fetchLegacyApi<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: HeadersInit = {
    "Content-Type": "application/json",
    "Accept": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`/api${endpoint}`, {
    ...options,
    headers,
    credentials: "include",
  });

  if (!response.ok) {
    let errorData: any = {};
    try {
      errorData = await response.json();
    } catch {
      errorData = { message: response.statusText };
    }
    // ApiError (not plain Error) so callers can show the backend's field-level
    // validation messages — e.g. "email has already been taken" on student
    // registration instead of the generic 422 wrapper text.
    throw new ApiError(errorData.message || errorData.error || `Request failed (${response.status})`, {
      status: response.status,
      errors: errorData.errors,
    });
  }

  const data = await response.json();
  if (data && data.data !== undefined) {
    return data.data as T;
  }
  return data as T;
}

export const teacherApi = {
  // Dashboard
  getDashboard: () => fetchApi<any>("/teacher/dashboard"),

  // Exam Management
  getExams: (page = 1, perPage = 15) =>
    fetchApi<any>(`/teacher/exams?page=${page}&per_page=${perPage}`),
  getExam: (id: number) => fetchApi<any>(`/teacher/exams/${id}`),
  createExam: (data: any) => fetchApi<any>("/teacher/exams", { method: "POST", body: JSON.stringify(data) }),
  updateExam: (id: number, data: any) =>
    fetchApi<any>(`/teacher/exams/${id}`, { method: "PUT", body: JSON.stringify(data) }),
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
    fetchLegacyApi<any>(`/teacher/students?page=${page}&per_page=${perPage}`),
  registerStudent: (data: { name: string; email: string; password?: string; phone_number?: string; department_id?: number }) =>
    fetchLegacyApi<any>("/teacher/students", { method: "POST", body: JSON.stringify(data) }),
  importStudents: (data: { students: any[] }) =>
    fetchLegacyApi<any>("/teacher/students/import", { method: "POST", body: JSON.stringify(data) }),
  importStudentsCsv: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    const token = getToken();
    return fetch(`/api/teacher/students/import`, {
      method: "POST",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: formData,
    }).then((res) => res.json());
  },
  removeStudent: (studentId: number) =>
    fetchLegacyApi<void>(`/teacher/students/${studentId}`, { method: "DELETE" }),
  searchStudents: (query: string) =>
    fetchLegacyApi<any>(`/teacher/students/search?q=${encodeURIComponent(query)}`),

  // Exam-Student Assignment — routes live on the TeacherExamAssignmentController
  // (legacy /api/teacher/exams/{examId}/assign-students etc.) and return
  // { assigned_count, skipped_count, assigned, skipped } for assign /
  // { exam, assigned_students, total_assigned } for get /
  // { message } for unassign.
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

  // Lifecycle status transitions (draft/ready/started/completed/
  // cancelled/archived). The backend enforces the legal edges.
  updateExamStatus: (examId: number, status: string) =>
    fetchApi<any>(`/teacher/exams/${examId}/status`, {
      method: "PUT",
      body: JSON.stringify({ status }),
    }),

  // Teacher-scoped time extension for Real Exam attempts. Supports both
  // targeted (single attempt) and whole-exam (all active attempts).
  extendExamTime: (examId: number, data: {
    additional_minutes: number;
    reason?: string;
    attempt_id?: number;
    all_active?: boolean;
  }) =>
    fetchApi<any>(`/teacher/exams/${examId}/extend-time`, {
      method: "POST",
      body: JSON.stringify(data),
    }),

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

// ============ EXAM STRUCTURE (instructions, parts/sections, shared material) ============

export interface ExamStructureApiSection {
  id?: number;
  heading_style: "part" | "section" | "custom";
  numbering_style: "roman" | "arabic" | "none";
  title: string;
  instructions?: string;
  shared_material_type: "none" | "scenario" | "passage" | "table" | "diagram" | "other";
  shared_material_content?: string;
  media_references?: any[];
  question_ids?: number[];
}

export interface ExamStructureApiPayload {
  instructions?: string;
  sections: ExamStructureApiSection[];
  independent_question_ids: number[];
}

export const examStructureApi = {
  /** The saved structure of an exam (general instructions, sections, questions). */
  get: (examId: number) => fetchApi<any>(`/teacher/exams/${examId}/structure`),

  /** Save the whole structure in one transactional backend call. */
  save: (examId: number, data: ExamStructureApiPayload) =>
    fetchApi<any>(`/teacher/exams/${examId}/structure`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  /** Upload a shared file (diagram, image, chart) for a part or section. */
  uploadMedia: async (examId: number, file: File) => {
    const formData = new FormData();
    formData.append("file", file);

    return fetchApi<any>(`/teacher/exams/${examId}/sections/media`, {
      method: "POST",
      body: formData,
    });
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

// Real Exam API for the one-attempt policy and anti-cheating system
export const realExamApi = {
  // Verify password and eligibility without creating an attempt
  verifyPassword: (examId: number, password: string) =>
    fetchApi<any>(`/real-exams/${examId}/verify-password`, {
      method: "POST",
      body: JSON.stringify({ password })
    }),

  // Start or resume a Real Exam attempt
  start: (examId: number, password: string) =>
    fetchApi<any>(`/real-exams/${examId}/start`, {
      method: "POST",
      body: JSON.stringify({ password })
    }),

  // Get attempt snapshot (timer, answered count, settings)
  getAttempt: (attemptId: number) =>
    fetchApi<any>(`/real-exam-attempts/${attemptId}`),

  // Get questions for an active attempt (no answers exposed)
  getQuestions: (attemptId: number) =>
    fetchApi<any>(`/real-exam-attempts/${attemptId}/questions`),

  // Save an answer (idempotent)
  saveAnswer: (attemptId: number, questionId: number, optionId: number | null, answerText: string | null) =>
    fetchApi<any>(`/real-exam-attempts/${attemptId}/answers`, {
      method: "POST",
      body: JSON.stringify({
        question_id: questionId,
        option_id: optionId,
        answer_text: answerText
      })
    }),

  // Heartbeat to update activity and get authoritative timer
  heartbeat: (attemptId: number) =>
    fetchApi<any>(`/real-exam-attempts/${attemptId}/heartbeat`, {
      method: "POST"
    }),

  // Report anti-cheating event
  reportEvent: (attemptId: number, eventType: string, metadata: Record<string, any> = {}) =>
    fetchApi<any>(`/real-exam-attempts/${attemptId}/events`, {
      method: "POST",
      body: JSON.stringify({
        event_type: eventType,
        metadata
      })
    }),

  // Re-authorize after escalation lock
  reauthorize: (attemptId: number, password: string) =>
    fetchApi<any>(`/real-exam-attempts/${attemptId}/reauthorize`, {
      method: "POST",
      body: JSON.stringify({ password })
    }),

  // Submit final exam
  submit: (attemptId: number) =>
    fetchApi<any>(`/real-exam-attempts/${attemptId}/submit`, {
      method: "POST"
    }),
};

// ============ STUDENT PERFORMANCE & CHALLENGE APIs ============

export const studentApi = {
  // Student Performance
  getMyPerformance: () => fetchApi<any>("/performance/me"),
  // Admin/teacher: full performance profile for one student (role-checked server-side)
  getStudentPerformance: (studentId: number | string) =>
    fetchApi<any>(`/performance/student/${studentId}`),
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
  getMyExamHistory: async () => {
    const res: any = await fetchApi<any>("/student/exam-attempts");
    const list = Array.isArray(res) ? res : (res?.data ?? res?.attempts ?? []);
    return (Array.isArray(list) ? list : []).map((item: any) => ({
      ...item,
      exam_title: item.exam_title || item.exam?.exam_title || `Exam ${item.exam_id ?? item.id}`,
      score: item.score ?? item.total_score ?? 0,
    }));
  },
  getMyExamResults: (examId: number) => fetchApi<any>(`/student/exams/${examId}/results`),

  // Real Exam Performance
  getRealExamOverview: () => fetchApi<any>("/student/real-exam/overview"),
  getRealExamHistory: (params?: { page?: number; per_page?: number; status?: string; search?: string }) => {
    const query = new URLSearchParams();
    if (params?.page) query.append("page", params.page.toString());
    if (params?.per_page) query.append("per_page", params.per_page.toString());
    if (params?.status) query.append("status", params.status);
    if (params?.search) query.append("search", params.search);
    const qs = query.toString();
    return fetchApi<any>(`/student/real-exam/history${qs ? `?${qs}` : ""}`);
  },
  getRealExamResult: (attemptId: number) => fetchApi<any>(`/student/real-exam/${attemptId}`),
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
  slug?: string;
  description?: string | null;
  price: number | string;
  duration_days: number;
  features?: string[];
  feature_limits?: Record<string, any> | null;
  has_unlimited_access?: boolean;
  trial_type?: string | null;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export const planApi = {
  getSubscriptionPlans: () => fetchApi<Plan[]>("/admin/subscription-plans"),
  create: (data: Partial<Plan>) =>
    fetchApi<Plan>("/admin/subscription-plans", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<Plan>) =>
    fetchApi<Plan>(`/admin/subscription-plans/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: number) => fetchApi<void>(`/admin/subscription-plans/${id}`, { method: "DELETE" }),
};

// ============ PPT TEMPLATES ============

export interface TemplateCategory {
  id: number;
  name: string;
  slug: string;
  description?: string;
  templates_count?: number;
  created_at: string;
  updated_at: string;
}

export interface Template {
  id: number;
  title: string;
  description?: string;
  category: string; // API returns category name as string (e.g., "Business")
  category_id?: number;
  file_path?: string;
  preview_images: string[];
  is_premium: boolean;
  downloads_count: number;
  created_at: string;
  updated_at?: string;
}

export interface TemplateDownload {
  id: number;
  user_id: number;
  template_id: number;
  template?: Template;
  downloaded_at: string;
  created_at: string;
}

export const templateCategoryApi = {
  getAll: () => fetchAllPages<TemplateCategory>("/template-categories"),
  getById: async (id: number) => {
    try {
      const response = await fetchApi<{ success: boolean; data: TemplateCategory }>(`/template-categories/${id}`);
      return response?.data;
    } catch (error) {
      console.error(`[TemplateAPI] Failed to fetch category ${id}:`, error);
      return undefined;
    }
  },
  create: async (data: { name: string; description?: string }) => {
    const response = await fetchApi<{ success: boolean; data: TemplateCategory }>("/template-categories", {
      method: "POST",
      body: JSON.stringify({ ...data, slug: data.name.toLowerCase().replace(/\s+/g, "-") }),
    });
    return response?.data;
  },
  update: async (id: number, data: { name?: string; description?: string }) => {
    const response = await fetchApi<{ success: boolean; data: TemplateCategory }>(`/template-categories/${id}`, { 
      method: "PUT", 
      body: JSON.stringify(data) 
    });
    return response?.data;
  },
  delete: async (id: number) => {
    await fetchApi<void>(`/template-categories/${id}`, { method: "DELETE" });
  },
};

export interface StudyMaterial {
  id: number;
  title: string;
  description: string;
  type: 'blueprint' | 'short_note' | 'book' | 'other';
  level?: 'department' | 'course' | 'chapter' | 'topic' | 'sub_topic';
  status?: 'published' | 'draft' | 'archived';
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
  is_premium?: boolean;
  audience?: 'public' | 'premium' | 'tutorial';
  download_count: number;
  created_at: string;
  updated_at: string;
  course?: { id: number; name: string };
  chapter?: { id: number; name: string };
  topic?: { id: number; name: string; topic_name?: string };
  subTopic?: { id: number; name: string };
  creator?: { id: number; name: string };
}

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
    const response = await fetch(`${API_URL}/study-materials/${id}?_method=PUT`, {
      method: "POST",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: data,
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
    });
    
    if (!response.ok) {
      throw new Error("Failed to download study material");
    }
    
    return response.blob();
  },
};

export const templateApi = {
  getAll: async () => {
    try {
      const response = await fetchApi<{ success: boolean; data: Template[] }>("/templates");
      return response?.data || [];
    } catch (error) {
      console.error("[TemplateAPI] Failed to fetch templates:", error);
      return [];
    }
  },
  getById: async (id: number) => {
    try {
      const response = await fetchApi<{ success: boolean; data: Template }>(`/templates/${id}`);
      return response?.data;
    } catch (error) {
      console.error(`[TemplateAPI] Failed to fetch template ${id}:`, error);
      return undefined;
    }
  },
  getByCategory: async (categoryId: number) => {
    try {
      const response = await fetchApi<{ success: boolean; data: { category: TemplateCategory; templates: Template[] } }>(`/templates/category/${categoryId}`);
      return response?.data?.templates || [];
    } catch (error) {
      console.error(`[TemplateAPI] Failed to fetch templates by category ${categoryId}:`, error);
      return [];
    }
  },
  create: async (data: FormData) => {
    const token = getToken();
    const response = await fetch(`${API_URL}/templates`, {
      method: "POST",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: data,
    });
    
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || "Failed to create template");
    }
    
    const result = await response.json();
    return result?.data;
  },
  update: async (id: number, data: FormData) => {
    const token = getToken();
    const response = await fetch(`${API_URL}/templates/${id}?_method=PUT`, {
      method: "POST",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: data,
    });
    
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || "Failed to update template");
    }
    
    const result = await response.json();
    return result?.data;
  },
  delete: async (id: number) => {
    await fetchApi<void>(`/templates/${id}`, { method: "DELETE" });
  },
  requestDownload: async (id: number) => {
    try {
      const response = await fetchApi<{ success: boolean; data: { template_id: number; title: string; file_url: string } }>(`/templates/${id}/download`, {
        method: "POST",
      });
      return response?.data;
    } catch (error) {
      console.error(`[TemplateAPI] Failed to request download ${id}:`, error);
      throw error;
    }
  },
  downloadFile: async (id: number) => {
    const token = getToken();
    const response = await fetch(`${API_URL}/templates/${id}/download-file`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    
    if (!response.ok) {
      throw new Error("Failed to download file");
    }
    
    return response.blob();
  },
  getUserDownloads: async () => {
    try {
      const response = await fetchApi<{ success: boolean; data: TemplateDownload[] }>("/my-template-downloads");
      return response?.data || [];
    } catch (error) {
      console.error("[TemplateAPI] Failed to fetch user downloads:", error);
      return [];
    }
  },
};

// ============ STUDY PLANS ============

export interface StudyPlan {
  id: number;
  student_id?: number;
  student?: {
    id: number;
    name: string;
    email?: string;
    gender?: string;
    university?: string;
  };
  student_name?: string;
  department?: {
    id: number;
    name: string;
  };
  department_id?: number;
  institution?: string;
  purpose?: string;
  purpose_label?: string;
  exam_type?: string;
  target_duration_days?: number;
  duration_days?: number;
  start_date?: string;
  created_at?: string;
  expected_completion_date?: string;
  exam_date?: string;
  current_progress?: number;
  progress?: number;
  completed_topics?: number;
  completed_tasks?: number;
  remaining_topics?: number;
  remaining_tasks?: number;
  status: "active" | "completed" | "paused" | "cancelled" | "expired";
  status_label?: string;
  last_activity?: string;
  updated_at?: string;
  stream?: string;
  targets?: any[];
  availabilities?: any[];
  tasks?: any[];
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
    if (params?.limit) {
      searchParams.append("per_page", params.limit.toString());
      searchParams.append("limit", params.limit.toString());
    }
    if (params?.search) searchParams.append("search", params.search);
    if (params?.department) searchParams.append("department_id", params.department);
    if (params?.institution) searchParams.append("institution", params.institution);
    if (params?.exam_type) searchParams.append("purpose", params.exam_type);
    if (params?.status) searchParams.append("status", params.status);
    if (params?.progress_min !== undefined) searchParams.append("progress_min", params.progress_min.toString());
    if (params?.progress_max !== undefined) searchParams.append("progress_max", params.progress_max.toString());
    if (params?.date_from) searchParams.append("date_from", params.date_from);
    if (params?.date_to) searchParams.append("date_to", params.date_to);
    if (params?.last_activity_from) searchParams.append("last_activity_from", params.last_activity_from);
    if (params?.last_activity_to) searchParams.append("last_activity_to", params.last_activity_to);
    const query = searchParams.toString();

    // Canonical backend routes are the slash variants (/admin/study/plans);
    // the hyphen aliases exist for backward compatibility, and /study-plans is
    // the public student listing. Try the canonical route first.
    const endpoints = [
      `/admin/study/plans${query ? `?${query}` : ""}`,
      `/admin/study-plans${query ? `?${query}` : ""}`,
      `/study-plans${query ? `?${query}` : ""}`,
    ];

    let lastError: any = null;
    for (const ep of endpoints) {
      try {
        const result = await fetchApi<any>(ep);
        if (result !== undefined && result !== null) {
          return result;
        }
      } catch (err: any) {
        lastError = err;
        // try next endpoint
      }
    }
    throw lastError || new Error("Failed to load study plans. Please check your connection or backend status.");
  },
  getById: async (id: number) => {
    const endpoints = [`/admin/study-plans/${id}`, `/admin/study/plans/${id}`, `/study-plans/${id}`];
    for (const ep of endpoints) {
      try {
        return await fetchApi<StudyPlanDetail>(ep);
      } catch (err: any) {
        if (err?.message?.includes('permission') || err?.message?.includes('403')) {
          console.warn(`[StudyPlans] Access denied to study plan ${id}:`, err.message);
          throw new Error("You don't have permission to view this study plan. Please check your access permissions.");
        }
        if (err?.message?.includes('not found') || err?.message?.includes('404')) {
          console.warn(`[StudyPlans] Study plan ${id} not found:`, err.message);
        }
      }
    }
    return null as any;
  },
  getStatistics: async () => {
    const endpoints = ["/admin/study/analytics", "/admin/study/statistics", "/admin/study-plans/statistics", "/study-plans/statistics"];
    for (const ep of endpoints) {
      try {
        const res = await fetchApi<StudyPlanAnalytics & { kpi?: Record<string, number> }>(ep);
        if (res) {
          // Hosted backend nests the headline numbers under `kpi` and calls the
          // completion field `completion_rate`; flatten + alias so the CMS cards
          // (which read the flat StudyPlanAnalytics shape) light up.
          if (res.kpi && typeof res.kpi === "object") {
            return {
              ...res,
              ...res.kpi,
              average_completion_rate: res.kpi.completion_rate ?? (res as any).average_completion_rate,
            } as StudyPlanAnalytics;
          }
          return res;
        }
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
  course?: { id: number; name: string; code?: string; credit_hours?: number };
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

export interface BlueprintArea {
  id: number;
  blueprint_id?: number;
  name: string;
  description?: string;
  order_index?: number;
  weight_percentage?: number;
  course_id?: number | null;
  is_active?: boolean;
  course?: { id: number; code?: string; name: string; slug?: string } | null;
  competencies?: BlueprintCompetency[];
}

export interface BlueprintCompetency {
  id: number;
  blueprint_area_id?: number;
  name: string;
  description?: string;
  question_count?: number;
  learning_domain?: string;
  order_index?: number;
  chapter_id?: number | null;
  topic_id?: number | null;
  sub_topic_id?: number | null;
  chapter?: { id: number; course_id?: number; name: string } | null;
  topic?: { id: number; chapter_id?: number; name: string } | null;
  subTopic?: { id: number; topic_id?: number; name: string } | null;
}

export interface BlueprintValidationIssue {
  severity: "error" | "warning";
  category: string;
  message: string;
  area_id?: number;
  area_name?: string;
  competency_id?: number;
}

export interface BlueprintValidation {
  valid: boolean;
  can_publish: boolean;
  summary: {
    errors: number;
    warnings: number;
    areas: number;
    items: number;
    weight_total: number;
  };
  issues: BlueprintValidationIssue[];
}

export interface Blueprint {
  id: number;
  name?: string;
  description?: string;
  department_id: number;
  academic_year_ec: string;
  is_active?: boolean;
  published_date?: string;
  compiled_by?: string;
  created_at?: string;
  updated_at?: string;
  themes?: BlueprintTheme[];
  themes_count?: number;
  areas?: BlueprintArea[];
}export interface BlueprintCoverage {
  blueprint: { id: number; name?: string; academic_year_ec: string; published_date?: string; compiled_by?: string };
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
  /** Required-vs-available question inventory for the areas/competencies structure. */
  areas: BlueprintCoverageArea[];
}

export interface BlueprintCoverageArea {
  id: number;
  name: string;
  course_id: number | null;
  weight_percentage: number | null;
  is_active: boolean;
  required_questions: number;
  available_questions: number;
  competencies: {
    id: number;
    name: string;
    learning_domain: string | null;
    required_questions: number;
    available_questions: number;
    available_approved: number;
    explicit_links: number;
  }[];
}


export const featureSwitchApi = {
  list: () => fetchApi<{ environment: string; switches: Array<{ key: string; label: string; enabled: boolean; default: boolean }> }>("/admin/feature-switches", { cache: "no-store" }),
  update: (key: string, enabled: boolean) =>
    fetchApi<{ environment: string; switches: Array<{ key: string; label: string; enabled: boolean; default: boolean }> }>(
      `/admin/feature-switches/${encodeURIComponent(key)}`,
      { method: "PATCH", body: JSON.stringify({ enabled }) }
    ),
};

export const blueprintApi = {
  departmentsWithBlueprints: () => fetchApi<any[]>('/blueprints/departments'),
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

  validate: (id: number) =>
    fetchApi<BlueprintValidation>(`/blueprints/${id}/validate`),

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

  // Area CRUD
  createArea: (data: Partial<BlueprintArea>) =>
    fetchApi<BlueprintArea>("/blueprints/areas", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  // Competency CRUD
  createCompetency: (data: Partial<BlueprintCompetency>) =>
    fetchApi<BlueprintCompetency>("/blueprints/competencies", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  updateCompetency: (id: number, data: Partial<BlueprintCompetency>) =>
    fetchApi<BlueprintCompetency>(`/blueprints/competencies/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  deleteCompetency: (id: number) =>
    fetchApi<void>(`/blueprints/competencies/${id}`, { method: "DELETE" }),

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

// ─── Local API fetcher (bypasses /api/v1 proxy for routes that live in Next.js) ───
// AI import, visualization, and other internal routes are served by Next.js API
// routes under /api/...  — they are NOT in the Laravel backend, so they must
// bypass the catch-all proxy which forwards /api/v1/* to Laravel.
async function fetchLocal<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const isFormData = options.body instanceof FormData;
  const headers: HeadersInit = {
    ...(!isFormData ? { "Content-Type": "application/json" } : {}),
    "Accept": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`/api${endpoint}`, {
    ...options,
    headers,
    credentials: "include",
  });

  if (!response.ok) {
    let errorData: any = {};
    try {
      errorData = await response.json();
    } catch {
      errorData = { message: response.statusText };
    }
    throw new Error(errorData.message || errorData.error || `Request failed (${response.status})`);
  }

  const data = await response.json();
  // Unwrap Laravel-style { data: ... } wrapper for consistent consumption
  if (data && data.data !== undefined) {
    if (typeof data.current_page !== 'undefined' && Array.isArray(data.data)) {
      return data as T;
    }
    return data.data as T;
  }
  return data as T;
}

// AI Import API - document upload, processing, and question extraction
// Uses the Laravel backend via proxy — NOT local Next.js API routes.
// The backend has full CRUD, queue-based processing, and database storage.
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
    return fetchApi<SourceDocument>("/ai-import/upload", {
      method: "POST",
      body: formData,
    });
  },
  process: (id: number) => fetchApi<SourceDocument>(`/ai-import/${id}/process`, { method: "POST" }),
  preview: (id: number) => fetchApi<ImportPreview>(`/ai-import/${id}/preview`),
  import: (id: number, selectedIndices?: number[]) => fetchApi<{ imported: number; failed: number; errors: string[] }>(`/ai-import/${id}/import`, {
    method: "POST",
    body: JSON.stringify({ selectedIndices }),
  }),
  retry: (id: number) => fetchApi<SourceDocument>(`/ai-import/${id}/retry`, { method: "POST" }),
  delete: (id: number) => fetchApi<void>(`/ai-import/${id}`, { method: "DELETE" }),

  // ===== Deterministic import review (PDF → questions, no AI required) =====
  getItems: async (
    id: number,
    params?: {
      page?: number;
      per_page?: number;
      validation_status?: string;
      review_status?: string;
      duplicate_status?: string;
      import_status?: string;
      source_page?: number;
      q?: string;
      missing?: "answer" | "explanation" | "metadata";
    }
  ) => {
    const query = new URLSearchParams();
    if (params?.page) query.append("page", String(params.page));
    if (params?.per_page) query.append("per_page", String(params.per_page));
    if (params?.validation_status) query.append("validation_status", params.validation_status);
    if (params?.review_status) query.append("review_status", params.review_status);
    if (params?.duplicate_status) query.append("duplicate_status", params.duplicate_status);
    if (params?.import_status) query.append("import_status", params.import_status);
    if (params?.source_page) query.append("source_page", String(params.source_page));
    if (params?.q) query.append("q", params.q);
    if (params?.missing) query.append("missing", params.missing);
    const qs = query.toString();
    return fetchApi<any>(`/ai-import/${id}/items${qs ? `?${qs}` : ""}`);
  },
  updateItem: (itemId: number, data: Partial<ImportItemPatch>) =>
    fetchApi<ImportItem>(`/ai-import/items/${itemId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  approveItem: (itemId: number) =>
    fetchApi<ImportItem>(`/ai-import/items/${itemId}/approve`, { method: "POST" }),
  rejectItem: (itemId: number) =>
    fetchApi<ImportItem>(`/ai-import/items/${itemId}/reject`, { method: "POST" }),
  bulkApproveItems: (id: number, ids?: number[], validOnly = true) =>
    fetchApi<{ approved: number; skipped: number }>(`/ai-import/${id}/items/bulk-approve`, {
      method: "POST",
      body: JSON.stringify({ ids, valid_only: validOnly }),
    }),
  importApproved: (
    id: number,
    opts?: { item_ids?: number[]; duplicate_actions?: Record<number, "skip" | "import" | "replace">; exam_id?: number; force?: boolean }
  ) =>
    fetchApi<{ imported: number; skipped: number; failed: number; replaced: number; document: SourceDocument }>(
      `/ai-import/${id}/import-approved`,
      { method: "POST", body: JSON.stringify(opts ?? {}) }
    ),
  getHistory: async (params?: { page?: number; per_page?: number; search?: string }) => {
    const query = new URLSearchParams();
    if (params?.page) query.append("page", String(params.page));
    if (params?.per_page) query.append("per_page", String(params.per_page));
    if (params?.search) query.append("search", params.search);
    return fetchApi<any>(`/ai-import/history?${query.toString()}`);
  },
};

// Import item shapes for the deterministic review workflow
export interface ImportItemOption {
  text: string;
  is_correct: boolean;
}

export interface ImportItem {
  id: number;
  document_id: number;
  chunk_id?: number;
  source_page?: number | null;
  source_question_number?: number | null;
  raw_text?: string | null;
  question_text?: string | null;
  options?: ImportItemOption[] | null;
  answer_source?: string | null;
  explanation?: string | null;
  explanation_source?: string | null;
  question_type: string;
  difficulty?: string | null;
  bloom_level?: string | null;
  course_id?: number | null;
  chapter_id?: number | null;
  topic_id?: number | null;
  sub_topic_id?: number | null;
  mapping_status: string;
  validation_status: string;
  validation_errors?: string[] | null;
  duplicate_status: string;
  duplicate_of_question_id?: number | null;
  review_status: string;
  import_status: string;
  imported_question_id?: number | null;
  error_message?: string | null;
}

type ImportItemPatch = Partial<{
  question_text: string | null;
  options: ImportItemOption[] | null;
  explanation: string | null;
  question_type: string;
  difficulty: string | null;
  bloom_level: string | null;
  course_id: number | null;
  chapter_id: number | null;
  topic_id: number | null;
  sub_topic_id: number | null;
}>;

// Visualization API
export interface QuestionVisualizationData {
  id: number;
  question_id: number;
  concept: string | null;
  learning_objective: string | null;
  visualization_type: string | null;
  visualization_json: Record<string, any> | null;
  image_prompt: string | null;
  image_url: string | null;
  status: "pending" | "processing" | "completed" | "failed";
  ai_provider: string | null;
  ai_model: string | null;
  generation_version: number;
  error_message: string | null;
  confidence: number | null;
  student_focus: string[] | null;
  keywords: string[] | null;
  generation_time_ms: number | null;
  created_at: string;
  updated_at: string;
}

export const visualizationApi = {
  getByQuestion: (questionId: number) =>
    fetchApi<{
      id: number;
      visualization_generated: boolean;
      visualization: QuestionVisualizationData | null;
    }>(`/visualization/question/${questionId}`),

  generateForQuestion: (questionId: number) =>
    fetchApi<QuestionVisualizationData>(`/visualization/question/${questionId}/generate`, { method: "POST" }),

  regenerateForQuestion: (questionId: number) =>
    fetchApi<QuestionVisualizationData>(`/visualization/question/${questionId}/regenerate`, { method: "POST" }),

  deleteForQuestion: (questionId: number) =>
    fetchApi<any>(`/visualization/question/${questionId}`, { method: "DELETE" }),

  batchGenerate: async (questionIds: number[], asyncMode = true) => {
    try {
      return await fetchApi<any>("/visualization/batch-generate", {
        method: "POST",
        body: JSON.stringify({ question_ids: questionIds, async: asyncMode }),
      });
    } catch (err: any) {
      console.error("[Visualization] Batch generation failed:", err);
      // Fallback: generate individually if batch endpoint fails
      const results = [];
      for (const questionId of questionIds) {
        try {
          await visualizationApi.generateForQuestion(questionId);
          results.push({ questionId, success: true });
        } catch (individualErr: any) {
          console.error(`[Visualization] Failed to generate for question ${questionId}:`, individualErr);
          results.push({ questionId, success: false, error: individualErr.message });
        }
      }
      return { success: true, results, fallback: true };
    }
  },

  generateForExam: (examId: number, asyncMode = true) =>
    fetchApi<any>(`/visualization/exam/${examId}/generate`, {
      method: "POST",
      body: JSON.stringify({ async: asyncMode }),
    }),

  generateForChapter: (chapterId: number, asyncMode = true) =>
    fetchApi<any>(`/visualization/chapter/${chapterId}/generate`, {
      method: "POST",
      body: JSON.stringify({ async: asyncMode }),
    }),

  generateForSubject: (courseId: number, asyncMode = true) =>
    fetchApi<any>(`/visualization/subject/${courseId}/generate`, {
      method: "POST",
      body: JSON.stringify({ async: asyncMode }),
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
  userActivityLog: userActivityLogApi,
  content: contentApi,
  admin: adminApi,
  encoder: encoderApi,
  teacher: teacherApi,
  student: studentApi,
  challenge: challengeApi,
  milestone: milestoneApi,
  plan: planApi,
  template: templateApi,
  templateCategory: templateCategoryApi,
  studyMaterial: studyMaterialApi,
  studyPlan: studyPlanApi,
  blueprint: blueprintApi,
  aiImport: aiImportApi,
  visualization: visualizationApi,
};

export type AIImportDocument = SourceDocument;
export type AIImportChunk = DocumentChunk;

// ============ COMPETITOR ANALYSIS ============

export interface Competitor {
  id: string;
  name: string;
  slug?: string;
  website?: string;
  description?: string;
  logo_url?: string;
  logo?: string;
  category_id?: string;
  category?: CompetitorCategory;
  market_share?: string;
  threat_score?: number;
  threat_level?: string;
  founded_year?: number;
  headquarters?: string;
  country?: string;
  city?: string;
  company_size?: string;
  employee_count?: string;
  funding_stage?: string;
  total_funding?: string;
  target_audience?: string;
  target_market?: string;
  business_model?: string;
  key_investors?: string;
  status?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CompetitorCategory {
  id: number;
  name: string;
  description?: string;
}

export interface CompetitorFeature {
  id: string;
  competitor_id: string;
  feature_name: string;
  feature_category?: string;
  is_supported: boolean;
  support_quality?: string;
}

export interface PricingPlan {
  id: string;
  competitor_id: string;
  plan_name: string;
  price_monthly?: string;
  price_yearly?: string;
  description?: string;
  is_popular?: boolean;
  is_active: boolean;
}

export interface CompetitorProduct {
  id: string;
  competitor_id: string;
  product_name: string;
  name?: string;
  product_type?: string;
  category?: string;
  description?: string;
  launch_date?: string;
  is_active: boolean;
}

export interface AIInsight {
  id: string;
  competitor_id?: string;
  title: string;
  content?: string;
  description?: string;
  insight_type?: string;
  type?: string;
  confidence_score?: number;
  severity?: string;
  source?: string;
  created_at: string;
}

export interface CompetitorReview {
  id: string;
  competitor_id: string;
  source?: string;
  rating: number;
  title?: string;
  content?: string;
  reviewer_name?: string;
}

export interface CompetitorSocialAccount {
  id: string;
  competitor_id: string;
  platform: string;
  handle?: string;
  url?: string;
  followers_count?: number;
  followers?: number;
  created_at?: string;
}

export interface CompetitorContent {
  id: string;
  competitor_id: string;
  title: string;
  url?: string;
  content_type?: string;
  published_at?: string;
  summary?: string;
  engagement_count?: number;
}

export interface CompetitorCampaign {
  id: string;
  competitor_id: string;
  campaign_name: string;
  description?: string;
  campaign_type?: string;
  start_date?: string;
  end_date?: string;
  budget?: string;
  is_active: boolean;
}

export interface IntelligenceReport {
  id: string;
  title: string;
  summary?: string;
  generated_at?: string;
  created_at?: string;
}

export interface CompetitorAlert {
  id: string;
  competitor_id: string;
  title: string;
  description?: string;
  type: string;
  severity: string;
  is_read: boolean;
  created_at: string;
}

const safeArray = async (fn: () => Promise<any>): Promise<any[]> => {
  try {
    const res = await fn();
    if (Array.isArray(res)) return res;
    if (res && Array.isArray(res.data)) return res.data;
    return [];
  } catch {
    return [];
  }
};

export const competitorApi = {
  getAll: () => safeArray(() => fetchApi<any>("/competitors")),
  getById: async (id: string) => { try { return await fetchApi<any>(`/competitors/${id}`); } catch { return null as any; } },
  getCategories: () => safeArray(() => fetchApi<any>("/competitors/categories")),
  create: (data: any) => fetchApi<any>("/competitors", { method: "POST", body: JSON.stringify(data) }),
  update: (id: string, data: any) => fetchApi<any>(`/competitors/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: string) => fetchApi<void>(`/competitors/${id}`, { method: "DELETE" }),
  getFeatures: (competitorId?: string) => safeArray(() => fetchApi<any>(competitorId ? `/competitors/${competitorId}/features` : "/competitors/features")),
  getPricingPlans: (competitorId?: string) => safeArray(() => fetchApi<any>(competitorId ? `/competitors/${competitorId}/pricing` : "/competitors/pricing")),
  getProducts: (competitorId: string) => safeArray(() => fetchApi<any>(`/competitors/${competitorId}/products`)),
  getAIInsights: (competitorId?: string, params?: { page?: number; per_page?: number; sort_by?: string; sort_order?: string }) => {
    if (competitorId) {
      return safeArray(() => fetchApi<any>(`/competitors/${competitorId}/insights`));
    }
    if (!params || Object.keys(params).length === 0) {
      return safeArray(() => fetchApi<any>('/competitors/insights'));
    }
    const qs = new URLSearchParams();
    if (params.page) qs.append('page', String(params.page));
    if (params.per_page) qs.append('per_page', String(params.per_page));
    if (params.sort_by) qs.append('sort_by', params.sort_by);
    if (params.sort_order) qs.append('sort_order', params.sort_order);
    return fetchApi<any>(`/competitors/insights?${qs.toString()}`);
  },
  getReviews: (competitorId?: string) => safeArray(() => fetchApi<any>(competitorId ? `/competitors/${competitorId}/reviews` : "/competitors/reviews")),
  getSocialAccounts: (competitorId?: string, params?: { page?: number; per_page?: number; sort_by?: string; sort_order?: string }) => {
    if (competitorId) {
      return safeArray(() => fetchApi<any>(`/competitors/${competitorId}/social`));
    }
    if (!params || Object.keys(params).length === 0) {
      return safeArray(() => fetchApi<any>('/competitors/social'));
    }
    const qs = new URLSearchParams();
    if (params.page) qs.append('page', String(params.page));
    if (params.per_page) qs.append('per_page', String(params.per_page));
    if (params.sort_by) qs.append('sort_by', params.sort_by);
    if (params.sort_order) qs.append('sort_order', params.sort_order);
    return fetchApi<any>(`/competitors/social?${qs.toString()}`);
  },
  getContentItems: (competitorId?: string) => safeArray(() => fetchApi<any>(competitorId ? `/competitors/${competitorId}/content` : "/competitors/content")),
  getCampaigns: (competitorId?: string) => safeArray(() => fetchApi<any>(competitorId ? `/competitors/${competitorId}/campaigns` : "/competitors/campaigns")),
  getReports: (params?: { page?: number; per_page?: number; sort_by?: string; sort_order?: string }) => {
    if (!params || Object.keys(params).length === 0) {
      return safeArray(() => fetchApi<any>('/market-intelligence/reports'));
    }
    const qs = new URLSearchParams();
    if (params.page) qs.append('page', String(params.page));
    if (params.per_page) qs.append('per_page', String(params.per_page));
    if (params.sort_by) qs.append('sort_by', params.sort_by);
    if (params.sort_order) qs.append('sort_order', params.sort_order);
    return fetchApi<any>(`/market-intelligence/reports?${qs.toString()}`);
  },
  getAlerts: (params?: { page?: number; per_page?: number; sort_by?: string; sort_order?: string; filter?: { severity?: string } }) => {
    if (!params || Object.keys(params).length === 0) {
      return safeArray(() => fetchApi<any>('/competitors/alerts'));
    }
    const qs = new URLSearchParams();
    if (params.page) qs.append('page', String(params.page));
    if (params.per_page) qs.append('per_page', String(params.per_page));
    if (params.sort_by) qs.append('sort_by', params.sort_by);
    if (params.sort_order) qs.append('sort_order', params.sort_order);
    if (params.filter?.severity) qs.append('filter[severity]', params.filter.severity);
    return fetchApi<any>(`/competitors/alerts?${qs.toString()}`);
  },
};

// ============ CURRICULUM API ============
// ============ INTELLIGENCE GROWTH API ============

export interface GrowthMetricItem {
  id: number;
  competitor_id: number;
  metric_type: string;
  source: string;
  current_value: number;
  previous_value: number;
  growth_percentage: number | null;
  absolute_change: number | null;
  period: string;
  period_start: string;
  period_end: string;
  competitor?: { id: number; name: string; slug: string; logo?: string };
}

export interface RankingItem {
  rank: number;
  competitor_id: number;
  name: string;
  slug: string;
  logo?: string | null;
  country?: string | null;
  overall_score: number;
  tier: string;
  category_breakdown?: Record<string, { score: number; weight: number }> | null;
  calculated_at?: string;
}

export interface RevenueEstimateItem {
  id: number;
  competitor_id: number;
  estimated_min: number;
  estimated_max: number;
  estimated_mid: number;
  currency: string;
  confidence_score: number;
  signals: string[];
  competitor?: { id: number; name: string; slug: string };
}

export const intelligenceApi = {
  // Growth Dashboard
  getGrowthDashboard: (filters?: { period?: string; metric_type?: string; source?: string }) => {
    const qs = new URLSearchParams();
    if (filters?.period) qs.append('period', filters.period);
    if (filters?.metric_type) qs.append('metric_type', filters.metric_type);
    if (filters?.source) qs.append('source', filters.source);
    const query = qs.toString();
    return fetchApi<any>(`/intelligence/growth/dashboard${query ? `?${query}` : ''}`);
  },

  // Competitor Growth
  getCompetitorGrowth: (competitorId: number, metricType?: string, limit?: number) => {
    const qs = new URLSearchParams();
    if (metricType) qs.append('metric_type', metricType);
    if (limit) qs.append('limit', String(limit));
    const query = qs.toString();
    return fetchApi<any>(`/intelligence/growth/competitor/${competitorId}${query ? `?${query}` : ''}`);
  },

  // Rankings
  getRankings: () => fetchApi<any>('/intelligence/rankings'),
  recalculateScores: () => fetchApi<any>('/intelligence/rankings/recalculate', { method: 'POST' }),

  // Revenue Intelligence
  getRevenueEstimates: () => fetchApi<any>('/intelligence/revenue/estimates'),
  estimateCompetitorRevenue: (competitorId: number) =>
    fetchApi<any>(`/intelligence/revenue/estimate/${competitorId}`, { method: 'POST' }),

  // AI Analysis
  weeklySummary: (competitorIds: number[]) =>
    fetchApi<any>('/intelligence/ai-analysis/weekly-summary', {
      method: 'POST',
      body: JSON.stringify({ competitor_ids: competitorIds }),
    }),
  swotAnalysis: (competitorId: number) =>
    fetchApi<any>(`/intelligence/ai-analysis/swot/${competitorId}`),
  growthAnalysis: (competitorIds: number[]) =>
    fetchApi<any>('/intelligence/ai-analysis/growth-analysis', {
      method: 'POST',
      body: JSON.stringify({ competitor_ids: competitorIds }),
    }),
  marketOpportunities: (competitorIds: number[]) =>
    fetchApi<any>('/intelligence/ai-analysis/opportunities', {
      method: 'POST',
      body: JSON.stringify({ competitor_ids: competitorIds }),
    }),
  threatDetection: (competitorIds: number[]) =>
    fetchApi<any>('/intelligence/ai-analysis/threats', {
      method: 'POST',
      body: JSON.stringify({ competitor_ids: competitorIds }),
    }),
  strategicRecommendations: (competitorIds: number[]) =>
    fetchApi<any>('/intelligence/ai-analysis/recommendations', {
      method: 'POST',
      body: JSON.stringify({ competitor_ids: competitorIds }),
    }),
  customerPainPoints: (competitorIds: number[]) =>
    fetchApi<any>('/intelligence/ai-analysis/pain-points', {
      method: 'POST',
      body: JSON.stringify({ competitor_ids: competitorIds }),
    }),
};

// ============ SHORT NOTES API ============

/**
 * A "related material" attached to a short note. The backend has a
 * one-payload-per-material contract (study_materials), so attachments are
 * separate short_note rows sharing the same curriculum target.
 */
export interface ShortNoteAttachment {
  id: number;
  title: string;
  material_type?: string;
  material_url?: string;
  file_path?: string;
  original_filename?: string;
  file_size?: number;
  chapter_id?: number;
  topic_id?: number;
  sub_topic_id?: number;
  created_at: string;
}

export const shortNoteApi = {
  getAll: () => fetchApi<any>("/study-materials?type=short_note&per_page=100&include_inactive=1"),
  /** Backend-paginated list with drill-down filters (department → course). */
  getPaginated: (params?: {
    page?: number;
    per_page?: number;
    department_id?: number;
    course_id?: number;
    without_course?: boolean;
    search?: string;
  }) => {
    const query = new URLSearchParams();
    query.append("type", "short_note");
    if (params?.page) query.append("page", String(params.page));
    if (params?.per_page) query.append("per_page", String(params.per_page));
    if (params?.department_id) query.append("department_id", String(params.department_id));
    if (params?.course_id) query.append("course_id", String(params.course_id));
    if (params?.without_course) query.append("without_course", "1");
    if (params?.search?.trim()) query.append("search", params.search.trim());
    query.append("include_inactive", "1");
    const queryString = query.toString();
    return fetchApi<any>(`/study-materials?${queryString}`);
  },
  getById: (id: number) => fetchApi<any>(`/study-materials/${id}`),
  create: (data: FormData) => {
    const token = getToken();
    return fetch(`${API_URL}/study-materials`, {
      method: "POST",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: data,
    }).then(async (res) => {
      const result = await res.json().catch(() => null);
      if (!res.ok) {
        throw new ApiError(result?.message || "Failed to create short note", {
          status: res.status,
          errorCode: result?.error_code,
          errors: result?.errors,
        });
      }
      return result?.data || result;
    });
  },
  update: (id: number, data: FormData) => {
    const token = getToken();
    return fetch(`${API_URL}/study-materials/${id}?_method=PUT`, {
      method: "POST",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: data,
    }).then(async (res) => {
      const result = await res.json().catch(() => null);
      if (!res.ok) {
        throw new ApiError(result?.message || "Failed to update short note", {
          status: res.status,
          errorCode: result?.error_code,
          errors: result?.errors,
        });
      }
      return result?.data || result;
    });
  },
  delete: (id: number) => fetchApi<void>(`/study-materials/${id}`, { method: "DELETE" }),
  /**
   * Attached resources: short_note materials linked by parent_material_id.
   * This deliberately avoids treating unrelated notes at the same curriculum
   * location as attachments.
   */
  getAttachments: (parentId: number) =>
    fetchApi<any>(`/study-materials?parent_material_id=${parentId}&per_page=100&include_inactive=1`),
  createAttachment: (data: FormData) => {
    const token = getToken();
    return fetch(`${API_URL}/study-materials`, {
      method: "POST",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: data,
    }).then(async (res) => {
      const result = await res.json().catch(() => null);
      if (!res.ok) {
        throw new ApiError(result?.message || "Failed to add attachment", {
          status: res.status,
          errorCode: result?.error_code,
          errors: result?.errors,
        });
      }
      return result?.data || result;
    });
  },
  deleteAttachment: (id: number) => fetchApi<void>(`/study-materials/${id}`, { method: "DELETE" }),
};

// ============ STUDY ADMIN API ============

export interface StudyPlanTask {
  id: number;
  study_plan_id: number;
  title: string;
  description?: string;
  status: string;
  due_date?: string;
  completed_at?: string;
  scheduled_date?: string;
  start_time?: string;
  end_time?: string;
  order?: number;
  task_type?: string;
  target?: any;
  studyPlan?: any;
  created_at: string;
  updated_at?: string;
}

export interface StudySession {
  id: number;
  student_id: number;
  study_plan_id: number;
  start_time: string;
  end_time?: string;
  duration_minutes?: number;
  topics_covered?: string[];
  notes?: string;
  status?: string;
  started_at?: string;
  task?: any;
}

export interface StudyQuiz {
  id: number;
  study_plan_id: number;
  title: string;
  description?: string;
  questions_count: number;
  score?: number;
  status: string;
  difficulty?: string;
  correct_answers?: number;
  total_questions?: number;
  student?: any;
  task?: any;
  created_at: string;
}

export interface StudyPlanNotification {
  id: number;
  study_plan_id: number;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  status?: string;
  user?: any;
  created_at: string;
}

// ============ PROMOTER MANAGEMENT ============

export interface PromoterApplication {
  id: string;
  user_id: string;
  full_name: string;
  phone: string;
  email: string;
  country: string;
  city: string;
  telegram?: string;
  whatsapp?: string;
  marketing_experience?: string;
  reason: string;
  payment_method: string;
  payment_email?: string;
  payment_phone?: string;
  additional_notes?: string;
  status: "pending" | "approved" | "rejected" | "suspended";
  rejection_reason?: string;
  reviewed_by?: string;
  created_at: string;
  updated_at: string;
}

export interface PromoterProfile {
  id: string;
  user_id: string;
  referral_code: string;
  referral_link: string;
  status: "active" | "suspended";
  total_referrals: number;
  active_referrals: number;
  premium_referrals: number;
  lifetime_earnings: number;
  wallet_balance: number;
  pending_commission: number;
  paid_commission: number;
  created_at: string;
}

export interface WalletData {
  balance: { pending: number; approved: number; paid: number };
  lifetime_earned: number;
  lifetime_withdrawn: number;
}

export interface CommissionRecord {
  id: string;
  promoter_id: string;
  referral_id: string;
  referral_name?: string;
  commission_type: "ad_revenue" | "premium_purchase";
  amount: number;
  currency: string;
  source: string;
  status: "pending" | "approved" | "paid" | "cancelled";
  calculation_details?: {
    impressions?: number;
    rpm?: number;
    ad_revenue?: number;
    commission_rate?: number;
    premium_price?: number;
  };
  created_at: string;
}

export interface WithdrawalRequest {
  id: string;
  promoter_id: string;
  amount: number;
  payment_method: string;
  account_details: Record<string, string>;
  status: "pending" | "approved" | "rejected" | "completed";
  transaction_reference?: string;
  admin_notes?: string;
  processed_by?: string;
  processed_at?: string;
  created_at: string;
}

export interface PromoterSettings {
  free_commission_percentage: number;
  premium_commission_percentage: number;
  min_withdrawal_amount: number;
  max_withdrawal_amount: number;
  payment_methods: string[];
  auto_approve_withdrawals: boolean;
  rpm_value: number | null;
}

export const promoterApi = {
  // ── Application ──
  getApplicationStatus: () => fetchApi<{ status: string; application?: PromoterApplication }>("/promoter/application-status"),
  submitApplication: (data: Record<string, any>) =>
    fetchApi<any>("/promoter/apply", { method: "POST", body: JSON.stringify(data) }),

  // ── Dashboard ──
  getDashboard: () => fetchApi<any>("/promoter/dashboard"),

  // ── Referral Links ──
  getLinks: () => fetchApi<PromoterProfile["referral_code"][]>("/affiliate/links"),

  // ── Wallet ──
  getWallet: () => fetchApi<WalletData>("/promoter/wallet"),
  getTransactions: (page: number = 1, perPage: number = 15) =>
    fetchApi<any>(`/promoter/wallet/transactions?page=${page}&per_page=${perPage}`),

  // ── Withdrawals ──
  getWithdrawals: (page: number = 1) => fetchApi<any>(`/promoter/withdrawals?page=${page}`),
  requestWithdrawal: (data: { amount: number; payment_method: string; account_details: Record<string, string>; notes?: string }) =>
    fetchApi<any>("/promoter/withdrawals/request", { method: "POST", body: JSON.stringify(data) }),

  // ── Commissions ──
  getCommissions: (params?: { status?: string; page?: number }) => {
    const query = new URLSearchParams();
    if (params?.status) query.append("status", params.status);
    if (params?.page) query.append("page", params.page.toString());
    const qs = query.toString();
    return fetchApi<any>(`/promoter/commissions${qs ? `?${qs}` : ""}`);
  },

  // ── Referrals ──
  getReferrals: () => fetchApi<any>("/promoter/referrals"),

  // ── Users ──
  getUsers: (page: number = 1) => fetchApi<any>(`/promoter/users?page=${page}`),
};

// ─── ADMIN PROMOTER API ───

export const adminPromoterApi = {
  // ── Dashboard ──
  getDashboard: () => fetchApi<any>("/admin/promoters/dashboard"),

  // ── Applications ──
  getApplications: (params?: { status?: string; search?: string; page?: number }) => {
    const query = new URLSearchParams();
    if (params?.status) query.append("status", params.status);
    if (params?.search) query.append("search", params.search);
    if (params?.page) query.append("page", params.page.toString());
    const qs = query.toString();
    return fetchApi<any>(`/admin/promoters/applications${qs ? `?${qs}` : ""}`);
  },
  approveApplication: (id: string) =>
    fetchApi<any>(`/admin/promoters/applications/${id}/approve`, { method: "POST" }),
  rejectApplication: (id: string, reason?: string) =>
    fetchApi<any>(`/admin/promoters/applications/${id}/reject`, { method: "POST", body: JSON.stringify({ reason }) }),

  // ── Promoters ──
  createPromoter: (data: any) =>
    fetchApi<any>("/admin/affiliate/promoters", { method: "POST", body: JSON.stringify(data) }),
  getPromoters: (params?: { status?: string; search?: string; page?: number; per_page?: number }) => {
    const query = new URLSearchParams();
    if (params?.status) query.append("status", params.status);
    if (params?.search) query.append("search", params.search);
    if (params?.page) query.append("page", params.page.toString());
    if (params?.per_page) query.append("per_page", params.per_page.toString());
    const qs = query.toString();
    return fetchApi<any>(`/admin/promoters${qs ? `?${qs}` : ""}`);
  },
  getPromoterDetail: (id: string) => fetchApi<any>(`/admin/promoters/${id}`),
  suspendPromoter: (id: string, reason?: string) =>
    fetchApi<any>(`/admin/promoters/${id}/suspend`, { method: "POST", body: JSON.stringify({ reason }) }),
  activatePromoter: (id: string) =>
    fetchApi<any>(`/admin/promoters/${id}/activate`, { method: "POST" }),

  // ── Referrals ──
  getReferrals: (promoterId: string, params?: { page?: number }) => {
    const query = new URLSearchParams();
    if (params?.page) query.append("page", params.page.toString());
    const qs = query.toString();
    return fetchApi<any>(`/admin/promoters/${promoterId}/referrals${qs ? `?${qs}` : ""}`);
  },

  // ── Wallet ──
  getWallet: (promoterId: string) => fetchApi<any>(`/admin/promoters/${promoterId}/wallet`),

  // ── Commissions ──
  getCommissions: (params?: { status?: string; promoter_id?: string; page?: number }) => {
    const query = new URLSearchParams();
    if (params?.status) query.append("status", params.status);
    if (params?.promoter_id) query.append("promoter_id", params.promoter_id);
    if (params?.page) query.append("page", params.page.toString());
    const qs = query.toString();
    return fetchApi<any>(`/admin/promoters/commissions${qs ? `?${qs}` : ""}`);
  },
  approveCommission: (id: string) =>
    fetchApi<any>(`/admin/promoters/commissions/${id}/approve`, { method: "POST" }),
  payCommission: (id: string) =>
    fetchApi<any>(`/admin/promoters/commissions/${id}/pay`, { method: "POST" }),
  cancelCommission: (id: string, reason?: string) =>
    fetchApi<any>(`/admin/promoters/commissions/${id}/cancel`, { method: "POST", body: JSON.stringify({ reason }) }),

  // ── Withdrawals ──
  getWithdrawals: (params?: { status?: string; promoter_id?: string; page?: number }) => {
    const query = new URLSearchParams();
    if (params?.status) query.append("status", params.status);
    if (params?.promoter_id) query.append("promoter_id", params.promoter_id);
    if (params?.page) query.append("page", params.page.toString());
    const qs = query.toString();
    return fetchApi<any>(`/admin/promoters/withdrawals${qs ? `?${qs}` : ""}`);
  },
  approveWithdrawal: (id: string) =>
    fetchApi<any>(`/admin/promoters/withdrawals/${id}/approve`, { method: "POST" }),
  rejectWithdrawal: (id: string, reason?: string) =>
    fetchApi<any>(`/admin/promoters/withdrawals/${id}/reject`, { method: "POST", body: JSON.stringify({ reason }) }),
  markWithdrawalPaid: (id: string, transactionRef?: string) =>
    fetchApi<any>(`/admin/promoters/withdrawals/${id}/pay`, { method: "POST", body: JSON.stringify({ transaction_reference: transactionRef }) }),

  // ── Analytics ──
  getAnalytics: () => fetchApi<any>("/admin/promoters/analytics"),

  // ── Settings ──
  getSettings: () => fetchApi<PromoterSettings>("/admin/promoters/settings"),
  updateSettings: (settings: Partial<PromoterSettings>) =>
    fetchApi<any>("/admin/promoters/settings", { method: "PUT", body: JSON.stringify(settings) }),
};

// ============ QUIZ ENGINE ADMIN (leagues + streak milestones) ============
// The backend exposes these at /api/v1/admin/* (canonical) with
// /api/v1/quiz-engine/admin/* aliases kept for the CMS. Quizzes are exams in
// the 'quiz' category — quiz CRUD itself lives in examApi.
export const quizEngineAdminApi = {
  // --- Leagues ---
  getLeagues: () => fetchApi<any>("/quiz-engine/admin/leagues"),
  createLeague: (data: any) =>
    fetchApi<any>("/quiz-engine/admin/leagues", { method: "POST", body: JSON.stringify(data) }),
  updateLeague: (id: number, data: any) =>
    fetchApi<any>(`/quiz-engine/admin/leagues/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteLeague: (id: number) =>
    fetchApi<any>(`/quiz-engine/admin/leagues/${id}`, { method: "DELETE" }),
  getLeagueLeaderboard: (id: number, period = "all_time", limit = 50) =>
    fetchApi<any>(`/quiz-engine/admin/leagues/${id}/leaderboard?period=${period}&limit=${limit}`),
  getLeagueParticipants: (id: number, params?: any) => {
    const query = params ? `?${new URLSearchParams(params).toString()}` : "";
    return fetchApi<any>(`/quiz-engine/admin/leagues/${id}/participants${query}`);
  },
  addLeagueParticipant: (id: number, studentId: number) =>
    fetchApi<any>(`/quiz-engine/admin/leagues/${id}/participants`, {
      method: "POST",
      body: JSON.stringify({ student_id: studentId }),
    }),
  removeLeagueParticipant: (id: number, studentId: number) =>
    fetchApi<any>(`/quiz-engine/admin/leagues/${id}/participants/${studentId}`, { method: "DELETE" }),

  // --- Streak milestones ---
  getStreakMilestones: () => fetchApi<any>("/quiz-engine/admin/streak-milestones"),
  createStreakMilestone: (data: any) =>
    fetchApi<any>("/quiz-engine/admin/streak-milestones", { method: "POST", body: JSON.stringify(data) }),
  updateStreakMilestone: (id: number, data: any) =>
    fetchApi<any>(`/quiz-engine/admin/streak-milestones/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteStreakMilestone: (id: number) =>
    fetchApi<any>(`/quiz-engine/admin/streak-milestones/${id}`, { method: "DELETE" }),
};

export const studyAdminApi = {
  getAtRiskStudents: (params?: any) => {
    const query = params ? `?${new URLSearchParams(params).toString()}` : "";
    return fetchApi<any>(`/admin/study/at-risk${query}`);
  },
  getAnalytics: () => fetchApi<any>("/admin/study/analytics"),
  getTasks: (params?: any) => {
    const query = params ? `?${new URLSearchParams(params).toString()}` : "";
    return fetchApi<any>(`/admin/study/tasks${query}`);
  },
  getTaskDetail: (id: number) => fetchApi<any>(`/admin/study/tasks/${id}`),
  getSessions: (params?: any) => {
    const query = params ? `?${new URLSearchParams(params).toString()}` : "";
    return fetchApi<any>(`/admin/study/sessions${query}`);
  },
  getQuizzes: (params?: any) => {
    const query = params ? `?${new URLSearchParams(params).toString()}` : "";
    return fetchApi<any>(`/admin/study/quizzes${query}`);
  },
  getQuizDetail: (id: number) => fetchApi<any>(`/admin/study/quizzes/${id}`),
  getProgress: (params?: any) => {
    const query = params ? `?${new URLSearchParams(params).toString()}` : "";
    return fetchApi<any>(`/admin/study/progress${query}`);
  },
  getNotifications: (params?: any) => {
    const query = params ? `?${new URLSearchParams(params).toString()}` : "";
    return fetchApi<any>(`/admin/study/notifications${query}`);
  },
  getSettings: () => fetchApi<any>("/admin/study/settings"),
  updateSettings: (settings: any) => fetchApi<any>("/admin/study/settings", { method: "PUT", body: JSON.stringify(settings) }),
  getStudentInsights: (studentId: number) => fetchApi<any>(`/admin/study/students/${studentId}/insights`),
  getBlueprintReadiness: (params?: any) => {
    const query = params ? `?${new URLSearchParams(params).toString()}` : "";
    return fetchApi<any>(`/admin/study/blueprint-readiness${query}`);
  },
  getStudyTime: (params?: any) => {
    const query = params ? `?${new URLSearchParams(params).toString()}` : "";
    return fetchApi<any>(`/admin/study/study-time${query}`);
  },
};

// ============ LEAGUE MANAGEMENT API ============

export interface League {
  id: number;
  name: string;
  slug: string;
  tier_order: number;
  min_xp: number;
  icon?: string | null;
  is_active: boolean;
  quizzes_count?: number;
  memberships_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface CreateLeaguePayload {
  name: string;
  slug?: string;
  tier_order?: number;
  min_xp?: number;
  icon?: string;
  is_active?: boolean;
}

export interface LeagueParticipant {
  membership_id: number;
  student_id: number;
  name: string;
  email: string;
  avatar?: string;
  joined_at: string;
}

export interface LeagueParticipantsResponse {
  current_page: number;
  per_page: number;
  total: number;
  total_pages: number;
  data: LeagueParticipant[];
}

export const adminLeagueApi = {
  getLeagues: () => fetchApi<League[]>("/admin/leagues"),
  createLeague: (data: CreateLeaguePayload) =>
    fetchApi<League>("/admin/leagues", { method: "POST", body: JSON.stringify(data) }),
  updateLeague: (id: number, data: Partial<CreateLeaguePayload>) =>
    fetchApi<League>(`/admin/leagues/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteLeague: (id: number) =>
    fetchApi<void>(`/admin/leagues/${id}`, { method: "DELETE" }),
  getParticipants: (leagueId: number, params?: { search?: string; page?: number; per_page?: number }) => {
    const query = new URLSearchParams();
    if (params?.search) query.append("search", params.search);
    if (params?.page) query.append("page", params.page.toString());
    if (params?.per_page) query.append("per_page", params.per_page.toString());
    const qs = query.toString();
    return fetchApi<LeagueParticipantsResponse>(`/admin/leagues/${leagueId}/participants${qs ? `?${qs}` : ""}`);
  },
  addParticipant: (leagueId: number, studentId: number) =>
    fetchApi<LeagueParticipant>(`/admin/leagues/${leagueId}/participants`, {
      method: "POST",
      body: JSON.stringify({ student_id: studentId }),
    }),
  removeParticipant: (leagueId: number, studentId: number) =>
    fetchApi<void>(`/admin/leagues/${leagueId}/participants/${studentId}`, { method: "DELETE" }),
};

// ============ STREAK MILESTONE MANAGEMENT API ============

/**
 * Admin-configurable streak milestone rewards. The backend applies these
 * idempotently on quiz finalization (streak day count -> reward XP); nothing
 * is hardcoded on the client or in business logic.
 */
export interface StreakMilestone {
  id: number;
  required_days: number;
  reward_xp: number;
  /** Streak freezes granted with the reward (0 = none). */
  reward_freezes?: number;
  name: string;
  description?: string | null;
  is_active: boolean;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface CreateStreakMilestonePayload {
  required_days: number;
  reward_xp: number;
  reward_freezes?: number;
  name: string;
  description?: string;
  is_active?: boolean;
  sort_order?: number;
}

export const streakMilestoneApi = {
  getAll: () => fetchApi<StreakMilestone[]>("/admin/streak-milestones"),
  create: (data: CreateStreakMilestonePayload) =>
    fetchApi<StreakMilestone>("/admin/streak-milestones", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<CreateStreakMilestonePayload>) =>
    fetchApi<StreakMilestone>(`/admin/streak-milestones/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: number) =>
    fetchApi<void>(`/admin/streak-milestones/${id}`, { method: "DELETE" }),
};

// ============ QUIZ RULES (XP, bonuses, streak freezes, live board) ============
// GET/PUT /admin/quiz-settings (backend QuizRules). Each rule comes with its
// own label, help text and limits, so the page draws whatever the API sends.
export interface QuizRule {
  key: string;
  value: number | string;
  default: number | string;
  type: "int" | "enum";
  label: string;
  help: string;
  min?: number | null;
  max?: number | null;
  options?: string[] | null;
}

export const quizRulesApi = {
  getAll: () => fetchApi<QuizRule[] | { data: QuizRule[] }>("/admin/quiz-settings"),
  update: (values: Record<string, number | string>) =>
    fetchApi<QuizRule[] | { data: QuizRule[] }>("/admin/quiz-settings", { method: "PUT", body: JSON.stringify(values) }),
};


// ============ ADMIN RESULTS (one quiz) ============
// GET /admin/results?exam_id= (role admin). Rows and summary come from the
// backend's AdminResultsService; scores are the backend's own numbers.
export interface AdminResultRow {
  id: number;
  student: { id: number; name?: string | null; email?: string | null; department_name?: string | null };
  status: string;
  score: number | null;
  correct_answers: number | null;
  total_questions: number | null;
  start_time: string | null;
  completed_at: string | null;
  time_taken_seconds: number | null;
  auto_submitted: boolean;
}

export interface AdminResultsSummary {
  total_attempts: number;
  unique_students: number;
  completed_attempts: number;
  in_progress_attempts: number;
  average_score: number | null;
}

export interface AdminResultsPage {
  results: AdminResultRow[];
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
  summary: AdminResultsSummary;
}

export const adminResultsApi = {
  forExam: (examId: number, params?: { page?: number; per_page?: number }) => {
    const query = new URLSearchParams({ exam_id: String(examId), sort: "score", direction: "desc" });
    query.set("page", String(params?.page ?? 1));
    query.set("per_page", String(params?.per_page ?? 25));
    return fetchApi<AdminResultsPage>(`/admin/results?${query.toString()}`, { cache: "no-store" });
  },
};
