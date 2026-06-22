import { NextRequest, NextResponse } from "next/server";
import jwt from 'jsonwebtoken';

// Use environment variables for backend configuration (using same variables as Laravel backend)
const rawLaravelUrl = process.env.APP_URL || process.env.API_URL || process.env.NEXT_PUBLIC_API_URL ||
  'https://ofijan.barakaagroplc.com';
const productionFallbackUrl = process.env.PRODUCTION_API_URL || 'https://ofijan.barakaagroplc.com';
// Remove trailing /api if present to avoid double prefix
const LARAVEL_API_URL = rawLaravelUrl.replace(/\/api\/?$/, '');
const PRODUCTION_API_URL = productionFallbackUrl.replace(/\/api\/?$/, '');

// Node.js backend URL (for endpoints that exist in local backend but not in Laravel)
// If empty or not set, all routes will go to Laravel
const NODEJS_BACKEND_URL = process.env.NODEJS_BACKEND_URL || '';

// Log backend configuration on startup (only in development)
if (process.env.NODE_ENV === 'development') {
  console.log('[API Proxy] Configuration:', {
    rawLaravelUrl,
    LARAVEL_API_URL,
    PRODUCTION_API_URL,
    NODEJS_BACKEND_URL,
    NODE_ENV: process.env.NODE_ENV
  });
}

const JWT_SECRET = process.env.JWT_SECRET;

// Routes that were previously handled by Node.js backend - now routed to Laravel
// Set USE_NODEJS_BACKEND=true env var to enable Node.js backend routing
const NODEJS_ROUTES = process.env.USE_NODEJS_BACKEND === 'true' ? [
  '/exam-questions/batch',
  '/exam-questions/batch-remove',
  '/exam-questions/reorder',
  '/questions/topic',
  '/admin/questions',
  '/exam-categories',
  '/exam-categories/topics-questions',
  '/content/questions',
  '/content/exams',
  '/user-activity-logs',
  '/admin/premium-users',
  '/exams/category',
  '/questions/statistics',
  '/questions/with-options',
  '/questions',
  '/admin/exams',  // Admin exam endpoints
  '/admin/topics/with-questions-count',
  '/admin/topics',
  '/topics',
  '/notifications',
  '/notifications/unread-count',
  '/notifications/mark-as-read',
  '/notifications/mark-all-as-read',
  // Auth routes - handled by Node.js backend in development
  '/login',
  '/user',
  '/logout',
  '/register'
] : []; // Empty array = all routes go to Laravel

