"use client";

import React, { useEffect, useState, useMemo } from "react";
import { StatsCard } from "@/components/dashboard/stats-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  FileQuestion,
  FileText,
  GraduationCap,
  BookOpen,
  Clock,
  CheckCircle,
  XCircle,
  Loader2,
  TrendingUp,
  TrendingDown,
  ArrowRight,
  BarChart3,
  Activity,
  RefreshCw,
  Calendar,
  Crown,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Legend,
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
import { getRobustRoleSlug } from "@/lib/utils";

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
  questionsPerExamData: { exam: string; questions: number; color: string }[];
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
): { exam: string; questions: number; color: string }[] {
  if (exams.length === 0) {
    return [{ exam: "No Exams", questions: 0, color: "#64748B" }];
  }
  return exams
    .map((e: any, i: number) => ({
      exam: e.exam_title || e.title || `Exam ${e.id}`,
      questions: e.exam_questions_count ?? e.exam_questions?.length ?? e.total_questions ?? 0,
      color: CHART_COLORS[i % CHART_COLORS.length],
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
      <div className="flex h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-slate-500">Loading analytics data...</p>
        </div>
      </div>
    );
  }

  // ── Error state ──
  if (error && !data) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-4 max-w-md text-center">
          <div className="rounded-full bg-red-100 p-4">
            <XCircle className="h-8 w-8 text-red-500" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Failed to Load Analytics</h3>
            <p className="text-sm text-slate-500 mt-2">{error}</p>
          </div>
          <Button onClick={fetchAll}>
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
          <div className="rounded-full bg-amber-100 p-4">
            <BarChart3 className="h-8 w-8 text-amber-500" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-slate-900">No Analytics Data</h3>
            <p className="text-sm text-slate-500 mt-2">No data available to display charts.</p>
          </div>
          <Button onClick={fetchAll}>
            <RefreshCw className="mr-2 h-4 w-4" /> Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <DashboardErrorBoundary onRetry={fetchAll}>
      <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Analytics</h1>
          </div>
          <p className="text-slate-500 mt-1">Platform performance and insights from real-time data.</p>
        </div>
        <div className="flex items-center gap-3 mt-4 sm:mt-0">
          {lastUpdated && (
            <span className="text-sm text-slate-500 flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              Updated: {lastUpdated.toLocaleTimeString()}
            </span>
          )}
          <Button variant="outline" size="sm" onClick={fetchAll} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
        {statsCards.map((stat, i) => (
          <StatsCard
            key={i}
            title={stat.title}
            value={stat.value}
            change={stat.change}
            icon={stat.icon}
            iconColor={stat.iconColor}
          />
        ))}
      </div>

      {/* Row 1: User Growth + Questions per Exam */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* User Growth */}
        <Card className="shadow-sm border-slate-200/60">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg font-semibold text-slate-900">User Growth</CardTitle>
                <p className="text-sm text-slate-500 mt-1">New registrations per month (last 6 months)</p>
              </div>
              <div className="flex items-center gap-1 text-emerald-600 text-sm font-medium">
                {data!.stats.userGrowth >= 0 ? (
                  <TrendingUp className="h-4 w-4" />
                ) : (
                  <TrendingDown className="h-4 w-4" />
                )}
                {data!.stats.userGrowth > 0 ? "+" : ""}
                {data!.stats.userGrowth}%
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              {data.userGrowthData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-slate-400">
                  <div className="text-center">
                    <BarChart3 className="h-10 w-10 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No user growth data available</p>
                  </div>
                </div>
              ) : data.userGrowthData.every(d => d.users === 0) ? (
                <div className="flex h-full items-center justify-center text-slate-400">
                  <div className="text-center">
                    <BarChart3 className="h-10 w-10 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No new users in the last 6 months</p>
                    <p className="text-xs text-slate-300 mt-1">Total users: {data.stats.totalUsers.toLocaleString()}</p>
                  </div>
                </div>
              ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.userGrowthData}>
                  <defs>
                    <linearGradient id="colorUsersAnalytics" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <YAxis stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area
                    type="monotone"
                    dataKey="users"
                    stroke="#3B82F6"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#colorUsersAnalytics)"
                  />
                </AreaChart>
              </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Questions per Exam */}
        <Card className="shadow-sm border-slate-200/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-semibold text-slate-900">Questions per Exam</CardTitle>
            <p className="text-sm text-slate-500 mt-1">Number of questions in each exam</p>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              {data.questionsPerExamData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-slate-400">
                  <div className="text-center">
                    <BarChart3 className="h-10 w-10 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No exam data available</p>
                  </div>
                </div>
              ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.questionsPerExamData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="exam" stroke="#64748B" fontSize={11} axisLine={false} tickLine={false} width={180} tickFormatter={(value) => value.length > 25 ? value.substring(0, 25) + '...' : value} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="questions" radius={[0, 4, 4, 0]} barSize={20} fill="#8B5CF6">
                    {data.questionsPerExamData.map((entry, index) => (
                      <Cell key={`eq-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Row 2: Questions per Category + Quiz Participation Histogram */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Questions per Category */}
        <Card className="shadow-sm border-slate-200/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-semibold text-slate-900">Questions per Category</CardTitle>
            <p className="text-sm text-slate-500 mt-1">Number of questions in each exam category</p>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              {data.questionsPerCategoryData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-slate-400">
                  <div className="text-center">
                    <BarChart3 className="h-10 w-10 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No category data available</p>
                  </div>
                </div>
              ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.questionsPerCategoryData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="category" stroke="#64748B" fontSize={11} axisLine={false} tickLine={false} tickFormatter={(value) => value.length > 15 ? value.substring(0, 15) + '...' : value} />
                  <YAxis stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="questions" radius={[4, 4, 0, 0]} maxBarSize={50}>
                    {data.questionsPerCategoryData.map((entry, index) => (
                      <Cell key={`cq-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Quiz Participation Histogram */}
        <Card className="shadow-sm border-slate-200/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-semibold text-slate-900">Quiz Participation</CardTitle>
            <p className="text-sm text-slate-500 mt-1">Number of quizzes by participant count</p>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              {data.quizParticipationData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-slate-400">
                  <div className="text-center">
                    <BarChart3 className="h-10 w-10 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No quiz data available</p>
                  </div>
                </div>
              ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.quizParticipationData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="scoreRange" stroke="#64748B" fontSize={11} axisLine={false} tickLine={false} />
                  <YAxis stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" fill="#F59E0B" radius={[4, 4, 0, 0]} maxBarSize={60}>
                    {data.quizParticipationData.map((entry, index) => (
                      <Cell key={`qp-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Row 3: Exam Attempts + Question Difficulty */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Exam Attempts by Day */}
        <Card className="shadow-sm border-slate-200/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-semibold text-slate-900">Exam Attempts</CardTitle>
            <p className="text-sm text-slate-500 mt-1">Distribution by day of week</p>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              {data.examAttemptsData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-slate-400">
                  <div className="text-center">
                    <BarChart3 className="h-10 w-10 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No exam attempt data available</p>
                  </div>
                </div>
              ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.examAttemptsData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="day" stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <YAxis stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="attempts" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Question Difficulty */}
        <Card className="shadow-sm border-slate-200/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-semibold text-slate-900">Questions by Difficulty</CardTitle>
            <p className="text-sm text-slate-500 mt-1">Distribution of question complexity</p>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              {data.questionDifficultyData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-slate-400">
                  <div className="text-center">
                    <BarChart3 className="h-10 w-10 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No question difficulty data available</p>
                  </div>
                </div>
              ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.questionDifficultyData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="difficulty" stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} width={70} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={30}>
                    {data.questionDifficultyData.map((entry, index) => (
                      <Cell key={`diff-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Row 4: Exams by Category (Full Width) */}
      <div className="grid grid-cols-1 gap-6">

        {/* Exams by Category */}
        <Card className="shadow-sm border-slate-200/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-semibold text-slate-900">Exams by Category</CardTitle>
            <p className="text-sm text-slate-500 mt-1">Distribution of exams across all categories</p>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              {data.examByCategoryData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-slate-400">
                  <div className="text-center">
                    <BarChart3 className="h-10 w-10 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No exam category data available</p>
                  </div>
                </div>
              ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.examByCategoryData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="category" stroke="#64748B" fontSize={11} axisLine={false} tickLine={false} interval={0} angle={-45} textAnchor="end" height={80} />
                  <YAxis stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={50}>
                    {data.examByCategoryData.map((entry, index) => (
                      <Cell key={`cat-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Row 5: Recent Activity + Monthly Submissions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recent Activity */}
        <Card className="lg:col-span-1 shadow-sm border-slate-200/60">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg font-semibold text-slate-900">Recent Activity</CardTitle>
                <p className="text-sm text-slate-500 mt-1">Latest actions</p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
              {data.recentActivity.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-8">No recent activity</p>
              ) : (
                data.recentActivity.map((activity) => (
                  <div
                    key={activity.id}
                    className="flex items-center gap-3 p-3 rounded-lg border border-slate-100 bg-white/50 hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex-shrink-0">{getStatusIcon(activity.status)}</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        <span className="font-semibold">{safeRender(activity.user)}</span>{" "}
                        <span className="text-slate-600 font-normal">{safeRender(activity.action)}</span>
                      </p>
                      <p className="text-xs text-slate-400">{activity.time}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        {/* Monthly Submissions */}
        <Card className="lg:col-span-2 shadow-sm border-slate-200/60">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg font-semibold text-slate-900">Monthly Submissions</CardTitle>
                <p className="text-sm text-slate-500 mt-1">Question submissions over the last 12 months</p>
              </div>
              <div className="flex items-center gap-1 text-violet-600 text-sm font-medium">
                {data.stats.questionGrowth >= 0 ? (
                  <TrendingUp className="h-4 w-4" />
                ) : (
                  <TrendingDown className="h-4 w-4" />
                )}
                {data.stats.questionGrowth > 0 ? "+" : ""}
                {data.stats.questionGrowth}%
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              {data.monthlySubmissionsData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-slate-400">
                  <div className="text-center">
                    <BarChart3 className="h-10 w-10 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No submission data available</p>
                  </div>
                </div>
              ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.monthlySubmissionsData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <YAxis stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="submissions" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
      
      {/* Advanced Admin Analytics Section */}
      {(analyticsDashboard || analyticsExams || analyticsQuestions || analyticsTopics || analyticsUsers || analyticsRevenue) && (
        <div className="space-y-6">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold text-slate-900">Advanced Analytics</h2>
            <span className="text-xs text-slate-500 bg-slate-100 px-2 py-1 rounded-full">New APIs</span>
          </div>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Dashboard Analytics Summary */}
            {analyticsDashboard && (
              <Card className="shadow-sm border-slate-200/60">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg font-semibold text-slate-900">Dashboard Overview</CardTitle>
                  <p className="text-sm text-slate-500 mt-1">Quick summary of platform content</p>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4">
                    {Object.entries(analyticsDashboard.overview || analyticsDashboard).slice(0, 6).map(([key, value]: [string, any]) => (
                      <div key={key} className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                        <p className="text-xs text-slate-500 capitalize mb-1">{key.replace(/_/g, ' ')}</p>
                        <p className="text-xl font-bold text-slate-900">
                          {typeof value === 'number' ? value.toLocaleString() : typeof value === 'string' ? value : '-'}
                        </p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* User Distribution - Pie Chart */}
            {(analyticsUsers || rawUsers.length > 0) && (
              <Card className="shadow-sm border-slate-200/60">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg font-semibold text-slate-900">User Analytics</CardTitle>
                  <p className="text-sm text-slate-500 mt-1">User distribution by premium status</p>
                </CardHeader>
                <CardContent>
                  <div className="h-[240px] flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={[
                            { name: 'Premium', value: data?.stats?.paidUsers || 0, color: '#F59E0B' },
                            { name: 'Free', value: (data?.stats?.totalUsers || 0) - (data?.stats?.paidUsers || 0), color: '#3B82F6' },
                          ]}
                          innerRadius={60}
                          outerRadius={80}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          <Cell fill="#F59E0B" />
                          <Cell fill="#3B82F6" />
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="grid grid-cols-2 gap-2 mt-2">
                    <div className="text-center">
                      <p className="text-xs text-slate-500">Premium %</p>
                      <p className="text-lg font-semibold text-amber-600">
                        {data?.stats?.totalUsers ? Math.round((data.stats.paidUsers / data.stats.totalUsers) * 100) : 0}%
                      </p>
                    </div>
                    <div className="text-center">
                      <p className="text-xs text-slate-500">User Growth</p>
                      <p className={`text-lg font-semibold ${(data?.stats?.userGrowth ?? 0) >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                        {(data?.stats?.userGrowth ?? 0) > 0 ? '+' : ''}{data?.stats?.userGrowth ?? 0}%
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Exam Analytics - Categories */}
            {analyticsExams && (
              <Card className="shadow-sm border-slate-200/60 lg:col-span-1">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg font-semibold text-slate-900">Category Popularity</CardTitle>
                  <p className="text-sm text-slate-500 mt-1">Attempts per category</p>
                </CardHeader>
                <CardContent>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analyticsExams.categories?.slice(0, 8) || []}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="name" fontSize={11} tickFormatter={(v) => v.substring(0, 10)} />
                        <YAxis fontSize={11} />
                        <Tooltip />
                        <Bar dataKey="total_attempts" fill="#6366F1" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Revenue Analytics - Revenue per Plan */}
            {analyticsRevenue && (
              <Card className="shadow-sm border-slate-200/60 lg:col-span-1">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg font-semibold text-slate-900">Revenue per Plan</CardTitle>
                  <p className="text-sm text-slate-500 mt-1">Financial performance by subscription tier</p>
                </CardHeader>
                <CardContent>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analyticsRevenue.revenue_per_plan || []}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="plan_name" fontSize={11} />
                        <YAxis fontSize={11} tickFormatter={(v) => `$${v}`} />
                        <Tooltip formatter={(v) => [`$${v}`, 'Revenue']} />
                        <Bar dataKey="total" fill="#10B981" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Topic Analytics - Weak vs Strong */}
            {analyticsTopics && (
              <Card className="shadow-sm border-slate-200/60 lg:col-span-2">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg font-semibold text-slate-900">Topic Performance</CardTitle>
                  <p className="text-sm text-slate-500 mt-1">Success rates for top performing topics</p>
                </CardHeader>
                <CardContent>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analyticsTopics.strong_topics?.slice(0, 10) || []}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="name" fontSize={11} />
                        <YAxis fontSize={11} tickFormatter={(v) => `${v}%`} />
                        <Tooltip />
                        <Bar dataKey="success_rate" fill="#10B981" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Growth and Submissions Section */}
            {analyticsDashboard?.growth && (
              <Card className="shadow-sm border-slate-200/60 lg:col-span-1">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg font-semibold text-slate-900">User Growth</CardTitle>
                  <p className="text-sm text-slate-500 mt-1">New registrations (last 6 months)</p>
                </CardHeader>
                <CardContent>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={analyticsDashboard.growth}>
                        <defs>
                          <linearGradient id="colorGrowth" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.1}/>
                            <stop offset="95%" stopColor="#3B82F6" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="month" fontSize={11} />
                        <YAxis fontSize={11} />
                        <Tooltip />
                        <Area type="monotone" dataKey="count" stroke="#3B82F6" fillOpacity={1} fill="url(#colorGrowth)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            )}

            {analyticsDashboard?.submissions && (
              <Card className="shadow-sm border-slate-200/60 lg:col-span-1">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg font-semibold text-slate-900">Monthly Submissions</CardTitle>
                  <p className="text-sm text-slate-500 mt-1">Question submissions (last 12 months)</p>
                </CardHeader>
                <CardContent>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analyticsDashboard.submissions}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="month" fontSize={11} />
                        <YAxis fontSize={11} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Question Analytics - Performance */}
            {analyticsQuestions && (
              <Card className="shadow-sm border-slate-200/60 lg:col-span-2">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg font-semibold text-slate-900">Hardest Topics</CardTitle>
                  <p className="text-sm text-slate-500 mt-1">Topics with highest failure rates</p>
                </CardHeader>
                <CardContent>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analyticsTopics?.weak_topics?.slice(0, 10) || []}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="name" fontSize={11} />
                        <YAxis fontSize={11} tickFormatter={(v) => `${v}%`} />
                        <Tooltip />
                        <Bar dataKey="failure_rate" fill="#EF4444" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}
      </div>
    </DashboardErrorBoundary>
  );
}
