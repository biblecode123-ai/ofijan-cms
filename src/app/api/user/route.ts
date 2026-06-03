import { NextRequest, NextResponse } from "next/server";

// Backend configuration
const rawLaravelUrl = process.env.APP_URL || process.env.API_URL || process.env.NEXT_PUBLIC_API_URL ||
  'https://ofijan.barakaagroplc.com';
const productionFallbackUrl = process.env.PRODUCTION_API_URL || 'https://ofijan.barakaagroplc.com';
const LARAVEL_API_URL = rawLaravelUrl.replace(/\/api\/?$/, '');
const PRODUCTION_API_URL = productionFallbackUrl.replace(/\/api\/?$/, '');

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
  path: string
): Promise<{ response: Response; backend: string }> {
  console.log(`[User API] Trying primary backend: ${primaryUrl}`);
  
  // Try primary backend first with timeout
  try {
    const response = await fetchWithTimeout(primaryUrl, options, 3000);
    if (response.ok) {
      console.log(`[User API] Primary backend successful for ${path}`);
      return { response, backend: 'primary' };
    }
    console.warn(`[User API] Primary backend failed (${response.status}), trying fallback...`);
  } catch (error: any) {
    console.warn(`[User API] Primary backend unreachable, trying fallback:`, error.message);
  }

  // Try fallback backend
  console.log(`[User API] Trying fallback backend: ${fallbackUrl}`);
  try {
    const response = await fetchWithTimeout(fallbackUrl, options, 5000);
    if (response.ok) {
      console.log(`[User API] Fallback backend successful for ${path}`);
      return { response, backend: 'fallback' };
    }
    throw new Error(`Fallback backend returned ${response.status}`);
  } catch (error: any) {
    console.error(`[User API] Both backends failed for ${path}:`, error);
    throw new Error(`Both primary and fallback backends failed: ${error.message}`);
  }
}

export async function GET(request: NextRequest) {
  try {
    console.log('[User API] Processing user info request');

    // Get authorization header
    const authHeader = request.headers.get("authorization") || request.headers.get("Authorization");

    if (!authHeader) {
      return NextResponse.json(
        { error: "Authentication required", message: "No authentication token provided" },
        { status: 401 }
      );
    }

    // Prepare request options
    const options: RequestInit = {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "X-Requested-With": "XMLHttpRequest",
        Authorization: authHeader,
      },
    };

    // Use intelligent fallback logic
    let response: Response;
    let backendUsed: string;
    
    if (process.env.NODE_ENV === 'development' && LARAVEL_API_URL !== PRODUCTION_API_URL) {
      // In development, try local backend first, then fallback to production
      const fallbackResult = await fetchWithFallback(
        `${LARAVEL_API_URL}/api/user`,
        `${PRODUCTION_API_URL}/api/user`,
        options,
        '/user'
      );
      response = fallbackResult.response;
      backendUsed = fallbackResult.backend;
    } else {
      // Production or same URLs - use single backend
      const url = `${LARAVEL_API_URL}/api/user`;
      response = await fetchWithTimeout(url, options, 5000);
      backendUsed = 'primary';
    }

    console.log(`[User API] Using ${backendUsed} backend for user info`);

    if (!response.ok) {
      const responseText = await response.text().catch(() => "Unable to read response");
      let errorData: any = {};
      
      try {
        errorData = JSON.parse(responseText);
      } catch (e) {
        errorData = { message: response.statusText };
      }

      console.error(`[User API] Backend returned ${response.status}:`, {
        backend: backendUsed,
        status: response.status,
        statusText: response.statusText,
        body: responseText.substring(0, 200),
        parsed: errorData
      });

      // Handle 401 gracefully — pass through the backend's actual error message
      if (response.status === 401) {
        return NextResponse.json(
          { error: "Authentication failed", message: errorData.message || errorData.error || "Invalid or expired token" },
          { status: 401 }
        );
      }

      return NextResponse.json(
        { 
          error: "Failed to get user info", 
          message: errorData.message || errorData.error || `Server error (${response.status})`,
          backend: backendUsed
        },
        { status: response.status }
      );
    }

    // Parse successful response
    const data = await response.json();
    console.log(`[User API] User info retrieved successfully using ${backendUsed} backend`);

    return NextResponse.json(data, { status: 200 });

  } catch (error: any) {
    console.error("[User API] Error:", error.message);
    
    // Check if it's a connection error
    const isConnectionError = error.code === 'ECONNREFUSED' || 
                               error.message?.includes('fetch failed') ||
                               error.message?.includes('connect') ||
                               error.message?.includes('aborted');
    
    const sanitizedError = {
      error: isConnectionError ? "Backend server is not running" : "User service unavailable",
      message: isConnectionError 
        ? "Cannot connect to authentication server. Please ensure your local backend is running on port 8000."
        : "An error occurred while retrieving user information. Please try again.",
      timestamp: new Date().toISOString(),
      backends: {
        local: LARAVEL_API_URL,
        production: PRODUCTION_API_URL
      }
    };
    
    return NextResponse.json(sanitizedError, { status: 502 });
  }
}

// POST method not supported for user endpoint
export async function POST() {
  return NextResponse.json(
    { error: "Method not allowed", message: "GET method required for user info" },
    { status: 405 }
  );
}
