"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi, userApi, examApi, categoryApi, questionApi, userActivityLogApi, planApi, topicApi, examAttemptApi } from "@/lib/api";
import { standaloneQuizApi } from "@/lib/standalone-quiz-api";
import { fetcher } from "../fetcher";

const STALE_TIME = 2 * 60 * 1000;
const CACHE_TIME = 10 * 60 * 1000;

export function useAdminDashboard(enabled: boolean = true) {
  return useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: () => adminApi.getDashboard(),
    enabled,
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    refetchOnWindowFocus: false,
  });
}

export function useAdminStats(enabled: boolean = true) {
  return useQuery({
    queryKey: ["admin", "stats"],
    queryFn: () => adminApi.getStats(),
    enabled,
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    refetchOnWindowFocus: false,
  });
}

export function useDetailedAnalytics(enabled: boolean = true) {
  return useQuery({
    queryKey: ["admin", "detailed-analytics"],
    queryFn: () => adminApi.getDetailedAnalytics(),
    enabled,
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    refetchOnWindowFocus: false,
  });
}

export function useRecentActivity(limit: number = 10, enabled: boolean = true) {
  return useQuery({
    queryKey: ["admin", "activity", limit],
    queryFn: () => userActivityLogApi.getRecent(limit),
    enabled,
    staleTime: 60 * 1000,
    gcTime: 5 * 60 * 1000,
  });
}

export function useUsers(limit: number = 100) {
  return useQuery({
    queryKey: ["users", "all", limit],
    queryFn: () => userApi.getAll({ limit }),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
  });
}

export function useUsersNoPagination(enabled: boolean = true) {
  return useQuery({
    queryKey: ["users", "all", "no-pagination"],
    queryFn: () => userApi.getAllNoPagination(),
    enabled,
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
  });
}

export function useExamsNoPagination(enabled: boolean = true) {
  return useQuery({
    queryKey: ["exams", "all", "no-pagination"],
    queryFn: () => examApi.getAllNoPagination(),
    enabled,
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
  });
}

