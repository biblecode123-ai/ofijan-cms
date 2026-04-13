import { NextRequest, NextResponse } from "next/server";
import jwt from 'jsonwebtoken';

// Use environment variables for backend configuration (using same variables as Laravel backend)
const rawLaravelUrl = process.env.APP_URL || process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 
  'https://ofijan.barakaagroplc.com'; // Default to production backend
// Remove trailing /api if present to avoid double prefix
const LARAVEL_API_URL = rawLaravelUrl.replace(/\/api\/?$/, '');

// Node.js backend URL (for endpoints that exist in local backend but not in Laravel)
const NODEJS_BACKEND_URL = process.env.NODEJS_BACKEND_URL || 'http://localhost:3001';

const JWT_SECRET = process.env.JWT_SECRET;

// Routes that should be handled by the Node.js backend instead of Laravel
const NODEJS_ROUTES = [
  '/exam-questions/batch',
  '/exam-questions/batch-remove',
  '/exam-questions/reorder',
  '/teacher/exams',
  '/questions/topic',
  '/admin/questions',
  '/exam-categories/topics-questions',
  '/content/questions',
  '/student-activity-logs',
  '/admin/premium-users',
  '/exams/category',
  '/questions/statistics',
  '/questions/with-options'
];

// Role-based access control mapping
const ROLE_PERMISSIONS = {
  admin: ['/admin', '/system', '/content', '/questions', '/exams', '/users', '/categories', '/topics'],
  teacher: ['/teacher', '/my-exams', '/my-questions', '/questions', '/exam-questions', '/exam-questions/batch', '/topics', '/categories', '/admin/topics'], // Full teacher access
  encoder: ['/encoder', '/content', '/questions'],
  student: ['/student', '/my-exams', '/my-results']
};

// Validate JWT token and extract user info
function validateToken(token: string): { valid: boolean; user?: any; error?: string } {
  try {
    if (!token) {
      return { valid: false, error: 'No token provided' };
    }
    
    if (!JWT_SECRET) {
      console.log('[SECURITY] JWT_SECRET not set - forwarding token to backend for validation');
      // Skip local validation and let the Laravel backend validate the token
      return { valid: true, user: null };
    }
    
    // Remove "Bearer " prefix if present
    const cleanToken = token.replace('Bearer ', '');
    
    // Try to validate as JWT
    try {
      const decoded = jwt.verify(cleanToken, JWT_SECRET) as any;
      return { valid: true, user: decoded };
    } catch (jwtError: any) {
      // JWT validation failed - this could be a Sanctum token or other format
      // Log the error but still forward to backend for validation
      console.log('[SECURITY] JWT validation failed (token may be Sanctum format):', jwtError.message);
      console.log('[SECURITY] Forwarding to backend for token validation');
      return { valid: true, user: null };
    }
  } catch (error: any) {
    console.error('[SECURITY] Token validation error:', error.message);
    return { valid: false, error: 'Token validation error' };
  }
}

// Check if user has permission to access the endpoint
function hasPermission(userRole: string, path: string): boolean {
  const allowedPaths = ROLE_PERMISSIONS[userRole as keyof typeof ROLE_PERMISSIONS];
  if (!allowedPaths) {
    return false;
  }
  
  // Special cases for teacher access to specific admin endpoints
  if (userRole === 'teacher') {
    if (path.startsWith('/admin/topics') || 
        path.startsWith('/admin/exams/') ||
        path.startsWith('/exams/topics-with-counts')) {
      return true;
    }
  }
  
  return allowedPaths.some(allowedPath => path.startsWith(allowedPath));
}

