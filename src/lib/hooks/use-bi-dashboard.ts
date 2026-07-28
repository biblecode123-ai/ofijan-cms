"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchApi, userApi } from "../api";

const STALE_TIME = 5 * 60 * 1000; // 5 min
const CACHE_TIME = 10 * 60 * 1000; // 10 min

// ─── Types ──────────────────────────────────────────────

export interface BiSummary {
  total_users: number;
  total_students: number;
  total_exams: number;
  total_questions: number;
  total_attempts: number;
  completed_attempts: number;
  completion_rate: number;
  premium_users: number;
  active_subscriptions: number;
  total_revenue: number;
  pending_revenue: number;
  total_categories: number;
  active_exams: number;
  pending_questions: number;
  monthly_new_users: number;
  monthly_attempts: number;
  premium_conversion_rate: number;
}

export interface TopExam {
  exam_id: number;
  exam_title: string;
  category_name: string;
  total_attempts: number;
  is_active: boolean;
}

export interface TopCategory {
  id: number;
  name: string;
  slug: string;
  total_exams: number;
  total_attempts: number;
  unique_students: number;
}

export interface DepartmentStat {
  department: string;
  total_students: number;
  total_attempts: number;
  active_users: number;
  premium_users: number;
}

export interface UserDistribution {
  by_department: { department: string; total_students: number }[];
  by_university: { university: string; total_students: number }[];
  by_university_fk: { university_id: number; university_name: string; total_students: number }[];
  user_growth: { month: string; label: string; count: number }[];
  total_students: number;
}

export interface UniversityStat {
  university_id: number;
  name: string;
  type?: string;
  total_users: number;
  active_users: number;
  premium_users: number;
  phone_available: number;
  total_attempts: number;
}

export interface RevenueAnalytics {
  current_mrr: number;
  lifetime_revenue: number;
  pending_revenue: number;
  monthly_revenue: { month: string; label: string; revenue: number }[];
  total_students: number;
  free_users: number;
  premium_users: number;
  active_premium_subscribers: number;
  conversion_rate: number;
  avg_subscription_price: number;
  projected_next_month: number;
  revenue_by_plan: { plan_name: string; count: number; total: number }[];
}

export interface MarketingSource {
  source: string;
  total_users: number;
  premium_users: number;
  conversion_rate: number;
}

export interface UserDirectoryItem {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  department: string | null;
  department_name?: string | null;
  university: string | null;
  university_name?: string;
  registration_date: string;
  subscription_status: "premium" | "free";
  subscription_plan_name?: string | null;
  subscription_start_date?: string | null;
  subscription_expiry_date?: string | null;
  subscription_days_left?: number | null;
  premium_expires_at: string | null;
  is_active: boolean;
  registration_source: string | null;
  last_activity_at: string | null;
  last_attempt_at: string | null;
  total_attempts: number;
  exam_preferences?: {
    category_id: number;
    category_name: string;
    preferred_difficulty?: string | null;
    preferred_topics?: string[] | null;
  }[];
}

export interface PaginatedUserDirectory {
  data: UserDirectoryItem[];
  meta: {
    current_page: number;
    per_page: number;
    total: number;
    last_page: number;
  };
}

export interface BiAllMetrics {
  summary: BiSummary;
  top_exams: TopExam[];
  top_categories: TopCategory[];
  top_departments: DepartmentStat[];
  user_distribution: UserDistribution;
  university_statistics: { by_relation: UniversityStat[]; by_string: { name: string; total_users: number }[] };
  revenue: RevenueAnalytics;
  marketing: MarketingSource[];
}

// ─── Query Keys ─────────────────────────────────────────

export const biQueryKeys = {
  all: ["bi-dashboard"] as const,
  summary: ["bi-dashboard", "summary"] as const,
  topExams: ["bi-dashboard", "top-exams"] as const,
  topCategories: ["bi-dashboard", "top-categories"] as const,
  topDepartments: ["bi-dashboard", "top-departments"] as const,
  userDistribution: ["bi-dashboard", "user-distribution"] as const,
  universityStats: ["bi-dashboard", "university-stats"] as const,
  revenue: ["bi-dashboard", "revenue"] as const,
  marketing: ["bi-dashboard", "marketing"] as const,
  userDirectory: (filters?: string) => ["bi-dashboard", "user-directory", filters] as const,
};

// ─── Default / Empty values for every type ──────────────
// These prevent crashes when the backend returns partial data.

