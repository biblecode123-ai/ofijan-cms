"use client";

import React, { useEffect, useState, useMemo } from "react";
import dynamic from "next/dynamic";
import { StatsCard } from "@/components/dashboard/stats-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Users,
  FileQuestion,
  FileText,
  GraduationCap,
  BookOpen,
  Loader2,
  XCircle,
  TrendingUp,
  TrendingDown,
  BarChart3,
  RefreshCw,
  Calendar,
  Crown,
  ClipboardCheck,
  Clock,
  CheckCircle2,
<<<<<<< HEAD
  Trophy,
  Target,
=======
  Upload,
  Brain,
  AlertTriangle,
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
} from "lucide-react";
import {
  adminApi,
  userApi,
  questionApi,
  examApi,
  dailyQuizApi,
  examAttemptApi,
  userActivityLogApi,
  categoryApi,
<<<<<<< HEAD
  studyAdminApi,
=======
  type SourceDocument,
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
} from "@/lib/api";
import api from "@/lib/api";
import { DashboardErrorBoundary, ErrorBoundary } from "@/components/error-boundary";
import type { ChartData } from "@/components/dashboard/chart-content";

const ChartSection = dynamic(
  () => import("@/components/dashboard/chart-content").then((m) => m.ChartContent),
  { ssr: false }
);

