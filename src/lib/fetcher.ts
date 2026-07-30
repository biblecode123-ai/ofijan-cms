// Reusable fetcher function for React Query
// Uses the same API configuration as api.ts

// Use the Next.js proxy on the client, direct URL on the server
const isServer = typeof window === 'undefined';
const API_URL = isServer 
  ? (process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 'https://ofijan.barakaagroplc.com/api/v1')
  : '/api/v1';

// Auth token storage - with better error handling for SSR
const getToken = () => {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const token = localStorage.getItem("token");
    if (!token) {
      return null;
    }
    return token;
  } catch (error) {
    console.error("[Fetcher] Error accessing localStorage:", error);
    return null;
  }
};

/**
 * Handle 401 responses — only dispatches auth:token-expired for
 * CRITICAL endpoints (/user, /login, /logout). Non-critical endpoints
 * (dashboard stats, BI data, etc.) NEVER trigger session termination
 * (matching api.ts behavior). Debounced to at most once per 2 seconds.
 *
 * CRITICAL: The token is ONLY removed when the event is dispatched.
 * During the debounce window, the token is NOT removed — it was already
 * removed by the first dispatch and restored from backup by the listener.
 * Removing without dispatching causes the token to stay missing forever.
 */
let _lastDispatchTime = 0;

const isCriticalEndpoint = (endpoint?: string): boolean => {
  if (!endpoint) return false;
  if (endpoint.includes('/login') || endpoint.includes('/logout')) return true;
  // Match /user ONLY as a complete path segment — NOT /users or /users/*
  return /(^|\/)user(\/|$)/i.test(endpoint);
};

const handleAuthError = (endpoint?: string) => {
  if (typeof window === "undefined") return;
  if (!isCriticalEndpoint(endpoint)) return;

  const now = Date.now();
  const msSinceLastDispatch = now - _lastDispatchTime;

  // Only remove the token when dispatching the event. During the 2-second
  // debounce window, the token is NOT removed — it was already removed by
  // the first dispatch, and the auth-store listener restored it from backup.
  // Removing the token WITHOUT dispatching the event is the root cause of
  // the auto-logout: the listener never fires, so the backup restore never
  // executes, and the token stays missing.
  if (msSinceLastDispatch > 2000 || _lastDispatchTime === 0) {
    localStorage.removeItem("token");
    _lastDispatchTime = now;
    window.dispatchEvent(new CustomEvent('auth:token-expired'));
  }
};

/**
 * Build URL from key array, handling objects as query parameters
 */
function buildUrl(key: any[]): string {
  const parts = key.filter(k => typeof k === 'string');
  const objects = key.filter(k => typeof k === 'object' && k !== null);
  
  let url = parts.join("/");
  
  if (objects.length > 0) {
    const params = new URLSearchParams();
    objects.forEach(obj => {
      Object.entries(obj).forEach(([k, v]) => {
        if (v !== undefined && v !== null) {
          params.append(k, String(v));
        }
      });
    });
    const queryString = params.toString();
    if (queryString) {
      url += (url.includes("?") ? "&" : "?") + queryString;
    }
  }
  
  return url;
}

/**
 * Generic fetcher function for React Query
 * @param key - Array of strings or objects representing the query key
 * @returns Promise with the fetched data
 */
export async function fetcher<T>(key: any[]): Promise<T> {
  const endpoint = buildUrl(key);
  const fullUrl = `${API_URL}${endpoint}`;
  const token = getToken();

  const headers: HeadersInit = {
    "Content-Type": "application/json",
    "Accept": "application/json",
    "X-Requested-With": "XMLHttpRequest",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const response = await fetch(fullUrl, {
    headers,
    credentials: "include",
    mode: "cors",
  });

  if (!response.ok) {
    if (response.status === 401) {
      handleAuthError(endpoint);
    }
    throw new Error(`API Error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  
  if (data && data.data) {
    if (typeof data.current_page !== 'undefined' && Array.isArray(data.data)) {
      return data;
    }
    return data.data;
  }
  
  return data;
}

export async function postFetcher<T>(key: any[], data: any): Promise<T> {
  const endpoint = buildUrl(key);
  const fullUrl = `${API_URL}${endpoint}`;
  const token = getToken();

  const headers: HeadersInit = {
    "Content-Type": "application/json",
    "Accept": "application/json",
    "X-Requested-With": "XMLHttpRequest",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const response = await fetch(fullUrl, {
    method: "POST",
    headers,
    credentials: "include",
    mode: "cors",
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    if (response.status === 401) {
      handleAuthError(endpoint);
    }
    throw new Error(`API Error: ${response.status} ${response.statusText}`);
  }

  const responseData = await response.json();
  
  if (responseData && responseData.data) {
    return responseData.data;
  }
  
  return responseData;
}

export async function putFetcher<T>(key: any[], data: any): Promise<T> {
  const endpoint = buildUrl(key);
  const fullUrl = `${API_URL}${endpoint}`;
  const token = getToken();

  const headers: HeadersInit = {
    "Content-Type": "application/json",
    "Accept": "application/json",
    "X-Requested-With": "XMLHttpRequest",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const response = await fetch(fullUrl, {
    method: "PUT",
    headers,
    credentials: "include",
    mode: "cors",
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    if (response.status === 401) {
      handleAuthError(endpoint);
    }
    throw new Error(`API Error: ${response.status} ${response.statusText}`);
  }

  const responseData = await response.json();
  
  if (responseData && responseData.data) {
    return responseData.data;
  }
  
  return responseData;
}

export async function deleteFetcher<T>(key: any[]): Promise<T> {
  const endpoint = buildUrl(key);
  const fullUrl = `${API_URL}${endpoint}`;
  const token = getToken();

  const headers: HeadersInit = {
    "Content-Type": "application/json",
    "Accept": "application/json",
    "X-Requested-With": "XMLHttpRequest",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const response = await fetch(fullUrl, {
    method: "DELETE",
    headers,
    credentials: "include",
    mode: "cors",
  });

  if (!response.ok) {
    if (response.status === 401) {
      handleAuthError(endpoint);
    }
    throw new Error(`API Error: ${response.status} ${response.statusText}`);
  }

  const responseData = await response.json();
  
  if (responseData && responseData.data) {
    return responseData.data;
  }
  
  return responseData;
}

