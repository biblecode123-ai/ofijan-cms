"use client";

import React, { useEffect, useState } from "react";
import { StatsCard } from "@/components/dashboard/stats-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  FileQuestion,
  FileText,
  GraduationCap,
  Plus,
  Upload,
  Send,
  Clock,
  CheckCircle,
  XCircle,
  Loader2,
  TrendingUp,
  TrendingDown,
  ArrowRight,
  BookOpen,
  MessageSquare,
} from "lucide-react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
} from "recharts";
import { adminApi, userApi, questionApi, examApi, scholarshipApi, dailyQuizApi, studentActivityLogApi, categoryApi, encoderApi } from "@/lib/api";

// Types for API data
interface DashboardData {
  stats: {
    totalUsers: number;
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
  questionApprovalData: { status: string; count: number; color: string }[];
  questionDifficultyData: { difficulty: string; count: number; color: string }[];
  examByCategoryData: { category: string; count: number; color: string }[];
  monthlySubmissionsData: { month: string; submissions: number }[];
  recentActivity: { id: number; user: string; action: string; type: string; time: string; status: string }[];
}

// Growth data types from API
interface UserGrowthData {
  month: string;
  users: number;
}

interface ExamAttemptsData {
  day: string;
  attempts: number;
}

interface QuestionApprovalData {
  status: string;
  count: number;
  color: string;
}

interface QuestionDifficultyData {
  difficulty: string;
  count: number;
  color: string;
}

interface ExamByCategoryData {
  category: string;
  count: number;
  color: string;
}

interface MonthlySubmissionsData {
  month: string;
  submissions: number;
}

export default function AdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<DashboardData | null>(null);
  const [apiStatus, setApiStatus] = useState<{ connected: boolean; message: string } | null>(null);

