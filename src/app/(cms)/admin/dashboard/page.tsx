"use client";

import React, { useCallback } from "react";
import {
  useAdminData,
  useAdminKPIs,
  AdminLoadingPhase,
  getPhaseLabel,
} from "@/lib/contexts/admin-data-context";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import {
  LayoutDashboard,
  Users,
  FileText,
  FileQuestion,
  Crown,
  DollarSign,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  AlertTriangle,
  RefreshCw,
  Activity,
  BookOpen,
  CheckCircle2,
  Clock,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ─── Formatting helpers ────────────────────────────────────

const fmtNum = (n: number): string => {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return n.toLocaleString();
};

const fmtCurr = (v: number): string =>
  new Intl.NumberFormat("en-ET", {
    style: "currency",
    currency: "ETB",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(v);

// ─── Stat card colors ──────────────────────────────────────

const STAT_THEMES: Record<
  string,
  { bg: string; text: string; iconBg: string; ring: string }
> = {
  purple: {
    bg: "bg-purple-50 dark:bg-purple-950/30",
    text: "text-purple-700 dark:text-purple-300",
    iconBg: "bg-purple-100 dark:bg-purple-900/50",
    ring: "ring-purple-200 dark:ring-purple-800",
  },
  blue: {
    bg: "bg-blue-50 dark:bg-blue-950/30",
    text: "text-blue-700 dark:text-blue-300",
    iconBg: "bg-blue-100 dark:bg-blue-900/50",
    ring: "ring-blue-200 dark:ring-blue-800",
  },
  emerald: {
    bg: "bg-emerald-50 dark:bg-emerald-950/30",
    text: "text-emerald-700 dark:text-emerald-300",
    iconBg: "bg-emerald-100 dark:bg-emerald-900/50",
    ring: "ring-emerald-200 dark:ring-emerald-800",
  },
  amber: {
    bg: "bg-amber-50 dark:bg-amber-950/30",
    text: "text-amber-700 dark:text-amber-300",
    iconBg: "bg-amber-100 dark:bg-amber-900/50",
    ring: "ring-amber-200 dark:ring-amber-800",
  },
  rose: {
    bg: "bg-rose-50 dark:bg-rose-950/30",
    text: "text-rose-700 dark:text-rose-300",
    iconBg: "bg-rose-100 dark:bg-rose-900/50",
    ring: "ring-rose-200 dark:ring-rose-800",
  },
  cyan: {
    bg: "bg-cyan-50 dark:bg-cyan-950/30",
    text: "text-cyan-700 dark:text-cyan-300",
    iconBg: "bg-cyan-100 dark:bg-cyan-900/50",
    ring: "ring-cyan-200 dark:ring-cyan-800",
  },
  violet: {
    bg: "bg-violet-50 dark:bg-violet-950/30",
    text: "text-violet-700 dark:text-violet-300",
    iconBg: "bg-violet-100 dark:bg-violet-900/50",
    ring: "ring-violet-200 dark:ring-violet-800",
  },
  slate: {
    bg: "bg-slate-50 dark:bg-slate-800/50",
    text: "text-slate-700 dark:text-slate-300",
    iconBg: "bg-slate-100 dark:bg-slate-700/50",
    ring: "ring-slate-200 dark:ring-slate-600",
  },
};

// ─── Skeleton ─────────────────────────────────────────────

function DashboardShell({ phase }: { phase: AdminLoadingPhase }) {
  return (
    <div className="space-y-6">
      {/* Progress banner */}
      <div className="flex items-center gap-3 p-4 rounded-xl bg-gradient-to-r from-[#594fb6]/5 to-transparent border border-[#594fb6]/10">
        <Loader2 className="h-5 w-5 animate-spin text-[#594fb6]" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            {getPhaseLabel(phase)}
          </p>
          <div className="w-full max-w-xs h-1.5 mt-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#594fb6] to-purple-400 rounded-full transition-all duration-700 ease-out"
              style={{
                width:
                  phase === "critical"
                    ? "25%"
                    : phase === "entities"
                    ? "55%"
                    : phase === "supplementary"
                    ? "85%"
                    : "100%",
              }}
            />
          </div>
        </div>
      </div>

      {/* Stat skeletons */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="p-5">
              <Skeleton className="h-3 w-16 mb-3" />
              <Skeleton className="h-8 w-20 mb-2" />
              <Skeleton className="h-3 w-12" />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Section skeletons */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {Array.from({ length: 2 }).map((_, i) => (
          <Card key={i} className="h-64">
            <CardContent className="p-6">
              <Skeleton className="h-full w-full rounded-xl" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ─── Error State ──────────────────────────────────────────

function DashboardError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-5">
      <div className="p-5 rounded-full bg-red-50 dark:bg-red-950/30 ring-8 ring-red-100/50 dark:ring-red-900/20">
        <AlertTriangle className="h-8 w-8 text-red-400" />
      </div>
      <div className="text-center max-w-sm">
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          Failed to load dashboard
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
          {message}
        </p>
      </div>
      <Button
        onClick={onRetry}
        variant="outline"
        className="rounded-xl px-6 h-11 font-semibold border-slate-200 dark:border-slate-700"
      >
        <RefreshCw className="h-4 w-4 mr-2" />
        Retry
      </Button>
    </div>
  );
}

// ─── Stat Card ────────────────────────────────────────────

function StatCard({
  title,
  value,
  icon: Icon,
  theme = "blue",
  change,
  subtitle,
}: {
  title: string;
  value: string | number;
  icon: any;
  theme?: string;
  change?: number;
  subtitle?: string;
}) {
  const t = STAT_THEMES[theme] || STAT_THEMES.slate;
  const pos = change !== undefined && change > 0;
  const neg = change !== undefined && change < 0;

  return (
    <Card className="group hover:shadow-lg dark:hover:shadow-[#594fb6]/5 transition-all duration-200 border-slate-200/80 dark:border-slate-700/80">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-1.5 min-w-0">
            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-[0.12em]">
              {title}
            </p>
            <p className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 truncate">
              {value}
            </p>
            {change !== undefined && (
              <div className="flex items-center gap-1 text-xs">
                {pos ? (
                  <ArrowUpRight className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                ) : neg ? (
                  <ArrowDownRight className="h-3 w-3 text-red-600 dark:text-red-400" />
                ) : null}
                <span
                  className={
                    pos
                      ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                      : neg
                      ? "text-red-600 dark:text-red-400 font-semibold"
                      : "text-slate-400"
                  }
                >
                  {pos ? "+" : ""}
                  {change}%
                </span>
                {subtitle && (
                  <span className="text-slate-400 dark:text-slate-500 ml-1 truncate">
                    {subtitle}
                  </span>
                )}
              </div>
            )}
            {subtitle && change === undefined && (
              <p className="text-xs text-slate-400 dark:text-slate-500 truncate">
                {subtitle}
              </p>
            )}
          </div>
          <div
            className={cn(
              "p-2.5 rounded-xl shrink-0 transition-all duration-200 group-hover:scale-110 group-hover:shadow-sm",
              t.iconBg,
              t.text
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Section Header ───────────────────────────────────────

function SectionHeader({
  icon: Icon,
  title,
  count,
}: {
  icon: any;
  title: string;
  count?: number;
}) {
  return (
    <div className="flex items-center gap-2 mb-4">
      <div className="p-1.5 rounded-lg bg-[#594fb6]/10 text-[#594fb6]">
        <Icon className="h-4 w-4" />
      </div>
      <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
        {title}
      </h2>
      {count !== undefined && (
        <Badge
          variant="secondary"
          className="ml-1 rounded-full px-2.5 py-0 text-[10px] font-semibold bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400"
        >
          {count}
        </Badge>
      )}
    </div>
  );
}

// ─── Empty / No-Data Placeholder ──────────────────────────

function EmptyState({
  icon: Icon,
  message,
}: {
  icon: any;
  message: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3">
      <Icon className="h-8 w-8 text-slate-300 dark:text-slate-600" />
      <p className="text-sm text-slate-400 dark:text-slate-500">{message}</p>
    </div>
  );
}

// ─── Activity Item ────────────────────────────────────────

function ActivityItem({
  user,
  action,
  time,
  status,
}: {
  user: string;
  action: string;
  time: string;
  status: string;
}) {
  const statusDot =
    status === "completed" || status === "approved"
      ? "bg-emerald-500"
      : status === "pending"
      ? "bg-amber-500"
      : "bg-slate-400";

  return (
    <div className="flex items-start gap-3 py-2.5 group">
      <div className={cn("mt-1.5 h-2 w-2 rounded-full shrink-0", statusDot)} />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
          {user}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
          {action}
        </p>
      </div>
      <time className="text-[10px] text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0">
        {time}
      </time>
    </div>
  );
}

// ============================================================================
// PAGE
// ============================================================================
export default function AdminDashboardPage() {
  const {
    dashboard,
    stats,
    users,
    exams,
    questions,
    revenue,
    activity,
    loadingPhase,
    refetchAll,
  } = useAdminData();
  const kpis = useAdminKPIs();

  const handleRefresh = useCallback(() => {
    refetchAll();
    toast.success("Refreshing dashboard…");
  }, [refetchAll]);

  // ── Derive core stats ──────────────────────────────────
  const dashData = dashboard.data as
    | { total_users?: number; total_exams?: number; total_questions?: number; total_quizzes?: number }
    | null
    | undefined;
  const statsData = stats.data as
    | {
        total_users?: { count?: number; percentage?: number };
        total_questions?: { count?: number; percentage?: number };
        active_exams?: { count?: number; percentage?: number };
      }
    | null
    | undefined;

  const totalUsers = dashData?.total_users ?? kpis.userKPIs.total;
  const totalExams = dashData?.total_exams ?? kpis.examKPIs.total;
  const totalQuestions = dashData?.total_questions ?? kpis.examKPIs.questions;
  const activeExams = kpis.examKPIs.active;
  const totalPremium = kpis.userKPIs.premium;

  const userGrowth = statsData?.total_users?.percentage ?? 0;
  const questionGrowth = statsData?.total_questions?.percentage ?? 0;
  const examGrowth = statsData?.active_exams?.percentage ?? 0;

  const revenueData = revenue.data as {
    total?: number;
    monthly?: number;
    yearly?: number;
  } | null | undefined;

  const activityData = Array.isArray(activity.data) ? activity.data : [];

  // ── Error detection ────────────────────────────────────
  const hasCriticalError =
    dashboard.error.hasError || stats.error.hasError || users.error.hasError;
  const hasPartialError =
    exams.error.hasError || questions.error.hasError || revenue.error.hasError;

  // If we have NO data at all and critical queries failed, show error screen
  if (hasCriticalError && !dashData && users.data?.length === 0) {
    return (
      <DashboardError
        message={
          dashboard.error.message ||
          "Unable to load dashboard data. The server may be temporarily unavailable."
        }
        onRetry={handleRefresh}
      />
    );
  }

  // Loading skeleton while critical data is still loading
  if (
    loadingPhase !== "complete" &&
    !dashData &&
    !users.data?.length
  ) {
    return <DashboardShell phase={loadingPhase} />;
  }

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      {/* ── Header ─────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <LayoutDashboard className="h-6 w-6 text-[#594fb6]" />
            <h1 className="text-3xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
              Dashboard
            </h1>
            {loadingPhase !== "complete" && (
              <Badge
                variant="outline"
                className="ml-2 animate-pulse text-[10px] font-medium text-[#594fb6] border-[#594fb6]/30 bg-[#594fb6]/5 rounded-full px-3"
              >
                <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                Loading
              </Badge>
            )}
          </div>
          <p className="text-slate-500 dark:text-slate-400 font-medium text-sm mt-0.5">
            System overview and key metrics
          </p>
        </div>
        <div className="flex items-center gap-2">
          {hasPartialError && (
            <Badge
              variant="outline"
              className="text-amber-600 border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800 dark:text-amber-400 rounded-full text-[10px] px-3"
            >
              <AlertTriangle className="h-3 w-3 mr-1" />
              Some data unavailable
            </Badge>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            className="border-slate-200 dark:border-slate-700 h-9 px-4 rounded-xl font-semibold text-xs"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      {/* ── Key Metrics ────────────────────────────────── */}
      <div>
        <SectionHeader icon={Activity} title="Key Metrics" />
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          <StatCard
            title="Total Users"
            value={fmtNum(totalUsers)}
            icon={Users}
            theme="purple"
            change={userGrowth}
            subtitle="vs last month"
          />
          <StatCard
            title="Total Exams"
            value={fmtNum(totalExams)}
            icon={FileText}
            theme="blue"
            change={examGrowth}
            subtitle={`${fmtNum(activeExams)} active`}
          />
          <StatCard
            title="Total Questions"
            value={fmtNum(totalQuestions)}
            icon={FileQuestion}
            theme="violet"
            change={questionGrowth}
            subtitle={`${kpis.examKPIs.questions} total`}
          />
          <StatCard
            title="Premium Users"
            value={fmtNum(totalPremium)}
            icon={Crown}
            theme="amber"
            subtitle={`${totalUsers > 0 ? ((totalPremium / totalUsers) * 100).toFixed(1) : 0}% conversion`}
          />
          <StatCard
            title="Exam Categories"
            value={fmtNum(kpis.categoryKPIs.total)}
            icon={BookOpen}
            theme="cyan"
            subtitle={`${kpis.categoryKPIs.active} active`}
          />
          <StatCard
            title="Total Revenue"
            value={fmtCurr(revenueData?.total ?? 0)}
            icon={DollarSign}
            theme="emerald"
            subtitle={
              (revenueData?.monthly ?? 0) > 0
                ? `${fmtCurr(revenueData?.monthly ?? 0)} this month`
                : undefined
            }
          />
        </div>
      </div>

      {/* ── Users by Role & Exams by Status ────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Users by Role */}
        <Card className="border-slate-200/80 dark:border-slate-700/80">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
              <Users className="h-4 w-4 text-[#594fb6]" />
              Users by Role
            </CardTitle>
            <CardDescription>
              Distribution of user accounts across roles
            </CardDescription>
          </CardHeader>
          <CardContent>
            {users.loading.isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-8 w-full rounded-lg" />
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                {[
                  {
                    label: "Students",
                    count: kpis.userKPIs.students,
                    theme: "bg-blue-500",
                  },
                  {
                    label: "Teachers",
                    count: kpis.userKPIs.teachers,
                    theme: "bg-emerald-500",
                  },
                  {
                    label: "Encoders",
                    count: kpis.userKPIs.encoders,
                    theme: "bg-amber-500",
                  },
                  {
                    label: "Admins",
                    count: kpis.userKPIs.admins,
                    theme: "bg-purple-500",
                  },
                  {
                    label: "Active",
                    count: kpis.userKPIs.active,
                    theme: "bg-cyan-500",
                  },
                ].map((role) => {
                  const max = Math.max(
                    kpis.userKPIs.students,
                    kpis.userKPIs.teachers,
                    kpis.userKPIs.encoders,
                    kpis.userKPIs.admins,
                    kpis.userKPIs.active,
                    1
                  );
                  const pct = (role.count / max) * 100;
                  return (
                    <div
                      key={role.label}
                      className="flex items-center gap-3 group"
                    >
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 w-16 shrink-0">
                        {role.label}
                      </span>
                      <div className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-full h-6 overflow-hidden">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all duration-500 flex items-center justify-end pr-2",
                            role.theme
                          )}
                          style={{ width: `${Math.max(pct, 2)}%` }}
                        >
                          <span className="text-[10px] text-white font-bold drop-shadow-sm">
                            {role.count}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Exams Overview */}
        <Card className="border-slate-200/80 dark:border-slate-700/80">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
              <FileText className="h-4 w-4 text-[#594fb6]" />
              Exams Overview
            </CardTitle>
            <CardDescription>
              Exam status and activity
            </CardDescription>
          </CardHeader>
          <CardContent>
            {exams.loading.isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-8 w-full rounded-lg" />
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-center">
                    <p className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">
                      {fmtNum(kpis.examKPIs.total)}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 mt-1 uppercase tracking-wider">
                      Total
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-center">
                    <p className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-300">
                      {fmtNum(kpis.examKPIs.active)}
                    </p>
                    <p className="text-[10px] font-semibold text-emerald-500 dark:text-emerald-400 mt-1 uppercase tracking-wider">
                      Active
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4 p-3 rounded-xl bg-gradient-to-r from-[#594fb6]/5 to-transparent border border-[#594fb6]/10">
                  <div className="p-2 rounded-lg bg-[#594fb6]/10">
                    <BookOpen className="h-4 w-4 text-[#594fb6]" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Categories
                    </p>
                    <p className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                      {fmtNum(kpis.examKPIs.categories)}
                    </p>
                  </div>
                  <div className="ml-auto text-right">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Questions
                    </p>
                    <p className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                      {fmtNum(kpis.examKPIs.questions)}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Recent Activity ────────────────────────────── */}
      <Card className="border-slate-200/80 dark:border-slate-700/80">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
            <Activity className="h-4 w-4 text-[#594fb6]" />
            Recent Activity
          </CardTitle>
          <CardDescription>
            Latest actions across the platform
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {activity.loading.isLoading ? (
            <div className="p-6 space-y-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="h-2 w-2 rounded-full" />
                  <div className="flex-1 space-y-1">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-48" />
                  </div>
                  <Skeleton className="h-3 w-12" />
                </div>
              ))}
            </div>
          ) : activityData.length === 0 ? (
            <EmptyState icon={Clock} message="No recent activity" />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-700/50 px-6">
              {activityData.slice(0, 8).map((item: any, i: number) => (
                <ActivityItem
                  key={item.id ?? i}
                  user={item.user ?? "System"}
                  action={item.action ?? item.description ?? "performed an action"}
                  time={item.time ?? ""}
                  status={item.status ?? "completed"}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Subscription Overview ──────────────────────── */}
      <Card className="border-slate-200/80 dark:border-slate-700/80">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
            <Crown className="h-4 w-4 text-[#594fb6]" />
            Subscription Overview
          </CardTitle>
          <CardDescription>
            Premium vs free user breakdown
          </CardDescription>
        </CardHeader>
        <CardContent>
          {users.loading.isLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-24 rounded-xl" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              <div className="text-center p-4 rounded-xl bg-gradient-to-b from-[#594fb6]/5 to-transparent">
                <p className="text-3xl font-extrabold text-slate-900 dark:text-slate-100">
                  {fmtNum(totalUsers)}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
                  Total Users
                </p>
              </div>
              <div className="text-center p-4 rounded-xl bg-gradient-to-b from-emerald-500/5 to-transparent">
                <p className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
                  {fmtNum(totalPremium)}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
                  Premium
                </p>
              </div>
              <div className="text-center p-4 rounded-xl bg-gradient-to-b from-slate-200/30 to-transparent">
                <p className="text-3xl font-extrabold text-slate-400 dark:text-slate-500">
                  {fmtNum(totalUsers - totalPremium)}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
                  Free
                </p>
              </div>
              <div className="text-center p-4 rounded-xl bg-gradient-to-b from-[#594fb6]/5 to-transparent">
                <p className="text-3xl font-extrabold text-[#594fb6]">
                  {totalUsers > 0
                    ? ((totalPremium / totalUsers) * 100).toFixed(1)
                    : "0"}
                  %
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
                  Conversion
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
