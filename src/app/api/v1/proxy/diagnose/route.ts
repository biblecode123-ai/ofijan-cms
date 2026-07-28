import { NextRequest, NextResponse } from "next/server";
import { getBackendBaseUrl } from "@/lib/backend-url";

const LARAVEL_API_URL = getBackendBaseUrl();

// All active EMPTY_DATA_ROUTES entries from the proxy route.
// Keep in sync with the list in src/app/api/[...path]/route.ts
const FALLBACK_ROUTES = [
  '/feedback',
  '/feedbacks',
  '/feedbacks/all',
  '/admin/feedbacks',
  '/admin/feedback',
  '/ads',
  '/ads/statistics',
  '/admin/subscription-plans',
  '/admin/premium-users',
  '/admin/detailed-analytics',
  '/admin/stats',
  '/admin/revenue',
  '/admin/study/plans',
  '/admin/study/tasks',
  '/admin/study/sessions',
  '/admin/study/quizzes',
  '/admin/study/progress',
  '/admin/study/at-risk',
  '/admin/ai/providers',
  '/admin/ai/feature-routes',
  '/admin/ai/prompts',
  '/admin/ai/analytics/dashboard',
  '/admin/ai/analytics/logs',
  '/intelligence/growth/dashboard',
  '/intelligence/rankings',
  '/intelligence/rankings/recalculate',
  '/intelligence/growth/competitor',
];

const CATEGORY: Record<string, string> = {
  '/feedback': 'Feedback',
  '/feedbacks': 'Feedback',
  '/feedbacks/all': 'Feedback',
  '/admin/feedbacks': 'Feedback',
  '/admin/feedback': 'Feedback',
  '/ads': 'Ads',
  '/ads/statistics': 'Ads',
  '/admin/subscription-plans': 'Payments',
  '/admin/premium-users': 'Users',
  '/admin/detailed-analytics': 'Admin',
  '/admin/stats': 'Admin',
  '/admin/revenue': 'Admin',
  '/admin/study/plans': 'Study',
  '/admin/study/tasks': 'Study',
  '/admin/study/sessions': 'Study',
  '/admin/study/quizzes': 'Study',
  '/admin/study/progress': 'Study',
  '/admin/study/at-risk': 'Study',
  '/admin/ai/providers': 'AI',
  '/admin/ai/feature-routes': 'AI',
  '/admin/ai/prompts': 'AI',
  '/admin/ai/analytics/dashboard': 'AI',
  '/admin/ai/analytics/logs': 'AI',
  '/intelligence/growth/dashboard': 'Intelligence',
  '/intelligence/rankings': 'Intelligence',
  '/intelligence/rankings/recalculate': 'Intelligence',
  '/intelligence/growth/competitor': 'Intelligence',
};

const NOTE: Record<string, string> = {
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

export interface RouteInfo {
  route: string;
  category: string;
  note: string;
}

export interface TestResult {
  route: string;
  backend_status: 'healthy' | 'degraded' | 'error' | 'unreachable';
  status_code: number | null;
  response_time_ms: number;
  is_stale: boolean;
  data_shape: string | null;
  error: string | null;
}

// ─── GET: list all routes ──────────────────────────────────

export async function GET() {
  const routes: RouteInfo[] = FALLBACK_ROUTES.map(route => ({
    route,
    category: CATEGORY[route] || 'Other',
    note: NOTE[route] || '',
  }));

  return NextResponse.json({
    routes,
    total: routes.length,
    mock_count: routes.filter(r => r.note.startsWith('Mock')).length,
    fallback_count: routes.filter(r => r.note.startsWith('Fallback')).length,
  });
}

// ─── POST: test one or all routes ──────────────────────────

export async function POST(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { route, batch } = body;

  if (batch) {
    const settled = await Promise.allSettled(
      FALLBACK_ROUTES.map(async (r) => testSingleRoute(r, token))
    );
    const results: TestResult[] = settled
      .filter((r): r is PromiseFulfilledResult<TestResult> => r.status === 'fulfilled')
      .map(r => r.value);

    const stale = results.filter(r => r.is_stale);
    const working = results.filter(r => !r.is_stale && r.backend_status === 'healthy');
    const failing = results.filter(r => r.backend_status === 'error' || r.backend_status === 'unreachable');

    return NextResponse.json({
      results,
      summary: {
        total: results.length,
        stale: stale.length,
        working: working.length,
        failing: failing.length,
      },
    });
  }

  if (!route || typeof route !== 'string' || !FALLBACK_ROUTES.includes(route)) {
    return NextResponse.json({ error: 'Invalid or missing route' }, { status: 400 });
  }

  const result = await testSingleRoute(route, token);
  return NextResponse.json(result);
}

// ─── Probe helper ──────────────────────────────────────────

async function testSingleRoute(route: string, token: string | null): Promise<TestResult> {
  const start = performance.now();
  // Backend routes live under /api/v1
  const url = `${LARAVEL_API_URL.replace(/\/api\/?$/, '')}/api/v1${route}`;

  const headers: Record<string, string> = {
    'Accept': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  try {
    const response = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(8000),
    });
    const ms = Math.round(performance.now() - start);

    if (response.ok) {
      // Backend responded with 200 — this fallback is stale!
      let dataShape: string;
      try {
        const data = await response.json();
        const arr = data?.data;
        if (Array.isArray(arr) && arr.length > 0) {
          dataShape = `data[] × ${arr.length}`;
        } else if (Array.isArray(arr)) {
          dataShape = 'data: [] (empty)';
        } else if (data?.total !== undefined) {
          dataShape = `paginated: ${data.total} total`;
        } else {
          dataShape = `object with ${Object.keys(data).length} keys`;
        }
      } catch {
        dataShape = 'non-JSON response';
      }

      return {
        route,
        backend_status: 'healthy',
        status_code: response.status,
        response_time_ms: ms,
        is_stale: true,
        data_shape: dataShape,
        error: null,
      };
    }

    if (response.status >= 500) {
      return {
        route,
        backend_status: 'error',
        status_code: response.status,
        response_time_ms: ms,
        is_stale: false,
        data_shape: null,
        error: `Backend returned ${response.status}`,
      };
    }

    return {
      route,
      backend_status: 'degraded',
      status_code: response.status,
      response_time_ms: ms,
      is_stale: false,
      data_shape: null,
      error: response.status === 404
        ? '404 — endpoint does not exist on backend'
        : response.status === 405
        ? '405 — method not allowed'
        : `Backend returned ${response.status}`,
    };
  } catch (err: any) {
    const ms = Math.round(performance.now() - start);
    const isTimeout = err.name === 'AbortError';
    return {
      route,
      backend_status: isTimeout ? 'unreachable' : 'error',
      status_code: null,
      response_time_ms: ms,
      is_stale: false,
      data_shape: null,
      error: isTimeout ? 'Timeout (8s)' : err.message?.slice(0, 120),
    };
  }
}