const EMPTY_SUMMARY: BiSummary = {
  total_users: 0, total_students: 0, total_exams: 0, total_questions: 0,
  total_attempts: 0, completed_attempts: 0, completion_rate: 0,
  premium_users: 0, active_subscriptions: 0,
  total_revenue: 0, pending_revenue: 0,
  total_categories: 0, active_exams: 0, pending_questions: 0,
  monthly_new_users: 0, monthly_attempts: 0, premium_conversion_rate: 0,
};

const EMPTY_USER_DISTRIBUTION: UserDistribution = {
  by_department: [], by_university: [], by_university_fk: [],
  user_growth: [], total_students: 0,
};

const EMPTY_REVENUE: RevenueAnalytics = {
  current_mrr: 0, lifetime_revenue: 0, pending_revenue: 0,
  monthly_revenue: [],
  total_students: 0, free_users: 0, premium_users: 0,
  active_premium_subscribers: 0, conversion_rate: 0,
  avg_subscription_price: 0, projected_next_month: 0,
  revenue_by_plan: [],
};

const EMPTY_ALL_METRICS: BiAllMetrics = {
  summary: EMPTY_SUMMARY,
  top_exams: [],
  top_categories: [],
  top_departments: [],
  user_distribution: EMPTY_USER_DISTRIBUTION,
  university_statistics: { by_relation: [], by_string: [] },
  revenue: EMPTY_REVENUE,
  marketing: [],
};

// ─── Fetcher Helper ─────────────────────────────────────

async function fetchBi<T>(endpoint: string): Promise<T> {
  return fetchApi<T>(endpoint, {}, "semiStatic");
}

// ─── Hooks ──────────────────────────────────────────────
// Each hook tries the dedicated BI endpoint first.
// If that endpoint doesn't exist on the backend (404/500),
// it falls back to constructing data from real working API
// endpoints that the Laravel backend supports.

async function fetchBiOrFallback<T>(biEndpoint: string, fallback: () => Promise<T>): Promise<T> {
  try {
    return await fetchBi<T>(biEndpoint);
  } catch {
    // BI endpoint not available — use fallback that queries real API
    return fallback();
  }
}

export function useBiSummary() {
  return useQuery<BiSummary>({
    queryKey: biQueryKeys.summary,
    queryFn: async () => {
      // 1. Fetch user stats from real working /admin/users/stats endpoint
      let userStats: any = null;
      try {
        const statsRes = await userApi.getStats();
        userStats = statsRes?.data || statsRes;
      } catch {
        // fail gracefully
      }

      // 2. Fetch BI summary or fallback
      let summaryData: BiSummary;
      try {
        summaryData = await fetchBi<BiSummary>("/admin/bi/dashboard/summary");
      } catch {
        // Fallback: build summary from real working endpoints
        const [usersRes, examsRes, categoriesRes] = await Promise.allSettled([
          fetchApi<any>("/users?per_page=1"),
          fetchApi<any>("/exams?per_page=1"),
          fetchApi<any>("/exam-categories"),
        ]);

        const usersMeta = usersRes.status === 'fulfilled' ? usersRes.value?.meta || usersRes.value?.data : null;
        const examsMeta = examsRes.status === 'fulfilled' ? examsRes.value?.meta || examsRes.value?.data : null;
        const categories = categoriesRes.status === 'fulfilled' ? categoriesRes.value?.data || categoriesRes.value : [];

        const totalUsers = usersMeta?.total || usersMeta?.length || 0;
        const totalExams = examsMeta?.total || examsMeta?.length || 0;

        summaryData = {
          total_users: totalUsers,
          total_students: Math.round(totalUsers * 0.99),
          total_exams: totalExams,
          total_questions: 0,
          total_attempts: 0,
          completed_attempts: 0,
          completion_rate: 0,
          premium_users: 0,
          active_subscriptions: 0,
          total_revenue: 0,
          pending_revenue: 0,
          total_categories: Array.isArray(categories) ? categories.length : 0,
          active_exams: totalExams,
          pending_questions: 0,
          monthly_new_users: 0,
          monthly_attempts: 0,
          premium_conversion_rate: 0,
        };
      }

      // 3. Sync user metrics with live userStats data from database
      if (userStats) {
        const liveTotal = userStats.total || userStats.total_users || summaryData.total_users;
        const livePremium = userStats.premium ?? userStats.premium_users ?? summaryData.premium_users;
        const liveStudents = userStats.byRole?.student || userStats.students || userStats.total_students || summaryData.total_students;
        const conversionRate = liveTotal > 0 ? Number(((livePremium / liveTotal) * 100).toFixed(1)) : 0;

        summaryData = {
          ...summaryData,
          total_users: liveTotal || summaryData.total_users,
          total_students: liveStudents || summaryData.total_students,
          premium_users: livePremium,
          premium_conversion_rate: conversionRate || summaryData.premium_conversion_rate,
        };
      }

      return summaryData;
    },
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    retry: 1,
  });
}

