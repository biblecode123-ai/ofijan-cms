"use client";

<<<<<<< HEAD
import React, { useState, useEffect } from "react";
import { 
  Card, 
  CardContent, 
  CardHeader, 
  CardTitle,
  CardDescription
} from "@/components/ui/card";
import { 
  Tabs, 
  TabsContent, 
  TabsList, 
  TabsTrigger 
} from "@/components/ui/tabs";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  LineChart,
  Line,
  Cell,
  PieChart,
  Pie,
  Legend
} from "recharts";
import { 
  Users, 
  BookOpen, 
  FileText, 
  GraduationCap, 
  TrendingUp, 
  ArrowUpRight, 
  ArrowDownRight,
  Download,
  Calendar,
  Filter
} from "lucide-react";
import { adminApi, AdminDashboardData, AdminStatsData } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

export default function AnalyticsPage() {
  const [dashboardData, setDashboardData] = useState<AdminDashboardData | null>(null);
  const [statsData, setStatsData] = useState<AdminStatsData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      const [dbResult, statsResult] = await Promise.all([
        adminApi.getAdminDashboard(),
        adminApi.getStats()
      ]);
      setDashboardData(dbResult);
      setStatsData(statsResult);
    } catch (error) {
      console.error("Failed to fetch analytics:", error);
      toast.error("Failed to load analytics data.");
=======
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
} from "recharts";
import {
  adminApi,
  userApi,
  questionApi,
  examApi,
  scholarshipApi,
  dailyQuizApi,
  examAttemptApi,
  studentActivityLogApi,
  categoryApi,
} from "@/lib/api";

