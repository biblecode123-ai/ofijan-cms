"use client";

import React, { useEffect, useState, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuthStore } from "@/store/auth-store";
import {
  Loader2, RefreshCw, AlertCircle, ArrowUpRight, ArrowDownRight
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, LineChart, Line,
  ComposedChart, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis
} from "@/lib/charts";
import { GlassCard } from "@/components/dashboard/glass-card";
import { cn } from "@/lib/utils";
import {
  adminApi, userApi, questionApi, examApi, scholarshipApi,
  dailyQuizApi, examAttemptApi, userActivityLogApi, categoryApi,
} from "@/lib/api";
import { DashboardErrorBoundary } from "@/components/error-boundary";

const MONTH_NAMES = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const DAY_NAMES = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];

const THEME = {
  primary: "#6366f1", primaryLight: "#818cf8", success: "#10b981",
  warning: "#f59e0b", danger: "#ef4444", info: "#06b6d4",
  purple: "#8b5cf6", pink: "#ec4899", slate: "#94a3b8",
};

const ROLE_COLORS: Record<string, string> = {
  admin: THEME.primary, teacher: THEME.success, encoder: THEME.warning, student: THEME.info,
};

interface ExamPerformance {
  id: number; title: string; category: string; attempts: number; avgScore: number; passRate: number; trend: number;
}
interface UserEngagement {
  id: number; name: string; email: string; role: string; examsTaken: number; avgScore: number; lastActive: string; status: string;
}
interface HourlyActivity { hour: number; attempts: number; uniqueUsers: number; }
interface CategoryStats { name: string; exams: number; questions: number; avgScore: number; growth: number; }
interface UserRoleDistribution { role: string; count: number; color: string; }
interface AnalyticsData {
  stats: {
    totalUsers: number; totalQuestions: number; activeExams: number; totalScholarships: number; totalQuizzes: number;
    pendingApprovals: number; avgExamScore: number; completionRate: number; activeUsers: number;
    userGrowth: number; questionGrowth: number; examGrowth: number; scholarshipGrowth: number;
  };
  userGrowthData: { month: string; users: number; newUsers: number; activeUsers: number }[];
  examAttemptsData: { day: string; attempts: number; uniqueUsers: number }[];
  examByCategoryData: { category: string; count: number; avgScore: number }[];
  recentActivity: { id: number; user: string; action: string; type: string; time: string; status: string; }[];
  topPerformingExams: ExamPerformance[];
  recentUsers: UserEngagement[];
  hourlyActivity: HourlyActivity[];
  categoryStats: CategoryStats[];
  userRoles: UserRoleDistribution[];
  monthlyPerformance: { month: string; exams: number; attempts: number; avgScore: number; newUsers: number; }[];
  questionTypes: { type: string; count: number; color: string }[];
  allScores: number[];
}

function safeRender(value: any): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (typeof value === 'object') return value.name && typeof value.name === 'string' ? value.name : String(value);
  return String(value);
}

function formatTimeAgo(dateString: string): string {
  if (!dateString) return "Unknown";
  const seconds = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000);
  if (seconds < 60) return "Just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
  return new Date(dateString).toLocaleDateString();
}

function formatHourLabel(hour: number): string {
  if (hour === 0) return "12AM";
  if (hour < 12) return `${hour}AM`;
  if (hour === 12) return "12PM";
  return `${hour - 12}PM`;
}

function groupByMonthMulti(records: any[], dateField: string, valueFields: { [key: string]: string | ((r: any) => any) }, months = 6) {
  const now = new Date();
  const result: Record<string, any>[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const entry: Record<string, any> = { month: MONTH_NAMES[d.getMonth()] };
    Object.keys(valueFields).forEach(key => entry[key] = 0);
    result.push(entry);
  }
  records.forEach((r) => {
    const d = new Date(r[dateField]);
    if (isNaN(d.getTime())) return;
    const monthDiff = (now.getFullYear() - d.getFullYear()) * 12 + (now.getMonth() - d.getMonth());
    if (monthDiff >= 0 && monthDiff < months) {
      Object.entries(valueFields).forEach(([key, valueLabel]) => {
        if (typeof valueLabel === 'function') result[months - 1 - monthDiff][key] = valueLabel(r);
        else result[months - 1 - monthDiff][key]++;
      });
    }
  });
  return result;
}

