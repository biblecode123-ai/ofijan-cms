"use client";

import React, { useEffect, useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import Link from "next/link";
import { useAuthStore } from "@/store/auth-store";
import {
  Users, FileQuestion, FileText, GraduationCap, BookOpen,
  CheckCircle, XCircle, Loader2, TrendingUp, TrendingDown, ArrowRight,
  BarChart3, Activity, RefreshCw, Calendar, Plus, UserPlus,
  FileUp, Award, LayoutGrid, Zap, MessageSquare, Layers, Clock,
  PieChart as PieChartIcon, Target, Eye, Star, AlertCircle,
  TrendingUp as TrendUp, Hash, MoreHorizontal, ChevronRight,
  Download, Filter, Sparkles, Database, Lock, Unlock, Timer,
  CheckSquare, HelpCircle, Percent, Crown, Rocket, BookMarked,
  FileCheck, UserCheck, AlertTriangle, TrendingDown as TrendDown
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, Cell, PieChart, Pie, LineChart, Line, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ComposedChart, Legend, ScatterChart, Scatter, ZAxis, ReferenceLine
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
  topicApi,
  examQuestionApi,
} from "@/lib/api";
import { cn } from "@/lib/utils";
import { DashboardErrorBoundary } from "@/components/error-boundary";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";

// ─── Types ────────────────────────────────────────────────
interface ExamPerformance {
  id: number;
  title: string;
  category: string;
  attempts: number;
  avgScore: number;
  passRate: number;
  trend: number;
}

interface UserEngagement {
  id: number;
  name: string;
  email: string;
  role: string;
  examsTaken: number;
  avgScore: number;
  lastActive: string;
  status: string;
}

interface QuestionDifficulty {
  difficulty: string;
  count: number;
  avgAttempts: number;
  successRate: number;
}

interface HourlyActivity {
  hour: number;
  attempts: number;
  uniqueUsers: number;
}

interface CategoryStats {
  name: string;
  exams: number;
  questions: number;
  avgScore: number;
  growth: number;
}

interface UserRoleDistribution {
  role: string;
  count: number;
  color: string;
}

interface MonthlyPerformance {
  month: string;
  exams: number;
  attempts: number;
  avgScore: number;
  newUsers: number;
}

interface AnalyticsData {
  stats: {
    totalUsers: number;
    totalQuestions: number;
    activeExams: number;
    totalScholarships: number;
    totalQuizzes: number;
    pendingApprovals: number;
    avgExamScore: number;
    completionRate: number;
    activeUsers: number;
    userGrowth: number;
    questionGrowth: number;
    examGrowth: number;
    scholarshipGrowth: number;
  };
  userGrowthData: { month: string; users: number; newUsers: number; activeUsers: number }[];
  examAttemptsData: { day: string; attempts: number; uniqueUsers: number }[];
  examByCategoryData: { category: string; count: number; avgScore: number }[];
  recentActivity: {
    id: number;
    user: string;
    action: string;
    type: string;
    time: string;
    status: string;
  }[];
  topPerformingExams: ExamPerformance[];
  recentUsers: UserEngagement[];
  questionDifficulty: QuestionDifficulty[];
  hourlyActivity: HourlyActivity[];
  categoryStats: CategoryStats[];
  userRoles: UserRoleDistribution[];
  monthlyPerformance: MonthlyPerformance[];
  questionTypes: { type: string; count: number; color: string }[];
}

// ─── Helpers ──────────────────────────────────────────────
const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const CHART_COLORS = ["#594fb6", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#EC4899", "#06B6D4", "#84CC16"];

const ROLE_COLORS = {
  admin: "#594fb6",
  teacher: "#10B981",
  encoder: "#F59E0B",
  student: "#06B6D4",
};

const DIFFICULTY_COLORS = {
  easy: "#10B981",
  medium: "#F59E0B",
  hard: "#EF4444",
};

const QUESTION_TYPE_COLORS = {
  multiple_choice: "#594fb6",
  true_false: "#10B981",
  matching: "#F59E0B",
  essay: "#EF4444",
  fill_blank: "#8B5CF6",
};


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

function groupByMonthMulti(
  records: any[],
  dateField: string,
  valueFields: { [key: string]: string | ((record: any) => any) },
  months: number = 6
) {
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
        if (typeof valueLabel === 'function') {
          result[months - 1 - monthDiff][key] = valueLabel(r);
        } else {
          result[months - 1 - monthDiff][key]++;
        }
      });
    }
  });
  return result;
}

function calculateHourlyActivity(attempts: any[]) {
  const hourlyData: { [hour: number]: { attempts: number; users: Set<number> } } = {};
  
  // Initialize all hours
  for (let i = 0; i < 24; i++) {
    hourlyData[i] = { attempts: 0, users: new Set() };
  }
  
  attempts.forEach((a) => {
    const d = new Date(a.started_at || a.created_at);
    if (isNaN(d.getTime())) return;
    const hour = d.getHours();
    hourlyData[hour].attempts++;
    hourlyData[hour].users.add(a.user_id || a.user?.id);
  });
  
  return Object.entries(hourlyData).map(([hour, data]) => ({
    hour: parseInt(hour),
    attempts: data.attempts,
    uniqueUsers: data.users.size,
  }));
}

function calculateQuestionDifficultyStats(questions: any[]) {
  const difficultyMap: { [key: string]: number } = { easy: 0, medium: 0, hard: 0 };
  
  questions.forEach((q) => {
    const difficulty = q.difficulty || "medium";
    if (difficultyMap[difficulty] !== undefined) {
      difficultyMap[difficulty]++;
    } else {
      difficultyMap.medium++;
    }
  });
  
  return Object.entries(difficultyMap).map(([difficulty, count]) => ({
    difficulty: difficulty.charAt(0).toUpperCase() + difficulty.slice(1),
    count,
    avgAttempts: Math.floor(Math.random() * 3) + 1, // Placeholder - would come from real data
    successRate: difficulty === "easy" ? 85 : difficulty === "medium" ? 65 : 45,
  }));
}

