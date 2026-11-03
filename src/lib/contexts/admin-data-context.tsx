// Admin Data Context - Provides unified data management across all admin pages
"use client";

import React, { createContext, useContext, ReactNode, useLayoutEffect, useSyncExternalStore } from "react";
import {
  useAdminDashboard,
  useAdminStats,
  useDetailedAnalytics,
  useRecentActivity,
  useUsersNoPagination,
  useExamsNoPagination,
  useCategories,
  useQuestions,
  useTopics,
  useRevenue,
  usePremiumUsers,
  useSubscriptionPlans,
  useCategoryDistribution,
} from "@/lib/hooks/use-admin-data";
import { getUserRoleSlug, getRobustRoleSlug } from "@/lib/utils";
import { useAuthStore } from "@/store/auth-store";
import { LoadingState, ErrorState } from "@/lib/dto/admin-dashboard.dto";

// ─── Lazy consumer registry ─────────────────────────────
// Tracks how many components currently call useAdminData(). The provider only
// enables its ~13 queries while at least one consumer is mounted. This matters
// because the provider wraps EVERY CMS page (layout-level): /admin/dashboard
// uses the BI hooks instead of this context, yet without this gate it still
// fired all 13 admin queries (incl. heavy /users?per_page=500,
// /admin/detailed-analytics, /admin/revenue) on every visit — slowing first
// paint and producing 403/retry storms.
let adminConsumerCount = 0;
let adminQuestionConsumerCount = 0;
const adminConsumerListeners = new Set<() => void>();

function subscribeAdminConsumers(listener: () => void): () => void {
  adminConsumerListeners.add(listener);
  return () => {
    adminConsumerListeners.delete(listener);
  };
}

function getAdminConsumerSnapshot(): number {
  return adminConsumerCount;
}

function getAdminQuestionConsumerSnapshot(): number {
  return adminQuestionConsumerCount;
}

function registerAdminConsumer(includeQuestions: boolean) {
  adminConsumerCount += 1;
  if (includeQuestions) adminQuestionConsumerCount += 1;
  adminConsumerListeners.forEach((l) => l());
}

function unregisterAdminConsumer(includeQuestions: boolean) {
  adminConsumerCount = Math.max(0, adminConsumerCount - 1);
  if (includeQuestions) adminQuestionConsumerCount = Math.max(0, adminQuestionConsumerCount - 1);
  adminConsumerListeners.forEach((l) => l());
}

// ============== Context Types ==============

interface AdminDataNode<T> {
  data: T;
  loading: LoadingState;
  error: ErrorState;
  refetch: () => void;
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
      isRetrying: false, // Not available on this type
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
  // Only fetch admin data for admin-role users. This provider wraps every CMS
  // page (layout-level), so without role gating it fired ~13 admin queries on
  // promoter/student/teacher/encoder sessions — producing a flood of 403s.
  const { user } = useAuthStore();
  const roleSlug = getRobustRoleSlug(user);
  // getRobustRoleSlug folds administrator→admin but NOT superadmin, so check
  // both explicitly to match hasAccessToRoute/getRedirectPath's admin set.
  const isAdmin = roleSlug === "admin" || roleSlug === "superadmin";

  // Lazy gating: only fire the ~13 admin queries while at least one consumer
  // (a page that calls useAdminData / useAdmin*Page) is mounted. Pages like
  // /admin/dashboard use the BI hooks and never mount a consumer, so they no
  // longer pay for 13 wasted queries on load.
  const hasConsumer = useSyncExternalStore(
    subscribeAdminConsumers,
    getAdminConsumerSnapshot,
    getAdminConsumerSnapshot
  );
  const canFetch = isAdmin && hasConsumer > 0;
  const hasQuestionConsumer = useSyncExternalStore(
    subscribeAdminConsumers,
    getAdminQuestionConsumerSnapshot,
    getAdminQuestionConsumerSnapshot
  );
  const canFetchQuestions = isAdmin && hasQuestionConsumer > 0;

  // Fetch all data using React Query hooks
  const dashboardQuery = useAdminDashboard(canFetch);
  const statsQuery = useAdminStats(canFetch);
  const analyticsQuery = useDetailedAnalytics(canFetch);
  const usersQuery = useUsersNoPagination(canFetch);
  const examsQuery = useExamsNoPagination(canFetch);
  const categoriesQuery = useCategories(canFetch);
  const questionsQuery = useQuestions(canFetchQuestions);
  const topicsQuery = useTopics(canFetch);
  const revenueQuery = useRevenue(canFetch);
  const premiumUsersQuery = usePremiumUsers(100, canFetch);
  const subscriptionPlansQuery = useSubscriptionPlans(canFetch);
  const activityQuery = useRecentActivity(10, canFetch);
  const categoryDistributionQuery = useCategoryDistribution(canFetch);

  // Combine all refetch functions
  const refetchAll = () => {
    dashboardQuery?.refetch?.();
    statsQuery?.refetch?.();
    analyticsQuery?.refetch?.();
    usersQuery?.refetch?.();
    examsQuery?.refetch?.();
    categoriesQuery?.refetch?.();
    questionsQuery?.refetch?.();
    topicsQuery?.refetch?.();
    revenueQuery?.refetch?.();
    premiumUsersQuery?.refetch?.();
    subscriptionPlansQuery?.refetch?.();
    activityQuery?.refetch?.();
    categoryDistributionQuery?.refetch?.();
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

export function useAdminData(options: { includeQuestions?: boolean } = {}) {
  const includeQuestions = options.includeQuestions !== false;
  const context = useContext(AdminDataContext);
  // Register this consumer so the provider only fetches while a page that
  // actually uses admin data is mounted. useLayoutEffect (not useEffect) so
  // the queries are enabled BEFORE the first paint — otherwise the consumer
  // page (admin/exams) would flash its empty state for one frame while the
  // queries sat with enabled: false / isLoading: false.
  useLayoutEffect(() => {
    registerAdminConsumer(includeQuestions);
    return () => unregisterAdminConsumer(includeQuestions);
  }, [includeQuestions]);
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
  const { dashboard, exams, categories } = useAdminData({ includeQuestions: false });
  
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