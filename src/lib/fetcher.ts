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
 * Handle 401 responses with accumulation (matching api.ts behavior).
 * Accumulates errors across multiple endpoints before dispatching
 * auth:token-expired, preventing a single 401 from destroying the session.
 */
let _authErrorCount = 0;
let _authErrorEndpoints = new Set<string>();
let _lastAuthErrorTime = 0;
let _lastDispatchTime = 0;
let _authErrorTimer: ReturnType<typeof setTimeout> | null = null;

const handleAuthError = (endpoint?: string) => {
  if (typeof window !== "undefined") {
    const now = Date.now();

    if (now - _lastAuthErrorTime > 10000) {
      _authErrorCount = 0;
      _authErrorEndpoints = new Set();
    }

    const msSinceLastDispatch = now - _lastDispatchTime;
    _lastAuthErrorTime = now;

    const isCritical =
      endpoint &&
      (endpoint.includes('/login') ||
       endpoint.includes('/user') ||
       endpoint.includes('/logout'));

    if (isCritical) {
      _authErrorCount = 3;
    } else {
      _authErrorCount++;
      if (endpoint) _authErrorEndpoints.add(endpoint);
    }

    if (_authErrorTimer) {
      clearTimeout(_authErrorTimer);
      _authErrorTimer = null;
    }

    const uniqueEndpoints = _authErrorEndpoints.size;
    const shouldDispatch =
      _authErrorCount >= 3 || isCritical || uniqueEndpoints >= 2;

    if (shouldDispatch) {
      localStorage.removeItem("token");
      if (msSinceLastDispatch > 2000 || _lastDispatchTime === 0) {
        _lastDispatchTime = now;
        window.dispatchEvent(new CustomEvent('auth:token-expired'));
      }
    } else {
      _authErrorTimer = setTimeout(() => {
        if (_authErrorCount >= 2) {
          localStorage.removeItem("token");
          window.dispatchEvent(new CustomEvent('auth:token-expired'));
        }
        _authErrorTimer = null;
      }, 8000);
    }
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

