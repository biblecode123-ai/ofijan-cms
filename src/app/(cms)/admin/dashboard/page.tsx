"use client";

import React, { useState, useCallback, useEffect, useMemo, memo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Users,
  FileText,
  FileQuestion,
  ClipboardCheck,
  Crown,
  TrendingUp,
  BarChart3,
  RefreshCw,
  Calendar,
  DollarSign,
  GraduationCap,
  Building2,
  Globe,
  Send,
  ArrowUpRight,
  ArrowDownRight,
  AlertTriangle,
  Search,
  Filter,
  Trophy,
  Activity,
  Clock,
  CheckCircle2,
  Layers,
  Phone,
  PieChart,
  DownloadCloud,
  Sparkles,
  Zap,
  BookOpen,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { safeRender } from "@/lib/utils/safe-render";
import { useBiDashboardWithFallback, useBiUserDirectory } from "@/lib/hooks/use-bi-dashboard";
import type { UserDirectoryItem } from "@/lib/hooks/use-bi-dashboard";
import { Pagination, PageSizeSelector } from "@/components/ui/pagination";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SectionHeader } from "@/components/admin/section-header";

// ============================================================================
// Constants & Styling Config
// ============================================================================

const CHART_PALETTE = [
  "#594fb6",
  "#3B82F6",
  "#10B981",
  "#F59E0B",
  "#EF4444",
  "#8B5CF6",
  "#EC4899",
  "#14B8A6",
  "#F97316",
  "#6366F1",
  "#84CC16",
  "#06B6D4",
  "#D946EF",
];

const CARD_THEMES: Record<string, { bg: string; text: string; ring: string }> = {
  purple: { bg: "bg-purple-500/10", text: "text-purple-600", ring: "border-purple-200" },
  blue: { bg: "bg-blue-500/10", text: "text-blue-600", ring: "border-blue-200" },
  green: { bg: "bg-green-500/10", text: "text-green-600", ring: "border-green-200" },
  emerald: { bg: "bg-emerald-500/10", text: "text-emerald-600", ring: "border-emerald-200" },
  amber: { bg: "bg-amber-500/10", text: "text-amber-600", ring: "border-amber-200" },
  violet: { bg: "bg-violet-500/10", text: "text-violet-600", ring: "border-violet-200" },
  orange: { bg: "bg-orange-500/10", text: "text-orange-600", ring: "border-orange-200" },
  cyan: { bg: "bg-cyan-500/10", text: "text-cyan-600", ring: "border-cyan-200" },
};

const CHIP_BG = [
  "bg-purple-50",
  "bg-blue-50",
  "bg-emerald-50",
  "bg-amber-50",
  "bg-violet-50",
  "bg-rose-50",
  "bg-cyan-50",
  "bg-orange-50",
];
const CHIP_TX = [
  "text-purple-600",
  "text-blue-600",
  "text-emerald-600",
  "text-amber-600",
  "text-violet-600",
  "text-rose-600",
  "text-cyan-600",
  "text-orange-600",
];

// ============================================================================
// Formatters
// ============================================================================

