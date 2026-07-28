import { NextRequest, NextResponse } from "next/server";
import { getBackendBaseUrl } from "@/lib/backend-url";

// Copy of EMPTY_DATA_ROUTES from the proxy route file for self-diagnosis
// Must be kept in sync with src/app/api/[...path]/route.ts
const EMPTY_DATA_ROUTES: Record<string, { data: any; status?: number }> = {
  '/feedback': { data: [] },
  '/feedbacks': { data: [] },
  '/feedbacks/all': { data: [] },
  '/admin/feedbacks': { data: [] },
  '/admin/feedback': { data: [] },
  '/ads': { data: { data: [] } },
  '/ads/statistics': { data: { total_ads: 0, active_ads: 0, total_clicks: 0 } },
  '/admin/subscription-plans': { data: [] },
  '/admin/premium-users': { data: [] },
  '/admin/detailed-analytics': { data: { labels: [], datasets: [] } },
  '/admin/stats': {
    data: {
      total_users: { count: 0, percentage: 0, vs_last_month: '0' },
      total_questions: { count: 0, percentage: 0, vs_last_month: '0' },
      active_exams: { count: 0, percentage: 0, vs_last_month: '0' },
    }
  },
  '/admin/revenue': {
    data: {
      total: 0, monthly: [],
      current_mrr: 0, lifetime_revenue: 0, pending_revenue: 0,
      total_students: 0, free_users: 0, premium_users: 0,
      active_premium_subscribers: 0, conversion_rate: 0,
      avg_subscription_price: 0, projected_next_month: 0,
      revenue_by_plan: [],
    }
  },
  '/admin/bi/dashboard/users/directory': { data: { data: [], meta: { current_page: 1, per_page: 15, total: 0, last_page: 1 } } },
  '/admin/bi/dashboard/summary': {
    data: {
      total_users: 0, total_students: 0, total_exams: 0, total_questions: 0,
      total_attempts: 0, completed_attempts: 0, completion_rate: 0,
      premium_users: 0, active_subscriptions: 0,
      total_revenue: 0, pending_revenue: 0,
      total_categories: 0, active_exams: 0, pending_questions: 0,
      monthly_new_users: 0, monthly_attempts: 0, premium_conversion_rate: 0,
    }
  },
  '/admin/bi/dashboard/top-exams': { data: [] },
  '/admin/bi/dashboard/top-categories': { data: [] },
  '/admin/bi/dashboard/top-departments': { data: [] },
  '/admin/bi/dashboard/users/distribution': {
    data: {
      by_department: [], by_university: [], by_university_fk: [],
      user_growth: [], total_students: 0,
    }
  },
  '/admin/bi/dashboard/users/universities': { data: { by_relation: [], by_string: [] } },
  '/admin/bi/dashboard/revenue': {
    data: {
      current_mrr: 0, lifetime_revenue: 0, pending_revenue: 0,
      monthly_revenue: [],
      total_students: 0, free_users: 0, premium_users: 0,
      active_premium_subscribers: 0, conversion_rate: 0,
      avg_subscription_price: 0, projected_next_month: 0,
      revenue_by_plan: [],
    }
  },
  '/admin/bi/dashboard/marketing': { data: [] },
  '/admin/bi/dashboard/all': {
    data: {
      summary: {
        total_users: 0, total_students: 0, total_exams: 0, total_questions: 0,
        total_attempts: 0, completed_attempts: 0, completion_rate: 0,
        premium_users: 0, active_subscriptions: 0,
        total_revenue: 0, pending_revenue: 0,
        total_categories: 0, active_exams: 0, pending_questions: 0,
        monthly_new_users: 0, monthly_attempts: 0, premium_conversion_rate: 0,
      },
      top_exams: [], top_categories: [], top_departments: [],
      user_distribution: {
        by_department: [], by_university: [], by_university_fk: [],
        user_growth: [], total_students: 0,
      },
      university_statistics: { by_relation: [], by_string: [] },
      revenue: {
        current_mrr: 0, lifetime_revenue: 0, pending_revenue: 0,
        monthly_revenue: [],
        total_students: 0, free_users: 0, premium_users: 0,
        active_premium_subscribers: 0, conversion_rate: 0,
        avg_subscription_price: 0, projected_next_month: 0,
        revenue_by_plan: [],
      },
      marketing: [],
    }
  },
  '/intelligence/growth/dashboard': { data: { metrics: [], summary: null } },
  '/intelligence/rankings': { data: { rankings: [], distribution: {} } },
  '/intelligence/rankings/recalculate': { data: { success: true } },
  '/intelligence/growth/competitor': { data: { metrics: [] } },
};

