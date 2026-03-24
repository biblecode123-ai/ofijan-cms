"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Search,
  Bell,
  Users,
  FileText,
  DollarSign,
  Server,
  TrendingUp,
  TrendingDown,
  ChevronDown,
  Menu,
  X,
  Activity,
  Clock,
  CheckCircle,
  AlertCircle,
  Loader2,
} from "lucide-react";
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
} from "recharts";
import { adminApi, userApi, examApi, studentActivityLogApi } from "@/lib/api";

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

// KPI Card Component
interface KPICardProps {
  title: string;
  value: string | number;
  change?: number;
  icon: React.ElementType;
  gradient: string;
}

function KPICard({ title, value, change, icon: Icon, gradient }: KPICardProps) {
  const isPositive = change !== undefined && change > 0;

  return (
    <Card className="relative overflow-hidden rounded-xl border-0 shadow-md hover:shadow-lg transition-shadow duration-300 bg-white">
      <div className={`absolute inset-0 opacity-5 ${gradient}`} />
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <p className="text-sm font-medium text-slate-500 mb-1">{title}</p>
            <p className="text-3xl font-bold text-slate-900">{value}</p>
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

export default function AdminDashboard() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [statsData, setStatsData] = useState<StatsData | null>(null);
  const [recentActivity, setRecentActivity] = useState<ActivityLog[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notificationCount, setNotificationCount] = useState(3);
  const [notifications, setNotifications] = useState([
    { id: 1, message: "New user registered", time: "2 minutes ago" },
    { id: 2, message: "Exam published", time: "15 minutes ago" },
    { id: 3, message: "Scholarship application received", time: "1 hour ago" },
  ]);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState("");
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [studentActivities, setStudentActivities] = useState<any[]>([]);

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

  // Fetch dashboard data
  useEffect(() => {
    async function fetchDashboardData() {
      try {
        setLoading(true);
        setError(null);

        // Fetch all data in parallel
        const [dashboard, stats, activity, usersData, examsData] = await Promise.all([
          adminApi.getDashboard().catch(e => {
            console.error("Dashboard API error:", e);
            return null;
          }),
          adminApi.getStats().catch(e => {
            console.error("Stats API error:", e);
            return null;
          }),
          studentActivityLogApi.getRecent(10).catch(e => {
            console.error("Activity API error:", e);
            return [];
          }),
          userApi.getAll().catch(e => {
            console.error("Users API error:", e);
            return [];
          }),
          examApi.getAll().catch(e => {
            console.error("Exams API error:", e);
            return [];
          }),
        ]);

        setDashboardData(dashboard);
        setStatsData(stats);
        setRecentActivity(activity || []);
        setUsers(usersData || []);
        setExams(examsData || []);

      } catch (err: any) {
        console.error("Failed to fetch dashboard data:", err);
        setError(err.message || "Failed to load dashboard data");
      } finally {
        setLoading(false);
      }
    }

    fetchDashboardData();
  }, []);

  // Calculate user growth data for chart
  const calculateUserGrowthData = () => {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const currentMonth = new Date().getMonth();

    const last6Months: string[] = [];
    for (let i = 5; i >= 0; i--) {
      const monthIndex = (currentMonth - i + 12) % 12;
      last6Months.push(months[monthIndex]);
    }

    const result = last6Months.map(month => ({
      month,
      students: 0,
      engagement: Math.floor(Math.random() * 30) + 70,
    }));

    if (!users || users.length === 0) return result;

    users.forEach((user: any) => {
      const createdAt = user.created_at;
      if (!createdAt) return;

      const userDate = new Date(createdAt);
      const userMonth = months[userDate.getMonth()];
      const monthIndex = last6Months.indexOf(userMonth);

      if (monthIndex !== -1) {
        result[monthIndex].students++;
      }
    });

    return result;
  };

  // Get stats values
  const totalStudents = dashboardData?.total_users || users.length || 0;
  const totalExams = dashboardData?.total_exams || exams.length || 0;
  const userGrowth = statsData?.total_users?.percentage || 0;
  const examGrowth = statsData?.active_exams?.percentage || 0;

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-[#4F46E5]" />
          <p className="text-sm text-slate-500">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (error && !dashboardData) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <Card className="max-w-md rounded-xl border-0 shadow-lg">
          <CardContent className="p-6 text-center">
            <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-slate-900">Unable to Connect to API</h3>
            <p className="text-sm text-slate-500 mt-2">{error}</p>
            <Button className="mt-4 rounded-xl bg-[#4F46E5] hover:bg-[#4F46E5]/90" onClick={() => window.location.reload()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-sans">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-sm">
        <div className="flex items-center justify-between px-4 md:px-6 h-16">
          {/* Mobile Menu Button */}
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          >
            {isSidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>

          {/* Search Bar */}
          <div className="flex-1 max-w-md mx-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                type="text"
                placeholder="Search students, exams, results..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-slate-50 border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-[#4F46E5] focus:ring-offset-0 h-10"
              />
            </div>
          </div>

          {/* Right Section */}
          <div className="flex items-center gap-3">
            {/* Notification Bell */}
            <Button variant="ghost" size="icon" className="relative rounded-xl" onClick={() => setNotificationOpen(!notificationOpen)}>
              <Bell className="h-5 w-5 text-slate-600" />
              <span className="absolute top-1 right-1 h-2.5 w-2.5 bg-red-500 rounded-full border-2 border-white" />
            </Button>

            {/* User Profile Dropdown */}
            <div className="flex items-center gap-3 pl-3 border-l border-slate-200">
              <div className="hidden sm:block text-right">
              </div>
              <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#8B5CF6] flex items-center justify-center text-white font-bold shadow-lg">
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Notification Dropdown */}
      <div className="fixed top-16 right-4 z-50 w-64">
        <div className={`relative z-50 ${notificationOpen ? 'block' : 'hidden'}`}>
          <div className="bg-white rounded-lg shadow-lg border border-slate-200">
            <div className="px-4 py-3 border-b border-slate-200">
              <p className="font-semibold text-slate-900">Notifications</p>
              <Button
                variant="ghost"
                size="icon"
                className="float-right text-slate-500 hover:text-slate-700"
                onClick={() => setNotificationOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="space-y-2">
              {notifications.map((notification) => (
                <div key={notification.id} className="px-4 py-3 hover:bg-slate-50 transition-colors">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-slate-900">{notification.message}</p>
                      <p className="text-xs text-slate-500">{notification.time}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              ))}
              {notifications.length === 0 && (
                <div className="px-4 py-4 text-center text-slate-500">
                  No notifications
                </div>
              )}
            </div>
            <div className="px-4 py-3 border-t border-slate-200">
              <Button
                className="w-full text-left text-sm font-medium text-[#4F46E5]"
                onClick={() => {
                  // Mark all as read
                  setNotificationCount(0);
                }}
              >
                Mark all as read
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Dashboard Content */}
      <main className="p-4 md:p-6 lg:p-8">
        {/* Page Header */}
        <div className="mb-8">
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-slate-500 mt-1">Welcome back! Here's what's happening with your exam platform.</p>
        </div>

        {/* KPI Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-8">
          <KPICard
            title="Total Students"
            value={totalStudents.toLocaleString()}
            change={userGrowth}
            icon={Users}
            gradient="bg-gradient-to-br from-[#4F46E5] to-[#7C3AED]"
          />
          <KPICard
            title="Total Exams"
            value={totalExams.toLocaleString()}
            change={examGrowth}
            icon={FileText}
            gradient="bg-gradient-to-br from-[#10B981] to-[#059669]"
          />
          <KPICard
            title="Total Questions"
            value={(dashboardData?.total_questions || 0).toLocaleString()}
            change={statsData?.total_questions?.percentage || 0}
            icon={FileText}
            gradient="bg-gradient-to-br from-[#F59E0B] to-[#D97706]"
          />
          <KPICard
            title="Exam Attempts"
            value={(dashboardData?.total_exam_attempts || 0).toLocaleString()}
            change={0}
            icon={Server}
            gradient="bg-gradient-to-br from-[#EC4899] to-[#DB2777]"
          />
        </div>

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6 mb-8">
          {/* Student Performance Chart */}
          <Card className="lg:col-span-2 rounded-xl border-0 shadow-md hover:shadow-lg transition-shadow duration-300 bg-white">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-lg font-semibold text-slate-900">Student Growth</CardTitle>
                  <p className="text-sm text-slate-500 mt-1">User registrations over time</p>
                </div>
                <select className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]">
                  <option>Last 6 Months</option>
                  <option>Last Year</option>
                  <option>All Time</option>
                </select>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={calculateUserGrowthData()}>
                    <defs>
                      <linearGradient id="colorStudents" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="colorEngagement" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="month" stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                    <YAxis stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#fff",
                        border: "1px solid #E2E8F0",
                        borderRadius: "12px",
                        boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="students"
                      stroke="#4F46E5"
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#colorStudents)"
                      name="Students"
                    />
                    <Area
                      type="monotone"
                      dataKey="engagement"
                      stroke="#10B981"
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#colorEngagement)"
                      name="Engagement %"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Quick Stats / Server Load */}
          <Card className="rounded-xl border-0 shadow-md hover:shadow-lg transition-shadow duration-300 bg-white">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg font-semibold text-slate-900">Platform Stats</CardTitle>
              <p className="text-sm text-slate-500 mt-1">Quick overview</p>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col items-center justify-center h-72">
                {/* Radial Gauge */}
                <div className="relative w-48 h-48">
                  <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                    {/* Background Circle */}
                    <circle
                      cx="50"
                      cy="50"
                      r="40"
                      fill="none"
                      stroke="#E2E8F0"
                      strokeWidth="12"
                    />
                    {/* Progress Circle */}
                    <circle
                      cx="50"
                      cy="50"
                      r="40"
                      fill="none"
                      stroke="url(#gaugeGradient)"
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeDasharray="251.2"
                      strokeDashoffset="37.68"
                      className="transition-all duration-1000"
                    />
                    <defs>
                      <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#4F46E5" />
                        <stop offset="100%" stopColor="#10B981" />
                      </linearGradient>
                    </defs>
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-4xl font-bold text-slate-900">
                      {totalStudents > 0
                        ? ((dashboardData?.active_students || 0) / totalStudents * 100).toFixed(1)
                        : '0'}%
                    </span>
                    <span className="text-sm text-slate-500">Active Students</span>
                  </div>
                </div>

                {/* Additional Stats */}
                <div className="grid grid-cols-2 gap-4 w-full mt-6">
                  <div className="text-center p-3 bg-slate-50 rounded-xl">
                    <p className="text-2xl font-bold text-[#4F46E5]">{dashboardData?.total_categories || 0}</p>
                    <p className="text-xs text-slate-500">Categories</p>
                  </div>
                  <div className="text-center p-3 bg-slate-50 rounded-xl">
                    <p className="text-2xl font-bold text-emerald-600">{dashboardData?.pending_questions || 0}</p>
                    <p className="text-xs text-slate-500">Pending Qs</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Recent Activity Table */}
        <Card className="rounded-xl border-0 shadow-md hover:shadow-lg transition-shadow duration-300 bg-white">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg font-semibold text-slate-900">Recent Activity</CardTitle>
                <p className="text-sm text-slate-500 mt-1">Latest actions across the platform</p>
              </div>
              <Button variant="outline" className="rounded-xl border-slate-200 hover:bg-slate-50">
                View All
                <ChevronDown className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-100">
                    <th className="text-left py-4 px-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">User</th>
                    <th className="text-left py-4 px-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Action</th>
                    <th className="text-left py-4 px-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Time</th>
                    <th className="text-left py-4 px-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentActivity.length > 0 ? (
                    recentActivity.map((activity, index) => (
                      <tr
                        key={activity.id}
                        className={`border-b border-slate-50 hover:bg-slate-50/50 transition-colors ${index % 2 === 0 ? 'bg-white' : 'bg-slate-50/30'}`}
                      >
                        <td className="py-4 px-4">
                          <div className="flex items-center gap-3">
                            <div className="h-8 w-8 rounded-full bg-gradient-to-br from-[#4F46E5]/20 to-[#8B5CF6]/20 flex items-center justify-center text-[#4F46E5] font-semibold text-sm">
                              {(activity.user_name || activity.user?.name || 'U').split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase()}
                            </div>
                            <span className="font-medium text-slate-900">{activity.user_name || activity.user?.name || 'Unknown User'}</span>
                          </div>
                        </td>
                        <td className="py-4 px-4 text-slate-600">{activity.description || activity.activity_type || 'Unknown action'}</td>
                        <td className="py-4 px-4 text-slate-500">
                          <div className="flex items-center gap-2">
                            <Clock className="h-4 w-4 text-slate-400" />
                            {formatTimeAgo(activity.created_at)}
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          <ActivityBadge status={activity.activity_type || 'unknown'} />
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-slate-500">
                        No recent activity found
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