const formatCurrency = (val: number | undefined | null): string =>
  new Intl.NumberFormat("en-ET", {
    style: "currency",
    currency: "ETB",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(val ?? 0);

const formatCompactNumber = (n: number | undefined | null): string => {
  if (n == null) return "0";
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return n.toLocaleString();
};

// ============================================================================
// CSV Exporter
// ============================================================================

function exportStudentCsv(data: UserDirectoryItem[], filename = "students-directory.csv") {
  if (!data?.length) return;
  const headers = [
    "Name",
    "Email",
    "Phone",
    "Telegram",
    "Department",
    "University",
    "Subscription Status",
    "Plan",
    "Start Date",
    "Expiry Date",
    "Days Remaining",
    "Registration Date",
    "Last Activity",
    "Total Attempts",
  ];
  const rows = data.map((s) => [
    `"${s.name}"`,
    `"${s.email}"`,
    `"${s.phone || ""}"`,
    `"${s.telegram_username ? "@" + s.telegram_username : s.telegram_id || ""}"`,
    `"${safeRender(s.department_name || s.department) || ""}"`,
    `"${safeRender(s.university_name || s.university) || ""}"`,
    s.subscription_status,
    `"${s.subscription_plan_name || ""}"`,
    s.subscription_start_date ? new Date(s.subscription_start_date).toLocaleDateString() : "",
    s.subscription_expiry_date ? new Date(s.subscription_expiry_date).toLocaleDateString() : "",
    s.subscription_days_left != null ? String(s.subscription_days_left) : "",
    s.registration_date ? new Date(s.registration_date).toLocaleDateString() : "",
    s.last_attempt_at ? new Date(s.last_attempt_at).toLocaleDateString() : "",
    s.total_attempts,
  ]);
  const content = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

// ============================================================================
// Sub-Components
// ============================================================================

const ReconciledBadge = memo(function ReconciledBadge({
  field,
}: {
  field: string;
}) {
  const [showTooltip, setShowTooltip] = useState(false);

  return (
<<<<<<< HEAD
    <DashboardErrorBoundary onRetry={fetchAll}>
      <div className="space-y-8 pb-4">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-brand/10">
              <BarChart3 className="h-6 w-6 text-brand" />
            </div>
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Dashboard</h1>
          </div>
          <p className="text-slate-500 text-sm font-medium">Platform overview and real-time insights</p>
        </div>
        <div className="flex items-center gap-2">
          {lastUpdated && (
            <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 flex items-center gap-2">
              <Calendar className="h-4 w-4 text-slate-400" />
              <span className="text-sm text-slate-600 font-medium">
                {lastUpdated.toLocaleTimeString()}
              </span>
            </div>
          )}
          <Button 
            variant="outline" 
            size="sm" 
            onClick={fetchAll} 
            disabled={loading}
            className="rounded-lg border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100"
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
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
=======
    <div
      className="relative inline-flex"
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
    >
      <span className="inline-flex items-center gap-1 text-[9px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5 cursor-help transition-colors hover:bg-amber-100">
        <Sparkles className="h-2.5 w-2.5 text-amber-500" />
        Estimated
      </span>
      {showTooltip && (
        <div className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 pointer-events-none">
          <div className="bg-census-ink text-white rounded-xl shadow-xl p-3 text-[11px] leading-relaxed">
            <p className="font-bold text-amber-400 mb-1">
              Frontend Estimate
            </p>
            <p className="text-[#D6D3D1]">
              The backend returned an inconsistent value for{' '}
              <span className="text-white font-medium">{field}</span>.
              This number was calculated from available subscription
              and payment data as a best-effort replacement.
            </p>
            <p className="text-[#A8A29E] mt-1.5 text-[10px]">
              Fix the backend BI controller to remove this badge.
            </p>
            <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-census-ink" />
          </div>
        </div>
>>>>>>> 56981271b18848e6edaa4151cd4d5de509253ab4
      )}
    </div>
  );
});

const StatMetricCard = memo(
  ({
    title,
    value,
    icon: Icon,
    change,
    subtitle,
    color = "blue",
    reconciled,
  }: {
    title: string;
    value: string | number;
    icon: any;
    change?: number;
    subtitle?: string;
    color?: string;
    reconciled?: string | false;
  }) => {
    const theme = CARD_THEMES[color] || CARD_THEMES.blue;
    const isPositive = change !== undefined && change > 0;
    const isNegative = change !== undefined && change < 0;

    return (
      <Card className="group hover:shadow-md transition-all duration-200 border-stone-200 bg-white relative">
        <CardContent className="p-5">
          {reconciled && (
            <div className="absolute top-2 right-2">
              <ReconciledBadge field={reconciled} />
            </div>
          )}
          <div className="flex items-start justify-between">
            <div className="space-y-1.5 min-w-0">
              <p className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-widest truncate">
                {title}
              </p>
              <p className="font-mono text-2xl font-semibold text-census-ink tracking-tight tabular-nums">
                {value}
              </p>
              {change !== undefined && (
                <div className="flex items-center gap-1 text-xs">
                  {isPositive ? (
                    <ArrowUpRight className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  ) : isNegative ? (
                    <ArrowDownRight className="h-3.5 w-3.5 text-red-600 shrink-0" />
                  ) : null}                  <span
                    className={cn(
                      "font-mono font-semibold tabular-nums",
                      isPositive ? "text-emerald-600" : isNegative ? "text-red-600" : "text-[#A8A29E]"
                    )
                  }>
                    {isPositive ? "+" : ""}
                    {change}%
                  </span>
                  {subtitle && <span className="text-[#A8A29E] truncate ml-1">{subtitle}</span>}
                </div>
              )}
              {subtitle && change === undefined && (
                <p className="text-xs text-[#A8A29E] truncate">{subtitle}</p>
              )}
            </div>
            <div
              className={cn(
                "p-2.5 rounded-xl shrink-0 transition-transform duration-200 group-hover:scale-110 shadow-xs",
                theme.bg,
                theme.text
              )}
            >
              <Icon className="h-5 w-5" />
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }
);
StatMetricCard.displayName = "StatMetricCard";

function VerticalBarChart({
  data,
  xKey,
  yKey,
  height = 240,
}: {
  data: any[];
  xKey: string;
  yKey: string;
  height?: number;
}) {
  if (!data?.length) {
    return (
      <div className="flex items-center justify-center h-48 text-sm text-[#A8A29E]">
        No chart data available
      </div>
    );
  }
  const maxValue = Math.max(...data.map((d) => Number(d[yKey]) || 0), 1);

  return (
    <div style={{ height }} className="w-full">
      <div className="flex items-end gap-2 h-full pb-2">
        {data.map((item, index) => {
          const val = Number(item[yKey]) || 0;
          const percentage = (val / maxValue) * 100;
          const color = CHART_PALETTE[index % CHART_PALETTE.length];

          return (
            <div key={index} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group">
              <span className="text-[10px] font-bold text-[#44403C] opacity-0 group-hover:opacity-100 transition-opacity">
                {formatCompactNumber(val)}
              </span>
              <div
                className="w-full rounded-t-md transition-all duration-300 hover:opacity-85 cursor-pointer shadow-xs"
                style={{
                  height: `${Math.max(percentage, 3)}%`,
                  backgroundColor: color,
                }}
                title={`${item[xKey]}: ${val}`}
              />
              <span className="text-[9px] font-medium text-[#78716C] truncate w-full text-center leading-tight">
                {item[xKey]}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function HorizontalBarChart({
  data,
  xKey,
  yKey,
  height = 260,
}: {
  data: any[];
  xKey: string;
  yKey: string;
  height?: number;
}) {
  if (!data?.length) {
    return (
      <div className="flex items-center justify-center h-48 text-sm text-[#A8A29E]">
        No ranking data available
      </div>
    );
  }
  const maxValue = Math.max(...data.map((d) => Number(d[yKey]) || 0), 1);

  return (
    <div style={{ height }} className="w-full space-y-2.5 overflow-y-auto pr-1">
      {data.slice(0, 10).map((item, index) => {
        const val = Number(item[yKey]) || 0;
        const percentage = (val / maxValue) * 100;
        const color = CHART_PALETTE[index % CHART_PALETTE.length];

        return (
          <div key={index} className="flex items-center gap-3 group">
            <span className="text-xs font-medium text-[#57534E] w-24 truncate text-right shrink-0">
              {item[xKey]}
            </span>
            <div className="flex-1 bg-stone-200/60/80 rounded-full h-5 overflow-hidden p-0.5">
              <div
                className="h-full rounded-full transition-all duration-500 flex items-center justify-end pr-2.5 shadow-xs"
                style={{
                  width: `${Math.max(percentage, 4)}%`,
                  backgroundColor: color,
                }}
              >
                <span className="text-[10px] text-white font-bold drop-shadow-xs">
                  {formatCompactNumber(val)}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function PieDonutChart({
  data,
  labelKey,
  valueKey,
  size = 170,
}: {
  data: any[];
  labelKey: string;
  valueKey: string;
  size?: number;
}) {
  if (!data?.length) {
    return (
      <div className="flex items-center justify-center h-48 text-sm text-[#A8A29E]">
        No breakdown data available
      </div>
    );
  }

  const grandTotal = data.reduce((sum, d) => sum + (Number(d[valueKey]) || 0), 0) || 1;
  const center = size / 2;
  const radius = size / 2 - 12;

  let cumulativeAngle = 0;
  const slices = data.map((d, index) => {
    const value = Number(d[valueKey]) || 0;
    const share = value / grandTotal;
    const startAngle = cumulativeAngle * 360;
    cumulativeAngle += share;
    const endAngle = cumulativeAngle * 360;
    return {
      ...d,
      value,
      share,
      startAngle,
      endAngle,
      color: CHART_PALETTE[index % CHART_PALETTE.length],
    };
  });

  const getCoordinates = (angle: number) => {
    const rad = ((angle - 90) * Math.PI) / 180;
    return {
      x: center + radius * Math.cos(rad),
      y: center + radius * Math.sin(rad),
    };
  };

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6 justify-center p-2">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0">
        {slices.map((s, index) => {
          if (s.share >= 0.999) {
            return <circle key={index} cx={center} cy={center} r={radius} fill={s.color} />;
          }
          const start = getCoordinates(s.startAngle);
          const end = getCoordinates(s.endAngle);
          const largeArcFlag = s.share > 0.5 ? 1 : 0;
          return (
            <path
              key={index}
              d={`M ${center} ${center} L ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${end.x} ${end.y} Z`}
              fill={s.color}
              stroke="#ffffff"
              strokeWidth={1.5}
            />
          );
        })}
        <circle cx={center} cy={center} r={radius * 0.58} fill="#ffffff" />
      </svg>
      <div className="space-y-2 min-w-[140px]">
        {slices.slice(0, 5).map((s, index) => (
          <div key={index} className="flex items-center justify-between text-xs gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
              <span className="text-[#57534E] truncate max-w-[110px] font-medium">
                {s[labelKey]}
              </span>
            </div>
            <span className="font-bold text-census-ink shrink-0">
              {Math.round(s.share * 100)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function SubscriptionStatusBadge({ student }: { student: UserDirectoryItem }) {
  if (student.subscription_status !== "premium") {
    return (
      <Badge variant="outline" className="text-[#78716C] border-stone-200 text-[10px] font-medium">
        Free
      </Badge>
    );
  }

  const daysLeft = student.subscription_days_left;
  const isExpiringSoon = daysLeft != null && daysLeft <= 30 && daysLeft > 0;
  const isExpired = daysLeft != null && daysLeft <= 0;

  return (
    <div className="group relative inline-block">
      <Badge
        className={cn(
          "font-medium text-[10px] cursor-pointer transition-colors shadow-2xs",
          isExpired
            ? "bg-red-50 text-red-700 border border-red-200"
            : isExpiringSoon
            ? "bg-orange-50 text-orange-700 border border-orange-200"
            : "bg-emerald-50 text-emerald-700 border border-emerald-200"
        )}
      >
        <Crown className="h-3 w-3 mr-1" />
        {student.subscription_plan_name || "Premium"}
        {daysLeft != null && (
          <span className="ml-1 font-bold">
            ({daysLeft > 0 ? `${daysLeft}d` : "Expired"})
          </span>
        )}
      </Badge>

      {/* Hover Info Tooltip */}
      <div className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-200">
        <div className="bg-census-ink text-white rounded-xl shadow-xl p-3 text-xs space-y-1">
          <p className="font-bold text-amber-400 flex items-center gap-1">
            <Crown className="h-3.5 w-3.5" />
            {student.subscription_plan_name || "Premium"} Plan
          </p>
          {student.subscription_start_date && (
            <p className="text-[#D6D3D1]">
              Started: {new Date(student.subscription_start_date).toLocaleDateString()}
            </p>
          )}
          {student.subscription_expiry_date && (
            <p className="text-[#D6D3D1]">
              Expires: {new Date(student.subscription_expiry_date).toLocaleDateString()}
            </p>
          )}
          {daysLeft != null && (
            <p
              className={cn(
                "font-bold mt-1",
                isExpired ? "text-red-400" : isExpiringSoon ? "text-orange-400" : "text-emerald-400"
              )}
            >
              {daysLeft > 0 ? `${daysLeft} days remaining` : "Plan Expired"}
            </p>
          )}
          <div className="absolute top-full left-1/2 -translate-x-1/2 border-6 border-transparent border-t-census-ink" />
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Skeleton Loading View
// ============================================================================

function DashboardLoadingSkeleton() {
  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      <div className="flex items-center justify-between">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-9 w-28" />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <Card key={i} className="p-5">
            <Skeleton className="h-3 w-20 mb-3" />
            <Skeleton className="h-8 w-16 mb-2" />
            <Skeleton className="h-3 w-24" />
          </Card>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="h-80 p-6">
          <Skeleton className="h-full w-full rounded-xl" />
        </Card>
        <Card className="h-80 p-6">
          <Skeleton className="h-full w-full rounded-xl" />
        </Card>
      </div>
    </div>
  );
}

// ============================================================================
// Main Page Component
// ============================================================================

export default function AdminDashboardPage() {
  const { data: metrics, isLoading, error, refetch, isRefetching, dataUpdatedAt, isUsingFallback, sectionLoading, reconciledFields } = useBiDashboardWithFallback();
  const [activeTab, setActiveTab] = useState("overview");
  const [revenueBreakdownPeriod, setRevenueBreakdownPeriod] = useState<"daily" | "weekly" | "monthly">("monthly");

  // Student Directory State
  const [directorySearch, setDirectorySearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [dirPage, setDirPage] = useState(1);
  const [dirPageSize, setDirPageSize] = useState(15);
  const [dirFilters, setDirFilters] = useState<Record<string, any>>({});

  const { data: directoryData, isLoading: dirLoading } = useBiUserDirectory(
    { q: debouncedSearch, ...dirFilters },
    dirPage,
    dirPageSize,
    // Only fetch the student directory while its tab is open — it used to
    // fire on every dashboard load, adding an unneeded request to first paint.
    { enabled: activeTab === "directory" }
  );

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(directorySearch);
      setDirPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [directorySearch]);

  const handleRefresh = useCallback(() => {
    refetch();
    toast.success("Dashboard metrics refreshed");
  }, [refetch]);

  const handleFilterChange = useCallback((key: string, value: string) => {
    setDirFilters((prev) => {
      const next = { ...prev };
      if (value && value !== "all") next[key] = value;
      else delete next[key];
      return next;
    });
    setDirPage(1);
  }, []);

  const handleExportCsv = useCallback(() => {
    if (directoryData && directoryData.data) {
      exportStudentCsv(directoryData.data, `student-directory-${new Date().toISOString().slice(0, 10)}.csv`);
      toast.success("Student directory exported to CSV");
    }
  }, [directoryData]);

  const handleResetFilters = useCallback(() => {
    setDirFilters({});
    setDirectorySearch("");
    setDebouncedSearch("");
    setDirPage(1);
  }, []);

  const formattedUpdatedAt = useMemo(() => {
    return dataUpdatedAt ? new Date(dataUpdatedAt).toLocaleTimeString() : null;
  }, [dataUpdatedAt]);

  // Block on the full-page skeleton ONLY while the fast path (the single
  // combined /admin/bi/dashboard/all request) is in flight with no data yet.
  // In fallback mode `metrics` is truthy (assembled from resolved sections),
  // so we render the page and let each section show its own per-section
  // skeleton via `sectionLoading` — this is the progressive rendering the
  // page was built for, instead of waiting for all 8 fallback queries.
  if (isLoading && !metrics) return <DashboardLoadingSkeleton />;

  // In fallback mode `metrics` is assembled truthy (EMPTY defaults) even when
  // every section failed, so check for REAL data — otherwise the all-failed
  // case would render a page of zeros instead of the error screen below.
  // Also require `!isLoading`: in fallback mode `error` is the FIRST section
  // to settle with an error while others are still in flight — showing the
  // error screen before everything settles would flash and then vanish if a
  // later section resolves. Defer the decision until all sections settle.
  const hasAnyRealData =
    !!metrics &&
    ((metrics.summary?.total_users ?? 0) > 0 ||
      (metrics.summary?.total_exams ?? 0) > 0 ||
      (metrics.summary?.total_attempts ?? 0) > 0 ||
      (metrics.summary?.total_questions ?? 0) > 0 ||
      (metrics.revenue?.lifetime_revenue ?? 0) > 0 ||
      (metrics.top_exams?.length ?? 0) > 0 ||
      (metrics.top_categories?.length ?? 0) > 0 ||
      (metrics.top_departments?.length ?? 0) > 0 ||
      (metrics.marketing?.length ?? 0) > 0 ||
      (metrics.user_distribution?.by_department?.length ?? 0) > 0 ||
      (metrics.user_distribution?.by_university?.length ?? 0) > 0 ||
      (metrics.user_distribution?.user_growth?.length ?? 0) > 0 ||
      (metrics.university_statistics?.by_relation?.length ?? 0) > 0 ||
      (metrics.university_statistics?.by_string?.length ?? 0) > 0);

  if (error && !hasAnyRealData && !isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4 bg-white rounded-2xl border border-stone-200 p-8 shadow-xs">
        <div className="p-4 bg-red-50 rounded-full">
          <AlertTriangle className="h-8 w-8 text-red-500" />
        </div>
        <p className="text-census-ink font-extrabold text-lg">Unable to load dashboard data</p>
        <p className="text-[#78716C] text-sm max-w-md text-center">
          {error.message || "An unexpected error occurred while fetching metrics."}
        </p>
        <Button onClick={handleRefresh} variant="outline" size="sm" className="rounded-lg font-semibold">
          <RefreshCw className="h-4 w-4 mr-2" />
          Retry Request
        </Button>
      </div>
    );
  }

  const metricsData = (metrics || {}) as any;
  const summary = metricsData.summary || {};
  const top_exams = metricsData.top_exams || [];
  const top_categories = metricsData.top_categories || [];
  const top_departments = metricsData.top_departments || [];
  const user_distribution = metricsData.user_distribution || {};
  const university_statistics = metricsData.university_statistics || {};
  const revenue = metricsData.revenue || { revenue_by_plan: [] };
  const marketing = metricsData.marketing || [];

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto pb-10">
      {/* HEADER BAR */}
      <div className="px-1">
        <SectionHeader
          icon={BarChart3}
          iconClassName="bg-[#594fb6]/10 text-[#594fb6]"
          title={<h1 className="text-3xl font-bold tracking-tight text-census-ink">Executive Dashboard</h1>}
          description="Real-time analytics across students, exams, revenue, and platform operations."
          action={
            <div className="flex items-center gap-3">
              {formattedUpdatedAt && !isUsingFallback && (
                <span className="text-xs text-[#A8A29E] flex items-center gap-1.5 bg-stone-100/60 px-3 py-1.5 rounded-lg border border-stone-200/70">
                  <Clock className="h-3.5 w-3.5 text-[#A8A29E]" /> Updated {formattedUpdatedAt}
                </span>
              )}
              {isUsingFallback && sectionLoading && (
                <span className="text-xs text-amber-600 flex items-center gap-1.5 bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-200 font-medium">
                  <Activity className="h-3.5 w-3.5 text-amber-500" />
                  {Object.values(sectionLoading).some(Boolean) ? "Loading sections…" : "Per-section endpoints"}
                </span>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                disabled={isRefetching}
                className="border-stone-200 text-[#44403C] bg-white h-9 px-4 rounded-xl font-semibold hover:bg-stone-100/60 shadow-2xs"
              >
                <RefreshCw className={cn("h-4 w-4 mr-2 text-[#594fb6]", isRefetching && "animate-spin")} />
                Refresh Data
              </Button>
            </div>
          }
        />
      </div>

      {/* SYSTEM OVERVIEW KPI CARDS */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-[#594fb6]" />
            <h2 className="text-xs font-bold text-[#A8A29E] uppercase tracking-widest">
              Core Platform Metrics
            </h2>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-7 gap-4">
          {isUsingFallback && sectionLoading?.summary ? (
            Array.from({ length: 7 }).map((_, i) => (
              <Card key={i} className="p-5 border-stone-200">
                <Skeleton className="h-3 w-20 mb-3" />
                <Skeleton className="h-8 w-16 mb-2" />
                <Skeleton className="h-3 w-24" />
              </Card>
            ))
          ) : (
            <>
          <StatMetricCard
            title="Total Users"
            value={formatCompactNumber(summary?.total_users)}
            icon={Users}
            color="purple"
            subtitle={`${formatCompactNumber(summary?.monthly_new_users)} this mo`}
          />
          <StatMetricCard
            title="Total Exams"
            value={formatCompactNumber(summary?.total_exams)}
            icon={FileText}
            subtitle={`${summary?.active_exams ?? 0} active`}
            color="blue"
          />
          <StatMetricCard
            title="Exam Attempts"
            value={formatCompactNumber(summary?.total_attempts)}
            icon={ClipboardCheck}
            subtitle={`${summary?.completion_rate ?? 0}% completed`}
            color="emerald"
          />
          <StatMetricCard
            title="Premium Students"
            value={formatCompactNumber(summary?.premium_users)}
            icon={Crown}
            subtitle={`${summary?.premium_conversion_rate ?? 0}% conversion`}
            color="amber"
          />
          <StatMetricCard
            title="Approved Payments"
            value={formatCompactNumber(revenue?.paying_subscribers)}
            icon={CheckCircle2}
            subtitle={`${formatCurrency(revenue?.lifetime_revenue)} total`}
            color="cyan"
          />
          <StatMetricCard
            title="Total Questions"
            value={formatCompactNumber(summary?.total_questions)}
            icon={FileQuestion}
            subtitle={`${summary?.pending_questions ?? 0} pending`}
            color="violet"
          />
          <StatMetricCard
            title="Total Revenue"
            value={formatCurrency((summary?.total_revenue || 0) + (summary?.pending_revenue || 0))}
            icon={DollarSign}
            subtitle={summary?.pending_revenue > 0
              ? `${formatCurrency(summary.total_revenue)} cleared, ${formatCurrency(summary.pending_revenue)} pending`
              : "100% cleared"}
            color="green"
            reconciled={reconciledFields?.pending_revenue ? "Pending Revenue" : false}
          />
          </>
          )}
        </div>
      </div>

      {/* INTERACTIVE TABS SECTION */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="bg-white border border-stone-200 rounded-xl p-1 shadow-xs overflow-x-auto">
          <TabsTrigger
            value="overview"
            className="rounded-lg data-[state=active]:bg-[#594fb6] data-[state=active]:text-white text-[#57534E] font-semibold text-xs px-4 py-2"
          >
            <BookOpen className="h-3.5 w-3.5 mr-1.5" /> Exam Intelligence
          </TabsTrigger>
          <TabsTrigger
            value="students"
            className="rounded-lg data-[state=active]:bg-[#594fb6] data-[state=active]:text-white text-[#57534E] font-semibold text-xs px-4 py-2"
          >
            <GraduationCap className="h-3.5 w-3.5 mr-1.5" /> Student & Academic Analytics
          </TabsTrigger>
          <TabsTrigger
            value="revenue"
            className="rounded-lg data-[state=active]:bg-[#594fb6] data-[state=active]:text-white text-[#57534E] font-semibold text-xs px-4 py-2"
          >
            <DollarSign className="h-3.5 w-3.5 mr-1.5" /> Revenue & Subscriptions
          </TabsTrigger>
          <TabsTrigger
            value="marketing"
            className="rounded-lg data-[state=active]:bg-[#594fb6] data-[state=active]:text-white text-[#57534E] font-semibold text-xs px-4 py-2"
          >
            <TrendingUp className="h-3.5 w-3.5 mr-1.5" /> Marketing Channels
          </TabsTrigger>
          <TabsTrigger
            value="directory"
            className="rounded-lg data-[state=active]:bg-[#594fb6] data-[state=active]:text-white text-[#57534E] font-semibold text-xs px-4 py-2"
          >
            <Users className="h-3.5 w-3.5 mr-1.5" /> Student Directory
          </TabsTrigger>
        </TabsList>

        {/* ─────── TAB 1: EXAM INTELLIGENCE ─────── */}
        <TabsContent value="overview" className="space-y-6 mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="border-stone-200 shadow-xs">
              <CardHeader className="pb-3 border-b border-stone-200/70">
                <CardTitle className="flex items-center gap-2 text-base font-bold text-census-ink">
                  <Trophy className="h-5 w-5 text-[#594fb6]" /> Top Popular Exams by Attempts
                </CardTitle>
                <CardDescription className="text-xs">
                  Highest engaged examinations taken by students across all categories
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4">
                {isUsingFallback && sectionLoading?.topExams ? (
                  <div className="h-[300px] flex items-center justify-center">
                    <Skeleton className="h-full w-full rounded-xl" />
                  </div>
                ) : (
                <HorizontalBarChart
                  data={(top_exams || []).map((e: any) => ({
                    exam: e.exam_title,
                    attempts: e.total_attempts,
                  }))}
                  xKey="exam"
                  yKey="attempts"
                  height={300}
                />
                )}
              </CardContent>
            </Card>

            <Card className="border-stone-200 shadow-xs">
              <CardHeader className="pb-3 border-b border-stone-200/70">
                <CardTitle className="flex items-center gap-2 text-base font-bold text-census-ink">
                  <PieChart className="h-5 w-5 text-[#594fb6]" /> Category Share Distribution
                </CardTitle>
                <CardDescription className="text-xs">
                  Share of student attempts across different subject domains
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4">
                {isUsingFallback && sectionLoading?.topCategories ? (
                  <div className="h-48 flex items-center justify-center">
                    <Skeleton className="h-full w-full rounded-xl" />
                  </div>
                ) : (
                <PieDonutChart
                  data={(top_categories || []).map((c: any) => ({
                    name: c.name,
                    value: c.total_attempts,
                  }))}
                  labelKey="name"
                  valueKey="value"
                  size={190}
                />
                )}
              </CardContent>
            </Card>
          </div>

          <Card className="border-stone-200 shadow-xs">
            <CardHeader className="pb-3 border-b border-stone-200/70">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-census-ink">
                <Layers className="h-5 w-5 text-[#594fb6]" /> Category Performance Matrix
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-stone-100/60/60">
                    <TableRow className="hover:bg-transparent border-b-stone-200/70">
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4">
                        Category Name
                      </TableHead>
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4">
                        Exams Count
                      </TableHead>
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4">
                        Total Attempts
                      </TableHead>
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4">
                        Unique Students
                      </TableHead>
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4">
                        Relative Engagement
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {!top_categories?.length ? (
                      <TableRow>
                        <TableCell colSpan={5} className="h-32 text-center text-[#A8A29E]">
                          No category metrics available
                        </TableCell>
                      </TableRow>
                    ) : (
                      top_categories.map((cat: any, idx: number) => {
                        const maxAttempts = Math.max(
                          ...top_categories.map((c: any) => c.total_attempts),
                          1
                        );
                        return (
                          <TableRow key={cat.id} className="hover:bg-stone-100/60 transition-colors">
                            <TableCell className="py-3 px-4 font-semibold text-census-ink text-sm">
                              {cat.name}
                            </TableCell>
                            <TableCell className="py-3 px-4 font-medium text-[#44403C]">
                              {cat.total_exams}
                            </TableCell>
                            <TableCell className="py-3 px-4 font-extrabold text-census-ink">
                              {formatCompactNumber(cat.total_attempts)}
                            </TableCell>
                            <TableCell className="py-3 px-4 font-medium text-[#57534E]">
                              {formatCompactNumber(cat.unique_students)}
                            </TableCell>
                            <TableCell className="py-3 px-4">
                              <div className="w-36 bg-stone-200/60 rounded-full h-2 overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all duration-300"
                                  style={{
                                    width: `${(cat.total_attempts / maxAttempts) * 100}%`,
                                    backgroundColor: CHART_PALETTE[idx % CHART_PALETTE.length],
                                  }}
                                />
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─────── TAB 2: STUDENT & ACADEMIC ANALYTICS ─────── */}
        <TabsContent value="students" className="space-y-6 mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="border-stone-200 shadow-xs">
              <CardHeader className="pb-3 border-b border-stone-200/70">
                <CardTitle className="flex items-center gap-2 text-base font-bold text-census-ink">
                  <TrendingUp className="h-5 w-5 text-[#594fb6]" /> User Growth Trajectory (Last 6 Months)
                </CardTitle>
                <CardDescription className="text-xs">
                  Monthly new registered students joining the platform
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4">
                {isUsingFallback && sectionLoading?.userDistribution ? (
                  <div className="h-[240px] flex items-center justify-center">
                    <Skeleton className="h-full w-full rounded-xl" />
                  </div>
                ) : (
                <VerticalBarChart
                  data={user_distribution?.user_growth || []}
                  xKey="label"
                  yKey="count"
                  height={240}
                />
                )}
              </CardContent>
            </Card>

            <Card className="border-stone-200 shadow-xs">
              <CardHeader className="pb-3 border-b border-stone-200/70">
                <CardTitle className="flex items-center gap-2 text-base font-bold text-census-ink">
                  <GraduationCap className="h-5 w-5 text-[#594fb6]" /> Top Academic Departments
                </CardTitle>
                <CardDescription className="text-xs">
                  Departments with the highest number of enrolled students
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4">
                {isUsingFallback && sectionLoading?.topDepartments ? (
                  <div className="h-[300px] flex items-center justify-center">
                    <Skeleton className="h-full w-full rounded-xl" />
                  </div>
                ) : (
                <HorizontalBarChart
                  data={(top_departments || []).map((d: any) => ({
                    dept: d.department,
                    students: d.total_students,
                  }))}
                  xKey="dept"
                  yKey="students"
                  height={300}
                />
                )}
              </CardContent>
            </Card>
          </div>

          <Card className="border-stone-200 shadow-xs">
            <CardHeader className="pb-3 border-b border-stone-200/70">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-census-ink">
                <Building2 className="h-5 w-5 text-[#594fb6]" /> University Adoption Portfolio
              </CardTitle>
              <CardDescription className="text-xs">
                Key partner universities sorted by active user base
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {isUsingFallback && sectionLoading?.universityStats ? (
                <div className="col-span-full h-32 flex items-center justify-center">
                  <Skeleton className="h-full w-full rounded-xl" />
                </div>
              ) : (
                (university_statistics?.by_relation?.slice(0, 8) || []).map((uni: any, idx: number) => (
                  <div
                    key={uni.university_id || idx}
                    className="flex items-center justify-between p-3.5 rounded-xl bg-stone-100/60 border border-stone-200/70 hover:bg-stone-200/60/70 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={cn("p-2 rounded-lg shrink-0", CHIP_BG[idx % 8])}>
                        <Building2 className={cn("h-4 w-4", CHIP_TX[idx % 8])} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-census-ink truncate">{uni.name}</p>
                        <p className="text-[10px] text-[#A8A29E]">
                          {uni.active_users} active · {uni.premium_users} premium
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 ml-2">
                      <p className="font-extrabold text-sm text-census-ink">
                        {formatCompactNumber(uni.total_users)}
                      </p>
                      <p className="text-[9px] text-[#A8A29E] uppercase tracking-widest">Students</p>
                    </div>
                  </div>
                ))
              )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─────── TAB 3: REVENUE & SUBSCRIPTIONS ─────── */}
        <TabsContent value="revenue" className="space-y-6 mt-0">            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <StatMetricCard
              title="MRR"
              value={formatCurrency(revenue?.current_mrr)}
              icon={DollarSign}
              subtitle={`Lifetime: ${formatCurrency(revenue?.lifetime_revenue)}`}
              color="green"
              reconciled={reconciledFields?.current_mrr ? "MRR" : false}
            />
            <StatMetricCard
              title="Active Subscribers"
              value={formatCompactNumber(revenue?.active_premium_subscribers)}
              icon={CheckCircle2}
              subtitle="Currently active subscriptions"
              color="emerald"
            />
            <StatMetricCard
              title="Premium Conversion"
              value={`${revenue?.conversion_rate ?? 0}%`}
              icon={Crown}
              subtitle="All enrolled students"
              color="amber"
            />
            <StatMetricCard
              title="Approved Payments"
              value={formatCompactNumber(revenue?.paying_subscribers)}
              icon={CheckCircle2}
              subtitle={`${formatCurrency(revenue?.lifetime_revenue)} total`}
              color="cyan"
            />
            <StatMetricCard
              title="Pending Revenue"
              value={formatCurrency(revenue?.pending_revenue)}
              icon={Clock}
              color="orange"
              reconciled={reconciledFields?.pending_revenue ? "Pending Revenue" : false}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="border-stone-200 shadow-xs">
              <CardHeader className="pb-3 border-b border-stone-200/70">
                <CardTitle className="flex items-center gap-2 text-base font-bold text-census-ink">
                  <BarChart3 className="h-5 w-5 text-[#594fb6]" /> Revenue Breakdown
                </CardTitle>
                <CardDescription className="text-xs">
                  Approved payment revenue over selected time period
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4">
                {/* Period Toggle */}
                <div className="flex items-center gap-1 mb-4 bg-stone-200/60/80 rounded-lg p-0.5 w-fit">
                  {(["daily", "weekly", "monthly"] as const).map((period) => (
                    <button
                      key={period}
                      onClick={() => setRevenueBreakdownPeriod(period)}
                      className={`px-3.5 py-1.5 text-xs font-bold rounded-md transition-all duration-150 ${
                        revenueBreakdownPeriod === period
                          ? "bg-white text-census-ink shadow-xs"
                          : "text-[#78716C] hover:text-[#44403C]"
                      }`}
                    >
                      {period === "daily" ? "Daily" : period === "weekly" ? "Weekly" : "Monthly"}
                    </button>
                  ))}
                </div>

                {/* Dynamic Chart */}
                <VerticalBarChart
                  data={
                    revenueBreakdownPeriod === "daily"
                      ? (revenue?.daily_revenue || []).slice(-30)
                      : revenueBreakdownPeriod === "weekly"
                        ? (revenue?.weekly_revenue || []).slice(-12)
                        : (revenue?.monthly_revenue || []).slice(-12)
                  }
                  xKey="label"
                  yKey="revenue"
                  height={250}
                />

                {/* Legend / Summary */}
                <div className="flex items-center justify-between mt-3 pt-3 border-t border-stone-200/70">
                  <span className="text-[10px] font-medium text-[#A8A29E] uppercase tracking-wider">
                    {revenueBreakdownPeriod === "daily"
                      ? "Last 30 days"
                      : revenueBreakdownPeriod === "weekly"
                        ? "Last 12 weeks"
                        : "Last 12 months"}
                  </span>
                  <span className="text-xs font-bold text-[#44403C]">
                    Total: {formatCurrency(
                      (revenueBreakdownPeriod === "daily"
                        ? (revenue?.daily_revenue || []).reduce((s: number, d: { revenue: number }) => s + d.revenue, 0)
                        : revenueBreakdownPeriod === "weekly"
                          ? (revenue?.weekly_revenue || []).reduce((s: number, w: { revenue: number }) => s + w.revenue, 0)
                          : (revenue?.monthly_revenue || []).reduce((s: number, m: { revenue: number }) => s + m.revenue, 0)
                      )
                    )}
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card className="border-stone-200 shadow-xs">
              <CardHeader className="pb-3 border-b border-stone-200/70">
                <CardTitle className="flex items-center gap-2 text-base font-bold text-census-ink">
                  <PieChart className="h-5 w-5 text-[#594fb6]" /> Revenue Breakdown by Plan
                </CardTitle>
                <CardDescription className="text-xs">
                  Distribution of revenue across subscription tiers
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4">
                {revenue?.revenue_by_plan?.length ? (
                  <PieDonutChart
                    data={revenue.revenue_by_plan.map((p: any) => ({
                      name: p.plan_name,
                      value: p.total,
                    }))}
                    labelKey="name"
                    valueKey="value"
                    size={190}
                  />
                ) : (
                  <div className="flex items-center justify-center h-48 text-sm text-[#A8A29E]">
                    No plan revenue metrics available
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ─────── TAB 4: MARKETING CHANNELS ─────── */}
        <TabsContent value="marketing" className="space-y-6 mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="border-stone-200 shadow-xs">
              <CardHeader className="pb-3 border-b border-stone-200/70">
                <CardTitle className="flex items-center gap-2 text-base font-bold text-census-ink">
                  <Globe className="h-5 w-5 text-[#594fb6]" /> Registration Acquisition Channels
                </CardTitle>
                <CardDescription className="text-xs">
                  User signups categorized by referral and campaign origin
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4">
                {marketing?.length && marketing.some((m: any) => m.total_users > 0) ? (
                  <PieDonutChart
                    data={marketing.map((m: any) => ({
                      name: m.source,
                      value: m.total_users,
                    }))}
                    labelKey="name"
                    valueKey="value"
                    size={190}
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center h-48 text-sm text-[#A8A29E] gap-2">
                    <Globe className="h-8 w-8 text-[#D6D3D1]" />
                    <p>No campaign attribution sources tracked yet.</p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border-stone-200 shadow-xs">
              <CardHeader className="pb-3 border-b border-stone-200/70">
                <CardTitle className="flex items-center gap-2 text-base font-bold text-census-ink">
                  <TrendingUp className="h-5 w-5 text-[#594fb6]" /> Channel Conversion Efficiency
                </CardTitle>
                <CardDescription className="text-xs">
                  Free-to-Premium conversion rates by acquisition channel
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="space-y-3">
                  {marketing?.length ? (
                    marketing.map((m: any, idx: number) => (
                      <div
                        key={m.source || idx}
                        className="flex items-center justify-between p-3 rounded-xl bg-stone-100/60 border border-stone-200/70"
                      >
                        <div className="flex items-center gap-3">
                          <div className={cn("p-2 rounded-lg", CHIP_BG[idx % 6])}>
                            <Send className={cn("h-4 w-4", CHIP_TX[idx % 6])} />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-census-ink">{m.source}</p>
                            <p className="text-[10px] text-[#A8A29E]">{m.total_users} total signups</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4 text-right">
                          <div>
                            <p className="text-[10px] text-[#A8A29E] uppercase tracking-widest">Premium</p>
                            <p className="font-bold text-xs text-census-ink">{m.premium_users}</p>
                          </div>
                          <div className="w-px h-7 bg-stone-200" />
                          <div>
                            <p className="text-[10px] text-[#A8A29E] uppercase tracking-widest">Conversion</p>
                            <p className="font-extrabold text-xs text-emerald-600">{m.conversion_rate}%</p>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="flex items-center justify-center h-32 text-sm text-[#A8A29E]">
                      No channel attribution metrics available
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ─────── TAB 5: STUDENT DIRECTORY DATABASE ─────── */}
        <TabsContent value="directory" className="space-y-4 mt-0">
          {/* SEARCH & FILTERS BAR */}
          <div className="bg-white border border-stone-200 rounded-2xl shadow-xs p-3 flex flex-col lg:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A8A29E]" />
              <Input
                placeholder="Search students by name, email, or phone..."
                value={directorySearch}
                onChange={(e) => setDirectorySearch(e.target.value)}
                className="pl-10 h-10 border-transparent bg-stone-100/60 focus-visible:bg-white focus-visible:ring-1 focus-visible:ring-[#594fb6]/30 rounded-xl text-sm"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
              <Select
                value={dirFilters.subscription || "all"}
                onValueChange={(v) => handleFilterChange("subscription", v)}
              >
                <SelectTrigger className="h-10 w-[130px] border-stone-200/70 bg-stone-100/60 rounded-xl text-xs font-semibold">
                  <SelectValue placeholder="Subscription" />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  <SelectItem value="all">All Plans</SelectItem>
                  <SelectItem value="premium">Premium Only</SelectItem>
                  <SelectItem value="free">Free Only</SelectItem>
                </SelectContent>
              </Select>

              {(directorySearch || Object.keys(dirFilters).length > 0) && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-10 text-xs text-[#78716C] rounded-xl font-medium"
                  onClick={handleResetFilters}
                >
                  <Filter className="h-3.5 w-3.5 mr-1.5" /> Clear Filters
                </Button>
              )}

              <div className="h-6 w-px bg-stone-200 mx-1 hidden lg:block" />

              <PageSizeSelector
                value={dirPageSize}
                onChange={(v) => {
                  setDirPageSize(v);
                  setDirPage(1);
                }}
              />

              <Button
                variant="outline"
                size="sm"
                className="h-10 text-xs font-bold rounded-xl border-stone-200"
                onClick={handleExportCsv}
                disabled={!directoryData?.data?.length}
              >
                <DownloadCloud className="h-3.5 w-3.5 mr-1.5 text-[#594fb6]" /> Export CSV
              </Button>
            </div>
          </div>

          {/* STUDENT DIRECTORY TABLE */}
          <Card className="border-stone-200 shadow-xs overflow-hidden rounded-2xl">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-stone-100/60/60">
                  <TableRow className="hover:bg-transparent border-b-stone-200/70">
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3.5 px-4">
                      Student Info
                    </TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3.5 px-4">
                      Contact
                    </TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3.5 px-4 hidden md:table-cell">
                      Telegram
                    </TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3.5 px-4">
                      Department
                    </TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3.5 px-4 hidden md:table-cell">
                      University
                    </TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3.5 px-4">
                      Plan Status
                    </TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3.5 px-4">
                      Registered
                    </TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3.5 px-4">
                      Last Activity
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {dirLoading ? (
                    Array.from({ length: 6 }).map((_, i) => (
                      <TableRow key={i}>
                        {Array.from({ length: 8 }).map((_, j) => {
                          const isHiddenMobile = j === 2 || j === 4;
                          return (
                            <TableCell key={j} className={cn("py-3 px-4", isHiddenMobile && "hidden md:table-cell")}>
                              <Skeleton className="h-5 w-full rounded-md" />
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    ))
                  ) : !directoryData?.data?.length ? (
                    <TableRow>
                      <TableCell colSpan={8} className="h-48 text-center">
                        <div className="flex flex-col items-center gap-2">
                          <Users className="h-8 w-8 text-[#D6D3D1]" />
                          <p className="text-census-ink font-bold text-sm">No students match your query</p>
                          <p className="text-[#A8A29E] text-xs">
                            Try broadening your search term or clearing filters.
                          </p>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    directoryData.data.map((student: UserDirectoryItem) => (
                      <TableRow key={student.id} className="hover:bg-stone-100/60 transition-colors">
                        <TableCell className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <Avatar className="h-9 w-9 border border-stone-200/70">
                              <AvatarFallback className="bg-[#594fb6]/10 text-[#594fb6] font-bold text-xs">
                                {student.name?.charAt(0)?.toUpperCase() || "?"}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="font-semibold text-census-ink text-sm truncate">
                                {safeRender(student.name)}
                              </p>
                              <p className="text-[11px] text-[#A8A29E] truncate">{student.email}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-3.5 px-4">
                          {student.phone ? (
                            <span className="flex items-center gap-1.5 text-xs text-[#57534E]">
                              <Phone className="h-3 w-3 text-[#A8A29E] shrink-0" />
                              {student.phone}
                            </span>
                          ) : (
                            <span className="text-xs text-[#A8A29E]">—</span>
                          )}
                        </TableCell>
                        <TableCell className="py-3.5 px-4 hidden md:table-cell">
                          {student.telegram_username ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 bg-sky-50 border border-sky-100 rounded-lg px-2.5 py-1">
                              <Send className="h-3 w-3 text-sky-500 shrink-0" />
                              @{student.telegram_username}
                            </span>
                          ) : student.telegram_id ? (
                            <span className="text-xs text-[#78716C]">
                              ID: {student.telegram_id}
                            </span>
                          ) : (
                            <span className="text-xs text-[#A8A29E]">—</span>
                          )}
                        </TableCell>
                        <TableCell className="py-3.5 px-4 text-xs font-medium text-[#44403C]">
                          {safeRender(student.department_name || student.department) || (
                            <span className="text-[#A8A29E]">—</span>
                          )}
                        </TableCell>
                        <TableCell className="py-3.5 px-4 text-xs font-medium text-[#44403C] truncate max-w-[140px] hidden md:table-cell">
                          {safeRender(student.university_name || student.university) || (
                            <span className="text-[#A8A29E]">—</span>
                          )}
                        </TableCell>
                        <TableCell className="py-3.5 px-4">
                          <SubscriptionStatusBadge student={student} />
                        </TableCell>
                        <TableCell className="py-3.5 px-4 text-xs text-[#78716C]">
                          {student.registration_date
                            ? new Date(student.registration_date).toLocaleDateString()
                            : "—"}
                        </TableCell>
                        <TableCell className="py-3.5 px-4 text-xs text-[#78716C]">
                          {student.last_attempt_at
                            ? new Date(student.last_attempt_at).toLocaleDateString()
                            : "Never"}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            {directoryData?.meta && directoryData.meta.last_page > 1 && (
              <div className="p-4 border-t border-stone-200/70 bg-white">
                <Pagination
                  currentPage={dirPage}
                  totalPages={directoryData.meta.last_page}
                  totalItems={directoryData.meta.total}
                  pageSize={directoryData.meta.per_page}
                  onPageChange={setDirPage}
                  className="justify-center sm:justify-between"
                />
              </div>
            )}
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
