"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchApi } from "../api";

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

// ─── Fetcher Helper ─────────────────────────────────────

async function fetchBi<T>(endpoint: string): Promise<T> {
  return fetchApi<T>(endpoint, {}, "semiStatic");
}

// ─── Hooks ──────────────────────────────────────────────

export function useBiSummary() {
  return useQuery<BiSummary>({
    queryKey: biQueryKeys.summary,
    queryFn: () => fetchBi<BiSummary>("/admin/bi/dashboard/summary"),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    retry: 1,
    onError: (error: any) => {
      console.error("[BI Dashboard] Summary fetch error:", error);
    },
  });
}

export function useBiTopExams() {
  return useQuery<TopExam[]>({
    queryKey: biQueryKeys.topExams,
    queryFn: () => fetchBi<TopExam[]>("/admin/bi/dashboard/top-exams"),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    retry: 1,
    onError: (error: any) => {
      console.error("[BI Dashboard] Top exams fetch error:", error);
    },
  });
}

export function useBiTopCategories() {
  return useQuery<TopCategory[]>({
    queryKey: biQueryKeys.topCategories,
    queryFn: () => fetchBi<TopCategory[]>("/admin/bi/dashboard/top-categories"),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    retry: 1,
    onError: (error: any) => {
      console.error("[BI Dashboard] Top categories fetch error:", error);
    },
  });
}

export function useBiTopDepartments() {
  return useQuery<DepartmentStat[]>({
    queryKey: biQueryKeys.topDepartments,
    queryFn: () => fetchBi<DepartmentStat[]>("/admin/bi/dashboard/top-departments"),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    retry: 1,
    onError: (error: any) => {
      console.error("[BI Dashboard] Top departments fetch error:", error);
    },
  });
}

export function useBiUserDistribution() {
  return useQuery<UserDistribution>({
    queryKey: biQueryKeys.userDistribution,
    queryFn: () => fetchBi<UserDistribution>("/admin/bi/dashboard/users/distribution"),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    retry: 1,
    onError: (error: any) => {
      console.error("[BI Dashboard] User distribution fetch error:", error);
    },
  });
}

export function useBiUniversityStats() {
  return useQuery<{ by_relation: UniversityStat[]; by_string: { name: string; total_users: number }[] }>({
    queryKey: biQueryKeys.universityStats,
    queryFn: () => fetchBi<{ by_relation: UniversityStat[]; by_string: { name: string; total_users: number }[] }>("/admin/bi/dashboard/users/universities"),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    retry: 1,
    onError: (error: any) => {
      console.error("[BI Dashboard] University stats fetch error:", error);
    },
  });
}

export function useBiRevenue() {
  return useQuery<RevenueAnalytics>({
    queryKey: biQueryKeys.revenue,
    queryFn: () => fetchBi<RevenueAnalytics>("/admin/bi/dashboard/revenue"),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    retry: 1,
    onError: (error: any) => {
      console.error("[BI Dashboard] Revenue fetch error:", error);
    },
  });
}

export function useBiMarketing() {
  return useQuery<MarketingSource[]>({
    queryKey: biQueryKeys.marketing,
    queryFn: () => fetchBi<MarketingSource[]>("/admin/bi/dashboard/marketing"),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    retry: 1,
    onError: (error: any) => {
      console.error("[BI Dashboard] Marketing fetch error:", error);
    },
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
    queryFn: () => fetchBi<PaginatedUserDirectory>(`/admin/bi/dashboard/users/directory?${qs}`),
    staleTime: 60 * 1000,
    gcTime: 5 * 60 * 1000,
    retry: 1, // Only retry once for this endpoint
    onError: (error: any) => {
      console.error("[BI Dashboard] User directory fetch error:", error);
      // Error is handled by the API proxy returning empty data
    },
  });
}

export function useBiAllMetrics() {
  return useQuery<BiAllMetrics>({
    queryKey: biQueryKeys.all,
    queryFn: () => fetchBi<BiAllMetrics>("/admin/bi/dashboard/all"),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
  });
}
