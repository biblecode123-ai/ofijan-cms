/**
 * API Health Check & Retry Utilities
 * Provides health checking, retry logic, and graceful degradation for API failures
 */

const DEFAULT_TIMEOUT = 5000;
const DEFAULT_RETRIES = 3;
const DEFAULT_DELAY = 2000;

export interface HealthCheckResult {
  healthy: boolean;
  status?: number;
  error?: string;
  responseTime: number;
}

/**
 * Check if the API is healthy
 * @param endpoint - Health check endpoint (default: /api/health)
 * @param timeout - Timeout in milliseconds
 */
export async function checkAPIHealth(
  endpoint: string = "/api/v1/health",
  timeout: number = DEFAULT_TIMEOUT
): Promise<HealthCheckResult> {
  const startTime = performance.now();
  
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);
    
    // Get token from localStorage if available
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    
    const response = await fetch(endpoint, {
      signal: controller.signal,
      method: "GET",
      cache: "no-store",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    
    clearTimeout(timeoutId);
    
    const responseTime = Math.round(performance.now() - startTime);
    
    return {
      healthy: response.ok,
      status: response.status,
      responseTime,
    };
  } catch (error: any) {
    const responseTime = Math.round(performance.now() - startTime);
    
    return {
      healthy: false,
      error: error.name === "AbortError" ? "Request timed out" : error.message,
      responseTime,
    };
  }
}

/**
 * Wait for API to become available with retries
 * @param maxRetries - Maximum number of retry attempts
 * @param delay - Base delay between retries (increases exponentially)
 * @param endpoint - Health check endpoint
 */
export async function waitForAPI(
  maxRetries: number = DEFAULT_RETRIES,
  delay: number = DEFAULT_DELAY,
  endpoint: string = "/api/v1/health"
): Promise<boolean> {
  for (let i = 0; i < maxRetries; i++) {
    const health = await checkAPIHealth(endpoint);
    
    if (health.healthy) {
      console.log(`[API Health] Backend available after ${i + 1} attempt(s)`);
      return true;
    }
    
    if (i < maxRetries - 1) {
      const waitTime = delay * Math.pow(2, i); // Exponential backoff
      console.log(`[API Health] Attempt ${i + 1} failed, retrying in ${waitTime}ms...`);
      await new Promise((resolve) => setTimeout(resolve, waitTime));
    }
  }
  
  console.error(`[API Health] Backend unavailable after ${maxRetries} attempts`);
  return false;
}

/**
 * Fetch with retry logic and exponential backoff
 * @param url - URL to fetch
 * @param options - Fetch options
 * @param maxRetries - Maximum number of retries
 */
export async function fetchWithRetry<T = any>(
  url: string,
  options: RequestInit = {},
  maxRetries: number = DEFAULT_RETRIES
): Promise<T> {
  let lastError: Error | null = null;
  
  for (let i = 0; i < maxRetries; i++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);
      
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });
      
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      // Check if response is JSON
      const contentType = response.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        return await response.json();
      }
      
      return await response.text() as unknown as T;
      
    } catch (error: any) {
      lastError = error;
      
      // Don't retry on 401/403 (authentication/authorization errors)
      if (error.message?.includes("401") || error.message?.includes("403")) {
        throw error;
      }
      
      if (i < maxRetries - 1) {
        const delay = 1000 * Math.pow(2, i);
        console.warn(`[Fetch Retry] Attempt ${i + 1} failed for ${url}, retrying in ${delay}ms...`);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
  
  throw lastError || new Error(`Failed to fetch ${url} after ${maxRetries} attempts`);
}

/**
 * Create a wrapped API function with retry logic
 * @param apiFunction - Original API function
 * @param maxRetries - Maximum retries
 */
export function withRetry<T extends (...args: any[]) => Promise<any>>(
  apiFunction: T,
  maxRetries: number = DEFAULT_RETRIES
): T {
  return (async (...args: Parameters<T>): Promise<ReturnType<T>> => {
    let lastError: Error | null = null;
    
    for (let i = 0; i < maxRetries; i++) {
      try {
        return await apiFunction(...args);
      } catch (error: any) {
        lastError = error;
        
        // Don't retry on auth errors
        if (error.status === 401 || error.status === 403) {
          throw error;
        }
        
        if (i < maxRetries - 1) {
          const delay = 1000 * Math.pow(2, i);
          console.warn(`[API Retry] Attempt ${i + 1} failed, retrying in ${delay}ms...`);
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }
    
    throw lastError || new Error("API call failed after retries");
  }) as T;
}

/**
 * Execute multiple API calls with graceful degradation
 * Returns successful results and logs failures without crashing
 */
export async function fetchWithGracefulDegradation<T extends Record<string, any>>(
  apiCalls: { [K in keyof T]: () => Promise<T[K]> }
): Promise<{ [K in keyof T]: T[K] | null }> {
  const results = await Promise.allSettled(
    Object.entries(apiCalls).map(async ([key, fn]) => ({
      key,
      result: await fn(),
    }))
  );
  
  const output = {} as { [K in keyof T]: T[K] | null };
  
  results.forEach((result, index) => {
    const key = Object.keys(apiCalls)[index] as keyof T;
    
    if (result.status === "fulfilled") {
      output[key] = (result.value as any).result;
    } else {
      console.warn(`[Graceful Degradation] ${String(key)} failed:`, result.reason);
      output[key] = null;
    }
  });
  
  return output;
}

/**
 * Debounce function for API calls
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout | null = null;
  
  return (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

/**
 * Check API status with detailed diagnostics
 */
export async function diagnoseAPIIssues(): Promise<{
  canConnect: boolean;
  corsEnabled: boolean;
  authWorking: boolean;
  issues: string[];
}> {
  const issues: string[] = [];
  
  // Test 1: Basic connectivity
  let canConnect = false;
  try {
    const health = await checkAPIHealth("/api/v1/health", 3000);
    canConnect = health.healthy;
    if (!health.healthy) {
      issues.push(`Health check failed: ${health.error || "Unknown error"}`);
    }
  } catch (e: any) {
    issues.push(`Cannot connect to backend: ${e.message}`);
  }
  
  // Test 2: Check CORS
  let corsEnabled = false;
  try {
    const response = await fetch("/api/v1/health", { method: "OPTIONS" });
    corsEnabled = response.ok;
  } catch {
    issues.push("CORS preflight check failed");
  }
  
  // Test 3: Check auth (if token exists)
  let authWorking = false;
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  if (token) {
    try {
      const response = await fetch("/api/v1/user", {
        headers: { Authorization: `Bearer ${token}` },
      });
      authWorking = response.ok;
      if (!response.ok) {
        issues.push(`Authentication check failed: ${response.status}`);
      }
    } catch (e: any) {
      issues.push(`Auth verification error: ${e.message}`);
    }
  } else {
    issues.push("No authentication token found");
  }
  
  return { canConnect, corsEnabled, authWorking, issues };
}