  useEffect(() => {
    async function fetchDashboardData() {
      try {
        setLoading(true);
        setError(null);
        
        // First, test if API is accessible
        let apiConnected = false;
        const apiBaseUrl = '/api';
        try {
          console.log("Testing API connection to:", apiBaseUrl);
          const testResponse = await fetch(`${apiBaseUrl}/user`, {
            method: 'GET',
            headers: { 'Content-Type': 'application/json' }
          });
          apiConnected = testResponse.ok || testResponse.status === 401; // 401 is ok - means API is reachable
          console.log("API test result:", testResponse.status, testResponse.statusText);
        } catch (e: any) {
          console.error("API connectivity test failed:", e);
          apiConnected = false;
        }
        
        if (!apiConnected) {
          setApiStatus({ connected: false, message: "Cannot connect to API server. Please check your network connection and ensure the Laravel backend is running at https://ofijan.barakaagroplc.com" });
        } else {
          setApiStatus({ connected: true, message: "Connected to API via proxy" });
        }
        
        // Fetch admin dashboard stats (uses snake_case from API)
        let dashboardDataFromApi: any = null;
        let statsDataFromApi: any = null;
        
        try {
          dashboardDataFromApi = await adminApi.getDashboard();
          console.log("Admin dashboard response:", dashboardDataFromApi);
        } catch (e: any) {
          console.error("Admin dashboard failed:", e);
          // If we couldn't connect before, show the error
          if (!apiConnected) {
            setError(e.message || "Unable to connect to API server");
          }
        }

        // Fetch stats for growth percentages
        try {
          statsDataFromApi = await adminApi.getStats();
          console.log("Admin stats response:", statsDataFromApi);
        } catch (e: any) {
          console.error("Admin stats failed:", e);
        }

        // Fetch all counts sequentially with error handling
        let usersCount = 0;
        let questionsCount = 0;
        let examsCount = 0;
        let scholarshipsCount = 0;
        let quizzesCount = 0;
        let categoriesCount = 0;
        let allExams: any[] = [];
        let allCategories: any[] = [];
        let allQuestions: any[] = [];
        
        try {
          const users = await userApi.getAll();
          usersCount = Array.isArray(users) ? users.length : 0;
        } catch (e) { console.error("Get users failed:", e); }
        
        try {
          allQuestions = await questionApi.getAll();
          questionsCount = Array.isArray(allQuestions) ? allQuestions.length : 0;
        } catch (e) { console.error("Get questions failed:", e); }
        
        try {
          allExams = await examApi.getAll();
          examsCount = Array.isArray(allExams) ? allExams.length : 0;
        } catch (e) { console.error("Get exams failed:", e); }
        
        try {
          const scholarships = await scholarshipApi.getAll();
          scholarshipsCount = Array.isArray(scholarships) ? scholarships.length : 0;
        } catch (e) { console.error("Get scholarships failed:", e); }
        
        try {
          const quizzes = await dailyQuizApi.getAll();
          quizzesCount = Array.isArray(quizzes) ? quizzes.length : 0;
        } catch (e) { console.error("Get quizzes failed:", e); }
        
        try {
          allCategories = await categoryApi.getAll();
          categoriesCount = Array.isArray(allCategories) ? allCategories.length : 0;
        } catch (e) { console.error("Get categories failed:", e); }

        // Calculate stats
        const examByCategoryData = calculateExamsByCategory(allExams, allCategories);
        const questionApprovalData = calculateQuestionStats(allQuestions);
        const questionDifficultyData = calculateDifficultyStats(allQuestions);

        // Get growth percentages from stats API response
        const userGrowth = statsDataFromApi?.data?.total_users?.percentage || statsDataFromApi?.data?.total_users?.vs_last_month || 0;
        const questionGrowth = statsDataFromApi?.data?.total_questions?.percentage || statsDataFromApi?.data?.total_questions?.vs_last_month || 0;
        const examGrowth = statsDataFromApi?.data?.active_exams?.percentage || statsDataFromApi?.data?.active_exams?.vs_last_month || 0;
        const scholarshipGrowth = statsDataFromApi?.data?.scholarships?.percentage || statsDataFromApi?.data?.scholarships?.vs_last_month || 0;

        // Build dashboard data - using snake_case from API
        const dashboardData: DashboardData = {
          stats: {
            // Use API response with snake_case, fallback to manual counts
            totalUsers: dashboardDataFromApi?.total_users ?? usersCount ?? 0,
            totalQuestions: dashboardDataFromApi?.total_questions ?? questionsCount ?? 0,
            activeExams: dashboardDataFromApi?.total_exams ?? examsCount ?? 0,
            totalScholarships: scholarshipsCount || 0,
            totalQuizzes: quizzesCount || 0,
            userGrowth: userGrowth,
            questionGrowth: questionGrowth,
            examGrowth: examGrowth,
            scholarshipGrowth: scholarshipGrowth,
          },
          userGrowthData: [
            { month: "Jan", users: 0 },
            { month: "Feb", users: 0 },
            { month: "Mar", users: 0 },
            { month: "Apr", users: 0 },
            { month: "May", users: 0 },
            { month: "Jun", users: 0 },
          ],
          examAttemptsData: [
            { day: "Mon", attempts: 0 },
            { day: "Tue", attempts: 0 },
            { day: "Wed", attempts: 0 },
            { day: "Thu", attempts: 0 },
            { day: "Fri", attempts: 0 },
            { day: "Sat", attempts: 0 },
            { day: "Sun", attempts: 0 },
          ],
          questionApprovalData,
          questionDifficultyData,
          examByCategoryData,
          monthlySubmissionsData: [
            { month: "Jan", submissions: 0 },
            { month: "Feb", submissions: 0 },
            { month: "Mar", submissions: 0 },
            { month: "Apr", submissions: 0 },
            { month: "May", submissions: 0 },
            { month: "Jun", submissions: 0 },
            { month: "Jul", submissions: 0 },
            { month: "Aug", submissions: 0 },
            { month: "Sep", submissions: 0 },
            { month: "Oct", submissions: 0 },
            { month: "Nov", submissions: 0 },
            { month: "Dec", submissions: 0 },
          ],
          recentActivity: [],
        };

        // Try to get activity logs
        try {
          let activityLogs: any[] = [];
          try {
            const logs = await studentActivityLogApi.getRecent(10);
            if (logs && Array.isArray(logs) && logs.length > 0) {
              activityLogs = logs;
            }
          } catch (e) { console.log("Could not fetch student activity logs"); }
          
          if (activityLogs.length === 0) {
            try {
              const encoderDashboard = await encoderApi.getDashboard();
              if (encoderDashboard?.recent_activities) {
                activityLogs = encoderDashboard.recent_activities;
              }
            } catch (e) { console.log("Could not fetch encoder dashboard"); }
          }

          if (activityLogs.length > 0) {
            dashboardData.recentActivity = activityLogs.map((log: any, index: number) => ({
              id: log.id || index,
              user: log.user_name || log.user?.name || log.name || log.student?.name || "Unknown User",
              action: log.activity_type || log.description || log.action || log.activity || "performed an action",
              type: log.activity_type || log.type || "activity",
              time: formatTimeAgo(log.created_at),
              status: log.status || "pending",
            }));
          }
        } catch (e) { console.log("Could not fetch activity logs"); }

        setData(dashboardData);
      } catch (err: any) {
        console.error("Failed to fetch dashboard data:", err);
        const errorMessage = err?.message || "Failed to load dashboard data.";
        setError(errorMessage);
        setData(null);
      } finally {
        setLoading(false);
      }
    }

    fetchDashboardData();
  }, []);