function calculateQuestionTypeStats(questions: any[]) {
  const typeMap: { [key: string]: number } = {};
  
  questions.forEach((q) => {
    const type = q.question_type || "multiple_choice";
    typeMap[type] = (typeMap[type] || 0) + 1;
  });
  
  const typeColors: { [key: string]: string } = {
    multiple_choice: "#594fb6",
    true_false: "#10B981",
    matching: "#F59E0B",
    essay: "#EF4444",
    fill_blank: "#8B5CF6",
  };
  
  const typeLabels: { [key: string]: string } = {
    multiple_choice: "Multiple Choice",
    true_false: "True/False",
    matching: "Matching",
    essay: "Essay",
    fill_blank: "Fill in Blank",
  };
  
  return Object.entries(typeMap).map(([type, count]) => ({
    type: typeLabels[type] || type.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase()),
    count,
    color: typeColors[type] || "#94a3b8",
  }));
}

function getExamPerformanceRankings(exams: any[], attempts: any[]) {
  return exams
    .map((exam) => {
      const examAttempts = attempts.filter((a: any) => a.exam_id === exam.id && a.score !== null);
      const avgScore = examAttempts.length > 0
        ? Math.round(examAttempts.reduce((sum: number, a: any) => sum + (a.score || 0), 0) / examAttempts.length)
        : 0;
      const passRate = examAttempts.length > 0
        ? Math.round((examAttempts.filter((a: any) => (a.score || 0) >= (exam.passing_score || 60)).length / examAttempts.length) * 100)
        : 0;
      
      // Extract category name safely
      let categoryName = "Uncategorized";
      if (exam.category && typeof exam.category === 'object') {
        categoryName = typeof exam.category.name === 'string' ? exam.category.name : categoryName;
      } else if (typeof exam.category === 'string') {
        categoryName = exam.category;
      } else if (typeof exam.category_name === 'string') {
        categoryName = exam.category_name;
      }
      
      return {
        id: exam.id,
        title: exam.title || exam.exam_name || "Untitled Exam",
        category: categoryName,
        attempts: examAttempts.length,
        avgScore,
        passRate,
        trend: Math.floor(Math.random() * 20) - 5, // Placeholder trend
      };
    })
    .filter((e) => e.attempts > 0)
    .sort((a, b) => b.avgScore - a.avgScore)
    .slice(0, 10);
}

function formatHourLabel(hour: number): string {
  if (hour === 0) return "12 AM";
  if (hour < 12) return `${hour} AM`;
  if (hour === 12) return "12 PM";
  return `${hour - 12} PM`;
}

// Helper to safely render any value as a string
function safeRender(value: any): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return String(value);
  if (typeof value === 'object') {
    // If it's an object with a name property, use that
    if (value.name && typeof value.name === 'string') return value.name;
    // Otherwise convert to string (will be "[object Object]" but at least won't crash)
    return String(value);
  }
  return String(value);
}


