// Reusable fetcher function for React Query
// Uses the same API configuration as api.ts

// Determine if we're running on the server or client
const isServer = typeof window === 'undefined';

// Use same API URL logic as api.ts
const DIRECT_API_URL = process.env.NEXT_PUBLIC_API_URL || 
                       process.env.API_URL || 
                       'https://ofijan.barakaagroplc.com/api';
const API_URL = isServer ? (process.env.API_URL || DIRECT_API_URL) : DIRECT_API_URL;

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
    throw new Error(`API Error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  
  // Handle Laravel API responses that wrap data in a 'data' property
  if (data && data.data) {
    if (typeof data.current_page !== 'undefined' && Array.isArray(data.data)) {
      return data;
    }
    return data.data;
  }
  
  return data;
}

/**
 * Fetcher for POST requests
 * @param key - Array of strings representing the query key
 * @param data - Data to send in the request body
 * @returns Promise with the fetched data
 */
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
    throw new Error(`API Error: ${response.status} ${response.statusText}`);
  }

  const responseData = await response.json();
  
  if (responseData && responseData.data) {
    return responseData.data;
  }
  
  return responseData;
}

/**
 * Fetcher for PUT requests
 * @param key - Array of strings representing the query key
 * @param data - Data to send in the request body
 * @returns Promise with the fetched data
 */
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
    throw new Error(`API Error: ${response.status} ${response.statusText}`);
  }

  const responseData = await response.json();
  
  if (responseData && responseData.data) {
    return responseData.data;
  }
  
  return responseData;
}

/**
 * Fetcher for DELETE requests
 * @param key - Array of strings representing the query key
 * @returns Promise with the fetched data
 */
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
    throw new Error(`API Error: ${response.status} ${response.statusText}`);
  }

  const responseData = await response.json();
  
  if (responseData && responseData.data) {
    return responseData.data;
  }
  
  return responseData;
}

