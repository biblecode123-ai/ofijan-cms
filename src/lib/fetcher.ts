// Reusable fetcher function for React Query
// Uses the existing API structure from api.ts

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

const PROXY_API_URL = "/api";

/**
 * Generic fetcher function for React Query
 * @param key - Array of strings representing the query key
 * @returns Promise with the fetched data
 */
export async function fetcher<T>(key: string[]): Promise<T> {
  const endpoint = key.join("/");
  const fullUrl = `${PROXY_API_URL}${endpoint}`;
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
export async function postFetcher<T>(key: string[], data: any): Promise<T> {
  const endpoint = key.join("/");
  const fullUrl = `${PROXY_API_URL}${endpoint}`;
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
export async function putFetcher<T>(key: string[], data: any): Promise<T> {
  const endpoint = key.join("/");
  const fullUrl = `${PROXY_API_URL}${endpoint}`;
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
export async function deleteFetcher<T>(key: string[]): Promise<T> {
  const endpoint = key.join("/");
  const fullUrl = `${PROXY_API_URL}${endpoint}`;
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
