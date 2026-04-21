import { NextRequest, NextResponse } from "next/server";

// Backend configuration
const rawLaravelUrl = process.env.APP_URL || process.env.API_URL || process.env.NEXT_PUBLIC_API_URL ||
  'https://ofijan.barakaagroplc.com';
const productionFallbackUrl = process.env.PRODUCTION_API_URL || 'https://ofijan.barakaagroplc.com';
const LARAVEL_API_URL = rawLaravelUrl.replace(/\/api\/?$/, '');
const PRODUCTION_API_URL = productionFallbackUrl.replace(/\/api\/?$/, '');

// Login interface
interface LoginCredentials {
  email: string;
  password: string;
}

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
  console.log(`[Login API] Trying primary backend: ${primaryUrl}`);
  
  // Try primary backend first with timeout
  try {
    const response = await fetchWithTimeout(primaryUrl, options, 3000);
    if (response.ok) {
      console.log(`[Login API] Primary backend successful for ${path}`);
      return { response, backend: 'primary' };
    }
    console.warn(`[Login API] Primary backend failed (${response.status}), trying fallback...`);
  } catch (error: any) {
    console.warn(`[Login API] Primary backend unreachable, trying fallback:`, error.message);
  }

  // Try fallback backend
  console.log(`[Login API] Trying fallback backend: ${fallbackUrl}`);
  try {
    const response = await fetchWithTimeout(fallbackUrl, options, 5000);
    if (response.ok) {
      console.log(`[Login API] Fallback backend successful for ${path}`);
      return { response, backend: 'fallback' };
    }
    throw new Error(`Fallback backend returned ${response.status}`);
  } catch (error: any) {
    console.error(`[Login API] Both backends failed for ${path}:`, error);
    throw new Error(`Both primary and fallback backends failed: ${error.message}`);
  }
}

export async function POST(request: NextRequest) {
  try {
    console.log('[Login API] Processing login request');

    // Parse request body
    const body: LoginCredentials = await request.json();
    const { email, password } = body;

    // Validate inputs
    if (!email || !password) {
      return NextResponse.json(
        { error: "Validation failed", message: "Email and password are required" },
        { status: 400 }
      );
    }

    // Prepare request options for backend
    const options: RequestInit = {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "X-Requested-With": "XMLHttpRequest",
      },
      body: JSON.stringify({ email, password }),
    };

    // Use intelligent fallback logic
    let response: Response;
    let backendUsed: string;
    
    if (process.env.NODE_ENV === 'development' && LARAVEL_API_URL !== PRODUCTION_API_URL) {
      // In development, try local backend first, then fallback to production
      const fallbackResult = await fetchWithFallback(
        `${LARAVEL_API_URL}/api/login`,
        `${PRODUCTION_API_URL}/api/login`,
        options,
        '/login'
      );
      response = fallbackResult.response;
      backendUsed = fallbackResult.backend;
    } else {
      // Production or same URLs - use single backend
      const url = `${LARAVEL_API_URL}/api/login`;
      response = await fetchWithTimeout(url, options, 5000);
      backendUsed = 'primary';
    }

    console.log(`[Login API] Using ${backendUsed} backend for login`);

    if (!response.ok) {
      const responseText = await response.text().catch(() => "Unable to read response");
      let errorData: any = {};
      
      try {
        errorData = JSON.parse(responseText);
      } catch (e) {
        errorData = { message: response.statusText };
      }

      console.error(`[Login API] Backend returned ${response.status}:`, {
        backend: backendUsed,
        status: response.status,
        statusText: response.statusText,
        body: responseText.substring(0, 200),
        parsed: errorData
      });

      // Handle specific error codes
      if (response.status === 401) {
        const errorMessage = errorData.message || "Invalid email or password";
        console.error(`[Login API] Authentication failed:`, errorMessage);
        
        return NextResponse.json(
          { 
            success: false,
            error: "Authentication failed", 
            message: errorMessage,
            backend: backendUsed,
            status: 401
          },
          { status: 401 }
        );
      }

      if (response.status === 422 && errorData.errors) {
        const validationErrors = Object.values(errorData.errors).flat().join(', ');
        return NextResponse.json(
          { 
            success: false,
            error: "Validation failed", 
            message: `Validation error: ${validationErrors}`,
            backend: backendUsed,
            status: 422
          },
          { status: 422 }
        );
      }

      const errorMessage = errorData.message || errorData.error || `Server error (${response.status})`;
      console.error(`[Login API] Returning error to client:`, errorMessage);
      
      return NextResponse.json(
        { 
          success: false,
          error: "Login failed", 
          message: errorMessage,
          backend: backendUsed,
          status: response.status
        },
        { status: response.status }
      );
    }

    // Parse successful response
    const data = await response.json();
    console.log(`[Login API] Login successful using ${backendUsed} backend for:`, email);

    // Add security headers
    const responseHeaders = new Headers();
    responseHeaders.set("Content-Type", "application/json");
    responseHeaders.set("X-Content-Type-Options", "nosniff");
    responseHeaders.set("X-Frame-Options", "DENY");
    responseHeaders.set("X-XSS-Protection", "1; mode=block");

    // Forward Set-Cookie headers from Laravel backend
    const setCookieHeader = response.headers.get("set-cookie");
    if (setCookieHeader) {
      responseHeaders.set("Set-Cookie", setCookieHeader);
    }

    return NextResponse.json(data, {
      status: 200,
      headers: responseHeaders,
    });

  } catch (error: any) {
    console.error("[Login API] Error:", error.message);
    
    // Check if it's a connection error
    const isConnectionError = error.code === 'ECONNREFUSED' || 
                               error.message?.includes('fetch failed') ||
                               error.message?.includes('connect') ||
                               error.message?.includes('aborted');
    
    const sanitizedError = {
      error: isConnectionError ? "Backend server is not running" : "Login service unavailable",
      message: isConnectionError 
        ? "Cannot connect to authentication server. Please ensure your local backend is running on port 8000."
        : "An error occurred during login. Please try again.",
      timestamp: new Date().toISOString(),
      backends: {
        local: LARAVEL_API_URL,
        production: PRODUCTION_API_URL
      }
    };
    
    return NextResponse.json(sanitizedError, { status: 502 });
  }
}

// GET method not supported for login
export async function GET() {
  return NextResponse.json(
    { error: "Method not allowed", message: "POST method required for login" },
    { status: 405 }
  );
}
