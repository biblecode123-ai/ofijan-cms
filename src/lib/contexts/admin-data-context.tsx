// Admin Data Context - Provides unified data management across all admin pages
"use client";

import React, { createContext, useContext, ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { adminApi, userApi, examApi, categoryApi, questionApi, userActivityLogApi, planApi, topicApi } from "@/lib/api";
import { getUserRoleSlug, getRobustRoleSlug } from "@/lib/utils";
import { LoadingState, ErrorState } from "@/lib/dto/admin-dashboard.dto";

// ============== Stale / Cache Config ==============

const STALE = 2 * 60 * 1000;   // 2 min
const CACHE = 10 * 60 * 1000;  // 10 min
const STALE_5 = 5 * 60 * 1000;
const CACHE_30 = 30 * 60 * 1000;
const STALE_30 = 30 * 60 * 1000;
const CACHE_60 = 60 * 60 * 1000;

// ============== Context Types ==============

interface AdminDataNode<T> {
  data: T;
  loading: LoadingState;
  error: ErrorState;
  refetch: () => void;
}

export type AdminLoadingPhase = "critical" | "entities" | "supplementary" | "complete";

const PHASE_LABELS: Record<AdminLoadingPhase, string> = {
  critical: "Loading overview data…",
  entities: "Loading entities…",
  supplementary: "Loading remaining data…",
  complete: "All data loaded",
};

export function getPhaseLabel(phase: AdminLoadingPhase): string {
  return PHASE_LABELS[phase];
}

interface AdminDataContextValue {
  // Dashboard data
  dashboard: AdminDataNode<any>;
  stats: AdminDataNode<any>;
  analytics: AdminDataNode<any>;
  
  // Entity data
  users: AdminDataNode<any[]>;
  exams: AdminDataNode<any[]>;
  categories: AdminDataNode<any[]>;
  questions: AdminDataNode<any[]>;
  topics: AdminDataNode<any[]>;
  
  // Derived data
  revenue: AdminDataNode<any>;
  premiumUsers: AdminDataNode<any>;
  subscriptionPlans: AdminDataNode<any>;
  activity: AdminDataNode<any[]>;
  categoryDistribution: AdminDataNode<any[]>;
  
  // Loading phase — consumers can show progressive status
  loadingPhase: AdminLoadingPhase;
  
  // Actions
  refetch: () => void;
  refetchAll: () => void;
}

// ============== Helper to extract hook state ==============

function extractHookState<T>(result: { data: T | undefined; isLoading: boolean; error: Error | null; refetch: () => void }) {
  return {
    data: result?.data ?? null,
    loading: {
      isLoading: result?.isLoading ?? false,
      isRetrying: false,
      retryCount: 0,
    },
    error: {
      hasError: !!result?.error,
      message: result?.error?.message || "",
      canRetry: true,
    },
    refetch: result?.refetch || (() => {}),
  };
}

// ============== Context Provider ==============

const AdminDataContext = createContext<AdminDataContextValue | null>(null);

export function AdminDataProvider({ children }: { children: ReactNode }) {
  // ═══════════════════════════════════════════════════════════
  // BATCH 1 — Critical: fires immediately (4 queries)
  // ═══════════════════════════════════════════════════════════
  const dashboardQuery = useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: () => adminApi.getDashboard(),
    staleTime: STALE,
    gcTime: CACHE,
    refetchOnWindowFocus: false,
  });
  const statsQuery = useQuery({
    queryKey: ["admin", "stats"],
    queryFn: () => adminApi.getStats(),
    staleTime: STALE,
    gcTime: CACHE,
    refetchOnWindowFocus: false,
  });
  const categoriesQuery = useQuery({
    queryKey: ["categories", "all"],
    queryFn: () => categoryApi.getAll(),
    staleTime: STALE_5,
    gcTime: CACHE_30,
  });
  const usersQuery = useQuery({
    queryKey: ["users", "all", "no-pagination"],
    queryFn: () => userApi.getAllNoPagination(),
    staleTime: STALE,
    gcTime: CACHE,
  });

  // All Batch-1 queries have attempted at least once (success or error)
  const batch1Ready = dashboardQuery.isFetched && statsQuery.isFetched && categoriesQuery.isFetched && usersQuery.isFetched;

  // ═══════════════════════════════════════════════════════════
  // BATCH 2 — Entities: fires after Batch 1 (4 queries)
  // ═══════════════════════════════════════════════════════════
  const examsQuery = useQuery({
    queryKey: ["exams", "all", "no-pagination"],
    queryFn: () => examApi.getAllNoPagination(),
    staleTime: STALE,
    gcTime: CACHE,
    enabled: batch1Ready,
  });
  const questionsQuery = useQuery({
    queryKey: ["questions", "all"],
    queryFn: () => questionApi.getAll(),
    staleTime: STALE,
    gcTime: CACHE,
    enabled: batch1Ready,
  });
  const revenueQuery = useQuery({
    queryKey: ["admin", "revenue"],
    queryFn: () => adminApi.getRevenue(),
    staleTime: STALE,
    gcTime: CACHE,
    enabled: batch1Ready,
  });
  const activityQuery = useQuery({
    queryKey: ["admin", "activity", 10],
    queryFn: () => userActivityLogApi.getRecent(10),
    staleTime: 60 * 1000,
    gcTime: 5 * 60 * 1000,
    enabled: batch1Ready,
  });

  const batch2Ready = batch1Ready && examsQuery.isFetched && questionsQuery.isFetched && revenueQuery.isFetched && activityQuery.isFetched;

  // ═══════════════════════════════════════════════════════════
  // BATCH 3 — Supplementary: fires after Batch 2 (5 queries)
  // ═══════════════════════════════════════════════════════════
  const analyticsQuery = useQuery({
    queryKey: ["admin", "detailed-analytics"],
    queryFn: () => adminApi.getDetailedAnalytics(),
    staleTime: STALE,
    gcTime: CACHE,
    enabled: batch2Ready,
  });
  const topicsQuery = useQuery({
    queryKey: ["topics", "all"],
    queryFn: () => topicApi.getAll(),
    staleTime: STALE_5,
    gcTime: CACHE_30,
    enabled: batch2Ready,
  });
  const premiumUsersQuery = useQuery({
    queryKey: ["admin", "premium-users", 100],
    queryFn: () => adminApi.getPremiumUsers({ limit: 100 }),
    staleTime: STALE,
    gcTime: CACHE,
    enabled: batch2Ready,
  });
  const subscriptionPlansQuery = useQuery({
    queryKey: ["admin", "subscription-plans"],
    queryFn: () => planApi.getAdminAll(),
    staleTime: STALE_30,
    gcTime: CACHE_60,
    enabled: batch2Ready,
  });
  const categoryDistributionQuery = useQuery({
    queryKey: ["categories", "distribution"],
    queryFn: () => categoryApi.getWithTopicsQuestions(),
    staleTime: STALE_5,
    gcTime: CACHE_30,
    enabled: batch2Ready,
  });

  const batch3Ready = batch2Ready && analyticsQuery.isFetched && topicsQuery.isFetched && premiumUsersQuery.isFetched && subscriptionPlansQuery.isFetched && categoryDistributionQuery.isFetched;

  // --- Loading phase --- for progressive UI ---
  const loadingPhase: AdminLoadingPhase =
    !batch1Ready ? "critical"
    : !batch2Ready ? "entities"
    : !batch3Ready ? "supplementary"
    : "complete";

  // Combine all refetch functions
  const refetchAll = () => {
    dashboardQuery.refetch();
    statsQuery.refetch();
    analyticsQuery.refetch();
    usersQuery.refetch();
    examsQuery.refetch();
    categoriesQuery.refetch();
    questionsQuery.refetch();
    topicsQuery.refetch();
    revenueQuery.refetch();
    premiumUsersQuery.refetch();
    subscriptionPlansQuery.refetch();
    activityQuery.refetch();
    categoryDistributionQuery.refetch();
  };

  const value: AdminDataContextValue = {
    dashboard: extractHookState(dashboardQuery),
    stats: extractHookState(statsQuery),
    analytics: extractHookState(analyticsQuery),
    users: {
      data: usersQuery.data ?? [],
      loading: { isLoading: usersQuery.isLoading, isRetrying: false, retryCount: 0 },
      error: { hasError: !!usersQuery.error, message: usersQuery.error?.message || "", canRetry: true },
      refetch: usersQuery.refetch,
    },
    exams: {
      data: examsQuery.data ?? [],
      loading: { isLoading: examsQuery.isLoading, isRetrying: false, retryCount: 0 },
      error: { hasError: !!examsQuery.error, message: examsQuery.error?.message || "", canRetry: true },
      refetch: examsQuery.refetch,
    },
    categories: {
      data: categoriesQuery.data ?? [],
      loading: { isLoading: categoriesQuery.isLoading, isRetrying: false, retryCount: 0 },
      error: { hasError: !!categoriesQuery.error, message: categoriesQuery.error?.message || "", canRetry: true },
      refetch: categoriesQuery.refetch,
    },
    questions: {
      data: questionsQuery.data ?? [],
      loading: { isLoading: questionsQuery.isLoading, isRetrying: false, retryCount: 0 },
      error: { hasError: !!questionsQuery.error, message: questionsQuery.error?.message || "", canRetry: true },
      refetch: questionsQuery.refetch,
    },
    topics: {
      data: topicsQuery.data ?? [],
      loading: { isLoading: topicsQuery.isLoading, isRetrying: false, retryCount: 0 },
      error: { hasError: !!topicsQuery.error, message: topicsQuery.error?.message || "", canRetry: true },
      refetch: topicsQuery.refetch,
    },
    revenue: extractHookState(revenueQuery),
    premiumUsers: extractHookState(premiumUsersQuery),
    subscriptionPlans: extractHookState(subscriptionPlansQuery),
    activity: {
      data: activityQuery.data ?? [],
      loading: { isLoading: activityQuery.isLoading, isRetrying: false, retryCount: 0 },
      error: { hasError: !!activityQuery.error, message: activityQuery.error?.message || "", canRetry: true },
      refetch: activityQuery.refetch,
    },
    categoryDistribution: {
      data: categoryDistributionQuery.data ?? [],
      loading: { isLoading: categoryDistributionQuery.isLoading, isRetrying: false, retryCount: 0 },
      error: { hasError: !!categoryDistributionQuery.error, message: categoryDistributionQuery.error?.message || "", canRetry: true },
      refetch: categoryDistributionQuery.refetch,
    },
    loadingPhase,
    refetch: refetchAll,
    refetchAll,
  };

  return (
    <AdminDataContext.Provider value={value}>
      {children}
    </AdminDataContext.Provider>
  );
}

