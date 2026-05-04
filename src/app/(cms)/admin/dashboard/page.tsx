"use client";

import React, { useEffect, useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { useAuthStore } from "@/store/auth-store";
import {
  Users, FileQuestion, FileText, GraduationCap, BookOpen,
  CheckCircle, XCircle, Loader2, TrendingUp, TrendingDown, ArrowRight,
  BarChart3, Activity, RefreshCw, Calendar, Plus, UserPlus,
  FileUp, Award, LayoutGrid, Zap, MessageSquare, Layers, Clock
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, Cell
} from "@/lib/charts";
import { StatsCard } from "@/components/dashboard/stats-card";
import { Progress } from "@/components/ui/progress";
import {
  adminApi,
  userApi,
  questionApi,
  examApi,
  scholarshipApi,
  dailyQuizApi,
  examAttemptApi,
  userActivityLogApi,
  categoryApi,
} from "@/lib/api";
import { cn, getRobustRoleSlug } from "@/lib/utils";
import { DashboardErrorBoundary } from "@/components/error-boundary";

// ─── Types ────────────────────────────────────────────────
interface AnalyticsData {
  stats: {
    totalUsers: number;
    totalQuestions: number;
    activeExams: number;
    totalScholarships: number;
    totalQuizzes: number;
    userGrowth: number;
    questionGrowth: number;
    examGrowth: number;
    scholarshipGrowth: number;
  };
  userGrowthData: { month: string; users: number }[];
  examAttemptsData: { day: string; attempts: number }[];
  examByCategoryData: { category: string; count: number }[];
  recentActivity: {
    id: number;
    user: string;
    action: string;
    type: string;
    time: string;
    status: string;
  }[];
}

// ─── Helpers ──────────────────────────────────────────────
const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const CHART_COLORS = ["#594fb6", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6"];


function formatTimeAgo(dateString: string): string {
  if (!dateString) return "Unknown";
  const date = new Date(dateString);
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (seconds < 60) return "Just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
  return date.toLocaleDateString();
}

function groupByMonth(
  records: any[],
  dateField: string,
  valueLabel: string,
  months: number = 6
) {
  const now = new Date();
  const result: Record<string, any>[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    result.push({ month: MONTH_NAMES[d.getMonth()], [valueLabel]: 0 });
  }
  records.forEach((r) => {
    const d = new Date(r[dateField]);
    if (isNaN(d.getTime())) return;
    const monthDiff = (now.getFullYear() - d.getFullYear()) * 12 + (now.getMonth() - d.getMonth());
    if (monthDiff >= 0 && monthDiff < months) {
      result[months - 1 - monthDiff][valueLabel]++;
    }
  });
  return result;
}

function groupByDayOfWeek(attempts: any[], dateField: string) {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  attempts.forEach((a) => {
    const d = new Date(a[dateField]);
    if (isNaN(d.getTime())) return;
    counts[(d.getDay() + 6) % 7]++;
  });
  return DAY_NAMES.map((day, i) => ({ day, attempts: counts[i] }));
}

function getStatusIcon(status: string) {
  switch (status?.toLowerCase()) {
    case "approved":
    case "completed":
    case "success":
      return <CheckCircle className="h-3.5 w-3.5 text-emerald-500" />;
    case "rejected":
    case "failed":
    case "error":
      return <XCircle className="h-3.5 w-3.5 text-red-500" />;
    default:
      return <Clock className="h-3.5 w-3.5 text-amber-500" />;
  }
}

function computeExamsByCategory(exams: any[], categories: any[]) {
  const catMap = new Map();
  categories.forEach((c: any) => catMap.set(c.id, c.name || "Unnamed"));
  const counts: Record<string, number> = {};
  exams.forEach((e: any) => {
    const name = catMap.get(e.category_id) || "Uncategorized";
    counts[name] = (counts[name] || 0) + 1;
  });
  return Object.entries(counts).map(([category, count]) => ({ category, count }));
}



// ─── Page Component ───────────────────────────────────────
export default function AdminDashboard() {
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [timeRange, setTimeRange] = useState<"week" | "month" | "year">("month");

  // ─── Helpers ───
  const computeExamsByCategory = (exams: any[], categories: any[]) => {
    const categoryMap = new Map(categories.map((c: any) => [c.id, c.name || c.category_name]));
    const counts: Record<string, number> = {};
    exams.forEach((e: any) => {
      const catName = categoryMap.get(e.category_id) || "Uncategorized";
      counts[catName] = (counts[catName] || 0) + 1;
    });
    return Object.entries(counts).map(([category, count]) => ({ category, count }));
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckCircle className="h-4 w-4 text-emerald-500" />;
      case "pending":
        return <Clock className="h-4 w-4 text-amber-500" />;
      case "failed":
        return <XCircle className="h-4 w-4 text-rose-500" />;
      default:
        return <Activity className="h-4 w-4 text-slate-400" />;
    }
  };

  const fetchAll = async () => {
    try {
      setLoading(true);
      setError(null);

      const [
        dashboardRes,
        statsRes,
        usersRes,
        questionsRes,
        examsRes,
        attemptsRes,
        scholarshipsRes,
        quizzesRes,
        categoriesRes,
        activityRes,
        attemptsByDayRes,
      ] = await Promise.allSettled([
        adminApi.getDashboard(),
        adminApi.getStats(),
        userApi.getAllNoPagination(),
        questionApi.getAll(),
        examApi.getAllNoPagination(),
        examAttemptApi.getAll(),
        scholarshipApi.getAll(),
        dailyQuizApi.getAll(),
        categoryApi.getAll(),
        userActivityLogApi.getRecent(8),
        examAttemptApi.getByDayOfWeek(),
      ]);

      const dashboard = dashboardRes.status === "fulfilled" ? dashboardRes.value : null;
      const statsData = statsRes.status === "fulfilled" ? statsRes.value : null;
      const users = usersRes.status === "fulfilled" && Array.isArray(usersRes.value) ? usersRes.value : [];
      const questions = questionsRes.status === "fulfilled" && Array.isArray(questionsRes.value) ? questionsRes.value : [];
      const exams = examsRes.status === "fulfilled" && Array.isArray(examsRes.value) ? examsRes.value : [];
      const categories = categoriesRes.status === "fulfilled" && Array.isArray(categoriesRes.value) ? categoriesRes.value : [];
      const attempts = attemptsRes.status === "fulfilled" 
        ? Array.isArray(attemptsRes.value) ? attemptsRes.value : (attemptsRes.value as any)?.data || []
        : [];
      const scholarships = scholarshipsRes.status === "fulfilled" && Array.isArray(scholarshipsRes.value) ? scholarshipsRes.value : [];
      const quizzes = quizzesRes.status === "fulfilled" && Array.isArray(quizzesRes.value) ? quizzesRes.value : [];
      const activityLogs = activityRes.status === "fulfilled" && Array.isArray(activityRes.value) ? activityRes.value : [];
      const attemptsByDay = attemptsByDayRes.status === "fulfilled" && Array.isArray(attemptsByDayRes.value) ? attemptsByDayRes.value : null;

      const sd = (statsData as any)?.data || statsData;
      const userGrowthData = groupByMonth(users, "created_at", "users", 6) as { month: string; users: number }[];

      const calculateGrowth = (growthData: any[]) => {
        if (!growthData || growthData.length < 2) return 0;
        const current = growthData[growthData.length - 1]?.users || 0;
        const previous = growthData[growthData.length - 2]?.users || 0;
        if (previous === 0) return current > 0 ? 100 : 0;
        return Math.round(((current - previous) / previous) * 100);
      };

      const getCount = (val: any, fallback: number) => {
        const num = Number(val);
        return num > 0 ? num : fallback;
      };

      const analyticsData: AnalyticsData = {
        stats: {
          totalUsers: getCount((dashboard as any)?.total_users, users.length),
          totalQuestions: getCount((dashboard as any)?.total_questions, questions.length),
          activeExams: getCount((dashboard as any)?.total_exams, exams.filter((e: any) => e.is_active !== false).length),
          totalScholarships: getCount((dashboard as any)?.total_scholarships, scholarships.length),
          totalQuizzes: getCount((dashboard as any)?.total_quizzes, quizzes.length),
          userGrowth: sd?.total_users?.percentage ?? calculateGrowth(userGrowthData),
          questionGrowth: sd?.total_questions?.percentage ?? 0,
          examGrowth: sd?.active_exams?.percentage ?? 0,
          scholarshipGrowth: sd?.scholarships?.percentage ?? 0,
        },
        userGrowthData,
        examByCategoryData: computeExamsByCategory(exams, categories),
        examAttemptsData: attemptsByDay
          ? DAY_NAMES.map((day) => {
              const match = attemptsByDay.find((d: any) => d.day === day);
              return { day, attempts: match ? match.attempts : 0 };
            })
          : groupByDayOfWeek(attempts, "started_at"),
        recentActivity: activityLogs.slice(0, 6).map((log: any, i: number) => ({
          id: log.id || i,
          user: log.user?.name || log.user_name || "User",
          action: log.description || log.action || "Performed an action",
          type: log.type || log.activity_type || "general",
          time: formatTimeAgo(log.created_at),
          status: log.status || "completed",
        })),
      };

      setData(analyticsData);
    } catch (err: any) {
      console.error("Dashboard fetch error:", err);
      setError(err?.message || "Failed to load dashboard data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const kpiCards = useMemo(() => {
    if (!data) return [];
    return [
      { title: "Total Users", value: data.stats.totalUsers, change: data.stats.userGrowth, icon: Users, iconColor: "bg-blue-500" },
      { title: "Total Questions", value: data.stats.totalQuestions, change: data.stats.questionGrowth, icon: FileQuestion, iconColor: "bg-purple-500" },
      { title: "Active Exams", value: data.stats.activeExams, change: data.stats.examGrowth, icon: FileText, iconColor: "bg-emerald-500" },
      { title: "Scholarships", value: data.stats.totalScholarships, change: data.stats.scholarshipGrowth, icon: Award, iconColor: "bg-amber-500" },
    ];
  }, [data]);

  const quickActions = [
    { label: "Add Question", icon: Plus, href: "/admin/questions/create", color: "bg-[#594fb6]" },
    { label: "Create Exam", icon: FileText, href: "/admin/exams/create", color: "bg-[#594fb6]" },
    { label: "Manage Users", icon: UserPlus, href: "/admin/users", color: "bg-[#594fb6]" },
    { label: "Upload Content", icon: FileUp, href: "/admin/questions/upload", color: "bg-[#594fb6]" },
  ];

  if (loading) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-10 w-10 animate-spin text-[#594fb6]" />
          <p className="text-sm text-slate-500">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-4 text-center">
          <XCircle className="h-10 w-10 text-red-500" />
          <p className="text-slate-500">{error || "No data available"}</p>
          <Button onClick={fetchAll} className="bg-[#594fb6] hover:bg-[#4a4199]">
            <RefreshCw className="mr-2 h-4 w-4" /> Retry
          </Button>
        </div>
      </div>
    );
  }

  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });

  return (
    <DashboardErrorBoundary>
    <div className="space-y-8 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Good {new Date().getHours() < 12 ? "morning" : new Date().getHours() < 18 ? "afternoon" : "evening"}, {user?.name?.split(" ")[0] || "Admin"}
          </h1>
          <p className="text-sm text-slate-500 mt-1">{today}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-sm text-slate-500">
            <div className="h-2 w-2 rounded-full bg-emerald-500" />
            System operational
          </div>
          <Button variant="ghost" size="sm" onClick={fetchAll} className="text-slate-400 hover:text-[#594fb6]">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>


        {/* Global Key Metrics */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
          {kpiCards.map((stat, i) => (
            <StatsCard
              key={i}
              title={stat.title}
              value={stat.value}
              change={stat.change}
              icon={stat.icon}
              iconColor={stat.iconColor}
              className={`animate-in delay-${i * 100}`}
            />
          ))}
        </div>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Main Content Area */}
          <div className="lg:col-span-8 space-y-10">
            {/* Action Center */}
            <section>
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-black text-brand-dark tracking-tight flex items-center gap-3">
                  <div className="h-8 w-8 rounded-xl bg-amber-100 flex items-center justify-center">
                    <Zap className="h-5 w-5 text-amber-600" />
                  </div>
                  Action Center
                </h2>
                <div className="h-px flex-1 bg-slate-100 mx-6 hidden sm:block" />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {[
                  { title: "New Question", icon: Plus, color: "bg-[#594fb6]", link: "/admin/questions/create", desc: "Expand question bank" },
                  { title: "Build Exam", icon: FileText, color: "bg-purple-600", link: "/admin/exams/create", desc: "Design assessment" },
                  { title: "User Control", icon: Users, color: "bg-emerald-600", link: "/admin/users", desc: "Permissions & accounts" },
                  { title: "Flash Quiz", icon: Zap, color: "bg-amber-600", link: "/admin/quizzes", desc: "Daily challenges" },
                  { title: "Inbox", icon: MessageSquare, color: "bg-rose-600", link: "/admin/feedback", desc: "System feedback" },
                  { title: "Global Intel", icon: BarChart3, color: "bg-brand-dark", link: "/admin/analytics", desc: "Advanced insights" },
                ].map((action, i) => (
                  <Link key={i} href={action.link} className="group">
                    <div className="dashboard-card h-full p-5 rounded-[2rem] border-none bg-slate-50/50 hover:bg-white flex flex-col justify-between min-h-[140px]">
                      <div className={cn("flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-lg shadow-brand/5 transition-all duration-500 group-hover:scale-110 group-hover:rotate-6", action.color)}>
                        <action.icon className="h-6 w-6" />
                      </div>
                      <div className="mt-4">
                        <h3 className="font-black text-brand-dark text-lg group-hover:text-primary transition-colors">{action.title}</h3>
                        <p className="text-xs font-medium text-slate-500 mt-1">{action.desc}</p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>

            {/* Growth Chart Section */}
            <section className="dashboard-card rounded-[2.5rem] border-none bg-white p-8 lg:p-10">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-10">
                <div>
                  <h3 className="text-2xl font-black text-brand-dark tracking-tight">Growth Trajectory</h3>
                  <p className="text-slate-500 font-medium mt-1">Acquisition patterns over the last 6 months</p>
                </div>
                <div className="flex items-center gap-2 bg-slate-50 p-1.5 rounded-2xl border border-slate-100">
                  <Button variant="ghost" size="sm" className="rounded-xl px-4 font-bold text-slate-400">Week</Button>
                  <Button variant="secondary" size="sm" className="rounded-xl px-4 font-bold bg-white shadow-sm border-slate-100">Month</Button>
                  <Button variant="ghost" size="sm" className="rounded-xl px-4 font-bold text-slate-400">Year</Button>
                </div>
              </div>

              <div className="h-96">
                {data.userGrowthData.length === 0 ? (
                  <div className="flex h-full items-center justify-center rounded-[2rem] bg-slate-50 border-2 border-dashed border-slate-200">
                    <p className="text-slate-400 font-bold italic">Waiting for growth data...</p>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.userGrowthData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorUsersRedesign" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                      <XAxis dataKey="month" stroke="#cbd5e1" fontSize={12} fontWeight={700} axisLine={false} tickLine={false} dy={15} />
                      <YAxis stroke="#cbd5e1" fontSize={12} fontWeight={700} axisLine={false} tickLine={false} dx={-10} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          border: "none",
                          borderRadius: "20px",
                          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
                          padding: "16px 20px"
                        }}
                        itemStyle={{ color: "#fff", fontWeight: "800" }}
                        labelStyle={{ color: "#64748b", fontWeight: "800", marginBottom: "8px", textTransform: "uppercase", fontSize: "10px", letterSpacing: "0.1em" }}
                        cursor={{ stroke: 'hsl(var(--primary))', strokeWidth: 2, strokeDasharray: '5 5' }}
                      />
                      <Area
                        type="monotone"
                        dataKey="users"
                        stroke="hsl(var(--primary))"
                        strokeWidth={6}
                        fillOpacity={1}
                        fill="url(#colorUsersRedesign)"
                        animationDuration={2000}
                        dot={{ r: 6, fill: '#fff', stroke: 'hsl(var(--primary))', strokeWidth: 3 }}
                        activeDot={{ r: 8, fill: 'hsl(var(--primary))', stroke: '#fff', strokeWidth: 4 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>
          </div>

          {/* Sidebar Area */}
          <div className="lg:col-span-4 space-y-10">
            {/* Live Activity Feed */}
            <Card className="dashboard-card border-none rounded-[2.5rem] bg-white overflow-hidden flex flex-col h-full">
              <CardHeader className="p-8 pb-4">
                <CardTitle className="text-2xl font-black text-slate-900 tracking-tight">Platform Pulse</CardTitle>
              </CardHeader>

              <CardContent className="p-0 flex-1">
                <div className="px-8 pb-4 space-y-6 max-h-[580px] overflow-y-auto custom-scrollbar">
                  {data.recentActivity.length === 0 ? (
                    <div className="py-20 text-center space-y-4">
                      <div className="h-16 w-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto">
                        <Activity className="h-8 w-8 text-slate-200" />
                      </div>
                      <p className="text-slate-400 font-bold">Silence on the platform...</p>
                    </div>
                  ) : (
                    data.recentActivity.map((activity, i) => (
                      <div key={activity.id} className="relative pl-8 group">
                        {/* Timeline line */}
                        {i !== data.recentActivity.length - 1 && (
                          <div className="absolute left-[11px] top-6 bottom-[-24px] w-0.5 bg-slate-100 group-hover:bg-primary/20 transition-colors" />
                        )}

                        {/* Status marker */}
                        <div className="absolute left-0 top-1.5 h-6 w-6 rounded-full bg-white border-2 border-slate-100 flex items-center justify-center z-10 group-hover:border-primary/50 group-hover:scale-110 transition-all">
                          {getStatusIcon(activity.status)}
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-black text-brand-dark">{activity.user}</span>
                            <span className="text-[10px] font-bold text-slate-400 uppercase">{activity.time}</span>
                          </div>
                          <p className="text-xs font-medium text-slate-500 leading-relaxed">{activity.action}</p>
                          <div className="flex items-center gap-2 mt-2">
                            <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                              {activity.type}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>

              <div className="p-6 bg-slate-50/50 border-t border-slate-100">
                <Link href="/admin/activities" className="block">
                  <Button variant="ghost" className="w-full rounded-2xl font-black text-slate-500 hover:text-primary hover:bg-white shadow-none transition-all">
                    EXAMINE FULL HISTORY <ArrowRight className="ml-3 h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </Card>

            {/* Content Snapshot */}
            <Card className="dashboard-card border-none rounded-[2.5rem] bg-[#0F172A] p-8 text-white">
              <CardHeader className="p-0 mb-6">
                <h3 className="text-xl font-black tracking-tight flex items-center gap-3">
                  <div className="h-8 w-8 rounded-xl bg-white/10 flex items-center justify-center">
                    <BookOpen className="h-5 w-5 text-white" />
                  </div>
                  Inventory
                </h3>
              </CardHeader>

              <CardContent className="p-0">
                <div className="space-y-6">
                {[
                  { label: "Total Exams", value: data.stats.activeExams, color: "bg-[#594fb6]", total: 100 },
                  { label: "Question Assets", value: data.stats.totalQuestions, color: "bg-purple-500", total: 5000 },
                  { label: "Daily Quizzes", value: data.stats.totalQuizzes, color: "bg-emerald-500", total: 50 },
                ].map((item, i) => (
                  <div key={i} className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-slate-600">{item.label}</span>
                      <span className="font-semibold text-slate-900">{item.value.toLocaleString()}</span>
                    </div>
                    <Progress value={(item.value / item.total) * 100} className="h-2" />
                  </div>
                ))}
                </div>
              </CardContent>
            </Card>

            {/* Recent Activity Feed */}
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base font-semibold">Live Activity</CardTitle>
                  <Badge variant="secondary" className="text-xs">Real-time</Badge>
                </div>
              </CardHeader>

              <CardContent>
                <div className="space-y-4 max-h-[300px] overflow-y-auto">
                  {data.recentActivity.length === 0 ? (
                    <div className="py-8 text-center">
                      <Activity className="h-8 w-8 text-slate-200 mx-auto mb-2" />
                      <p className="text-slate-400 text-sm">No recent activity</p>
                    </div>
                  ) : (
                    data.recentActivity.slice(0, 6).map((activity) => (
                      <div key={activity.id} className="flex items-start gap-3 pb-3 border-b border-slate-50 last:border-0">
                        <div className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0">
                          {getStatusIcon(activity.status)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-900">{activity.user}</p>
                          <p className="text-xs text-slate-500 truncate">{activity.action}</p>
                          <p className="text-xs text-slate-400 mt-0.5">{activity.time}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                <Link href="/admin/activities" className="block mt-4">
                  <Button variant="ghost" className="w-full text-slate-500 hover:text-indigo-600">
                    View All Activity <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </Link>
              </CardContent>
            </Card>

          </div>
        </div>

        {/* Secondary Analytics Sections */}
        <section className="space-y-8">
          <div className="flex items-center gap-4">
            <h2 className="text-2xl font-black text-brand-dark tracking-tight">Distribution Insights</h2>
            <div className="h-px flex-1 bg-slate-100" />
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            {/* Usage by Day */}
            <Card className="dashboard-card border-none rounded-[2.5rem] bg-white p-8">
              <CardHeader className="p-0 mb-8">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xl font-black text-brand-dark tracking-tight">System Utilization</h3>
                    <p className="text-sm font-medium text-slate-500">Weekly traffic distribution</p>
                  </div>
                  <div className="h-10 w-10 rounded-lg bg-emerald-50 flex items-center justify-center">
                    <BarChart3 className="h-5 w-5 text-emerald-600" />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.examAttemptsData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="day" stroke="#94a3b8" fontSize={12} axisLine={false} tickLine={false} dy={10} />
                    <YAxis stroke="#94a3b8" fontSize={12} axisLine={false} tickLine={false} />
                    <Tooltip
                      cursor={{ fill: '#f1f5f9' }}
                      contentStyle={{
                        backgroundColor: "#fff",
                        border: "1px solid #e2e8f0",
                        borderRadius: "8px"
                      }}
                    />
                    <Bar dataKey="attempts" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Categories Distribution */}
          <Card className="dashboard-card border-none rounded-[2.5rem] bg-white p-8">
            <CardHeader className="p-0 mb-8">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-black text-brand-dark tracking-tight">Inventory Density</h3>
                  <p className="text-sm font-medium text-slate-500">Top assessments by data volume</p>
                </div>
                <div className="h-10 w-10 rounded-lg bg-purple-50 flex items-center justify-center">
                  <Layers className="h-5 w-5 text-[#594fb6]" />
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.examByCategoryData.slice(0, 6)} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={true} vertical={false} />
                    <XAxis type="number" stroke="#94a3b8" fontSize={12} axisLine={false} tickLine={false} />
                    <YAxis dataKey="category" type="category" stroke="#64748b" fontSize={11} width={80} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#fff",
                        border: "1px solid #e2e8f0",
                        borderRadius: "8px"
                      }}
                    />
                    <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                      {data.examByCategoryData.slice(0, 6).map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  </DashboardErrorBoundary>
);
}
