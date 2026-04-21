import { NextRequest, NextResponse } from "next/server";
import jwt from 'jsonwebtoken';

// Backend configuration
const rawLaravelUrl = process.env.APP_URL || process.env.API_URL || process.env.NEXT_PUBLIC_API_URL ||
  'https://ofijan.barakaagroplc.com';
const productionFallbackUrl = process.env.PRODUCTION_API_URL || 'https://ofijan.barakaagroplc.com';
const LARAVEL_API_URL = rawLaravelUrl.replace(/\/api\/?$/, '');
const PRODUCTION_API_URL = productionFallbackUrl.replace(/\/api\/?$/, '');

// JWT Secret
const JWT_SECRET = process.env.JWT_SECRET;

// Login interface
interface LoginCredentials {
  email: string;
  password: string;
}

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
    console.warn(`[Login API] Primary backend failed (${response.status}), trying fallback...`);
  } catch (error: any) {
    console.warn(`[Login API] Primary backend unreachable, trying fallback:`, error.message);
  }

  // Try fallback backend
  try {
    const response = await fetch(fallbackUrl, options);
    if (response.ok) {
      console.log(`[Login API] Using fallback backend for ${path}`);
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

    // Prepare request options
    const options: RequestInit = {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "X-Requested-With": "XMLHttpRequest",
      },
      body: JSON.stringify({ email, password }),
    };

    // Use fallback logic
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
      response = await fetch(url, options);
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
        status: response.status,
        statusText: response.statusText,
        body: responseText.substring(0, 200),
        parsed: errorData
      });

      // Handle specific error codes
      if (response.status === 401) {
        return NextResponse.json(
          { error: "Authentication failed", message: errorData.message || "Invalid email or password" },
          { status: 401 }
        );
      }

      if (response.status === 422 && errorData.errors) {
        const validationErrors = Object.values(errorData.errors).flat().join(', ');
        return NextResponse.json(
          { error: "Validation failed", message: `Validation error: ${validationErrors}` },
          { status: 422 }
        );
      }

      return NextResponse.json(
        { 
          error: "Login failed", 
          message: errorData.message || errorData.error || `Server error (${response.status})` 
        },
        { status: response.status }
      );
    }

    // Parse successful response
    const data = await response.json();
    console.log('[Login API] Login successful');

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
                               error.message?.includes('connect');
    
    const sanitizedError = {
      error: isConnectionError ? "Backend server is not running" : "Login service unavailable",
      message: isConnectionError 
        ? "Cannot connect to authentication server. Please try again later."
        : "An error occurred during login. Please try again.",
      timestamp: new Date().toISOString(),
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