// ============== Hook to use admin data ==============

export function useAdminData() {
  const context = useContext(AdminDataContext);
  if (!context) {
    throw new Error("useAdminData must be used within an AdminDataProvider");
  }
  return context;
}

// ============== Computed KPIs from context ==============

export function useAdminKPIs() {
  const { users, exams, categories, questions, revenue } = useAdminData();
  
  const getRole = (u: any) => {
    if (!u) return "";
    const r = u.role || u.user_type || u.type;
    if (!r) return "";
    if (typeof r === 'string') return r.toLowerCase();
    if (typeof r === 'object') return (r.slug || r.name || "").toLowerCase();
    return "";
  };

  const userKPIs = {
    total: Array.isArray(users?.data) ? users.data.length : 0,
    students: Array.isArray(users?.data) ? users.data.filter((u: any) => getRobustRoleSlug(u) === "student").length : 0,
    teachers: Array.isArray(users?.data) ? users.data.filter((u: any) => getRobustRoleSlug(u) === "teacher").length : 0,
    encoders: Array.isArray(users?.data) ? users.data.filter((u: any) => getRobustRoleSlug(u) === "encoder").length : 0,
    admins: Array.isArray(users?.data) ? users.data.filter((u: any) => getRobustRoleSlug(u) === "admin").length : 0,
    active: Array.isArray(users?.data) ? users.data.filter((u: any) => u && u.is_active).length : 0,
    premium: Array.isArray(users?.data) ? users.data.filter((u: any) => u && u.is_premium).length : 0,
  };

  const examKPIs = {
    total: Array.isArray(exams?.data) ? exams.data.length : 0,
    active: Array.isArray(exams?.data) ? exams.data.filter((e: any) => e && e.is_active).length : 0,
    categories: Array.isArray(categories?.data) ? categories.data.length : 0,
    questions: Array.isArray(questions?.data) ? questions.data.length : 0,
  };

  const categoryKPIs = {
    total: Array.isArray(categories?.data) ? categories.data.length : 0,
    active: Array.isArray(categories?.data) ? categories.data.filter((c: any) => c && c.is_active).length : 0,
  };

  const revenueKPIs = {
    monthly: revenue?.data?.monthly || 0,
    yearly: revenue?.data?.yearly || 0,
    total: revenue?.data?.total || 0,
  };

  const isLoading = users.loading.isLoading || exams.loading.isLoading || categories.loading.isLoading;
  const hasError = users.error.hasError || exams.error.hasError || categories.error.hasError;

  return {
    userKPIs,
    examKPIs,
    categoryKPIs,
    revenueKPIs,
    isLoading,
    hasError,
  };
}