// ─── Types ────────────────────────────────────────────────
interface AnalyticsData {
  stats: {
    totalUsers: number;
    paidUsers: number;
    totalQuestions: number;
    activeExams: number;
  totalQuizzes: number;
  userGrowth: number;
  questionGrowth: number;
  examGrowth: number;
  };
  attemptStats: {
    totalAttempts: number;
    completedAttempts: number;
    ongoingAttempts: number;
    abandonedAttempts: number;
    monthlyAttempts: number;
  };
  userGrowthData: { month: string; users: number }[];
  examAttemptsData: { day: string; attempts: number }[];
  premiumUserGrowthData: { month: string; premiumUsers: number }[];
  examByCategoryData: { category: string; count: number; color: string }[];
  topExamsByAttempts: { exam: string; attempts: number; color: string }[];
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

function groupByDayOfWeek(
  attempts: any[],
  dateField: string
): { day: string; attempts: number }[] {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  attempts.forEach((a) => {
    const d = new Date(a[dateField]);
    if (isNaN(d.getTime())) return;
    const dayIdx = (d.getDay() + 6) % 7;
    counts[dayIdx]++;
  });
  return DAY_NAMES.map((day, i) => ({ day, attempts: counts[i] }));
}

function computeTopExamsByAttempts(
  attempts: any[],
  exams: any[]
): { exam: string; attempts: number; color: string }[] {
  if (attempts.length === 0 || exams.length === 0) {
    return [{ exam: "No Data", attempts: 0, color: "#64748B" }];
  }

  const examMap = new Map<number, string>();
  exams.forEach((e: any) => {
    examMap.set(e.id, e.exam_title || e.title || `Exam ${e.id}`);
  });

  const attemptCounts = new Map<number, number>();
  attempts.forEach((a: any) => {
    const id = a.exam_id;
    if (id) attemptCounts.set(id, (attemptCounts.get(id) || 0) + 1);
  });

  return [...attemptCounts.entries()]
    .map(([examId, count], i) => ({
      exam: examMap.get(examId) || `Exam ${examId}`,
      attempts: count,
      color: CHART_COLORS[i % CHART_COLORS.length],
    }))
    .sort((a, b) => b.attempts - a.attempts)
    .slice(0, 5);
}

function computeQuestionsPerCategory(
  questions: any[],
  categories: any[]
): { category: string; questions: number; color: string }[] {
  if (categories.length === 0) {
    return [{ category: "No Categories", questions: 0, color: "#64748B" }];
  }
  const countByCategory: Record<number, number> = {};
  questions.forEach((q: any) => {
    const catId = q.category_id;
    if (catId != null) countByCategory[catId] = (countByCategory[catId] || 0) + 1;
  });
  return categories
    .map((c: any, i: number) => ({
      category: c.name || c.category_name || "Unnamed",
      questions: countByCategory[c.id] ?? 0,
      color: CHART_COLORS[i % CHART_COLORS.length],
    }))
    .filter((c) => c.questions > 0)
    .sort((a, b) => b.questions - a.questions)
    .slice(0, 10);
}

function computeExamsByCategory(
  exams: any[],
  categories: any[]
): { category: string; count: number; color: string }[] {
  if (categories.length === 0) {
    return [{ category: "No Data", count: 0, color: "#64748B" }];
  }

  const catMap = new Map<number, string>();
  categories.forEach((c: any) => {
    catMap.set(c.id, c.name || c.category_name || "Unnamed");
  });

  const examCounts: Record<string, number> = {};
  exams.forEach((e: any) => {
    const name = catMap.get(e.category_id) || "Uncategorized";
    examCounts[name] = (examCounts[name] || 0) + 1;
  });

  return categories.map((c: any, i: number) => {
    const name = c.name || c.category_name || "Unnamed";
    return {
      category: name,
      count: examCounts[name] || 0,
      color: CHART_COLORS[i % CHART_COLORS.length],
    };
  });
}

function computeQuizParticipation(
  quizzes: any[]
): { scoreRange: string; count: number; color: string }[] {
  if (quizzes.length === 0) {
    return [{ scoreRange: "No Quizzes", count: 0, color: "#64748B" }];
  }

  const bins = [
    { max: 10, label: "1-10 participants", count: 0 },
    { max: 50, label: "11-50 participants", count: 0 },
    { max: 100, label: "51-100 participants", count: 0 },
    { max: 500, label: "101-500 participants", count: 0 },
    { max: Infinity, label: "500+ participants", count: 0 },
  ];

  quizzes.forEach((quiz: any) => {
    const participants = quiz.participants_count ?? quiz.attempts_count ?? 0;
    for (const bin of bins) {
      if (participants <= bin.max) {
        bin.count++;
        break;
      }
    }
  });

  return bins
    .filter((b) => b.count > 0 || b.max <= 100)
    .map((b, i) => ({
      scoreRange: b.label,
      count: b.count,
      color: CHART_COLORS[i % CHART_COLORS.length],
    }));
}

// ─── Page Component ───────────────────────────────────────
export default function AdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [studyAnalytics, setStudyAnalytics] = useState<any | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const [rawUsers, setRawUsers] = useState<any[]>([]);
  const [rawQuestions, setRawQuestions] = useState<any[]>([]);
  const [rawExams, setRawExams] = useState<any[]>([]);
  const [rawCategories, setRawCategories] = useState<any[]>([]);
  const [aiDocuments, setAiDocuments] = useState<SourceDocument[]>([]);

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
        categoriesRes,
        attemptsRes,
        quizzesRes,
        activityRes,
        attemptsByDayRes,
<<<<<<< HEAD
        studyAnalyticsRes,
=======
        aiDocsRes,
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
      ] = await Promise.allSettled([
        adminApi.getDashboard(),
        adminApi.getStats(),
        userApi.getAllNoPagination(),
        questionApi.getAll(),
        examApi.getAllNoPagination(),
        categoryApi.getAll(),
        examAttemptApi.getAll(),
        dailyQuizApi.getAll(),
        userActivityLogApi.getRecent(10),
        examAttemptApi.getByDayOfWeek(),
<<<<<<< HEAD
        studyAdminApi.getAnalytics(),
=======
        api.aiImport.getAll({ per_page: 5 }),
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
      ]);


      const dashboard = dashboardRes.status === "fulfilled" ? dashboardRes.value : null;
      const statsData = statsRes.status === "fulfilled" ? statsRes.value : null;
      const users = usersRes.status === "fulfilled" && Array.isArray(usersRes.value) ? usersRes.value : [];
      const questions = questionsRes.status === "fulfilled" && Array.isArray(questionsRes.value) ? questionsRes.value : [];
      const exams = examsRes.status === "fulfilled" && Array.isArray(examsRes.value) ? examsRes.value : [];
      const categories = categoriesRes.status === "fulfilled" && Array.isArray(categoriesRes.value) ? categoriesRes.value : [];

      setRawUsers(users);
      setRawQuestions(questions);
      setRawExams(exams);
      setRawCategories(categories);
      const aiDocs = aiDocsRes.status === "fulfilled"
        ? (aiDocsRes.value as any)?.data
          ? (aiDocsRes.value as any).data
          : Array.isArray(aiDocsRes.value) ? aiDocsRes.value : []
        : [];
      setAiDocuments(aiDocs);
      const rawAttempts = attemptsRes.status === "fulfilled" ? attemptsRes.value : null;
      const attempts = Array.isArray(rawAttempts)
        ? rawAttempts
        : Array.isArray((rawAttempts as any)?.data)
          ? (rawAttempts as any).data
          : [];
      const quizzes = quizzesRes.status === "fulfilled" && Array.isArray(quizzesRes.value) ? quizzesRes.value : [];
      const activityLogs = Array.isArray(activityRes.status === "fulfilled" ? activityRes.value : null)
        ? activityRes.status === "fulfilled" ? activityRes.value : []
        : [];
      const attemptsByDay = attemptsByDayRes.status === "fulfilled" && Array.isArray(attemptsByDayRes.value) ? attemptsByDayRes.value : null;

      const sd = (statsData as any)?.data || statsData;
      const userGrowth = sd?.total_users?.percentage ?? sd?.total_users?.vs_last_month ?? 0;
      const questionGrowth = sd?.total_questions?.percentage ?? sd?.total_questions?.vs_last_month ?? 0;
      const examGrowth = sd?.active_exams?.percentage ?? sd?.active_exams?.vs_last_month ?? 0;

      const getValidCount = (analyticsVal: any, fallback: number) => {
        const num = Number(analyticsVal);
        return (num > 0) ? num : fallback;
      };

      const paidUsers = getValidCount(
        null,
        users.filter((u: any) => u.is_premium === true || u.is_premium === 1 || u.is_premium === '1').length
      );

      const now = new Date();
      const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const monthlyAttempts = attempts.filter((a: any) => {
        const d = new Date(a.started_at || a.created_at);
        return d >= currentMonthStart;
      }).length;

      const completedAttempts = attempts.filter((a: any) => a.status === "submitted").length;
      const ongoingAttempts = attempts.filter((a: any) => a.status === "ongoing").length;
      const abandonedAttempts = attempts.filter((a: any) => a.status === "abandoned").length;

      const analyticsData: AnalyticsData = {
        stats: {
          totalUsers: getValidCount(
            (dashboard as any)?.total_users,
            users.length
          ),
          paidUsers,
          totalQuestions: getValidCount(
            (dashboard as any)?.total_questions,
            questions.length
          ),
          activeExams: getValidCount(
            (dashboard as any)?.total_exams,
            exams.filter((e: any) => e.is_active !== false).length
          ),
          totalQuizzes: getValidCount(
            (dashboard as any)?.total_quizzes,
            quizzes.length
          ),
          userGrowth,
          questionGrowth,
          examGrowth,
        },
        attemptStats: {
          totalAttempts: attempts.length,
          completedAttempts,
          ongoingAttempts,
          abandonedAttempts,
          monthlyAttempts,
        },
        userGrowthData: groupByMonth(users, "created_at", "users", 6),
        examAttemptsData: attemptsByDay
          ? DAY_NAMES.map((day) => {
              const match = attemptsByDay.find((d: any) => d.day === day);
              return { day, attempts: match ? match.attempts : 0 };
            })
          : groupByDayOfWeek(attempts, "started_at"),
        premiumUserGrowthData: groupByMonth(
          users.filter((u: any) => u.is_premium === true || u.is_premium === 1 || u.is_premium === '1'),
          "created_at", "premiumUsers", 6
        ),
        examByCategoryData: computeExamsByCategory(exams, categories),
        topExamsByAttempts: computeTopExamsByAttempts(attempts, exams),
        questionsPerCategoryData: computeQuestionsPerCategory(questions, categories),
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
    } catch (err: any) {
      console.error("Dashboard fetch error:", err);
      if (!data) setError("Some data failed to load. Dashboard showing partial results.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const statsCards = useMemo(() => {
    if (!data) return [];
    const studyStats = studyAnalytics?.summary;
    
    return [
      { title: "Total Users", value: (data.stats.totalUsers || 0).toLocaleString(), change: data.stats.userGrowth, icon: Users, gradient: "from-blue-600 to-indigo-500" },
      { title: "Paid Users", value: (data.stats.paidUsers || 0).toLocaleString(), change: undefined, icon: Crown, gradient: "from-amber-500 to-orange-500" },
      { title: "Total Questions", value: (data.stats.totalQuestions || 0).toLocaleString(), change: data.stats.questionGrowth, icon: FileQuestion, gradient: "from-emerald-500 to-teal-500" },
      { title: "Active Exams", value: (data.stats.activeExams || 0).toString(), change: data.stats.examGrowth, icon: FileText, gradient: "from-violet-500 to-purple-600" },
      { title: "Total Attempts", value: (data.attemptStats.totalAttempts || 0).toLocaleString(), change: undefined, icon: ClipboardCheck, gradient: "from-cyan-500 to-blue-500" },
      { title: "Completed", value: (data.attemptStats.completedAttempts || 0).toLocaleString(), change: undefined, icon: CheckCircle2, gradient: "from-green-500 to-emerald-500" },
      { title: "Ongoing", value: (data.attemptStats.ongoingAttempts || 0).toLocaleString(), change: undefined, icon: Clock, gradient: "from-amber-400 to-yellow-500" },
      { title: "This Month", value: (data.attemptStats.monthlyAttempts || 0).toLocaleString(), change: undefined, icon: TrendingUp, gradient: "from-rose-500 to-pink-500" },
      { title: "Active Study Plans", value: (studyStats?.active_plans || 0).toString(), change: undefined, icon: BookOpen, gradient: "from-indigo-500 to-blue-500" },
      { title: "Avg Quiz Score", value: `${studyStats?.average_quiz_score || 0}%`, change: undefined, icon: Trophy, gradient: "from-amber-400 to-yellow-600" },
      { title: "Blueprint Readiness", value: `${studyStats?.avg_blueprint_readiness || 0}%`, change: undefined, icon: Target, gradient: "from-emerald-400 to-teal-600" },
    ];
  }, [data, studyAnalytics]);

  if (loading) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-slate-500">Loading dashboard data...</p>
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-4 max-w-md text-center">
          <div className="rounded-full bg-red-100 p-4">
            <XCircle className="h-8 w-8 text-red-500" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Failed to Load Dashboard</h3>
            <p className="text-sm text-slate-500 mt-2">{error}</p>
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
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Dashboard</h1>
          </div>
          <p className="text-slate-500 mt-1">Platform overview and insights from real-time data.</p>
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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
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
      )}

      {/* AI Import Widget */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <div className="flex items-center gap-2">
            <Brain className="h-5 w-5 text-violet-600" />
            <CardTitle className="text-base">AI Question Import</CardTitle>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => window.location.href = "/admin/ai-import"}>
              View All
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {aiDocuments.length === 0 ? (
            <div className="text-center py-6">
              <Brain className="h-10 w-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm text-slate-500">No documents imported yet.</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => window.location.href = "/admin/ai-import"}
              >
                <Upload className="h-4 w-4 mr-2" />
                Upload First Document
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Quick Stats */}
              <div className="grid grid-cols-4 gap-3 mb-4">
                {(() => {
                  const total = aiDocuments.length;
                  const processing = aiDocuments.filter((d) => ["extracting", "processing", "importing"].includes(d.status)).length;
                  const completed = aiDocuments.filter((d) => ["imported", "processed"].includes(d.status)).length;
                  const failed = aiDocuments.filter((d) => d.status === "failed").length;
                  return (
                    <>
                      <div className="text-center p-2 bg-slate-50 rounded-lg">
                        <p className="text-lg font-bold">{total}</p>
                        <p className="text-xs text-muted-foreground">Documents</p>
                      </div>
                      <div className="text-center p-2 bg-blue-50 rounded-lg">
                        <p className="text-lg font-bold text-blue-600">{processing}</p>
                        <p className="text-xs text-muted-foreground">Processing</p>
                      </div>
                      <div className="text-center p-2 bg-green-50 rounded-lg">
                        <p className="text-lg font-bold text-green-600">{completed}</p>
                        <p className="text-xs text-muted-foreground">Completed</p>
                      </div>
                      <div className="text-center p-2 bg-red-50 rounded-lg">
                        <p className="text-lg font-bold text-red-600">{failed}</p>
                        <p className="text-xs text-muted-foreground">Failed</p>
                      </div>
                    </>
                  );
                })()}
              </div>

              {/* Recent Documents */}
              <div className="space-y-2">
                {aiDocuments.slice(0, 5).map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between p-2 rounded-lg border hover:bg-slate-50 cursor-pointer transition-colors"
                    onClick={() => window.location.href = `/admin/ai-import/${doc.id}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{doc.original_name}</p>
                        <p className="text-xs text-muted-foreground">
                          {doc.size_formatted} — {doc.questions_found || 0} questions
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium shrink-0 ${
                        doc.status === "imported"
                          ? "bg-green-100 text-green-700"
                          : doc.status === "processed"
                          ? "bg-blue-100 text-blue-700"
                          : doc.status === "failed"
                          ? "bg-red-100 text-red-700"
                          : ["extracting", "processing", "importing"].includes(doc.status)
                          ? "bg-yellow-100 text-yellow-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {doc.status === "extracting" || doc.status === "processing" || doc.status === "importing" ? (
                        <span className="flex items-center gap-1">
                          <Loader2 className="h-3 w-3 animate-spin" />
                          {doc.status}
                        </span>
                      ) : doc.status === "failed" ? (
                        <span className="flex items-center gap-1">
                          <AlertTriangle className="h-3 w-3" />
                          Failed
                        </span>
                      ) : doc.status === "imported" ? (
                        <span className="flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3" />
                          Imported
                        </span>
                      ) : doc.status === "processed" ? (
                        <span className="flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3" />
                          Ready
                        </span>
                      ) : (
                        doc.status
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      </div>
    </DashboardErrorBoundary>
  );
}
