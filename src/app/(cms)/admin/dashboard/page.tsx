"use client";

import React, { useState, useCallback, useEffect, memo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Users, FileText, FileQuestion, ClipboardCheck, Crown, TrendingUp,
  BarChart3, RefreshCw, Calendar, DollarSign,
  GraduationCap, Building2, Globe, Send, ArrowUpRight, ArrowDownRight,
  AlertTriangle, Search, Filter, Trophy,
  Activity, Clock, CheckCircle2, Layers, Phone, PieChart,
  DownloadCloud,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { safeRender } from "@/lib/utils/safe-render";
import { useBiAllMetrics, useBiUserDirectory } from "@/lib/hooks/use-bi-dashboard";
import type { UserDirectoryItem } from "@/lib/hooks/use-bi-dashboard";
import { Pagination, PageSizeSelector } from "@/components/ui/pagination";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";

// ─── Chart Colors ───────────────────────────────────────
const CHART_COLORS = [
  "#594fb6", "#3B82F6", "#10B981", "#F59E0B", "#EF4444",
  "#8B5CF6", "#EC4899", "#14B8A6", "#F97316", "#6366F1",
  "#84CC16", "#06B6D4", "#D946EF", "#0EA5E9", "#22C55E",
];

const STAT_COLORS: Record<string, { bg: string; text: string }> = {
  purple: { bg: "bg-purple-500/10", text: "text-purple-600" },
  blue: { bg: "bg-blue-500/10", text: "text-blue-600" },
  green: { bg: "bg-green-500/10", text: "text-green-600" },
  emerald: { bg: "bg-emerald-500/10", text: "text-emerald-600" },
  amber: { bg: "bg-amber-500/10", text: "text-amber-600" },
  violet: { bg: "bg-violet-500/10", text: "text-violet-600" },
  orange: { bg: "bg-orange-500/10", text: "text-orange-600" },
  rose: { bg: "bg-rose-500/10", text: "text-rose-600" },
  cyan: { bg: "bg-cyan-500/10", text: "text-cyan-600" },
};

const CHIP_BG = ["bg-purple-50", "bg-blue-50", "bg-emerald-50", "bg-amber-50", "bg-violet-50", "bg-rose-50", "bg-cyan-50", "bg-orange-50"];
const CHIP_TX = ["text-purple-600", "text-blue-600", "text-emerald-600", "text-amber-600", "text-violet-600", "text-rose-600", "text-cyan-600", "text-orange-600"];

const fmtCurr = (v: number | undefined | null): string =>
  new Intl.NumberFormat("en-ET", { style: "currency", currency: "ETB", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(v ?? 0);

const fmtNum = (n: number | undefined | null): string => {
  if (n == null) return "0";
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return n.toLocaleString();
};

// ─── Loading ────────────────────────────────────────────
function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <Card key={i}><CardContent className="p-5"><Skeleton className="h-3 w-20 mb-3" /><Skeleton className="h-8 w-16 mb-2" /><Skeleton className="h-3 w-12" /></CardContent></Card>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="h-80"><CardContent className="p-6"><Skeleton className="h-full w-full rounded-xl" /></CardContent></Card>
        <Card className="h-80"><CardContent className="p-6"><Skeleton className="h-full w-full rounded-xl" /></CardContent></Card>
      </div>
    </div>
  );
}

function DashboardError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center h-96 gap-4">
      <div className="p-4 bg-red-50 rounded-full"><AlertTriangle className="h-8 w-8 text-red-400" /></div>
      <p className="text-slate-900 font-bold">Failed to load dashboard</p>
      <p className="text-slate-500 text-sm max-w-md text-center">{message}</p>
      <Button onClick={onRetry} variant="outline" size="sm"><RefreshCw className="h-4 w-4 mr-2" />Retry</Button>
    </div>
  );
}