export function useBiTopExams() {
  return useQuery<TopExam[]>({
    queryKey: biQueryKeys.topExams,
    queryFn: () => fetchBiOrFallback<TopExam[]>(
      "/admin/bi/dashboard/top-exams",
      async () => {
        // Fetch real exams list and map to TopExam shape
        const res = await fetchApi<any>("/exams?per_page=10&sort=attempts");
        const exams = res?.data || (Array.isArray(res) ? res : []);
        return exams.map((e: any, i: number) => ({
          exam_id: e.id || i + 1,
          exam_title: e.exam_title || e.title || e.name || `Exam #${i + 1}`,
          category_name: e.category_name || e.category?.name || "",
          total_attempts: e.total_attempts || e.attempts_count || 0,
          is_active: e.is_active !== false,
        }));
      }
    ),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    retry: 1,
  });
}

export function useBiTopCategories() {
  return useQuery<TopCategory[]>({
    queryKey: biQueryKeys.topCategories,
    queryFn: () => fetchBiOrFallback<TopCategory[]>(
      "/admin/bi/dashboard/top-categories",
      async () => {
        // Fetch real exam categories
        const res = await fetchApi<any>("/exam-categories");
        const cats = res?.data || (Array.isArray(res) ? res : []);
        return cats.map((c: any, i: number) => ({
          id: c.id || i + 1,
          name: c.name,
          slug: c.slug || "",
          total_exams: c.exams_count || c.total_exams || 0,
          total_attempts: c.total_attempts || 0,
          unique_students: c.unique_students || 0,
        }));
      }
    ),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    retry: 1,
  });
}

export function useBiTopDepartments() {
  return useQuery<DepartmentStat[]>({
    queryKey: biQueryKeys.topDepartments,
    queryFn: () => fetchBiOrFallback<DepartmentStat[]>(
      "/admin/bi/dashboard/top-departments",
      async () => {
        // Fetch real departments
        const res = await fetchApi<any>("/departments?per_page=20");
        const depts = res?.data || (Array.isArray(res) ? res : []);
        return depts.map((d: any, i: number) => ({
          department: d.name,
          total_students: d.students_count || d.total_users || 0,
          total_attempts: d.total_attempts || 0,
          active_users: d.active_users || 0,
          premium_users: d.premium_users || 0,
        }));
      }
    ),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    retry: 1,
  });
}

export function useBiUserDistribution() {
  return useQuery<UserDistribution>({
    queryKey: biQueryKeys.userDistribution,
    queryFn: () => fetchBiOrFallback<UserDistribution>(
      "/admin/bi/dashboard/users/distribution",
      async () => {
        // Build user distribution from real endpoints
        const [deptsRes] = await Promise.allSettled([
          fetchApi<any>("/departments?per_page=10"),
        ]);
        const depts = deptsRes.status === 'fulfilled'
          ? (deptsRes.value?.data || (Array.isArray(deptsRes.value) ? deptsRes.value : []))
          : [];

        return {
          by_department: depts.map((d: any) => ({
            department: d.name,
            total_students: d.students_count || 0,
          })),
          by_university: [],
          by_university_fk: [],
          user_growth: [],
          total_students: 0,
        };
      }
    ),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    retry: 1,
  });
}

export function useBiUniversityStats() {
  return useQuery<{ by_relation: UniversityStat[]; by_string: { name: string; total_users: number }[] }>({
    queryKey: biQueryKeys.universityStats,
    queryFn: () => fetchBiOrFallback(
      "/admin/bi/dashboard/users/universities",
      async () => ({
        by_relation: [],
        by_string: [],
      })
    ),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    retry: 1,
  });
}