// ============== Users Page Specific Hook ==============

export function useAdminUsersPage() {
  const { users, categories } = useAdminData();
  
  // Ensure users.data is an array
  const userData = Array.isArray(users.data) ? users.data : [];
  
  const stats = {
    total: userData.length,
    active: userData.filter((u: any) => u.is_active).length,
    inactive: userData.filter((u: any) => !u.is_active).length,
    premium: userData.filter((u: any) => u.is_premium).length,
  };

  const byRole = {
    admin: userData.filter((u: any) => getRobustRoleSlug(u) === "admin").length,
    encoder: userData.filter((u: any) => getRobustRoleSlug(u) === "encoder").length,
    teacher: userData.filter((u: any) => getRobustRoleSlug(u) === "teacher").length,
    student: userData.filter((u: any) => getRobustRoleSlug(u) === "student").length,
  };

  return {
    users: userData,
    stats,
    byRole,
    categories: categories.data,
    loading: users.loading,
    error: users.error,
    refetch: users.refetch,
  };
}

// ============== Exams Page Specific Hook ==============

export function useAdminExamsPage() {
  const { dashboard, exams, categories } = useAdminData();
  
  const stats = {
    total: exams.data.length,
    active: exams.data.filter((e: any) => e.is_active).length,
    inactive: exams.data.filter((e: any) => !e.is_active).length,
    categories: categories.data.length,
  };

  return {
    dashboard: dashboard.data,
    exams: exams.data,
    categories: categories.data,
    stats,
    loading: exams.loading,
    error: exams.error,
    refetch: exams.refetch,
  };
}

