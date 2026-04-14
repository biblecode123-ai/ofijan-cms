// Admin Data Context - Provides unified data management across all admin pages
"use client";

import React, { createContext, useContext, ReactNode } from "react";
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
import { LoadingState, ErrorState } from "@/lib/dto/admin-dashboard.dto";

// ============== Context Types ==============

interface AdminDataContextValue {
  // Dashboard data
  dashboard: { data: any; loading: LoadingState; error: ErrorState };
  stats: { data: any; loading: LoadingState; error: ErrorState };
  analytics: { data: any; loading: LoadingState; error: ErrorState };
  
  // Entity data
  users: { data: any[]; loading: LoadingState; error: ErrorState };
  exams: { data: any[]; loading: LoadingState; error: ErrorState };
  categories: { data: any[]; loading: LoadingState; error: ErrorState };
  questions: { data: any[]; loading: LoadingState; error: ErrorState };
  topics: { data: any[]; loading: LoadingState; error: ErrorState };
  
  // Derived data
  revenue: { data: any; loading: LoadingState; error: ErrorState };
  premiumUsers: { data: any; loading: LoadingState; error: ErrorState };
  subscriptionPlans: { data: any; loading: LoadingState; error: ErrorState };
  activity: { data: any[]; loading: LoadingState; error: ErrorState };
  categoryDistribution: { data: any[]; loading: LoadingState; error: ErrorState };
  
  // Actions
  refetch: () => void;
  refetchAll: () => void;
}

// ============== Helper to extract hook state ==============

function extractHookState<T>(result: { data: T | undefined; isLoading: boolean; error: Error | null; refetch: () => void }) {
  return {
    data: result.data ?? null,
    loading: {
      isLoading: result.isLoading,
      isRetrying: false,
      retryCount: 0,
    },
    error: {
      hasError: !!result.error,
      message: result.error?.message || "",
      canRetry: true,
    },
    refetch: result.refetch,
  };
}

// ============== Context Provider ==============

const AdminDataContext = createContext<AdminDataContextValue | null>(null);

export function AdminDataProvider({ children }: { children: ReactNode }) {
  // Fetch all data using React Query hooks
  const dashboardQuery = useAdminDashboard();
  const statsQuery = useAdminStats();
  const analyticsQuery = useDetailedAnalytics();
  const usersQuery = useUsersNoPagination();
  const examsQuery = useExamsNoPagination();
  const categoriesQuery = useCategories();
  const questionsQuery = useQuestions();
  const topicsQuery = useTopics();
  const revenueQuery = useRevenue();
  const premiumUsersQuery = usePremiumUsers();
  const subscriptionPlansQuery = useSubscriptionPlans();
  const activityQuery = useRecentActivity(10);
  const categoryDistributionQuery = useCategoryDistribution();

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
  
  const userKPIs = {
    total: users.data.length,
    students: users.data.filter((u: any) => u.role === "student").length,
    teachers: users.data.filter((u: any) => u.role === "teacher").length,
    encoders: users.data.filter((u: any) => u.role === "encoder").length,
    admins: users.data.filter((u: any) => u.role === "admin").length,
    active: users.data.filter((u: any) => u.is_active).length,
    premium: users.data.filter((u: any) => u.is_premium).length,
  };

  const examKPIs = {
    total: exams.data.length,
    active: exams.data.filter((e: any) => e.is_active).length,
    categories: categories.data.length,
    questions: questions.data.length,
  };

  const categoryKPIs = {
    total: categories.data.length,
    active: categories.data.filter((c: any) => c.is_active).length,
  };

  const revenueKPIs = {
    monthly: revenue.data?.monthly || 0,
    yearly: revenue.data?.yearly || 0,
    total: revenue.data?.total || 0,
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
  
  const stats = {
    total: users.data.length,
    active: users.data.filter((u: any) => u.is_active).length,
    inactive: users.data.filter((u: any) => !u.is_active).length,
    premium: users.data.filter((u: any) => u.is_premium).length,
  };

  const byRole = {
    admin: users.data.filter((u: any) => u.role === "admin").length,
    encoder: users.data.filter((u: any) => u.role === "encoder").length,
    teacher: users.data.filter((u: any) => u.role === "teacher").length,
    student: users.data.filter((u: any) => u.role === "student").length,
  };

  return {
    users: users.data,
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
  const { exams, categories } = useAdminData();
  
  const stats = {
    total: exams.data.length,
    active: exams.data.filter((e: any) => e.is_active).length,
    inactive: exams.data.filter((e: any) => !e.is_active).length,
    categories: categories.data.length,
  };

  return {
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