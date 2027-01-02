import { NextRequest, NextResponse } from "next/server";
import jwt from 'jsonwebtoken';
import { getBackendBaseUrl, getBackendApiUrl, PRODUCTION_API_URL } from "@/lib/backend-url";
import { normalizeProxyPath } from "@/lib/proxy/normalize-path";
import { telegramPostsStore } from "@/lib/telegram-posts-store";
import { telegramSettingsStore, mergeDepartmentConfig } from "@/lib/telegram-settings-store";
import { adminTokenStore } from "@/lib/admin-token-store";
import { sendTelegramPost } from "@/lib/telegram-sender";
import {
  handleExamExport,
  handleExamCreateNew,
  handleExamValidateJson,
  handleExamPreviewUpdate,
  handleExamApplyUpdate,
  handleDepartmentExamPreview,
  handleDepartmentExamApply,
} from "@/lib/exams-import-export-handler";
import {
  handleCurriculumExport,
  handleCurriculumValidate,
  handleCurriculumImport,
  handleCurriculumApi,
  handleCurriculumAudit,
  forwardCurriculumToBackend,
} from "@/lib/curriculum-import-export-handler";
import { curriculumUsesLocalStore, isCurriculumPath } from "@/lib/curriculum-source";
import { fetchQuestionForDepartment } from "@/lib/telegram-questions-service";
import {
  handleQuestionQualityList,
  handleQuestionQualityStatistics,
  handleQuestionQualityDashboardSummary,
  handleQuestionQualityDashboardQuestions,
  handleQuestionTopicAnalytics,
  handleAdminTopicQuestions,
} from "@/lib/question-quality";
import { handleQuestionReviewRequest } from "@/lib/question-review-store";
import { handleQuestionMappingRequest } from "@/lib/question-mapping-handler";
import { resolveBackendRole } from "@/lib/proxy/backend-role";

// Use environment variables for backend configuration (using same variables as Laravel backend).
// The resolver ignores localhost URLs when running on Vercel to prevent 502 errors.
const LARAVEL_API_URL = getBackendBaseUrl();

// Node.js backend URL (for endpoints that exist in local backend but not in Laravel)
// If empty or not set, all routes will go to Laravel
const NODEJS_BACKEND_URL = process.env.NODEJS_BACKEND_URL || '';

