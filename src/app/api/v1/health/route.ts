import { NextRequest, NextResponse } from "next/server";
import { getBackendBaseUrl } from "@/lib/backend-url";

const LARAVEL_API_URL = getBackendBaseUrl();

// Import EMPTY_DATA_ROUTES keys by re-defining the same set here.
// We can't import from the catch-all route because it uses top-level
 // Node.js-only imports (jsonwebtoken). Keep this list in sync manually.
const EMPTY_DATA_ROUTES_ACTIVE: Record<string, string> = {
  '/feedback': 'Mock: empty array',
  '/feedbacks': 'Mock: empty array',
  '/feedbacks/all': 'Mock: empty array',
  '/admin/feedbacks': 'Mock: empty array',
  '/admin/feedback': 'Mock: empty array',
  '/ads': 'Mock: paginated empty',
  '/ads/statistics': 'Mock: zero counters',
  '/admin/subscription-plans': 'Mock: empty array',
  '/admin/premium-users': 'Mock: empty array',
  '/admin/detailed-analytics': 'Mock: empty chart data',
  '/admin/stats': 'Mock: zero growth stats',
  '/admin/revenue': 'Mock: zero revenue',
  '/admin/study/plans': 'Fallback: backend returns 500',
  '/admin/study/tasks': 'Fallback: backend returns 500',
  '/admin/study/sessions': 'Fallback: backend returns 500',
  '/admin/study/quizzes': 'Fallback: backend returns 500',
  '/admin/study/progress': 'Fallback: backend returns 500',
  '/admin/study/at-risk': 'Fallback: backend returns 500',
  '/admin/ai/providers': 'Fallback: AI controller not deployed',
  '/admin/ai/feature-routes': 'Fallback: AI controller not deployed',
  '/admin/ai/prompts': 'Fallback: AI controller not deployed',
  '/admin/ai/analytics/dashboard': 'Fallback: AI controller not deployed',
  '/admin/ai/analytics/logs': 'Fallback: AI controller not deployed',
  '/intelligence/growth/dashboard': 'Mock: no growth module',
  '/intelligence/rankings': 'Mock: no rankings module',
  '/intelligence/rankings/recalculate': 'Mock: no rankings module',
  '/intelligence/growth/competitor': 'Mock: no growth module',
};

// Key backend endpoints to probe for live status
const PROBE_ENDPOINTS = [
  { id: 'laravel-health', label: 'Laravel Health', url: '/api/health' },
  { id: 'users',           label: 'Users',           url: '/api/v1/users?page=1&per_page=1' },
  { id: 'exams',           label: 'Exams',           url: '/api/v1/exams?page=1&per_page=1' },
  { id: 'exam-categories', label: 'Exam Categories', url: '/api/v1/exam-categories' },
  { id: 'colleges',        label: 'Colleges',        url: '/api/v1/colleges' },
  { id: 'departments',     label: 'Departments',     url: '/api/v1/departments?page=1&per_page=1' },
  { id: 'topics',          label: 'Topics',          url: '/api/v1/topics?page=1&per_page=1' },
  { id: 'bi-summary',      label: 'BI Summary',      url: '/api/v1/admin/bi/dashboard/summary' },
  { id: 'plans',           label: 'Plans',           url: '/api/v1/plans' },
];

// ─── Probe Helpers ─────────────────────────────────────────

interface ProbeResult {
  id: string;
  endpoint: string;
  status: 'healthy' | 'degraded' | 'error' | 'unreachable';
  statusCode: number | null;
  responseTimeMs: number;
  error?: string;
}

