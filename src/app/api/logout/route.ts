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
  console.log(`[Logout API] Trying primary backend: ${primaryUrl}`);
  
  // Try primary backend first with timeout
  try {
    const response = await fetchWithTimeout(primaryUrl, options, 3000);
    if (response.ok) {
      console.log(`[Logout API] Primary backend successful for ${path}`);
      return { response, backend: 'primary' };
    }
    console.warn(`[Logout API] Primary backend failed (${response.status}), trying fallback...`);
  } catch (error: any) {
    console.warn(`[Logout API] Primary backend unreachable, trying fallback:`, error.message);
  }

  // Try fallback backend
  console.log(`[Logout API] Trying fallback backend: ${fallbackUrl}`);
  try {
    const response = await fetchWithTimeout(fallbackUrl, options, 5000);
    if (response.ok) {
      console.log(`[Logout API] Fallback backend successful for ${path}`);
      return { response, backend: 'fallback' };
    }
    throw new Error(`Fallback backend returned ${response.status}`);
  } catch (error: any) {
    console.error(`[Logout API] Both backends failed for ${path}:`, error);
    throw new Error(`Both primary and fallback backends failed: ${error.message}`);
  }
}

export async function POST(request: NextRequest) {
  try {
    console.log('[Logout API] Processing logout request');

    // Get authorization header
    const authHeader = request.headers.get("authorization") || request.headers.get("Authorization");

    // Prepare request options
    const options: RequestInit = {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "X-Requested-With": "XMLHttpRequest",
        ...(authHeader ? { Authorization: authHeader } : {}),
      },
    };

    // Use intelligent fallback logic
    let response: Response;
    let backendUsed: string;
    
    if (process.env.NODE_ENV === 'development' && LARAVEL_API_URL !== PRODUCTION_API_URL) {
      // In development, try local backend first, then fallback to production
      const fallbackResult = await fetchWithFallback(
        `${LARAVEL_API_URL}/api/v1/logout`,
        `${PRODUCTION_API_URL}/api/v1/logout`,
        options,
        '/logout'
      );
      response = fallbackResult.response;
      backendUsed = fallbackResult.backend;
    } else {
      // Production or same URLs - use single backend
      const url = `${LARAVEL_API_URL}/api/v1/logout`;
      response = await fetchWithTimeout(url, options, 5000);
      backendUsed = 'primary';
    }

    console.log(`[Logout API] Using ${backendUsed} backend for logout`);

    // Handle 401 gracefully - token is already invalid/expired
    if (response.status === 401) {
      console.log('[Logout API] Token already invalid, logout successful');
      return NextResponse.json({ message: "Logged out successfully" }, { status: 200 });
    }

    if (!response.ok) {
      const responseText = await response.text().catch(() => "Unable to read response");
      let errorData: any = {};
      
      try {
        errorData = JSON.parse(responseText);
      } catch (e) {
        errorData = { message: response.statusText };
      }

      console.error(`[Logout API] Backend returned ${response.status}:`, {
        backend: backendUsed,
        status: response.status,
        statusText: response.statusText,
        body: responseText.substring(0, 200),
        parsed: errorData
      });

      return NextResponse.json(
        { 
          error: "Logout failed", 
          message: errorData.message || errorData.error || `Server error (${response.status})`,
          backend: backendUsed
        },
        { status: response.status }
      );
    }

    // Parse successful response
    const data = await response.json();
    console.log(`[Logout API] Logout successful using ${backendUsed} backend`);

    return NextResponse.json(data, { status: 200 });

  } catch (error: any) {
    console.error("[Logout API] Error:", error.message);
    
    // Check if it's a connection error
    const isConnectionError = error.code === 'ECONNREFUSED' || 
                               error.message?.includes('fetch failed') ||
                               error.message?.includes('connect') ||
                               error.message?.includes('aborted');
    
    if (isConnectionError) {
      // For logout, even if backend fails, we can still clear local session
      return NextResponse.json(
        { 
          message: "Logged out successfully (local session cleared)",
          warning: "Backend logout failed, but local session was cleared",
          backends: {
            local: LARAVEL_API_URL,
            production: PRODUCTION_API_URL
          }
        }, 
        { status: 200 }
      );
    }
    
    return NextResponse.json(
      { 
        error: "Logout service unavailable", 
        message: "An error occurred during logout. Please try again.",
        timestamp: new Date().toISOString(),
      }, 
      { status: 500 }
    );
  }
}

// GET method not supported for logout
export async function GET() {
  return NextResponse.json(
    { error: "Method not allowed", message: "POST method required for logout" },
    { status: 405 }
  );
}