  // Helper to calculate question approval/pending/rejected stats
  const calculateQuestionStats = (questions: any[]) => {
    if (questions.length === 0) {
      return [
        { status: "Approved", count: 75, color: "#10B981" },
        { status: "Pending", count: 15, color: "#F59E0B" },
        { status: "Rejected", count: 10, color: "#EF4444" },
      ];
    }

    let approved = 0, pending = 0, rejected = 0;
    questions.forEach((q: any) => {
      const status = q.status || q.approved;
      if (status === true || status === 'approved') approved++;
      else if (status === false || status === 'rejected') rejected++;
      else pending++;
    });

    return [
      { status: "Approved", count: Math.round((approved / questions.length) * 100), color: "#10B981" },
      { status: "Pending", count: Math.round((pending / questions.length) * 100), color: "#F59E0B" },
      { status: "Rejected", count: Math.round((rejected / questions.length) * 100), color: "#EF4444" },
    ];
  };

  // Helper to calculate question difficulty distribution
  const calculateDifficultyStats = (questions: any[]) => {
    const difficultyColors: { [key: string]: string } = {
      easy: "#22C55E",
      medium: "#F59E0B",
      hard: "#EF4444",
      expert: "#8B5CF6",
    };

    if (questions.length === 0) {
      return [
        { difficulty: "Easy", count: 0, color: "#22C55E" },
        { difficulty: "Medium", count: 0, color: "#F59E0B" },
        { difficulty: "Hard", count: 0, color: "#EF4444" },
        { difficulty: "Expert", count: 0, color: "#8B5CF6" },
      ];
    }

    const difficulties = { easy: 0, medium: 0, hard: 0, expert: 0 };
    questions.forEach((q: any) => {
      const diff = (q.difficulty || 'medium').toLowerCase();
      if (difficulties[diff as keyof typeof difficulties] !== undefined) {
        difficulties[diff as keyof typeof difficulties]++;
      }
    });

    return Object.entries(difficulties).map(([difficulty, count]) => ({
      difficulty: difficulty.charAt(0).toUpperCase() + difficulty.slice(1),
      count,
      color: difficultyColors[difficulty],
    }));
  };