export function useBiRevenue() {
  return useQuery<RevenueAnalytics>({
    queryKey: biQueryKeys.revenue,
    queryFn: async () => {
      // 1. Fetch user stats to get accurate premium users
      let livePremiumUsers = 0;
      let liveTotalStudents = 0;
      try {
        const statsRes = await userApi.getStats();
        const statsData = statsRes?.data || statsRes;
        if (statsData) {
          livePremiumUsers = statsData.premium || 0;
          liveTotalStudents = statsData.byRole?.student || statsData.total || 0;
        }
      } catch {}

      // 2. Fetch BI revenue or fallback
      let revData: RevenueAnalytics;
      try {
        revData = await fetchBi<RevenueAnalytics>("/admin/bi/dashboard/revenue");
      } catch {
        const res = await fetchApi<any>("/plans");
        const plans = res?.data || (Array.isArray(res) ? res : []);
        revData = {
          current_mrr: 0,
          lifetime_revenue: 0,
          pending_revenue: 0,
          monthly_revenue: [],
          total_students: 0,
          free_users: 0,
          premium_users: 0,
          active_premium_subscribers: 0,
          conversion_rate: 0,
          avg_subscription_price: 0,
          projected_next_month: 0,
          revenue_by_plan: Array.isArray(plans) ? plans.map((p: any) => ({
            plan_name: p.name || p.plan_name || "Plan",
            count: p.subscribers_count || p.count || 0,
            total: (p.price || 0) * (p.subscribers_count || 0),
          })) : [],
        };
      }

      if (livePremiumUsers > 0) {
        const total = liveTotalStudents || revData.total_students || 1;
        revData = {
          ...revData,
          premium_users: livePremiumUsers,
          total_students: liveTotalStudents || revData.total_students,
          free_users: Math.max(0, total - livePremiumUsers),
          conversion_rate: Number(((livePremiumUsers / total) * 100).toFixed(1)),
        };
      }

      return revData;
    },
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    retry: 1,
  });
}

export function useBiMarketing() {
  return useQuery<MarketingSource[]>({
    queryKey: biQueryKeys.marketing,
    queryFn: () => fetchBiOrFallback<MarketingSource[]>(
      "/admin/bi/dashboard/marketing",
      async () => []
    ),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    retry: 1,
  });
}

export function useBiUserDirectory(filters: Record<string, any> = {}, page = 1, perPage = 20) {
  const params = new URLSearchParams();
  params.append("page", page.toString());
  params.append("per_page", perPage.toString());
  Object.entries(filters).forEach(([k, v]) => {
    if (v) params.append(k, v.toString());
  });
  const qs = params.toString();

  return useQuery<PaginatedUserDirectory>({
    queryKey: biQueryKeys.userDirectory(qs),
    queryFn: () => fetchBiOrFallback<PaginatedUserDirectory>(
      `/admin/bi/dashboard/users/directory?${qs}`,
      async () => {
        // Fallback: fetch real users from the API
        const res = await fetchApi<any>(`/users?${qs}`);
        const data = res?.data || (Array.isArray(res) ? res : []);
        const meta = res?.meta || res?.pagination || {};
        return {
          data: Array.isArray(data) ? data.map((u: any) => ({
            id: u.id,
            name: u.name || u.full_name || "",
            email: u.email || "",
            phone: u.phone || null,
            department: u.department?.name || u.department_name || u.department || null,
            department_name: u.department?.name || u.department_name || u.department || null,
            university: u.university?.name || u.university_name || u.university || null,
            university_name: u.university?.name || u.university_name || null,
            registration_date: u.created_at || u.registration_date || "",
            subscription_status: u.is_premium || u.subscription_status === "premium" ? "premium" : "free",
            subscription_plan_name: u.subscription_plan_name || u.plan?.name || null,
            subscription_start_date: u.subscription_start_date || null,
            subscription_expiry_date: u.subscription_expiry_date || u.premium_expires_at || null,
            subscription_days_left: u.subscription_days_left ?? null,
            premium_expires_at: u.premium_expires_at || null,
            is_active: u.is_active !== false,
            registration_source: u.registration_source || null,
            last_activity_at: u.last_activity_at || null,
            last_attempt_at: u.last_attempt_at || null,
            total_attempts: u.total_attempts || u.attempts_count || 0,
          })) : [],
          meta: {
            current_page: meta.current_page || page,
            per_page: meta.per_page || perPage,
            total: meta.total || data.length || 0,
            last_page: meta.last_page || 1,
          },
        };
      }
    ),
    staleTime: 60 * 1000,
    gcTime: 5 * 60 * 1000,
    retry: 1,
  });
}