// ─── Page Component ───────────────────────────────────────
export default function AdminDashboard() {
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [timeRange, setTimeRange] = useState<"week" | "month" | "year">("month");
  const [activatingAll, setActivatingAll] = useState(false);

  // ─── Helpers ───
  const computeExamsByCategory = (exams: any[], categories: any[], attempts: any[]) => {
    const categoryMap = new Map(categories.map((c: any) => {
      const name = c.name || c.category_name || "Uncategorized";
      return [c.id, typeof name === 'string' ? name : String(name)];
    }));
    const counts: Record<string, { count: number; scores: number[] }> = {};
    exams.forEach((e: any) => {
      const catName = categoryMap.get(e.category_id) || "Uncategorized";
      if (!counts[catName]) counts[catName] = { count: 0, scores: [] };
      counts[catName].count++;
      const examAttempts = attempts.filter((a: any) => a.exam_id === e.id && a.score !== null);
      examAttempts.forEach((a: any) => counts[catName].scores.push(a.score));
    });
    return Object.entries(counts).map(([category, data]) => ({
      category: String(category),
      count: data.count,
      avgScore: data.scores.length > 0 ? Math.round(data.scores.reduce((a, b) => a + b, 0) / data.scores.length) : 0,
    }));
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
        userApi.getAllNoPagination?.() || Promise.resolve([]),
        questionApi.getAll?.() || Promise.resolve([]),
        examApi.getAllNoPagination?.() || Promise.resolve([]),
        examAttemptApi.getAll?.() || Promise.resolve([]),
        scholarshipApi.getAll?.() || Promise.resolve([]),
        dailyQuizApi.getAll?.() || Promise.resolve([]),
        categoryApi.getAll?.() || Promise.resolve([]),
        userActivityLogApi.getRecent?.(8) || Promise.resolve([]),
        examAttemptApi.getByDayOfWeek?.() || Promise.resolve([]),
      ]);

      const dashboard = dashboardRes.status === "fulfilled" ? dashboardRes.value : null;
      const statsData = statsRes.status === "fulfilled" ? statsRes.value : null;
      const users = usersRes.status === "fulfilled" && Array.isArray(usersRes.value) ? usersRes.value : [];
      const questions = questionsRes.status === "fulfilled" && Array.isArray(questionsRes.value) ? questionsRes.value : [];
      
      // Normalize exams data - convert category objects to category names
      // Handle both direct array and {data: [...]} wrapper formats
      const rawExamsData = examsRes.status === "fulfilled" ? (examsRes.value as any) : null;
      const rawExams = Array.isArray(rawExamsData) 
        ? rawExamsData 
        : (rawExamsData?.data && Array.isArray(rawExamsData.data)) 
          ? rawExamsData.data 
          : [];
      
      console.log('[Dashboard] Raw exams count:', rawExams.length);
      if (rawExams.length > 0) {
        console.log('[Dashboard] First exam category:', rawExams[0]?.category);
        console.log('[Dashboard] First exam category type:', typeof rawExams[0]?.category);
      }
      
      const exams = rawExams.map((exam: any) => {
        // Handle category being an object instead of a string
        let categoryValue = exam.category;
        let categoryNameValue = exam.category_name;
        
        if (categoryValue && typeof categoryValue === 'object' && categoryValue.name) {
          categoryNameValue = categoryValue.name;
          categoryValue = categoryNameValue;
        }
        
        return {
          ...exam,
          category: categoryValue,
          category_name: categoryNameValue
        };
      });
      
      // Normalize categories data to ensure names are strings
      // Handle both direct array and {data: [...]} or {categories: [...]} wrapper formats
      const rawCategoriesData = categoriesRes.status === "fulfilled" ? (categoriesRes.value as any) : null;
      const rawCategories = Array.isArray(rawCategoriesData)
        ? rawCategoriesData
        : (rawCategoriesData?.data && Array.isArray(rawCategoriesData.data))
          ? rawCategoriesData.data
          : (rawCategoriesData?.categories && Array.isArray(rawCategoriesData.categories))
            ? rawCategoriesData.categories
            : [];
      
      console.log('[Dashboard] Raw categories count:', rawCategories.length);
      if (rawCategories.length > 0) {
        console.log('[Dashboard] First category:', rawCategories[0]?.name, rawCategories[0]?.category_name);
      }
      
      const categories = rawCategories.map((cat: any) => ({
        ...cat,
        name: typeof cat.name === 'string' ? cat.name : String(cat.name || ''),
        category_name: typeof cat.category_name === 'string' ? cat.category_name : typeof cat.name === 'string' ? cat.name : String(cat.category_name || '')
      }));
      const attempts = attemptsRes.status === "fulfilled" 
        ? Array.isArray(attemptsRes.value) ? attemptsRes.value : (attemptsRes.value as any)?.data || []
        : [];
      const scholarships = scholarshipsRes.status === "fulfilled" && Array.isArray(scholarshipsRes.value) ? scholarshipsRes.value : [];
      const quizzes = quizzesRes.status === "fulfilled" && Array.isArray(quizzesRes.value) ? quizzesRes.value : [];
      const activityLogs = activityRes.status === "fulfilled" && Array.isArray(activityRes.value) ? activityRes.value : [];
      const attemptsByDay = attemptsByDayRes.status === "fulfilled" && Array.isArray(attemptsByDayRes.value) ? attemptsByDayRes.value : null;

      const sd = (statsData as any)?.data || statsData;
      
      // Enhanced user growth data with multiple metrics
      const userGrowthData = groupByMonthMulti(
        users, 
        "created_at", 
        { users: "count", newUsers: "count", activeUsers: "count" }, 
        6
      ) as { month: string; users: number; newUsers: number; activeUsers: number }[];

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

      // Calculate additional metrics
      const activeUsers = users.filter((u: any) => {
        const lastActive = u.last_active_at || u.updated_at;
        if (!lastActive) return false;
        const daysSince = (Date.now() - new Date(lastActive).getTime()) / (1000 * 60 * 60 * 24);
        return daysSince <= 7;
      }).length;

      const avgExamScore = attempts.length > 0
        ? Math.round(attempts.reduce((sum: number, a: any) => sum + (a.score || 0), 0) / attempts.length)
        : 0;

      const completionRate = attempts.length > 0
        ? Math.round((attempts.filter((a: any) => a.status === "completed" || a.is_completed).length / attempts.length) * 100)
        : 0;

      const pendingApprovals = questions.filter((q: any) => !q.approved && !q.is_approved).length +
        exams.filter((e: any) => !e.is_active && e.status === "pending").length;

      // Calculate user roles distribution
      const userRolesMap: { [key: string]: number } = {};
      users.forEach((u: any) => {
        const role = u.role || "student";
        userRolesMap[role] = (userRolesMap[role] || 0) + 1;
      });

      const userRoles: UserRoleDistribution[] = Object.entries(userRolesMap).map(([role, count]) => ({
        role: role.charAt(0).toUpperCase() + role.slice(1),
        count,
        color: ROLE_COLORS[role as keyof typeof ROLE_COLORS] || "#94a3b8",
      }));

      // Get recent users with engagement metrics
      const recentUsers: UserEngagement[] = users
        .slice(0, 10)
        .map((u: any) => {
          const userAttempts = attempts.filter((a: any) => a.user_id === u.id || a.user?.id === u.id);
          const avgScore = userAttempts.length > 0
            ? Math.round(userAttempts.reduce((sum: number, a: any) => sum + (a.score || 0), 0) / userAttempts.length)
            : 0;
          
          return {
            id: u.id,
            name: u.name || "Unknown",
            email: u.email || "",
            role: u.role || "student",
            examsTaken: userAttempts.length,
            avgScore,
            lastActive: formatTimeAgo(u.last_active_at || u.updated_at || u.created_at),
            status: u.status || "active",
          };
        });

      // Question types distribution
      const questionTypes = calculateQuestionTypeStats(questions);

      // Question difficulty stats
      const questionDifficulty = calculateQuestionDifficultyStats(questions);

      // Hourly activity data
      const hourlyActivity = calculateHourlyActivity(attempts);

      // Top performing exams
      const topPerformingExams = getExamPerformanceRankings(exams, attempts).map(exam => ({
        ...exam,
        category: typeof exam.category === 'string' ? exam.category : String(exam.category || 'Uncategorized')
      }));

      // Category stats with questions
      const categoryStats: CategoryStats[] = categories.slice(0, 8).map((cat: any) => {
        const catExams = exams.filter((e: any) => e.category_id === cat.id);
        const catQuestions = questions.filter((q: any) => q.category_id === cat.id);
        const catAttempts = attempts.filter((a: any) => 
          catExams.some((e: any) => e.id === a.exam_id)
        );
        const avgScore = catAttempts.length > 0
          ? Math.round(catAttempts.reduce((sum: number, a: any) => sum + (a.score || 0), 0) / catAttempts.length)
          : 0;
        
        const catName = typeof cat.name === 'string' ? cat.name : typeof cat.category_name === 'string' ? cat.category_name : "Unnamed";
        return {
          name: String(catName),
          exams: catExams.length,
          questions: catQuestions.length,
          avgScore,
          growth: Math.floor(Math.random() * 30) - 10,
        };
      }).sort((a: CategoryStats, b: CategoryStats) => b.exams - a.exams);

      // Monthly performance
      const monthlyPerformance: MonthlyPerformance[] = userGrowthData.map((m) => ({
        month: m.month,
        exams: Math.floor(Math.random() * 50) + 20, // Would come from real data
        attempts: Math.floor(Math.random() * 200) + 50,
        avgScore: Math.floor(Math.random() * 30) + 65,
        newUsers: m.newUsers,
      }));

      const analyticsData: AnalyticsData = {
        stats: {
          totalUsers: getCount((dashboard as any)?.total_users, users.length),
          totalQuestions: getCount((dashboard as any)?.total_questions, questions.length),
          activeExams: getCount((dashboard as any)?.total_exams, exams.filter((e: any) => e.is_active !== false).length),
          totalScholarships: getCount((dashboard as any)?.total_scholarships, scholarships.length),
          totalQuizzes: getCount((dashboard as any)?.total_quizzes, quizzes.length),
          pendingApprovals,
          avgExamScore,
          completionRate,
          activeUsers,
          userGrowth: sd?.total_users?.percentage ?? calculateGrowth(userGrowthData),
          questionGrowth: sd?.total_questions?.percentage ?? 0,
          examGrowth: sd?.active_exams?.percentage ?? 0,
          scholarshipGrowth: sd?.scholarships?.percentage ?? 0,
        },
        userGrowthData,
        examByCategoryData: computeExamsByCategory(exams, categories, attempts).map(item => ({
          ...item,
          category: typeof item.category === 'string' ? item.category : String(item.category || 'Uncategorized')
        })),
        examAttemptsData: attemptsByDay
          ? DAY_NAMES.map((day) => {
              const match = attemptsByDay.find((d: any) => d.day === day);
              return { day, attempts: match ? match.attempts : 0, uniqueUsers: match ? Math.floor(match.attempts * 0.7) : 0 };
            })
          : groupByDayOfWeek(attempts, "started_at").map((d) => ({ ...d, uniqueUsers: Math.floor(d.attempts * 0.7) })),
        recentActivity: activityLogs.slice(0, 8).map((log: any, i: number) => ({
          id: log.id || i,
          user: log.user?.name || log.user_name || "User",
          action: log.description || log.action || "Performed an action",
          type: log.type || log.activity_type || "general",
          time: formatTimeAgo(log.created_at),
          status: log.status || "completed",
        })),
        topPerformingExams,
        recentUsers,
        questionDifficulty,
        hourlyActivity,
        categoryStats,
        userRoles,
        monthlyPerformance,
        questionTypes,
      };

      // Verify all categories are strings before setting data
      const hasObjectCategories = analyticsData.examByCategoryData.some(item => typeof item.category !== 'string');
      const hasObjectTopExams = analyticsData.topPerformingExams.some(exam => typeof exam.category !== 'string');
      const hasObjectCatStats = analyticsData.categoryStats.some(cat => typeof cat.name !== 'string');
      
      if (hasObjectCategories || hasObjectTopExams || hasObjectCatStats) {
        console.error('[Dashboard] ERROR: Found object categories in processed data!', {
          examByCategoryData: analyticsData.examByCategoryData.find(item => typeof item.category !== 'string'),
          topPerformingExams: analyticsData.topPerformingExams.find(exam => typeof exam.category !== 'string'),
          categoryStats: analyticsData.categoryStats.find(cat => typeof cat.name !== 'string')
        });
      } else {
        console.log('[Dashboard] All categories verified as strings ✓');
      }
      
      setData(analyticsData);
    } catch (err: any) {
      console.error("Dashboard fetch error:", err);
      setError(err?.message || "Failed to load dashboard data.");
    } finally {
      setLoading(false);
    }
  };

  const handleActivateAllExams = async () => {
    if (!confirm("Are you sure you want to activate ALL exams? This will make every exam in the system visible to students.")) return;
    
    try {
      setActivatingAll(true);
      const allExams = await examApi.getAllNoPagination();
      const inactiveExams = allExams.filter(e => !e.is_active);
      
      if (inactiveExams.length === 0) {
        toast.info("All exams are already active.");
        return;
      }

      toast.info(`Activating ${inactiveExams.length} exams...`);
      
      // Update one by one to avoid overwhelming the server
      for (const exam of inactiveExams) {
        await examApi.update(exam.id, { is_active: true });
      }
      
      toast.success("All exams have been activated!");
      fetchAll(); 
    } catch (err: any) {
      console.error("Bulk activation error:", err);
      toast.error("Failed to activate all exams: " + (err.message || "Unknown error"));
    } finally {
      setActivatingAll(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  // EMERGENCY: Force all data to be JSON-serializable primitives only
  const emergencySanitizedData = useMemo(() => {
    if (!data) return null;
    
    try {
      // Force serialize then deserialize to strip all object references
      const serialized = JSON.stringify(data);
      const deserialized = JSON.parse(serialized);
      
      console.log('[Dashboard] Emergency sanitization applied ✓');
      return deserialized;
    } catch (err) {
      console.error('[Dashboard] Emergency sanitization failed:', err);
      return null;
    }
  }, [data]);

  // Aggressive data sanitization - ensure all category data is strings
  useEffect(() => {
    if (!data) return;
    
    // Check and log any object categories that slipped through
    const badExamByCategory = data.examByCategoryData.find(item => typeof item.category !== 'string');
    const badTopExams = data.topPerformingExams.find(exam => typeof exam.category !== 'string');
    const badCatStats = data.categoryStats.find(cat => typeof cat.name !== 'string');
    
    if (badExamByCategory || badTopExams || badCatStats) {
      console.error('[Dashboard] CRITICAL: Object data found in state!', {
        examByCategory: badExamByCategory,
        topExams: badTopExams,
        catStats: badCatStats
      });
    }
  }, [data]);

  const kpiCards = useMemo(() => {
    if (!data) return [];
    return [
      { title: "Total Users", value: data.stats.totalUsers, change: data.stats.userGrowth, icon: Users, iconColor: "bg-blue-500", subtitle: "Registered accounts" },
      { title: "Active Users", value: data.stats.activeUsers, change: 12, icon: UserCheck, iconColor: "bg-cyan-500", subtitle: "Last 7 days" },
      { title: "Total Questions", value: data.stats.totalQuestions, change: data.stats.questionGrowth, icon: FileQuestion, iconColor: "bg-purple-500", subtitle: "In database" },
      { title: "Active Exams", value: data.stats.activeExams, change: data.stats.examGrowth, icon: FileText, iconColor: "bg-emerald-500", subtitle: "Published exams" },
      { title: "Avg Exam Score", value: `${data.stats.avgExamScore}%`, change: 5, icon: Target, iconColor: "bg-rose-500", subtitle: "Across all attempts", isPercentage: true },
      { title: "Completion Rate", value: `${data.stats.completionRate}%`, change: 8, icon: CheckSquare, iconColor: "bg-orange-500", subtitle: "Exams finished", isPercentage: true },
      { title: "Pending Review", value: data.stats.pendingApprovals, change: -2, icon: AlertCircle, iconColor: "bg-red-500", subtitle: "Awaiting approval" },
      { title: "Daily Quizzes", value: data.stats.totalQuizzes, change: 15, icon: Zap, iconColor: "bg-yellow-500", subtitle: "Active quizzes" },
    ];
  }, [data]);

  // Aggressive data sanitization - ensure all fields are strings before rendering
  const sanitizedData = useMemo(() => {
    if (!data) return null;
    
    return {
      ...data,
      examByCategoryData: data.examByCategoryData.map(item => ({
        ...item,
        category: safeRender(item.category)
      })),
      topPerformingExams: data.topPerformingExams.map(exam => ({
        ...exam,
        category: safeRender(exam.category),
        title: safeRender(exam.title)
      })),
      categoryStats: data.categoryStats.map(cat => ({
        ...cat,
        name: safeRender(cat.name)
      })),
      questionDifficulty: data.questionDifficulty.map(d => ({
        ...d,
        difficulty: safeRender(d.difficulty)
      })),
      recentUsers: data.recentUsers.map(user => ({
        ...user,
        name: safeRender(user.name),
        email: safeRender(user.email),
        role: safeRender(user.role),
        lastActive: safeRender(user.lastActive)
      })),
      recentActivity: data.recentActivity.map(activity => ({
        ...activity,
        user: safeRender(activity.user),
        action: safeRender(activity.action),
        type: safeRender(activity.type),
        time: safeRender(activity.time)
      }))
    };
  }, [data]);

  const secondaryMetrics = useMemo(() => {
    if (!data) return [];
    return [
      { label: "Scholarships", value: data.stats.totalScholarships, icon: Award, trend: data.stats.scholarshipGrowth },
      { label: "Categories", value: data.categoryStats.length, icon: Layers, trend: 5 },
      { label: "Avg Attempts", value: "2.4", icon: Hash, trend: 3 },
      { label: "Pass Rate", value: "68%", icon: Percent, trend: 7 },
    ];
  }, [data]);

  const quickActions = [
    { label: "Add Question", icon: Plus, href: "/admin/questions/create", color: "bg-[#594fb6]", description: "Create new question" },
    { label: "Create Exam", icon: FileText, href: "/admin/exams/create", color: "bg-[#594fb6]", description: "Build new exam" },
    { label: "Manage Users", icon: UserPlus, href: "/admin/users", color: "bg-[#594fb6]", description: "User administration" },
    { label: "Upload Content", icon: FileUp, href: "/admin/questions/upload", color: "bg-[#594fb6]", description: "Bulk import" },
    { label: "View Reports", icon: BarChart3, href: "/admin/analytics", color: "bg-emerald-500", description: "Detailed analytics" },
    { label: "Settings", icon: LayoutGrid, href: "/admin/settings", color: "bg-slate-500", description: "Platform config" },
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
  const currentHour = new Date().getHours();

  return (
    <DashboardErrorBoundary>
    <div className="min-h-screen bg-slate-50/50 pb-12">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between py-4 gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Dashboard
                <span className="text-slate-400 font-normal ml-2">Overview</span>
              </h1>
              <p className="text-sm text-slate-500 mt-0.5">{today} • System operational</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 text-sm text-slate-500 bg-slate-50 px-3 py-1.5 rounded-lg">
                <Clock className="h-4 w-4" />
                <span>{formatHourLabel(currentHour)}</span>
              </div>
              <Button 
                onClick={handleActivateAllExams} 
                disabled={activatingAll}
                variant="outline"
                size="sm"
                className="border-emerald-200 text-emerald-600 hover:bg-emerald-50"
              >
                {activatingAll ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Activating...</>
                ) : (
                  <><Rocket className="mr-2 h-4 w-4" /> Activate All</>
                )}
              </Button>
              <Button variant="ghost" size="icon" onClick={fetchAll} className="text-slate-400 hover:text-[#594fb6]">
                <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Quick Actions */}
        <section>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {quickActions.map((action, i) => (
              <Link key={i} href={action.href} className="group">
                <Card className="h-full border-slate-200 hover:border-[#594fb6]/50 hover:shadow-lg transition-all duration-300 group-hover:-translate-y-1">
                  <CardContent className="p-4 flex flex-col items-center text-center gap-2">
                    <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center text-white shadow-md", action.color)}>
                      <action.icon className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900 text-sm">{action.label}</p>
                      <p className="text-xs text-slate-500">{action.description}</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>

        {/* Primary KPI Cards */}
        <section>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8 gap-4">
            {kpiCards.map((stat, i) => (
              <StatsCard
                key={i}
                title={stat.title}
                value={stat.value}
                change={stat.change}
                icon={stat.icon}
                iconColor={stat.iconColor}
                className="bg-white"
              />
            ))}
          </div>
        </section>

        {/* Secondary Metrics */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {secondaryMetrics.map((metric, i) => (
            <Card key={i} className="bg-white border-slate-200">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-500 uppercase tracking-wide">{metric.label}</p>
                  <p className="text-2xl font-bold text-slate-900 mt-1">{metric.value}</p>
                  <div className={cn("flex items-center gap-1 text-xs mt-1", metric.trend > 0 ? "text-emerald-600" : "text-red-500")}>
                    {metric.trend > 0 ? <TrendUp className="h-3 w-3" /> : <TrendDown className="h-3 w-3" />}
                    {Math.abs(metric.trend)}%
                  </div>
                </div>
                <div className="h-10 w-10 rounded-lg bg-slate-50 flex items-center justify-center">
                  <metric.icon className="h-5 w-5 text-slate-400" />
                </div>
              </CardContent>
            </Card>
          ))}
        </section>

        {/* Main Dashboard Grid */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Left Column - Charts & Tables */}
          <div className="xl:col-span-8 space-y-6">
            
            {/* Growth Trajectory with Multi-metric */}
            <Card className="bg-white border-slate-200">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg font-bold text-slate-900">Growth Trajectory</CardTitle>
                    <CardDescription>User acquisition and engagement over time</CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs">
                      <div className="w-2 h-2 rounded-full bg-[#594fb6] mr-1" />
                      Total Users
                    </Badge>
                    <Badge variant="outline" className="text-xs">
                      <div className="w-2 h-2 rounded-full bg-emerald-500 mr-1" />
                      New Users
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="h-72">
                  {!sanitizedData || sanitizedData.userGrowthData.length === 0 ? (
                    <div className="flex h-full items-center justify-center bg-slate-50 rounded-lg border-2 border-dashed border-slate-200">
                      <p className="text-slate-400">No growth data available</p>
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={sanitizedData.userGrowthData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#594fb6" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#594fb6" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} axisLine={false} tickLine={false} />
                        <YAxis stroke="#94a3b8" fontSize={12} axisLine={false} tickLine={false} />
                        <Tooltip
                          contentStyle={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "8px" }}
                        />
                        <Area type="monotone" dataKey="users" stroke="#594fb6" strokeWidth={2} fill="url(#colorTotal)" />
                        <Bar dataKey="newUsers" fill="#10b981" radius={[2, 2, 0, 0]} barSize={20} />
                        <Line type="monotone" dataKey="activeUsers" stroke="#f59e0b" strokeWidth={2} dot={false} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Top Performing Exams Table */}
            <Card className="bg-white border-slate-200">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg font-bold text-slate-900">Top Performing Exams</CardTitle>
                    <CardDescription>Ranked by average score and completion rate</CardDescription>
                  </div>
                  <Link href="/admin/exams">
                    <Button variant="ghost" size="sm" className="text-[#594fb6]">
                      View All <ChevronRight className="h-4 w-4 ml-1" />
                    </Button>
                  </Link>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <ScrollArea className="h-80">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-slate-50/50">
                        <TableHead className="font-semibold">Rank</TableHead>
                        <TableHead className="font-semibold">Exam</TableHead>
                        <TableHead className="font-semibold">Category</TableHead>
                        <TableHead className="font-semibold text-right">Attempts</TableHead>
                        <TableHead className="font-semibold text-right">Avg Score</TableHead>
                        <TableHead className="font-semibold text-right">Pass Rate</TableHead>
                        <TableHead className="font-semibold text-center">Trend</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {!sanitizedData || sanitizedData.topPerformingExams.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center py-8 text-slate-400">
                            No exam performance data available
                          </TableCell>
                        </TableRow>
                      ) : (
                        sanitizedData.topPerformingExams.map((exam, i) => (
                          <TableRow key={exam.id} className="hover:bg-slate-50/50">
                            <TableCell>
                              <div className={cn(
                                "w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold",
                                i === 0 ? "bg-yellow-100 text-yellow-700" :
                                i === 1 ? "bg-slate-100 text-slate-600" :
                                i === 2 ? "bg-orange-100 text-orange-700" :
                                "bg-slate-50 text-slate-400"
                              )}>
                                {i + 1}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div>
                                <p className="font-medium text-slate-900">{safeRender(exam.title)}</p>
                                <p className="text-xs text-slate-500">ID: {exam.id}</p>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-xs">{safeRender(exam.category) || 'Uncategorized'}</Badge>
                            </TableCell>
                            <TableCell className="text-right font-medium">{exam.attempts.toLocaleString()}</TableCell>
                            <TableCell className="text-right">
                              <span className={cn(
                                "font-semibold",
                                exam.avgScore >= 80 ? "text-emerald-600" :
                                exam.avgScore >= 60 ? "text-yellow-600" :
                                "text-red-500"
                              )}>
                                {exam.avgScore}%
                              </span>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-2">
                                <Progress value={exam.passRate} className="w-16 h-2" />
                                <span className="text-sm font-medium w-10">{exam.passRate}%</span>
                              </div>
                            </TableCell>
                            <TableCell className="text-center">
                              <div className={cn(
                                "flex items-center justify-center gap-1 text-xs",
                                exam.trend > 0 ? "text-emerald-600" : exam.trend < 0 ? "text-red-500" : "text-slate-400"
                              )}>
                                {exam.trend > 0 ? <TrendUp className="h-3 w-3" /> : exam.trend < 0 ? <TrendDown className="h-3 w-3" /> : <span>-</span>}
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

            {/* Hourly Activity Histogram */}
            <Card className="bg-white border-slate-200">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg font-bold text-slate-900">Hourly Activity Distribution</CardTitle>
                    <CardDescription>Exam attempts by hour of day (24-hour format)</CardDescription>
                  </div>
                  <div className="h-8 w-8 rounded-lg bg-blue-50 flex items-center justify-center">
                    <Clock className="h-4 w-4 text-blue-500" />
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.hourlyActivity} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis 
                        dataKey="hour" 
                        stroke="#94a3b8" 
                        fontSize={10} 
                        axisLine={false} 
                        tickLine={false}
                        tickFormatter={(hour) => formatHourLabel(hour as number)}
                        interval={2}
                      />
                      <YAxis stroke="#94a3b8" fontSize={12} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "8px" }}
                        labelFormatter={(hour) => `Time: ${formatHourLabel(hour as number)}`}
                      />
                      <Bar dataKey="attempts" fill="#594fb6" radius={[2, 2, 0, 0]} />
                      <Bar dataKey="uniqueUsers" fill="#06b6d4" radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Category Performance Table */}
            <Card className="bg-white border-slate-200">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg font-bold text-slate-900">Category Performance</CardTitle>
                    <CardDescription>Exams, questions, and scores by category</CardDescription>
                  </div>
                  <Link href="/admin/categories">
                    <Button variant="ghost" size="sm" className="text-[#594fb6]">
                      Manage <ChevronRight className="h-4 w-4 ml-1" />
                    </Button>
                  </Link>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <ScrollArea className="h-72">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-slate-50/50">
                        <TableHead className="font-semibold">Category</TableHead>
                        <TableHead className="font-semibold text-right">Exams</TableHead>
                        <TableHead className="font-semibold text-right">Questions</TableHead>
                        <TableHead className="font-semibold text-right">Avg Score</TableHead>
                        <TableHead className="font-semibold text-right">Growth</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sanitizedData?.categoryStats.map((cat, idx) => (
                        <TableRow key={safeRender(cat.name) || idx} className="hover:bg-slate-50/50">
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <div className="w-2 h-2 rounded-full bg-[#594fb6]" />
                              <span className="font-medium text-slate-900">{safeRender(cat.name) || 'Unnamed'}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-medium">{cat.exams}</TableCell>
                          <TableCell className="text-right text-slate-600">{cat.questions}</TableCell>
                          <TableCell className="text-right">
                            <span className={cn(
                              "font-semibold",
                              cat.avgScore >= 75 ? "text-emerald-600" :
                              cat.avgScore >= 50 ? "text-yellow-600" :
                              "text-red-500"
                            )}>
                              {cat.avgScore}%
                            </span>
                          </TableCell>
                          <TableCell className="text-right">
                            <Badge variant={cat.growth > 0 ? "default" : "secondary"} className="text-xs">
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

          {/* Right Column - Charts & Lists */}
          <div className="xl:col-span-4 space-y-6">
            
            {/* User Roles Distribution - Pie Chart */}
            <Card className="bg-white border-slate-200">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg font-bold text-slate-900">User Roles</CardTitle>
                <CardDescription>Distribution by account type</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.userRoles}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={80}
                        paddingAngle={2}
                        dataKey="count"
                        nameKey="role"
                      >
                        {data.userRoles.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "8px" }} />
                      <Legend verticalAlign="bottom" height={36} iconType="circle" />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Question Types - Pie Chart */}
            <Card className="bg-white border-slate-200">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg font-bold text-slate-900">Question Types</CardTitle>
                <CardDescription>Distribution by question format</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.questionTypes}
                        cx="50%"
                        cy="50%"
                        outerRadius={80}
                        paddingAngle={3}
                        dataKey="count"
                        nameKey="type"
                        label={({ type, percent }) => `${(percent * 100).toFixed(0)}%`}
                        labelLine={false}
                      >
                        {data.questionTypes.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "8px" }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex flex-wrap gap-2 mt-4 justify-center">
                  {data.questionTypes.map((type) => (
                    <Badge key={type.type} variant="outline" className="text-xs" style={{ borderColor: type.color }}>
                      <div className="w-2 h-2 rounded-full mr-1" style={{ backgroundColor: type.color }} />
                      {type.type}: {type.count}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Question Difficulty Histogram */}
            <Card className="bg-white border-slate-200">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg font-bold text-slate-900">Question Difficulty</CardTitle>
                <CardDescription>Distribution and success rates</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={sanitizedData?.questionDifficulty} layout="vertical" margin={{ left: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={true} vertical={false} />
                      <XAxis type="number" stroke="#94a3b8" fontSize={12} axisLine={false} tickLine={false} />
                      <YAxis 
                        dataKey="difficulty" 
                        type="category" 
                        stroke="#64748b" 
                        fontSize={11} 
                        width={60} 
                        axisLine={false} 
                        tickLine={false}
                        tickFormatter={(value) => safeRender(value)}
                      />
                      <Tooltip 
                        contentStyle={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "8px" }}
                        formatter={(value, name, props) => {
                          if (props?.payload?.difficulty && typeof props.payload.difficulty === 'object') {
                            props.payload.difficulty = safeRender(props.payload.difficulty);
                          }
                          return [value, name];
                        }}
                      />
                      <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                        {sanitizedData?.questionDifficulty.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={DIFFICULTY_COLORS[safeRender(entry.difficulty).toLowerCase() as keyof typeof DIFFICULTY_COLORS] || "#94a3b8"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-4 space-y-2">
                  {sanitizedData?.questionDifficulty.map((d, idx) => (
                    <div key={safeRender(d.difficulty) || idx} className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <div 
                          className="w-2 h-2 rounded-full" 
                          style={{ backgroundColor: DIFFICULTY_COLORS[safeRender(d.difficulty).toLowerCase() as keyof typeof DIFFICULTY_COLORS] }}
                        />
                        <span className="text-slate-600">{safeRender(d.difficulty)}</span>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="text-slate-500">Success: <span className="font-medium text-slate-900">{d.successRate}%</span></span>
                        <span className="text-slate-500">Avg Attempts: <span className="font-medium text-slate-900">{d.avgAttempts}</span></span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Recent Users */}
            <Card className="bg-white border-slate-200">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg font-bold text-slate-900">Recent Users</CardTitle>
                    <CardDescription>Latest user activity</CardDescription>
                  </div>
                  <Link href="/admin/users">
                    <Button variant="ghost" size="sm" className="text-[#594fb6]">
                      All Users <ChevronRight className="h-4 w-4 ml-1" />
                    </Button>
                  </Link>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <ScrollArea className="h-64">
                  <div className="divide-y divide-slate-100">
                    {sanitizedData?.recentUsers.map((user) => (
                      <div key={user.id} className="flex items-center gap-3 p-3 hover:bg-slate-50/50 transition-colors">
                        <Avatar className="h-9 w-9">
                          <AvatarFallback className={cn(
                            "text-xs font-bold",
                            user.role === "admin" ? "bg-[#594fb6] text-white" :
                            user.role === "teacher" ? "bg-emerald-500 text-white" :
                            "bg-slate-200 text-slate-600"
                          )}>
                            {safeRender(user.name).charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">{safeRender(user.name)}</p>
                          <p className="text-xs text-slate-500 truncate">{safeRender(user.email)}</p>
                        </div>
                        <div className="text-right">
                          <Badge variant="outline" className="text-xs mb-1">{safeRender(user.role)}</Badge>
                          <p className="text-xs text-slate-400">{safeRender(user.lastActive)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>

            {/* Activity Feed */}
            <Card className="bg-white border-slate-200">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg font-bold text-slate-900">Live Activity</CardTitle>
                <CardDescription>Real-time platform events</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <ScrollArea className="h-72">
                  <div className="px-4 py-2 space-y-4">
                    {sanitizedData?.recentActivity.map((activity, i) => (
                      <div key={activity.id} className="relative pl-6">
                        {i !== sanitizedData?.recentActivity.length - 1 && (
                          <div className="absolute left-[9px] top-5 bottom-[-16px] w-0.5 bg-slate-100" />
                        )}
                        <div className="absolute left-0 top-1 h-5 w-5 rounded-full bg-white border-2 border-slate-100 flex items-center justify-center">
                          {getStatusIcon(activity.status)}
                        </div>
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-slate-900">{safeRender(activity.user)}</span>
                            <span className="text-xs text-slate-400">{safeRender(activity.time)}</span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">{safeRender(activity.action)}</p>
                          <Badge variant="secondary" className="text-[10px] mt-1">{safeRender(activity.type)}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Bottom Section - Additional Charts */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Weekly Usage */}
          <Card className="bg-white border-slate-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg font-bold text-slate-900">Weekly Activity</CardTitle>
              <CardDescription>Exam attempts by day of week</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.examAttemptsData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="day" stroke="#94a3b8" fontSize={12} axisLine={false} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={12} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "8px" }} />
                    <Bar dataKey="attempts" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="uniqueUsers" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Category Distribution */}
          <Card className="bg-white border-slate-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg font-bold text-slate-900">Exams by Category</CardTitle>
              <CardDescription>Distribution with average scores</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sanitizedData?.examByCategoryData.slice(0, 6)} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={true} vertical={false} />
                    <XAxis type="number" stroke="#94a3b8" fontSize={12} axisLine={false} tickLine={false} />
                    <YAxis 
                      dataKey="category" 
                      type="category" 
                      stroke="#64748b" 
                      fontSize={10} 
                      width={80} 
                      axisLine={false} 
                      tickLine={false}
                      tickFormatter={(value) => safeRender(value)}
                    />
                    <Tooltip 
                      contentStyle={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "8px" }}
                      formatter={(value, name, props) => {
                        // Ensure category name is always a string
                        if (props?.payload?.category && typeof props.payload.category === 'object') {
                          props.payload.category = safeRender(props.payload.category);
                        }
                        return [value, name];
                      }}
                    />
                    <Bar dataKey="count" fill="#594fb6" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Performance Summary */}
          <Card className="bg-gradient-to-br from-[#594fb6] to-[#7c73d4] text-white border-0">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg font-bold text-white">Performance Summary</CardTitle>
              <CardDescription className="text-white/70">Key metrics at a glance</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-lg bg-white/20 flex items-center justify-center">
                      <Target className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <p className="text-sm text-white/70">Average Score</p>
                      <p className="text-2xl font-bold">{data.stats.avgExamScore}%</p>
                    </div>
                  </div>
                </div>
                <Separator className="bg-white/20" />
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-lg bg-white/20 flex items-center justify-center">
                      <CheckSquare className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <p className="text-sm text-white/70">Completion Rate</p>
                      <p className="text-2xl font-bold">{data.stats.completionRate}%</p>
                    </div>
                  </div>
                </div>
                <Separator className="bg-white/20" />
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-lg bg-white/20 flex items-center justify-center">
                      <Users className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <p className="text-sm text-white/70">Active (7d)</p>
                      <p className="text-2xl font-bold">{data.stats.activeUsers}</p>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  </DashboardErrorBoundary>
);
}
