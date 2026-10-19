import { NextRequest, NextResponse } from "next/server";
import { getBackendBaseUrl, getBackendApiUrl } from "@/lib/backend-url";

// Backend configuration (resolver ignores localhost URLs when running on Vercel
// to prevent 502 errors from serverless functions reaching an unreachable host)
const LARAVEL_API_URL = getBackendBaseUrl();

/**
 * Backend login endpoints, in the order the CMS tries them.
 *
 * 1. POST /api/login — the unversioned mirror (routes/api/legacy.php in the
 *    Laravel backend). This is the CMS's own entry point: it authenticates
 *    EVERY role (admin, teacher, encoder, promoter, student).
 * 2. POST /api/v1/login — the ONLINE EXAMINATION PORTAL's endpoint. The
 *    backend deliberately refuses privileged roles there
 *    (Api\V1\Auth\AuthController::login answers 403 "The online examination
 *    portal is available to student accounts only."), so it is only a
 *    last-resort fallback for backend builds that no longer expose the
 *    unversioned route. The exam portal itself keeps using /api/v1/login
 *    directly and must keep refusing staff accounts.
 */
const LOGIN_ENDPOINTS = ["/login", "/v1/login"];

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

    // Always use production backend
    let response: Response | null = null;
    let backendUsed = "";
    let lastFetchError: any = null;

    for (const endpoint of LOGIN_ENDPOINTS) {
      const url = getBackendApiUrl(endpoint);
      console.log(`[Login API] Requesting: ${url}`);

      try {
        const res = await fetchWithTimeout(url, options, 5000);

        // 404/405 means this backend build does not expose that path — try
        // the next one. Every other status is a real answer and is final.
        if (res.status === 404 || res.status === 405) {
          console.warn(`[Login API] ${url} is not available (${res.status}), trying the next endpoint`);
          continue;
        }

        response = res;
        backendUsed = endpoint;
        break;
      } catch (fetchErr: any) {
        lastFetchError = fetchErr;
        console.error(`[Login API] Fetch failed to ${url}:`, fetchErr.message);
      }
    }

    if (!response) {
      throw lastFetchError || new Error("No login endpoint answered");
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

    // Normalize the payload: the unversioned route answers with a flat body
    // ({ user, token }) while the versioned one wraps it in { data: { ... } }.
    // The CMS always consumes the wrapped shape, so build it here.
    const payload = (data && typeof data.data === "object" && data.data !== null) ? data.data : data;
    const user = payload?.user;
    const token = payload?.token;

    if (!user || !token) {
      console.error(`[Login API] Login response is missing the user payload:`, {
        backend: backendUsed,
        keys: Object.keys(payload || {}),
      });

      return NextResponse.json(
        {
          success: false,
          error: "Login failed",
          message: "The server did not return a valid login response. Please try again.",
          backend: backendUsed,
          status: 502,
        },
        { status: 502 }
      );
    }

    // The backend sends must_change_password next to the user, but the CMS
    // reads it from the user payload (see login/page.tsx and
    // must-change-password-banner.tsx). Copy it in so the first-login
    // password reset is enforced for staff accounts too.
    const mustChangePassword =
      user.must_change_password ??
      payload?.must_change_password ??
      data?.must_change_password ??
      false;

    const normalized = {
      success: true,
      message: data?.message || "Login successful",
      data: {
        user: { ...user, must_change_password: !!mustChangePassword },
        token,
        token_type: payload?.token_type || data?.token_type || "Bearer",
        must_change_password: !!mustChangePassword,
      },
    };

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

    return NextResponse.json(normalized, {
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
        ? "Cannot connect to authentication server. Please check if the server is running and accessible."
        : "An error occurred during login. Please try again.",
      timestamp: new Date().toISOString(),
      backends: {
        primary: LARAVEL_API_URL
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
