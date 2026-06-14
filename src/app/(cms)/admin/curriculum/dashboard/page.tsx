"use client";

import React, { useEffect, useState } from "react";
import { curriculumApi, departmentApi } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  RefreshCw,
  GraduationCap,
  BookOpen,
  Layers,
  FileText,
  FolderTree,
  TrendingUp,
  Calendar,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";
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
  Area,
  AreaChart
} from "recharts";

export default function CurriculumDashboardPage() {
  const [stats, setStats] = useState<any>(null);
  const [recentActivity, setRecentActivity] = useState<any>(null);
  const [coursesByDepartment, setCoursesByDepartment] = useState<any[]>([]);
  const [growthTrend, setGrowthTrend] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchDashboardData = async () => {
    try {
      setIsLoading(true);
      // Fetch stats
      const statsResponse = await curriculumApi.getDashboardStats?.() || {
        total_departments: 0,
        total_courses: 0,
        total_chapters: 0,
        total_topics: 0,
        total_subtopics: 0,
      };
      setStats(statsResponse);

      // Fetch recent activity
      const activityResponse = await curriculumApi.getRecentActivity?.() || {
        recent_courses: [],
        recent_chapters: [],
        recent_topics: [],
        recent_subtopics: [],
      };
      setRecentActivity(activityResponse);

      // Fetch courses by department chart data
      const coursesByDeptResponse = await curriculumApi.getCoursesByDepartment?.() || [];
      setCoursesByDepartment(coursesByDeptResponse);

      // Fetch growth trend chart data
      const growthResponse = await curriculumApi.getGrowthTrend?.() || [];
      setGrowthTrend(growthResponse);
    } catch (error) {
      console.error("Failed to fetch dashboard data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchDashboardData();
    setIsRefreshing(false);
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  if (isLoading) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto p-4 md:p-8">
        <div className="flex items-center justify-between">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-32 rounded-3xl" />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-80 rounded-3xl" />
          <Skeleton className="h-80 rounded-3xl" />
        </div>
      </div>
    );
  }

  const dashboardStats = stats || {
    total_departments: 0,
    total_courses: 0,
    total_chapters: 0,
    total_topics: 0,
    total_subtopics: 0,
  };

  const activity = recentActivity || {
    recent_courses: [],
    recent_chapters: [],
    recent_topics: [],
    recent_subtopics: [],
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-4 md:p-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold text-slate-900 tracking-tight">Curriculum Dashboard</h1>
          <p className="text-slate-600 font-normal text-base mt-1">Overview of academic content structure</p>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="border-slate-200 text-slate-600 bg-white h-9 px-4 rounded-lg font-semibold hover:bg-slate-50"
          >
            <RefreshCw className={cn("h-4 w-4 mr-2", isRefreshing && "animate-spin")} />
            Refresh
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          { label: "Total Departments", value: dashboardStats.total_departments, icon: GraduationCap, color: "text-slate-600", bg: "bg-slate-50" },
          { label: "Total Courses", value: dashboardStats.total_courses, icon: BookOpen, color: "text-blue-600", bg: "bg-blue-50" },
          { label: "Total Chapters", value: dashboardStats.total_chapters, icon: Layers, color: "text-purple-600", bg: "bg-purple-50" },
          { label: "Total Topics", value: dashboardStats.total_topics, icon: FileText, color: "text-emerald-600", bg: "bg-emerald-50" },
          { label: "Total SubTopics", value: dashboardStats.total_subtopics, icon: FolderTree, color: "text-orange-600", bg: "bg-orange-50" },
        ].map((stat, i) => (
          <div key={i} className="bg-white border border-slate-100 rounded-xl p-5 shadow-sm flex items-center gap-4 transition-all hover:shadow-md">
            <div className={cn("p-3 rounded-lg shrink-0", stat.bg)}>
              <stat.icon className={cn("h-6 w-6", stat.color)} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{stat.label}</p>
              <p className="text-2xl font-bold text-slate-900 leading-tight">
                {typeof stat.value === 'number' ? stat.value.toLocaleString() : stat.value}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl font-semibold">
              <BookOpen className="h-5 w-5 text-[#594fb6]" />
              Courses by Department
            </CardTitle>
            <CardDescription className="text-base">Distribution of courses across departments</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={coursesByDepartment}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="#64748b" />
                <YAxis tick={{ fontSize: 12 }} stroke="#64748b" />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: 'white', 
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                  }}
                />
                <Bar dataKey="count" fill="#594fb6" radius={[4, 4, 0, 0]} name="Courses" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl font-semibold">
              <TrendingUp className="h-5 w-5 text-[#594fb6]" />
              Curriculum Growth Trend
            </CardTitle>
            <CardDescription className="text-base">Content growth over time</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={growthTrend}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#64748b" />
                <YAxis tick={{ fontSize: 12 }} stroke="#64748b" />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: 'white', 
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                  }}
                />
                <Area 
                  type="monotone" 
                  dataKey="total" 
                  stroke="#594fb6" 
                  fill="#594fb6" 
                  fillOpacity={0.3}
                  name="Total Items"
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl font-semibold">
            <Calendar className="h-5 w-5 text-[#594fb6]" />
            Recent Activity
          </CardTitle>
          <CardDescription className="text-base">Recently added curriculum content</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-blue-500" />
                Recent Courses
              </h3>
              <div className="space-y-2">
                {activity.recent_courses?.slice(0, 5).map((item: any, i: number) => (
                  <div key={i} className="text-sm text-slate-600 bg-slate-50 rounded-lg p-2">
                    {item.name}
                  </div>
                ))}
                {activity.recent_courses?.length === 0 && (
                  <p className="text-sm text-slate-400 italic">No recent courses</p>
                )}
              </div>
            </div>
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                <Layers className="h-4 w-4 text-purple-500" />
                Recent Chapters
              </h3>
              <div className="space-y-2">
                {activity.recent_chapters?.slice(0, 5).map((item: any, i: number) => (
                  <div key={i} className="text-sm text-slate-600 bg-slate-50 rounded-lg p-2">
                    {item.name}
                  </div>
                ))}
                {activity.recent_chapters?.length === 0 && (
                  <p className="text-sm text-slate-400 italic">No recent chapters</p>
                )}
              </div>
            </div>
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                <FileText className="h-4 w-4 text-emerald-500" />
                Recent Topics
              </h3>
              <div className="space-y-2">
                {activity.recent_topics?.slice(0, 5).map((item: any, i: number) => (
                  <div key={i} className="text-sm text-slate-600 bg-slate-50 rounded-lg p-2">
                    {item.name}
                  </div>
                ))}
                {activity.recent_topics?.length === 0 && (
                  <p className="text-sm text-slate-400 italic">No recent topics</p>
                )}
              </div>
            </div>
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                <FolderTree className="h-4 w-4 text-orange-500" />
                Recent SubTopics
              </h3>
              <div className="space-y-2">
                {activity.recent_subtopics?.slice(0, 5).map((item: any, i: number) => (
                  <div key={i} className="text-sm text-slate-600 bg-slate-50 rounded-lg p-2">
                    {item.name}
                  </div>
                ))}
                {activity.recent_subtopics?.length === 0 && (
                  <p className="text-sm text-slate-400 italic">No recent subtopics</p>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
