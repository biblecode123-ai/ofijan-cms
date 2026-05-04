"use client";

import React, { useEffect, useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Link from "next/link";
import { useAuthStore } from "@/store/auth-store";
import {
  Users, FileQuestion, FileText, GraduationCap, BookOpen, Clock,
  CheckCircle, XCircle, Loader2, TrendingUp, TrendingDown, ArrowRight,
  BarChart3, Activity, RefreshCw, Calendar, Crown, Plus, Settings,
  Search, MessageSquare, Zap, LayoutDashboard, ChevronUp, ChevronDown,
  MoreHorizontal, Filter, Download, Eye, Edit, Trash2, UserPlus,
  Award, Target, Layers, Sparkles
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Cell, AreaChart, Area, PieChart, Pie, Legend, LineChart, Line
} from "@/lib/charts";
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
import { DashboardErrorBoundary } from "@/components/error-boundary";
import { safeRender } from "@/lib/utils/safe-render";
import { cn, getRobustRoleSlug } from "@/lib/utils";
import { StatsCard } from "@/components/dashboard/stats-card";

// ─── Types ────────────────────────────────────────────────
interface AnalyticsData {
  stats: {
    totalUsers: number;
    paidUsers: number;
    encoderUsers: number;
    teacherUsers: number;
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
  questionDifficultyData: { difficulty: string; count: number; color: string }[];
  examByCategoryData: { category: string; count: number; color: string }[];
  questionsPerExamData: { exam: string; questions: number; color: string; category?: string }[];
  questionsPerCategoryData: { category: string; questions: number; color: string }[];
  quizParticipationData: { scoreRange: string; count: number; color: string }[];
  monthlySubmissionsData: { month: string; submissions: number }[];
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

const CHART_COLORS = [
  "#594fb6", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6",
  "#EC4899", "#14B8A6", "#F97316", "#6366F1", "#84CC16", "#06B6D4",
];

const DIFFICULTY_COLORS: Record<string, string> = {
  easy: "#22C55E",
  medium: "#F59E0B",
  hard: "#EF4444",
  expert: "#8B5CF6",
};

function formatTimeAgo(dateString: string): string {
  if (!dateString) return "Unknown";
  const date = new Date(dateString);
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (seconds < 60) return "Just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} minutes ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hours ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)} days ago`;
  return date.toLocaleDateString();
}

/** Group an array of records by month of a date field, returning last N months */
function groupByMonth<T extends Record<string, any>>(
  records: any[],
  dateField: string,
  valueLabel: string,
  months: number = 6
): T[] {
  const now = new Date();
  const result: Record<string, any>[] = [];

  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    result.push({ month: MONTH_NAMES[d.getMonth()], [valueLabel]: 0 });
  }

  records.forEach((r) => {
    const d = new Date(r[dateField]);
    if (isNaN(d.getTime())) return;
    const monthDiff =
      (now.getFullYear() - d.getFullYear()) * 12 +
      (now.getMonth() - d.getMonth());
    if (monthDiff >= 0 && monthDiff < months) {
      const idx = months - 1 - monthDiff;
      result[idx][valueLabel]++;
    }
  });

  return result as T[];
}

/** Group exam attempts by day-of-week */
function groupByDayOfWeek(
  attempts: any[],
  dateField: string
): { day: string; attempts: number }[] {
  const counts = [0, 0, 0, 0, 0, 0, 0]; // Mon–Sun
  attempts.forEach((a) => {
    const d = new Date(a[dateField]);
    if (isNaN(d.getTime())) return;
    // getDay() → 0=Sun, so map: Sun→6, Mon→0, …, Sat→5
    const dayIdx = (d.getDay() + 6) % 7;
    counts[dayIdx]++;
  });
  return DAY_NAMES.map((day, i) => ({ day, attempts: counts[i] }));
}

/** Compute questions count per exam */
function computeQuestionsPerExam(
  exams: any[]
): { exam: string; questions: number; color: string; category?: string }[] {
  if (exams.length === 0) {
    return [{ exam: "No Exams", questions: 0, color: "#64748B" }];
  }
  return exams
    .map((e: any, i: number) => ({
      exam: e.exam_title || e.title || `Exam ${e.id}`,
      questions: e.exam_questions_count ?? e.exam_questions?.length ?? e.total_questions ?? 0,
      color: CHART_COLORS[i % CHART_COLORS.length],
      category: e.category_name || e.category || undefined,
    }))
    .sort((a, b) => b.questions - a.questions)
    .slice(0, 15); // Show more exams, up to 15
}

/** Compute questions count per exam category */
function computeQuestionsPerCategory(
  categories: any[]
): { category: string; questions: number; color: string }[] {
  if (categories.length === 0) {
    return [{ category: "No Categories", questions: 0, color: "#64748B" }];
  }
  return categories
    .map((c: any, i: number) => ({
      category: c.name || c.category_name || "Unnamed",
      questions: c.questions_count ?? 0,
      color: CHART_COLORS[i % CHART_COLORS.length],
    }))
    .sort((a, b) => b.questions - a.questions)
    .slice(0, 10);
}

/** Compute question difficulty distribution */
function computeDifficulty(
  questions: any[]
): { difficulty: string; count: number; color: string }[] {
  const counts: Record<string, number> = { easy: 0, medium: 0, hard: 0, expert: 0 };
  questions.forEach((q: any) => {
    const diff = (q.difficulty || "medium").toLowerCase();
    if (diff in counts) counts[diff]++;
  });
  return Object.entries(counts).map(([d, c]) => ({
    difficulty: d.charAt(0).toUpperCase() + d.slice(1),
    count: c,
    color: DIFFICULTY_COLORS[d] || "#64748B",
  }));
}

/** Compute exams grouped by category — always show ALL categories from the API */
function computeExamsByCategory(
  exams: any[],
  categories: any[]
): { category: string; count: number; color: string }[] {
  if (categories.length === 0) {
    return [{ category: "No Data", count: 0, color: "#64748B" }];
  }

  // Build a lookup from category_id -> category name
  const catMap = new Map<number, string>();
  categories.forEach((c: any) => {
    catMap.set(c.id, c.name || c.category_name || "Unnamed");
  });

  // Count exams per category
  const examCounts: Record<string, number> = {};
  exams.forEach((e: any) => {
    const name = catMap.get(e.category_id) || "Uncategorized";
    examCounts[name] = (examCounts[name] || 0) + 1;
  });

  // Return ALL categories, including those with 0 exams
  return categories.map((c: any, i: number) => {
    const name = c.name || c.category_name || "Unnamed";
    return {
      category: name,
      count: examCounts[name] || 0,
      color: CHART_COLORS[i % CHART_COLORS.length],
    };
  });
}

/** Compute Quiz Participation Histogram (grouped by score range or participants) */
function computeQuizParticipation(
  quizzes: any[]
): { scoreRange: string; count: number; color: string }[] {
  // If no quizzes, return empty
  if (quizzes.length === 0) {
    return [{ scoreRange: "No Quizzes", count: 0, color: "#64748B" }];
  }

  // Group quizzes by participation count ranges (histogram-style)
  const bins = [
    { max: 10, label: "1-10 participants", count: 0 },
    { max: 50, label: "11-50 participants", count: 0 },
    { max: 100, label: "51-100 participants", count: 0 },
    { max: 500, label: "101-500 participants", count: 0 },
    { max: Infinity, label: "500+ participants", count: 0 },
  ];

  quizzes.forEach((quiz: any) => {
    const participants = quiz.participants_count ?? quiz.attempts_count ?? 0; // Use real count
    for (const bin of bins) {
      if (participants <= bin.max) {
        bin.count++;
        break;
      }
    }
  });

  return bins
    .filter((b) => b.count > 0 || b.max <= 100) // Filter empty high bins if unused
    .map((b, i) => ({
      scoreRange: b.label,
      count: b.count,
      color: CHART_COLORS[i % CHART_COLORS.length],
    }));
}

// ─── Page Component ───────────────────────────────────────
export default function AnalyticsPage() {
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  // New Admin Analytics Data
  const [analyticsDashboard, setAnalyticsDashboard] = useState<any>(null);
  const [analyticsExams, setAnalyticsExams] = useState<any>(null);
  const [analyticsQuestions, setAnalyticsQuestions] = useState<any>(null);
  const [analyticsTopics, setAnalyticsTopics] = useState<any>(null);
  const [analyticsUsers, setAnalyticsUsers] = useState<any>(null);
  const [analyticsRevenue, setAnalyticsRevenue] = useState<any>(null);

  // Raw data for fallback calculations
  const [rawUsers, setRawUsers] = useState<any[]>([]);
  const [rawQuestions, setRawQuestions] = useState<any[]>([]);
  const [rawExams, setRawExams] = useState<any[]>([]);
  const [rawCategories, setRawCategories] = useState<any[]>([]);

  const fetchAll = async () => {
    try {
      setLoading(true);
      setError(null);

      // ── Parallel fetch all data ──
      const [
        dashboardRes,
        statsRes,
        usersRes,
        questionsRes,
        examsRes,
        categoriesRes,
        attemptsRes,
        scholarshipsRes,
        quizzesRes,
        activityRes,
        detailedAnalyticsRes,
        attemptsByDayRes,
        // New Admin Analytics APIs
        analyticsDashboardRes,
        analyticsExamsRes,
        analyticsQuestionsRes,
        analyticsTopicsRes,
        analyticsUsersRes,
        analyticsRevenueRes,
      ] = await Promise.allSettled([
        adminApi.getDashboard(),
        adminApi.getStats(),
        userApi.getAllNoPagination(),
        questionApi.getAll(),
        examApi.getAllNoPagination(),
        categoryApi.getAll(),
        examAttemptApi.getAll(),
        scholarshipApi.getAll(),
        dailyQuizApi.getAll(),
        userActivityLogApi.getRecent(10),
        adminApi.getDetailedAnalytics(),
        examAttemptApi.getByDayOfWeek(),
        // New Admin Analytics APIs
        adminApi.getAnalyticsDashboard().catch(() => null),
        adminApi.getAnalyticsExams().catch(() => null),
        adminApi.getAnalyticsQuestions().catch(() => null),
        adminApi.getAnalyticsTopics().catch(() => null),
        adminApi.getAnalyticsUsers().catch(() => null),
        adminApi.getAnalyticsRevenue().catch(() => null),
      ]);

      // Safely extract results
      const dashboard = dashboardRes.status === "fulfilled" ? dashboardRes.value : null;
      const statsData = statsRes.status === "fulfilled" ? statsRes.value : null;
      const users = usersRes.status === "fulfilled" && Array.isArray(usersRes.value) ? usersRes.value : [];
      const questions = questionsRes.status === "fulfilled" && Array.isArray(questionsRes.value) ? questionsRes.value : [];
      const exams = examsRes.status === "fulfilled" && Array.isArray(examsRes.value) ? examsRes.value : [];
      const categories = categoriesRes.status === "fulfilled" && Array.isArray(categoriesRes.value) ? categoriesRes.value : [];

      // Store raw data for use in JSX
      setRawUsers(users);
      setRawQuestions(questions);
      setRawExams(exams);
      setRawCategories(categories);
      const rawAttempts = attemptsRes.status === "fulfilled" ? attemptsRes.value : null;
      const attempts = Array.isArray(rawAttempts)
        ? rawAttempts
        : Array.isArray((rawAttempts as any)?.data)
          ? (rawAttempts as any).data
          : [];
      const scholarships = scholarshipsRes.status === "fulfilled" && Array.isArray(scholarshipsRes.value) ? scholarshipsRes.value : [];
      const quizzes = quizzesRes.status === "fulfilled" && Array.isArray(quizzesRes.value) ? quizzesRes.value : [];
      const activityLogs = Array.isArray(activityRes.status === "fulfilled" ? activityRes.value : null)
        ? activityRes.status === "fulfilled" ? activityRes.value : []
        : [];
      const detailedAnalytics = detailedAnalyticsRes.status === "fulfilled" ? detailedAnalyticsRes.value : null;
      const attemptsByDay = attemptsByDayRes.status === "fulfilled" && Array.isArray(attemptsByDayRes.value) ? attemptsByDayRes.value : null;

      // Extract new admin analytics data
      const newAnalyticsDashboard = analyticsDashboardRes.status === "fulfilled" ? analyticsDashboardRes.value : null;
      const newAnalyticsExams = analyticsExamsRes.status === "fulfilled" ? analyticsExamsRes.value : null;
      const newAnalyticsQuestions = analyticsQuestionsRes.status === "fulfilled" ? analyticsQuestionsRes.value : null;
      const newAnalyticsTopics = analyticsTopicsRes.status === "fulfilled" ? analyticsTopicsRes.value : null;
      const newAnalyticsUsers = analyticsUsersRes.status === "fulfilled" ? analyticsUsersRes.value : null;
      const newAnalyticsRevenue = analyticsRevenueRes.status === "fulfilled" ? analyticsRevenueRes.value : null;

      // Growth percentages from admin/stats
      const sd = (statsData as any)?.data || statsData;

      // Calculate growth from user growth data if API doesn't provide percentage
      const calculateGrowthFromData = (growthData: any[]) => {
        if (!growthData || growthData.length < 2) return 0;
        const current = growthData[growthData.length - 1]?.users || 0;
        const previous = growthData[growthData.length - 2]?.users || 0;
        if (previous === 0) return current > 0 ? 100 : 0;
        return Math.round(((current - previous) / previous) * 100);
      };

      const userGrowthFromStats = sd?.total_users?.percentage ?? sd?.total_users?.vs_last_month ?? null;
      const userGrowthData = newAnalyticsUsers?.growth?.length > 0
        ? newAnalyticsUsers.growth.map((g: any) => ({ month: g.month || g.label || '', users: g.count ?? g.users ?? 0 }))
        : groupByMonth(users, "created_at", "users", 6);
      const userGrowth = userGrowthFromStats ?? calculateGrowthFromData(userGrowthData);

      const questionGrowth = sd?.total_questions?.percentage ?? sd?.total_questions?.vs_last_month ?? 0;
      const examGrowth = sd?.active_exams?.percentage ?? sd?.active_exams?.vs_last_month ?? 0;
      const scholarshipGrowth = sd?.scholarships?.percentage ?? sd?.scholarships?.vs_last_month ?? 0;

      // Helper to get valid count (treat 0 as invalid and use fallback)
      const getValidCount = (analyticsVal: any, fallback: number) => {
        const num = Number(analyticsVal);
        return (num > 0) ? num : fallback;
      };

      // Count paid/premium users - check multiple possible field names
      const paidUsers = getValidCount(
        newAnalyticsUsers?.paid_users ?? newAnalyticsUsers?.premium_users ?? newAnalyticsUsers?.total_premium_users,
        users.filter((u: any) => u.is_premium === true || u.is_premium === 1 || u.is_premium === '1').length
      );

      // Count encoder and teacher users
      const encoderUsers = users.filter((u: any) => getRobustRoleSlug(u) === 'encoder').length;
      const teacherUsers = users.filter((u: any) => getRobustRoleSlug(u) === 'teacher').length;

      // Build analytics with proper fallback handling
      const analyticsData: AnalyticsData = {
        stats: {
          totalUsers: getValidCount(
            (dashboard as any)?.total_users ?? newAnalyticsUsers?.total_users ?? newAnalyticsUsers?.count,
            users.length
          ),
          paidUsers,
          encoderUsers: getValidCount((dashboard as any)?.total_encoders, encoderUsers),
          teacherUsers: getValidCount((dashboard as any)?.total_teachers, teacherUsers),
          totalQuestions: getValidCount(
            (dashboard as any)?.total_questions ?? newAnalyticsQuestions?.total_questions ?? newAnalyticsQuestions?.count,
            questions.length
          ),
          activeExams: getValidCount(
            (dashboard as any)?.total_exams ?? newAnalyticsExams?.total_exams ?? newAnalyticsExams?.count ?? newAnalyticsExams?.active_exams,
            exams.filter((e: any) => e.is_active !== false).length
          ),
          totalScholarships: getValidCount(
            (dashboard as any)?.total_scholarships ?? newAnalyticsDashboard?.total_scholarships ?? newAnalyticsDashboard?.scholarships_count,
            scholarships.length
          ),
          totalQuizzes: getValidCount(
            (dashboard as any)?.total_quizzes ?? newAnalyticsDashboard?.total_quizzes,
            quizzes.length
          ),
          userGrowth,
          questionGrowth,
          examGrowth,
          scholarshipGrowth,
        },
        userGrowthData: userGrowthData,
        examAttemptsData: attemptsByDay
          ? DAY_NAMES.map((day) => {
            const match = attemptsByDay.find((d: any) => d.day === day);
            return { day, attempts: match ? match.attempts : 0 };
          })
          : groupByDayOfWeek(attempts, "started_at"),
        questionDifficultyData: computeDifficulty(questions),
        examByCategoryData: newAnalyticsExams?.by_category?.length > 0
          ? newAnalyticsExams.by_category.map((c: any, i: number) => ({ category: c.category || c.name || 'Unknown', count: c.count ?? c.exams_count ?? 0, color: CHART_COLORS[i % CHART_COLORS.length] }))
          : computeExamsByCategory(exams, categories),
        questionsPerExamData: newAnalyticsExams?.exams?.length > 0 ? computeQuestionsPerExam(newAnalyticsExams.exams) : computeQuestionsPerExam(exams),
        questionsPerCategoryData: newAnalyticsQuestions?.by_category?.length > 0
          ? newAnalyticsQuestions.by_category.map((c: any, i: number) => ({ category: c.category || c.name || 'Unknown', questions: c.count ?? c.questions_count ?? 0, color: CHART_COLORS[i % CHART_COLORS.length] }))
          : computeQuestionsPerCategory(categories),
        quizParticipationData: computeQuizParticipation(quizzes),
        monthlySubmissionsData: groupByMonth(questions, "created_at", "submissions", 12),
        recentActivity: activityLogs.map((log: any, i: number) => ({
          id: log.id || i,
          user: log.user?.name || log.student?.name || log.user_name || log.name || "Unknown User",
          action: log.description || log.activity_type || log.action || log.activity || "performed an action",
          type: log.activity_type || log.type || "activity",
          time: formatTimeAgo(log.created_at),
          status: log.status || "pending",
        })),
      };

      setData(analyticsData);
      setLastUpdated(new Date());

      // Store new admin analytics data
      setAnalyticsDashboard(newAnalyticsDashboard);
      setAnalyticsExams(newAnalyticsExams);
      setAnalyticsQuestions(newAnalyticsQuestions);
      setAnalyticsTopics(newAnalyticsTopics);
      setAnalyticsUsers(newAnalyticsUsers);
      setAnalyticsRevenue(newAnalyticsRevenue);

      // Debug logging
      console.log("[Analytics] Data sources:", {
        dashboard: { total_users: (dashboard as any)?.total_users, total_questions: (dashboard as any)?.total_questions, total_exams: (dashboard as any)?.total_exams },
        newAnalyticsUsers: { total_users: newAnalyticsUsers?.total_users, count: newAnalyticsUsers?.count, growth: newAnalyticsUsers?.growth?.length },
        newAnalyticsQuestions: { total_questions: newAnalyticsQuestions?.total_questions, count: newAnalyticsQuestions?.count, by_category: newAnalyticsQuestions?.by_category?.length },
        newAnalyticsExams: { total_exams: newAnalyticsExams?.total_exams, count: newAnalyticsExams?.count, exams: newAnalyticsExams?.exams?.length, by_category: newAnalyticsExams?.by_category?.length },
        rawCounts: { users: users.length, questions: questions.length, exams: exams.length }
      });
    } catch (err: any) {
      console.error("Analytics fetch error:", err);
      setError(err?.message || "Failed to load analytics data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  // ── Stats cards ──
  const statsCards = useMemo(() => {
    if (!data) return [];
    return [
      { title: "Total Users", value: (data.stats.totalUsers || 0).toLocaleString(), change: data.stats.userGrowth, icon: Users, iconColor: "bg-[#594fb6]" },
      { title: "Paid Users", value: (data.stats.paidUsers || 0).toLocaleString(), change: undefined, icon: Crown, iconColor: "bg-yellow-500" },
      { title: "Encoders", value: (data.stats.encoderUsers || 0).toLocaleString(), change: undefined, icon: Users, iconColor: "bg-indigo-500" },
      { title: "Teachers", value: (data.stats.teacherUsers || 0).toLocaleString(), change: undefined, icon: GraduationCap, iconColor: "bg-emerald-500" },
      { title: "Total Questions", value: (data.stats.totalQuestions || 0).toLocaleString(), change: data.stats.questionGrowth, icon: FileQuestion, iconColor: "bg-violet-500" },
      { title: "Active Exams", value: (data.stats.activeExams || 0).toString(), change: data.stats.examGrowth, icon: FileText, iconColor: "bg-amber-500" },
      { title: "Scholarships", value: (data.stats.totalScholarships || 0).toString(), change: data.stats.scholarshipGrowth, icon: GraduationCap, iconColor: "bg-emerald-500" },
      ...(data.stats.totalQuizzes > 0
        ? [{ title: "Total Quizzes", value: data.stats.totalQuizzes.toString(), change: 0, icon: BookOpen, iconColor: "bg-cyan-500" }]
        : []),
    ];
  }, [data]);

  // ── Status helpers ──
  const getStatusIcon = (status: string) => {
    switch (status) {
      case "approved":
        return <CheckCircle className="h-4 w-4 text-emerald-500" />;
      case "rejected":
        return <XCircle className="h-4 w-4 text-red-500" />;
      default:
        return <Clock className="h-4 w-4 text-amber-500" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">Approved</Badge>;
      case "rejected":
        return <Badge className="bg-red-100 text-red-700 hover:bg-red-100">Rejected</Badge>;
      default:
        return <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100">Pending</Badge>;
    }
  };

  const tooltipStyle = {
    backgroundColor: "#fff",
    border: "1px solid #E2E8F0",
    borderRadius: "8px",
    boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
  };

  // ── Loading state ──
  if (loading) {
    return (
      <div className="flex h-[400px] items-center justify-center bg-slate-50/50 rounded-2xl">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
          <p className="text-sm text-slate-500 font-medium">Loading dashboard data...</p>
        </div>
      </div>
    );
  }

  // ── Error state ──
  if (error && !data) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-4 max-w-md text-center">
          <div className="rounded-full bg-red-50 p-4 border border-red-100">
            <XCircle className="h-8 w-8 text-red-500" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Failed to Load Dashboard</h3>
            <p className="text-sm text-slate-500 mt-2">{error}</p>
          </div>
          <Button onClick={fetchAll} className="bg-indigo-600 hover:bg-indigo-700">
            <RefreshCw className="mr-2 h-4 w-4" /> Retry
          </Button>
        </div>
      </div>
    );
  }

  // ── No data state ──
  if (!data) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-4 max-w-md text-center">
          <div className="rounded-full bg-amber-50 p-4 border border-amber-100">
            <BarChart3 className="h-8 w-8 text-amber-500" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-slate-900">No Data Available</h3>
            <p className="text-sm text-slate-500 mt-2">Dashboard data is not available at the moment.</p>
          </div>
          <Button onClick={fetchAll} className="bg-indigo-600 hover:bg-indigo-700">
            <RefreshCw className="mr-2 h-4 w-4" /> Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <DashboardErrorBoundary onRetry={fetchAll}>
      <div className="space-y-10 pb-12 animate-in">
        {/* Premium Hero Section */}
        <div className="relative overflow-hidden rounded-[2.5rem] bg-[#0F172A] shadow-2xl">
          {/* Decorative gradients */}
          <div className="absolute -right-20 -top-20 h-96 w-96 rounded-full bg-primary/30 blur-[100px] animate-pulse" />
          <div className="absolute -left-20 -bottom-20 h-96 w-96 rounded-full bg-brand/20 blur-[100px]" />

          <div className="relative z-10 px-8 py-12 lg:px-16 lg:py-20">
            <div className="flex flex-col gap-10 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-3xl">
                <div className="flex items-center gap-4 mb-6">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 backdrop-blur-xl border border-white/20 shadow-inner">
                    <LayoutDashboard className="h-6 w-6 text-white" />
                  </div>
                  <div className="h-px w-8 bg-white/20" />
                  <Badge variant="outline" className="border-primary/50 text-primary-hover bg-primary/10 px-4 py-1 uppercase tracking-[0.2em] text-[10px] font-black">
                    Platform Overview
                  </Badge>
                </div>

                <h1 className="text-5xl font-black text-white tracking-tight sm:text-6xl lg:text-7xl leading-[1.1]">
                  Greetings, <span className="text-gradient brightness-125">{user?.name?.split(' ')[0] || "Administrator"}</span>
                </h1>

                <p className="mt-8 text-xl text-slate-400 leading-relaxed font-medium">
                  Your platform is thriving. Today we've seen <span className="text-white font-bold">{(data.stats.totalUsers * 0.05).toFixed(0)} new interactions</span> and your question bank has grown to <span className="text-white font-bold">{data.stats.totalQuestions.toLocaleString()}</span> assets.
                </p>

                <div className="mt-12 flex flex-wrap gap-4">
                  <Button onClick={fetchAll} size="lg" className="rounded-2xl bg-primary hover:bg-primary-hover text-white px-8 shadow-xl shadow-primary/20 transition-all hover:scale-105 active:scale-95">
                    <RefreshCw className={`mr-3 h-5 w-5 ${loading ? "animate-spin" : ""}`} />
                    Sync Real-time Data
                  </Button>
                  <Link href="/admin/settings">
                    <Button variant="outline" size="lg" className="rounded-2xl border-white/10 bg-white/5 text-white hover:bg-white/10 backdrop-blur-md px-8">
                      <Settings className="mr-3 h-5 w-5" />
                      Configure System
                    </Button>
                  </Link>
                </div>
              </div>
            </div>

            <div className="mt-16 grid grid-cols-2 gap-8 border-t border-white/5 pt-12 sm:grid-cols-4">
              {[
                { label: "Today's Date", value: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }), icon: Calendar },
                { label: "Admin Role", value: "Super Admin", icon: Crown },
                { label: "System Uptime", value: "99.98%", icon: Activity },
                { label: "Database Load", value: "Low", icon: Zap },
              ].map((item, i) => (
                <div key={i} className="group">
                  <div className="flex items-center gap-3 mb-2">
                    <item.icon className="h-4 w-4 text-slate-500 group-hover:text-primary transition-colors" />
                    <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">{item.label}</span>
                  </div>
                  <span className="text-lg font-bold text-white tracking-tight">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Global Key Metrics */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
          {statsCards.map((stat, i) => (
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
