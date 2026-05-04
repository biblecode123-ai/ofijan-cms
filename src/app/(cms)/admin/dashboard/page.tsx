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

// ─── Types ────────────────────────────────────────────────
interface AnalyticsData {
  stats: {
    totalUsers: number;
    paidUsers: number;
    encoderUsers: number;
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
  "#3B82F6", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6",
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

      // Count encoder users
      const encoderUsers = users.filter((u: any) => {
        const role = getRobustRoleSlug(u);
        return role === 'encoder';
      }).length;

      // Build analytics with proper fallback handling
      const analyticsData: AnalyticsData = {
        stats: {
          totalUsers: getValidCount(
            (dashboard as any)?.total_users ?? newAnalyticsUsers?.total_users ?? newAnalyticsUsers?.count,
            users.length
          ),
          paidUsers,
          encoderUsers,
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
      { title: "Total Users", value: (data.stats.totalUsers || 0).toLocaleString(), change: data.stats.userGrowth, icon: Users, iconColor: "bg-blue-500" },
      { title: "Paid Users", value: (data.stats.paidUsers || 0).toLocaleString(), change: undefined, icon: Crown, iconColor: "bg-yellow-500" },
      { title: "Encoders", value: (data.stats.encoderUsers || 0).toLocaleString(), change: undefined, icon: Users, iconColor: "bg-indigo-500" },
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
      <div className="space-y-8 pb-8">
        {/* Clean Header Section */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="h-10 w-10 rounded-xl bg-indigo-100 flex items-center justify-center">
                  <LayoutDashboard className="h-5 w-5 text-indigo-600" />
                </div>
                <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200">
                  Admin Dashboard
                </Badge>
              </div>
              <h1 className="text-3xl font-bold text-slate-900">
                Welcome back, {user?.name?.split(' ')[0] || "Administrator"}
              </h1>
              <p className="text-slate-500 mt-1">
                Here's what's happening with your platform today
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Button onClick={fetchAll} variant="outline" className="border-slate-200">
                <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </Button>
              <Link href="/admin/settings">
                <Button className="bg-indigo-600 hover:bg-indigo-700">
                  <Settings className="mr-2 h-4 w-4" />
                  Settings
                </Button>
              </Link>
            </div>
          </div>

          {/* Quick Info Bar */}
          <div className="mt-6 pt-6 border-t border-slate-100 grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Date", value: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }), icon: Calendar },
              { label: "Role", value: "Super Admin", icon: Crown },
              { label: "Uptime", value: "99.98%", icon: Activity },
              { label: "Status", value: "Active", icon: CheckCircle },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg bg-slate-50 flex items-center justify-center">
                  <item.icon className="h-4 w-4 text-slate-500" />
                </div>
                <div>
                  <p className="text-xs text-slate-500">{item.label}</p>
                  <p className="text-sm font-semibold text-slate-900">{item.value}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Stats Grid - Modern Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { 
              title: "Total Users", 
              value: data.stats.totalUsers.toLocaleString(), 
              change: `+${data.stats.userGrowth}%`,
              icon: Users, 
              color: "bg-blue-500",
              trend: "up"
            },
            { 
              title: "Total Questions", 
              value: data.stats.totalQuestions.toLocaleString(), 
              change: `+${data.stats.questionGrowth}%`,
              icon: FileQuestion, 
              color: "bg-purple-500",
              trend: "up"
            },
            { 
              title: "Active Exams", 
              value: data.stats.activeExams.toLocaleString(), 
              change: `+${data.stats.examGrowth}%`,
              icon: FileText, 
              color: "bg-emerald-500",
              trend: "up"
            },
            { 
              title: "Premium Users", 
              value: data.stats.paidUsers.toLocaleString(), 
              change: `${((data.stats.paidUsers / data.stats.totalUsers) * 100).toFixed(1)}%`,
              icon: Award, 
              color: "bg-amber-500",
              trend: "neutral"
            },
          ].map((stat, i) => (
            <Card key={i} className="border-slate-200 shadow-sm hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-500">{stat.title}</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1">{stat.value}</p>
                    <div className="flex items-center gap-1 mt-2">
                      {stat.trend === "up" ? (
                        <ChevronUp className="h-4 w-4 text-emerald-500" />
                      ) : stat.trend === "down" ? (
                        <ChevronDown className="h-4 w-4 text-red-500" />
                      ) : null}
                      <span className={`text-sm font-medium ${stat.trend === "up" ? "text-emerald-600" : stat.trend === "down" ? "text-red-600" : "text-slate-600"}`}>
                        {stat.change}
                      </span>
                    </div>
                  </div>
                  <div className={`h-12 w-12 rounded-xl ${stat.color}/10 flex items-center justify-center`}>
                    <stat.icon className={`h-6 w-6 ${stat.color.replace('bg-', 'text-')}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Main Dashboard Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column - Charts & Tables */}
          <div className="lg:col-span-2 space-y-8">
            
            {/* Quick Actions */}
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg font-semibold text-slate-900">Quick Actions</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {[
                    { title: "Add Question", icon: Plus, color: "text-blue-600", bg: "bg-blue-50", link: "/admin/questions/create" },
                    { title: "Create Exam", icon: FileText, color: "text-purple-600", bg: "bg-purple-50", link: "/admin/exams/create" },
                    { title: "Manage Users", icon: Users, color: "text-emerald-600", bg: "bg-emerald-50", link: "/admin/users" },
                    { title: "Daily Quiz", icon: Zap, color: "text-amber-600", bg: "bg-amber-50", link: "/admin/quizzes" },
                    { title: "Feedback", icon: MessageSquare, color: "text-rose-600", bg: "bg-rose-50", link: "/admin/feedback" },
                    { title: "Analytics", icon: BarChart3, color: "text-indigo-600", bg: "bg-indigo-50", link: "/admin/analytics" },
                  ].map((action, i) => (
                    <Link key={i} href={action.link} className="group">
                      <div className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 hover:border-slate-200 hover:bg-slate-50 transition-all">
                        <div className={`h-10 w-10 rounded-lg ${action.bg} flex items-center justify-center`}>
                          <action.icon className={`h-5 w-5 ${action.color}`} />
                        </div>
                        <span className="text-sm font-medium text-slate-700 group-hover:text-slate-900">{action.title}</span>
                      </div>
                    </Link>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Growth Chart */}
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg font-semibold text-slate-900">User Growth</CardTitle>
                    <CardDescription>Platform growth over the last 6 months</CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" className="text-xs">Week</Button>
                    <Button size="sm" className="text-xs bg-indigo-600">Month</Button>
                    <Button variant="outline" size="sm" className="text-xs">Year</Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="h-72">
                  {data.userGrowthData.length === 0 ? (
                    <div className="flex h-full items-center justify-center rounded-xl bg-slate-50 border border-dashed border-slate-200">
                      <p className="text-slate-400 text-sm">No growth data available</p>
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={data.userGrowthData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorUsers" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} axisLine={false} tickLine={false} dy={10} />
                        <YAxis stroke="#94a3b8" fontSize={12} axisLine={false} tickLine={false} dx={-10} />
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: "#fff", 
                            border: "1px solid #e2e8f0", 
                            borderRadius: "8px", 
                            boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)"
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="users"
                          stroke="#6366f1"
                          strokeWidth={3}
                          fillOpacity={1}
                          fill="url(#colorUsers)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Data Tables Section */}
            <Tabs defaultValue="users" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="users">Recent Users</TabsTrigger>
                <TabsTrigger value="exams">Top Exams</TabsTrigger>
                <TabsTrigger value="activity">Activity</TabsTrigger>
              </TabsList>
              
              <TabsContent value="users" className="mt-4">
                <Card className="border-slate-200 shadow-sm">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base font-semibold">Recent Users</CardTitle>
                      <Link href="/admin/users">
                        <Button variant="ghost" size="sm" className="text-indigo-600">View All</Button>
                      </Link>
                    </div>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="text-xs">User</TableHead>
                          <TableHead className="text-xs">Role</TableHead>
                          <TableHead className="text-xs">Status</TableHead>
                          <TableHead className="text-xs text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {rawUsers.slice(0, 5).map((u: any) => (
                          <TableRow key={u.id} className="cursor-pointer hover:bg-slate-50">
                            <TableCell>
                              <div className="flex items-center gap-3">
                                <Avatar className="h-8 w-8">
                                  <AvatarFallback className="bg-indigo-100 text-indigo-600 text-sm">
                                    {u.name?.charAt(0).toUpperCase() || "?"}
                                  </AvatarFallback>
                                </Avatar>
                                <div>
                                  <p className="text-sm font-medium text-slate-900">{u.name}</p>
                                  <p className="text-xs text-slate-500">{u.email}</p>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-xs capitalize">
                                {u.role || "student"}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <span className={`inline-flex items-center text-xs ${u.is_active !== false ? 'text-emerald-600' : 'text-slate-400'}`}>
                                <span className={`h-1.5 w-1.5 rounded-full mr-1.5 ${u.is_active !== false ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                                {u.is_active !== false ? 'Active' : 'Inactive'}
                              </span>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                                <MoreHorizontal className="h-4 w-4 text-slate-400" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="exams" className="mt-4">
                <Card className="border-slate-200 shadow-sm">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base font-semibold">Top Exams by Questions</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="text-xs">Exam</TableHead>
                          <TableHead className="text-xs">Category</TableHead>
                          <TableHead className="text-xs text-right">Questions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.questionsPerExamData.slice(0, 5).map((exam, i) => (
                          <TableRow key={i}>
                            <TableCell>
                              <p className="text-sm font-medium text-slate-900 truncate max-w-[200px]">{exam.exam}</p>
                            </TableCell>
                            <TableCell>
                              <Badge variant="secondary" className="text-xs">
                                {exam.category || "General"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <span className="text-sm font-semibold text-slate-900">{exam.questions}</span>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="activity" className="mt-4">
                <Card className="border-slate-200 shadow-sm">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base font-semibold">Recent Activity</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {data.recentActivity.slice(0, 5).map((activity, i) => (
                        <div key={activity.id} className="flex items-start gap-3">
                          <div className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0">
                            {getStatusIcon(activity.status)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-slate-900">{activity.user}</p>
                            <p className="text-xs text-slate-500 truncate">{activity.action}</p>
                            <p className="text-xs text-slate-400 mt-0.5">{activity.time}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>

          {/* Right Column - Charts & Stats */}
          <div className="space-y-6">
            
            {/* Question Difficulty Distribution */}
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold">Question Difficulty</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.questionDifficultyData}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="count"
                      >
                        {data.questionDifficultyData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend verticalAlign="bottom" height={36} iconType="circle" />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Platform Stats */}
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold">Platform Overview</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  { label: "Questions", value: data.stats.totalQuestions, total: 10000, color: "bg-blue-500" },
                  { label: "Exams", value: data.stats.activeExams, total: 100, color: "bg-emerald-500" },
                  { label: "Scholarships", value: data.stats.totalScholarships, total: 50, color: "bg-purple-500" },
                ].map((item, i) => (
                  <div key={i} className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-slate-600">{item.label}</span>
                      <span className="font-semibold text-slate-900">{item.value.toLocaleString()}</span>
                    </div>
                    <Progress value={(item.value / item.total) * 100} className="h-2" />
                  </div>
                ))}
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

        {/* Bottom Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Weekly Usage Chart */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base font-semibold">Weekly Activity</CardTitle>
                  <CardDescription>Exam attempts by day of week</CardDescription>
                </div>
                <div className="h-10 w-10 rounded-lg bg-emerald-50 flex items-center justify-center">
                  <BarChart3 className="h-5 w-5 text-emerald-600" />
                </div>
              </div>
            </CardHeader>
            <CardContent>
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
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base font-semibold">Categories</CardTitle>
                  <CardDescription>Exams by category distribution</CardDescription>
                </div>
                <div className="h-10 w-10 rounded-lg bg-blue-50 flex items-center justify-center">
                  <Layers className="h-5 w-5 text-blue-600" />
                </div>
              </div>
            </CardHeader>
            <CardContent>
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
      </div>
    </DashboardErrorBoundary>
  );
}