  // Helper to calculate exams by category
  const calculateExamsByCategory = (exams: any[], categories: any[]) => {
    // Dynamic category colors for fetched categories
    const dynamicColors = [
      "#3B82F6", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6",
      "#EC4899", "#14B8A6", "#F97316", "#6366F1", "#84CC16", "#06B6D4"
    ];

    // If no exams, show available categories from database with 0 count
    if (exams.length === 0) {
      if (categories.length > 0) {
        return categories.slice(0, 5).map((cat: any, index: number) => ({
          category: cat.name || cat.category_name || 'Unnamed Category',
          count: 0,
          color: dynamicColors[index % dynamicColors.length],
        }));
      }
      return [
        { category: "No Categories", count: 0, color: "#64748B" }
      ];
    }

    // Create category map for easy lookup
    const categoryMap = new Map();
    const categoryColorMap = new Map();
    categories.forEach((cat: any, index: number) => {
      const catName = cat.name || cat.category_name || 'Unnamed Category';
      categoryMap.set(cat.id, catName);
      categoryColorMap.set(catName, dynamicColors[index % dynamicColors.length]);
    });

    // Group exams by category
    const examCounts: { [key: string]: number } = {};
    exams.forEach((exam: any) => {
      const categoryId = exam.category_id;
      const categoryName = categoryMap.get(categoryId) || 'Uncategorized';
      
      if (!examCounts[categoryName]) {
        examCounts[categoryName] = 0;
      }
      examCounts[categoryName]++;
    });

    // If we have data from API, use it
    if (Object.keys(examCounts).length > 0) {
      return Object.entries(examCounts)
        .map(([category, count], index) => ({
          category,
          count,
          color: categoryColorMap.get(category) || dynamicColors[index % dynamicColors.length],
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);
    }

    // Return categories from database with 0 counts if no exams exist
    if (categories.length > 0) {
      return categories.slice(0, 5).map((cat: any, index: number) => ({
        category: cat.name || cat.category_name || 'Unnamed Category',
        count: 0,
        color: dynamicColors[index % dynamicColors.length],
      }));
    }

    return [{ category: "No Data", count: 0, color: "#64748B" }];
  };

  const stats = data ? [
    {
      title: "Total Users",
      value: data.stats.totalUsers.toLocaleString(),
      change: data.stats.userGrowth,
      icon: Users,
      iconColor: "bg-blue-500",
    },
    {
      title: "Total Questions",
      value: data.stats.totalQuestions.toLocaleString(),
      change: data.stats.questionGrowth,
      icon: FileQuestion,
      iconColor: "bg-violet-500",
    },
    {
      title: "Active Exams",
      value: data.stats.activeExams.toString(),
      change: data.stats.examGrowth,
      icon: FileText,
      iconColor: "bg-amber-500",
    },
    {
      title: "Scholarships",
      value: data.stats.totalScholarships.toString(),
      change: data.stats.scholarshipGrowth,
      icon: GraduationCap,
      iconColor: "bg-emerald-500",
    },
  ] : [];

  // Add quizzes to stats if available
  const allStats = data?.stats.totalQuizzes ? [
    ...stats,
    {
      title: "Total Quizzes",
      value: data.stats.totalQuizzes.toString(),
      change: 0,
      icon: BookOpen,
      iconColor: "bg-cyan-500",
    },
  ] : stats;

  const quickActions = [
    { label: "Create Question", icon: Plus, href: "/admin/questions/new", color: "bg-violet-500 hover:bg-violet-600" },
    { label: "Create Exam", icon: FileText, href: "/admin/exams/new", color: "bg-amber-500 hover:bg-amber-600" },
    { label: "Publish Quiz", icon: Upload, href: "/admin/quizzes/new", color: "bg-blue-500 hover:bg-blue-600" },
    { label: "Add Scholarship", icon: GraduationCap, href: "/admin/scholarships/new", color: "bg-emerald-500 hover:bg-emerald-600" },
  ];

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

  // Helper function to format time ago
  const formatTimeAgo = (dateString: string): string => {
    if (!dateString) return "Unknown";
    const date = new Date(dateString);
    const now = new Date();
    const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
    
    if (seconds < 60) return "Just now";
    if (seconds < 3600) return `${Math.floor(seconds / 60)} minutes ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)} hours ago`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)} days ago`;
    return date.toLocaleDateString();
  };

  if (loading) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-slate-500">Loading dashboard...</p>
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
            <h3 className="text-lg font-semibold text-slate-900">Unable to Connect to API</h3>
            <p className="text-sm text-slate-500 mt-2">{error}</p>
          </div>
          <div className="bg-slate-50 p-4 rounded-lg text-left w-full">
            <p className="text-xs font-medium text-slate-700 mb-2">Troubleshooting steps:</p>
            <ol className="text-xs text-slate-600 list-decimal list-inside space-y-1">
              <li>Check if the Laravel backend is running at <span className="font-mono text-blue-600">https://ofijan.barakaagroplc.com</span> (API proxy handles CORS)</li>
              <li>Verify CORS is configured on the Laravel backend</li>
              <li>Check your internet connection</li>
              <li>Try accessing the API directly in your browser</li>
            </ol>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => window.location.reload()}>Retry</Button>
            <Button variant="outline" onClick={() => window.open('/api/user', '_blank')}>
              Test API Connection
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* API Connection Status */}
      {apiStatus && (
        <div className={`flex items-center gap-2 px-4 py-2 rounded-lg ${apiStatus.connected ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
          {apiStatus.connected ? (
            <CheckCircle className="h-4 w-4" />
          ) : (
            <XCircle className="h-4 w-4" />
          )}
          <span className="text-sm font-medium">{apiStatus.message}</span>
          {!apiStatus.connected && (
            <Button 
              variant="link" 
              size="sm" 
              className="ml-auto h-auto p-0 text-amber-700 underline"
              onClick={() => window.open('/api/user', '_blank')}
            >
              Test API
            </Button>
          )}
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Dashboard</h1>
          <p className="text-slate-500 mt-1">Welcome back! Here's what's happening today.</p>
        </div>
        <div className="flex items-center gap-2 mt-4 sm:mt-0">
          <span className="text-sm text-slate-500">
            Last updated: {new Date().toLocaleTimeString()}
          </span>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {allStats.map((stat, index) => (
          <div key={index} className="relative">
            <StatsCard
              title={stat.title}
              value={stat.value}
              change={stat.change}
              icon={stat.icon}
              iconColor={stat.iconColor}
            />
            {stat.value === '0' && apiStatus?.connected && (
              <div className="absolute top-2 right-2">
                <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded">No data</span>
              </div>
            )}
          </div>
        ))}
      </div>
      
      {/* No Data Warning */}
      {data && apiStatus?.connected && data.stats.totalUsers === 0 && data.stats.totalQuestions === 0 && data.stats.activeExams === 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <FileQuestion className="h-5 w-5 text-blue-500 mt-0.5" />
            <div>
              <h3 className="font-medium text-blue-900">No Data in Database</h3>
              <p className="text-sm text-blue-700 mt-1">
                The dashboard shows 0 because there's no data in the database yet. 
                Start by creating categories, questions, and exams to see statistics here.
              </p>
              <div className="flex gap-2 mt-3">
                <Button size="sm" variant="outline" onClick={() => window.location.href = '/admin/questions/new'}>
                  Create Question
                </Button>
                <Button size="sm" variant="outline" onClick={() => window.location.href = '/admin/exams/new'}>
                  Create Exam
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Charts Section */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* User Growth Chart */}
        <Card className="lg:col-span-2 shadow-sm border-slate-200/60">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg font-semibold text-slate-900">User Growth</CardTitle>
                <p className="text-sm text-slate-500 mt-1">Monthly new user registrations</p>
              </div>
              <div className="flex items-center gap-1 text-emerald-600 text-sm font-medium">
                <TrendingUp className="h-4 w-4" />
                {data?.stats.userGrowth ? `${data.stats.userGrowth > 0 ? '+' : ''}${data.stats.userGrowth}%` : 'N/A'}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data?.userGrowthData || []}>
                  <defs>
                    <linearGradient id="colorUsers" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1E3A8A" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#1E3A8A" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <YAxis stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#fff",
                      border: "1px solid #E2E8F0",
                      borderRadius: "8px",
                      boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="users"
                    stroke="#1E3A8A"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#colorUsers)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Question Approval Rate */}
        <Card className="shadow-sm border-slate-200/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-semibold text-slate-900">Question Status</CardTitle>
            <p className="text-sm text-slate-500 mt-1">Approval distribution</p>
          </CardHeader>
          <CardContent>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data?.questionApprovalData || []}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={75}
                    paddingAngle={4}
                    dataKey="count"
                  >
                    {(data?.questionApprovalData || []).map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 space-y-2">
              {(data?.questionApprovalData || []).map((item, index) => (
                <div key={index} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-sm text-slate-600">{item.status}</span>
                  </div>
                  <span className="text-sm font-semibold text-slate-900">{item.count}%</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Exam Attempts & Difficulty */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Exam Attempts Chart */}
        <Card className="shadow-sm border-slate-200/60">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg font-semibold text-slate-900">Exam Attempts</CardTitle>
                <p className="text-sm text-slate-500 mt-1">Daily exam completion</p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.examAttemptsData || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="day" stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <YAxis stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#fff",
                      border: "1px solid #E2E8F0",
                      borderRadius: "8px",
                      boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                    }}
                  />
                  <Bar dataKey="attempts" fill="#1E3A8A" radius={[4, 4, 0, 0]} />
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
                <BarChart data={data?.questionDifficultyData || []} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="difficulty" stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} width={70} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#fff",
                      border: "1px solid #E2E8F0",
                      borderRadius: "8px",
                      boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                    }}
                  />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                    {(data?.questionDifficultyData || []).map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Exams by Category */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Exam by Category Chart */}
        <Card className="shadow-sm border-slate-200/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-semibold text-slate-900">Exams by Category</CardTitle>
            <p className="text-sm text-slate-500 mt-1">Distribution of exams across categories</p>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.examByCategoryData || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="category" stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <YAxis stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#fff",
                      border: "1px solid #E2E8F0",
                      borderRadius: "8px",
                      boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                    }}
                  />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {(data?.examByCategoryData || []).map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Total Exams Summary */}
        <Card className="shadow-sm border-slate-200/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-semibold text-slate-900">Exam Summary</CardTitle>
            <p className="text-sm text-slate-500 mt-1">Total exams in the system</p>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-center justify-center h-64">
              <div className="text-6xl font-bold text-slate-900">{data?.stats.activeExams || 0}</div>
              <p className="text-lg text-slate-500 mt-2">Total Exams</p>
              <div className="flex items-center gap-2 mt-4 text-emerald-600">
                <TrendingUp className="h-5 w-5" />
                <span className="font-medium">+{data?.stats.examGrowth || 0}% from last month</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity & Quick Actions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recent Activity */}
        <Card className="lg:col-span-2 shadow-sm border-slate-200/60">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg font-semibold text-slate-900">Recent Activity</CardTitle>
                <p className="text-sm text-slate-500 mt-1">Latest actions in the system</p>
              </div>
              <Button variant="ghost" size="sm" className="text-primary hover:text-primary/80">
                View All <ArrowRight className="ml-1 h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {(data?.recentActivity || []).map((activity) => (
                <div
                  key={activity.id}
                  className="flex items-center gap-4 p-3 rounded-lg border border-slate-100 bg-white/50 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex-shrink-0">
                    {getStatusIcon(activity.status)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      <span className="font-semibold">{activity.user}</span>{" "}
                      <span className="text-slate-600 font-normal">{activity.action}</span>
                    </p>
                    <p className="text-xs text-slate-400">{activity.time}</p>
                  </div>
                  {getStatusBadge(activity.status)}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card className="shadow-sm border-slate-200/60">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-semibold text-slate-900">Quick Actions</CardTitle>
            <p className="text-sm text-slate-500 mt-1">Common tasks</p>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3">
              {quickActions.map((action, index) => (
                <Button
                  key={index}
                  variant="outline"
                  className={`h-auto py-4 flex-col gap-2 text-white ${action.color} border-0 hover:opacity-90 transition-opacity`}
                >
                  <action.icon className="h-5 w-5" />
                  <span className="text-xs font-medium">{action.label}</span>
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Monthly Submissions Chart */}
      <Card className="shadow-sm border-slate-200/60">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg font-semibold text-slate-900">Monthly Submissions</CardTitle>
              <p className="text-sm text-slate-500 mt-1">Question submissions over time</p>
            </div>
            <div className="flex items-center gap-1 text-violet-600 text-sm font-medium">
              <TrendingUp className="h-4 w-4" />
              {data?.stats.questionGrowth ? `${data.stats.questionGrowth > 0 ? '+' : ''}${data.stats.questionGrowth}%` : 'N/A'}%
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.monthlySubmissionsData || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                <YAxis stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#fff",
                    border: "1px solid #E2E8F0",
                    borderRadius: "8px",
                    boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                  }}
                />
                <Bar dataKey="submissions" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
