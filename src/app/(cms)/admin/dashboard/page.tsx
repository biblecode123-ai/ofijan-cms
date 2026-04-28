"use client";

import React, { useEffect, useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { 
  BookOpen, 
  FileText, 
  Eye,
  TrendingUp,
  BarChart as BarChartIcon,
  Plus,
  Loader2,
  Clock,
  Target,
  Users,
  Award,
  Tag,
  Layers,
  TrendingDown,
  CheckCircle,
  Activity,
  AlertCircle,
  Search,
  ChevronDown,
  ChevronUp,
  Shield,
  GraduationCap,
  Edit3,
  WifiOff,
  RefreshCw,
  Presentation,
  Crown,
  Download,
  FileQuestion,
} from "lucide-react";
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Legend,
} from "@/lib/charts";
import { adminApi, userApi, examApi, categoryApi, questionApi, userActivityLogApi, planApi, topicApi, templateApi, type Template, User, Exam } from "@/lib/api";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { safeRender } from "@/lib/utils/safe-render";

// CRITICAL FIX: Error handling components
import { DashboardErrorBoundary } from "@/components/error-boundary";
import { DashboardSkeleton } from "@/components/dashboard-skeleton";
import { BackendDownError, InlineBackendError } from "@/components/backend-down-error";
import { checkAPIHealth, waitForAPI, fetchWithRetry } from "@/lib/api-health";

// Helper to extract array from potentially paginated API response
const extractArray = (data: any): any[] => {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (data?.data && Array.isArray(data.data)) return data.data;
  if (data?.users && Array.isArray(data.users)) return data.users;
  if (data?.topics && Array.isArray(data.topics)) return data.topics;
  if (data?.questions && Array.isArray(data.questions)) return data.questions;
  if (data?.exams && Array.isArray(data.exams)) return data.exams;
  if (data?.categories && Array.isArray(data.categories)) return data.categories;
  return [];
};

// Types
interface DashboardData {
  total_users: number;
  total_questions: number;
  total_exams: number;
  total_categories: number;
  active_students: number;
  pending_questions: number;
  total_exam_attempts: number;
  completed_attempts: number;
}

interface StatsData {
  total_users: { count: number; percentage: number; vs_last_month: string };
  total_questions: { count: number; percentage: number; vs_last_month: string };
  active_exams: { count: number; percentage: number; vs_last_month: string };
  scholarships: { count: number; percentage: number; vs_last_month: string };
}

interface ActivityLog {
  id: number;
  student_id?: number;
  activity_type?: string;
  description?: string;
  user_name?: string;
  user?: { name?: string };
  created_at: string;
}

interface ChartData {
  month: string;
  students: number;
  engagement: number;
  newRegistrations: number;
  activeUsers?: Set<number>;
}

// KPI Card Component
interface KPICardProps {
  title: string;
  value: string | number;
  change?: number;
  subtitle?: string;
  icon: React.ElementType;
  gradient: string;
  onClick?: () => void;
}