// ─── Stat Card ──────────────────────────────────────────
const StatCard = memo(({ title, value, icon: Icon, change, subtitle, color = "blue" }: {
  title: string; value: string | number; icon: any; change?: number; subtitle?: string; color?: string;
}) => {
  const c = STAT_COLORS[color] || STAT_COLORS.blue;
  const pos = change !== undefined && change > 0;
  const neg = change !== undefined && change < 0;
  return (
    <Card className="group hover:shadow-md transition-all duration-200">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-1.5">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{title}</p>
            <p className="text-2xl font-extrabold text-slate-900">{value}</p>
            {change !== undefined && (
              <div className="flex items-center gap-1 text-xs">
                {pos ? <ArrowUpRight className="h-3 w-3 text-emerald-600" /> : neg ? <ArrowDownRight className="h-3 w-3 text-red-600" /> : null}
                <span className={pos ? "text-emerald-600 font-semibold" : neg ? "text-red-600 font-semibold" : "text-slate-400"}>
                  {pos ? "+" : ""}{change}%
                </span>
                {subtitle && <span className="text-slate-400 ml-1">{subtitle}</span>}
              </div>
            )}
            {subtitle && change === undefined && <p className="text-xs text-slate-400">{subtitle}</p>}
          </div>
          <div className={cn("p-2.5 rounded-xl shrink-0 transition-transform duration-200 group-hover:scale-110", c.bg, c.text)}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
});
StatCard.displayName = "StatCard";

// ─── Bar Chart ──────────────────────────────────────────
function SimpleBarChart({ data, xKey, yKey, height = 250 }: { data: any[]; xKey: string; yKey: string; height?: number }) {
  if (!data?.length) return <div className="flex items-center justify-center h-48 text-sm text-slate-400">No data</div>;
  const max = Math.max(...data.map(d => d[yKey] || 0), 1);
  return (
    <div style={{ height }} className="w-full">
      <div className="flex items-end gap-1.5 h-full pb-1">
        {data.map((item, i) => {
          const pct = ((item[yKey] || 0) / max) * 100;
          return (
            <div key={i} className="flex-1 flex flex-col items-center gap-1 min-w-0 group">
              <span className="text-[10px] font-bold text-slate-700 opacity-0 group-hover:opacity-100 transition-opacity">{fmtNum(item[yKey])}</span>
              <div className="w-full rounded-t-md transition-all duration-300 hover:opacity-80 cursor-pointer"
                style={{ height: `${Math.max(pct, 0.5)}%`, backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}
                title={`${item[xKey]}: ${item[yKey]}`} />
              <span className="text-[9px] text-slate-500 truncate w-full text-center leading-tight">{item[xKey]}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function HorizontalBarChart({ data, xKey, yKey, height = 200 }: { data: any[]; xKey: string; yKey: string; height?: number }) {
  if (!data?.length) return <div className="flex items-center justify-center h-48 text-sm text-slate-400">No data</div>;
  const max = Math.max(...data.map(d => d[yKey] || 0), 1);
  return (
    <div style={{ height }} className="w-full space-y-2 overflow-y-auto">
      {data.slice(0, 10).map((item, i) => {
        const pct = ((item[yKey] || 0) / max) * 100;
        return (
          <div key={i} className="flex items-center gap-2 group">
            <span className="text-[10px] text-slate-500 w-20 truncate text-right shrink-0">{item[xKey]}</span>
            <div className="flex-1 bg-slate-100 rounded-full h-5 overflow-hidden">
              <div className="h-full rounded-full transition-all duration-500 flex items-center justify-end pr-2"
                style={{ width: `${Math.max(pct, 2)}%`, backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}>
                <span className="text-[9px] text-white font-bold drop-shadow-sm">{item[yKey]}</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function SimplePieChart({ data, labelKey, valueKey, size = 160 }: { data: any[]; labelKey: string; valueKey: string; size?: number }) {
  if (!data?.length) return <div className="flex items-center justify-center h-40 text-sm text-slate-400">No data</div>;
  const total = data.reduce((s, d) => s + (d[valueKey] || 0), 0) || 1;
  const cx = size / 2, cy = size / 2, r = size / 2 - 10;
  let cum = 0;
  const slices = data.map((d, i) => {
    const pct = (d[valueKey] || 0) / total;
    const sa = cum * 360; cum += pct;
    return { ...d, pct, sa, ea: cum * 360, color: CHART_COLORS[i % CHART_COLORS.length] };
  });
  const p2c = (a: number) => { const rad = ((a - 90) * Math.PI) / 180; return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) }; };
  return (
    <div className="flex items-center gap-4 justify-center">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {slices.map((s, i) => {
          if (s.pct >= 1) return <circle key={i} cx={cx} cy={cy} r={r} fill={s.color} />;
          const st = p2c(s.sa), en = p2c(s.ea); const la = s.pct > 0.5 ? 1 : 0;
          return <path key={i} d={`M ${cx} ${cy} L ${st.x} ${st.y} A ${r} ${r} 0 ${la} 1 ${en.x} ${en.y} Z`} fill={s.color} stroke="white" strokeWidth={1} />;
        })}
        <circle cx={cx} cy={cy} r={r * 0.55} fill="white" />
      </svg>
      <div className="space-y-1.5">
        {slices.slice(0, 5).map((s, i) => (
          <div key={i} className="flex items-center gap-2 text-xs">
            <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
            <span className="text-slate-600 truncate max-w-[100px]">{s[labelKey]}</span>
            <span className="font-bold text-slate-900">{Math.round(s.pct * 100)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── CSV Export ─────────────────────────────────────────
function exportCsv(data: UserDirectoryItem[], name = "students.csv") {
  if (!data?.length) return;
  const rows = data.map(s => [
    `"${s.name}"`, `"${s.email}"`, `"${s.phone || ""}"`,
    `"${s.department_name || s.department || ""}"`,
    `"${s.university_name || s.university || ""}"`, s.subscription_status,
    s.subscription_plan_name || "",
    s.subscription_start_date ? new Date(s.subscription_start_date).toLocaleDateString() : "",
    s.subscription_expiry_date ? new Date(s.subscription_expiry_date).toLocaleDateString() : "",
    s.subscription_days_left != null ? String(s.subscription_days_left) : "",
    s.registration_date ? new Date(s.registration_date).toLocaleDateString() : "",
    s.last_attempt_at ? new Date(s.last_attempt_at).toLocaleDateString() : "", s.total_attempts,
    s.exam_preferences?.map(p => p.category_name).join("; ") || "",
  ]);
  const csv = [["Name","Email","Phone","Department","University","Status","Plan","Start Date","Expiry Date","Days Left","Registered","Last Activity","Attempts","Exam Preferences"].join(","), ...rows.map(r => r.join(","))].join("\n");
  const b = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const u = URL.createObjectURL(b); const a = document.createElement("a"); a.href = u; a.download = name; a.click(); URL.revokeObjectURL(u);
}

// ─── Subscription Badge Helper ─────────────────────────
function SubscriptionCell({ s }: { s: UserDirectoryItem }) {
  if (s.subscription_status !== "premium") {
    return <Badge variant="outline" className="text-slate-500 text-[10px]">Free</Badge>;
  }

  const daysLeft = s.subscription_days_left;
  const isExpiring = daysLeft != null && daysLeft <= 30;
  const isExpired = daysLeft != null && daysLeft <= 0;

  return (
    <div className="group relative">
      <Badge className={cn(
        "font-medium text-[10px] cursor-help",
        isExpired ? "bg-red-50 text-red-700 border-red-100" :
        isExpiring ? "bg-orange-50 text-orange-700 border-orange-100" :
        "bg-amber-50 text-amber-700 border-amber-100"
      )}>
        <Crown className="h-2.5 w-2.5 mr-1" />
        {s.subscription_plan_name || "Premium"}
        {daysLeft != null && (
          <span className="ml-1 font-bold">
            ({daysLeft > 0 ? `${daysLeft}d` : "Expired"})
          </span>
        )}
      </Badge>
      {/* Hover card - inline tooltip without external dependency */}
      <div className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-200">
        <div className="bg-white rounded-lg shadow-xl border border-slate-200 p-3 text-xs space-y-1">
          <p className="font-semibold text-slate-900">{s.subscription_plan_name || "Premium"} Plan</p>
          {s.subscription_start_date && (
            <p className="text-slate-500">Started: {new Date(s.subscription_start_date).toLocaleDateString()}</p>
          )}
          {s.subscription_expiry_date && (
            <p className="text-slate-500">Expires: {new Date(s.subscription_expiry_date).toLocaleDateString()}</p>
          )}
          {daysLeft != null && (
            <p className={cn("font-semibold", isExpired ? "text-red-600" : isExpiring ? "text-orange-600" : "text-emerald-600")}>
              {daysLeft > 0 ? `${daysLeft} days remaining` : "Expired"}
            </p>
          )}
          <div className="absolute top-full left-1/2 -translate-x-1/2 border-8 border-transparent border-t-white" />
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// PAGE
// ============================================================================
export default function BiDashboardPage() {
  const { data: metrics, isLoading, error, refetch, isRefetching, dataUpdatedAt } = useBiAllMetrics();
  const [activeTab, setActiveTab] = useState("overview");

  // Directory state
  const [dirSearch, setDirSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [dirPage, setDirPage] = useState(1);
  const [dirPageSize, setDirPageSize] = useState(15);
  const [dirFilters, setDirFilters] = useState<Record<string, any>>({});
  const { data: dirData, isLoading: dirLoading } = useBiUserDirectory(
    { q: debouncedSearch, ...dirFilters }, dirPage, dirPageSize,
  );

  // Type guard to ensure dirData has the correct structure
  const isPaginatedData = (data: any): data is { data: UserDirectoryItem[]; meta: { current_page: number; per_page: number; total: number; last_page: number } } => {
    return data && typeof data === 'object' && 'data' in data && 'meta' in data;
  };

  // Debounce
  useEffect(() => {
    const t = setTimeout(() => { setDebouncedSearch(dirSearch); setDirPage(1); }, 400);
    return () => clearTimeout(t);
  }, [dirSearch]);

  const handleRefresh = useCallback(() => { refetch(); toast.success("Dashboard refreshed"); }, [refetch]);
  const handleFilterChange = useCallback((k: string, v: string) => {
    setDirFilters(p => { const n = { ...p }; if (v && v !== "all") n[k] = v; else delete n[k]; return n; });
    setDirPage(1);
  }, []);
  const handleExport = useCallback(() => { if (dirData && isPaginatedData(dirData) && dirData.data) exportCsv(dirData.data, `students-${new Date().toISOString().slice(0, 10)}.csv`); }, [dirData]);
  const handleClear = useCallback(() => { setDirFilters({}); setDirSearch(""); setDebouncedSearch(""); setDirPage(1); }, []);

  if (isLoading) return <DashboardSkeleton />;
  if (error && !metrics) return <DashboardError message={error.message} onRetry={handleRefresh} />;
  if (!metrics) return <DashboardSkeleton />;

  const { summary, top_exams, top_categories, top_departments, user_distribution, university_statistics, revenue, marketing } = metrics;
  const updatedAt = dataUpdatedAt ? new Date(dataUpdatedAt).toLocaleTimeString() : null;

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-[#594fb6]" />
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Dashboard</h1>
          </div>

        </div>
        <div className="flex items-center gap-3">
          {updatedAt && <span className="text-xs text-slate-400 flex items-center gap-1"><Calendar className="h-3 w-3" /> {updatedAt}</span>}
          <Button variant="outline" size="sm" onClick={handleRefresh} disabled={isRefetching} className="border-slate-200 h-9 px-4 rounded-lg font-semibold">
            <RefreshCw className={cn("h-4 w-4 mr-2", isRefetching && "animate-spin")} /> Refresh
          </Button>
        </div>
      </div>

      {/* SECTION 1: SYSTEM OVERVIEW */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <Activity className="h-5 w-5 text-[#594fb6]" />
          <h2 className="text-lg font-extrabold text-slate-900">System Overview</h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          <StatCard title="Total Users" value={fmtNum(summary.total_users)} icon={Users} color="purple" />
          <StatCard title="Total Exams" value={fmtNum(summary.total_exams)} icon={FileText} subtitle={`${summary.active_exams} active`} color="blue" />
          <StatCard title="Total Attempts" value={fmtNum(summary.total_attempts)} icon={ClipboardCheck} subtitle={`${summary.completion_rate}% completed`} color="emerald" />
          <StatCard title="Premium Users" value={fmtNum(summary.premium_users)} icon={Crown} subtitle={`${summary.premium_conversion_rate}% conversion`} color="amber" />
          <StatCard title="Total Questions" value={fmtNum(summary.total_questions)} icon={FileQuestion} subtitle={`${summary.pending_questions} pending`} color="violet" />
          <StatCard title="Total Revenue" value={fmtCurr(summary.total_revenue)} icon={DollarSign} subtitle={summary.pending_revenue > 0 ? `${fmtCurr(summary.pending_revenue)} pending` : ''} color="green" />
        </div>
      </div>

      {/* TABS */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="bg-white border border-slate-200 rounded-xl p-1 shadow-sm overflow-x-auto">
          <TabsTrigger value="overview" className="rounded-lg data-[state=active]:bg-[#594fb6] data-[state=active]:text-white text-slate-600 font-semibold text-xs px-4 py-2">
            <Layers className="h-3.5 w-3.5 mr-1.5" /> Exam Intelligence
          </TabsTrigger>
          <TabsTrigger value="students" className="rounded-lg data-[state=active]:bg-[#594fb6] data-[state=active]:text-white text-slate-600 font-semibold text-xs px-4 py-2">
            <GraduationCap className="h-3.5 w-3.5 mr-1.5" /> Student Analytics
          </TabsTrigger>
          <TabsTrigger value="revenue" className="rounded-lg data-[state=active]:bg-[#594fb6] data-[state=active]:text-white text-slate-600 font-semibold text-xs px-4 py-2">
            <DollarSign className="h-3.5 w-3.5 mr-1.5" /> Revenue Intelligence
          </TabsTrigger>
          <TabsTrigger value="marketing" className="rounded-lg data-[state=active]:bg-[#594fb6] data-[state=active]:text-white text-slate-600 font-semibold text-xs px-4 py-2">
            <TrendingUp className="h-3.5 w-3.5 mr-1.5" /> Marketing
          </TabsTrigger>
          <TabsTrigger value="directory" className="rounded-lg data-[state=active]:bg-[#594fb6] data-[state=active]:text-white text-slate-600 font-semibold text-xs px-4 py-2">
            <Users className="h-3.5 w-3.5 mr-1.5" /> Student Database
          </TabsTrigger>
        </TabsList>

        {/* ─────── SECTION 2: EXAM INTELLIGENCE ─────── */}
        <TabsContent value="overview" className="space-y-6 mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base font-bold"><Trophy className="h-5 w-5 text-[#594fb6]" /> Top Exams by Attempts</CardTitle>
                <CardDescription>Exams with the most student attempts</CardDescription>
              </CardHeader>
              <CardContent>
                <HorizontalBarChart data={(top_exams||[]).map(e => ({ exam: e.exam_title, attempts: e.total_attempts }))} xKey="exam" yKey="attempts" height={300} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base font-bold"><PieChart className="h-5 w-5 text-[#594fb6]" /> Top Categories</CardTitle>
                <CardDescription>Categories by attempts</CardDescription>
              </CardHeader>
              <CardContent>
                {top_categories?.length ? <SimplePieChart data={top_categories.map(c => ({ name: c.name, value: c.total_attempts }))} labelKey="name" valueKey="value" size={180} />
                  : <div className="flex items-center justify-center h-48 text-sm text-slate-400">No data</div>}
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base font-bold"><Layers className="h-5 w-5 text-[#594fb6]" /> Category Performance</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-slate-50/50">
                    <TableRow className="hover:bg-transparent border-b-slate-100">
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Category</TableHead>
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Exams</TableHead>
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Attempts</TableHead>
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Students</TableHead>
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Popularity</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(!top_categories?.length)
                      ? <TableRow><TableCell colSpan={5} className="h-32 text-center text-slate-400">No data</TableCell></TableRow>
                      : top_categories.map((cat, i) => {
                          const m = Math.max(...top_categories.map(c => c.total_attempts), 1);
                          return (
                            <TableRow key={cat.id} className="hover:bg-slate-50/50">
                              <TableCell className="py-3 px-4 font-semibold text-slate-900 text-sm">{cat.name}</TableCell>
                              <TableCell className="py-3 px-4">{cat.total_exams}</TableCell>
                              <TableCell className="py-3 px-4 font-bold">{fmtNum(cat.total_attempts)}</TableCell>
                              <TableCell className="py-3 px-4">{fmtNum(cat.unique_students)}</TableCell>
                              <TableCell className="py-3 px-4">
                                <div className="w-32 bg-slate-100 rounded-full h-2"><div className="h-full rounded-full" style={{ width: `${(cat.total_attempts / m) * 100}%`, backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} /></div>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─────── SECTION 3: STUDENT ANALYTICS ─────── */}
        <TabsContent value="students" className="space-y-6 mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base font-bold"><TrendingUp className="h-5 w-5 text-[#594fb6]" /> User Growth (6 Mo)</CardTitle>
                <CardDescription>New registrations per month</CardDescription>
              </CardHeader>
              <CardContent>
                <SimpleBarChart data={user_distribution?.user_growth || []} xKey="label" yKey="count" height={220} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base font-bold"><GraduationCap className="h-5 w-5 text-[#594fb6]" /> Top Departments</CardTitle>
                <CardDescription>By student count</CardDescription>
              </CardHeader>
              <CardContent>
                <HorizontalBarChart data={(top_departments||[]).map(d => ({ dept: d.department, students: d.total_students }))} xKey="dept" yKey="students" height={300} />
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base font-bold"><Building2 className="h-5 w-5 text-[#594fb6]" /> Department Performance</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-slate-50/50">
                    <TableRow className="hover:bg-transparent border-b-slate-100">
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Department</TableHead>
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Students</TableHead>
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Attempts</TableHead>
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Active</TableHead>
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Premium</TableHead>
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Avg Attempts</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(!top_departments?.length)
                      ? <TableRow><TableCell colSpan={6} className="h-32 text-center text-slate-400">No data</TableCell></TableRow>
                      : top_departments.map((d, i) => (
                          <TableRow key={i} className="hover:bg-slate-50/50">
                            <TableCell className="py-3 px-4 font-semibold text-slate-900 text-sm">{d.department}</TableCell>
                            <TableCell className="py-3 px-4 font-bold">{fmtNum(d.total_students)}</TableCell>
                            <TableCell className="py-3 px-4">{fmtNum(d.total_attempts)}</TableCell>
                            <TableCell className="py-3 px-4"><Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-100">{d.active_users}</Badge></TableCell>
                            <TableCell className="py-3 px-4"><Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-100">{d.premium_users}</Badge></TableCell>
                            <TableCell className="py-3 px-4 font-medium">{(d.total_students > 0 ? (d.total_attempts / d.total_students).toFixed(1) : "0")}</TableCell>
                          </TableRow>
                        ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base font-bold"><Building2 className="h-5 w-5 text-[#594fb6]" /> University Adoption</CardTitle>
              <CardDescription>Top universities by user count</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(university_statistics?.by_relation?.slice(0, 8) || []).map((uni, i) => (
                  <div key={uni.university_id} className="flex items-center justify-between p-3 rounded-lg bg-slate-50 hover:bg-slate-100 transition-colors">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={cn("p-2 rounded-lg shrink-0", CHIP_BG[i % 8])}><Building2 className={cn("h-4 w-4", CHIP_TX[i % 8])} /></div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{uni.name}</p>
                        <p className="text-[10px] text-slate-400">{uni.active_users} active · {uni.premium_users} premium</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 ml-3">
                      <p className="font-bold text-slate-900">{fmtNum(uni.total_users)}</p>
                      <p className="text-[10px] text-slate-400">users</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─────── SECTION 4: REVENUE INTELLIGENCE ─────── */}
        <TabsContent value="revenue" className="space-y-6 mt-0">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <StatCard title="Monthly Revenue (MRR)" value={fmtCurr(revenue.current_mrr)} icon={DollarSign} subtitle={`Lifetime: ${fmtCurr(revenue.lifetime_revenue)}`} color="green" />
            <StatCard title="Active Premium" value={fmtNum(revenue.active_premium_subscribers)} icon={CheckCircle2} subtitle={`of ${fmtNum(revenue.premium_users)} total premium`} color="emerald" />
            <StatCard title="Premium Users" value={fmtNum(revenue.premium_users)} icon={Crown} subtitle={`${revenue.conversion_rate}% of all students`} color="amber" />
            <StatCard title="Pending Revenue" value={fmtCurr(revenue.pending_revenue)} icon={Clock} color="orange" />
            <StatCard title="Projected Next Month" value={fmtCurr(revenue.projected_next_month)} icon={TrendingUp} color="blue" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base font-bold"><BarChart3 className="h-5 w-5 text-[#594fb6]" /> MRR Trend (12 Mo)</CardTitle>
                <CardDescription>Monthly Recurring Revenue — approved payments per month</CardDescription>
              </CardHeader>
              <CardContent>
                <SimpleBarChart data={revenue.monthly_revenue || []} xKey="label" yKey="revenue" height={250} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base font-bold"><PieChart className="h-5 w-5 text-[#594fb6]" /> Revenue by Plan</CardTitle>
                <CardDescription>Per subscription plan</CardDescription>
              </CardHeader>
              <CardContent>
                {revenue.revenue_by_plan?.length
                  ? <SimplePieChart data={revenue.revenue_by_plan.map(p => ({ name: p.plan_name, value: p.total }))} labelKey="name" valueKey="value" size={180} />
                  : <div className="flex items-center justify-center h-48 text-sm text-slate-400">No data</div>}
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base font-bold"><Users className="h-5 w-5 text-[#594fb6]" /> Subscription Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                <div className="text-center p-4"><p className="text-3xl font-extrabold text-slate-900">{fmtNum(revenue.total_students)}</p><p className="text-xs text-slate-500 mt-1">Total Students</p></div>
                <div className="text-center p-4"><p className="text-3xl font-extrabold text-emerald-600">{fmtNum(revenue.premium_users)}</p><p className="text-xs text-slate-500 mt-1">Premium</p></div>
                <div className="text-center p-4"><p className="text-3xl font-extrabold text-slate-400">{fmtNum(revenue.free_users)}</p><p className="text-xs text-slate-500 mt-1">Free</p></div>
                <div className="text-center p-4"><p className="text-3xl font-extrabold text-[#594fb6]">{revenue.conversion_rate}%</p><p className="text-xs text-slate-500 mt-1">Conversion</p></div>
              </div>
              <div className="p-4 bg-gradient-to-r from-[#594fb6]/5 to-transparent rounded-xl border border-[#594fb6]/10">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-slate-700">Revenue Projection</p>
                    <p className="text-xs text-slate-500 mt-0.5">Based on last 3 months average revenue × 10% growth</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-extrabold text-[#594fb6]">{fmtCurr(revenue.projected_next_month)}</p>
                    <p className="text-xs text-slate-400">Avg price: {fmtCurr(revenue.avg_subscription_price)}</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─────── SECTION 5: MARKETING ─────── */}
        <TabsContent value="marketing" className="space-y-6 mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base font-bold"><Globe className="h-5 w-5 text-[#594fb6]" /> Acquisition Sources</CardTitle>
                <CardDescription>Users by marketing channel</CardDescription>
              </CardHeader>
              <CardContent>
                {marketing?.length && marketing.some(m => m.total_users > 0)
                  ? <SimplePieChart data={marketing.map(m => ({ name: m.source, value: m.total_users }))} labelKey="name" valueKey="value" size={180} />
                  : <div className="flex flex-col items-center justify-center h-48 text-sm text-slate-400 gap-2">
                      <Globe className="h-8 w-8 text-slate-300" />
                      Enable <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">registration_source</code> to see marketing data.
                    </div>}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base font-bold"><TrendingUp className="h-5 w-5 text-[#594fb6]" /> Channel Performance</CardTitle>
                <CardDescription>Conversion rates per channel</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {marketing?.length
                    ? marketing.map((m, i) => (
                        <div key={m.source} className="flex items-center justify-between p-3 rounded-lg bg-slate-50">
                          <div className="flex items-center gap-3">
                            <div className={cn("p-1.5 rounded-lg", CHIP_BG[i % 6])}><Send className={cn("h-3.5 w-3.5", CHIP_TX[i % 6])} /></div>
                            <div><p className="text-sm font-semibold text-slate-900">{m.source}</p><p className="text-[10px] text-slate-400">{m.total_users} users</p></div>
                          </div>
                          <div className="flex items-center gap-3 text-right">
                            <div><p className="text-xs text-slate-500">Premium</p><p className="font-bold text-slate-900">{m.premium_users}</p></div>
                            <div className="w-px h-8 bg-slate-200" />
                            <div><p className="text-xs text-slate-500">Conversion</p><p className="font-bold text-emerald-600">{m.conversion_rate}%</p></div>
                          </div>
                        </div>
                      ))
                    : <div className="flex items-center justify-center h-32 text-sm text-slate-400">No data yet</div>}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ─────── SECTION 6: STUDENT DATABASE ─────── */}
        <TabsContent value="directory" className="space-y-4 mt-0">
          {/* Filters */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-3 flex flex-col lg:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input placeholder="Search by name, email, or phone..." value={dirSearch}
                onChange={(e) => setDirSearch(e.target.value)}
                className="pl-9 h-10 border-transparent bg-slate-50 focus-visible:bg-white focus-visible:ring-1 focus-visible:ring-[#594fb6]/30 rounded-lg text-sm" />
            </div>
            <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
              <Select value={dirFilters.subscription || "all"} onValueChange={(v) => handleFilterChange("subscription", v)}>
                <SelectTrigger className="h-10 w-[120px] border-slate-100 bg-slate-50 rounded-lg text-xs"><SelectValue placeholder="Status" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="premium">Premium</SelectItem>
                  <SelectItem value="free">Free</SelectItem>
                </SelectContent>
              </Select>
              {(dirSearch || Object.keys(dirFilters).length > 0) && (
                <Button variant="ghost" size="sm" className="h-10 text-xs text-slate-500" onClick={handleClear}>
                  <Filter className="h-3 w-3 mr-1" /> Clear
                </Button>
              )}
              <div className="h-6 w-px bg-slate-200 mx-1 hidden lg:block" />
              <PageSizeSelector value={dirPageSize} onChange={(v) => { setDirPageSize(v); setDirPage(1); }} />
              <Button variant="outline" size="sm" className="h-10 text-xs font-semibold" onClick={handleExport} disabled={!dirData || !isPaginatedData(dirData) || !dirData.data?.length}>
                <DownloadCloud className="h-3.5 w-3.5 mr-1.5" /> Export CSV
              </Button>
            </div>
          </div>

          {/* Table */}
          <Card>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50/50">
                  <TableRow className="hover:bg-transparent border-b-slate-100">
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Student</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Contact</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Department</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">University</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Plan</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Registered</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Last Activity</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {dirLoading
                    ? Array.from({ length: 5 }).map((_, i) => (
                        <TableRow key={i}>{Array.from({ length: 7 }).map((_, j) => <TableCell key={j} className="py-3 px-4"><Skeleton className="h-5 w-full" /></TableCell>)}</TableRow>
                      ))
                    : !dirData || !isPaginatedData(dirData) || !dirData.data?.length
                    ? <TableRow><TableCell colSpan={7} className="h-48 text-center"><div className="flex flex-col items-center gap-2"><Users className="h-6 w-6 text-slate-300" /><p className="text-slate-500 text-sm">No students found</p></div></TableCell></TableRow>
                    : (dirData as any).data.map((s: UserDirectoryItem) => (
                        <TableRow key={s.id} className="hover:bg-slate-50/50 transition-colors">
                          <TableCell className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <Avatar className="h-8 w-8 border border-slate-100">
                                <AvatarFallback className="bg-[#594fb6]/10 text-[#594fb6] font-semibold text-xs">{s.name?.charAt(0)?.toUpperCase() || "?"}</AvatarFallback>
                              </Avatar>
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-900 text-sm truncate">{safeRender(s.name)}</p>
                                <p className="text-[10px] text-slate-400 truncate">{s.email}</p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="py-3 px-4">
                            {s.phone ? (
                              <span className="flex items-center gap-1.5 text-xs text-slate-600">
                                <Phone className="h-3 w-3 text-slate-400" />{s.phone}
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </TableCell>
                          <TableCell className="py-3 px-4 text-xs text-slate-600">
                            {s.department_name || s.department || <span className="text-slate-400">—</span>}
                          </TableCell>
                          <TableCell className="py-3 px-4 text-xs text-slate-600 truncate max-w-[120px] block">
                            {s.university_name || s.university || <span className="text-slate-400">—</span>}
                          </TableCell>
                          <TableCell className="py-3 px-4">
                            <SubscriptionCell s={s} />
                          </TableCell>
                          <TableCell className="py-3 px-4 text-xs text-slate-500">
                            {s.registration_date ? new Date(s.registration_date).toLocaleDateString() : "—"}
                          </TableCell>
                          <TableCell className="py-3 px-4 text-xs text-slate-500">
                            {s.last_attempt_at ? new Date(s.last_attempt_at).toLocaleDateString() : "Never"}
                          </TableCell>
                        </TableRow>
                      ))}
                </TableBody>
              </Table>
            </div>
            {dirData && isPaginatedData(dirData) && dirData.meta.last_page > 1 && (
              <div className="p-4 border-t border-slate-100">
                <Pagination currentPage={dirPage} totalPages={dirData.meta.last_page} totalItems={dirData.meta.total} pageSize={dirData.meta.per_page} onPageChange={setDirPage} className="justify-center sm:justify-between" />
              </div>
            )}
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