async function probeEndpoint(fullUrl: string, label: string, token: string | null): Promise<ProbeResult> {
  const start = performance.now();
  const headers: Record<string, string> = {
    'Accept': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  try {
    // Fetch through the Vercel proxy itself (same-origin), or directly to backend.
    // For /api/health (Next.js route) use relative URL; for others also relative.
    // If we're running on Vercel, relative URLs become https://site.vercel.app/api/...
    const response = await fetch(fullUrl, {
      headers,
      signal: AbortSignal.timeout(6000),
    });
    const ms = Math.round(performance.now() - start);

    if (response.ok) {
      return { id: label, endpoint: label, status: 'healthy', statusCode: response.status, responseTimeMs: ms };
    }
    if (response.status >= 500) {
      return { id: label, endpoint: label, status: 'error', statusCode: response.status, responseTimeMs: ms };
    }
    return { id: label, endpoint: label, status: 'degraded', statusCode: response.status, responseTimeMs: ms };
  } catch (err: any) {
    const ms = Math.round(performance.now() - start);
    const isTimeout = err.name === 'AbortError';
    return {
      id: label,
      endpoint: label,
      status: isTimeout ? 'unreachable' : 'error',
      statusCode: null,
      responseTimeMs: ms,
      error: isTimeout ? 'Timeout (6s)' : err.message?.slice(0, 100),
    };
  }
}

// ─── Handler ───────────────────────────────────────────────

export async function GET(request: NextRequest) {
  const baseUrl = `${request.nextUrl.protocol}//${request.nextUrl.host}`;
  const authHeader = request.headers.get('authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

  const probeTasks = PROBE_ENDPOINTS.map(async (ep) => {
    const url = `${baseUrl}${ep.url}`;
    return await probeEndpoint(url, ep.label, token);
  });

  const probeResults = await Promise.allSettled(probeTasks);

  const healthyProbes = probeResults.filter(
    (r) => r.status === 'fulfilled' && r.value.status === 'healthy'
  ).length;
  const degradedProbes = probeResults.filter(
    (r) => r.status === 'fulfilled' && r.value.status === 'degraded'
  ).length;
  const erroredProbes = probeResults.filter(
    (r) => r.status === 'fulfilled' && (r.value.status === 'error' || r.value.status === 'unreachable')
  ).length;

  // Compute which EMPTY_DATA_ROUTES entries are commenting-out real endpoints
  // (i.e. backend works but proxy blocks with fallback)
  const staleFallbacks = [] as { route: string; note: string }[];
  // We can check known-fixed endpoints here:
  // - /users was fixed and EMPTY_DATA_ROUTES was removed
  // - BI endpoints were fixed and EMPTY_DATA_ROUTES was removed
  // The remaining active fallbacks:
  for (const [route, note] of Object.entries(EMPTY_DATA_ROUTES_ACTIVE)) {
    // Study and AI endpoints are expected fallbacks (backend still 500)
    if (route.startsWith('/admin/study') || route.startsWith('/admin/ai')) continue;
    staleFallbacks.push({ route, note });
  }

  const response = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    proxy: {
      version: '1.0.0',
      environment: process.env.NODE_ENV || 'development',
      laravel_backend_url: LARAVEL_API_URL,
      nodejs_backend_url: process.env.NODEJS_BACKEND_URL || '(not configured)',
      use_nodejs_backend: process.env.USE_NODEJS_BACKEND === 'true',
      jwt_secret_configured: !!process.env.JWT_SECRET,
    },
    empty_data_routes: {
      total: Object.keys(EMPTY_DATA_ROUTES_ACTIVE).length,
      active: EMPTY_DATA_ROUTES_ACTIVE,
      stale_fallbacks: staleFallbacks,
      note: 'Routes in this list return mock/fallback data instead of forwarding to backend.',
    },
    backend_probes: {
      summary: {
        total: PROBE_ENDPOINTS.length,
        healthy: healthyProbes,
        degraded: degradedProbes,
        errored: erroredProbes,
      },
      results: probeResults
        .filter((r): r is PromiseFulfilledResult<ProbeResult> => r.status === 'fulfilled')
        .map((r) => r.value),
    },
  };

  const statusCode = erroredProbes === PROBE_ENDPOINTS.length ? 503 : 200;

  return NextResponse.json(response, {
    status: statusCode,
    headers: {
      'Cache-Control': 'no-cache, no-store, must-revalidate',
    },
  });
}