function KPICard({ title, value, change, subtitle, icon: Icon, gradient, onClick }: KPICardProps) {
  const isPositive = change !== undefined && change > 0;

  return (
    <Card 
      className={`relative overflow-hidden rounded-xl border-0 shadow-md hover:shadow-lg transition-all duration-300 bg-white cursor-pointer ${onClick ? 'hover:scale-[1.02]' : ''}`}
      onClick={onClick}
    >
      <div className={`absolute inset-0 opacity-5 ${gradient}`} />
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <p className="text-sm font-medium text-slate-500 mb-1">{title}</p>
            <p className="text-3xl font-bold text-slate-900">{safeRender(value)}</p>
            {subtitle && (
              <p className="text-xs text-slate-400 mt-1">{subtitle}</p>
            )}
            {change !== undefined && (
              <div className={`flex items-center gap-1 mt-2 ${isPositive ? 'text-emerald-600' : 'text-red-500'}`}>
                {isPositive ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                <span className="text-sm font-medium">{isPositive ? '+' : ''}{change}%</span>
                <span className="text-xs text-slate-400">vs last month</span>
              </div>
            )}
          </div>
          <div className={`p-3 rounded-xl ${gradient}`}>
            <Icon className="h-6 w-6 text-white" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Custom Activity Badge
function ActivityBadge({ status }: { status: string }) {
  switch (status) {
    case "completed":
    case "success":
    case "approved":
    case "exam_complete":
    case "quiz_submit":
      return <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 rounded-full"><CheckCircle className="h-3 w-3 mr-1" />Completed</Badge>;
    case "pending":
    case "ongoing":
    case "exam_start":
    case "quiz_start":
      return <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100 rounded-full"><Clock className="h-3 w-3 mr-1" />Started</Badge>;
    case "login":
    case "registration":
      return <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100 rounded-full"><CheckCircle className="h-3 w-3 mr-1" />Event</Badge>;
    case "post_creation":
    case "scholarship_creation":
      return <Badge className="bg-indigo-100 text-indigo-700 hover:bg-indigo-100 rounded-full"><Activity className="h-3 w-3 mr-1" />Created</Badge>;
    case "failed":
    case "rejected":
    case "abandoned":
    case "exam_abandoned":
      return <Badge className="bg-rose-100 text-rose-700 hover:bg-rose-100 rounded-full"><AlertCircle className="h-3 w-3 mr-1" />Failed</Badge>;
    case "logout":
      return <Badge className="bg-slate-100 text-slate-700 hover:bg-slate-100 rounded-full"><Clock className="h-3 w-3 mr-1" />Logout</Badge>;
    default:
      return <Badge className="bg-slate-100 text-slate-700 hover:bg-slate-100 rounded-full">{status.replace('_', ' ')}</Badge>;
  }
}

// Format time ago
function formatTimeAgo(dateString: string): string {
  if (!dateString) return "Unknown";
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return "Unknown";
    const now = new Date();
    const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
    if (seconds < 0) return "Just now";

    if (seconds < 60) return "Just now";
    if (seconds < 3600) return `${Math.floor(seconds / 60)} mins ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)} hours ago`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)} days ago`;
    return date.toLocaleDateString();
  } catch {
    return "Unknown";
  }
}

function AdminDashboard() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [statsData, setStatsData] = useState<StatsData | null>(null);
  const [detailedAnalytics, setDetailedAnalytics] = useState<any>(null);
  const [recentActivity, setRecentActivity] = useState<ActivityLog[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [allExams, setAllExams] = useState<any[]>([]);
  const [allCategories, setAllCategories] = useState<any[]>([]);
  const [allQuestions, setAllQuestions] = useState<any[]>([]);
  const [allTopics, setAllTopics] = useState<any[]>([]);
  const [revenueData, setRevenueData] = useState<{ 
    monthly: number; 
    yearly: number; 
    total: number; 
    by_month: any[];
    paid_premium_subscribers?: number;
    active_paid_subscribers?: number;
    total_premium_subscribers?: number;
  } | null>(null);
  const [premiumUsers, setPremiumUsers] = useState<any[]>([]);
  const [subscriptionPlans, setSubscriptionPlans] = useState<any[]>([]);
  // New Admin Analytics Data
  const [analyticsDashboard, setAnalyticsDashboard] = useState<any>(null);
  const [analyticsExams, setAnalyticsExams] = useState<any>(null);
  const [analyticsQuestions, setAnalyticsQuestions] = useState<any>(null);
  const [analyticsTopics, setAnalyticsTopics] = useState<any>(null);
  const [analyticsUsers, setAnalyticsUsers] = useState<any>(null);
  const [analyticsRevenue, setAnalyticsRevenue] = useState<any>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<{status: number; message: string} | null>(null);
  const [apiStatus, setApiStatus] = useState<'checking' | 'healthy' | 'unhealthy'>('checking');
  const [showBackendError, setShowBackendError] = useState(false);
  const [attemptPeriod, setAttemptPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'lifetime'>('weekly');

  const [topicSearchQuery, setTopicSearchQuery] = useState("");
  const [topicPage, setTopicPage] = useState(1);
  const [topicsPerPage, setTopicsPerPage] = useState(5);
  
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState<string>("all");
  const [userSortBy, setUserSortBy] = useState<"name" | "email" | "created_at">("created_at");
  const [userSortOrder, setUserSortOrder] = useState<"asc" | "desc">("desc");

  const [isCreateExamDialogOpen, setIsCreateExamDialogOpen] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState<any>(null);
  const [topicQuestions, setTopicQuestions] = useState<any[]>([]);
  const [isCreatingExam, setIsCreatingExam] = useState(false);
  const [isTopicDetailOpen, setIsTopicDetailOpen] = useState(false);
  const [topicDetailLoading, setTopicDetailLoading] = useState(false);
  const [newExam, setNewExam] = useState({
    exam_title: "",
    description: "",
    password: "",
    total_time: 30,
    category_id: 0,
    exam_type: "practice" as "practice" | "test" | "gaming" | "study",
  });

  const fetchDashboardData = useCallback(async (isPoll = false) => {
    try {
      if (!isPoll) setLoading(true);
      else setIsRefreshing(true);
      setError(null);

      // Fetch all data in parallel
      const [dashboard, stats, detailed, activityData, usersData, examsData, categoriesData, quizStatsDataResponse, templatesData, revenueRes, premiumUsersRes, plansRes, topicsRes, questionsRes,
        // New Admin Analytics APIs
        analyticsDashboardRes, analyticsExamsRes, analyticsQuestionsRes, analyticsTopicsRes, analyticsUsersRes, analyticsRevenueRes
      ] = await Promise.allSettled([
        adminApi.getDashboard(),
        adminApi.getStats(),
        adminApi.getDetailedAnalytics(),
        userActivityLogApi.getRecent(10),
        userApi.getAllNoPagination(),
        examApi.getAllNoPagination(),
        categoryApi.getAll(),
        adminApi.getQuizStats(),
        templateApi.getAll(),
        adminApi.getRevenue(),
        adminApi.getPremiumUsers({ limit: 500 }),
        planApi.getAdminAll(),
        topicApi.getAll(),
        questionApi.getAll(),
        // New Admin Analytics APIs
        adminApi.getAnalyticsDashboard().catch(() => null),
        adminApi.getAnalyticsExams().catch(() => null),
        adminApi.getAnalyticsQuestions().catch(() => null),
        adminApi.getAnalyticsTopics().catch(() => null),
        adminApi.getAnalyticsUsers().catch(() => null),
        adminApi.getAnalyticsRevenue().catch(() => null),
      ]);

      const handleSettled = (res: any) => res.status === 'fulfilled' ? res.value : null;

      const dData = handleSettled(dashboard);
      setDashboardData(dData?.data || dData);
      
      const sData = handleSettled(stats);
      setStatsData(sData?.data || sData);
      
      const detData = handleSettled(detailed);
      setDetailedAnalytics(detData?.data || detData);
      
      setRecentActivity(extractArray(handleSettled(activityData)));
      
      const uArr = extractArray(handleSettled(usersData));
      setAllUsers(uArr);
      setUsers(uArr);
      
      const eArr = extractArray(handleSettled(examsData));
      setAllExams(eArr);
      
      const cArr = extractArray(handleSettled(categoriesData));
      setAllCategories(cArr);
      
      const rData = handleSettled(revenueRes);
      setRevenueData(rData?.data || rData);
      
      const pUsers = extractArray(handleSettled(premiumUsersRes));
      setPremiumUsers(pUsers);
      
      const pPlans = extractArray(handleSettled(plansRes));
      setSubscriptionPlans(pPlans);
      
      // Get topics and questions, calculate question counts per topic
      const topicsArr = extractArray(handleSettled(topicsRes));
      const questionsArr = extractArray(handleSettled(questionsRes));
      
      // Calculate question count per topic
      const topicQuestionCounts: Record<number, number> = {};
      for (const q of questionsArr) {
        if (!q) continue;
        const tId = q.topic_id || q.topic?.id;
        if (tId) {
          topicQuestionCounts[tId] = (topicQuestionCounts[tId] || 0) + 1;
        }
      }
      
      // Add question counts to topics - Prioritize backend provided counts
      const topicsWithCounts = topicsArr.map((topic: any) => {
        if (!topic) return null;
        
        // Get count from backend with_counts or direct property, fallback to client-side calc only if needed
        const backendCount = topic.questions_count ?? topic.with_counts?.questions_count;
        const clientCount = topicQuestionCounts[topic.id] || 0;
        
        return {
          ...topic,
          questions_count: backendCount !== undefined ? backendCount : clientCount
        };
      }).filter(Boolean);
      
      setAllTopics(topicsWithCounts);
      setAllQuestions(questionsArr);
      
      // Extract new admin analytics data
      setAnalyticsDashboard(handleSettled(analyticsDashboardRes));
      setAnalyticsExams(handleSettled(analyticsExamsRes));
      setAnalyticsQuestions(handleSettled(analyticsQuestionsRes));
      setAnalyticsTopics(handleSettled(analyticsTopicsRes));
      setAnalyticsUsers(handleSettled(analyticsUsersRes));
      setAnalyticsRevenue(handleSettled(analyticsRevenueRes));
      
      // Debug logging
      console.log("[Admin Dashboard] Data sources:", {
        dashboard: dData,
        analyticsDashboard: handleSettled(analyticsDashboardRes),
        analyticsUsers: handleSettled(analyticsUsersRes),
        analyticsExams: handleSettled(analyticsExamsRes),
        analyticsQuestions: handleSettled(analyticsQuestionsRes),
        rawCounts: { users: uArr.length, exams: eArr.length, questions: questionsArr.length }
      });

      setLastUpdated(new Date());

    } catch (err: any) {
      if (!isPoll) setError(err.message || "Failed to load dashboard data");
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      const health = await checkAPIHealth("/api/health", 5000);
      const isHealthy = health.healthy || health.status === 401 || health.status === 403 || health.status === 500;
      if (!isHealthy && !health.status) {
        setApiStatus('unhealthy');
        setShowBackendError(true);
        setLoading(false);
        return;
      }
      setApiStatus('healthy');
      await fetchDashboardData();
    };
    init();
  }, [fetchDashboardData]);

  useEffect(() => {
    if (apiStatus !== 'healthy') return;
    const pollInterval = setInterval(() => fetchDashboardData(true), 60000);
    return () => clearInterval(pollInterval);
  }, [apiStatus, fetchDashboardData]);

  const getRoleSlug = (u: any) => {
    if (!u) return "";
    const r = u.role || u.user_type || u.type;
    if (!r) return "";
    if (typeof r === 'string') return r.toLowerCase();
    return (r.slug || r.name || "").toLowerCase();
  };

  // Derived Values
  const usersPerPlan = useMemo(() => {
    const studentUsers = allUsers.filter(u => getRoleSlug(u) === 'student');
    const premiumCount = premiumUsers.filter(Boolean).length;
    const freeCount = studentUsers.length - premiumCount;
    return {
      Free: freeCount > 0 ? freeCount : 0,
      Premium: premiumCount
    };
  }, [allUsers, premiumUsers]);

  const getUsersCountForPlan = (plan: any) => {
    if (plan.price === 0 || !plan.is_premium) {
      return usersPerPlan.Free;
    }
    return usersPerPlan.Premium;
  };
  // Helper to safely get analytics value with fallback
  const getAnalyticsValue = (analyticsObj: any, ...keys: string[]) => {
    for (const key of keys) {
      const val = analyticsObj?.[key];
      if (val !== undefined && val !== null && val !== 0) return val;
    }
    return null;
  };

  // Calculate totals from allUsers as reliable fallback
  const clientSideStudentCount = allUsers.filter(u => getRoleSlug(u) === 'student').length;
  const clientSideTeacherCount = allUsers.filter(u => getRoleSlug(u) === 'teacher').length;
  const clientSideAdminCount = allUsers.filter(u => getRoleSlug(u) === 'admin').length;
  const clientSideEncoderCount = allUsers.filter(u => getRoleSlug(u) === 'encoder').length;

  // Use analytics API if it has valid data (>0), otherwise use client-side counts
  const totalStudents = getAnalyticsValue(analyticsUsers, 'total_students', 'total_users') || clientSideStudentCount || 0;
  const totalTeachers = getAnalyticsValue(analyticsUsers, 'total_teachers') || clientSideTeacherCount || 0;
  const totalAdmins = getAnalyticsValue(analyticsUsers, 'total_admins') || clientSideAdminCount || 0;
  const totalEncoders = getAnalyticsValue(analyticsUsers, 'total_encoders') || clientSideEncoderCount || 0;
  const totalUsersMetric = getAnalyticsValue(analyticsUsers, 'total_users') || (totalStudents + totalTeachers + totalAdmins + totalEncoders) || allUsers.length || 0;
  
  const totalExams = getAnalyticsValue(analyticsExams, 'total_exams', 'count') || allExams.length || 0;
  const totalQuestions = getAnalyticsValue(analyticsQuestions, 'total_questions', 'count') || allQuestions.length || 0;
  const totalCategories = getAnalyticsValue(analyticsDashboard, 'total_categories') || allCategories.length || 0;
  const totalTopics = getAnalyticsValue(analyticsTopics, 'total_topics', 'count') || allTopics.length || 0;
  const currentAttempts = analyticsDashboard?.total_exam_attempts ?? detailedAnalytics?.attempts?.[attemptPeriod] ?? 0;

  const revenueChartData = useMemo(() => {
    if (revenueData?.by_month && revenueData.by_month.length > 0) {
      return revenueData.by_month.map((item: any) => ({
        month: item.month,
        revenue: item.revenue || 0,
      }));
    }
    return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'].map(m => ({ month: m, revenue: 0 }));
  }, [revenueData]);

  const userDistributionData = useMemo(() => {
    const data = [
      { name: 'Students', value: totalStudents, color: '#4F46E5' },
      { name: 'Teachers', value: totalTeachers, color: '#8B5CF6' },
      { name: 'Encoders', value: totalEncoders, color: '#F59E0B' },
      { name: 'Admins', value: totalAdmins, color: '#06B6D4' }
    ];
    // If all zeros (data not loaded), return placeholder so chart always renders
    const total = data.reduce((sum, d) => sum + d.value, 0);
    if (total === 0) return [{ name: 'No Users Yet', value: 1, color: '#E2E8F0' }];
    return data.filter(d => d.value > 0);
  }, [totalStudents, totalTeachers, totalEncoders, totalAdmins]);

  const filteredTopics = useMemo(() => {
    let filtered = [...allTopics];
    if (topicSearchQuery) {
      filtered = filtered.filter(t => t && (t.topic_name || t.name || "").toLowerCase().includes(topicSearchQuery.toLowerCase()));
    }
    return filtered.sort((a, b) => (b?.questions_count || 0) - (a?.questions_count || 0));
  }, [allTopics, topicSearchQuery]);

  const paginatedTopics = filteredTopics.slice((topicPage - 1) * topicsPerPage, topicPage * topicsPerPage);
  const totalTopicPages = Math.ceil(filteredTopics.length / topicsPerPage);

  const filteredUsers = useMemo(() => {
    let result = [...allUsers];
    if (userSearchQuery) {
      const q = userSearchQuery.toLowerCase();
      result = result.filter(u => u && (u.name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q)));
    }
    if (userRoleFilter !== "all") {
      result = result.filter(u => getRoleSlug(u) === userRoleFilter);
    }
    result.sort((a, b) => {
      let aV = a[userSortBy];
      let bV = b[userSortBy];
      if (userSortBy === "created_at") {
        aV = new Date(aV).getTime();
        bV = new Date(bV).getTime();
      }
      return userSortOrder === "asc" ? (aV > bV ? 1 : -1) : (aV < bV ? 1 : -1);
    });
    return result;
  }, [allUsers, userSearchQuery, userRoleFilter, userSortBy, userSortOrder]);

  const calculateUserGrowthData = () => {
    // Use analytics API data if available
    if (analyticsUsers?.growth?.length > 0) {
      return analyticsUsers.growth.map((g: any) => ({ 
        month: g.month || g.label || '', 
        students: g.count ?? g.users ?? 0,
        engagement: 0 
      }));
    }
    
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const now = new Date();
    const result: { month: string; students: number; engagement: number }[] = [];
    
    // Initialize last 6 months
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      result.push({ month: months[d.getMonth()], students: 0, engagement: 0 });
    }
    
    if (allUsers && allUsers.length > 0) {
      allUsers.forEach(u => {
        if (!u || !u.created_at) return;
        const role = getRoleSlug(u);
        if (role !== 'student') return;
        
        const d = new Date(u.created_at);
        const m = months[d.getMonth()];
        const res = result.find(r => r.month === m);
        if (res) res.students++;
      });
    }
    
    return result;
  };

  const handleCreateExam = async () => {
    if (!selectedTopic || !newExam.exam_title || !newExam.category_id) {
      toast.error("Please fill in all required fields");
      return;
    }

    setIsCreatingExam(true);
    try {
      await questionApi.createExamFromTopic(selectedTopic.id || selectedTopic.topic_id, {
        exam_title: newExam.exam_title,
        category_id: Number(newExam.category_id),
        exam_type: newExam.exam_type,
        total_time: newExam.total_time,
        use_all_questions: true,
        is_active: true
      });
      
      toast.success("Exam created successfully!");
      setIsCreateExamDialogOpen(false);
      setNewExam({
        exam_title: "",
        description: "",
        password: "",
        total_time: 30,
        category_id: 0,
        exam_type: "practice",
      });
      fetchDashboardData(true);
    } catch (err: any) {
      toast.error(err.message || "Failed to create exam");
    } finally {
      setIsCreatingExam(false);
    }
  };

  const handleCreateExamFromTopic = async (topic: any) => {
    setSelectedTopic(topic);
    setIsCreatingExam(true);
    try {
      const res = await topicApi.getQuestions(topic.id || topic.topic_id);
      setTopicQuestions(extractArray(res));
      setIsCreateExamDialogOpen(true);
    } catch {
      toast.error("Failed to load topic questions");
    } finally {
      setIsCreatingExam(false);
    }
  };

  const handleViewTopicDetails = async (topic: any) => {
    setSelectedTopic(topic);
    setTopicDetailLoading(true);
    setIsTopicDetailOpen(true);
    try {
      // Get questions for this topic from the already loaded questions
      const topicId = topic.id || topic.topic_id;
      const allQuestionsData = extractArray(allQuestions);
      const filteredQuestions = allQuestionsData.filter((q: any) => 
        q && ((q.topic_id === topicId) || (q.topic?.id === topicId))
      );
      setTopicQuestions(filteredQuestions);
    } catch {
      toast.error("Failed to load topic questions");
    } finally {
      setTopicDetailLoading(false);
    }
  };

  const getRoleBadge = (role: any) => {
    const roleSlug = typeof role === 'string' ? role.toLowerCase() : role?.slug || role?.name?.toLowerCase() || "user";
    const roleName = typeof role === 'string' ? role : role?.name || role?.slug || "User";

    const config: any = {
      admin: { bg: "bg-red-100", text: "text-red-700", label: "Admin" },
      teacher: { bg: "bg-purple-100", text: "text-purple-700", label: "Teacher" },
      encoder: { bg: "bg-blue-100", text: "text-blue-700", label: "Encoder" },
      student: { bg: "bg-green-100", text: "text-green-700", label: "Student" },
    };
    const c = config[roleSlug] || { bg: "bg-gray-100", text: "text-gray-700", label: roleName };
    return <Badge className={`${c.bg} ${c.text} rounded-full`}>{c.label}</Badge>;
  };

  if (showBackendError) return <BackendDownError onRetry={() => window.location.reload()} />;
  if (loading && !dashboardData) return <DashboardSkeleton />;

  return (
    <DashboardErrorBoundary onRetry={fetchDashboardData}>
      <div className="space-y-8 pb-12 animate-in fade-in duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Admin Overview</h1>
          <p className="text-slate-500 text-sm">Real-time metrics and platform analytics.</p>
        </div>
        {lastUpdated && (
          <div className="text-xs text-slate-400 bg-slate-50 px-3 py-1.5 rounded-full border">
            Last updated: {lastUpdated.toLocaleTimeString()}
          </div>
        )}
      </div>

      {/* User Role KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <KPICard title="Total Students" value={totalStudents} icon={Users} gradient="bg-indigo-600" />
        <KPICard title="Total Teachers" value={totalTeachers} icon={BookOpen} gradient="bg-purple-600" />
        <KPICard title="Total Encoders" value={totalEncoders} icon={Layers} gradient="bg-amber-600" />
        <KPICard title="Total Admins" value={totalAdmins} icon={Shield} gradient="bg-red-600" />
        <KPICard title="Total Users" value={totalUsersMetric} icon={Users} gradient="bg-slate-600" />
      </div>

      {/* Platform KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <KPICard title="Total Questions" value={totalQuestions.toLocaleString()} icon={FileQuestion} gradient="bg-violet-600" />
        <KPICard title="Active Exams" value={totalExams.toLocaleString()} icon={FileText} gradient="bg-amber-600" />
        <KPICard title="Exam Categories" value={totalCategories} icon={Tag} gradient="bg-cyan-600" />
        <KPICard title="Total Topics" value={totalTopics} icon={Layers} gradient="bg-blue-600" />
        <KPICard title="Monthly Revenue" value={`${(revenueData?.monthly || 0).toLocaleString()} ETB`} icon={TrendingUp} gradient="bg-emerald-600" />
        <KPICard title="Total Revenue" value={`${(revenueData?.total || 0).toLocaleString()} ETB`} icon={Award} gradient="bg-green-600" />
        <KPICard 
          title="Premium Subscribers" 
          value={revenueData?.paid_premium_subscribers || 0} 
          subtitle={revenueData?.total_premium_subscribers && revenueData.total_premium_subscribers > (revenueData?.paid_premium_subscribers || 0) ? `(${revenueData.total_premium_subscribers} incl. free)` : undefined}
          icon={Crown} 
          gradient="bg-indigo-600" 
        />
        <KPICard title="Exam Attempts" value={currentAttempts} icon={Target} gradient="bg-blue-600" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-8 bg-white border-0 shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-bold">Student Acquisition</CardTitle>
            <p className="text-xs text-slate-400">New student registrations per month (last 6 months)</p>
          </CardHeader>
          <CardContent className="h-80 min-h-[320px]">
            {(() => {
              const growthData = calculateUserGrowthData();
              const hasData = growthData.some((d: {students: number}) => d.students > 0);
              
              return (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={growthData}>
                    <defs>
                      <linearGradient id="colorStudents" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#4F46E5" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis 
                      dataKey="month" 
                      stroke="#94a3b8" 
                      fontSize={12} 
                      tickLine={false} 
                      axisLine={false}
                      tick={{ dy: 10 }}
                    />
                    <YAxis 
                      stroke="#94a3b8" 
                      fontSize={12} 
                      tickLine={false} 
                      axisLine={false}
                      tickFormatter={(value) => value.toLocaleString()}
                    />
                    <Tooltip 
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="students" 
                      name="New Students"
                      stroke="#4F46E5" 
                      fillOpacity={1} 
                      fill="url(#colorStudents)" 
                      strokeWidth={3} 
                    />
                  </AreaChart>
                </ResponsiveContainer>
              );
            })()}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4 bg-white border-0 shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-bold">User Distribution</CardTitle>
            <p className="text-xs text-slate-400">
              {totalStudents + totalTeachers + totalEncoders + totalAdmins > 0
                ? `${totalStudents + totalTeachers + totalEncoders + totalAdmins} users total`
                : 'Loading user data...'}
            </p>
          </CardHeader>
          <CardContent className="h-80 min-h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie 
                  data={userDistributionData} 
                  cx="50%" 
                  cy="50%" 
                  innerRadius={70} 
                  outerRadius={100} 
                  paddingAngle={5} 
                  dataKey="value"
                  animationBegin={0}
                  animationDuration={1500}
                >
                  {userDistributionData.map((entry, index) => <Cell key={index} fill={entry.color} />)}
                </Pie>
                <Tooltip 
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                />
                <Legend 
                  verticalAlign="bottom" 
                  height={36}
                  iconType="circle"
                  formatter={(value) => <span className="text-xs font-medium text-slate-600">{value}</span>}
                />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-white border-0 shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between border-b py-4">
          <CardTitle className="text-lg font-bold">Topics Overview</CardTitle>
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input placeholder="Search topics..." value={topicSearchQuery} onChange={e => setTopicSearchQuery(e.target.value)} className="pl-9 h-9" />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-slate-50">
              <TableRow>
                <TableHead>Topic Name</TableHead>
                <TableHead className="text-center">Questions</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedTopics.map(topic => (
                <TableRow key={topic.id || topic.topic_id}>
                  <TableCell className="font-medium">
                    <button 
                      onClick={() => handleViewTopicDetails(topic)}
                      className="text-blue-600 hover:text-blue-800 hover:underline cursor-pointer text-left"
                    >
                      {safeRender(topic.topic_name || topic.name)}
                    </button>
                  </TableCell>
                  <TableCell className="text-center font-bold text-blue-600">{topic.questions_count || 0}</TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" onClick={() => handleCreateExamFromTopic(topic)} className="h-8 text-xs border-indigo-200 text-indigo-600 hover:bg-indigo-50">
                      <Plus className="h-3 w-3 mr-1" /> Create Exam
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card className="bg-white border-0 shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between border-b py-4">
          <CardTitle className="text-lg font-bold">Recent Users</CardTitle>
          <div className="flex gap-2">
            <Input placeholder="Search users..." value={userSearchQuery} onChange={e => setUserSearchQuery(e.target.value)} className="h-9 w-64" />
            <Select value={userRoleFilter} onValueChange={setUserRoleFilter}>
              <SelectTrigger className="w-32 h-9"><SelectValue placeholder="Role" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Roles</SelectItem>
                <SelectItem value="student">Student</SelectItem>
                <SelectItem value="teacher">Teacher</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-slate-50">
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredUsers.slice(0, 10).map(user => (
                <TableRow key={user.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-600">{user.name?.[0]}</div>
                      <div>
                        <p className="text-sm font-medium">{safeRender(user.name)}</p>
                        <p className="text-xs text-slate-500">{safeRender(user.email)}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>{getRoleBadge(user.role)}</TableCell>
                  <TableCell className="text-sm text-slate-500">{user.created_at ? new Date(safeRender(user.created_at)).toLocaleDateString() : "-"}</TableCell>
                  <TableCell><Badge variant={user.is_active ? "default" : "secondary"}>{user.is_active ? "Active" : "Inactive"}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      
      {subscriptionPlans.length > 0 && (
        <Card className="bg-white border-0 shadow-sm">
          <CardHeader className="border-b py-4">
            <CardTitle className="text-lg font-bold">Subscription Plans</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow>
                  <TableHead>Plan</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="text-center">Duration</TableHead>
                  <TableHead className="text-center">Subscribers</TableHead>
                  <TableHead>Description</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {subscriptionPlans.map(plan => {
                  const isPaidPlan = plan.price > 0;
                  return (
                    <TableRow key={plan.id}>
                      <TableCell className="font-bold">{safeRender(plan.name)}</TableCell>
                      <TableCell className="text-right font-bold text-[#594fb6]">{plan.price} ETB</TableCell>
                      <TableCell className="text-center">{plan.duration_days} days</TableCell>
                      <TableCell className="text-center">
                        <div className="flex flex-col items-center">
                          <span className={`font-bold ${isPaidPlan ? 'text-green-600' : 'text-slate-600'}`}>
                            {isPaidPlan ? (revenueData?.active_paid_subscribers || revenueData?.paid_premium_subscribers || 0) : usersPerPlan.Free}
                          </span>
                          {isPaidPlan && (revenueData?.total_premium_subscribers || 0) > (revenueData?.paid_premium_subscribers || 0) && (
                            <span className="text-[10px] text-slate-400">
                              ({revenueData?.total_premium_subscribers} incl. free)
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">{safeRender(plan.description)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Create Exam Dialog */}
      <Dialog open={isCreateExamDialogOpen} onOpenChange={setIsCreateExamDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Exam from Topic</DialogTitle>
            <DialogDescription>
              Create a new exam using questions from <strong>{selectedTopic?.topic_name || selectedTopic?.name}</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Exam Title</label>
              <Input 
                placeholder="e.g. Midterm Practice Exam" 
                value={newExam.exam_title}
                onChange={e => setNewExam({...newExam, exam_title: e.target.value})}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Category</label>
                <Select 
                  value={newExam.category_id.toString()} 
                  onValueChange={v => setNewExam({...newExam, category_id: Number(v)})}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select Category" />
                  </SelectTrigger>
                  <SelectContent>
                    {allCategories.map(cat => (
                      <SelectItem key={cat.id} value={cat.id.toString()}>{cat.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Time (minutes)</label>
                <Input 
                  type="number" 
                  value={newExam.total_time}
                  onChange={e => setNewExam({...newExam, total_time: Number(e.target.value)})}
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Exam Type</label>
              <Select 
                value={newExam.exam_type} 
                onValueChange={(v: any) => setNewExam({...newExam, exam_type: v})}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="practice">Practice</SelectItem>
                  <SelectItem value="test">Test</SelectItem>
                  <SelectItem value="gaming">Gaming</SelectItem>
                  <SelectItem value="study">Study</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="rounded-md bg-blue-50 p-3 text-xs text-blue-700">
              <p className="font-semibold mb-1">Topic info:</p>
              <p>{topicQuestions.length} questions will be added to this exam.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateExamDialogOpen(false)}>Cancel</Button>
            <Button 
              onClick={handleCreateExam} 
              disabled={isCreatingExam || !newExam.exam_title || !newExam.category_id}
              className="bg-[#594fb6] hover:bg-[#594fb6]/90"
            >
              {isCreatingExam ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating...</>
              ) : "Create Exam"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Topic Detail Dialog */}
      <Dialog open={isTopicDetailOpen} onOpenChange={setIsTopicDetailOpen}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Topic: {safeRender(selectedTopic?.topic_name || selectedTopic?.name)}</DialogTitle>
          <DialogDescription>
            Questions in this topic ({topicQuestions.length} questions)
          </DialogDescription>
        </DialogHeader>
        {topicDetailLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
          </div>
        ) : topicQuestions.length > 0 ? (
          <div className="space-y-3 py-2">
            {topicQuestions.map((q: any, idx: number) => (
              <div key={q.id || idx} className="p-3 rounded-lg border border-slate-200 bg-slate-50">
                <div className="flex items-start gap-3">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-xs font-medium text-blue-700">
                    {idx + 1}
                  </span>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-slate-800">{safeRender(q.question_text)}</p>
                    {q.options && q.options.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {q.options.map((opt: any, optIdx: number) => (
                          <div key={opt.id || optIdx} className={`text-xs px-2 py-1 rounded ${opt.is_correct ? 'bg-green-100 text-green-700' : 'bg-white text-slate-600'}`}>
                            {String.fromCharCode(65 + optIdx)}. {safeRender(opt.option_text)}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-center text-slate-500 py-8">No questions found for this topic.</p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => setIsTopicDetailOpen(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
      </Dialog>
      </div>
    </DashboardErrorBoundary>
  );
}

export default AdminDashboard;