// ============== Dashboard Page Specific Hook ==============

export function useAdminDashboardPage() {
  const { 
    dashboard, 
    stats, 
    analytics, 
    users, 
    exams, 
    categories, 
    questions, 
    topics,
    revenue,
    premiumUsers,
    subscriptionPlans,
    activity,
    categoryDistribution,
  } = useAdminData();

  return {
    // Raw data
    dashboard: dashboard.data,
    stats: stats.data,
    analytics: analytics.data,
    
    // Entity data
    users: users.data,
    exams: exams.data,
    categories: categories.data,
    questions: questions.data,
    topics: topics.data,
    
    // Derived data
    revenue: revenue.data,
    premiumUsers: premiumUsers.data,
    subscriptionPlans: subscriptionPlans.data?.plans || [],
    activity: activity.data,
    categoryDistribution: categoryDistribution.data,
    
    // Loading states
    loading: {
      dashboard: dashboard.loading.isLoading,
      stats: stats.loading.isLoading,
      analytics: analytics.loading.isLoading,
      users: users.loading.isLoading,
      exams: exams.loading.isLoading,
      categories: categories.loading.isLoading,
      questions: questions.loading.isLoading,
      topics: topics.loading.isLoading,
      revenue: revenue.loading.isLoading,
      premiumUsers: premiumUsers.loading.isLoading,
      subscriptionPlans: subscriptionPlans.loading.isLoading,
      activity: activity.loading.isLoading,
      categoryDistribution: categoryDistribution.loading.isLoading,
    },
    
    // Error states
    error: {
      dashboard: dashboard.error.hasError,
      stats: stats.error.hasError,
      analytics: analytics.error.hasError,
      users: users.error.hasError,
      exams: exams.error.hasError,
      categories: categories.error.hasError,
    },
    
    // Refetch
    refetch: users.refetch,
  };
}