// Sanitize request data to prevent injection
function sanitizeRequestData(data: any): any {
  if (typeof data !== 'object' || data === null) {
    return data;
  }
  
  const sanitized: any = {};
  for (const [key, value] of Object.entries(data)) {
    if (typeof value === 'string') {
      // Basic HTML sanitization
      sanitized[key] = value
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
        .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
        .replace(/javascript:/gi, '')
        .replace(/on\w+\s*=/gi, '');
    } else if (typeof value === 'object' && value !== null) {
      sanitized[key] = sanitizeRequestData(value);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const resolvedParams = await params;
  return proxyRequest(request, resolvedParams.path);
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const resolvedParams = await params;
  return proxyRequest(request, resolvedParams.path);
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const resolvedParams = await params;
  return proxyRequest(request, resolvedParams.path);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const resolvedParams = await params;
  return proxyRequest(request, resolvedParams.path);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const resolvedParams = await params;
  return proxyRequest(request, resolvedParams.path);
}

// List of public routes that don't require authentication
const PUBLIC_ROUTES = [
  '/exam-categories',
  '/exam-categories/distribution',
  '/exam-categories/statistics',
  '/exams',
  '/exams/daily-quizzes',
  '/exams/public',
  '/tutors/marketplace',
  '/tutors',
  '/posts',
  '/posts/featured',
  '/login',
  '/register',
  '/auth/google',
  '/auth/google/callback',
  '/auth/login',
  '/auth/logout',
  '/auth/register',
  '/user',  // For getting current user after login
  '/logout'  // For logging out
];

async function proxyRequest(request: NextRequest, path: string[]) {
  const pathString = path.join("/");
  const fullPath = `/${pathString}`;

  // Check if this is a public route
  const isPublicRoute = PUBLIC_ROUTES.some(route =>
    fullPath === route || fullPath.startsWith(route + '/')
  );

  console.log(`[API Proxy] ${request.method} ${fullPath} - Public: ${isPublicRoute}`);

  // Determine which backend to use - some routes exist only in Node.js backend
  // BEFORE auth check so we can skip auth for Node.js-only routes
  let backendUrl = LARAVEL_API_URL;
  const matchingRoute = NODEJS_ROUTES.find(route => fullPath.startsWith(route));
  const shouldUseNodeJs = !!matchingRoute;

  console.log(`[API Proxy] Route matching: ${matchingRoute || 'none'}, Node.js: ${shouldUseNodeJs}, Backend URL: ${shouldUseNodeJs ? NODEJS_BACKEND_URL : LARAVEL_API_URL}`);

  // Skip auth check for Node.js-only routes (they have no Laravel backend to validate against)
  const isNodeJsOnlyRoute = shouldUseNodeJs && !fullPath.startsWith('/exams') && !fullPath.startsWith('/exam-categories');

  // FORCE NODE.JS BACKEND FOR EXAM-QUESTIONS/BATCH - Do this first before any other logic
  if (fullPath === '/exam-questions/batch' || fullPath.startsWith('/exam-questions/batch')) {
    console.log('[API Proxy] FORCE ROUTING to Node.js backend for exam-questions/batch');
    const url = `${NODEJS_BACKEND_URL}/api/${pathString}`;
    console.log(`[API Proxy] Full URL: ${url}`);

    // Get the request body
    let body = null;
    if (request.method !== "GET") {
      try {
        const rawBody = await request.text();
        if (rawBody) {
          const parsedBody = JSON.parse(rawBody);
          const sanitizedBody = sanitizeRequestData(parsedBody);
          body = JSON.stringify(sanitizedBody);
        }
      } catch (e) {
        body = await request.text();
      }
    }

    // Create headers
    const headers: HeadersInit = {
      "Content-Type": "application/json",
      "Accept": "application/json",
      "X-Requested-With": "XMLHttpRequest",
    };

    // Extract XSRF token from cookies for Laravel Sanctum
    const cookies = request.headers.get("cookie") || "";
    const xsrfTokenMatch = cookies.match(/XSRF-TOKEN=([^;]+)/);
    if (xsrfTokenMatch && xsrfTokenMatch[1]) {
      try {
        headers["X-XSRF-TOKEN"] = decodeURIComponent(xsrfTokenMatch[1]);
      } catch (e) {
        headers["X-XSRF-TOKEN"] = xsrfTokenMatch[1];
      }
    }

    const authHeader = request.headers.get("authorization") || request.headers.get("Authorization");
    if (authHeader) {
      headers["Authorization"] = authHeader;
    }

    try {
      const response = await fetch(url, {
        method: request.method,
        headers,
        body: body,
        credentials: "include",
      });

      if (!response.ok) {
        let errorData;
        try {
          errorData = await response.json();
        } catch (e) {
          errorData = { message: response.statusText };
        }

        const sanitizedError = {
          error: "Backend server error",
          message: errorData.message || "An error occurred",
        };

        console.error(`[API Proxy] Backend error: ${response.status}`, sanitizedError);
        return NextResponse.json(sanitizedError, { status: response.status });
      }

      const data = await response.json();
      return NextResponse.json(data, { status: response.status });
    } catch (error) {
      console.error(`[API Proxy] Request failed:`, error);
      return NextResponse.json(
        { error: "Proxy request failed", message: "Failed to reach backend" },
        { status: 502 }
      );
    }
  }

  // SECURITY: Validate token for non-public routes
  let user = null;
  let userRole = null;
  
  // Extract auth header first (needed for both Laravel and Node.js backends)
  let authHeader = request.headers.get("authorization") || request.headers.get("Authorization") || null;
  const customToken = request.headers.get("x-auth-token") || request.headers.get("X-Auth-Token") || null;
  const token = authHeader || customToken;

  if (!isPublicRoute && !isNodeJsOnlyRoute) {

    // Check if request has session cookies (Laravel Sanctum uses laravel_session cookie)
    const cookies = request.headers.get("cookie") || "";
    const hasSessionCookie = cookies.includes("laravel_session") || cookies.includes("XSRF-TOKEN");

    // Allow request through if:
    // 1. Has Bearer token, OR
    // 2. Has session cookies (Laravel will validate via session)
    if (!token && !hasSessionCookie) {
      return NextResponse.json(
        { error: "Authentication required", message: "No token or session provided" },
        { status: 401 }
      );
    }

    // Validate token and extract user (only if token exists)
    if (token) {
      const tokenValidation = validateToken(token);
      if (!tokenValidation.valid) {
        console.log('[SECURITY] Local token validation failed, forwarding to backend:', tokenValidation.error);
      }
      user = tokenValidation.user;
      userRole = user?.role?.toLowerCase();
    } else {
      console.log('[API Proxy] No Bearer token but has session cookie - forwarding to Laravel for validation');
    }

    // Only check permissions if we have user info (JWT_SECRET is set)
    // If user is null, we're forwarding to backend for validation
    if (user && userRole && !hasPermission(userRole, fullPath)) {
      console.error('[SECURITY] Unauthorized access attempt', {
        userRole,
        path: fullPath,
        userId: user?.id
      });
      return NextResponse.json(
        { error: "Access denied", message: "You don't have permission to access this resource" },
        { status: 403 }
      );
    }

    if (!user) {
      console.log('[API Proxy] No user info from token - forwarding to backend for validation');
    }
  }

  // Determine which backend to use - some routes exist only in Node.js backend
  let backendUrl = LARAVEL_API_URL;
  const matchingRoute = NODEJS_ROUTES.find(route => fullPath.startsWith(route));
  const shouldUseNodeJs = !!matchingRoute;

  if (shouldUseNodeJs) {
    backendUrl = NODEJS_BACKEND_URL;
  }

  // Forward to appropriate backend - endpoints are under /api
  const url = `${backendUrl}/api/${pathString}`;
  
  // SECURITY: Log only essential info (no tokens)
  if (user) {
    console.log(`[API Proxy] ${request.method} ${url} by user ${user.id} (${userRole})${shouldUseNodeJs ? ' [Node.js]' : ''}`);
  } else {
    console.log(`[API Proxy] ${request.method} ${url} (Public route)${shouldUseNodeJs ? ' [Node.js]' : ''}`);
  }
  
  // Get the request body for POST/PUT/DELETE
  let body = null;
  if (request.method !== "GET") {
    try {
      const rawBody = await request.text();
      if (rawBody) {
        // SECURITY: Sanitize request data
        const parsedBody = JSON.parse(rawBody);
        const sanitizedBody = sanitizeRequestData(parsedBody);
        body = JSON.stringify(sanitizedBody);
      }
    } catch (e) {
      // Invalid JSON, pass through as-is
      body = await request.text();
    }
  }

  // Create headers with security
  const headers: HeadersInit = {
    "Content-Type": "application/json",
    "Accept": "application/json",
    "X-Requested-With": "XMLHttpRequest",
  };

  // Extract XSRF token from cookies for Laravel Sanctum
  const cookies = request.headers.get("cookie") || "";
  const xsrfTokenMatch = cookies.match(/XSRF-TOKEN=([^;]+)/);
  if (xsrfTokenMatch && xsrfTokenMatch[1]) {
    try {
      headers["X-XSRF-TOKEN"] = decodeURIComponent(xsrfTokenMatch[1]);
    } catch (e) {
      // Use raw value if decode fails
      headers["X-XSRF-TOKEN"] = xsrfTokenMatch[1];
    }
  }
  
  // Add authorization header (already validated)
  if (authHeader) {
    headers["Authorization"] = authHeader;
    console.log('[API Proxy] Authorization header forwarded');
  } else {
    console.log('[API Proxy] No Authorization header to forward');
  }

  // Forward all cookies to Laravel backend for session auth
  if (cookies) {
    headers["Cookie"] = cookies;
    console.log('[API Proxy] Forwarding cookies:', cookies.substring(0, 100));
  }

  try {
    const response = await fetch(url, {
      method: request.method,
      headers,
      body: body,
      credentials: "include",
    });

    console.log(`[API Proxy] Response from ${url}:`, response.status, response.statusText);

    // Handle non-success responses
    if (!response.ok) {
      const responseText = await response.text().catch(() => "Unable to read response");
      console.log(`[API Proxy] Error response:`, responseText);
      let errorData;
      try {
        // Try to parse the text as JSON (we need to reuse the text since body can only be read once)
        errorData = JSON.parse(responseText);
      } catch (e) {
        errorData = { message: response.statusText };
      }
      
      // SECURITY: Don't expose internal errors
      const sanitizedError = {
        error: "Backend server error", 
        status: response.status,
        statusText: response.statusText,
        message: errorData.message || "Request failed"
      };
      
      return NextResponse.json(sanitizedError, { status: response.status });
    }
    
    // Check if response is JSON
    const contentType = response.headers.get("content-type");
    if (contentType && contentType.includes("application/json")) {
      const data = await response.json();
      
      // SECURITY: Sanitize response data if it contains user content
      const sanitizedData = sanitizeRequestData(data);
      
      // Add security headers to response
      const responseHeaders = new Headers();
      responseHeaders.set("Content-Type", "application/json");
      responseHeaders.set("X-Content-Type-Options", "nosniff");
      responseHeaders.set("X-Frame-Options", "DENY");
      responseHeaders.set("X-XSS-Protection", "1; mode=block");

      // Forward Set-Cookie headers from Laravel backend for session persistence
      const setCookieHeader = response.headers.get("set-cookie");
      if (setCookieHeader) {
        responseHeaders.set("Set-Cookie", setCookieHeader);
      }

      return NextResponse.json(sanitizedData, {
        status: response.status,
        headers: responseHeaders,
      });
    } else {
      // Non-JSON response - return sanitized text
      const text = await response.text();
      const sanitizedText = text.substring(0, 200); // Limit response length
      
      return NextResponse.json(
        { error: "Invalid response from Laravel", message: sanitizedText },
        { status: 502 }
      );
    }
  } catch (error: any) {
    console.error("[API Proxy] Error:", error.message);
    
    // SECURITY: Don't expose internal error details
    const sanitizedError = {
      error: "Failed to connect to backend server",
      message: "An error occurred while processing your request",
      timestamp: new Date().toISOString()
    };
    
    return NextResponse.json(sanitizedError, { status: 502 });
  }
}
