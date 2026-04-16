"use client";

import React, { useEffect, useState, useMemo, useCallback, useRef } from "react";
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
} from "recharts";
import { adminApi, userApi, examApi, categoryApi, questionApi, studentActivityLogApi, planApi, topicApi, templateApi, type Template, User, Exam } from "@/lib/api";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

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
            <p className="text-3xl font-bold text-slate-900">{value}</p>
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
  const date = new Date(dateString);
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (seconds < 60) return "Just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} mins ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hours ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)} days ago`;
  return date.toLocaleDateString();
}

function AdminDashboard() {
  const router = useRouter();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [statsData, setStatsData] = useState<StatsData | null>(null);
  const [detailedAnalytics, setDetailedAnalytics] = useState<any>(null);
  const [recentActivity, setRecentActivity] = useState<ActivityLog[]>([]);
  const [topicsData, setTopicsData] = useState<any[]>([]);
  const [categoryDistribution, setCategoryDistribution] = useState<any[]>([]);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [allExams, setAllExams] = useState<any[]>([]);
  const [allCategories, setAllCategories] = useState<any[]>([]);
  const [allQuestions, setAllQuestions] = useState<any[]>([]);
  const [allTopics, setAllTopics] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [attemptPeriod, setAttemptPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'lifetime'>('weekly');
  const [expandedCategory, setExpandedCategory] = useState<number | string | null>(null);
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState<string>("all");
  const [userSortBy, setUserSortBy] = useState<"name" | "email" | "created_at">("created_at");
  const [userSortOrder, setUserSortOrder] = useState<"asc" | "desc">("desc");
  const [examStats, setExamStats] = useState<any>(null);
  const [topicSearchQuery, setTopicSearchQuery] = useState("");
  const [topicPage, setTopicPage] = useState(1);
  const [topicsPerPage, setTopicsPerPage] = useState(5);
  const [userPage, setUserPage] = useState(1);
  const [usersPerPage, setUsersPerPage] = useState(5);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [authError, setAuthError] = useState<{status: number; message: string} | null>(null);
  
  // CRITICAL FIX: API Health check state
  const [apiStatus, setApiStatus] = useState<'checking' | 'healthy' | 'unhealthy'>('checking');
  const [showBackendError, setShowBackendError] = useState(false);
  const [diagnostics, setDiagnostics] = useState<{canConnect: boolean; corsEnabled: boolean; authWorking: boolean; issues: string[]} | null>(null);
  const [isDiagnosing, setIsDiagnosing] = useState(false);
  
  // CRITICAL FIX: Prevent infinite re-renders
  const dataLoadedRef = useRef(false);
  const fetchInProgressRef = useRef(false);
  const lastFetchTimeRef = useRef<number>(0);
  
  // Exam creation from topic dialog
  const [isCreateExamDialogOpen, setIsCreateExamDialogOpen] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState<any>(null);
  const [topicQuestions, setTopicQuestions] = useState<any[]>([]);
  const [isCreatingExam, setIsCreatingExam] = useState(false);
  const [newExam, setNewExam] = useState({
    exam_title: "",
    description: "",
    password: "",
    total_time: 30,
    category_id: 0,
  });

  // Filter and paginate topics - with calculated question/exam counts
  const filteredTopics = useMemo(() => {
    // Skip calculation if data is not loaded yet
    if (!dataLoadedRef.current || topicsData.length === 0) {
      return [];
    }
    
    let filtered = topicsData.map((topic: any) => {
      // Calculate actual question count from allQuestions data
      const topicId = topic.id || topic.topic_id;
      const topicIdStr = String(topicId);
      const calculatedQuestionCount = allQuestions.filter((q: any) => {
        const qTopicId = q.topic_id ?? q.topic?.id ?? q.topicId;
        return String(qTopicId) === topicIdStr;
      }).length;

      // Calculate actual exam count from allExams data
      const calculatedExamCount = allExams.filter((e: any) => {
        const eTopicId = e.topic_id ?? e.topic?.id;
        return String(eTopicId) === topicIdStr;
      }).length;
      
      return {
        ...topic,
        questions_count: calculatedQuestionCount || topic.questions_count || topic.question_count || 0,
        question_count: calculatedQuestionCount || topic.question_count || topic.questions_count || 0,
        exam_count: calculatedExamCount || topic.exam_count || 0,
      };
    });
    
    // Apply search filter
    if (topicSearchQuery) {
      filtered = filtered.filter(topic =>
        topic.topic_name?.toLowerCase().includes(topicSearchQuery.toLowerCase()) ||
        topic.name?.toLowerCase().includes(topicSearchQuery.toLowerCase())
      );
    }
    
    // Sort by question count (descending) to show top topics first
    filtered = [...filtered].sort((a, b) => {
      const countA = b.questions_count || b.question_count || 0;
      const countB = a.questions_count || a.question_count || 0;
      return countA - countB;
    });
    
    return filtered;
  }, [topicsData, topicSearchQuery, allQuestions, allExams, loading]);

  const paginatedTopics = useMemo(() => {
    const startIndex = (topicPage - 1) * topicsPerPage;
    return filteredTopics.slice(startIndex, startIndex + topicsPerPage);
  }, [filteredTopics, topicPage]);

  const totalTopicPages = Math.ceil(filteredTopics.length / topicsPerPage);

  // Close sidebar on outside click (mobile)
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Fetch dashboard data function (wrapped in useCallback for stable reference)
  const fetchDashboardData = useCallback(async (isPoll = false) => {
    // CRITICAL FIX: Prevent duplicate fetches
    if (fetchInProgressRef.current) {
      if (process.env.NODE_ENV === 'development') {
        console.log('[Dashboard] Fetch already in progress, skipping');
      }
      return;
    }
    
    // CRITICAL FIX: Rate limiting - don't fetch more than once every 5 seconds (unless forced)
    const now = Date.now();
    if (!isPoll && now - lastFetchTimeRef.current < 5000) {
      if (process.env.NODE_ENV === 'development') {
        console.log('[Dashboard] Rate limiting - too soon since last fetch');
      }
      return;
    }
    
    fetchInProgressRef.current = true;
    lastFetchTimeRef.current = now;
    
    try {
      if (!isPoll) setLoading(true);
      else setIsRefreshing(true);
      setError(null);

        // Fetch all data in parallel
        // Note: Some endpoints may return 500 due to database schema issues - handle gracefully
        const [dashboard, stats, detailed, activityData, usersData, examsData, categoriesData, paymentsData, subscriptionsData, quizStatsDataResponse, templatesData] = await Promise.allSettled([
          adminApi.getDashboard().then((data) => ({ data, source: 'dashboard' })).catch((err) => { 
            if (err?.status === 401 || err?.status === 403) throw err;
            return { data: null, source: 'dashboard' };
          }),
          adminApi.getStats().then((data) => ({ data, source: 'stats' })).catch((err) => { 
            if (err?.status === 401 || err?.status === 403) throw err;
            return { data: null, source: 'stats' };
          }),
          adminApi.getDetailedAnalytics().then((data) => ({ data, source: 'detailed' })).catch((err) => { 
            if (err?.status === 401 || err?.status === 403) throw err;
            return { data: null, source: 'detailed' };
          }),
          studentActivityLogApi.getRecent(10).then((data) => ({ data, source: 'activity' })).catch(() => ({ data: [], source: 'activity' })),
          // Use userApi.getAllNoPagination as primary since it's more reliable for fetching all users
          userApi.getAllNoPagination()
            .then((data) => ({ data: Array.isArray(data) ? data : [], source: 'users' }))
            .catch(() => ({ data: [], source: 'users' })),
          examApi.getAllNoPagination()
            .catch((err) => { if (err?.status === 401 || err?.status === 403) throw err; return { data: [], exams: [] }; }),
          categoryApi.getAll().catch((err) => { if (err?.status === 401 || err?.status === 403) throw err; return []; }),
          adminApi.getAllPayments().catch((err) => { if (err?.status === 401 || err?.status === 403) throw err; return []; }),
          adminApi.getAllSubscriptions().catch((err) => { if (err?.status === 401 || err?.status === 403) throw err; return []; }),
          adminApi.getQuizStats().catch((err) => { if (err?.status === 401 || err?.status === 403) throw err; return null; }),
          templateApi.getAll().catch((err) => { if (err?.status === 401 || err?.status === 403) throw err; return []; }),
        ]).then(results => {
          // Filter out rejected promises and extract data
          return results.map((result, index) => {
            if (result.status === 'fulfilled' && result.value) {
              // For subscriptions, extract the actual data from the wrapper
              if (index === 8) { // subscriptions index
                const wrapper = result.value?.data;
                if (wrapper && wrapper.data) return wrapper.data;
                if (wrapper && Array.isArray(wrapper)) return wrapper;
                return wrapper || [];
              }
              return result.value?.data ?? null;
            } else {
              return index === 3 ? [] : null; // activity returns [], others return null
            }
          });
        });

      // Fetch revenue and premium users data (reusing subscriptions from Promise.allSettled)
        const [revenueResponse, premiumUsersResponse, plansResponse] = await Promise.all([
          adminApi.getRevenue().catch((err) => { 
            if (err?.status === 401 || err?.status === 403) {
              setAuthError({ status: err.status, message: err.message || 'Unauthorized' });
              return null;
            }
            return null; 
          }),
          adminApi.getPremiumUsers({ limit: 500 }).catch((err) => { 
            if (err?.status === 401 || err?.status === 403) {
              setAuthError({ status: err.status, message: err.message || 'Unauthorized' });
              return null;
            }
            return null; 
          }),
          planApi.getAdminAll().catch((err) => { 
            if (err?.status === 401 || err?.status === 403) {
              setAuthError({ status: err.status, message: err.message || 'Unauthorized' });
              return null;
            }
            return null; 
          }),
        ]);

        // Handle revenue response with proper extraction
        if (revenueResponse) {
          // Revenue API might return { monthly, yearly, total, by_month } directly
          // or wrapped in { data: { monthly, yearly, total, by_month } }
          const revData = revenueResponse.data || revenueResponse;
          
          if (process.env.NODE_ENV === 'development') {
            console.log('[Dashboard] Raw revenue response:', revenueResponse);
            console.log('[Dashboard] Extracted revenue data:', revData);
          }
          
          if (revData && (typeof revData.monthly === 'number' || typeof revData.yearly === 'number')) {
            const revenueDataToSet = {
              monthly: revData.monthly || 0,
              yearly: revData.yearly || 0,
              total: revData.total || 0,
              by_month: revData.by_month || []
            };
            if (process.env.NODE_ENV === 'development') {
              console.log('[Dashboard] Setting revenue data:', revenueDataToSet);
            }
            setRevenueData(revenueDataToSet);
          } else if (process.env.NODE_ENV === 'development') {
            console.warn('[Dashboard] Revenue data has unexpected structure:', revenueResponse);
          }
        }

        // Handle premium users - may be in data or directly in response
        if (process.env.NODE_ENV === 'development') {
          console.log('[Dashboard] Premium users response:', premiumUsersResponse ? (Array.isArray(premiumUsersResponse) ? `array[${premiumUsersResponse.length}]` : typeof premiumUsersResponse) : 'null');
        }
        if (premiumUsersResponse) {
          if (Array.isArray(premiumUsersResponse)) {
            setPremiumUsers(premiumUsersResponse);
            if (process.env.NODE_ENV === 'development') {
              console.log('[Dashboard] Set premium users from array:', premiumUsersResponse.length);
            }
          } else if (premiumUsersResponse.data && Array.isArray(premiumUsersResponse.data)) {
            setPremiumUsers(premiumUsersResponse.data);
            if (process.env.NODE_ENV === 'development') {
              console.log('[Dashboard] Set premium users from .data:', premiumUsersResponse.data.length);
            }
          } else if (premiumUsersResponse.users && Array.isArray(premiumUsersResponse.users)) {
            setPremiumUsers(premiumUsersResponse.users);
            if (process.env.NODE_ENV === 'development') {
              console.log('[Dashboard] Set premium users from .users:', premiumUsersResponse.users.length);
            }
          } else if (process.env.NODE_ENV === 'development') {
            console.log('[Dashboard] Premium users response structure:', Object.keys(premiumUsersResponse));
          }
        } else {
          // Fallback: filter premium users from all users
          const allPremUsers = allUsers?.filter((u: any) => u.is_premium) || [];
          if (process.env.NODE_ENV === 'development') {
            console.log('[Dashboard] Fallback premium users from allUsers:', allPremUsers.length);
          }
          setPremiumUsers(allPremUsers);
        }

        // Handle plans response with proper type checking
        if (process.env.NODE_ENV === 'development') {
          console.log('[Dashboard] Plans response:', plansResponse ? (Array.isArray(plansResponse) ? `array[${plansResponse.length}]` : typeof plansResponse) : 'null');
        }
        const plansRes = plansResponse as any;
        if (plansRes?.plans && Array.isArray(plansRes.plans)) {
          setSubscriptionPlans(plansRes.plans);
          if (process.env.NODE_ENV === 'development') {
            console.log('[Dashboard] Set plans from .plans:', plansRes.plans.length);
          }
        } else if (plansRes) {
          if (Array.isArray(plansRes)) {
            setSubscriptionPlans(plansRes);
            if (process.env.NODE_ENV === 'development') {
              console.log('[Dashboard] Set plans from array:', plansRes.length);
            }
          } else if (plansRes.data && Array.isArray(plansRes.data)) {
            setSubscriptionPlans(plansRes.data);
            if (process.env.NODE_ENV === 'development') {
              console.log('[Dashboard] Set plans from .data:', plansRes.data.length);
            }
          } else if (plansRes.data && plansRes.data.plans && Array.isArray(plansRes.data.plans)) {
            setSubscriptionPlans(plansRes.data.plans);
            if (process.env.NODE_ENV === 'development') {
              console.log('[Dashboard] Set plans from .data.plans:', plansRes.data.plans.length);
            }
          } else if (process.env.NODE_ENV === 'development') {
            console.log('[Dashboard] Plans response structure:', Object.keys(plansRes));
          }
        } else if (process.env.NODE_ENV === 'development') {
          console.warn("[Dashboard] No plans response received");
        }

        // Fetch questions and topics separately
        // Note: Some endpoints may not exist or return 500 - handle gracefully
        let questionsData: any[] = [];
        let topicsResponse: any = null;
        let examStatistics: any = null;
        
        try {
          const questionsResponse: any = await questionApi.getAll();
          // Handle both direct array and wrapped response
          questionsData = Array.isArray(questionsResponse) ? questionsResponse :
                          (questionsResponse?.data || questionsResponse?.questions || []);
          if (process.env.NODE_ENV === 'development') {
            console.log('[Dashboard] Questions loaded:', questionsData.length);
            // Debug: show first few questions
            if (questionsData.length > 0) {
              console.log('[Dashboard] Sample question:', {
                id: questionsData[0]?.id,
                topic_id: questionsData[0]?.topic_id,
                question_text: questionsData[0]?.question_text?.substring(0, 50)
              });
            }
          }
        } catch (err) {
          console.error('[Dashboard] Failed to load questions:', err);
          questionsData = [];
        }
        
        try {
          // Use the new API endpoint from documentation
          const rawTopicsResponse = await topicApi.getWithManyQuestions(3); // min 3 questions
          // Handle both direct array and wrapped response
          topicsResponse = Array.isArray(rawTopicsResponse) ? rawTopicsResponse :
                          rawTopicsResponse?.data || rawTopicsResponse?.topics || [];
          if (process.env.NODE_ENV === 'development') {
            console.log('[Dashboard] Topics loaded:', topicsResponse.length);
          }
        } catch {
          // Fallback: try to get topics from the regular topics endpoint
          try {
            const fallbackTopics: any = await topicApi.getAll();
            // Handle both direct array and wrapped response
            const topicsArray = Array.isArray(fallbackTopics) ? fallbackTopics :
                               fallbackTopics?.data || fallbackTopics?.topics || [];
            topicsResponse = topicsArray.map((t: any) => ({
              id: t.id,
              topic_id: t.id,
              topic_name: t.topic_name || t.name,
              question_count: t.question_count || t.questions_count || t.total_questions || 0,
              exam_count: t.exam_count || t.exams_count || t.total_exams || 0,
              category_name: t.category?.category_name || 'Uncategorized'
            }));
          } catch {
            topicsResponse = [];
          }
        }
        
        // CRITICAL FIX: Calculate question counts from questions data
        // The API might not return counts, so we calculate them manually
        console.log('[Dashboard] Raw topics:', topicsResponse?.length || 0, 'Raw questions:', questionsData?.length || 0);
        
        // Extract exams array from the response wrapper (use already extracted exams array if available)
        const availableExams = extractArray(examsData) || (examsData?.exams || []);
        
        if (Array.isArray(topicsResponse) && topicsResponse.length > 0) {
          topicsResponse = topicsResponse.map((topic: any) => {
            const topicId = topic.id || topic.topic_id;
            const topicIdStr = String(topicId);
            
            let questionCount = 0;
            
            // If we have questions data, calculate count
            if (Array.isArray(questionsData) && questionsData.length > 0) {
              questionCount = questionsData.filter((q: any) => {
                const qTopicId = q.topic_id || q.topic?.id || q.topicId;
                return String(qTopicId) === topicIdStr;
              }).length;
            }
            
            // If calculated count is 0, try to use the API-provided count from the topic
            if (questionCount === 0) {
              questionCount = topic.questions_count || topic.question_count || topic.total_questions || topic.questions?.length || 0;
            }
            
            // Count exams for this topic
            let examCount = topic.exam_count || topic.exams_count || topic.total_exams || topic.exams?.length || 0;
            if (examCount === 0 && availableExams.length > 0) {
              examCount = availableExams.filter((e: any) => {
                const examTopicId = e.topic_id || e.topic?.id;
                return String(examTopicId) === topicIdStr;
              }).length;
            }
            
            // Debug logging only in development
            if (process.env.NODE_ENV === 'development' && questionCount > 0) {
              console.log(`[Dashboard] Topic "${topic.topic_name || topic.name}" (ID: ${topicId}): ${questionCount} questions, ${examCount} exams`);
            }
            
            return {
              ...topic,
              questions_count: questionCount,
              question_count: questionCount,
              total_questions: questionCount,
              exam_count: examCount,
              total_exams: examCount,
            };
          });
          
          // Only log summary in development
          if (process.env.NODE_ENV === 'development') {
            const summary = topicsResponse.slice(0, 5).map((t: any) => ({
              name: t.topic_name || t.name,
              questions: t.questions_count,
              exams: t.exam_count
            }));
            console.log('[Dashboard] Top 5 topics:', summary);
          }
        }
        
        // Note: examStatistics requires an exam ID - skip for now
        examStatistics = null;

        // Fetch real category distribution data from backend
        let categoryDistributionResponse;
        try {
          categoryDistributionResponse = await categoryApi.getWithTopicsQuestions();
        } catch (categoryError: any) {
          const basicCategories = Array.isArray(categoriesData) && categoriesData.length > 0 
            ? categoriesData 
            : [];
          
          categoryDistributionResponse = basicCategories.map((cat: any) => ({
            id: cat.id,
            name: cat.name || cat.category_name,
            exam_count: (Array.isArray(examsData) ? examsData : []).filter((e: any) => e.category_id === cat.id).length,
            question_count: 0,
          }));
        }
        
        const categoryDistribution = Array.isArray(categoryDistributionResponse) 
          ? categoryDistributionResponse 
          : [];
        
        setCategoryDistribution(categoryDistribution);

        const getData = (response: any) => {
          if (!response) return null;
          return (response as any).success === true ? (response as any).data : response;
        };

        setDashboardData(getData(dashboard));
        if (stats) setStatsData(getData(stats));
        if (detailed) setDetailedAnalytics(getData(detailed));
        setRecentActivity((activityData || []) as any);
        
        // Extract arrays with better fallbacks - handle multiple API response formats
        const usersArr = extractArray(usersData) || 
                        (usersData?.data ? extractArray(usersData.data) : []) ||
                        (usersData?.users || []) ||
                        (Array.isArray(usersData) ? usersData : []);
        
        const examsArr = extractArray(examsData) || 
                        (examsData?.exams || []) ||
                        (Array.isArray(examsData) ? examsData : []);
        const categoriesArr = extractArray(categoriesData) || 
                            (categoriesData?.categories || []) ||
                            (categoriesData?.data || []) ||
                            (Array.isArray(categoriesData) ? categoriesData : []);
        const questionsArr = extractArray(questionsData) ||
                            (Array.isArray(questionsData) ? questionsData : []);
        const paymentsArr = extractArray(paymentsData) ||
                           (paymentsData?.payments || []) ||
                           (Array.isArray(paymentsData) ? paymentsData : []);
        const subscriptionsArr = extractArray(subscriptionsData) ||
                               (subscriptionsData?.subscriptions || []) ||
                               (subscriptionsData?.data || []) ||
                               (Array.isArray(subscriptionsData) ? subscriptionsData : []);
        const quizStatsData = quizStatsDataResponse;
        const templatesArr = extractArray(templatesData) ||
                            (templatesData?.templates || []) ||
                            (Array.isArray(templatesData) ? templatesData : []);
        
        setTemplates(templatesArr);
        
        // CRITICAL: Only update arrays if we have data to prevent state resets
        if (usersArr.length > 0) {
          setAllUsers(usersArr);
        }
        if (examsArr.length > 0) {
          setAllExams(examsArr);
        }
        
        // Warn if users or exams couldn't be loaded
        const hasDataIssues = usersArr.length === 0 || examsArr.length === 0 || questionsArr.length === 0;
        
        if (categoriesArr.length > 0) {
          setAllCategories(categoriesArr);
        }
        // Only update questions if we have data
        if (questionsArr.length > 0) {
          setAllQuestions(prev => prev.length > 0 ? prev : questionsArr);
        }
        setPayments(paymentsArr);
        setSubscriptions(subscriptionsArr);
        
        if (topicsResponse) {
          const topicsArr = Array.isArray(topicsResponse) ? topicsResponse : (topicsResponse as any)?.data || [];
          // CRITICAL: Only update topics if we have data
          if (topicsArr.length > 0) {
            setAllTopics(prev => prev.length > 0 ? prev : topicsArr);
            setTopicsData(prev => prev.length > 0 ? prev : topicsArr);
          }
        }

        if (quizStatsData) {
          setQuizStats(quizStatsData);
        }

        // Debug logging for data loading (only in development)
        if (process.env.NODE_ENV === 'development') {
          console.log('[Dashboard] Raw API responses:', {
            usersData: usersData ? (Array.isArray(usersData) ? 'array' : typeof usersData) : 'null',
            usersDataSample: usersData?.[0] || usersData?.data?.[0] || usersData?.users?.[0],
            examsData: examsData ? (Array.isArray(examsData) ? 'array' : typeof examsData) : 'null',
            questionsData: questionsData ? (Array.isArray(questionsData) ? 'array' : typeof questionsData) : 'null',
            subscriptionsData: subscriptionsData ? (Array.isArray(subscriptionsData) ? 'array' : typeof subscriptionsData) : 'null',
          });
          console.log('[Dashboard] Extracted arrays:', {
            users: usersArr.length,
            exams: examsArr.length,
            categories: categoriesArr.length,
            questions: questionsArr.length,
            premiumUsers: premiumUsers.length,
            hasRevenue: !!revenueResponse
          });
        }

        setLastUpdated(new Date());
        
        // Mark data as loaded to prevent recalculation loops
        dataLoadedRef.current = true;
        
      } catch (err: any) {
        if (!isPoll) setError(err.message || "Failed to load dashboard data");
      } finally {
        setLoading(false);
        setIsRefreshing(false);
        fetchInProgressRef.current = false; // Reset fetch lock
      }
    }, []); // Empty deps since setState functions are stable and we read no state values

  // CRITICAL FIX: Check API health before fetching data
  useEffect(() => {
    const initDashboard = async () => {
      // First check API health
      const health = await checkAPIHealth("/api/health", 5000);
      
      // Treat 401/403 as healthy (server is up, just needs auth)
      // Also try to load data even if health check returns 500 (some endpoints may still work)
      const isHealthy = health.healthy || health.status === 401 || health.status === 403 || health.status === 500;
      
      if (!isHealthy && !health.status) {
        // Only show backend error if we can't connect at all (no status)
        setApiStatus('unhealthy');
        setShowBackendError(true);
        setLoading(false);
        return;
      }
      
      setApiStatus('healthy');
      setShowBackendError(false);
      await fetchDashboardData();
    };
    
    initDashboard();
  }, []);

  // Polling effect for data refresh
  // CRITICAL FIX: Use ref to avoid dependency array issues
  const fetchDashboardDataRef = useRef(fetchDashboardData);
  fetchDashboardDataRef.current = fetchDashboardData;
  
  useEffect(() => {
    if (apiStatus !== 'healthy') return;
    
    // Set up polling every 60 seconds
    const pollInterval = setInterval(() => {
      fetchDashboardDataRef.current(true);
    }, 60000);

    return () => clearInterval(pollInterval);
  }, [apiStatus]); // Removed fetchDashboardData from deps to prevent re-renders

  // Handle creating exam from topic
  const handleCreateExamFromTopic = async (topic: any) => {
    try {
      setSelectedTopic(topic);
      setIsCreatingExam(true);
      
      // Fetch questions for this topic using the new API endpoint
      const topicId = topic.id || topic.topic_id;
      let questionsList: any[] = [];
      
      try {
        // Try the new public endpoint first
        const questionsData = await topicApi.getQuestionsPublic(topicId);
        questionsList = questionsData?.data?.questions || questionsData?.questions || questionsData?.data || [];
      } catch {
        // Fallback to admin endpoint
        const questions = await topicApi.getQuestions(topicId);
        questionsList = questions?.questions || questions?.data || questions || [];
      }
      
      setTopicQuestions(questionsList);
      
      // Pre-fill exam data
      setNewExam({
        exam_title: `${topic.topic_name || topic.name} Exam`,
        description: `Exam created from topic: ${topic.topic_name || topic.name} (${questionsList.length} questions)`,
        password: "",
        total_time: 30,
        category_id: topic.category?.id || topic.category_id || 0,
      });
      
      setIsCreateExamDialogOpen(true);
    } catch {
      toast.error("Failed to load questions for this topic");
    } finally {
      setIsCreatingExam(false);
    }
  };

  // Handle exam creation submit
  const handleCreateExamSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTopic) return;

    try {
      setIsCreatingExam(true);
      
      const topicId = selectedTopic.id || selectedTopic.topic_id;
      
      // Use the new createFromTopic API
      const examData = {
        topic_id: topicId,
        exam_title: newExam.exam_title,
        total_time: newExam.total_time,
        description: newExam.description,
        exam_type: "practice",
        category_id: newExam.category_id || undefined,
      };

      const res = await examApi.createFromTopic(examData);
      
      const createdExam = res?.data?.exam || res?.exam || res;
      const questionsCount = res?.data?.questions_count || topicQuestions.length;
      
      toast.success(`Exam "${newExam.exam_title}" created with ${questionsCount} questions from topic!`);
      
      setIsCreateExamDialogOpen(false);
      
      // Navigate to the new exam
      if (createdExam?.id) {
        router.push(`/admin/exams/${createdExam.id}/questions`);
      }
    } catch {
      toast.error("Failed to create exam. Please try again.");
    } finally {
      setIsCreatingExam(false);
    }
  };

  // Calculate user growth data for chart from real database data
  const calculateUserGrowthData = (): ChartData[] => {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();

    const last6Months: string[] = [];
    const monthYearPairs: Array<{month: string, year: number, monthIndex: number}> = [];
    
    for (let i = 5; i >= 0; i--) {
      const monthIndex = (currentMonth - i + 12) % 12;
      const year = currentMonth - i < 0 ? currentYear - 1 : currentYear;
      last6Months.push(months[monthIndex]);
      monthYearPairs.push({
        month: months[monthIndex],
        year: year,
        monthIndex: monthIndex
      });
    }

    // Initialize result with real data structure
    const result: ChartData[] = last6Months.map((month, i) => ({
      month,
      students: 0,
      engagement: 0,
      newRegistrations: 0,
      activeUsers: new Set<number>()
    }));

    // Process user registration data from database
    if (users && users.length > 0) {
      users.forEach((user: any) => {
        const createdAt = user.created_at;
        if (!createdAt) return;
        
        const userDate = new Date(createdAt);
        const userMonth = months[userDate.getMonth()];
        const userYear = userDate.getFullYear();
        
        // Find the corresponding month in our 6-month window
        const monthData = monthYearPairs.find(mp => 
          mp.month === userMonth && mp.year === userYear
        );
        
        if (monthData) {
          const index = last6Months.indexOf(monthData.month);
          if (index !== -1) {
            result[index].students++;
            result[index].newRegistrations++;
          }
        }
      });
    }

    // Process engagement data from activity logs
    if (recentActivity && recentActivity.length > 0) {
      recentActivity.forEach((activity: any) => {
        const activityDate = new Date(activity.created_at);
        const activityMonth = months[activityDate.getMonth()];
        const activityYear = activityDate.getFullYear();
        
        // Find the corresponding month in our 6-month window
        const monthData = monthYearPairs.find(mp => 
          mp.month === activityMonth && mp.year === activityYear
        );
        
        if (monthData) {
          const index = last6Months.indexOf(monthData.month);
          if (index !== -1 && activity.student_id && result[index].activeUsers) {
            // Track unique active users per month
            result[index].activeUsers!.add(activity.student_id);
          }
        }
      });

      // Convert Set to count for engagement
      result.forEach((monthData, index) => {
        result[index] = {
          ...result[index],
          engagement: result[index].activeUsers!.size
        };
        // Remove activeUsers property
        const { activeUsers, ...rest } = result[index];
        result[index] = rest;
      });
    }

    // No estimation - engagement stays 0 if no real activity data

    return result;
  };

  // Get stats values from API data only - prioritizing dashboardData totals
  // With safety checks for undefined arrays
  const totalStudents = dashboardData?.active_students ?? (allUsers || []).filter((u: any) => u.role === "student").length;
  const totalExams = dashboardData?.total_exams ?? (allExams || []).length;
  const activeExams = (allExams || []).filter((e: any) => e.is_active === true || e.is_active === 1 || e.is_active === '1').length;
  const totalCategories = dashboardData?.total_categories ?? (allCategories || []).length;
  
  const studentGrowth = statsData?.total_users?.percentage ?? 0; 
  const activeExamGrowth = statsData?.active_exams?.percentage ?? 0;
  
  const totalTeachers = (allUsers || []).filter((u: any) => u.role === "teacher").length;
  const totalQuestions = dashboardData?.total_questions ?? (allQuestions || []).length;
  const totalTopics = (allTopics || []).length;
  const activeQuestions = (allQuestions || []).filter((q: any) => q.status === "approved" || q.approved === true).length;
  const pendingQuestions = dashboardData?.pending_questions ?? (allQuestions || []).filter((q: any) => q.status === "pending").length;
  const activeCategories = (allCategories || []).filter((c: any) => c.is_active === true || c.is_active === 1).length;

  // Revenue calculations from subscription plans - memoized for performance
  const { monthlyRevenue, yearlyRevenue } = useMemo(() => {
    // Get premium users with their subscriptions
    const premiumUsersList = premiumUsers?.length > 0 ? premiumUsers : allUsers?.filter((u: any) => u.is_premium) || [];
    
    // Calculate monthly revenue based on subscription plans
    const monthlyRev = premiumUsersList.reduce((sum: number, user: any) => {
      const userPlanId = String(user.subscription_plan_id ?? user.plan_id ?? user.plan?.id ?? '');
      const userPlan = subscriptionPlans.find((plan: any) => String(plan.id) === userPlanId);

      if (userPlan && typeof userPlan.price === 'number' && userPlan.price > 0) {
        // Calculate monthly price with safety checks
        const durationDays = Math.max(1, userPlan.duration_days || 30); // Ensure at least 1 day
        const monthlyPrice = (userPlan.price / durationDays) * 30;
        return sum + monthlyPrice;
      }

      return sum;
    }, 0);
    
    return {
      monthlyRevenue: Math.round(monthlyRev * 100) / 100,
      yearlyRevenue: Math.round(monthlyRev * 12 * 100) / 100
    };
  }, [premiumUsers, allUsers, subscriptionPlans]);

  // Use real category distribution from backend endpoint; show error if API fails
  const getCategoryStats = () => {
    if (categoryDistribution && categoryDistribution.length > 0) {
      return categoryDistribution.map((cat: any) => ({
        id: cat.id,
        name: cat.category_name || cat.name,
        exam_count: cat.exam_count || cat.exams_count || 0,
        question_count: cat.question_count || 0,
        topic_count: cat.topic_count || 0,
        exams: cat.exams || [],
      }));
    }
    return [];
  };

  const categoryStats = getCategoryStats();

  // Handle empty state
  const hasRealData = categoryStats?.length > 0 || (detailedAnalytics?.categories && detailedAnalytics.categories?.length > 0);

  // Get attempts from API data only
  const currentAttempts = detailedAnalytics?.attempts?.[attemptPeriod] ?? 0;

  // Activity Data from API only
  const displayActivities = recentActivity;

  // Chart Data from API only
  // Questions by Category data for Bar Chart
  const categoryQuestionsData = useMemo(() => {
    return allCategories.slice(0, 6).map((cat: any) => {
      // Calculate actual question count for this category
      const catIdStr = String(cat.id);
      const questionCount = allQuestions.filter((q: any) => {
        const qTopicId = String(q.topic_id ?? q.topic?.id ?? '');
        const questionTopic = allTopics.find((t: any) => {
          const tId = String(t.id ?? t.topic_id ?? '');
          return tId === qTopicId;
        });
        const topicCatId = String(questionTopic?.category_id ?? questionTopic?.category?.id ?? '');
        return questionTopic && topicCatId === catIdStr;
      }).length;

      return {
        name: cat.category_name || cat.name || 'Unknown',
        questions: questionCount,
      };
    });
  }, [allCategories, allQuestions, allTopics]);

  // Revenue data for Line Chart - from API only
  const revenueChartData = useMemo(() => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
    const currentMonth = new Date().getMonth();
    const last6Months = [];
    for (let i = 5; i >= 0; i--) {
      const monthIndex = (currentMonth - i + 12) % 12;
      last6Months.push(months[monthIndex]);
    }
    // Show 0 for past months when no historical data available
    return last6Months.map((month, index) => ({
      month,
      revenue: index === currentMonth ? (revenueData?.monthly ?? monthlyRevenue) : 0,
    }));
  }, [revenueData, monthlyRevenue]);

  // User distribution data for Pie Chart - from API only
  const userDistributionData = useMemo(() => {
    const students = allUsers.filter((u: any) => u.role === 'student').length;
    const teachers = allUsers.filter((u: any) => u.role === 'teacher').length;
    const admins = allUsers.filter((u: any) => u.role === 'admin').length;
    const encoders = allUsers.filter((u: any) => u.role === 'encoder').length;
    
    const data = [];
    if (students > 0) data.push({ name: 'Students', value: students, color: '#4F46E5' });
    if (teachers > 0) data.push({ name: 'Teachers', value: teachers, color: '#8B5CF6' });
    if (admins > 0) data.push({ name: 'Admins', value: admins, color: '#06B6D4' });
    if (encoders > 0) data.push({ name: 'Encoders', value: encoders, color: '#10B981' });
    
    return data.length > 0 ? data : [{ name: 'No Data', value: 0, color: '#9CA3AF' }];
  }, [allUsers]);

  // Filtered and sorted users for the table
  const filteredUsers = useMemo(() => {
    let result = [...(allUsers || [])];
    
    // Apply search filter
    if (userSearchQuery) {
      const query = userSearchQuery.toLowerCase();
      result = result.filter((u: any) => 
        u.name?.toLowerCase().includes(query) ||
        u.email?.toLowerCase().includes(query)
      );
    }
    
    // Apply role filter
    if (userRoleFilter !== "all") {
      result = result.filter((u: any) => u.role === userRoleFilter);
    }
    
    // Apply sorting
    result.sort((a: any, b: any) => {
      let aVal = a[userSortBy];
      let bVal = b[userSortBy];
      
      if (userSortBy === "created_at") {
        aVal = new Date(aVal || 0).getTime();
        bVal = new Date(bVal || 0).getTime();
      } else {
        aVal = (aVal || "").toString().toLowerCase();
        bVal = (bVal || "").toString().toLowerCase();
      }
      
      if (userSortOrder === "asc") {
        return aVal > bVal ? 1 : -1;
      } else {
        return aVal < bVal ? 1 : -1;
      }
    });
    
    return result;
  }, [allUsers, userSearchQuery, userRoleFilter, userSortBy, userSortOrder]);

  // Paginated users for table display (5 per page)
  const paginatedUsers = useMemo(() => {
    const startIndex = (userPage - 1) * usersPerPage;
    return filteredUsers.slice(startIndex, startIndex + usersPerPage);
  }, [filteredUsers, userPage, usersPerPage]);

  const totalUserPages = Math.ceil(filteredUsers.length / usersPerPage);

  // User role badge helper
  const getRoleBadge = (role: string) => {
    const roleConfig: Record<string, { bg: string; text: string; label: string }> = {
      admin: { bg: "bg-red-100", text: "text-red-700", label: "Admin" },
      teacher: { bg: "bg-purple-100", text: "text-purple-700", label: "Teacher" },
      encoder: { bg: "bg-blue-100", text: "text-blue-700", label: "Encoder" },
      student: { bg: "bg-green-100", text: "text-green-700", label: "Student" },
    };
    const config = roleConfig[role] || { bg: "bg-gray-100", text: "text-gray-700", label: role };
    return (
      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${config.bg} ${config.text}`}>
        {config.label}
      </span>
    );
  };

  // CRITICAL FIX: Show backend down error if API is unavailable
  if (showBackendError) {
    return (
      <BackendDownError 
        onRetry={async () => {
          setShowBackendError(false);
          setApiStatus('checking');
          const health = await checkAPIHealth("/api/health", 5000);
          // Treat 401/403/500 as healthy - server is up but may have issues
          const isHealthy = health.healthy || health.status === 401 || health.status === 403 || health.status === 500;
          if (!isHealthy && !health.status) {
            // Only show error if no response at all
            setApiStatus('unhealthy');
            setShowBackendError(true);
          } else {
            setApiStatus('healthy');
            setShowBackendError(false);
            await fetchDashboardData();
          }
        }}
        onGoHome={() => router.push("/")}
        error={error || undefined}
        isDiagnosing={isDiagnosing}
        diagnostics={diagnostics || undefined}
      />
    );
  }

  // CRITICAL FIX: Show skeleton loader while checking API health or loading data
  if (apiStatus === 'checking' || (loading && !dashboardData)) {
    return <DashboardSkeleton />;
  }

  // Check if we have data issues to show warning
  const hasEmptyData = allUsers?.length === 0 || allExams?.length === 0 || allQuestions?.length === 0;
  const hasApiErrors = error !== null;
  
  // Check if this is an authentication issue - ONLY when 401/403 was received
  // Don't show auth warning for 500 server errors or empty data
  const errorMsg = typeof error === 'string' ? error : '';
  const isAuthIssue = authError !== null || 
    errorMsg.includes('401') || errorMsg.includes('403');

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-12">
      {/* Page Header - Clean & Simple */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Admin Overview</h1>
          <p className="text-slate-500">Monitor real-time student performance and platform health metrics.</p>
        </div>
        <div className="flex items-center gap-2 text-xs font-medium text-slate-400 bg-slate-50 px-3 py-1.5 rounded-full border border-slate-100">
          <div className={`h-2 w-2 rounded-full ${isRefreshing ? 'bg-blue-400 animate-pulse' : 'bg-emerald-400'}`} />
          Last updated: {lastUpdated.toLocaleTimeString()}
        </div>
      </div>

      {/* Authentication Warning Banner */}
      {isAuthIssue && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
            <span className="text-amber-600 text-lg">🔒</span>
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-amber-900">Authentication Required</h3>
            <p className="text-sm text-amber-700">
              {authError 
                ? `Server returned ${authError.status}. Please log in to access the dashboard.`
                : "Please log in to view dashboard data. The API requires a valid authentication token."}
            </p>
          </div>
          <Button 
            variant="outline" 
            className="border-amber-300 text-amber-700 hover:bg-amber-100"
            onClick={() => router.push('/login')}
          >
            Log In
          </Button>
        </div>
      )}

      {/* Server Error Warning Banner - Show for 500 errors */}
      {(hasApiErrors && !isAuthIssue) && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-red-800">Backend Server Error</h3>
            <p className="text-sm text-red-700 mt-1">
              The backend server is experiencing issues (database error). 
              Some dashboard data may not load correctly.
            </p>
          </div>
          <Button 
            variant="outline" 
            size="sm"
            className="border-red-300 text-red-700 hover:bg-red-100"
            onClick={() => window.location.reload()}
          >
            <RefreshCw className="h-4 w-4 mr-1" />
            Retry
          </Button>
        </div>
      )}

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <KPICard
          title="Total Students"
          value={Number(totalStudents || 0).toLocaleString()}
          change={studentGrowth}
          icon={Users}
          gradient="bg-gradient-to-br from-[#4F46E5] to-[#7C3AED]"
          onClick={() => router.push('/admin/users')}
        />
        <KPICard
          title="Total Teachers"
          value={Number(totalTeachers || 0).toLocaleString()}
          icon={BookOpen}
          gradient="bg-gradient-to-br from-[#8B5CF6] to-[#A855F7]"
          onClick={() => router.push('/admin/users')}
        />
        <KPICard
          title="Exam Categories"
          value={Number(totalCategories || 0).toLocaleString()}
          icon={Activity}
          gradient="bg-gradient-to-br from-[#F59E0B] to-[#D97706]"
          onClick={() => router.push('/admin/categories')}
        />
        <KPICard
          title="Topics"
          value={Number(totalTopics || 0).toLocaleString()}
          icon={Layers}
          gradient="bg-gradient-to-br from-[#06B6D4] to-[#0891B2]"
          onClick={() => {
            const topicsSection = document.getElementById('topics-overview');
            if (topicsSection) {
              topicsSection.scrollIntoView({ behavior: 'smooth' });
            }
          }}
        />
        <KPICard
          title="Monthly Revenue"
          value={`${Number(revenueData?.monthly || monthlyRevenue || 0).toLocaleString()} ETB`}
          icon={TrendingUp}
          gradient="bg-gradient-to-br from-[#22C55E] to-[#16A34A]"
          onClick={() => router.push('/admin/revenue')}
        />
        <KPICard
          title="Yearly Revenue"
          value={`${Number(revenueData?.yearly || yearlyRevenue || 0).toLocaleString()} ETB`}
          icon={Award}
          gradient="bg-gradient-to-br from-[#10B981] to-[#059669]"
          onClick={() => router.push('/admin/revenue')}
        />
      </div>

      {/* Second Row - Attempts and More Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card 
          className="rounded-xl border-0 shadow-sm bg-white p-4 cursor-pointer hover:shadow-lg hover:scale-[1.02] transition-all duration-300"
          onClick={() => router.push('/admin/exam-attempts')}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Exam Attempts ({attemptPeriod})</p>
              <p className="text-2xl font-bold text-slate-900">{Number(currentAttempts || 0).toLocaleString()}</p>
            </div>
            <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center">
              <Target className="h-5 w-5 text-blue-600" />
            </div>
          </div>
        </Card>
        <Card 
          className="rounded-xl border-0 shadow-sm bg-white p-4 cursor-pointer hover:shadow-lg hover:scale-[1.02] transition-all duration-300"
          onClick={() => router.push('/admin/exams')}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">All Exams</p>
              <p className="text-2xl font-bold text-slate-900">{Number(totalExams || 0).toLocaleString()}</p>
            </div>
            <div className="h-10 w-10 rounded-full bg-pink-100 flex items-center justify-center">
              <FileText className="h-5 w-5 text-pink-600" />
            </div>
          </div>
        </Card>
        <Card 
          className="rounded-xl border-0 shadow-sm bg-white p-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Recent Activities</p>
              <p className="text-2xl font-bold text-slate-900">{(recentActivity?.length || 0).toLocaleString()}</p>
            </div>
            <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
              <TrendingUp className="h-5 w-5 text-green-600" />
            </div>
          </div>
        </Card>
        <Card 
          className="rounded-xl border-0 shadow-sm bg-white p-4 cursor-pointer hover:shadow-lg hover:scale-[1.02] transition-all duration-300"
          onClick={() => router.push('/admin/users')}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Users</p>
              <p className="text-2xl font-bold text-slate-900">{(allUsers?.length || 0).toLocaleString()}</p>
            </div>
            <div className="h-10 w-10 rounded-full bg-purple-100 flex items-center justify-center">
              <Users className="h-5 w-5 text-purple-600" />
            </div>
          </div>
        </Card>
      </div>

      {/* Analytics Tabs / Toggles */}
      <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-lg w-fit">
        {(['daily', 'weekly', 'monthly', 'lifetime'] as const).map((period) => (
          <Button
            key={period}
            variant={attemptPeriod === period ? "secondary" : "ghost"}
            size="sm"
            className={`capitalize text-xs font-semibold h-8 ${attemptPeriod === period ? 'bg-white shadow-sm' : 'text-slate-500'}`}
            onClick={() => setAttemptPeriod(period)}
          >
            {period}
          </Button>
        ))}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-12 rounded-xl border-0 shadow-sm overflow-hidden bg-white">
          <CardHeader className="pb-2 border-b border-slate-50 bg-slate-50/30">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold text-slate-900">Student Acquisition & Engagement</CardTitle>
                <p className="text-xs text-slate-500">Growth analysis for the last 6 months</p>
              </div>
              <Badge variant="outline" className="text-primary border-primary/20 bg-primary/5">
                Live Data
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={calculateUserGrowthData()}>
                  <defs>
                    <linearGradient id="colorStudents" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.15} />
                      <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colorEngagement" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.15} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} axisLine={false} tickLine={false} dy={10} />
                  <YAxis stroke="#94a3b8" fontSize={11} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)" }}
                    formatter={(value: any, name: string) => [
                      value,
                      name === 'students' ? 'New Registrations' : 'Active Users'
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="students"
                    stroke="#4F46E5"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#colorStudents)"
                    activeDot={{ r: 6, strokeWidth: 0 }}
                    name="students"
                  />
                  <Area
                    type="monotone"
                    dataKey="engagement"
                    stroke="#10B981"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#colorEngagement)"
                    activeDot={{ r: 6, strokeWidth: 0 }}
                    name="engagement"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            {/* Legend */}
            <div className="flex justify-center gap-6 mt-4">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-[#4F46E5]" />
                <span className="text-xs font-medium text-slate-600">New Registrations</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-[#10B981]" />
                <span className="text-xs font-medium text-slate-600">Active Users</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Subscription Plans Overview */}
      {subscriptionPlans.length > 0 && (
        <Card className="rounded-xl border-0 shadow-sm bg-white">
          <CardHeader className="border-b border-slate-50 bg-slate-50/30 py-4">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg font-bold text-slate-900">Subscription Plans</CardTitle>
                <p className="text-xs text-slate-500">Available subscription tiers and pricing</p>
              </div>
              <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                {subscriptionPlans.length} Plans
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase tracking-wider">Plan Name</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase tracking-wider">Status</th>
                    <th className="text-right px-4 py-3 text-xs font-semibold text-slate-600 uppercase tracking-wider">Price</th>
                    <th className="text-right px-4 py-3 text-xs font-semibold text-slate-600 uppercase tracking-wider">Duration</th>
                    <th className="text-center px-4 py-3 text-xs font-semibold text-slate-600 uppercase tracking-wider">Subscribers</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase tracking-wider">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subscriptionPlans.map((plan: any) => {
                    const planId = String(plan.id);
                    // Count subscriptions with loose type matching (handle both string and number IDs)
                    const subs = subscriptions?.filter((s: any) => {
                      const subPlanId = s.plan_id ?? s.plan?.id ?? s.subscription_plan_id ?? '';
                      return String(subPlanId) === planId;
                    }).length || 0;
                    // Count premium users with the same plan
                    const premUsers = premiumUsers?.filter((u: any) => {
                      const userPlanId = u.subscription_plan_id ?? u.plan_id ?? u.plan?.id ?? '';
                      return String(userPlanId) === planId;
                    }).length || 0;
                      const totalSubs = subs + premUsers;
                      // FIXED: For yearly billing at 200 ETB, show yearly revenue instead of monthly
                      const yearlyRevenue = plan.is_premium ? (totalSubs * (plan.price || 200)) : 0;
                    
                    return (
                      <tr key={plan.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900">{plan.name}</span>
                            {plan.features && Array.isArray(plan.features) && plan.features.length > 0 && (
                              <Badge variant="outline" className="text-xs bg-slate-100 text-slate-600">
                                {plan.features.length} features
                              </Badge>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          {plan.is_active ? (
                            <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs">
                              Active
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="bg-slate-100 text-slate-600 border-slate-200 text-xs">
                              Inactive
                            </Badge>
                          )}
                        </td>
                        <td className="px-4 py-4 text-right">
                          <span className="text-lg font-bold text-[#594fb6]">{Number(plan.price || 0).toFixed(0)} ETB</span>
                          <span className="text-xs text-slate-500">/year</span>
                        </td>
                        <td className="px-4 py-4 text-right text-sm text-slate-600">
                          {plan.duration_days || 365} days
                        </td>
                        <td className="px-4 py-4 text-center">
                          <div className="flex flex-col items-center">
                            <span className={`text-lg font-bold ${totalSubs > 0 ? 'text-primary' : 'text-slate-400'}`}>
                              {totalSubs}
                            </span>
                            {totalSubs > 0 && plan.is_premium && (
                              <span className="text-xs text-emerald-600">
                                {yearlyRevenue.toFixed(0)} ETB/year
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <p className="text-xs text-slate-500 max-w-xs truncate">
                            {plan.description || 'No description'}
                          </p>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Topics Overview Section */}
      <Card id="topics-overview" className="rounded-xl border-0 shadow-sm overflow-hidden bg-white">
        <CardHeader className="border-b border-slate-50 bg-slate-50/30 py-4">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base font-bold text-slate-900">Topics Overview</CardTitle>
              <p className="text-xs text-slate-500">Top topics with question counts</p>
            </div>
            {filteredTopics.length > topicsPerPage && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setTopicPage(1);
                  setTopicsPerPage(1000);
                }}
                className="text-xs"
              >
                View All {filteredTopics.length} Topics
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-4">
          {/* Search */}
          <div className="mb-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search topics by name..."
                value={topicSearchQuery}
                onChange={(e) => {
                  setTopicSearchQuery(e.target.value);
                  setTopicPage(1);
                }}
                className="pl-10"
              />
            </div>
          </div>
            
            {/* Topics Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50/20 text-[10px] font-bold uppercase tracking-widest text-slate-400 border-b border-slate-50">
                    <th className="py-3 px-4">Topic Name</th>
                    <th className="py-3 px-4 text-center">Questions</th>
                    <th className="py-3 px-4 text-center">Exams</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {paginatedTopics.length > 0 ? (
                    paginatedTopics.map((topic: any) => {
                      // Try multiple field names for question count
                      const questionCount = topic.questions_count || 
                                           topic.question_count || 
                                           topic.questions?.length || 
                                           topic.question?.length || 
                                           topic.total_questions || 
                                           0;
                      
                      // Try multiple field names for exam count
                      const examCount = topic.exam_count || 
                                       topic.exams_count || 
                                       topic.exams?.length || 
                                       topic.total_exams || 
                                       0;
                      
                      return (
                      <tr key={topic.id || topic.topic_id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="py-3 px-4 text-sm font-bold text-slate-700">{topic.topic_name || topic.name || 'Unnamed Topic'}</td>
                        <td className="py-3 px-4 text-sm text-slate-600 font-medium text-center">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${questionCount > 0 ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-600'}`}>
                            {questionCount}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-sm text-slate-600 font-medium text-center">{examCount}</td>
                        <td className="py-3 px-4 text-right">
                          {questionCount >= 3 && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleCreateExamFromTopic(topic)}
                              disabled={isCreatingExam}
                              className="h-8 text-xs border-indigo-200 text-indigo-600 hover:bg-indigo-50"
                            >
                              {isCreatingExam && selectedTopic?.id === topic.id ? (
                                <Loader2 className="h-3 w-3 animate-spin mr-1" />
                              ) : (
                                <Plus className="h-3 w-3 mr-1" />
                              )}
                              Create Exam
                            </Button>
                          )}
                        </td>
                      </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-sm text-slate-500">
                        No topics found
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalTopicPages > 1 && (
              <div className="flex items-center justify-between mt-4">
                <div className="text-xs text-slate-500">
                  Showing {((topicPage - 1) * topicsPerPage) + 1} to {Math.min(topicPage * topicsPerPage, filteredTopics.length)} of {filteredTopics.length} topics
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setTopicPage(p => Math.max(1, p - 1))}
                    disabled={topicPage === 1}
                    className="h-8"
                  >
                    <ChevronDown className="h-4 w-4 rotate-90" />
                  </Button>
                  <span className="text-sm font-medium text-slate-700">
                    {topicPage} / {totalTopicPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setTopicPage(p => Math.min(totalTopicPages, p + 1))}
                    disabled={topicPage === totalTopicPages}
                    className="h-8"
                  >
                    <ChevronDown className="h-4 w-4 -rotate-90" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

      {/* Visualizations Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Questions by Category - Bar Chart */}
        <Card className="rounded-xl border-0 shadow-sm bg-white">
          <CardHeader className="pb-2 border-b border-slate-50 bg-slate-50/30">
            <CardTitle className="text-base font-bold text-slate-900">Questions by Category</CardTitle>
            <p className="text-xs text-slate-500">Distribution of questions across exam categories</p>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryQuestionsData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                  <XAxis type="number" stroke="#94a3b8" fontSize={11} />
                  <YAxis type="category" dataKey="name" width={100} stroke="#94a3b8" fontSize={10} />
                  <Tooltip 
                    contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)" }}
                  />
                  <Bar dataKey="questions" fill="#EC4899" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Revenue Trend - Line Chart */}
        <Card className="rounded-xl border-0 shadow-sm bg-white">
          <CardHeader className="pb-2 border-b border-slate-50 bg-slate-50/30">
            <CardTitle className="text-base font-bold text-slate-900">Revenue Trend</CardTitle>
            <p className="text-xs text-slate-500">Monthly revenue over the last 6 months</p>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={revenueChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip 
                    contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)" }}
                    formatter={(value: number) => [`${value} ETB`, 'Revenue']}
                  />
                  <Line type="monotone" dataKey="revenue" stroke="#10B981" strokeWidth={3} dot={{ fill: '#10B981', r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* User Distribution - Pie Chart */}
        <Card className="rounded-xl border-0 shadow-sm bg-white">
          <CardHeader className="pb-2 border-b border-slate-50 bg-slate-50/30">
            <CardTitle className="text-base font-bold text-slate-900">User Distribution</CardTitle>
            <p className="text-xs text-slate-500">Breakdown of users by role</p>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={userDistributionData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                    nameKey="name"
                  >
                    {userDistributionData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)" }}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Premium Users Table */}
      {premiumUsers.length > 0 && (
        <Card className="rounded-xl border-0 shadow-sm bg-white">
          <CardHeader className="border-b border-slate-50 bg-slate-50/30 py-4">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg font-bold text-slate-900">Premium Users</CardTitle>
                <p className="text-xs text-slate-500">Users with active paid subscriptions and their plans</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                  {subscriptionPlans.length} Plans
                </Badge>
                <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">
                  {premiumUsers.length} Active Users
                </Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50">
                  <TableRow>
                    <TableHead className="text-xs font-bold uppercase">User</TableHead>
                    <TableHead className="text-xs font-bold uppercase">Subscription Plan</TableHead>
                    <TableHead className="text-xs font-bold uppercase text-right">Amount Paid</TableHead>
                    <TableHead className="text-xs font-bold uppercase">Billing Cycle</TableHead>
                    <TableHead className="text-xs font-bold uppercase">Status</TableHead>
                    <TableHead className="text-xs font-bold uppercase">Expiry Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {premiumUsers.slice(0, 10).map((user: any) => {
                    // Backend returns nested subscription object
                    const subscription = user.subscription || {};
                    const planName = subscription.plan_name || 'Premium';
                    const amountPaid = subscription.amount_paid || '0.00';
                    const billingCycle = subscription.billing_cycle || 'Monthly';
                    const status = subscription.status || 'active';
                    const expiryDate = subscription.expiry_date;
                    
                    return (
                      <TableRow key={user.id} className="hover:bg-slate-50">
                        <TableCell className="font-medium text-slate-700">
                          <div className="flex items-center gap-2">
                            <div className="h-8 w-8 rounded-full bg-gradient-to-br from-[#594fb6] to-[#8B5CF6] flex items-center justify-center text-white text-xs font-bold">
                              {user.name?.charAt(0).toUpperCase() || 'U'}
                            </div>
                            <div>
                              <p className="text-sm font-medium">{user.name}</p>
                              <p className="text-xs text-slate-500">{user.email}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 text-xs">
                              {planName}
                            </Badge>
                            <p className="text-xs text-slate-500">
                              {amountPaid} ETB/{billingCycle.toLowerCase()}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-semibold text-slate-700">
                          {parseFloat(amountPaid).toLocaleString()} ETB
                        </TableCell>
                        <TableCell className="text-sm text-slate-600">
                          {billingCycle === 'Yearly' || billingCycle === 'yearly' ? 'Annual' : 
                           billingCycle === 'Monthly' || billingCycle === 'monthly' ? 'Monthly' : 
                           billingCycle}
                        </TableCell>
                        <TableCell>
                          <Badge 
                            variant={status === 'active' || status === 'completed' ? "default" : "secondary"} 
                            className="text-xs capitalize"
                          >
                            {status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-slate-500">
                          {expiryDate ? new Date(expiryDate).toLocaleDateString() : 'N/A'}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            {premiumUsers.length > 10 && (
              <div className="p-4 border-t border-slate-100 text-center">
                <Button variant="outline" size="sm" className="text-[#594fb6] border-[#594fb6] hover:bg-[#594fb6] hover:text-white">
                  View All {premiumUsers.length} Premium Users
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* All Users Table with Search */}
      <Card className="rounded-xl border-0 shadow-sm bg-white">
        <CardHeader className="border-b border-slate-50 bg-slate-50/30 py-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <CardTitle className="text-lg font-bold text-slate-900">All Users</CardTitle>
              <p className="text-xs text-slate-500">Complete list of all registered users</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              {/* Search Input */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Search by name or email..."
                  value={userSearchQuery}
                  onChange={(e) => {
                    setUserSearchQuery(e.target.value);
                    setUserPage(1);
                  }}
                  className="pl-9 w-full sm:w-64"
                />
              </div>
              {/* Role Filter */}
              <select
                value={userRoleFilter}
                onChange={(e) => {
                  setUserRoleFilter(e.target.value);
                  setUserPage(1);
                }}
                className="h-10 px-3 rounded-md border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="all">All Roles</option>
                <option value="admin">Admin</option>
                <option value="teacher">Teacher</option>
                <option value="encoder">Encoder</option>
                <option value="student">Student</option>
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow>
                  <TableHead className="text-xs font-bold uppercase">User</TableHead>
                  <TableHead className="text-xs font-bold uppercase">Role</TableHead>
                  <TableHead className="text-xs font-bold uppercase">Status</TableHead>
                  <TableHead className="text-xs font-bold uppercase">Premium</TableHead>
                  <TableHead className="text-xs font-bold uppercase">Joined</TableHead>
                  <TableHead className="text-xs font-bold uppercase text-right">
                    <button 
                      onClick={() => {
                        setUserSortBy("name");
                        setUserSortOrder(userSortOrder === "asc" ? "desc" : "asc");
                      }}
                      className="flex items-center gap-1 hover:text-primary"
                    >
                      Name
                      {userSortBy === "name" && (
                        userSortOrder === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />
                      )}
                    </button>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-slate-500">
                      {userSearchQuery || userRoleFilter !== "all" 
                        ? "No users found matching your criteria" 
                        : "No users found"}
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedUsers.map((user: any) => (
                    <TableRow key={user.id} className="hover:bg-slate-50">
                      <TableCell className="font-medium text-slate-700">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-full bg-gradient-to-br from-[#594fb6] to-[#8B5CF6] flex items-center justify-center text-white text-sm font-bold">
                            {user.name?.charAt(0).toUpperCase() || 'U'}
                          </div>
                          <div>
                            <p className="text-sm font-medium">{user.name}</p>
                            <p className="text-xs text-slate-500">{user.email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{getRoleBadge(user.role)}</TableCell>
                      <TableCell>
                        <Badge variant={user.is_active ? "default" : "secondary"} className="text-xs">
                          {user.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {user.is_premium ? (
                          <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 text-xs">
                            Premium
                          </Badge>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-slate-500">
                        {user.created_at ? new Date(user.created_at).toLocaleDateString() : 'N/A'}
                      </TableCell>
                      <TableCell className="text-right text-sm text-slate-500">
                        {user.email}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          {/* Pagination Controls */}
          {filteredUsers.length > usersPerPage && (
            <div className="p-4 border-t border-slate-100 flex items-center justify-between">
              <p className="text-sm text-slate-500">
                Showing {((userPage - 1) * usersPerPage) + 1} - {Math.min(userPage * usersPerPage, filteredUsers.length)} of {filteredUsers.length} users
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setUserPage(prev => Math.max(1, prev - 1))}
                  disabled={userPage === 1}
                >
                  Previous
                </Button>
                <span className="text-sm text-slate-600 px-2">
                  Page {userPage} of {totalUserPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setUserPage(prev => Math.min(totalUserPages, prev + 1))}
                  disabled={userPage === totalUserPages}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Exam from Topic Dialog */}
      <Dialog open={isCreateExamDialogOpen} onOpenChange={setIsCreateExamDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5 text-indigo-500" />
              Create Exam from Topic
            </DialogTitle>
            <DialogDescription>
              Create a new exam using {topicQuestions.length} questions from &quot;{selectedTopic?.name || selectedTopic?.topic_name}&quot;.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateExamSubmit}>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="exam_title">Exam Title</Label>
                <Input
                  id="exam_title"
                  value={newExam.exam_title}
                  onChange={(e) => setNewExam({ ...newExam, exam_title: e.target.value })}
                  placeholder="Enter exam title..."
                  required
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="description">Description</Label>
                <Input
                  id="description"
                  value={newExam.description}
                  onChange={(e) => setNewExam({ ...newExam, description: e.target.value })}
                  placeholder="Enter exam description..."
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="total_time">Duration (minutes)</Label>
                  <Input
                    id="total_time"
                    type="number"
                    min={1}
                    max={300}
                    value={newExam.total_time}
                    onChange={(e) => setNewExam({ ...newExam, total_time: Number(e.target.value) })}
                    required
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="password">Password (optional)</Label>
                  <Input
                    id="password"
                    type="password"
                    value={newExam.password}
                    onChange={(e) => setNewExam({ ...newExam, password: e.target.value })}
                    placeholder="For Real Exam..."
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="category">Exam Category</Label>
                  <Select
                    value={String(newExam.category_id || "")}
                    onValueChange={(value) => setNewExam({ ...newExam, category_id: Number(value) })}
                  >
                    <SelectTrigger id="category" className="w-full">
                      <SelectValue placeholder="Select a category" />
                    </SelectTrigger>
                    <SelectContent>
                      {allCategories && allCategories.length > 0 ? (
                        allCategories.map((cat: any) => (
                          <SelectItem key={cat.id} value={String(cat.id)}>
                            {cat.name || cat.category_name || cat.title}
                          </SelectItem>
                        ))
                      ) : (
                        <SelectItem value="0" disabled>No categories available</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {topicQuestions.length > 0 && (
                <div className="bg-slate-50 p-3 rounded-lg">
                  <p className="text-sm text-slate-600">
                    <span className="font-medium">{topicQuestions.length} questions</span> will be added to this exam:
                  </p>
                  <ul className="text-xs text-slate-500 mt-1 space-y-1 max-h-24 overflow-y-auto">
                    {topicQuestions.slice(0, 5).map((q, i) => (
                      <li key={q.id || i} className="truncate">
                        {i + 1}. {q.question_text?.substring(0, 50)}...
                      </li>
                    ))}
                    {topicQuestions.length > 5 && (
                      <li className="text-slate-400">...and {topicQuestions.length - 5} more</li>
                    )}
                  </ul>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsCreateExamDialogOpen(false)}
                disabled={isCreatingExam}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isCreatingExam || !newExam.exam_title.trim()}
                className="bg-indigo-600 hover:bg-indigo-700"
              >
                {isCreatingExam ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Exam
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// CRITICAL FIX: Wrap dashboard with ErrorBoundary to prevent complete UI crash
export default function AdminDashboardWithErrorBoundary() {
  return (
    <DashboardErrorBoundary>
      <AdminDashboard />
    </DashboardErrorBoundary>
  );
}