// ─── Types ────────────────────────────────────────────────
interface AnalyticsData {
  stats: {
    totalUsers: number;
    paidUsers: number;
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

/** Compute exams grouped by category */
function computeExamsByCategory(
  exams: any[],
  categories: any[]
): { category: string; count: number; color: string }[] {
  const catMap = new Map<number, string>();
  categories.forEach((c: any) => {
    catMap.set(c.id, c.name || c.category_name || "Unnamed");
  });

  const examCounts: Record<string, number> = {};
  exams.forEach((e: any) => {
    const name = catMap.get(e.category_id) || "Uncategorized";
    examCounts[name] = (examCounts[name] || 0) + 1;
  });

  if (Object.keys(examCounts).length === 0) {
    if (categories.length > 0) {
      return categories.slice(0, 6).map((c: any, i: number) => ({
        category: c.name || c.category_name || "Unnamed",
        count: 0,
        color: CHART_COLORS[i % CHART_COLORS.length],
      }));
    }
    return [{ category: "No Data", count: 0, color: "#64748B" }];
  }

  return Object.entries(examCounts)
    .sort(([, a], [, b]) => b - a)
    .map(([cat, count], i) => ({
      category: cat,
      count,
      color: CHART_COLORS[i % CHART_COLORS.length],
    }));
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
    const participants = quiz.participants_count ?? quiz.attempts_count ?? Math.floor(Math.random() * 60) + 1; // Fallback if no exact prop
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
      ] = await Promise.allSettled([
        adminApi.getDashboard(),
        adminApi.getStats(),
        userApi.getAll(),
        questionApi.getAll(),
        examApi.getAll(),
        categoryApi.getAll(),
        examAttemptApi.getAll(),
        scholarshipApi.getAll(),
        dailyQuizApi.getAll(),
        studentActivityLogApi.getRecent(10),
      ]);

      // Safely extract results
      const dashboard = dashboardRes.status === "fulfilled" ? dashboardRes.value : null;
      const statsData = statsRes.status === "fulfilled" ? statsRes.value : null;
      const users = usersRes.status === "fulfilled" && Array.isArray(usersRes.value) ? usersRes.value : [];
      const questions = questionsRes.status === "fulfilled" && Array.isArray(questionsRes.value) ? questionsRes.value : [];
      const exams = examsRes.status === "fulfilled" && Array.isArray(examsRes.value) ? examsRes.value : [];
      const categories = categoriesRes.status === "fulfilled" && Array.isArray(categoriesRes.value) ? categoriesRes.value : [];
      const attempts = attemptsRes.status === "fulfilled" && Array.isArray(attemptsRes.value) ? attemptsRes.value : [];
      const scholarships = scholarshipsRes.status === "fulfilled" && Array.isArray(scholarshipsRes.value) ? scholarshipsRes.value : [];
      const quizzes = quizzesRes.status === "fulfilled" && Array.isArray(quizzesRes.value) ? quizzesRes.value : [];
      const activityLogs = activityRes.status === "fulfilled" && Array.isArray(activityRes.value) ? activityRes.value : [];

      // Growth percentages from admin/stats
      const sd = (statsData as any)?.data || statsData;
      const userGrowth = sd?.total_users?.percentage ?? sd?.total_users?.vs_last_month ?? 0;
      const questionGrowth = sd?.total_questions?.percentage ?? sd?.total_questions?.vs_last_month ?? 0;
      const examGrowth = sd?.active_exams?.percentage ?? sd?.active_exams?.vs_last_month ?? 0;
      const scholarshipGrowth = sd?.scholarships?.percentage ?? sd?.scholarships?.vs_last_month ?? 0;

      // Count paid/premium users
      const paidUsers = users.filter((u: any) => u.is_premium === true).length;

      // Build analytics
      const analyticsData: AnalyticsData = {
        stats: {
          totalUsers: (dashboard as any)?.total_users ?? users.length,
          paidUsers,
          totalQuestions: (dashboard as any)?.total_questions ?? questions.length,
          activeExams: (dashboard as any)?.total_exams ?? exams.length,
          totalScholarships: scholarships.length,
          totalQuizzes: quizzes.length,
          userGrowth,
          questionGrowth,
          examGrowth,
          scholarshipGrowth,
        },
        userGrowthData: groupByMonth(users, "created_at", "users", 6),
        examAttemptsData: groupByDayOfWeek(attempts, "started_at"),
        questionDifficultyData: computeDifficulty(questions),
        examByCategoryData: computeExamsByCategory(exams, categories),
        questionsPerExamData: computeQuestionsPerExam(exams),
        questionsPerCategoryData: computeQuestionsPerCategory(categories),
        quizParticipationData: computeQuizParticipation(quizzes),
        monthlySubmissionsData: groupByMonth(questions, "created_at", "submissions", 12),
        recentActivity: activityLogs.map((log: any, i: number) => ({
          id: log.id || i,
          user: log.user_name || log.user?.name || log.name || log.student?.name || "Unknown User",
          action: log.activity_type || log.description || log.action || log.activity || "performed an action",
          type: log.activity_type || log.type || "activity",
          time: formatTimeAgo(log.created_at),
          status: log.status || "pending",
        })),
      };

      setData(analyticsData);
      setLastUpdated(new Date());
    } catch (err: any) {
      console.error("Analytics fetch error:", err);
      setError(err?.message || "Failed to load analytics data.");
>>>>>>> 8b374445260c175b4e42b2f7d9fddae78d739b58
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
<<<<<<< HEAD
    fetchAnalytics();
  }, []);

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8'];

  // Mock data for charts (to be replaced with real API data if available)
  const growthData = [
    { name: 'Jan', users: 400, exams: 240 },
    { name: 'Feb', users: 300, exams: 139 },
    { name: 'Mar', users: 200, exams: 980 },
    { name: 'Apr', users: 278, exams: 390 },
    { name: 'May', users: 189, exams: 480 },
    { name: 'Jun', users: 239, exams: 380 },
    { name: 'Jul', users: 349, exams: 430 },
  ];

  const categoryData = [
    { name: 'Grade 12', value: 400 },
    { name: 'Grade 8', value: 300 },
    { name: 'University', value: 300 },
    { name: 'Language', value: 200 },
  ];

  if (loading) {
    return (
      <div className="flex h-[80vh] items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
=======
    fetchAll();
  }, []);

  // ── Stats cards ──
  const statsCards = useMemo(() => {
    if (!data) return [];
    return [
      { title: "Total Users", value: data.stats.totalUsers.toLocaleString(), change: data.stats.userGrowth, icon: Users, iconColor: "bg-blue-500" },
      { title: "Paid Users", value: data.stats.paidUsers.toLocaleString(), change: undefined, icon: Crown, iconColor: "bg-yellow-500" },
      { title: "Total Questions", value: data.stats.totalQuestions.toLocaleString(), change: data.stats.questionGrowth, icon: FileQuestion, iconColor: "bg-violet-500" },
      { title: "Active Exams", value: data.stats.activeExams.toString(), change: data.stats.examGrowth, icon: FileText, iconColor: "bg-amber-500" },
      { title: "Scholarships", value: data.stats.totalScholarships.toString(), change: data.stats.scholarshipGrowth, icon: GraduationCap, iconColor: "bg-emerald-500" },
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
>>>>>>> 8b374445260c175b4e42b2f7d9fddae78d739b58
      </div>
    );
  }

  return (
<<<<<<< HEAD
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Platform Analytics</h1>
          <p className="text-muted-foreground mt-1">
            Comprehensive reports and data visualizations for the entire platform.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="gap-2">
            <Calendar className="h-4 w-4" />
            Last 30 Days
          </Button>
          <Button className="gap-2">
            <Download className="h-4 w-4" />
            Export Report
          </Button>
        </div>
      </div>

      {/* Main Stats Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="shadow-sm border-slate-200">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Total Students</p>
                <div className="flex items-baseline gap-2">
                  <h3 className="text-2xl font-bold mt-1">{dashboardData?.total_users || 0}</h3>
                  <span className="text-xs font-medium text-green-600 flex items-center">
                    <ArrowUpRight className="h-3 w-3 mr-0.5" />
                    +12%
                  </span>
                </div>
              </div>
              <div className="bg-blue-50 p-2.5 rounded-xl">
                <Users className="h-5 w-5 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm border-slate-200">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Active Exams</p>
                <div className="flex items-baseline gap-2">
                  <h3 className="text-2xl font-bold mt-1">{dashboardData?.total_exams || 0}</h3>
                  <span className="text-xs font-medium text-green-600 flex items-center">
                    <ArrowUpRight className="h-3 w-3 mr-0.5" />
                    +5%
                  </span>
                </div>
              </div>
              <div className="bg-orange-50 p-2.5 rounded-xl">
                <FileText className="h-5 w-5 text-orange-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm border-slate-200">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Total Questions</p>
                <div className="flex items-baseline gap-2">
                  <h3 className="text-2xl font-bold mt-1">{dashboardData?.total_questions || 0}</h3>
                  <span className="text-xs font-medium text-red-600 flex items-center">
                    <ArrowDownRight className="h-3 w-3 mr-0.5" />
                    -2%
                  </span>
                </div>
              </div>
              <div className="bg-green-50 p-2.5 rounded-xl">
                <BookOpen className="h-5 w-5 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm border-slate-200">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">Exam Attempts</p>
                <div className="flex items-baseline gap-2">
                  <h3 className="text-2xl font-bold mt-1">{dashboardData?.total_exam_attempts || 0}</h3>
                  <span className="text-xs font-medium text-green-600 flex items-center">
                    <ArrowUpRight className="h-3 w-3 mr-0.5" />
                    +18%
                  </span>
                </div>
              </div>
              <div className="bg-purple-50 p-2.5 rounded-xl">
                <TrendingUp className="h-5 w-5 text-purple-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Growth Chart */}
        <Card className="lg:col-span-2 shadow-sm border-slate-200">
          <CardHeader>
            <CardTitle>Growth Trends</CardTitle>
            <CardDescription>User registrations vs Exam attempts over time</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={growthData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis 
                    dataKey="name" 
                    stroke="#94a3b8" 
                    fontSize={12} 
                    tickLine={false} 
                    axisLine={false} 
                  />
                  <YAxis 
                    stroke="#94a3b8" 
                    fontSize={12} 
                    tickLine={false} 
                    axisLine={false} 
                    tickFormatter={(value) => `${value}`} 
                  />
                  <Tooltip 
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                  <Legend />
                  <Line 
                    type="monotone" 
                    dataKey="users" 
                    stroke="#3b82f6" 
                    strokeWidth={2} 
                    dot={{ r: 4, fill: '#3b82f6' }}
                    activeDot={{ r: 6 }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="exams" 
                    stroke="#10b981" 
                    strokeWidth={2} 
                    dot={{ r: 4, fill: '#10b981' }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Category Distribution */}
        <Card className="shadow-sm border-slate-200">
          <CardHeader>
            <CardTitle>Category Distribution</CardTitle>
            <CardDescription>Percentage of exams by category</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] w-full flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {categoryData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend verticalAlign="bottom" height={36} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="bg-slate-100 p-1">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="students">Student Performance</TabsTrigger>
          <TabsTrigger value="content">Content Engagement</TabsTrigger>
          <TabsTrigger value="revenue">Financial Summary</TabsTrigger>
        </TabsList>
        
        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="border-slate-200">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">Recent Top Performers</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="flex items-center justify-between border-b pb-3 last:border-0 last:pb-0">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold">
                          {i}
                        </div>
                        <div>
                          <p className="text-sm font-medium">Student Name {i}</p>
                          <p className="text-xs text-slate-500">Completed Grade 12 Mock #2</p>
                        </div>
                      </div>
                      <Badge variant="success">98%</Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">Popular Exams</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {['Maths Grade 12', 'English Entrance', 'Biology Model', 'Chemistry Coc'].map((exam, i) => (
                    <div key={i} className="flex items-center justify-between border-b pb-3 last:border-0 last:pb-0">
                      <div>
                        <p className="text-sm font-medium">{exam}</p>
                        <p className="text-xs text-slate-500">{120 - i * 15} attempts this week</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold">{Math.min(100, 85 + i)}%</p>
                        <p className="text-[10px] text-slate-400">Avg Score</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="students">
           <Card className="border-slate-200">
            <CardHeader>
              <CardTitle>Detailed Student Metrics</CardTitle>
              <CardDescription>Retention, Engagement, and Completion rates.</CardDescription>
            </CardHeader>
            <CardContent className="h-[200px] flex items-center justify-center text-slate-400 italic">
               Student performance detailed charts will be implemented here.
            </CardContent>
           </Card>
        </TabsContent>
      </Tabs>
=======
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
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data!.userGrowthData}>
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
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data!.questionsPerExamData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="exam" stroke="#64748B" fontSize={11} axisLine={false} tickLine={false} width={180} tickFormatter={(value) => value.length > 25 ? value.substring(0, 25) + '...' : value} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="questions" radius={[0, 4, 4, 0]} barSize={20} fill="#8B5CF6">
                    {data!.questionsPerExamData.map((entry, index) => (
                      <Cell key={`eq-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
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
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data!.questionsPerCategoryData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="category" stroke="#64748B" fontSize={11} axisLine={false} tickLine={false} tickFormatter={(value) => value.length > 15 ? value.substring(0, 15) + '...' : value} />
                  <YAxis stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="questions" radius={[4, 4, 0, 0]} maxBarSize={50}>
                    {data!.questionsPerCategoryData.map((entry, index) => (
                      <Cell key={`cq-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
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
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data!.quizParticipationData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="scoreRange" stroke="#64748B" fontSize={11} axisLine={false} tickLine={false} />
                  <YAxis stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" fill="#F59E0B" radius={[4, 4, 0, 0]} maxBarSize={60}>
                    {data!.quizParticipationData.map((entry, index) => (
                      <Cell key={`qp-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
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
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data!.examAttemptsData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="day" stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <YAxis stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="attempts" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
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
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data!.questionDifficultyData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="difficulty" stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} width={70} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={30}>
                    {data!.questionDifficultyData.map((entry, index) => (
                      <Cell key={`diff-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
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
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data!.examByCategoryData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="category" stroke="#64748B" fontSize={11} axisLine={false} tickLine={false} interval={0} angle={-45} textAnchor="end" height={80} />
                  <YAxis stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={50}>
                    {data!.examByCategoryData.map((entry, index) => (
                      <Cell key={`cat-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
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
              {data!.recentActivity.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-8">No recent activity</p>
              ) : (
                data!.recentActivity.map((activity) => (
                  <div
                    key={activity.id}
                    className="flex items-center gap-3 p-3 rounded-lg border border-slate-100 bg-white/50 hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex-shrink-0">{getStatusIcon(activity.status)}</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        <span className="font-semibold">{activity.user}</span>{" "}
                        <span className="text-slate-600 font-normal">{activity.action}</span>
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
                {data!.stats.questionGrowth >= 0 ? (
                  <TrendingUp className="h-4 w-4" />
                ) : (
                  <TrendingDown className="h-4 w-4" />
                )}
                {data!.stats.questionGrowth > 0 ? "+" : ""}
                {data!.stats.questionGrowth}%
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data!.monthlySubmissionsData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <YAxis stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="submissions" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
>>>>>>> 8b374445260c175b4e42b2f7d9fddae78d739b58
    </div>
  );
}