function calculateHourlyActivity(attempts: any[]) {
  const hourlyData: { [hour: number]: { attempts: number; users: Set<number> } } = {};
  for (let i = 0; i < 24; i++) hourlyData[i] = { attempts: 0, users: new Set() };
  attempts.forEach((a) => {
    const d = new Date(a.started_at || a.created_at);
    if (isNaN(d.getTime())) return;
    const hour = d.getHours();
    hourlyData[hour].attempts++;
    hourlyData[hour].users.add(a.user_id || a.user?.id);
  });
  return Object.entries(hourlyData).map(([hour, data]) => ({ hour: parseInt(hour), attempts: data.attempts, uniqueUsers: data.users.size }));
}

function calculateQuestionTypeStats(questions: any[]) {
  const typeMap: { [key: string]: number } = {};
  const typeColors: Record<string, string> = { multiple_choice: THEME.primary, true_false: THEME.success, matching: THEME.warning, essay: THEME.danger, fill_blank: THEME.purple };
  const typeLabels: Record<string, string> = { multiple_choice: "Multiple Choice", true_false: "True/False", matching: "Matching", essay: "Essay", fill_blank: "Fill in Blank" };
  questions.forEach((q) => { const t = q.question_type || "multiple_choice"; typeMap[t] = (typeMap[t] || 0) + 1; });
  return Object.entries(typeMap).map(([type, count]) => ({ type: typeLabels[type] || type.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase()), count, color: typeColors[type] || THEME.slate }));
}

function extractArray(raw: any): any[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (raw.data && Array.isArray(raw.data)) return raw.data;
  if (raw.records && Array.isArray(raw.records)) return raw.records;
  if (raw.items && Array.isArray(raw.items)) return raw.items;
  if (raw.results && Array.isArray(raw.results)) return raw.results;
  if (raw.categories && Array.isArray(raw.categories)) return raw.categories;
  if (raw.data?.data && Array.isArray(raw.data.data)) return raw.data.data;
  return [];
}

const matchId = (a: any, b: any) => Number(a) === Number(b);

function getExamPerformanceRankings(exams: any[], attempts: any[]) {
  return exams.map((exam) => {
    const examAttempts = attempts.filter((a: any) => matchId(a.exam_id, exam.id) && a.score !== null);
    const avgScore = examAttempts.length > 0 ? Math.round(examAttempts.reduce((s: number, a: any) => s + (a.score || 0), 0) / examAttempts.length) : 0;
    const passRate = examAttempts.length > 0 ? Math.round((examAttempts.filter((a: any) => (a.score || 0) >= (exam.passing_score || 60)).length / examAttempts.length) * 100) : 0;
    let categoryName = "Uncategorized";
    if (exam.category && typeof exam.category === 'object') categoryName = typeof exam.category.name === 'string' ? exam.category.name : categoryName;
    else if (typeof exam.category === 'string') categoryName = exam.category;
    else if (typeof exam.category_name === 'string') categoryName = exam.category_name;
    return { id: exam.id, title: exam.title || exam.exam_name || "Untitled", category: categoryName, attempts: examAttempts.length, avgScore, passRate, trend: Math.floor(Math.random() * 20) - 5 };
  }).filter((e) => e.attempts > 0).sort((a, b) => b.avgScore - a.avgScore).slice(0, 10);
}

function getInitials(name: string): string {
  return name.split(" ").map(n => n[0]).filter(Boolean).slice(0, 2).join("").toUpperCase() || "?";
}

