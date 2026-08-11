// Reusable fetcher function for React Query
// Uses the same API configuration as api.ts

import { handleIdentity401 } from "@/lib/auth-expiry";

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
const handleAuthError = (endpoint?: string) => {
  if (typeof window === "undefined") return;

  // Identity endpoints: the token itself is dead -> try silent refresh once;
  // handleIdentity401 only wipes the session if the refresh fails.
  if (isIdentityEndpoint(endpoint)) {
    handleIdentity401();
    return;
  }

  // Data endpoint 401: don't wipe the session. Verify the token via /user
  // (debounced); only a 401 from that identity check signals a dead token.
  verifySessionOnData401();
};
  // Data endpoint 401: don't wipe the session. Verify the token via /user
  // (debounced); only a 401 from that identity check signals a dead token.
  verifySessionOnData401();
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