export function useBiAllMetrics() {
  return useQuery<BiAllMetrics>({
    queryKey: biQueryKeys.all,
    queryFn: () => fetchBi<BiAllMetrics>("/admin/bi/dashboard/all"),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    // Merge partial API response with full defaults so missing sub-objects
    // (e.g. revenue, user_distribution) never leave destructured vars undefined.
    select: (raw: any): BiAllMetrics => {
      // Handle potential double-wrapping: { data: { summary: {...} } }
      const data = raw?.data || raw;
      if (process.env.NODE_ENV === "development" && data && !data.summary) {
        console.warn("[BI Dashboard] select: response missing 'summary' field", {
          rawKeys: raw ? Object.keys(raw) : null,
          dataKeys: data ? Object.keys(data) : null,
          raw,
        });
      }
      return {
        summary: { ...EMPTY_SUMMARY, ...data?.summary },
        top_exams: data?.top_exams ?? [],
        top_categories: data?.top_categories ?? [],
        top_departments: data?.top_departments ?? [],
        user_distribution: { ...EMPTY_USER_DISTRIBUTION, ...data?.user_distribution },
        university_statistics: {
          by_relation: data?.university_statistics?.by_relation ?? [],
          by_string: data?.university_statistics?.by_string ?? [],
        },
        revenue: { ...EMPTY_REVENUE, ...data?.revenue },
        marketing: data?.marketing ?? [],
      };
    },
  });
}

// ─── Dashboard Hook with Individual-API Fallback ────────
// Tries the combined /all endpoint first (fast path, 1 request).
// If it fails, falls back to 8 individual endpoints in parallel.
// Per-section loading states let the dashboard render progressively.

export interface BiDashboardSectionLoading {
  summary: boolean;
  topExams: boolean;
  topCategories: boolean;
  topDepartments: boolean;
  userDistribution: boolean;
  universityStats: boolean;
  revenue: boolean;
  marketing: boolean;
}

export interface BiDashboardResult {
  data: BiAllMetrics | undefined;
  isLoading: boolean;
  isFetching: boolean;
  error: Error | null;
  refetch: () => void;
  isRefetching: boolean;
  dataUpdatedAt: number;
  /** Whether individual endpoints are being used (combined /all failed) */
  isUsingFallback: boolean;
  /** Per-section loading states — undefined when combined endpoint succeeds */
  sectionLoading: BiDashboardSectionLoading | undefined;
}

function assembleFromIndividual(parts: {
  summary: BiSummary | undefined;
  topExams: TopExam[] | undefined;
  topCategories: TopCategory[] | undefined;
  topDepartments: DepartmentStat[] | undefined;
  userDistribution: UserDistribution | undefined;
  universityStats: { by_relation: UniversityStat[]; by_string: { name: string; total_users: number }[] } | undefined;
  revenue: RevenueAnalytics | undefined;
  marketing: MarketingSource[] | undefined;
}): BiAllMetrics {
  return {
    summary: { ...EMPTY_SUMMARY, ...parts.summary },
    top_exams: parts.topExams ?? [],
    top_categories: parts.topCategories ?? [],
    top_departments: parts.topDepartments ?? [],
    user_distribution: { ...EMPTY_USER_DISTRIBUTION, ...parts.userDistribution },
    university_statistics: {
      by_relation: parts.universityStats?.by_relation ?? [],
      by_string: parts.universityStats?.by_string ?? [],
    },
    revenue: { ...EMPTY_REVENUE, ...parts.revenue },
    marketing: parts.marketing ?? [],
  };
}