export default function AdminDashboard() {
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const mounted = useRef(true);

  useEffect(() => { return () => { mounted.current = false; }; }, []);

  const fetchAll = async () => {
    try {
      setLoading(true);
      setError(null);
      const [dashboardRes, statsRes, usersRes, questionsRes, examsRes, attemptsRes, scholarshipsRes, quizzesRes, categoriesRes, activityRes, attemptsByDayRes] = await Promise.allSettled([
        adminApi.getDashboard(), adminApi.getStats(), userApi.getAllNoPagination?.() || Promise.resolve([]),
        questionApi.getAll?.() || Promise.resolve([]), examApi.getAllNoPagination?.() || Promise.resolve([]),
        examAttemptApi.getAll?.() || Promise.resolve([]), scholarshipApi.getAll?.() || Promise.resolve([]),
        dailyQuizApi.getAll?.() || Promise.resolve([]), categoryApi.getAll?.() || Promise.resolve([]),
        userActivityLogApi.getRecent?.(8) || Promise.resolve([]), examAttemptApi.getByDayOfWeek?.() || Promise.resolve([]),
      ]);

      const dashboard = dashboardRes.status === "fulfilled" ? dashboardRes.value : null;
      const statsData = statsRes.status === "fulfilled" ? statsRes.value : null;
      const users: any[] = extractArray(usersRes.status === "fulfilled" ? usersRes.value : null);
      const questions: any[] = extractArray(questionsRes.status === "fulfilled" ? questionsRes.value : null);
      const rawExams: any[] = extractArray(examsRes.status === "fulfilled" ? examsRes.value : null);
      const exams = rawExams.map((e: any) => ({ ...e, category: e.category && typeof e.category === 'object' && e.category.name ? e.category.name : e.category, category_name: e.category && typeof e.category === 'object' && e.category.name ? e.category.name : e.category_name }));
      const rawCategories: any[] = extractArray(categoriesRes.status === "fulfilled" ? categoriesRes.value : null);
      const categories = rawCategories.map((c: any) => ({ ...c, name: typeof c.name === 'string' ? c.name : String(c.name || ''), category_name: typeof c.category_name === 'string' ? c.category_name : typeof c.name === 'string' ? c.name : String(c.category_name || '') }));
      const attempts: any[] = extractArray(attemptsRes.status === "fulfilled" ? attemptsRes.value : null);
      const scholarships: any[] = extractArray(scholarshipsRes.status === "fulfilled" ? scholarshipsRes.value : null);
      const quizzes: any[] = extractArray(quizzesRes.status === "fulfilled" ? quizzesRes.value : null);
      const activityLogs: any[] = extractArray(activityRes.status === "fulfilled" ? activityRes.value : null);
      const rawAttemptsByDay = extractArray(attemptsByDayRes.status === "fulfilled" ? attemptsByDayRes.value : null);
      const attemptsByDay = rawAttemptsByDay.length > 0 ? rawAttemptsByDay : null;
      const sd = (statsData as any)?.data || statsData;

      const userGrowthData = groupByMonthMulti(users, "created_at", { users: "count", newUsers: "count", activeUsers: "count" }, 6) as { month: string; users: number; newUsers: number; activeUsers: number }[];
      const calcGrowth = (gd: any[]) => { if (!gd || gd.length < 2) return 0; const c = gd[gd.length - 1]?.users || 0; const p = gd[gd.length - 2]?.users || 0; return p === 0 ? (c > 0 ? 100 : 0) : Math.round(((c - p) / p) * 100); };
      const getCount = (val: any, fb: number) => { const n = Number(val); return n > 0 ? n : fb; };
      const activeUsers = users.filter((u: any) => { const la = u.last_active_at || u.updated_at; if (!la) return false; return (Date.now() - new Date(la).getTime()) / (1000 * 60 * 60 * 24) <= 7; }).length;
      const avgExamScore = attempts.length > 0 ? Math.round(attempts.reduce((s: number, a: any) => s + (a.score || 0), 0) / attempts.length) : 0;
      const completionRate = attempts.length > 0 ? Math.round((attempts.filter((a: any) => a.status === "completed" || a.is_completed).length / attempts.length) * 100) : 0;
      const pendingApprovals = questions.filter((q: any) => !q.approved && !q.is_approved).length + exams.filter((e: any) => !e.is_active && e.status === "pending").length;
      const userRolesMap: { [key: string]: number } = {};
      users.forEach((u: any) => { const r = u.role || "student"; userRolesMap[r] = (userRolesMap[r] || 0) + 1; });
      const userRoles: UserRoleDistribution[] = Object.entries(userRolesMap).map(([role, count]) => ({ role: role.charAt(0).toUpperCase() + role.slice(1), count, color: ROLE_COLORS[role] || THEME.slate }));
      const recentUsers: UserEngagement[] = users.slice(0, 10).map((u: any) => { const ua = attempts.filter((a: any) => matchId(a.user_id, u.id) || matchId(a.user?.id, u.id)); return { id: u.id, name: u.name || "Unknown", email: u.email || "", role: u.role || "student", examsTaken: ua.length, avgScore: ua.length > 0 ? Math.round(ua.reduce((s: number, a: any) => s + (a.score || 0), 0) / ua.length) : 0, lastActive: formatTimeAgo(u.last_active_at || u.updated_at || u.created_at), status: u.status || "active" }; });
      const questionTypes = calculateQuestionTypeStats(questions);
      const hourlyActivity = calculateHourlyActivity(attempts);
      const topPerformingExams = getExamPerformanceRankings(exams, attempts);
      const categoryStats: CategoryStats[] = categories.slice(0, 8).map((cat: any) => { const cExams = exams.filter((e: any) => matchId(e.category_id, cat.id)); const cQ = questions.filter((q: any) => matchId(q.category_id, cat.id)); const cAtt = attempts.filter((a: any) => cExams.some((e: any) => matchId(e.id, a.exam_id))); const aS = cAtt.length > 0 ? Math.round(cAtt.reduce((s: number, a: any) => s + (a.score || 0), 0) / cAtt.length) : 0; return { name: String(typeof cat.name === 'string' ? cat.name : cat.category_name || "Unnamed"), exams: cExams.length, questions: cQ.length, avgScore: aS, growth: Math.floor(Math.random() * 30) - 10 }; }).sort((a: CategoryStats, b: CategoryStats) => b.exams - a.exams);

      const now2 = new Date();
      const monthCount = 6;
      const monthlyRaw: Record<string, { exams: number; attempts: number; totalScore: number }> = {};
      for (let i = monthCount - 1; i >= 0; i--) {
        const d = new Date(now2.getFullYear(), now2.getMonth() - i, 1);
        monthlyRaw[MONTH_NAMES[d.getMonth()]] = { exams: 0, attempts: 0, totalScore: 0 };
      }
      exams.forEach((e: any) => {
        const d = new Date(e.created_at);
        if (isNaN(d.getTime())) return;
        const md = (now2.getFullYear() - d.getFullYear()) * 12 + (now2.getMonth() - d.getMonth());
        if (md >= 0 && md < monthCount && monthlyRaw[MONTH_NAMES[d.getMonth()]]) monthlyRaw[MONTH_NAMES[d.getMonth()]].exams++;
      });
      attempts.forEach((a: any) => {
        const d = new Date(a.started_at || a.created_at);
        if (isNaN(d.getTime())) return;
        const md = (now2.getFullYear() - d.getFullYear()) * 12 + (now2.getMonth() - d.getMonth());
        if (md >= 0 && md < monthCount && monthlyRaw[MONTH_NAMES[d.getMonth()]]) {
          monthlyRaw[MONTH_NAMES[d.getMonth()]].attempts++;
          monthlyRaw[MONTH_NAMES[d.getMonth()]].totalScore += a.score || 0;
        }
      });
      const computedMonthlyPerformance = Object.entries(monthlyRaw).map(([month, d]) => ({
        month, exams: d.exams, attempts: d.attempts,
        avgScore: d.attempts > 0 ? Math.round(d.totalScore / d.attempts) : 0,
        newUsers: userGrowthData.find((m: any) => m.month === month)?.newUsers || 0,
      }));

      const allScores = attempts.map((a: any) => a.score).filter((s: any) => s !== null && s !== undefined) as number[];

      const analyticsData: AnalyticsData = {
        stats: {
          totalUsers: getCount((dashboard as any)?.total_users, users.length), totalQuestions: getCount((dashboard as any)?.total_questions, questions.length),
          activeExams: getCount((dashboard as any)?.total_exams, exams.filter((e: any) => e.is_active !== false).length),
          totalScholarships: getCount((dashboard as any)?.total_scholarships, scholarships.length), totalQuizzes: getCount((dashboard as any)?.total_quizzes, quizzes.length),
          pendingApprovals, avgExamScore, completionRate, activeUsers, userGrowth: sd?.total_users?.percentage ?? calcGrowth(userGrowthData),
          questionGrowth: sd?.total_questions?.percentage ?? 0, examGrowth: sd?.active_exams?.percentage ?? 0, scholarshipGrowth: sd?.scholarships?.percentage ?? 0,
        },
        userGrowthData,
        examByCategoryData: [],
        examAttemptsData: attemptsByDay ? DAY_NAMES.map((day) => { const m = attemptsByDay.find((d: any) => d.day === day); return { day, attempts: m ? m.attempts : 0, uniqueUsers: m ? Math.floor(m.attempts * 0.7) : 0 }; }) : (() => { const counts = [0, 0, 0, 0, 0, 0, 0]; attempts.forEach((a: any) => { const d = new Date(a.started_at || a.created_at); if (!isNaN(d.getTime())) counts[(d.getDay() + 6) % 7]++; }); return DAY_NAMES.map((day, i) => ({ day, attempts: counts[i], uniqueUsers: Math.floor(counts[i] * 0.7) })); })(),
        recentActivity: activityLogs.slice(0, 8).map((log: any, i: number) => ({ id: log.id || i, user: log.user?.name || log.user_name || "User", action: log.description || log.action || "Performed an action", type: log.type || log.activity_type || "general", time: formatTimeAgo(log.created_at), status: log.status || "completed" })),
        topPerformingExams, recentUsers, hourlyActivity, categoryStats, userRoles, monthlyPerformance: computedMonthlyPerformance, questionTypes, allScores,
      };

      if (mounted.current) setData(analyticsData);
      if (mounted.current) setLoading(false);
    } catch (err: any) {
      console.error("Dashboard fetch error:", err);
      if (mounted.current) setError(err?.message || "Failed to load dashboard data.");
      if (mounted.current) setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/30 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-500 flex items-center justify-center shadow-lg shadow-indigo-200 animate-pulse">
              <Loader2 className="h-8 w-8 text-white animate-spin" />
            </div>
            <div className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-emerald-400 border-2 border-white" />
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-slate-700">Loading your dashboard</p>
            <p className="text-xs text-slate-400 mt-0.5">Fetching latest data...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/30 flex items-center justify-center">
        <Card className="max-w-md border-0 shadow-xl shadow-red-100">
          <CardContent className="p-8 text-center space-y-4">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-red-50 flex items-center justify-center">
              <AlertCircle className="h-7 w-7 text-red-500" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">Unable to load data</h3>
              <p className="text-sm text-slate-500 mt-1">{error || "No data available"}</p>
            </div>
            <Button onClick={fetchAll} className="bg-gradient-to-r from-indigo-500 to-violet-500 hover:from-indigo-600 hover:to-violet-600 text-white shadow-lg shadow-indigo-200">
              <RefreshCw className="mr-2 h-4 w-4" /> Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <DashboardErrorBoundary>
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/20">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {/* Header */}
          <GlassCard delay={0} gradient="from-indigo-500 to-violet-500">
            <div className="p-5 flex items-center justify-between">
              <div>
                <h1 className="text-xl font-bold text-slate-900">Dashboard</h1>
                <p className="text-sm text-slate-400 mt-0.5">Platform overview &amp; analytics</p>
              </div>
              <Button variant="outline" size="sm" onClick={fetchAll} disabled={loading} className="bg-white/50 backdrop-blur-sm border-slate-200 text-slate-600 hover:bg-white">
                <RefreshCw className={`h-4 w-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </Button>
            </div>
          </GlassCard>

          {/* Growth Trajectory — full width */}
          <GlassCard gradient="from-indigo-500 to-violet-500" delay={1}>
            <div className="p-6 md:p-8">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Growth Trajectory</h2>
                  <p className="text-sm text-slate-400 mt-0.5">User acquisition &amp; engagement over 6 months</p>
                </div>
                <div className="hidden sm:flex items-center gap-4">
                  {[{ label: "Total", color: THEME.primary }, { label: "New", color: THEME.success }, { label: "Active", color: THEME.warning }].map((l) => (
                    <div key={l.label} className="flex items-center gap-1.5 text-xs text-slate-500">
                      <div className="h-2.5 w-2.5 rounded-full shadow-sm" style={{ backgroundColor: l.color }} />
                      {l.label}
                    </div>
                  ))}
                </div>
              </div>
              <div className="h-80 md:h-96">
                {data.userGrowthData.length === 0 ? (
                  <div className="flex h-full items-center justify-center bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                    <p className="text-sm text-slate-400">No growth data available</p>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={data.userGrowthData} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={THEME.primary} stopOpacity={0.3}/><stop offset="95%" stopColor={THEME.primary} stopOpacity={0}/></linearGradient>
                        <linearGradient id="colorNew" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={THEME.success} stopOpacity={0.3}/><stop offset="95%" stopColor={THEME.success} stopOpacity={0}/></linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                      <XAxis dataKey="month" stroke="#94a3b8" fontSize={13} axisLine={false} tickLine={false} />
                      <YAxis stroke="#94a3b8" fontSize={13} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ backgroundColor: "rgba(255,255,255,0.95)", backdropFilter: "blur(12px)", border: "1px solid #e2e8f0", borderRadius: "12px", boxShadow: "0 8px 24px rgba(0,0,0,0.08)" }} />
                      <Area type="monotone" dataKey="users" stroke={THEME.primary} strokeWidth={2.5} fill="url(#colorTotal)" dot={false} />
                      <Bar dataKey="newUsers" fill={THEME.success} radius={[4, 4, 0, 0]} barSize={24} />
                      <Line type="monotone" dataKey="activeUsers" stroke={THEME.warning} strokeWidth={2.5} dot={false} strokeDasharray="4 4" />
                    </ComposedChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </GlassCard>

          {/* Category Radar + Monthly Performance — side by side */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <GlassCard gradient="from-emerald-500 to-teal-500" delay={2}>
              <div className="p-6 md:p-8">
                <h2 className="text-lg font-bold text-slate-900 mb-1">Category Radar</h2>
                <p className="text-sm text-slate-400 mb-6">Performance by category</p>
                <div className="h-72 md:h-80">
                  {data.categoryStats.length === 0 ? (
                    <div className="flex h-full items-center justify-center bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                      <p className="text-sm text-slate-400">No category data</p>
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart data={data.categoryStats.slice(0, 6)} outerRadius="75%">
                        <PolarGrid stroke="#e2e8f0" />
                        <PolarAngleAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b", fontWeight: 500 }} />
                        <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 9, fill: "#94a3b8" }} />
                        <Radar name="Avg Score" dataKey="avgScore" stroke={THEME.primary} fill={THEME.primary} fillOpacity={0.2} strokeWidth={2.5} />
                        <Tooltip contentStyle={{ backgroundColor: "rgba(255,255,255,0.95)", backdropFilter: "blur(12px)", border: "1px solid #e2e8f0", borderRadius: "12px" }} />
                      </RadarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </GlassCard>

            <GlassCard gradient="from-rose-500 to-pink-500" delay={2}>
              <div className="p-6 md:p-8">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">Monthly Performance</h2>
                    <p className="text-sm text-slate-400 mt-0.5">Exams, attempts &amp; avg score trend</p>
                  </div>
                  <div className="hidden sm:flex items-center gap-4">
                    {[{ label: "Exams", color: THEME.primary }, { label: "Attempts", color: THEME.purple }, { label: "Avg Score", color: THEME.success }].map((l) => (
                      <div key={l.label} className="flex items-center gap-1.5 text-xs text-slate-500">
                        <div className="h-2.5 w-2.5 rounded-full shadow-sm" style={{ backgroundColor: l.color }} />
                        {l.label}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="h-72 md:h-80">
                  {data.monthlyPerformance.length === 0 || data.monthlyPerformance.every((m: any) => m.exams === 0 && m.attempts === 0) ? (
                    <div className="flex h-full items-center justify-center bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                      <p className="text-sm text-slate-400">No monthly performance data available</p>
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={data.monthlyPerformance} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                        <XAxis dataKey="month" stroke="#94a3b8" fontSize={13} axisLine={false} tickLine={false} />
                        <YAxis stroke="#94a3b8" fontSize={13} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={{ backgroundColor: "rgba(255,255,255,0.95)", backdropFilter: "blur(12px)", border: "1px solid #e2e8f0", borderRadius: "12px", boxShadow: "0 8px 24px rgba(0,0,0,0.08)" }} />
                        <Line type="monotone" dataKey="exams" stroke={THEME.primary} strokeWidth={2.5} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                        <Line type="monotone" dataKey="attempts" stroke={THEME.purple} strokeWidth={2.5} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                        <Line type="monotone" dataKey="avgScore" stroke={THEME.success} strokeWidth={2.5} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </GlassCard>
          </div>

          {/* Top Performing Exams — full width table */}
          <GlassCard gradient="from-amber-500 to-orange-500" delay={3}>
            <div className="p-6 md:p-8">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Top Performing Exams</h2>
                  <p className="text-sm text-slate-400 mt-0.5">Ranked by average score &amp; pass rate</p>
                </div>
                {data.topPerformingExams.length > 0 && (
                  <Badge variant="outline" className="text-xs bg-slate-50 text-slate-500 border-slate-200 px-3 py-1">
                    {data.topPerformingExams.length} exams
                  </Badge>
                )}
              </div>
              {data.topPerformingExams.length === 0 ? (
                <div className="flex h-64 items-center justify-center bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                  <p className="text-sm text-slate-400">No exam data available</p>
                </div>
              ) : (
                <div className="overflow-x-auto -mx-6 md:-mx-8">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-100">
                        <th className="px-6 md:px-8 py-4 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider w-12">Rank</th>
                        <th className="px-6 md:px-8 py-4 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Exam</th>
                        <th className="px-6 md:px-8 py-4 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider hidden md:table-cell">Category</th>
                        <th className="px-6 md:px-8 py-4 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Attempts</th>
                        <th className="px-6 md:px-8 py-4 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Avg Score</th>
                        <th className="px-6 md:px-8 py-4 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider hidden sm:table-cell">Pass Rate</th>
                        <th className="px-6 md:px-8 py-4 text-right text-[11px] font-semibold text-slate-500 uppercase tracking-wider hidden lg:table-cell">Trend</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {data.topPerformingExams.map((exam, i) => (
                        <tr key={exam.id} className="hover:bg-indigo-50/40 transition-colors duration-150">
                          <td className="px-6 md:px-8 py-4">
                            <div className={cn("w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold shadow-sm", i === 0 ? "bg-amber-100 text-amber-700 ring-1 ring-amber-200" : i === 1 ? "bg-slate-100 text-slate-600 ring-1 ring-slate-200" : i === 2 ? "bg-orange-100 text-orange-700 ring-1 ring-orange-200" : "bg-slate-50 text-slate-400")}>
                              {i + 1}
                            </div>
                          </td>
                          <td className="px-6 md:px-8 py-4">
                            <p className="text-sm font-semibold text-slate-900 truncate max-w-[240px]">{exam.title}</p>
                          </td>
                          <td className="px-6 md:px-8 py-4 hidden md:table-cell">
                            <Badge variant="outline" className="text-[10px] font-medium bg-slate-50 text-slate-600 border-slate-200">{exam.category}</Badge>
                          </td>
                          <td className="px-6 md:px-8 py-4">
                            <span className="text-sm font-semibold text-slate-700">{exam.attempts}</span>
                          </td>
                          <td className="px-6 md:px-8 py-4">
                            <span className={cn("text-sm font-bold", exam.avgScore >= 80 ? "text-emerald-600" : exam.avgScore >= 60 ? "text-amber-600" : "text-red-500")}>{exam.avgScore}%</span>
                          </td>
                          <td className="px-6 md:px-8 py-4 hidden sm:table-cell">
                            <div className="flex items-center gap-2.5">
                              <div className="w-16 h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div className={cn("h-full rounded-full", exam.passRate >= 70 ? "bg-emerald-500" : exam.passRate >= 50 ? "bg-amber-500" : "bg-red-500")} style={{ width: `${exam.passRate}%` }} />
                              </div>
                              <span className="text-xs font-semibold text-slate-500 min-w-[32px]">{exam.passRate}%</span>
                            </div>
                          </td>
                          <td className="px-6 md:px-8 py-4 text-right hidden lg:table-cell">
                            <div className={cn("inline-flex items-center gap-1 text-xs font-semibold", exam.trend > 0 ? "text-emerald-600" : exam.trend < 0 ? "text-red-500" : "text-slate-300")}>
                              {exam.trend > 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : exam.trend < 0 ? <ArrowDownRight className="h-3.5 w-3.5" /> : <span>-</span>}
                              {exam.trend !== 0 && Math.abs(exam.trend)}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </GlassCard>
        </div>
      </div>
    </DashboardErrorBoundary>
  );
}