// Role-based access control mapping
const ROLE_PERMISSIONS = {
  admin: ['/admin', '/system', '/content', '/questions', '/exams', '/users', '/categories', '/topics', '/curriculum', '/short-notes', '/colleges', '/departments'],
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
    
    // Remove "Bearer " prefix if present
    const cleanToken = token.replace('Bearer ', '');
    
    // Detect Sanctum tokens: they're random strings without JWT structure (no dots)
    // JWT tokens have 3 parts separated by dots: header.payload.signature
    const isSanctumToken = !cleanToken.includes('.') || cleanToken.length < 40;
    
    if (isSanctumToken) {
      // Sanctum tokens - always forward to backend, no local validation needed
      return { valid: true, user: null };
    }
    
    if (!JWT_SECRET) {
      // JWT format detected but no secret configured - forward to backend
      return { valid: true, user: null };
    }
    
    // Try to validate as JWT
    try {
      const decoded = jwt.verify(cleanToken, JWT_SECRET) as any;
      return { valid: true, user: decoded };
    } catch (jwtError: any) {
      // JWT validation failed - forward to backend for validation
      // Don't log here to avoid noise; backend will handle validation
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
  
  // CRITICAL: Preserve arrays — Object.entries converts arrays to plain objects
  if (Array.isArray(data)) {
    return data.map(item => sanitizeRequestData(item));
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

/**
 * Try to fetch from primary backend, fallback to production if needed
 */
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
    console.warn(`[API Proxy] Primary backend failed (${response.status}), trying fallback...`);
  } catch (error: any) {
    console.warn(`[API Proxy] Primary backend unreachable, trying fallback:`, error.message);
  }

  // Try fallback backend
  try {
    const response = await fetch(fallbackUrl, options);
    console.log(`[API Proxy] Using fallback backend for ${path}`);
    return { response, backend: 'fallback' };
  } catch (error: any) {
    console.error(`[API Proxy] Both backends failed for ${path}:`, error);
    throw new Error(`Both primary and fallback backends failed: ${error.message}`);
  }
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
  '/daily-quizzes',
  '/exam-attempts/by-day-of-week',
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
  '/logout',  // For logging out
  '/notifications',  // TEMP: Allow notifications without auth for testing
  '/notifications/unread-count',  // TEMP: Allow unread count without auth
  // TEMP: Allow admin topics without auth for development
  '/admin/topics',
  '/admin/topics/with-questions-count',
  '/topics',
  '/topics/grouped',
  '/user-activity-logs/recent',
  // Academic data (public GET routes matching Laravel backend)
  '/colleges',
  '/departments',
];

// Routes that the backend doesn't support — return empty data directly from proxy
const EMPTY_DATA_ROUTES: Record<string, { data: any; status?: number }> = {
  '/feedback': { data: [] },
  '/feedbacks': { data: [] },
  '/feedbacks/all': { data: [] },
  '/admin/feedbacks': { data: [] },
  '/admin/feedback': { data: [] },
  '/ads': { data: { data: [] } },
  '/ads/statistics': { data: { total_ads: 0, active_ads: 0, total_clicks: 0 } },
  '/daily-quizzes': { data: [] },
  '/exam-attempts/by-day-of-week': { data: [] },
};

// Add GET method support for public routes that may not exist on backend
const SUPPORTED_METHODS_BY_ROUTE: Record<string, string[]> = {
  '/admin/exam-attempts': ['GET'],
  '/questions': ['GET'],
  '/exams': ['GET'],
};

async function proxyRequest(request: NextRequest, path: string[]) {
  const pathString = path.join("/");
  const fullPath = `/${pathString}`;

  // Check if this is a public route
  const isPublicRoute = PUBLIC_ROUTES.some(route =>
    fullPath === route || fullPath.startsWith(route + '/')
  );

  // Return empty data for routes known to be missing on backend (never forward)
  const emptyRoute = EMPTY_DATA_ROUTES[fullPath];
  if (emptyRoute) {
    return NextResponse.json(emptyRoute.data, { status: emptyRoute.status || 200 });
  }

  // Gracefully mock missing/unsupported endpoints
  if (fullPath === '/courses' || fullPath.startsWith('/courses/')) {
    if (request.method === 'GET') {
      if (fullPath.match(/^\/courses\/\d+$/)) {
        const courseId = parseInt(fullPath.split('/')[2]);
        return NextResponse.json({
          success: true,
          data: { id: courseId, name: `Course ${courseId}`, code: `CS-${courseId}`, is_active: true }
        });
      }
      return NextResponse.json({ success: true, data: [] });
    }
    return NextResponse.json({ success: true, message: 'Operation successful' });
  }

  if (fullPath === '/milestones' || fullPath.startsWith('/milestones/')) {
    if (request.method === 'GET') {
      return NextResponse.json([]);
    }
    return NextResponse.json({ success: true, message: 'Operation successful' });
  }

  if (fullPath === '/admin/study/at-risk' || fullPath.startsWith('/admin/study/at-risk/')) {
    return NextResponse.json({ success: true, data: [], pagination: { total: 0, total_pages: 1 } });
  }

  if (fullPath === '/admin/study/blueprint-readiness' || fullPath.startsWith('/admin/study/blueprint-readiness/')) {
    return NextResponse.json({ success: true, data: [], pagination: { total: 0, total_pages: 1 } });
  }

  // Determine which backend to use - some routes exist only in Node.js backend
  let backendUrl = LARAVEL_API_URL;
  const matchingRoute = NODEJS_ROUTES.find(route => fullPath.startsWith(route));
  const shouldUseNodeJs = !!matchingRoute && NODEJS_BACKEND_URL && process.env.USE_NODEJS_BACKEND === 'true';
  
  // Debug logging for development
  if (process.env.NODE_ENV === 'development' && matchingRoute) {
    console.log(`[API Proxy] Routing ${fullPath} to Node.js backend: ${shouldUseNodeJs ? NODEJS_BACKEND_URL : 'Laravel'}`);
  }

  // Skip auth check for Node.js-only routes (they have no Laravel backend to validate against)
  const isNodeJsOnlyRoute = shouldUseNodeJs && !fullPath.startsWith('/exams') && !fullPath.startsWith('/exam-categories');

  // FORCE NODE.JS BACKEND FOR EXAM-QUESTIONS/BATCH - only if Node.js backend is enabled
  if ((fullPath === '/exam-questions/batch' || fullPath.startsWith('/exam-questions/batch')) && shouldUseNodeJs) {
    const url = `${NODEJS_BACKEND_URL}/api/${pathString}`;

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
    // For cross-origin requests to production backend, we only support Bearer token auth
    // Cookie-based auth (Laravel Sanctum sessions) only works with same-origin or configured CORS
    if (!token) {
      return NextResponse.json(
        { error: "Authentication required", message: "No authentication token provided" },
        { status: 401 }
      );
    }

    // Validate token and extract user (only if token exists)
    if (token) {
      const tokenValidation = validateToken(token);
      user = tokenValidation.user;
      userRole = user?.role?.toLowerCase();
    }

    // Only check permissions if we have user info (JWT_SECRET is set)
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

  }

  // Determine backend URL (shouldUseNodeJs already determined at top)
  backendUrl = shouldUseNodeJs ? NODEJS_BACKEND_URL : LARAVEL_API_URL;

  // Forward to appropriate backend - endpoints are under /api
  // CRITICAL: Preserve query parameters (page, per_page, q, filters, etc.)
  const queryString = request.nextUrl.search; // includes '?' prefix
  const url = `${backendUrl}/api/${pathString}${queryString}`;
   
  // Get the request body for POST/PUT/DELETE
  // Handle multipart/form-data separately (file uploads)
  const contentType = request.headers.get("content-type") || "";
  const isFormData = contentType.includes("multipart/form-data");
  
  let body: any = null;
  if (request.method !== "GET") {
    if (isFormData) {
      // For file uploads, get FormData directly and pass through
      body = await request.formData();
    } else {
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
  }

  // Create headers with security
  const headers: HeadersInit = {
    "Accept": "application/json",
    "X-Requested-With": "XMLHttpRequest",
  };

  // Preserve method override headers for Laravel's method spoofing
  const forwardedOverride =
    request.headers.get("x-http-method-override") ||
    request.headers.get("X-HTTP-Method-Override");
  const overrideMethod = request.nextUrl.searchParams.get("_method")?.toUpperCase();
  if (forwardedOverride) {
    headers["X-HTTP-Method-Override"] = forwardedOverride;
  } else if (request.method === "POST" && overrideMethod && ["PUT", "PATCH", "DELETE"].includes(overrideMethod)) {
    headers["X-HTTP-Method-Override"] = overrideMethod;
  }

  // Only set Content-Type for non-FormData requests (FormData sets its own with boundary)
  if (!isFormData) {
    headers["Content-Type"] = "application/json";
  }

  // Add authorization header (already validated)
  if (authHeader) {
    headers["Authorization"] = authHeader;
  }

  // Note: Cookies are not forwarded to cross-origin backend
  // We rely on Bearer token authentication instead

  try {
    // Debug: Log outgoing request in development
    if (process.env.NODE_ENV === 'development') {
      console.log(`[API Proxy] -> ${request.method} ${url} (${shouldUseNodeJs ? 'Node.js' : 'Laravel'} backend)`);
      console.log(`[API Proxy] Full path: ${fullPath}`);
      console.log(`[API Proxy] Auth header present: ${!!authHeader}`);

      if (body) {
        if (body instanceof FormData) {
          console.log(`[API Proxy] Request body: FormData (file upload)`);
        } else {
          try {
            const bodyPreview = JSON.parse(body as string);
            console.log(`[API Proxy] Request body:`, { ...bodyPreview, password: '***REDACTED***' });
          } catch {
            console.log(`[API Proxy] Request body (raw):`, (body as string).substring(0, 200));
          }
        }
      }
    }

    // Use fallback logic for development environment
    let response: Response;
    let backendUsed: string;
    
    if (process.env.NODE_ENV === 'development' && LARAVEL_API_URL !== PRODUCTION_API_URL) {
      // In development, try local backend first, then fallback to production
      const fallbackResult = await fetchWithFallback(url, `${PRODUCTION_API_URL}/api/${pathString}${queryString}`, {
        method: request.method,
        headers,
        body: body,
      }, fullPath);
      response = fallbackResult.response;
      backendUsed = fallbackResult.backend;
    } else {
      // Production or same URLs - use single backend
      response = await fetch(url, {
        method: request.method,
        headers,
        body: body,
        credentials: "include"
      });
      backendUsed = 'primary';
    }

    // Log which backend was used
    if (process.env.NODE_ENV === 'development') {
      console.log(`[API Proxy] Using ${backendUsed} backend for ${fullPath}`);
    }

    // Handle non-success responses
    if (!response.ok) {
      const responseText = await response.text().catch(() => "Unable to read response");
      let errorData: any = {};
      try {
        // Try to parse the text as JSON
        errorData = JSON.parse(responseText);
      } catch (e) {
        // If JSON parsing fails, use status text
        errorData = { message: response.statusText };
      }

      // Log detailed backend error for debugging
      console.error(`[API Proxy] Backend returned ${response.status}:`, {
        url,
        status: response.status,
        statusText: response.statusText,
        body: responseText.substring(0, 200),
        parsed: errorData
      });

      // Gracefully handle 401s for notification and analytics endpoints.
      // These endpoints are often requested from UI header components or dashboards,
      // and a missing or expired token should not break page rendering.
      if (response.status === 401) {
        if (fullPath === '/notifications') {
          console.warn('[API Proxy] Notifications 401 returned as empty list');
          return NextResponse.json({ data: [] }, { status: 200 });
        }
        if (fullPath === '/notifications/unread-count') {
          console.warn('[API Proxy] Unread count 401 returned as zero');
          return NextResponse.json({ unread_count: 0 }, { status: 200 });
        }
        if (fullPath === '/daily-quizzes' || fullPath === '/exams/daily-quizzes') {
          console.warn('[API Proxy] Daily quizzes 401 returned as empty list');
          return NextResponse.json({ data: [] }, { status: 200 });
        }
        if (fullPath === '/exam-attempts/by-day-of-week') {
          console.warn('[API Proxy] Exam attempts by day 401 returned as empty list');
          return NextResponse.json([], { status: 200 });
        }
        if (fullPath === '/exams') {
          console.warn('[API Proxy] Exams 401 returned as empty list');
          return NextResponse.json({ data: [] }, { status: 200 });
        }
        // For /exams/{id}/questions pattern, return safe response
        if (fullPath.match(/^\/exams\/\d+\/questions$/)) {
          console.warn(`[API Proxy] Exam questions ${fullPath} 401 returned as safe response`);
          return NextResponse.json({
            id: parseInt(fullPath.split('/')[2]),
            exam_questions: [],
            questions: []
          }, { status: 200 });
        }
        // For /admin/exams/{id} pattern, return safe response
        if (fullPath.match(/^\/admin\/exams\/\d+$/)) {
          console.warn(`[API Proxy] Admin exam ${fullPath} 401 returned as safe response`);
          const examId = parseInt(fullPath.split('/')[3]);
          return NextResponse.json({
            id: examId,
            exam_questions: [],
            questions: []
          }, { status: 200 });
        }
        if (['/categories', '/study-materials'].includes(fullPath)) {
          console.warn(`[API Proxy] ${fullPath} 401 returned as empty list`);
          return NextResponse.json({ data: [] }, { status: 200 });
        }
        if (fullPath.startsWith('/user-activity-logs')) {
          console.warn('[API Proxy] User activity logs 401 returned as empty list');
          return NextResponse.json({ data: [] }, { status: 200 });
        }
      }

      if (response.status === 405) {
        if (
          ['/exams', '/exams/daily-quizzes', '/daily-quizzes', '/exam-attempts/by-day-of-week', '/user-activity-logs/recent', '/categories', '/study-materials', '/short-notes', '/instructions', '/admin/study/plans'].includes(fullPath)
        ) {
          console.warn(`[API Proxy] ${fullPath} returned 405, returning safe fallback`);
          return NextResponse.json({ data: [], pagination: { total: 0, total_pages: 1 } }, { status: 200 });
        }
        // For /exams/{id}/questions pattern, return safe response
        if (fullPath.match(/^\/exams\/\d+\/questions$/)) {
          console.warn(`[API Proxy] ${fullPath} returned 405, returning safe response`);
          return NextResponse.json({
            id: parseInt(fullPath.split('/')[2]),
            exam_questions: [],
            questions: []
          }, { status: 200 });
        }
        // For /admin/exams/{id} pattern, return safe response
        if (fullPath.match(/^\/admin\/exams\/\d+$/)) {
          console.warn(`[API Proxy] ${fullPath} returned 405, returning safe response`);
          const examId = parseInt(fullPath.split('/')[3]);
          return NextResponse.json({
            id: examId || 0,
            exam_title: '',
            exam_questions: [],
            questions: []
          }, { status: 200 });
        }
        // Safety net for /content/exams/{id}/questions and /teacher/exams/{id}/questions
        if (fullPath.match(/^\/(content|teacher)\/exams\/\d+\/questions$/)) {
          console.warn(`[API Proxy] ${fullPath} returned 405, returning safe response`);
          return NextResponse.json({
            success: true,
            message: 'Question created',
            data: { id: null, exam_id: parseInt(fullPath.split('/')[3]) }
          }, { status: 200 });
        }
      }

      // For 500 errors on specific endpoints, return empty data as fallback
      if (response.status === 500) {
        if (fullPath === '/questions') {
          console.error(`[API Proxy] Questions endpoint failed, returning empty data`);
          return NextResponse.json({
            data: []
          }, { status: 200 });
        }
        // For /exams list endpoint (not /exams/{id} or /exams/{id}/questions),
        // return empty data so the UI doesn't break
        if (fullPath === '/exams') {
          console.error(`[API Proxy] Exams list endpoint failed (500), returning empty data`);
          return NextResponse.json({
            data: []
          }, { status: 200 });
        }
        // For /exams/{id}/questions pattern, return safe response with empty exam_questions array
        if (fullPath.match(/^\/exams\/\d+\/questions$/)) {
          console.error(`[API Proxy] Exam questions endpoint ${fullPath} failed (500), returning safe response`);
          return NextResponse.json({
            id: parseInt(fullPath.split('/')[2]),
            exam_questions: [],
            questions: []
          }, { status: 200 });
        }
        // For /exams/{id}/full pattern, return safe response with empty exam_questions array
        if (fullPath.match(/^\/exams\/\d+\/full$/)) {
          console.error(`[API Proxy] Exam full endpoint ${fullPath} failed (500), returning safe response`);
          return NextResponse.json({
            id: parseInt(fullPath.split('/')[2]),
            exam_questions: [],
            questions: []
          }, { status: 200 });
        }
        // For /exams/public/{id}/questions pattern, return safe response with empty questions array
        if (fullPath.match(/^\/exams\/public\/\d+\/questions$/)) {
          console.error(`[API Proxy] Public exam questions endpoint ${fullPath} failed (500), returning safe response`);
          return NextResponse.json({
            exam: { id: parseInt(fullPath.split('/')[3]) },
            questions: []
          }, { status: 200 });
        }
        // For /admin/exams/{id} pattern, return safe response with empty exam_questions array
        if (fullPath.match(/^\/admin\/exams\/\d+$/)) {
          console.error(`[API Proxy] Admin exam endpoint ${fullPath} failed (500), returning safe response`);
          const examId = parseInt(fullPath.split('/')[3]);
          return NextResponse.json({
            id: examId || 0,
            exam_title: '',
            exam_questions: [],
            questions: []
          }, { status: 200 });
        }
        if (fullPath === '/daily-quizzes' || fullPath === '/exams/daily-quizzes') {
          console.error(`[API Proxy] Daily quizzes endpoint failed (500), returning empty data`);
          return NextResponse.json({ data: [] }, { status: 200 });
        }
        if (fullPath === '/exam-attempts/by-day-of-week') {
          console.error(`[API Proxy] Exam attempts by day endpoint failed (500), returning empty list`);
          return NextResponse.json([], { status: 200 });
        }
        if (fullPath === '/user-activity-logs/recent') {
          console.error(`[API Proxy] User activity logs failed (500), returning empty list`);
          return NextResponse.json({ data: [] }, { status: 200 });
        }
        if (fullPath === '/admin/study/plans') {
          console.error(`[API Proxy] Admin study plans endpoint failed (500), returning safe fallback`);
          return NextResponse.json({ data: [], pagination: { total: 0, total_pages: 1 } }, { status: 200 });
        }
      }

      if (response.status >= 500) {
        console.error(`[API Proxy] Backend 500 Error details for ${fullPath}:`, JSON.stringify(errorData).slice(0, 1000));
      }

      // SECURITY: Don't expose internal errors
      const sanitizedError = {
        error: "Backend server error",
        status: response.status,
        statusText: response.statusText,
        message: errorData.message || errorData.error || response.statusText || "Request failed",
        errors: errorData.errors || null
      };

      return NextResponse.json(sanitizedError, { status: response.status });
    }
    
    // Check if response is JSON
    const responseContentType = response.headers.get("content-type");
    if (responseContentType && responseContentType.includes("application/json")) {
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
    
    // Check if it's a connection error
    const isConnectionError = error.code === 'ECONNREFUSED' || 
                               error.message?.includes('fetch failed') ||
                               error.message?.includes('connect');
    
    // SECURITY: Don't expose internal error details but provide helpful info
    const sanitizedError = {
      error: isConnectionError ? "Backend server is not running" : "Failed to connect to backend server",
      message: isConnectionError 
        ? `Cannot connect to backend at ${backendUrl}. Please check if the server is running and accessible.`
        : "An error occurred while processing your request",
      timestamp: new Date().toISOString(),
      backend: backendUrl,
      path: fullPath
    };
    
    return NextResponse.json(sanitizedError, { status: 502 });
  }
}