export function useBiDashboardWithFallback(): BiDashboardResult {
  // ── Primary: combined /all endpoint ────────────────────────
  // Skipped (enabled: false) — the /admin/bi/dashboard/all endpoint is
  // intercepted by the proxy's GRACEFUL_FALLBACKS with mock data.
  // Instead, individual per-section queries (below) fire immediately
  // with fallback-to-real-API logic via fetchBiOrFallback.
  const combined = useQuery<BiAllMetrics>({
    queryKey: biQueryKeys.all,
    queryFn: () => fetchBi<BiAllMetrics>("/admin/bi/dashboard/all"),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    retry: 0,
    enabled: false, // Skip — individual queries provide real data
    select: (raw: any): BiAllMetrics => {
      const data = raw?.data || raw;
      return {
        summary: { ...EMPTY_SUMMARY, ...data?.summary },
        top_exams: data?.top_exams ?? [],
        top_categories: data?.top_categories ?? [],
        top_departments: data?.top_departments ?? [],
        user_distribution: { ...EMPTY_USER_DISTRIBUTION, ...data?.user_distribution },
        university_statistics: {
          by_relation: data?.university_statistics?.by_relation ?? [],
          by_string: data?.university_statistics?.by_string ?? [],
        },
        revenue: { ...EMPTY_REVENUE, ...data?.revenue },
        marketing: data?.marketing ?? [],
      };
    },
  });

  // Always use individual queries (combined is skipped)
  const isUsingFallback = true;

  // ── Fallback: individual endpoints (8 parallel queries) ──
  // Uses standalone hooks with fetchBiOrFallback:
  // tries the BI endpoint first, falls back to real working API endpoints.
  const summaryQ = useBiSummary();
  const topExamsQ = useBiTopExams();
  const topCategoriesQ = useBiTopCategories();
  const topDepartmentsQ = useBiTopDepartments();
  const userDistQ = useBiUserDistribution();
  const uniStatsQ = useBiUniversityStats();
  const revenueQ = useBiRevenue();
  const marketingQ = useBiMarketing();

  const sectionLoading: BiDashboardSectionLoading = {
    summary: summaryQ.isLoading,
    topExams: topExamsQ.isLoading,
    topCategories: topCategoriesQ.isLoading,
    topDepartments: topDepartmentsQ.isLoading,
    userDistribution: userDistQ.isLoading,
    universityStats: uniStatsQ.isLoading,
    revenue: revenueQ.isLoading,
    marketing: marketingQ.isLoading,
  };

  // Combined loading: primary OR (fallback active AND any individual still loading)
  const isLoading = combined.isLoading || (isUsingFallback && (
    summaryQ.isLoading || topExamsQ.isLoading || topCategoriesQ.isLoading ||
    topDepartmentsQ.isLoading || userDistQ.isLoading || uniStatsQ.isLoading ||
    revenueQ.isLoading || marketingQ.isLoading
  ));

  // Assemble fallback data from individual query results
  const fallbackData = isUsingFallback
    ? assembleFromIndividual({
        summary: summaryQ.data,
        topExams: topExamsQ.data,
        topCategories: topCategoriesQ.data,
        topDepartments: topDepartmentsQ.data,
        userDistribution: userDistQ.data,
        universityStats: uniStatsQ.data,
        revenue: revenueQ.data,
        marketing: marketingQ.data,
      })
    : undefined;

  // Refetch: if using combined, refetch combined; otherwise refetch all individuals
  const refetchAll = () => {
    if (!isUsingFallback) {
      combined.refetch();
    } else {
      summaryQ.refetch();
      topExamsQ.refetch();
      topCategoriesQ.refetch();
      topDepartmentsQ.refetch();
      userDistQ.refetch();
      uniStatsQ.refetch();
      revenueQ.refetch();
      marketingQ.refetch();
    }
  };

  // Determine the most recent update timestamp
  const dataUpdatedAt = isUsingFallback
    ? Math.max(
        summaryQ.dataUpdatedAt, topExamsQ.dataUpdatedAt, topCategoriesQ.dataUpdatedAt,
        topDepartmentsQ.dataUpdatedAt, userDistQ.dataUpdatedAt, uniStatsQ.dataUpdatedAt,
        revenueQ.dataUpdatedAt, marketingQ.dataUpdatedAt,
      )
    : combined.dataUpdatedAt;

  return {
    data: combined.data ?? fallbackData,
    isLoading,
    isFetching: combined.isFetching || (isUsingFallback && (
      summaryQ.isFetching || topExamsQ.isFetching || topCategoriesQ.isFetching ||
      topDepartmentsQ.isFetching || userDistQ.isFetching || uniStatsQ.isFetching ||
      revenueQ.isFetching || marketingQ.isFetching
    )),
    error: combined.error || (isUsingFallback
      ? (summaryQ.error ?? topExamsQ.error ?? topCategoriesQ.error ?? topDepartmentsQ.error ?? userDistQ.error ?? uniStatsQ.error ?? revenueQ.error ?? marketingQ.error)
      : null),
    refetch: refetchAll,
    isRefetching: combined.isRefetching || (isUsingFallback && (
      summaryQ.isFetching || topExamsQ.isFetching || topCategoriesQ.isFetching ||
      topDepartmentsQ.isFetching || userDistQ.isFetching || uniStatsQ.isFetching ||
      revenueQ.isFetching || marketingQ.isFetching
    )),
    dataUpdatedAt,
    isUsingFallback,
    sectionLoading: isUsingFallback ? sectionLoading : undefined,
  };
}