const BACKEND_URL = getBackendBaseUrl().replace(/\/api\/?$/, "");

interface ProbeResult {
  route: string;
  method: string;
  statusCode: number | null;
  exists: boolean;
  error?: string;
}

async function probeRoute(route: string): Promise<ProbeResult[]> {
  const methods = ['GET', 'HEAD'] as const;
  const results: ProbeResult[] = [];

  for (const method of methods) {
    try {
      const url = `${BACKEND_URL}/api${route}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);

      const response = await fetch(url, {
        method,
        headers: {
          "Accept": "application/json",
          "Content-Type": "application/json",
        },
        signal: controller.signal,
      });

      clearTimeout(timer);

      results.push({
        route,
        method,
        statusCode: response.status,
        exists: response.status !== 404,
      });
    } catch (error: any) {
      results.push({
        route,
        method,
        statusCode: null,
        exists: false,
        error: error.message?.includes("abort") ? "Timeout" : error.message,
      });
    }
  }

  return results;
}

export async function GET(request: NextRequest) {
  const entries = Object.entries(EMPTY_DATA_ROUTES);
  const results: Record<string, {
    route: string;
    active: boolean;
    probes: ProbeResult[];
    status: "stale" | "legit" | "unknown";
    confidence: number;
  }> = {};

  // BI dashboard endpoints — backend now fixed, real data flows through. Keep commented in case the backend regression occurs again.
  // '/admin/bi/dashboard/all': { data: { summary: {}, top_exams: [], top_categories: [], top_departments: [], user_distribution: {}, university_statistics: {}, revenue: {}, marketing: [] } },

  // Probe in batches of 5 to avoid overwhelming the backend
  const batchSize = 5;
  for (let i = 0; i < entries.length; i += batchSize) {
    const batch = entries.slice(i, i + batchSize);
    const batchPromises = batch.map(async ([route, config]) => {
      const probes = await probeRoute(route);
      const got404 = probes.some((p) => p.statusCode === 404);
      const gotAuth = probes.some((p) => p.statusCode === 401 || p.statusCode === 403);
      const gotSuccess = probes.some((p) => p.statusCode !== null && p.statusCode < 500 && p.statusCode !== 404);
      const errored = probes.some((p) => p.statusCode === null && p.error);

      let status: "stale" | "legit" | "unknown";
      let confidence: number;

      if (gotSuccess || gotAuth) {
        // The backend responded (even with auth error = route exists)
        status = "stale";
        confidence = gotSuccess ? 95 : 80;
      } else if (got404) {
        // All probes got 404 - route genuinely doesn't exist
        status = "legit";
        confidence = 85;
      } else if (errored) {
        // Connection error - can't determine
        status = "unknown";
        confidence = 30;
      } else {
        status = "unknown";
        confidence = 50;
      }

      return {
        route,
        active: status !== "legit",
        probes,
        status,
        confidence,
      };
    });

    const batchResults = await Promise.all(batchPromises);
    for (const result of batchResults) {
      results[result.route] = result;
    }
  }

  // Summary stats
  const staleness = Object.values(results).filter((r) => r.status === "stale").length;
  const legit = Object.values(results).filter((r) => r.status === "legit").length;
  const unknown = Object.values(results).filter((r) => r.status === "unknown").length;

  return NextResponse.json({
    probedAt: new Date().toISOString(),
    backend: BACKEND_URL,
    totalEntries: entries.length,
    summary: {
      stale: staleness,
      legit,
      unknown,
    },
    results,
  });
}
