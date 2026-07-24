"use client";

import React, { useMemo } from "react";
import dynamic from "next/dynamic";
import { useQueryClient } from "@tanstack/react-query";
import { StatsCard } from "@/components/dashboard/stats-card";
import { Button } from "@/components/ui/button";
import {
  Users,
  FileQuestion,
  FileText,
  BookOpen,
  Loader2,
  XCircle,
  TrendingUp,
  BarChart3,
  RefreshCw,
  Calendar,
  Crown,
  ClipboardCheck,
  Clock,
  CheckCircle2,
} from "lucide-react";
import {
  useDashboardAnalytics,
  dashboardAnalyticsQueryKey,
} from "@/lib/hooks";
import type { DashboardAnalyticsData } from "@/lib/hooks";
import { DashboardErrorBoundary, ErrorBoundary } from "@/components/error-boundary";
import type { ChartData } from "@/components/dashboard/chart-content";

const ChartSection = dynamic(
  () => import("@/components/dashboard/chart-content").then((m) => m.ChartContent),
  { ssr: false }
);

// ─── Page Component ───────────────────────────────────────
export default function AdminDashboard() {
  const queryClient = useQueryClient();
  const {
    data,
    isLoading,
    isRefetching,
    error,
    refetch,
    dataUpdatedAt,
  } = useDashboardAnalytics();

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: dashboardAnalyticsQueryKey });
  };

  const lastUpdated = dataUpdatedAt ? new Date(dataUpdatedAt) : null;

  const statsCards = useMemo(() => {
    if (!data) return [];
    return [
      { title: "Total Users", value: (data.stats.totalUsers || 0).toLocaleString(), change: data.stats.userGrowth, icon: Users, gradient: "from-blue-600 to-indigo-500" },
      { title: "Paid Users", value: (data.stats.paidUsers || 0).toLocaleString(), change: undefined, icon: Crown, gradient: "from-amber-500 to-orange-500" },
      { title: "Total Questions", value: (data.stats.totalQuestions || 0).toLocaleString(), change: data.stats.questionGrowth, icon: FileQuestion, gradient: "from-emerald-500 to-teal-500" },
      { title: "Active Exams", value: (data.stats.activeExams || 0).toString(), change: data.stats.examGrowth, icon: FileText, gradient: "from-violet-500 to-purple-600" },
      { title: "Total Attempts", value: (data.attemptStats.totalAttempts || 0).toLocaleString(), change: undefined, icon: ClipboardCheck, gradient: "from-cyan-500 to-blue-500" },
      { title: "Completed", value: (data.attemptStats.completedAttempts || 0).toLocaleString(), change: undefined, icon: CheckCircle2, gradient: "from-green-500 to-emerald-500" },
      { title: "Ongoing", value: (data.attemptStats.ongoingAttempts || 0).toLocaleString(), change: undefined, icon: Clock, gradient: "from-amber-400 to-yellow-500" },
      { title: "This Month", value: (data.attemptStats.monthlyAttempts || 0).toLocaleString(), change: undefined, icon: TrendingUp, gradient: "from-rose-500 to-pink-500" },
      ...(data.stats.totalQuizzes > 0
        ? [{ title: "Total Quizzes", value: data.stats.totalQuizzes.toString(), change: 0, icon: BookOpen, gradient: "from-sky-500 to-cyan-500" }]
        : []),
    ];
  }, [data]);

  if (isLoading) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-slate-500">Loading dashboard data...</p>
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-4 max-w-md text-center">
          <div className="rounded-full bg-red-100 p-4">
            <XCircle className="h-8 w-8 text-red-500" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Failed to Load Dashboard</h3>
            <p className="text-sm text-slate-500 mt-2">{error instanceof Error ? error.message : "An unexpected error occurred. Please try again."}</p>
          </div>
          <Button onClick={() => refetch()}>
            <RefreshCw className="mr-2 h-4 w-4" /> Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <DashboardErrorBoundary onRetry={handleRefresh}>
      <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Dashboard</h1>
          </div>
          <p className="text-slate-500 mt-1">Platform overview and insights from real-time data.</p>
        </div>
        <div className="flex items-center gap-3 mt-4 sm:mt-0">
          {lastUpdated && (
            <span className="text-sm text-slate-500 flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              Updated: {lastUpdated.toLocaleTimeString()}
            </span>
          )}
          <Button variant="outline" size="sm" onClick={handleRefresh} disabled={isRefetching}>
            <RefreshCw className={`mr-2 h-4 w-4 ${isRefetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
        {statsCards.map((stat, i) => (
          <StatsCard
            key={i}
            title={stat.title}
            value={stat.value}
            change={stat.change}
            icon={stat.icon}
            gradient={stat.gradient}
          />
        ))}
      </div>

      {data && (
        <ErrorBoundary fallback={<div className="h-96 bg-slate-50 rounded-xl flex items-center justify-center text-sm text-slate-400">Charts unavailable</div>}>
          <ChartSection data={data as unknown as ChartData} />
        </ErrorBoundary>
      )}


      </div>
    </DashboardErrorBoundary>
  );
}
