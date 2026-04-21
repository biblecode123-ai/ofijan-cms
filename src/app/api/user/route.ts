import { NextRequest, NextResponse } from "next/server";

// Backend configuration
const rawLaravelUrl = process.env.APP_URL || process.env.API_URL || process.env.NEXT_PUBLIC_API_URL ||
  'https://ofijan.barakaagroplc.com';
const productionFallbackUrl = process.env.PRODUCTION_API_URL || 'https://ofijan.barakaagroplc.com';
const LARAVEL_API_URL = rawLaravelUrl.replace(/\/api\/?$/, '');
const PRODUCTION_API_URL = productionFallbackUrl.replace(/\/api\/?$/, '');

// Fallback fetch function
async function fetchWithFallback(
  primaryUrl: string,
  fallbackUrl: string,
  options: RequestInit,
  path: string
): Promise<{ response: Response; backend: string }> {
  // Try primary backend first
  try {
    const response = await fetch(primaryUrl, options);
    if (response.ok) {
      return { response, backend: 'primary' };
    }
    console.warn(`[User API] Primary backend failed (${response.status}), trying fallback...`);
  } catch (error: any) {
    console.warn(`[User API] Primary backend unreachable, trying fallback:`, error.message);
  }

  // Try fallback backend
  try {
    const response = await fetch(fallbackUrl, options);
    if (response.ok) {
      console.log(`[User API] Using fallback backend for ${path}`);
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

    // Use fallback logic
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
      response = await fetch(url, options);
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
        status: response.status,
        statusText: response.statusText,
        body: responseText.substring(0, 200),
        parsed: errorData
      });

      // Handle 401 gracefully
      if (response.status === 401) {
        return NextResponse.json(
          { error: "Authentication failed", message: "Invalid or expired token" },
          { status: 401 }
        );
      }

      return NextResponse.json(
        { 
          error: "Failed to get user info", 
          message: errorData.message || errorData.error || `Server error (${response.status})` 
        },
        { status: response.status }
      );
    }

    // Parse successful response
    const data = await response.json();
    console.log('[User API] User info retrieved successfully');

    return NextResponse.json(data, { status: 200 });

  } catch (error: any) {
    console.error("[User API] Error:", error.message);
    
    // Check if it's a connection error
    const isConnectionError = error.code === 'ECONNREFUSED' || 
                               error.message?.includes('fetch failed') ||
                               error.message?.includes('connect');
    
    const sanitizedError = {
      error: isConnectionError ? "Backend server is not running" : "User service unavailable",
      message: isConnectionError 
        ? "Cannot connect to authentication server. Please try again later."
        : "An error occurred while retrieving user information. Please try again.",
      timestamp: new Date().toISOString(),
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