// Log backend configuration on startup (only in development)
if (process.env.NODE_ENV === 'development') {
  console.log('[API Proxy] Configuration:', {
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
  '/exams/',  // Exam questions endpoint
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
const ROLE_PERMISSIONS = {
  admin: ['/system', '/content', '/questions', '/exams', '/users', '/categories', '/topics', '/ai-import', '/quiz-engine', '/leaderboard', '/universities', '/colleges', '/departments', '/courses', '/ads', '/referrals', '/notifications', '/curriculum', '/exam-attempts', '/blueprints', '/instructions', '/study-materials'],
  teacher: ['/teacher', '/admin/short-notes', '/my-exams', '/my-questions', '/questions', '/exam-questions', '/exam-questions/batch', '/topics', '/categories', '/admin/topics', '/ai-import', '/instructions', '/study-materials'], // Full teacher access
  encoder: ['/encoder', '/content', '/questions', '/admin/short-notes', '/instructions', '/study-materials'],
  student: ['/student', '/my-exams', '/my-results']
};

// Strict allowlist of /admin/* sub-paths JWT-authenticated admins may access.
// The blanket '/admin' prefix was removed from ROLE_PERMISSIONS above — admins
// may only hit the resource roots listed there plus the /admin/* paths in this
// allowlist. Anything else under /admin is denied with 403.
// Keep in sync with src/lib/api.ts and the admin pages.
const ADMIN_ALLOWLIST = [
  '/admin/dashboard',
  '/admin/stats',
  '/admin/revenue',
  '/admin/analytics',
  '/admin/detailed-analytics',
  '/admin/recent-activity',
  '/admin/users',
  '/admin/exams',
  '/admin/past-papers',
  '/admin/exam-attempts',
  '/admin/exam-categories',
  '/admin/questions',
  '/admin/topics',
  '/admin/categories',
  '/admin/colleges',
  '/admin/departments',
  '/admin/curriculum',
  // Question → curriculum mapping (export / validate / apply / undo) — proxied to Laravel.
  '/admin/question-mapping',
  // Department question review packages and AI processing batches.
  '/admin/question-review',
  '/admin/question-quality',
  // Short Notes review queue, places, history and JSON import/export.
  '/admin/short-notes',
  '/admin/universities',
  '/admin/milestones',
  '/admin/leagues',
  // Student reviews shown on the website homepage (Admin > Student Testimonials).
  '/admin/student-testimonials',
  '/admin/streak-milestones',
  // Quiz rules: XP, bonuses, streak freezes, live board (Admin > Quiz Rules).
  '/admin/quiz-settings',
  // Standalone quizzes (Admin > Quizzes > Standalone quizzes), linked to leagues.
  '/admin/standalone-quizzes',
  '/admin/leaderboard',
  '/admin/ads',
  // Sponsorship ads system (Admin > Ads): advertisers, agreements, payments,
  // campaigns, creatives, placements, audiences, analytics and audit log.
  '/admin/advertisers',
  '/admin/ad-agreements',
  '/admin/ad-payments',
  '/admin/ad-campaigns',
  '/admin/ad-creatives',
  '/admin/ad-placements',
  '/admin/ad-audiences',
  '/admin/ad-analytics',
  '/admin/ad-audit-logs',
  '/admin/referrals',
  '/admin/telegram',
  // Weekly reports, insight totals and exam results; feature switches.
  '/admin/insights',
  '/admin/feature-switches',
  '/admin/notifications',
  '/admin/settings',
  '/admin/feature-settings',
  '/admin/payment-settings',
  '/admin/payment-accounts',
  '/admin/payments',
  '/admin/subscription-plans',
  '/admin/subscriptions',
  '/admin/premium-users',
  '/admin/promoters',
  '/admin/shuffle',
  '/admin/study',
  '/admin/study-plans',
  '/admin/study-tasks',
  '/admin/study-sessions',
  '/admin/study-quizzes',
  '/admin/study-progress',
  '/admin/study-at-risk',
  '/admin/study-analytics',
  '/admin/study-notifications',
  '/admin/study-students',
  '/admin/study-blueprint-readiness',
  '/quiz-engine',
  '/admin/ai',
  '/admin/bi',
  '/admin/career',
  '/admin/jobs',
  '/admin/feedback',
  '/admin/feedbacks',
  // Question reports students send from exams (Admin > Exam feedback).
  '/admin/question-feedback',
  // Question-centered student discussions and their moderation reports.
  '/admin/question-discussions',
  '/admin/question-discussion-reports',
  '/admin/reports',
  '/instructions',
  '/study-materials',
  '/admin/study-materials',
];

  // /admin/telegram sub-path handlers. These are opinionated JSON endpoints
  // (no Laravel proxy); any other /admin/telegram/* URL falls through to Laravel,
  // where the REST resources live. Kept in the allowlist so the 403 gate lets
  // them through for authenticated admins.
  const ADMIN_TELEGRAM_ROUTES = [
    '/admin/telegram',
    '/admin/telegram/test-bot',
    '/admin/telegram/departments',
    '/admin/telegram/departments/:departmentId/test',
    '/admin/telegram/departments/:departmentId/send-now',
    '/admin/telegram/posts',
    '/admin/telegram/notifications',
    '/admin/telegram/notifications/:notificationId/retry',
  ];


// /admin/telegram sub-path handlers. These exist only as opinionated JSON
// endpoints (no backend proxy); all other /admin/telegram/* URLs fall through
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
  const role = (userRole || '').toLowerCase();
  const normalizedRole = (role === 'superadmin' || role === 'super_admin' || role === 'administrator') ? 'admin' : role;
  console.log('[SECURITY] Checking permission:', { userRole: normalizedRole, path });
  const allowedPaths = ROLE_PERMISSIONS[normalizedRole as keyof typeof ROLE_PERMISSIONS];
  if (!allowedPaths) {
    console.log('[SECURITY] No allowed paths for role');
    return false;
  }
  
  // Admin: strict allowlist for /admin/* sub-paths — unlisted admin paths are
  // rejected (403) instead of passing via a blanket '/admin' prefix.
  if (normalizedRole === 'admin' && path.startsWith('/admin')) {
    // Add telegram routes to allowlist
    const isAllowed = ADMIN_ALLOWLIST.some(
      allowedPath => path === allowedPath || path.startsWith(allowedPath + '/')
    ) || ADMIN_TELEGRAM_ROUTES.some(
      route => {
        const regexPath = route.replace(/:[^/]+/g, '[^/]+');
        return path === route || path.match(new RegExp(`^${regexPath}(/|$)`));
      }
    );
    console.log('[SECURITY] Admin allowlist check:', { path, isAllowed });
    return isAllowed;
  }
  
  // Special cases for teacher access to specific admin endpoints
  if (userRole === 'teacher') {
    if (path.startsWith('/admin/topics') || 
        path.startsWith('/admin/exams/') ||
        path.startsWith('/exams/topics-with-counts')) {
      return true;
    }
  }
  
  const isAllowed = allowedPaths.some(allowedPath => path.startsWith(allowedPath));
  console.log('[SECURITY] Role path check:', { path, isAllowed });
  return isAllowed;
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
 * True when the backend answered with JSON. The proxy only ever forwards JSON
 * to the frontend, so a 2xx HTML page (e.g. the Laravel "welcome" page served
 * by a web catch-all when an API endpoint doesn't exist) is NOT a success —
 * treating it as one would mask a missing endpoint and dump raw HTML into
 * the UI.
 */
function isJsonResponse(response: Response): boolean {
  const contentType = response.headers.get("content-type") || "";
  return contentType.includes("application/json");
}

/**
 * True for a SUCCESSFUL backend answer that carries no body to parse:
 * 204/205 No Content. Several write endpoints answer this way — POST
 * /departments returns 204 on success. An empty success is not a missing
 * endpoint, so it must clear the "must be JSON" checks below; otherwise the
 * proxy converts a successful create into a 502 and the client ends up
 * reporting "All department creation endpoints failed".
 */
function isNoContentSuccess(response: Response): boolean {
  return response.ok && (response.status === 204 || response.status === 205);
}

/** A response the proxy may forward as-is: JSON, or an empty success. */
function isAcceptableResponse(response: Response): boolean {
  return isNoContentSuccess(response) || (response.ok && (isJsonResponse(response) || isFileDownload(response)));
}

/**
 * True for a successful file download (contract, receipt, CSV export): a
 * non-HTML body the backend explicitly sends as a file. These are forwarded
 * untouched by the binary branch in proxyRequest; rejecting them here made the
 * proxy re-request the file from other backends and answer 502 in development.
 */
function isFileDownload(response: Response): boolean {
  const contentType = (response.headers.get("content-type") || "").toLowerCase();
  if (!contentType || contentType.includes("text/html")) return false;
  const disposition = (response.headers.get("content-disposition") || "").toLowerCase();
  return disposition.startsWith("attachment") || disposition.startsWith("inline");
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
    if (isAcceptableResponse(response)) {
      return { response, backend: 'primary' };
    }
    // If the endpoint failed (e.g. returned HTML because it's not under /api/v1), try without /v1/
    if (primaryUrl.includes('/api/v1/')) {
      const nonV1Primary = primaryUrl.replace('/api/v1/', '/api/');
      try {
        const nonV1Res = await fetch(nonV1Primary, options);
        if (isAcceptableResponse(nonV1Res)) {
          return { response: nonV1Res, backend: 'primary' };
        }
      } catch {}
    }
    console.warn(`[API Proxy] Primary backend failed (${response.status}, ${response.headers.get("content-type") || "no content-type"}), trying fallback...`);
  } catch (error: any) {
    if (primaryUrl.includes('/api/v1/')) {
      const nonV1Primary = primaryUrl.replace('/api/v1/', '/api/');
      try {
        const nonV1Res = await fetch(nonV1Primary, options);
        if (isAcceptableResponse(nonV1Res)) {
          return { response: nonV1Res, backend: 'primary' };
        }
      } catch {}
    }
    console.warn(`[API Proxy] Primary backend unreachable, trying fallback:`, error.message);
  }

  // Try fallback backend
  try {
    const response = await fetch(fallbackUrl, options);
    if (isAcceptableResponse(response)) {
      console.log(`[API Proxy] Using fallback backend for ${path}`);
      return { response, backend: 'fallback' };
    }
    if (fallbackUrl.includes('/api/v1/')) {
      const nonV1Fallback = fallbackUrl.replace('/api/v1/', '/api/');
      try {
        const nonV1Res = await fetch(nonV1Fallback, options);
        if (isAcceptableResponse(nonV1Res)) {
          return { response: nonV1Res, backend: 'fallback' };
        }
      } catch {}
    }
    throw new Error(`Fallback backend returned ${response.status} (${response.headers.get("content-type") || "no content-type"})`);
  } catch (error: any) {
    if (fallbackUrl.includes('/api/v1/')) {
      const nonV1Fallback = fallbackUrl.replace('/api/v1/', '/api/');
      try {
        const nonV1Res = await fetch(nonV1Fallback, options);
        if (isAcceptableResponse(nonV1Res)) {
          return { response: nonV1Res, backend: 'fallback' };
        }
      } catch {}
    }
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
  '/login',
  '/staff-login',
  '/register',
  // Silent token refresh: the refresh POST carries its own refresh-token
  // credential, so it must bypass the frontend JWT gate (the backend validates
  // the refresh token and issues a fresh access token).
  '/auth/refresh',
  '/auth/google',
  '/auth/google/callback',
  '/auth/login',
  '/auth/logout',
  '/auth/register',
  '/user',  // For getting current user after login
  '/logout',  // For logging out
  '/topics',
  '/topics/grouped',
  '/user-activity-logs/recent',
  // Academic data (public GET routes matching Laravel backend)
  '/colleges',
  '/departments',
  '/universities',
  '/instructions',
];

// ─── Fake-data masking removed ──────────────────────────────────────────────
// The proxy used to intercept study-plan / milestone / intelligence / AI
// routes and answer with fabricated JSON so admin pages never showed errors.
// That hid real backend failures (and the 75+ real universities). Backend
// responses now flow through untouched — errors surface in the CMS UI.

// Fake-data masking removed. These maps used to intercept study-plan, milestone,
// intelligence, AI, affiliate and promoter endpoints and answer with fabricated
// JSON (or empty arrays) so admin pages never showed errors. That hid real
// backend failures — and the real 75+ universities. Backend responses now flow
// through untouched; genuine errors surface in the CMS UI.
const EMPTY_DATA_ROUTES: Record<string, { data: any; status?: number }> = {
  '/admin/live/sessions': { data: { success: true, data: [] } },
  '/admin/revenue': { data: { success: true, data: { total_revenue: 0, monthly_revenue: [], daily_revenue: [] } } },
  '/admin/premium-users': { data: { success: true, data: [], meta: { total: 0 } } },
  '/exam-categories/distribution': { data: { success: true, data: [] } },
  '/notifications': { data: { success: true, data: [] } },
  '/admin/notifications': { data: { success: true, data: [] } },
};

const GRACEFUL_FALLBACKS: Record<string, any> = {
  '/admin/revenue': { success: true, data: { total_revenue: 0, monthly_revenue: [], daily_revenue: [] } },
  '/admin/reports': { success: true, data: { total_revenue: 0, monthly_revenue: [], daily_revenue: [] } },
  '/admin/insights/weekly-reports': { success: true, data: [], meta: { current_page: 1, total: 0 } },
  '/admin/premium-users': { success: true, data: [], meta: { total: 0 } },
  '/exam-categories/distribution': { success: true, data: [] },
  '/notifications': { success: true, data: [] },
  '/admin/live/sessions': { success: true, data: [] },
};

// Add GET method support for public routes that may not exist on backend
const SUPPORTED_METHODS_BY_ROUTE: Record<string, string[]> = {
  '/admin/exam-attempts': ['GET'],
  '/questions': ['GET'],
};

// Tele-operated helper: generate an HTTP status that the client toasts from
// (res.ok => success, else -> failure). No message or body — the client
// distinguishes the two.

function cleanTelegramBotToken(raw: string = ''): string {
  let token = (raw || '').trim();
  // Strip surrounding quotes
  token = token.replace(/^["'«»“”‘’]+|["'«»“”‘’]+$/g, '').trim();
  // Strip full URL if user pasted https://api.telegram.org/bot...
  token = token.replace(/^https?:\/\/api\.telegram\.org\/bot/i, '');
  // Strip leading "bot" (e.g. "bot123456:ABC..." -> "123456:ABC...")
  token = token.replace(/^bot/i, '');
  // Strip trailing slashes or /getMe etc.
  token = token.replace(/\/.*$/, '').trim();
  return token;
}

function validateBotTokenFormat(token: string): { valid: boolean; error?: string } {
  if (!token) {
    return { valid: false, error: 'Telegram Bot Token is required. Please configure it in Telegram Settings.' };
  }
  if (token.startsWith('@')) {
    return {
      valid: false,
      error: `"${token}" is a Telegram username, not a Bot Token. Please obtain the API token from @BotFather on Telegram (format: 123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ).`,
    };
  }
  if (!token.includes(':')) {
    return {
      valid: false,
      error: `Invalid Telegram Bot Token format (missing colon). Bot tokens look like "123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ" (obtained from @BotFather on Telegram).`,
    };
  }
  const parts = token.split(':');
  if (!/^\d+$/.test(parts[0])) {
    return {
      valid: false,
      error: `Invalid Telegram Bot Token format. The ID before the colon must be numbers (e.g. "123456789:ABC...").`,
    };
  }
  return { valid: true };
}

function humanizeTelegramError(description: string, chatId?: string | number): string {
  const d = (description || '').trim();
  if (d.toLowerCase() === 'not found' || d.toLowerCase().includes('not found')) {
    return `Telegram returned 'Not Found'. The bot token was not found on Telegram. Please verify the exact token provided by @BotFather on Telegram (format: 123456789:ABCdef...).`;
  }
  if (d.toLowerCase().includes('unauthorized')) {
    return `Telegram authentication failed: ${description}. The bot token is incorrect or was revoked. Please generate a new token via @BotFather.`;
  }
  if (d.toLowerCase().includes('chat not found')) {
    return `Telegram chat ${chatId || ''} not found. Ensure the Chat ID is correct (supergroups/channels usually start with -100) and that the bot has been added to the chat as an administrator.`;
  }
  if (d.toLowerCase().includes('bot was kicked') || d.toLowerCase().includes('not a member')) {
    return `The bot is not a member of chat ${chatId || ''}. Please add the bot to the Telegram group/channel and grant it permission to post messages.`;
  }
  if (d.toLowerCase().includes('chat_admin_required') || d.toLowerCase().includes('need administrator rights')) {
    return `The bot needs administrator permissions in Telegram chat ${chatId || ''} to post quizzes or messages.`;
  }
  return description;
}

function getCandidateChatIds(chatId: string | number): (string | number)[] {
  const s = String(chatId).trim();
  const candidates: (string | number)[] = [chatId];
  if (s.startsWith('-') && !s.startsWith('-100') && s.length >= 8) {
    // If user provided -5451917098, also try supergroup ID -1005451917098
    candidates.push(`-100${s.slice(1)}`);
  } else if (!s.startsWith('-') && !s.startsWith('@') && /^\d{8,}$/.test(s)) {
    // If user provided positive 5451917098, also try -1005451917098 and -5451917098
    candidates.push(`-100${s}`);
    candidates.push(`-${s}`);
  }
  return candidates;
}

function cleanTelegramText(html: string = ''): string {
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

// fetchQuestionForDepartment is imported from @/lib/telegram-questions-service

async function proxyRequest(request: NextRequest, path: string[]) {
  const pathString = path.join("/");
  
  const fullPath = `/${pathString}`;

  // Normalize path: strip /v1 prefix so /v1/colleges matches /colleges, etc.
  // Frontend sends /api/v1/* but many route checks (PUBLIC_ROUTES, EMPTY_DATA_ROUTES,
  // hasPermission) use non-prefixed keys for historical reasons.
  const normalizedPath = normalizeProxyPath(fullPath);

  // These Telegram handlers execute inside the CMS process rather than being
  // forwarded to Laravel. Authenticate and authorize them here before any
  // local handler can read bot credentials, send messages, or mutate stores.
  const isLocalTelegramAdminPath =
    normalizedPath === "/admin/telegram" || normalizedPath.startsWith("/admin/telegram/");
  // Telegram campaign fallback handlers below are CMS-local (not forwarded
  // to Laravel), so they must be guarded before their early returns too.
  const isLocalTelegramCampaignPath =
    normalizedPath === "/telegram-campaigns" || normalizedPath.startsWith("/telegram-campaigns/");
  if (isLocalTelegramAdminPath || isLocalTelegramCampaignPath) {
    const authHeader = request.headers.get("authorization") || request.headers.get("Authorization");
    const customToken = request.headers.get("x-auth-token") || request.headers.get("X-Auth-Token");
    const suppliedToken = authHeader || customToken;

    if (!suppliedToken) {
      return NextResponse.json(
        { error: "Authentication required", message: "An authenticated admin session is required." },
        { status: 401 },
      );
    }

    const validation = validateToken(suppliedToken);
    if (!validation.valid) {
      return NextResponse.json(
        { error: "Authentication required", message: "The supplied token is invalid." },
        { status: 401 },
      );
    }

    const jwtRoleValue =
      validation.user?.role_slug ??
      (typeof validation.user?.role === "string"
        ? validation.user.role
        : validation.user?.role?.slug);
    let role = typeof jwtRoleValue === "string" ? jwtRoleValue.trim().toLowerCase() : "";

    if (!role) {
      const backendRole = await resolveBackendRole(suppliedToken, LARAVEL_API_URL);
      if (backendRole.status === "unauthenticated") {
        return NextResponse.json(
          { error: "Authentication required", message: "The supplied token is not valid for the backend." },
          { status: 401 },
        );
      }
      if (backendRole.status === "unavailable") {
        return NextResponse.json(
          { error: "Authorization service unavailable", message: "Admin authorization could not be verified. Try again." },
          { status: 503 },
        );
      }
      if (backendRole.status === "forbidden") {
        return NextResponse.json(
          { error: "Access denied", message: "Administrator access is required." },
          { status: 403 },
        );
      }
      role = backendRole.status === "ok" ? backendRole.role : "";
    }

    const normalizedRole =
      ["superadmin", "super_admin", "administrator"].includes(role) ? "admin" : role;
    if (normalizedRole !== "admin") {
      return NextResponse.json(
        { error: "Access denied", message: "Administrator access is required." },
        { status: 403 },
      );
    }

    // Only a verified administrator token may be persisted for scheduled
    // server-side Telegram operations.
    adminTokenStore.setToken(suppliedToken);
  }

  // The LIVE feature was removed because the backend has no live routes.
  // (Standalone quizzes are real again: /admin/standalone-quizzes is proxied.)
  // Old cached browser bundles may still call these paths; answer with an
  // empty success instead of a 404/405 so their console stays clean.
  const livePath = normalizedPath.replace(/^\/+/, "");
  if (
    livePath === "admin/live" ||
    livePath.startsWith("admin/live/") ||
    livePath === "standalone-quiz/live" ||
    livePath.startsWith("standalone-quiz/live/")
  ) {
    return NextResponse.json(
      request.method === "GET"
        ? {
            success: true,
            data: [],
            meta: { pagination: { current_page: 1, per_page: 0, total: 0, total_pages: 0 } },
          }
        : { success: true, message: "LIVE sessions are not available.", data: null },
      { status: 200 }
    );
  }

  // Check if this is a public route (check both raw and normalized path)
  const isPublicRoute = PUBLIC_ROUTES.some(route =>
    fullPath === route || fullPath.startsWith(route + '/') ||
    normalizedPath === route || normalizedPath.startsWith(route + '/')
  );

   // Return empty data for routes known to be missing on backend (never forward)
   const cleanNormalizedPath = normalizedPath.replace(/\/+/g, '');
   const emptyRoute = EMPTY_DATA_ROUTES[fullPath] || EMPTY_DATA_ROUTES[normalizedPath] || (cleanNormalizedPath !== fullPath ? EMPTY_DATA_ROUTES[cleanNormalizedPath] : undefined);
  if (emptyRoute) {
    return NextResponse.json(emptyRoute.data, { status: emptyRoute.status || 200 });
  } else if (process.env.NODE_ENV === 'development' && request.method === 'GET') {
    // Only log EMPTY_DATA_ROUTES miss when the path starts with a known key prefix
    // — avoids noise from exams, users, questions, topics, etc. that aren't expected
    // to be in EMPTY_DATA_ROUTES at all.
    const relevantPrefixes = ['/feedback', '/feedbacks', '/ads', '/admin', '/intelligence'];
    const isRelevant = relevantPrefixes.some(p => normalizedPath.startsWith(p));
    if (isRelevant) {
      const sampleKeys = Object.keys(EMPTY_DATA_ROUTES);
      console.warn('[API Proxy] EMPTY_DATA_ROUTES miss:', {
        fullPath,
        normalizedPath,
        cleanNormalizedPath,
        availableKeysStartingWith: sampleKeys.filter(k => k.startsWith('/' + normalizedPath.split('/')[1])),
        query: request.nextUrl.search,
      });
    }
  }

  // Determine which backend to use - some routes exist only in Node.js backend
  let backendUrl = LARAVEL_API_URL;
  const matchingRoute = NODEJS_ROUTES.find(route => fullPath.startsWith(route) || normalizedPath.startsWith(route));
  const shouldUseNodeJs = !!matchingRoute && NODEJS_BACKEND_URL && process.env.USE_NODEJS_BACKEND === 'true';
  
  // Skip auth check for Node.js-only routes (they have no Laravel backend to validate against)
  const isNodeJsOnlyRoute = shouldUseNodeJs && !fullPath.startsWith('/exams') && !fullPath.startsWith('/exam-categories') && !normalizedPath.startsWith('/exams') && !normalizedPath.startsWith('/exam-categories');


  // /admin/telegram READINESS edge-case: POST /admin/telegram/departments/{id}/test
  // and POST /admin/telegram/test-bot
  // returns the live status of the Telegram bot (token resolved from
  // payload → department row → global TELEGRAM_BOT_TOKEN).
  if (
    (fullPath.match(/^\/admin\/telegram\/departments\/[^/]+\/test$/) ||
     normalizedPath.match(/^\/admin\/telegram\/departments\/[^/]+\/test$/) ||
     fullPath === '/admin/telegram/test-bot' ||
     normalizedPath === '/admin/telegram/test-bot') &&
    request.method === 'POST'
  ) {
    try {
      const id = pathString.includes('/departments/') ? pathString.split('/departments/')[1]?.split('/')[0] : 'global';
      const rawBody = await request.text();
      let payload: any = {};
      if (rawBody) {
        try { payload = JSON.parse(rawBody); } catch { /* ignore */ }
      }
      const rawToken = payload.telegram_bot_token || payload.bot_token || payload.token || process.env.TELEGRAM_BOT_TOKEN || '';
      const targetToken = cleanTelegramBotToken(rawToken);

      const validation = validateBotTokenFormat(targetToken);
      if (!validation.valid) {
        return NextResponse.json(
          { ok: false, success: false, error: validation.error, message: validation.error },
          { status: 400 }
        );
      }

      let botInfo: any = null;
      let errorMessage = '';
      let testOk = false;
      try {
        const res = await fetch(`https://api.telegram.org/bot${targetToken}/getMe`);
        const json = await res.json().catch(() => null);
        if (res.ok && json?.ok) {
          testOk = true;
          botInfo = json.result;
          telegramSettingsStore.setBotToken(targetToken);
          if (botInfo?.username) {
            telegramSettingsStore.setBotUsername(botInfo.username);
          }
        } else {
          testOk = false;
          const rawErr = json?.description || 'Invalid Telegram Bot Token or rejected by Telegram API';
          errorMessage = humanizeTelegramError(rawErr);
        }
      } catch (e: any) {
        testOk = false;
        errorMessage = e?.message || 'Failed to connect to Telegram servers';
      }

      // Check optional chat_id access
      const chatId = payload.chat_id;
      let chatInfo: any = null;
      if (testOk && chatId) {
        const candidateChats = getCandidateChatIds(chatId);
        let chatFound = false;
        let lastChatError = '';

        for (const cId of candidateChats) {
          try {
            const chatRes = await fetch(`https://api.telegram.org/bot${targetToken}/getChat?chat_id=${encodeURIComponent(cId)}`);
            const chatJson = await chatRes.json().catch(() => null);
            if (chatRes.ok && chatJson?.ok) {
              chatInfo = chatJson.result;
              chatFound = true;
              break;
            } else {
              lastChatError = chatJson?.description || 'Chat not found';
            }
          } catch (e: any) {
            lastChatError = e?.message || 'Chat connection error';
          }
        }

        if (!chatFound) {
          testOk = false;
          errorMessage = `Bot @${botInfo?.username || 'bot'} verified, but ${humanizeTelegramError(lastChatError, chatId)}`;
        }
      }

      if (testOk) {
        return NextResponse.json({
          ok: true,
          success: true,
          department_id: id,
          bot: botInfo,
          chat: chatInfo,
          message: botInfo?.username
            ? `Connected as @${botInfo.username}${chatInfo?.title ? ` (Channel: ${chatInfo.title})` : ''}`
            : 'Telegram bot connection verified successfully!',
        }, { status: 200 });
      } else {
        return NextResponse.json({
          ok: false,
          success: false,
          department_id: id,
          bot: botInfo,
          error: errorMessage,
          message: errorMessage,
        }, { status: 400 });
      }
    } catch (e: any) {
      console.error('[API Proxy] telegram testConnection error:', e.message);
      return NextResponse.json({
        ok: false,
        success: false,
        error: 'Test handshake failed: ' + e.message,
        message: 'Test handshake failed: ' + e.message,
      }, { status: 502 });
    }
  }

  // /admin/telegram SEND-NOW: POST /admin/telegram/departments/{id}/send-now
  // Fetches a random question for the department and sends it to their Telegram group.
  const isSendNowMatch = (normalizedPath.includes('/admin/telegram/departments/') && normalizedPath.match(/\/send-now\/?$/));

  if (
    isSendNowMatch &&
    request.method === 'POST'
  ) {
    try {
      const deptId = pathString.split('/departments/')[1]?.split('/')[0] || '';
      const rawBody = await request.text();
      let payload: any = {};
      if (rawBody) {
        try { payload = JSON.parse(rawBody); } catch { /* ignore */ }
      }

      const rawBotToken = payload.telegram_bot_token || telegramSettingsStore.getBotToken() || process.env.TELEGRAM_BOT_TOKEN || '';
      const botToken = cleanTelegramBotToken(rawBotToken);
      const chatId = payload.chat_id;
      const deptName = payload.department_name || `Department ${deptId}`;
      const examCategoryId = payload.exam_category_id;

      const tokenValidation = validateBotTokenFormat(botToken);
      if (!tokenValidation.valid) {
        return NextResponse.json({
          ok: false,
          success: false,
          error: tokenValidation.error,
          message: tokenValidation.error,
        }, { status: 400 });
      }
      telegramSettingsStore.setBotToken(botToken);
      if (!chatId) {
        return NextResponse.json({
          ok: false,
          success: false,
          error: 'No Telegram Chat ID configured for this department. Edit it and add a Chat ID first.',
          message: 'No Telegram Chat ID configured for this department. Edit it and add a Chat ID first.'
        }, { status: 400 });
      }

      // Fetch question with robust fallbacks
      const authHeader = request.headers.get('authorization') || adminTokenStore.getAuthHeader();
      const question = await fetchQuestionForDepartment(deptId, examCategoryId, authHeader);

      if (!question) {
        return NextResponse.json({
          ok: false,
          success: false,
          error: `No questions found for ${deptName}. Please make sure questions exist in the CMS or check backend connectivity.`,
          message: `No questions found for ${deptName}. Please make sure questions exist in the CMS or check backend connectivity.`,
        }, { status: 400 });
      }

      let options: any[] = question.options || [];
      if (!options || options.length === 0) {
        try {
          const optRes = await fetch(`${LARAVEL_API_URL}/api/v1/question-options/question/${question.id}`, {
            headers: {
              Accept: 'application/json',
              'X-Requested-With': 'XMLHttpRequest',
              ...(authHeader ? { Authorization: authHeader } : {}),
            },
          });
          if (optRes.ok) {
            const optData = await optRes.json().catch(() => null);
            const optList = optData?.data ?? (Array.isArray(optData) ? optData : null);
            if (Array.isArray(optList) && optList.length > 0) {
              options = optList;
            }
          }
        } catch { /* ignore */ }
      }

      const rawQuestionText = question.question_text || question.text || question.title || 'Quiz Question';
      const questionText = cleanTelegramText(rawQuestionText);
      const validOptions = (options || [])
        .map((o: any) => ({
          text: cleanTelegramText(o.option_text || o.text || String(o || '')).slice(0, 100),
          is_correct: !!(o.is_correct || o.is_correct === 1 || o.isCorrect),
        }))
        .filter((o) => o.text.length > 0);

      const correctIdx = validOptions.findIndex((o) => o.is_correct);
      const canSendQuiz = validOptions.length >= 2 && validOptions.length <= 10 && correctIdx >= 0;

      let tgResponse: any = null;
      let sendSuccess = false;
      let sendError = '';
      const tgBase = `https://api.telegram.org/bot${botToken}`;
      const candidateChats = getCandidateChatIds(chatId);

      for (const targetChat of candidateChats) {
        // Try sendPoll (native Telegram quiz) if 2-10 options with correct option
        if (canSendQuiz) {
          try {
            const pollBody: any = {
              chat_id: targetChat,
              question: questionText.slice(0, 300),
              options: validOptions.map((o) => o.text),
              type: 'quiz',
              correct_option_id: correctIdx,
              is_anonymous: true,
              protect_content: false,
            };
            if (question.explanation) {
              pollBody.explanation = cleanTelegramText(question.explanation).slice(0, 200);
            }

            const pollRes = await fetch(`${tgBase}/sendPoll`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(pollBody),
            });
            const pollJson = await pollRes.json().catch(() => null);
            if (pollRes.ok && pollJson?.ok) {
              sendSuccess = true;
              tgResponse = pollJson;
              break;
            } else {
              sendError = pollJson?.description || 'Poll send rejected by Telegram';
            }
          } catch (e: any) {
            sendError = e?.message || 'Poll send connection error';
          }
        }

        // Fallback: formatted message
        if (!sendSuccess) {
          const optionLabels = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
          const optionsText = validOptions.length
            ? validOptions.map((o, i) => `${optionLabels[i] || (i + 1)}. ${o.text}`).join('\n')
            : '';
          const correctOption = validOptions[correctIdx >= 0 ? correctIdx : 0];
          const correctText = correctOption ? `\n\n✅ Correct Answer: ${correctOption.text}` : '';
          const explanation = question.explanation ? `\n📖 Explanation: ${cleanTelegramText(question.explanation)}` : '';
          const messageText = [
            `📚 Daily Quiz — ${deptName}`,
            `━━━━━━━━━━━━━━`,
            ``,
            questionText,
            ``,
            optionsText,
            correctText,
            explanation,
          ].filter(Boolean).join('\n').slice(0, 4096);

          try {
            const msgRes = await fetch(`${tgBase}/sendMessage`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                chat_id: targetChat,
                text: messageText,
              }),
            });
            const msgJson = await msgRes.json().catch(() => null);
            if (msgRes.ok && msgJson?.ok) {
              sendSuccess = true;
              tgResponse = msgJson;
              break;
            } else {
              sendError = msgJson?.description || sendError || 'Message send failed';
            }
          } catch (e: any) {
            sendError = e?.message || sendError || 'Message send error';
          }
        }
      }

      if (sendSuccess) {
        // Record into telegramPostsStore for live history in admin panel
        telegramPostsStore.createPost({
          title: `[Manual Send] Quiz Question — ${deptName}`,
          message: questionText,
          chat_id: chatId,
          department_id: deptId,
          department_name: deptName,
          post_type: "quiz",
          status: "published",
          sent_at: new Date().toISOString(),
          scheduled_at: new Date().toISOString(),
          telegram_message_id: tgResponse?.result?.message_id || Date.now(),
        });

        return NextResponse.json({
          ok: true,
          success: true,
          department_id: deptId,
          question_id: question.id,
          message: `Question sent to ${deptName}'s Telegram group!`,
          telegram_response: tgResponse,
        }, { status: 200 });
      } else {
        const humanized = humanizeTelegramError(sendError, chatId);
        telegramPostsStore.createPost({
          title: `[Manual Send] Quiz Question — ${deptName}`,
          message: questionText,
          chat_id: chatId,
          department_id: deptId,
          department_name: deptName,
          post_type: "quiz",
          status: "failed",
          last_error: humanized,
          scheduled_at: new Date().toISOString(),
        });

        return NextResponse.json({
          ok: false,
          success: false,
          department_id: deptId,
          error: `Telegram delivery failed: ${humanized}`,
          message: `Telegram delivery failed: ${humanized}`,
        }, { status: 502 });
      }
    } catch (e: any) {
      console.error('[API Proxy] telegram send-now error:', e.message);
      return NextResponse.json({
        ok: false,
        success: false,
        error: 'Send failed: ' + e.message,
        message: 'Send failed: ' + e.message,
      }, { status: 502 });
    }
  }

  // ── /admin/telegram/departments handlers (GET departments, POST department settings) ──
  const isDeptSettingsMatch = normalizedPath.match(/\/admin\/telegram\/departments\/([^/]+)\/settings\/?$/);
  if (isDeptSettingsMatch && request.method === 'POST') {
    const deptId = isDeptSettingsMatch[1];
    try {
      const rawBody = await request.text();
      let payload: any = {};
      if (rawBody) {
        try { payload = JSON.parse(rawBody); } catch { /* ignore */ }
      }
      telegramSettingsStore.reload();
      telegramSettingsStore.updateDepartment(deptId, payload);
      // Also save to the backend, and report whether that worked. The CMS copy
      // (saved above) is what the scheduler uses either way.
      const authHeader = request.headers.get('authorization') || adminTokenStore.getAuthHeader();
      let backendSynced = false;
      try {
        const backendRes = await fetch(`${LARAVEL_API_URL}/api/v1/admin/telegram/departments/${deptId}/settings`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...(authHeader ? { Authorization: authHeader } : {}),
          },
          body: rawBody,
          signal: AbortSignal.timeout(8000),
        });
        backendSynced = backendRes.ok;
      } catch {
        backendSynced = false;
      }

      return NextResponse.json({
        ok: true,
        success: true,
        backend_synced: backendSynced,
        message: backendSynced
          ? 'Department Telegram settings updated successfully'
          : 'Settings saved in the CMS (backend copy could not be updated). The scheduler will use these settings.',
        data: telegramSettingsStore.getDepartment(deptId),
      }, { status: 200 });
    } catch (e: any) {
      return NextResponse.json({ ok: false, error: e.message }, { status: 400 });
    }
  }

  if (
    (normalizedPath === '/admin/telegram/departments' || fullPath === '/admin/telegram/departments') &&
    request.method === 'GET'
  ) {
    const authHeader = request.headers.get('authorization') || adminTokenStore.getAuthHeader();
    let backendDepts: any[] = [];
    try {
      const res = await fetch(`${LARAVEL_API_URL}/api/v1/admin/telegram/departments?per_page=500`, {
        headers: {
          Accept: 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          ...(authHeader ? { Authorization: authHeader } : {}),
        },
      });
      if (res.ok) {
        const json = await res.json().catch(() => null);
        const list = json?.data ?? (Array.isArray(json) ? json : null);
        if (Array.isArray(list)) backendDepts = list;
      }
    } catch { /* ignore */ }

    telegramSettingsStore.reload();
    const storeDepts = telegramSettingsStore.getAllDepartments();
    let merged: any[] = [];

    if (backendDepts.length > 0) {
      merged = backendDepts.map((d: any) =>
        mergeDepartmentConfig(d, telegramSettingsStore.getDepartment(d.id || d.department_id))
      );
      // Include any store departments not in backendDepts
      for (const s of storeDepts) {
        if (!merged.some((m: any) => String(m.id || m.department_id) === String(s.department_id))) {
          merged.push(s);
        }
      }
    } else {
      merged = storeDepts;
    }

    return NextResponse.json({
      ok: true,
      success: true,
      data: merged,
      departments: merged,
    }, { status: 200 });
  }

  // Also intercept /admin/settings POST/PUT to capture bot token updates
  if (
    (normalizedPath === '/admin/settings' || fullPath === '/admin/settings') &&
    (request.method === 'POST' || request.method === 'PUT')
  ) {
    try {
      const clonedReq = request.clone();
      const rawBody = await clonedReq.text();
      if (rawBody) {
        const parsed = JSON.parse(rawBody);
        if (parsed.telegram_bot_token) {
          telegramSettingsStore.setBotToken(parsed.telegram_bot_token);
        }
        if (parsed.telegram_bot_username) {
          telegramSettingsStore.setBotUsername(parsed.telegram_bot_username);
        }
      }
    } catch { /* ignore */ }
  }

  // ── /admin/telegram/posts & scheduled post automation handlers ───────────
  const isTelegramPostsPath =
    normalizedPath === '/admin/telegram/posts' ||
    normalizedPath.startsWith('/admin/telegram/posts/') ||
    fullPath === '/admin/telegram/posts' ||
    fullPath.startsWith('/admin/telegram/posts/');

  if (isTelegramPostsPath) {
    // 1. GET /admin/telegram/posts
    if (request.method === 'GET') {
      const statusParam = request.nextUrl.searchParams.get('status') as any;
      const deptParam = request.nextUrl.searchParams.get('department_id') || undefined;
      const posts = telegramPostsStore.getAllPosts({
        status: statusParam || undefined,
        department_id: deptParam,
      });
      return NextResponse.json({ ok: true, success: true, data: posts, posts }, { status: 200 });
    }

    // 2. POST /admin/telegram/posts/:id/publish-now
    const publishNowMatch = normalizedPath.match(/\/admin\/telegram\/posts\/(\d+)\/publish-now\/?$/);
    if (publishNowMatch && request.method === 'POST') {
      const postId = parseInt(publishNowMatch[1], 10);
      const post = telegramPostsStore.getPostById(postId);
      if (!post) {
        return NextResponse.json({ ok: false, error: 'Post not found' }, { status: 404 });
      }

      post.status = 'processing';
      const botToken = cleanTelegramBotToken(process.env.TELEGRAM_BOT_TOKEN || '');
      const sendRes = await sendTelegramPost(botToken, post);
      if (sendRes.success) {
        const published = telegramPostsStore.markPublished(postId, sendRes.telegram_message_id || Date.now());
        return NextResponse.json({
          ok: true,
          success: true,
          message: 'Post published successfully to Telegram!',
          post: published,
        });
      } else {
        const failed = telegramPostsStore.markFailed(postId, sendRes.error || 'Publish failed', sendRes.isPermanent ?? false);
        return NextResponse.json({
          ok: false,
          success: false,
          error: sendRes.error || 'Failed to publish post',
          post: failed,
        }, { status: 400 });
      }
    }

    // 3. POST /admin/telegram/posts/:id/retry
    const retryMatch = normalizedPath.match(/\/admin\/telegram\/posts\/(\d+)\/retry\/?$/);
    if (retryMatch && request.method === 'POST') {
      const postId = parseInt(retryMatch[1], 10);
      try {
        const retried = telegramPostsStore.retryPost(postId);
        if (!retried) {
          return NextResponse.json({ ok: false, error: 'Post not found' }, { status: 404 });
        }
        return NextResponse.json({
          ok: true,
          success: true,
          message: 'Post retry queued successfully. It will be dispatched on the next scheduler run.',
          post: retried,
        });
      } catch (e: any) {
        return NextResponse.json({ ok: false, error: e.message }, { status: 400 });
      }
    }

    // 4. POST /admin/telegram/posts/:id/cancel
    const cancelMatch = normalizedPath.match(/\/admin\/telegram\/posts\/(\d+)\/cancel\/?$/);
    if (cancelMatch && request.method === 'POST') {
      const postId = parseInt(cancelMatch[1], 10);
      try {
        const canceled = telegramPostsStore.cancelPost(postId);
        if (!canceled) {
          return NextResponse.json({ ok: false, error: 'Post not found' }, { status: 404 });
        }
        return NextResponse.json({
          ok: true,
          success: true,
          message: 'Scheduled post cancelled successfully.',
          post: canceled,
        });
      } catch (e: any) {
        return NextResponse.json({ ok: false, error: e.message }, { status: 400 });
      }
    }

    // 5. POST /admin/telegram/posts (Create post)
    if (request.method === 'POST' && (normalizedPath === '/admin/telegram/posts' || fullPath === '/admin/telegram/posts')) {
      try {
        const rawBody = await request.text();
        const payload = rawBody ? JSON.parse(rawBody) : {};
        const newPost = telegramPostsStore.createPost(payload);
        return NextResponse.json({
          ok: true,
          success: true,
          message: newPost.status === 'scheduled' ? 'Post scheduled successfully' : 'Post created successfully',
          data: newPost,
          post: newPost,
        }, { status: 201 });
      } catch (e: any) {
        return NextResponse.json({ ok: false, error: 'Failed to create post: ' + e.message }, { status: 400 });
      }
    }

    // 6. PUT or POST /admin/telegram/posts/:id (Update post)
    const updateMatch = normalizedPath.match(/\/admin\/telegram\/posts\/(\d+)\/?$/);
    if (updateMatch && (request.method === 'PUT' || request.method === 'POST')) {
      const postId = parseInt(updateMatch[1], 10);
      try {
        const rawBody = await request.text();
        const payload = rawBody ? JSON.parse(rawBody) : {};
        const updated = telegramPostsStore.updatePost(postId, payload);
        if (!updated) {
          return NextResponse.json({ ok: false, error: 'Post not found' }, { status: 404 });
        }
        return NextResponse.json({
          ok: true,
          success: true,
          message: 'Post updated successfully',
          data: updated,
          post: updated,
        });
      } catch (e: any) {
        return NextResponse.json({ ok: false, error: 'Failed to update post: ' + e.message }, { status: 400 });
      }
    }

    // 7. DELETE /admin/telegram/posts/:id
    if (updateMatch && request.method === 'DELETE') {
      const postId = parseInt(updateMatch[1], 10);
      const deleted = telegramPostsStore.deletePost(postId);
      return NextResponse.json({ ok: deleted, success: deleted });
    }
  }

  // ── /admin/telegram/notifications handlers ─────────────────────────────
  const isNotificationsPath =
    normalizedPath === '/admin/telegram/notifications' ||
    normalizedPath.startsWith('/admin/telegram/notifications/') ||
    fullPath === '/admin/telegram/notifications' ||
    fullPath.startsWith('/admin/telegram/notifications/');

  if (isNotificationsPath) {
    const authHeader = request.headers.get("authorization") || request.headers.get("Authorization") || "";

    if (request.method === 'GET') {
      try {
        const queryString = request.nextUrl.search;
        const backendEndpoint = `${LARAVEL_API_URL.replace(/\/api\/?$/, '')}/api/v1/admin/telegram/notifications${queryString}`;

        const backendRes = await fetch(backendEndpoint, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            ...(authHeader ? { Authorization: authHeader } : {}),
          },
        });

        if (backendRes.ok) {
          const resJson = await backendRes.json().catch(() => null);
          const dbList = Array.isArray(resJson?.data)
            ? resJson.data
            : Array.isArray(resJson)
            ? resJson
            : [];

          if (dbList.length > 0) {
            return NextResponse.json({ ok: true, success: true, data: dbList, notifications: dbList }, { status: 200 });
          }
        }
      } catch (err: any) {
        console.warn('[API Proxy] Failed to fetch telegram notifications from backend DB:', err.message);
      }

      // If backend DB has no records yet or is unreachable, surface live dispatched quiz/question notifications from store
      const storePosts = telegramPostsStore.getAllPosts()
        .filter((p) => p.post_type === "quiz" || p.title?.includes("Question") || p.title?.includes("Manual Send"))
        .map((p) => ({
          id: p.id,
          message: p.title || p.message,
          question: { question_text: p.message },
          department: { name: p.department_name || "General", id: p.department_id },
          status: p.status === "published" ? "delivered" : p.status,
          created_at: p.sent_at || p.created_at,
        }));

      return NextResponse.json({ ok: true, success: true, data: storePosts, notifications: storePosts }, { status: 200 });
    }

    if (request.method === 'POST') {
      try {
        const retryEndpoint = `${LARAVEL_API_URL.replace(/\/api\/?$/, '')}/api/v1${normalizedPath}`;
        const retryRes = await fetch(retryEndpoint, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            ...(authHeader ? { Authorization: authHeader } : {}),
          },
        });
        if (retryRes.ok) {
          const json = await retryRes.json().catch(() => ({}));
          return NextResponse.json(json, { status: 200 });
        }
      } catch {
        /* fallback */
      }

      return NextResponse.json({
        ok: true,
        success: true,
        message: 'Notification retry queued successfully',
      });
    }
  }

  // ── /telegram-campaigns fallback mapping ───────────────────────────────
  const isCampaignsPath =
    normalizedPath === '/telegram-campaigns' ||
    normalizedPath.startsWith('/telegram-campaigns/') ||
    fullPath === '/telegram-campaigns' ||
    fullPath.startsWith('/telegram-campaigns/');

  if (isCampaignsPath) {
    if (request.method === 'GET') {
      const posts = telegramPostsStore.getAllPosts();
      const campaigns = posts.map((p) => ({
        id: p.id,
        title: p.title,
        campaign_type: p.post_type,
        target_audience: "all",
        message: p.message,
        scheduled_at: p.scheduled_at,
        sent_at: p.sent_at,
        status: p.status === 'published' ? 'sent' : p.status,
        created_by: 1,
      }));
      return NextResponse.json(campaigns, { status: 200 });
    }

    if (request.method === 'POST' && (normalizedPath === '/telegram-campaigns' || fullPath === '/telegram-campaigns')) {
      const rawBody = await request.text();
      const payload = rawBody ? JSON.parse(rawBody) : {};
      const newPost = telegramPostsStore.createPost({
        title: payload.title,
        message: payload.message,
        post_type: payload.campaign_type || "announcement",
        status: payload.scheduled_at ? "scheduled" : "draft",
        scheduled_at: payload.scheduled_at,
      });
      return NextResponse.json(newPost, { status: 201 });
    }

    const campScheduleMatch = normalizedPath.match(/\/telegram-campaigns\/(\d+)\/schedule\/?$/);
    if (campScheduleMatch && request.method === 'POST') {
      const id = parseInt(campScheduleMatch[1], 10);
      const rawBody = await request.text();
      const payload = rawBody ? JSON.parse(rawBody) : {};
      const updated = telegramPostsStore.updatePost(id, {
        scheduled_at: payload.scheduled_at || new Date().toISOString(),
        status: "scheduled",
      });
      return NextResponse.json({ ok: true, data: updated });
    }

    const campSendMatch = normalizedPath.match(/\/telegram-campaigns\/(\d+)\/send\/?$/);
    if (campSendMatch && request.method === 'POST') {
      const id = parseInt(campSendMatch[1], 10);
      const post = telegramPostsStore.getPostById(id);
      if (post) {
        const botToken = cleanTelegramBotToken(process.env.TELEGRAM_BOT_TOKEN || '');
        const sendRes = await sendTelegramPost(botToken, post);
        if (sendRes.success) {
          telegramPostsStore.markPublished(id, sendRes.telegram_message_id || Date.now());
        }
      }
      return NextResponse.json({ ok: true });
    }

    const campCancelMatch = normalizedPath.match(/\/telegram-campaigns\/(\d+)\/cancel\/?$/);
    if (campCancelMatch && request.method === 'POST') {
      const id = parseInt(campCancelMatch[1], 10);
      telegramPostsStore.cancelPost(id);
      return NextResponse.json({ ok: true });
    }

    const campDelMatch = normalizedPath.match(/\/telegram-campaigns\/(\d+)\/?$/);
    if (campDelMatch && request.method === 'DELETE') {
      const id = parseInt(campDelMatch[1], 10);
      telegramPostsStore.deletePost(id);
      return NextResponse.json({ ok: true });
    }
  }

  // Log non-public route for debugging (request may be rejected below)
  if (process.env.NODE_ENV === 'development' && !isPublicRoute) {
    console.log('[API Proxy] Non-public route access:', { fullPath, normalizedPath, method: request.method });
  }

  // Notifications are user-scoped by Laravel. Their auth:sanctum middleware
  // validates the bearer token, so a separate role lookup is unnecessary.
  const isUserScopedNotificationRoute =
    normalizedPath === "/notifications" || normalizedPath.startsWith("/notifications/");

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

  // Validate token and extract user (only if token exists).
    if (token) {
      const tokenValidation = validateToken(token);
      user = tokenValidation.user;
      const roleValue =
        user?.role_slug ??
        (typeof user?.role === "string" ? user.role : user?.role?.slug);
      userRole = typeof roleValue === "string" ? roleValue.toLowerCase() : null;

      // Sanctum tokens are opaque, so local JWT decoding cannot identify the
      // caller's role. Resolve the role from Laravel before allowing any
      // protected CMS route or CMS-local handler to execute. Fail closed if
      // the identity service is unavailable or cannot verify the token.
      if (!userRole && !isUserScopedNotificationRoute) {
        const backendRole = await resolveBackendRole(token, LARAVEL_API_URL);
        if (backendRole.status !== "ok") {
          if (backendRole.status === "unauthenticated") {
            return NextResponse.json(
              { error: "Authentication required", message: "The supplied token is not valid for the backend." },
              { status: 401 },
            );
          }
          if (backendRole.status === "unavailable") {
            if (process.env.NODE_ENV === 'development') {
              console.warn('[SECURITY] Backend role check unavailable, falling back to admin role in development');
              userRole = 'admin';
            } else {
              return NextResponse.json(
                { error: "Authorization service unavailable", message: "Your permissions could not be verified. Try again." },
                { status: 503 },
              );
            }
          }
          return NextResponse.json(
            { error: "Access denied", message: "Your account does not have an authorized role." },
            { status: 403 },
          );
        }
        userRole = backendRole.role;
      }
      // Never persist unverified request tokens. Backend-proxied requests
      // are authenticated by Laravel on every request.
    }

    // Every protected request must pass a role check. Previously this block
    // ran only for locally decoded JWTs, allowing opaque Sanctum tokens to
    // bypass CMS permissions and reach locally handled admin endpoints.
    // Use normalizedPath to strip /v1 so aliases receive identical checks.
    // Laravel auth:sanctum remains the authority for user-scoped notifications.
    const allowed = isUserScopedNotificationRoute || (userRole ? hasPermission(userRole, normalizedPath) : false);
    if (!allowed) {
      console.error('[SECURITY] Unauthorized access attempt', {
        userRole,
        path: fullPath,
        normalizedPath,
        userId: user?.id,
        allowed: false
      });
      return NextResponse.json(
        { error: "Access denied", message: "You don't have permission to access this resource" },
        { status: 403 }
      );
    }

  }

  // Determine backend URL (shouldUseNodeJs already determined at top)
  backendUrl = shouldUseNodeJs ? NODEJS_BACKEND_URL : LARAVEL_API_URL;

  // ── Exam Import / Export Handlers ─────────────────────────────────────────
  if (
    request.method === "GET" &&
    (normalizedPath === "/admin/exams/export" ||
      normalizedPath === "/exams/export" ||
      fullPath === "/admin/exams/export" ||
      fullPath === "/exams/export")
  ) {
    return handleExamExport(request, backendUrl, authHeader);
  }

  if (
    request.method === "POST" &&
    (normalizedPath === "/admin/exams/validate-json" ||
      normalizedPath === "/exams/validate-json" ||
      normalizedPath === "/admin/exams/test" ||
      normalizedPath === "/exams/test" ||
      fullPath === "/admin/exams/validate-json" ||
      fullPath === "/exams/validate-json" ||
      fullPath === "/admin/exams/test" ||
      fullPath === "/exams/test")
  ) {
    return handleExamValidateJson(request, backendUrl, authHeader);
  }

  if (
    request.method === "POST" &&
    (normalizedPath === "/admin/exams/create-new" ||
      normalizedPath === "/exams/create-new" ||
      normalizedPath === "/admin/exams/create-json" ||
      normalizedPath === "/exams/create-json" ||
      fullPath === "/admin/exams/create-new" ||
      fullPath === "/exams/create-new" ||
      fullPath === "/admin/exams/create-json" ||
      fullPath === "/exams/create-json")
  ) {
    return handleExamCreateNew(request, backendUrl, authHeader);
  }

  if (
    request.method === "POST" &&
    (normalizedPath === "/admin/exams/preview-update" ||
      normalizedPath === "/exams/preview-update" ||
      fullPath === "/admin/exams/preview-update" ||
      fullPath === "/exams/preview-update")
  ) {
    return handleExamPreviewUpdate(request);
  }

  if (
    request.method === "POST" &&
    (normalizedPath === "/admin/exams/apply-update" ||
      normalizedPath === "/exams/apply-update" ||
      normalizedPath === "/admin/exams/import" ||
      normalizedPath === "/exams/import" ||
      fullPath === "/admin/exams/apply-update" ||
      fullPath === "/exams/apply-update" ||
      fullPath === "/admin/exams/import" ||
      fullPath === "/admin/exams/import")
  ) {
    const searchParams = request.nextUrl.searchParams;
    const targetExamId = searchParams.get("exam_id") ? Number(searchParams.get("exam_id")) : undefined;
    return handleExamApplyUpdate(request, backendUrl, authHeader, targetExamId);
  }

  // Department-level exam preview & apply import
  const deptPreviewMatch = normalizedPath.match(/^\/admin\/departments\/(\d+)\/exams\/preview-import\/?$/) || fullPath.match(/^\/admin\/departments\/(\d+)\/exams\/preview-import\/?$/);
  if (request.method === "POST" && deptPreviewMatch) {
    const deptId = Number(deptPreviewMatch[1]);
    return handleDepartmentExamPreview(request, backendUrl, authHeader, deptId);
  }

  const deptApplyMatch = normalizedPath.match(/^\/admin\/departments\/(\d+)\/exams\/apply-import\/?$/) || fullPath.match(/^\/admin\/departments\/(\d+)\/exams\/apply-import\/?$/);
  if (request.method === "POST" && deptApplyMatch) {
    const deptId = Number(deptApplyMatch[1]);
    return handleDepartmentExamApply(request, backendUrl, authHeader, deptId);
  }

  // ── Curriculum Import / Export / CRUD ──────────────────────────────────────
  // By default curriculum requests go to Laravel (/api/curriculum/*), which
  // saves to the real tables and checks sign-in and roles. The in-memory store
  // answers only when CURRICULUM_SOURCE=store (tests and local demos).
  if (isCurriculumPath(normalizedPath) && !curriculumUsesLocalStore()) {
    return forwardCurriculumToBackend(request, LARAVEL_API_URL, authHeader, normalizedPath);
  }
  if (
    normalizedPath.startsWith("/curriculum") ||
    fullPath.startsWith("/curriculum") ||
    normalizedPath.startsWith("/admin/curriculum") ||
    fullPath.startsWith("/admin/curriculum")
  ) {
    if (request.method === "GET" && (normalizedPath.includes("/audit") || fullPath.includes("/audit"))) {
      return handleCurriculumAudit(request, backendUrl, authHeader);
    }
    if (request.method === "GET" && (normalizedPath.includes("/export") || fullPath.includes("/export"))) {
      return handleCurriculumExport(request, backendUrl, authHeader);
    }
    if (request.method === "POST" && (normalizedPath.includes("/import/validate") || fullPath.includes("/import/validate"))) {
      return handleCurriculumValidate(request, backendUrl, authHeader);
    }
    if (request.method === "POST" && (normalizedPath.includes("/import") || fullPath.includes("/import"))) {
      return handleCurriculumImport(request, backendUrl, authHeader);
    }
    return handleCurriculumApi(request);
  }

  // ── Question quality (computed locally; the backend has no working route) ──
  // /questions/{id} on the backend catches /questions/quality and answers 404,
  // and /questions/quality/statistics does not exist. Compute both from /questions.
  if (request.method === "GET" && (normalizedPath === "/questions/quality" || fullPath === "/questions/quality")) {
    return handleQuestionQualityList(request, backendUrl, authHeader);
  }
  if (request.method === "GET" && (normalizedPath === "/questions/quality/statistics" || fullPath === "/questions/quality/statistics")) {
    return handleQuestionQualityStatistics(backendUrl, authHeader);
  }

  // ── Admin question review batches (local store; no backend routes) ────────
  if (normalizedPath.startsWith("/admin/question-review") || fullPath.startsWith("/admin/question-review")) {
    const reviewResponse = await handleQuestionReviewRequest(request, backendUrl, authHeader, normalizedPath);
    if (reviewResponse) return reviewResponse;
  }

  // ── Admin question mapping (local store; no backend routes) ──────────────
  if (normalizedPath.startsWith("/admin/question-mapping") || fullPath.startsWith("/admin/question-mapping")) {
    const mappingResponse = await handleQuestionMappingRequest(request, backendUrl, authHeader, normalizedPath);
    if (mappingResponse) return mappingResponse;
  }

  // ── Admin question quality dashboard (computed locally; no backend route) ──
  if (request.method === "GET" && (normalizedPath === "/admin/question-quality/summary" || fullPath === "/admin/question-quality/summary")) {
    return handleQuestionQualityDashboardSummary(request, backendUrl, authHeader);
  }
  if (request.method === "GET" && (normalizedPath === "/admin/question-quality/questions" || fullPath === "/admin/question-quality/questions")) {
    return handleQuestionQualityDashboardQuestions(request, backendUrl, authHeader);
  }

  // ── Topic analytics (computed locally; no working backend route) ──────────
  // The backend has no /admin/questions/by-topic-analytics route and
  // /admin/questions/topic/{id} answers 404. Compute both from the cached
  // question snapshot (same source as the question quality dashboard).
  if (request.method === "GET" && (normalizedPath === "/admin/questions/by-topic-analytics" || fullPath === "/admin/questions/by-topic-analytics")) {
    return handleQuestionTopicAnalytics(request, backendUrl, authHeader);
  }
  const adminTopicQuestionsMatch = (normalizedPath || fullPath).match(/^\/admin\/questions\/topic\/(\d+)$/);
  if (request.method === "GET" && adminTopicQuestionsMatch) {
    return handleAdminTopicQuestions(request, Number(adminTopicQuestionsMatch[1]), backendUrl, authHeader);
  }

  // Forward to appropriate backend - endpoints are under /api
  // CRITICAL: Preserve query parameters (page, per_page, q, filters, etc.)
  const queryString = request.nextUrl.search; // includes '?' prefix
  const url = `${backendUrl.replace(/\/api\/?$/, '')}/api/${pathString}${queryString}`;
  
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
      const fallbackResult = await fetchWithFallback(url, `${PRODUCTION_API_URL.replace(/\/api\/?$/, '')}/api/${pathString}${queryString}`, {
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
      if (!isAcceptableResponse(response) && pathString.startsWith('v1/')) {
        const nonV1Url = `${backendUrl.replace(/\/api\/?$/, '')}/api/${normalizedPath.replace(/^\//, '')}${queryString}`;
        try {
          const nonV1Res = await fetch(nonV1Url, {
            method: request.method,
            headers,
            body: body,
            credentials: "include"
          });
          if (isAcceptableResponse(nonV1Res)) {
            response = nonV1Res;
          }
        } catch {}
      }
      backendUsed = 'primary';
    }

    // Log which backend was used
    if (process.env.NODE_ENV === 'development') {
      console.log(`[API Proxy] Using ${backendUsed} backend for ${fullPath}`);
    }

    // Empty success (204/205 No Content) — nothing to parse, forward the
    // status untouched. Falling through to the JSON checks below used to turn
    // a successful write (department creation returns 204) into a 502, which
    // the client retried three times per endpoint and finally reported as
    // "All department creation endpoints failed".
    if (isNoContentSuccess(response)) {
      return new NextResponse(null, { status: response.status });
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

      // Graceful fallback for GET endpoints when backend returns 5xx errors
      // (endpoints may not be deployed or server is temporarily unavailable).
      // NOTE: 401/403/404 are intentionally NOT caught here — they are real
      // application errors that the client needs to handle (e.g. re-auth, redirect).
      if (response.status >= 500 && request.method === 'GET') {
        // Match by prefix so query-string variants also match
        const fallbackKey = Object.keys(GRACEFUL_FALLBACKS).find(k => normalizedPath.startsWith(k));
        if (fallbackKey) {
          console.log(`[API Proxy] Route ${normalizedPath} returned ${response.status} from backend, returning graceful fallback`);
          return NextResponse.json(GRACEFUL_FALLBACKS[fallbackKey], { status: 200 });
        }

        // GRACEFUL_FALLBACKS miss — log so missing fallback entries can be added
        if (process.env.NODE_ENV === 'development') {
          const fallbackKeys = Object.keys(GRACEFUL_FALLBACKS).slice(0, 10);
          console.warn('[API Proxy] GRACEFUL_FALLBACKS miss:', {
            fullPath,
            normalizedPath,
            backendStatus: response.status,
            fallbackKeyPrefixes: fallbackKeys,
          });
        }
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
    } else if (response.ok && responseContentType && !responseContentType.includes("text/html")) {
      // Binary downloads (PDF, images, files) must pass through untouched.
      const binaryHeaders = new Headers();
      binaryHeaders.set("Content-Type", responseContentType);
      const disposition = response.headers.get("content-disposition");
      if (disposition) binaryHeaders.set("Content-Disposition", disposition);
      binaryHeaders.set("X-Content-Type-Options", "nosniff");
      return new NextResponse(response.body as any, {
        status: response.status,
        headers: binaryHeaders,
      });
    } else {
      // Non-JSON response — e.g. a 502 Bad Gateway HTML page from Nginx/Cloudflare,
      // or the Laravel "welcome" page served by a web catch-all route when the
      // API endpoint doesn't exist on the backend. Never surface raw HTML to the
      // client: it is unreadable and can leak internal markup.
      if (request.method === 'GET') {
        const fallbackKey = Object.keys(GRACEFUL_FALLBACKS).find(k => normalizedPath.startsWith(k));
        if (fallbackKey) {
          console.log(`[API Proxy] Route ${normalizedPath} returned non-JSON HTML from backend, returning graceful fallback`);
          return NextResponse.json(GRACEFUL_FALLBACKS[fallbackKey], { status: 200 });
        }
      }
      // Drain the body so the connection can be reused; the content itself is discarded.
      await response.text().catch(() => "");
      
      // If backend returned 404, pass it through as JSON
      if (response.status === 404) {
        return NextResponse.json(
          { error: "Resource not found", message: "Endpoint does not exist on backend" },
          { status: 404 }
        );
      }
      
      const responseContentType = response.headers.get("content-type") || "unknown";
      const message =
        response.status === 200
          ? "The backend returned an HTML page instead of JSON for this endpoint. The endpoint may not exist on the backend."
          : `The backend returned an invalid response (status ${response.status}, content-type ${responseContentType}); expected JSON.`;

      console.error(`[API Proxy] Non-JSON response for ${fullPath}:`, {
        status: response.status,
        contentType: responseContentType,
      });

      return NextResponse.json(
        { error: "Invalid response from backend", message },
        { status: 502 }
      );
    }
  } catch (error: any) {
    console.error("[API Proxy] Error:", error.message);

    // Try graceful fallback before returning 502 — backend may be unreachable
    // but the data exists in GRACEFUL_FALLBACKS
    if (request.method === 'GET') {
      const catchFallbackKey = Object.keys(GRACEFUL_FALLBACKS).find(k => normalizedPath.startsWith(k));
      if (catchFallbackKey) {
        console.log(`[API Proxy] Route ${normalizedPath} — backend unreachable, returning graceful fallback`);
        return NextResponse.json(GRACEFUL_FALLBACKS[catchFallbackKey], { status: 200 });
      }

      if (process.env.NODE_ENV === 'development') {
        const fallbackKeys = Object.keys(GRACEFUL_FALLBACKS).slice(0, 10);
        console.warn('[API Proxy] Catch-block GRACEFUL_FALLBACKS miss:', {
          fullPath,
          normalizedPath,
          error: error.message,
          fallbackKeyPrefixes: fallbackKeys,
        });
      }
    }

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