export function useCategories(enabled: boolean = true) {
  return useQuery({
    queryKey: ["categories", "all"],
    queryFn: () => categoryApi.getAll(),
    enabled,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
}

export function useQuestions(enabled: boolean = true) {
  return useQuery({
    queryKey: ["questions", "all"],
    queryFn: () => questionApi.getAll(),
    enabled,
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
  });
}

export function useTopics(enabled: boolean = true) {
  return useQuery({
    queryKey: ["topics", "all"],
    queryFn: () => topicApi.getAll(),
    enabled,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
}

export function useTopicsWithQuestions(minQuestions: number = 3) {
  return useQuery({
    queryKey: ["topics", "with-many-questions", minQuestions],
    queryFn: () => topicApi.getWithManyQuestions(minQuestions),
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
}

export function useCategoryDistribution(enabled: boolean = true) {
  return useQuery({
    queryKey: ["categories", "distribution"],
    queryFn: () => categoryApi.getWithTopicsQuestions(),
    enabled,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
}

export function usePayments() {
  return useQuery({
    queryKey: ["admin", "payments"],
    queryFn: () => adminApi.getAllPayments(),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
  });
}

export function useSubscriptions() {
  return useQuery({
    queryKey: ["admin", "subscriptions"],
    queryFn: () => adminApi.getAllSubscriptions(),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
  });
}

export function useRevenue(enabled: boolean = true) {
  return useQuery({
    queryKey: ["admin", "revenue"],
    queryFn: () => adminApi.getRevenue(),
    enabled,
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
  });
}

export function usePremiumUsers(limit: number = 100, enabled: boolean = true) {
  return useQuery({
    queryKey: ["admin", "premium-users", limit],
    queryFn: () => adminApi.getPremiumUsers({ limit }),
    enabled,
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
  });
}

export function useSubscriptionPlans(enabled: boolean = true) {
  return useQuery({
    queryKey: ["admin", "subscription-plans"],
    queryFn: () => planApi.getSubscriptionPlans(),
    enabled,
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
  });
}

export function useCreateExamFromTopic() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (data: {
      topic_id: number;
      exam_title: string;
      total_time: number;
      description?: string;
      exam_type?: string;
    }) => examApi.createFromTopic(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["exams"] });
      queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
  });
}

// ─── Dashboard Analytics Types ────────────────────────────

export interface DashboardAnalyticsData {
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

// ─── Dashboard Analytics Query Key ────────────────────────

export const dashboardAnalyticsQueryKey = ["admin", "dashboard-analytics"];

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

function buildEmptyMonths(months: number): { month: string }[] {
  const now = new Date();
  const result: { month: string }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    result.push({ month: MONTH_NAMES[d.getMonth()] });
  }
  return result;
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

// ─── Combined Dashboard Analytics Hook ────────────────────

const DASHBOARD_STALE_TIME = 5 * 60 * 1000; // 5 minutes
const DASHBOARD_CACHE_TIME = 15 * 60 * 1000; // 15 minutes

/**
 * Fetches all dashboard data with React Query caching (5-min stale time).
 * Dashboard only re-fetches when the user clicks Refresh or after 5 minutes.
 */
export function useDashboardAnalytics() {
  return useQuery<DashboardAnalyticsData>({
    queryKey: dashboardAnalyticsQueryKey,
    queryFn: async () => {
      const [
        dashboardRes,
        statsRes,
        questionsRes,
        attemptsRes,
        quizzesRes,
        activityRes,
        attemptsByDayRes,
        userStatsRes,
      ] = await Promise.allSettled([
        adminApi.getDashboard(),
        adminApi.getStats(),
        questionApi.getAll(),
        examAttemptApi.getAll(),
        // Quizzes are standalone quizzes; attempts_count feeds the participation chart.
        standaloneQuizApi.list({ page: 1 }),
        userActivityLogApi.getRecent(10),
        examAttemptApi.getByDayOfWeek(),
        userApi.getStats(),
      ]);

      const dashboard = dashboardRes.status === "fulfilled" ? dashboardRes.value : null;
      const statsData = statsRes.status === "fulfilled" ? statsRes.value : null;
      const questions = questionsRes.status === "fulfilled" && Array.isArray(questionsRes.value)
        ? questionsRes.value
        : [];
      const examStats = null;

      const rawAttempts = attemptsRes.status === "fulfilled" ? attemptsRes.value : null;
      const attempts = Array.isArray(rawAttempts)
        ? rawAttempts
        : Array.isArray((rawAttempts as any)?.data)
          ? (rawAttempts as any).data
          : [];
      const quizPage = quizzesRes.status === "fulfilled" ? quizzesRes.value : null;
      const quizzes = quizPage?.data ?? [];
      const activityLogs = Array.isArray(activityRes.status === "fulfilled" ? activityRes.value : null)
        ? (activityRes.status === "fulfilled" ? activityRes.value : [])
        : [];
      const attemptsByDay = attemptsByDayRes.status === "fulfilled" && Array.isArray(attemptsByDayRes.value)
        ? attemptsByDayRes.value
        : null;

      const sd = (statsData as any)?.data || statsData;
      const userGrowth = sd?.total_users?.percentage ?? sd?.total_users?.vs_last_month ?? 0;
      const questionGrowth = sd?.total_questions?.percentage ?? sd?.total_questions?.vs_last_month ?? 0;
      const examGrowth = sd?.active_exams?.percentage ?? sd?.active_exams?.vs_last_month ?? 0;

      const totalUsers = Number((dashboard as any)?.total_users) || 0;
      const totalQuestions = Number((dashboard as any)?.total_questions) || questions.length || 0;
      const activeExams = Number((dashboard as any)?.total_exams) || 0;
      const totalQuizzes = quizPage?.total ?? quizzes.length;

      const now = new Date();
      const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const monthlyAttempts = attempts.filter((a: any) => {
        const d = new Date(a.started_at || a.created_at);
        return d >= currentMonthStart;
      }).length;

      const completedAttempts = attempts.filter((a: any) => a.status === "submitted").length;
      const ongoingAttempts = attempts.filter((a: any) => a.status === "ongoing").length;
      const abandonedAttempts = attempts.filter((a: any) => a.status === "abandoned").length;

      // Exam-by-category from exam stats API
      const examByCategoryData: { category: string; count: number; color: string }[] =
        [{ category: "No Data", count: 0, color: "#64748B" }];

      // Questions per category from questions array
      const questionCategories = new Map<number | string, { name: string; count: number }>();
      questions.forEach((q: any) => {
        const catId = q.category_id ?? q.category?.id ?? "uncategorized";
        const catName = q.category?.name || q.category_name || `Category ${catId}`;
        if (!questionCategories.has(catId)) {
          questionCategories.set(catId, { name: catName, count: 0 });
        }
        questionCategories.get(catId)!.count++;
      });
      const questionsPerCategoryData: { category: string; questions: number; color: string }[] =
        [...questionCategories.entries()]
          .map(([, v], i) => ({
            category: v.name,
            questions: v.count,
            color: CHART_COLORS[i % CHART_COLORS.length],
          }))
          .sort((a, b) => b.questions - a.questions)
          .slice(0, 10);

      // Top exams by attempts
      const examIdNameMap = new Map<number, string>();
      attempts.forEach((a: any) => {
        if (a.exam?.id && a.exam?.exam_title) {
          examIdNameMap.set(a.exam.id, a.exam.exam_title);
        }
      });
      const attemptCountByExam = new Map<number, number>();
      attempts.forEach((a: any) => {
        const eid = a.exam_id;
        if (eid) attemptCountByExam.set(eid, (attemptCountByExam.get(eid) || 0) + 1);
      });
      const topExamsByAttempts: { exam: string; attempts: number; color: string }[] =
        [...attemptCountByExam.entries()]
          .map(([eid, count], i) => ({
            exam: examIdNameMap.get(eid) || `Exam #${eid}`,
            attempts: count,
            color: CHART_COLORS[i % CHART_COLORS.length],
          }))
          .sort((a, b) => b.attempts - a.attempts)
          .slice(0, 5);

      // User growth from /admin/users/stats
      const userStats = userStatsRes.status === "fulfilled" ? (userStatsRes.value as any) : null;
      const emptyMonths = buildEmptyMonths(6);
      const userGrowthData = emptyMonths.map((m) => {
        const match = Array.isArray(userStats?.growth)
          ? userStats.growth.find((g: any) => g.month === m.month)
          : undefined;
        return { month: m.month, users: match ? (match.users ?? match.count ?? 0) : 0 };
      });
      const premiumUserGrowthData = emptyMonths.map((m) => ({
        month: m.month,
        premiumUsers: 0,
      }));

      return {
        stats: {
          totalUsers,
          paidUsers: 0,
          totalQuestions,
          activeExams,
          totalQuizzes,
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
        userGrowthData,
        examAttemptsData: attemptsByDay
          ? DAY_NAMES.map((day) => {
              const match = attemptsByDay.find((d: any) => d.day === day);
              return { day, attempts: match ? match.attempts : 0 };
            })
          : (() => {
              const counts = [0, 0, 0, 0, 0, 0, 0];
              attempts.forEach((a: any) => {
                const d = new Date(a.started_at || a.created_at);
                if (isNaN(d.getTime())) return;
                counts[(d.getDay() + 6) % 7]++;
              });
              return DAY_NAMES.map((day, i) => ({ day, attempts: counts[i] }));
            })(),
        premiumUserGrowthData,
        examByCategoryData,
        topExamsByAttempts,
        questionsPerCategoryData,
        quizParticipationData: computeQuizParticipation(quizzes),
        monthlySubmissionsData: questions.length > 0
          ? groupByMonth(questions, "created_at", "submissions", 12)
          : buildEmptyMonths(12).map((m) => ({ month: m.month, submissions: 0 })),
        recentActivity: activityLogs.map((log: any, i: number) => ({
          id: log.id || i,
          user: log.user?.name || log.student?.name || log.user_name || log.name || "Unknown User",
          action: log.description || log.activity_type || log.action || log.activity || "performed an action",
          type: log.activity_type || log.type || "activity",
          time: formatTimeAgo(log.created_at),
          status: log.status || "pending",
        })),
      } satisfies DashboardAnalyticsData;
    },
    staleTime: DASHBOARD_STALE_TIME,
    gcTime: DASHBOARD_CACHE_TIME,
    refetchOnWindowFocus: false,
    retry: 2,
  });
}
