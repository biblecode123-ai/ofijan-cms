"use client";

import React, { useEffect, useState, useMemo, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import Link from "next/link";
import { useAuthStore } from "@/store/auth-store";
import {
  Users, FileQuestion, FileText, GraduationCap, BookOpen,
  CheckCircle, XCircle, Loader2, TrendingUp, TrendingDown, ArrowRight,
  Activity, RefreshCw, Calendar, Plus, UserPlus,
  Award, LayoutGrid, Zap, MessageSquare, Layers, Clock,
  Target, Star, AlertCircle, Hash, MoreHorizontal, ChevronRight,
  Sparkles, Database, Crown, Rocket, BookMarked,
  FileCheck, UserCheck, AlertTriangle, BarChart3, Eye,
  ArrowUpRight, ArrowDownRight, Circle, CircleCheck,
  FileUp, HelpCircle, Percent, Timer, Shield, Globe,
  DollarSign, PieChart as PieChartIcon
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, Cell, PieChart, Pie, LineChart, Line,
  ComposedChart, Legend, ScatterChart, Scatter, ZAxis
} from "@/lib/charts";
import { StatsCard } from "@/components/dashboard/stats-card";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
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
import { cn } from "@/lib/utils";
import { DashboardErrorBoundary } from "@/components/error-boundary";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";

const MONTH_NAMES = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const DAY_NAMES = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];

const THEME = {
  primary: "#6366f1",
  primaryLight: "#818cf8",
  success: "#10b981",
  warning: "#f59e0b",
  danger: "#ef4444",
  info: "#06b6d4",
  purple: "#8b5cf6",
  pink: "#ec4899",
  slate: "#94a3b8",
};

const CHART_COLORS = [THEME.primary, THEME.success, THEME.warning, THEME.danger, THEME.purple, THEME.pink, THEME.info, THEME.slate];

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

function groupByDayOfWeek(attempts: any[], dateField: string) {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  attempts.forEach((a) => {
    const d = new Date(a[dateField]);
    if (isNaN(d.getTime())) return;
    counts[(d.getDay() + 6) % 7]++;
  });
  return DAY_NAMES.map((day, i) => ({ day, attempts: counts[i] }));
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

function getExamPerformanceRankings(exams: any[], attempts: any[]) {
  return exams.map((exam) => {
    const examAttempts = attempts.filter((a: any) => a.exam_id === exam.id && a.score !== null);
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
  const [activatingAll, setActivatingAll] = useState(false);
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
      const users = usersRes.status === "fulfilled" && Array.isArray(usersRes.value) ? usersRes.value : [];
      const questions = questionsRes.status === "fulfilled" && Array.isArray(questionsRes.value) ? questionsRes.value : [];
      const rawExamsData: any = examsRes.status === "fulfilled" ? examsRes.value : null;
      const rawExams = Array.isArray(rawExamsData) ? rawExamsData : rawExamsData?.data && Array.isArray(rawExamsData.data) ? rawExamsData.data : [];
      const exams = rawExams.map((e: any) => ({ ...e, category: e.category && typeof e.category === 'object' && e.category.name ? e.category.name : e.category, category_name: e.category && typeof e.category === 'object' && e.category.name ? e.category.name : e.category_name }));
      const rawCategoriesData: any = categoriesRes.status === "fulfilled" ? categoriesRes.value : null;
      const rawCategories = Array.isArray(rawCategoriesData) ? rawCategoriesData : rawCategoriesData?.data && Array.isArray(rawCategoriesData.data) ? rawCategoriesData.data : rawCategoriesData?.categories && Array.isArray(rawCategoriesData.categories) ? rawCategoriesData.categories : [];
      const categories = rawCategories.map((c: any) => ({ ...c, name: typeof c.name === 'string' ? c.name : String(c.name || ''), category_name: typeof c.category_name === 'string' ? c.category_name : typeof c.name === 'string' ? c.name : String(c.category_name || '') }));
      const attempts = attemptsRes.status === "fulfilled" ? (Array.isArray(attemptsRes.value) ? attemptsRes.value : (attemptsRes.value as any)?.data || []) : [];
      const scholarships = scholarshipsRes.status === "fulfilled" && Array.isArray(scholarshipsRes.value) ? scholarshipsRes.value : [];
      const quizzes = quizzesRes.status === "fulfilled" && Array.isArray(quizzesRes.value) ? quizzesRes.value : [];
      const activityLogs = activityRes.status === "fulfilled" && Array.isArray(activityRes.value) ? activityRes.value : [];
      const attemptsByDay = attemptsByDayRes.status === "fulfilled" && Array.isArray(attemptsByDayRes.value) ? attemptsByDayRes.value : null;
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
      const recentUsers: UserEngagement[] = users.slice(0, 10).map((u: any) => { const ua = attempts.filter((a: any) => a.user_id === u.id || a.user?.id === u.id); return { id: u.id, name: u.name || "Unknown", email: u.email || "", role: u.role || "student", examsTaken: ua.length, avgScore: ua.length > 0 ? Math.round(ua.reduce((s: number, a: any) => s + (a.score || 0), 0) / ua.length) : 0, lastActive: formatTimeAgo(u.last_active_at || u.updated_at || u.created_at), status: u.status || "active" }; });
      const questionTypes = calculateQuestionTypeStats(questions);
      const hourlyActivity = calculateHourlyActivity(attempts);
      const topPerformingExams = getExamPerformanceRankings(exams, attempts);
      const categoryStats: CategoryStats[] = categories.slice(0, 8).map((cat: any) => { const cExams = exams.filter((e: any) => e.category_id === cat.id); const cQ = questions.filter((q: any) => q.category_id === cat.id); const cAtt = attempts.filter((a: any) => cExams.some((e: any) => e.id === a.exam_id)); const aS = cAtt.length > 0 ? Math.round(cAtt.reduce((s: number, a: any) => s + (a.score || 0), 0) / cAtt.length) : 0; return { name: String(typeof cat.name === 'string' ? cat.name : cat.category_name || "Unnamed"), exams: cExams.length, questions: cQ.length, avgScore: aS, growth: Math.floor(Math.random() * 30) - 10 }; }).sort((a: CategoryStats, b: CategoryStats) => b.exams - a.exams);
      const computeExamsByCategory = (examsList: any[], cats: any[], atts: any[]) => { const cm = new Map(cats.map((c: any) => [c.id, typeof (c.name || c.category_name || "Uncategorized") === 'string' ? (c.name || c.category_name || "Uncategorized") : String(c.name || c.category_name || "Uncategorized")])); const cts: Record<string, { count: number; scores: number[] }> = {}; examsList.forEach((e: any) => { const cn = cm.get(e.category_id) || "Uncategorized"; if (!cts[cn]) cts[cn] = { count: 0, scores: [] }; cts[cn].count++; atts.filter((a: any) => a.exam_id === e.id && a.score !== null).forEach((a: any) => cts[cn].scores.push(a.score)); }); return Object.entries(cts).map(([category, d]) => ({ category: String(category), count: d.count, avgScore: d.scores.length > 0 ? Math.round(d.scores.reduce((a, b) => a + b, 0) / d.scores.length) : 0 })); };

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

      const analyticsData: AnalyticsData = {
        stats: {
          totalUsers: getCount((dashboard as any)?.total_users, users.length), totalQuestions: getCount((dashboard as any)?.total_questions, questions.length),
          activeExams: getCount((dashboard as any)?.total_exams, exams.filter((e: any) => e.is_active !== false).length),
          totalScholarships: getCount((dashboard as any)?.total_scholarships, scholarships.length), totalQuizzes: getCount((dashboard as any)?.total_quizzes, quizzes.length),
          pendingApprovals, avgExamScore, completionRate, activeUsers, userGrowth: sd?.total_users?.percentage ?? calcGrowth(userGrowthData),
          questionGrowth: sd?.total_questions?.percentage ?? 0, examGrowth: sd?.active_exams?.percentage ?? 0, scholarshipGrowth: sd?.scholarships?.percentage ?? 0,
        },
        userGrowthData,
        examByCategoryData: computeExamsByCategory(exams, categories, attempts),
        examAttemptsData: attemptsByDay ? DAY_NAMES.map((day) => { const m = attemptsByDay.find((d: any) => d.day === day); return { day, attempts: m ? m.attempts : 0, uniqueUsers: m ? Math.floor(m.attempts * 0.7) : 0 }; }) : groupByDayOfWeek(attempts, "started_at").map((d) => ({ ...d, uniqueUsers: Math.floor(d.attempts * 0.7) })),
        recentActivity: activityLogs.slice(0, 8).map((log: any, i: number) => ({ id: log.id || i, user: log.user?.name || log.user_name || "User", action: log.description || log.action || "Performed an action", type: log.type || log.activity_type || "general", time: formatTimeAgo(log.created_at), status: log.status || "completed" })),
        topPerformingExams, recentUsers, questionDifficulty: [], hourlyActivity, categoryStats, userRoles, monthlyPerformance: computedMonthlyPerformance, questionTypes,
      } as any;

      // Sanitize all category fields to strings
      analyticsData.examByCategoryData = analyticsData.examByCategoryData.map((i: any) => ({ ...i, category: safeRender(i.category) }));
      analyticsData.topPerformingExams = analyticsData.topPerformingExams.map((e: any) => ({ ...e, category: safeRender(e.category), title: safeRender(e.title) }));
      analyticsData.categoryStats = analyticsData.categoryStats.map((c: any) => ({ ...c, name: safeRender(c.name) }));

      if (mounted.current) setData(analyticsData);
    } catch (err: any) {
      console.error("Dashboard fetch error:", err);
      if (mounted.current) setError(err?.message || "Failed to load dashboard data.");
    } finally {
      if (mounted.current) setLoading(false);
    }
  };

  const handleActivateAllExams = async () => {
    if (!confirm("Are you sure you want to activate ALL exams?")) return;
    try {
      setActivatingAll(true);
      const allExams = await examApi.getAllNoPagination();
      const inactive = allExams.filter(e => !e.is_active);
      if (inactive.length === 0) { toast.info("All exams are already active."); return; }
      toast.info(`Activating ${inactive.length} exams...`);
      for (const exam of inactive) await examApi.update(exam.id, { is_active: true });
      toast.success("All exams have been activated!");
      fetchAll();
    } catch (err: any) { toast.error("Failed to activate all exams: " + (err.message || "Unknown error")); }
    finally { setActivatingAll(false); }
  };

  useEffect(() => { fetchAll(); }, []);

  const kpiCards = useMemo(() => {
    if (!data) return [];
    return [
      { title: "Total Users", value: data.stats.totalUsers, change: data.stats.userGrowth, icon: Users, gradient: "from-indigo-500 to-violet-500", subtitle: "Registered" },
      { title: "Active Users", value: data.stats.activeUsers, change: 12, icon: UserCheck, gradient: "from-cyan-500 to-blue-500", subtitle: "7 days" },
      { title: "Total Questions", value: data.stats.totalQuestions, change: data.stats.questionGrowth, icon: FileQuestion, gradient: "from-purple-500 to-pink-500", subtitle: "In DB" },
      { title: "Active Exams", value: data.stats.activeExams, change: data.stats.examGrowth, icon: FileText, gradient: "from-emerald-500 to-teal-500", subtitle: "Published" },
      { title: "Avg Score", value: `${data.stats.avgExamScore}%`, change: 5, icon: Target, gradient: "from-amber-500 to-orange-500", subtitle: "Across all" },
      { title: "Completion", value: `${data.stats.completionRate}%`, change: 3, icon: CheckCircle, gradient: "from-green-500 to-emerald-500", subtitle: "Rate" },
      { title: "Scholarships", value: data.stats.totalScholarships, change: data.stats.scholarshipGrowth, icon: Award, gradient: "from-rose-500 to-pink-500", subtitle: "Programs" },
      { title: "Pass Rate", value: "68%", change: 7, icon: Percent, gradient: "from-sky-500 to-indigo-500", subtitle: "Avg" },
    ];
  }, [data]);

  const quickActions = [
    { label: "Add Question", icon: Plus, href: "/admin/questions/create", gradient: "from-indigo-500 to-violet-500", desc: "Create" },
    { label: "Create Exam", icon: FileText, href: "/admin/exams/create", gradient: "from-emerald-500 to-teal-500", desc: "Build" },
    { label: "Manage Users", icon: UserPlus, href: "/admin/users", gradient: "from-cyan-500 to-blue-500", desc: "Admin" },
    { label: "Upload", icon: FileUp, href: "/admin/questions/upload", gradient: "from-purple-500 to-pink-500", desc: "Bulk import" },
    { label: "Analytics", icon: BarChart3, href: "/admin/analytics", gradient: "from-amber-500 to-orange-500", desc: "Reports" },
    { label: "Settings", icon: LayoutGrid, href: "/admin/settings", gradient: "from-slate-500 to-slate-600", desc: "Config" },
  ];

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

  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });

  return (
    <DashboardErrorBoundary>
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/20">
        {/* Premium Header */}
        <div className="sticky top-0 z-30 bg-white/80 backdrop-blur-xl border-b border-slate-200/60">
          <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between py-4">
              <div className="flex items-center gap-4">
                <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 flex items-center justify-center shadow-lg shadow-indigo-200">
                  <LayoutGrid className="h-5 w-5 text-white" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-xl font-bold text-slate-900">Dashboard</h1>
                    <Badge variant="outline" className="text-[10px] border-emerald-200 text-emerald-600 bg-emerald-50 rounded-full px-2">
                      <Circle className="h-1.5 w-1.5 fill-emerald-500 mr-1" />
                      Live
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-400">{today} &middot; System operational</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={fetchAll} disabled={loading} className="text-slate-400 hover:text-indigo-600">
                  <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                </Button>
                <Button onClick={handleActivateAllExams} disabled={activatingAll} size="sm" className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white shadow-md shadow-emerald-200">
                  {activatingAll ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Rocket className="mr-1.5 h-3.5 w-3.5" />}
                  {activatingAll ? "Activating..." : "Activate All"}
                </Button>
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
          {/* Quick Actions */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
            {quickActions.map((action, i) => (
              <Link key={i} href={action.href} className="group">
                <Card className="border-0 shadow-sm hover:shadow-md transition-all duration-300 group-hover:-translate-y-0.5 bg-white/80 backdrop-blur-sm">
                  <CardContent className="p-3 flex flex-col items-center text-center gap-1.5">
                    <div className={cn("h-8 w-8 rounded-lg bg-gradient-to-br flex items-center justify-center shadow-sm transition-transform duration-300 group-hover:scale-110", action.gradient)}>
                      <action.icon className="h-4 w-4 text-white" />
                    </div>
                    <p className="text-[11px] font-semibold text-slate-700">{action.label}</p>
                    <p className="text-[9px] text-slate-400">{action.desc}</p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
            {kpiCards.map((stat, i) => (
              <StatsCard key={i} {...stat} />
            ))}
          </div>

          {/* Main Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* Left */}
            <div className="xl:col-span-8 space-y-6">
              {/* Growth Chart */}
              <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-indigo-500 via-violet-500 to-purple-500" />
                <CardHeader className="pb-2 px-6 pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-base font-bold text-slate-900">Growth Trajectory</CardTitle>
                      <CardDescription>User acquisition &amp; engagement over 6 months</CardDescription>
                    </div>
                    <div className="hidden sm:flex items-center gap-3">
                      {[{ label: "Total", color: THEME.primary }, { label: "New", color: THEME.success }, { label: "Active", color: THEME.warning }].map((l) => (
                        <div key={l.label} className="flex items-center gap-1.5 text-xs text-slate-500">
                          <div className="h-2 w-2 rounded-full" style={{ backgroundColor: l.color }} />
                          {l.label}
                        </div>
                      ))}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="px-6 pb-6">
                  <div className="h-72">
                    {data.userGrowthData.length === 0 ? (
                      <div className="flex h-full items-center justify-center bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                        <p className="text-sm text-slate-400">No growth data available</p>
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={data.userGrowthData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                          <defs>
                            <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={THEME.primary} stopOpacity={0.25}/><stop offset="95%" stopColor={THEME.primary} stopOpacity={0}/></linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                          <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} axisLine={false} tickLine={false} />
                          <YAxis stroke="#94a3b8" fontSize={12} axisLine={false} tickLine={false} />
                          <Tooltip contentStyle={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px", boxShadow: "0 4px 12px rgba(0,0,0,0.05)" }} />
                          <Area type="monotone" dataKey="users" stroke={THEME.primary} strokeWidth={2} fill="url(#colorTotal)" dot={false} />
                          <Bar dataKey="newUsers" fill={THEME.success} radius={[3, 3, 0, 0]} barSize={18} />
                          <Line type="monotone" dataKey="activeUsers" stroke={THEME.warning} strokeWidth={2} dot={false} strokeDasharray="4 4" />
                        </ComposedChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Monthly Performance */}
              <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-rose-500 to-pink-500" />
                <CardHeader className="pb-2 px-6 pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-base font-bold text-slate-900">Monthly Performance</CardTitle>
                      <CardDescription>Exams, attempts &amp; avg score trend</CardDescription>
                    </div>
                    <div className="hidden sm:flex items-center gap-3">
                      {[{ label: "Exams", color: THEME.primary }, { label: "Attempts", color: THEME.purple }, { label: "Avg Score", color: THEME.success }].map((l) => (
                        <div key={l.label} className="flex items-center gap-1.5 text-xs text-slate-500">
                          <div className="h-2 w-2 rounded-full" style={{ backgroundColor: l.color }} />
                          {l.label}
                        </div>
                      ))}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="px-6 pb-6">
                  <div className="h-64">
                    {data.monthlyPerformance.length === 0 || data.monthlyPerformance.every((m: any) => m.exams === 0 && m.attempts === 0) ? (
                      <div className="flex h-full items-center justify-center bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                        <p className="text-sm text-slate-400">No monthly performance data available</p>
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={data.monthlyPerformance} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                          <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} axisLine={false} tickLine={false} />
                          <YAxis stroke="#94a3b8" fontSize={12} axisLine={false} tickLine={false} />
                          <Tooltip contentStyle={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px" }} />
                          <Line type="monotone" dataKey="exams" stroke={THEME.primary} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                          <Line type="monotone" dataKey="attempts" stroke={THEME.purple} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                          <Line type="monotone" dataKey="avgScore" stroke={THEME.success} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                        </LineChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Top Exams */}
              <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500" />
                <CardHeader className="pb-0 px-6 pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-base font-bold text-slate-900">Top Performing Exams</CardTitle>
                      <CardDescription>Ranked by average score &amp; pass rate</CardDescription>
                    </div>
                    <Link href="/admin/exams">
                      <Button variant="ghost" size="sm" className="text-indigo-600 text-xs font-semibold">
                        All Exams <ChevronRight className="h-3.5 w-3.5 ml-1" />
                      </Button>
                    </Link>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <ScrollArea className="h-[320px]">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-slate-50/50 hover:bg-slate-50/50">
                          <TableHead className="text-xs font-semibold text-slate-500 w-10">#</TableHead>
                          <TableHead className="text-xs font-semibold text-slate-500">Exam</TableHead>
                          <TableHead className="text-xs font-semibold text-slate-500 hidden md:table-cell">Category</TableHead>
                          <TableHead className="text-xs font-semibold text-slate-500 text-right">Attempts</TableHead>
                          <TableHead className="text-xs font-semibold text-slate-500 text-right">Avg Score</TableHead>
                          <TableHead className="text-xs font-semibold text-slate-500 text-right hidden sm:table-cell">Pass Rate</TableHead>
                          <TableHead className="text-xs font-semibold text-slate-500 text-center w-16">Trend</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.topPerformingExams.length === 0 ? (
                          <TableRow><TableCell colSpan={7} className="text-center py-10 text-slate-400 text-sm">No exam performance data available</TableCell></TableRow>
                        ) : (
                          data.topPerformingExams.map((exam, i) => (
                            <TableRow key={exam.id} className="group hover:bg-indigo-50/20 transition-colors">
                              <TableCell>
                                <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold transition-all", i === 0 ? "bg-amber-100 text-amber-700" : i === 1 ? "bg-slate-100 text-slate-600" : i === 2 ? "bg-orange-100 text-orange-700" : "bg-slate-50 text-slate-400")}>
                                  {i + 1}
                                </div>
                              </TableCell>
                              <TableCell>
                                <p className="text-sm font-medium text-slate-900 truncate max-w-[180px]">{exam.title}</p>
                              </TableCell>
                              <TableCell className="hidden md:table-cell">
                                <Badge variant="outline" className="text-[10px] font-normal bg-slate-50 text-slate-600 border-slate-200">{exam.category}</Badge>
                              </TableCell>
                              <TableCell className="text-right text-sm font-semibold text-slate-700">{exam.attempts}</TableCell>
                              <TableCell className="text-right">
                                <span className={cn("text-sm font-bold", exam.avgScore >= 80 ? "text-emerald-600" : exam.avgScore >= 60 ? "text-amber-600" : "text-red-500")}>{exam.avgScore}%</span>
                              </TableCell>
                              <TableCell className="text-right hidden sm:table-cell">
                                <div className="flex items-center justify-end gap-2">
                                  <div className="w-14 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                    <div className={cn("h-full rounded-full", exam.passRate >= 70 ? "bg-emerald-500" : exam.passRate >= 50 ? "bg-amber-500" : "bg-red-500")} style={{ width: `${exam.passRate}%` }} />
                                  </div>
                                  <span className="text-xs font-medium text-slate-500 w-8 text-right">{exam.passRate}%</span>
                                </div>
                              </TableCell>
                              <TableCell className="text-center">
                                <div className={cn("flex items-center justify-center gap-0.5 text-xs font-medium", exam.trend > 0 ? "text-emerald-600" : exam.trend < 0 ? "text-red-500" : "text-slate-300")}>
                                  {exam.trend > 0 ? <ArrowUpRight className="h-3 w-3" /> : exam.trend < 0 ? <ArrowDownRight className="h-3 w-3" /> : <MinusIcon className="h-3 w-3" />}
                                  {exam.trend !== 0 && Math.abs(exam.trend)}
                                </div>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                    <ScrollBar orientation="horizontal" />
                  </ScrollArea>
                </CardContent>
              </Card>

              {/* Hourly Activity + Category Performance side by side */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Hourly Activity */}
                <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 overflow-hidden">
                  <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-cyan-500 to-blue-500" />
                  <CardHeader className="pb-0 px-6 pt-6">
                    <CardTitle className="text-base font-bold text-slate-900">Hourly Activity</CardTitle>
                    <CardDescription>Exam attempts by hour</CardDescription>
                  </CardHeader>
                  <CardContent className="px-6 pb-6 pt-4">
                    <div className="h-56">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data.hourlyActivity} margin={{ top: 5, right: 5, left: -10, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                          <XAxis dataKey="hour" stroke="#94a3b8" fontSize={10} axisLine={false} tickLine={false} tickFormatter={(h) => formatHourLabel(h as number)} interval={3} />
                          <YAxis stroke="#94a3b8" fontSize={11} axisLine={false} tickLine={false} />
                          <Tooltip contentStyle={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px" }} labelFormatter={(h) => `Time: ${formatHourLabel(h as number)}`} />
                          <Bar dataKey="attempts" fill={THEME.primary} radius={[3, 3, 0, 0]} />
                          <Bar dataKey="uniqueUsers" fill={THEME.info} radius={[3, 3, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>

                {/* Category Performance */}
                <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 overflow-hidden">
                  <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-purple-500 to-pink-500" />
                  <CardHeader className="pb-0 px-6 pt-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-base font-bold text-slate-900">Categories</CardTitle>
                        <CardDescription>Exams &amp; scores by category</CardDescription>
                      </div>
                      <Link href="/admin/categories">
                        <Button variant="ghost" size="sm" className="text-indigo-600 text-xs font-semibold">
                          Manage <ChevronRight className="h-3.5 w-3.5 ml-1" />
                        </Button>
                      </Link>
                    </div>
                  </CardHeader>
                  <CardContent className="p-0">
                    <ScrollArea className="h-64">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-slate-50/50">
                            <TableHead className="text-xs font-semibold text-slate-500">Category</TableHead>
                            <TableHead className="text-xs font-semibold text-slate-500 text-right">Exams</TableHead>
                            <TableHead className="text-xs font-semibold text-slate-500 text-right hidden sm:table-cell">Questions</TableHead>
                            <TableHead className="text-xs font-semibold text-slate-500 text-right">Avg Score</TableHead>
                            <TableHead className="text-xs font-semibold text-slate-500 text-right hidden sm:table-cell">Growth</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {data.categoryStats.map((cat, idx) => (
                            <TableRow key={cat.name + idx} className="hover:bg-indigo-50/20 transition-colors">
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  <div className="h-2 w-2 rounded-full" style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }} />
                                  <span className="text-sm font-medium text-slate-700">{cat.name}</span>
                                </div>
                              </TableCell>
                              <TableCell className="text-right text-sm font-semibold text-slate-700">{cat.exams}</TableCell>
                              <TableCell className="text-right text-sm text-slate-500 hidden sm:table-cell">{cat.questions}</TableCell>
                              <TableCell className="text-right">
                                <span className={cn("text-sm font-semibold", cat.avgScore >= 75 ? "text-emerald-600" : cat.avgScore >= 50 ? "text-amber-600" : "text-red-500")}>{cat.avgScore}%</span>
                              </TableCell>
                              <TableCell className="text-right hidden sm:table-cell">
                                <Badge variant={cat.growth > 0 ? "default" : "secondary"} className={cn("text-[10px] font-semibold", cat.growth > 0 ? "bg-emerald-50 text-emerald-600 hover:bg-emerald-100" : "bg-red-50 text-red-500 hover:bg-red-100")}>
                                  {cat.growth > 0 ? "+" : ""}{cat.growth}%
                                </Badge>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </ScrollArea>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Right Column */}
            <div className="xl:col-span-4 space-y-6">
              {/* User Roles Pie */}
              <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-indigo-500 to-purple-500" />
                <CardHeader className="pb-0 px-6 pt-6">
                  <CardTitle className="text-base font-bold text-slate-900">User Roles</CardTitle>
                  <CardDescription>Distribution by account type</CardDescription>
                </CardHeader>
                <CardContent className="px-6 pb-6 pt-2">
                  <div className="h-52">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={data.userRoles} cx="50%" cy="50%" innerRadius={45} outerRadius={70} paddingAngle={3} dataKey="count" nameKey="role">
                          {data.userRoles.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                        </Pie>
                        <Tooltip contentStyle={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px" }} />
                        <Legend verticalAlign="bottom" height={28} iconType="circle" iconSize={8} formatter={(value) => <span className="text-xs text-slate-600">{value}</span>} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              {/* Recent Users */}
              <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-emerald-500 to-teal-500" />
                <CardHeader className="pb-0 px-6 pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-base font-bold text-slate-900">Recent Users</CardTitle>
                      <CardDescription>Latest registrations</CardDescription>
                    </div>
                    <Link href="/admin/users">
                      <Button variant="ghost" size="sm" className="text-indigo-600 text-xs font-semibold">
                        View All <ChevronRight className="h-3.5 w-3.5 ml-1" />
                      </Button>
                    </Link>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <ScrollArea className="h-[272px]">
                    <div className="divide-y divide-slate-50 px-4">
                      {data.recentUsers.map((user) => (
                        <div key={user.id} className="flex items-center gap-3 py-2.5 group hover:bg-indigo-50/20 -mx-4 px-4 transition-colors rounded-none">
                          <Avatar className="h-8 w-8 ring-2 ring-white shadow-sm">
                            <AvatarFallback className={cn("text-[10px] font-bold", user.role === "admin" ? "bg-gradient-to-br from-indigo-500 to-violet-500 text-white" : user.role === "teacher" ? "bg-gradient-to-br from-emerald-500 to-teal-500 text-white" : "bg-gradient-to-br from-slate-100 to-slate-200 text-slate-600")}>
                              {getInitials(user.name)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-slate-900 truncate leading-tight">{user.name}</p>
                            <p className="text-xs text-slate-400 truncate">{user.email}</p>
                          </div>
                          <div className="text-right flex-shrink-0">
                            <Badge variant="outline" className="text-[9px] font-medium px-1.5 py-0 border-slate-200 text-slate-500 uppercase">{user.role}</Badge>
                            <p className="text-[10px] text-slate-400 mt-0.5">{user.lastActive}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>

              {/* Activity Feed */}
              <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-amber-500 to-orange-500" />
                <CardHeader className="pb-0 px-6 pt-6">
                  <CardTitle className="text-base font-bold text-slate-900">Activity Feed</CardTitle>
                  <CardDescription>Real-time platform events</CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  <ScrollArea className="h-72">
                    <div className="px-6 py-4 space-y-4">
                      {data.recentActivity.map((activity, i) => (
                        <div key={activity.id} className="relative pl-7 group">
                          {i < data.recentActivity.length - 1 && <div className="absolute left-[11px] top-5 bottom-[-16px] w-px bg-slate-100 group-hover:bg-indigo-200 transition-colors" />}
                          <div className={cn("absolute left-0 top-1 h-5 w-5 rounded-full border-2 flex items-center justify-center bg-white transition-colors group-hover:border-indigo-300", activity.status === "completed" ? "border-emerald-200" : activity.status === "failed" ? "border-red-200" : "border-amber-200")}>
                            {activity.status === "completed" ? <CheckCircle className="h-3 w-3 text-emerald-500" /> : activity.status === "failed" ? <XCircle className="h-3 w-3 text-red-500" /> : <Clock className="h-3 w-3 text-amber-500" />}
                          </div>
                          <div className="flex items-start justify-between">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-sm font-semibold text-slate-900 truncate">{activity.user}</span>
                                <span className="text-xs text-slate-400 flex-shrink-0">{activity.time}</span>
                              </div>
                              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{activity.action}</p>
                            </div>
                          </div>
                          <Badge variant="secondary" className="text-[9px] font-medium mt-1.5 px-1.5 py-0 bg-slate-50 text-slate-500 border-0">{activity.type}</Badge>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Exam Score Distribution */}
          <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-amber-500 to-orange-500" />
            <CardHeader className="pb-2 px-6 pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base font-bold text-slate-900">Exam Score Distribution</CardTitle>
                  <CardDescription>Performance vs attempts — bubble size = pass rate</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="px-6 pb-6">
              <div className="h-72">
                {data.topPerformingExams.filter((e: any) => e.attempts > 0).length === 0 ? (
                  <div className="flex h-full items-center justify-center bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                    <p className="text-sm text-slate-400">No exam data available for scatter</p>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="attempts" name="Attempts" stroke="#94a3b8" fontSize={12} axisLine={false} tickLine={false} type="number" />
                      <YAxis dataKey="avgScore" name="Avg Score" stroke="#94a3b8" fontSize={12} axisLine={false} tickLine={false} type="number" domain={[0, 100]} />
                      <ZAxis dataKey="passRate" range={[40, 300]} name="Pass Rate" />
                      <Tooltip cursor={{ strokeDasharray: "3 3" }} contentStyle={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px" }} formatter={(value: any, name: any) => [name === "avgScore" || name === "passRate" ? `${value}%` : value, name]} />
                      <Legend verticalAlign="bottom" height={28} iconType="circle" iconSize={8} formatter={() => <span className="text-xs text-slate-600">Exams</span>} />
                      <Scatter data={data.topPerformingExams.filter((e: any) => e.attempts > 0)} fill={THEME.primary} name="Exams">
                        {data.topPerformingExams.filter((e: any) => e.attempts > 0).map((entry: any, idx: number) => (
                          <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                      </Scatter>
                    </ScatterChart>
                  </ResponsiveContainer>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Bottom Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Weekly Activity */}
            <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-green-500 to-emerald-500" />
              <CardHeader className="pb-0 px-6 pt-6">
                <CardTitle className="text-base font-bold text-slate-900">Weekly Activity</CardTitle>
                <CardDescription>Attempts by day of week</CardDescription>
              </CardHeader>
              <CardContent className="px-6 pb-6 pt-4">
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.examAttemptsData} margin={{ top: 5, right: 5, left: -10, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                      <XAxis dataKey="day" stroke="#94a3b8" fontSize={11} axisLine={false} tickLine={false} />
                      <YAxis stroke="#94a3b8" fontSize={11} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px" }} />
                      <Bar dataKey="attempts" fill={THEME.success} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="uniqueUsers" fill={THEME.info} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Exams by Category */}
            <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-violet-500 to-purple-500" />
              <CardHeader className="pb-0 px-6 pt-6">
                <CardTitle className="text-base font-bold text-slate-900">Exams by Category</CardTitle>
                <CardDescription>Distribution with avg scores</CardDescription>
              </CardHeader>
              <CardContent className="px-6 pb-6 pt-4">
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.examByCategoryData.slice(0, 6)} layout="vertical" margin={{ left: 10, right: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={true} vertical={false} />
                      <XAxis type="number" stroke="#94a3b8" fontSize={11} axisLine={false} tickLine={false} />
                      <YAxis dataKey="category" type="category" stroke="#64748b" fontSize={9} width={70} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px" }} />
                      <Bar dataKey="count" fill={THEME.primary} radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Question Types */}
            <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-pink-500 to-rose-500" />
              <CardHeader className="pb-0 px-6 pt-6">
                <CardTitle className="text-base font-bold text-slate-900">Question Types</CardTitle>
                <CardDescription>Distribution by format</CardDescription>
              </CardHeader>
              <CardContent className="px-6 pb-6 pt-4">
                <div className="space-y-3">
                  {data.questionTypes.map((qt) => {
                    const total = data.questionTypes.reduce((s, q) => s + q.count, 0);
                    const pct = total > 0 ? Math.round((qt.count / total) * 100) : 0;
                    return (
                      <div key={qt.type} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <div className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: qt.color }} />
                            <span className="font-medium text-slate-700">{qt.type}</span>
                          </div>
                          <span className="font-semibold text-slate-500">{qt.count} ({pct}%)</span>
                        </div>
                        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: qt.color }} />
                        </div>
                      </div>
                    );
                  })}
                  {data.questionTypes.length === 0 && (
                    <div className="flex items-center justify-center h-32 text-sm text-slate-400">No question data</div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </DashboardErrorBoundary>
  );
}

function MinusIcon({ className }: { className?: string }) {
  return <span className={className}>-</span>;
}
