"use client";

import React, { useState, useEffect, useCallback } from "react";
import { studyAdminApi } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  BookOpen, 
  CheckCircle2, 
  Clock, 
  Trophy, 
  AlertTriangle, 
  TrendingUp, 
  RefreshCw,
  BarChart3,
  Layers,
  Target
} from "lucide-react";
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
  PieChart, 
  Pie, 
  Cell,
  AreaChart,
  Area
} from "recharts";
import { cn } from "@/lib/utils";
import { apiCache } from "@/lib/cache";

const COLORS = ['#594fb6', '#8b5cf6', '#ec4899', '#f43f5e', '#f59e0b', '#10b981', '#3b82f6', '#6366f1'];

function PieChartIcon(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
      <path d="M22 12A10 10 0 0 0 12 2v10z" />
    </svg>
  );
}

export default function StudyAnalyticsPage() {
  const [data, setData] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAnalytics = useCallback(async () => {
    setIsFetching(true);
    try {
      const res = await studyAdminApi.getAnalytics();
      setData(res);
    } catch (err) {
      console.error("[StudyAnalytics] Error:", err);
      setError((err as any)?.response?.data?.message || "Failed to load analytics data");
    } finally {
      setIsLoading(false);
      setIsFetching(false);
    }
  }, []);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const handleRefresh = async () => {
    apiCache.invalidatePattern("study-analytics");
    await fetchAnalytics();
  };

  if (isLoading) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto p-4 md:p-8">
        <div className="flex items-center justify-between">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {[1, 2, 3, 4, 5, 6].map(i => <Skeleton key={i} className="h-32 rounded-3xl" />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-80 rounded-3xl" />
          <Skeleton className="h-80 rounded-3xl" />
          <Skeleton className="h-80 rounded-3xl" />
          <Skeleton className="h-80 rounded-3xl" />
        </div>
      </div>
    );
  }

  const {
    summary,
    department_distribution,
    purpose_distribution,
    completion_rates,
    missed_sessions_trend,
    quiz_score_trend,
    difficulty_analysis,
  } = data || {};

  return (
    <div className="space-y-8 max-w-7xl mx-auto p-4 md:p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Study Analytics</h1>
          <p className="text-slate-500 font-medium text-sm mt-0.5">System-wide monitoring of learning outcomes and behavior</p>
        </div>
        <Button 
          variant="outline" 
          onClick={handleRefresh} 
          disabled={isFetching}
          className="border-slate-200 text-slate-600 bg-white h-10 px-4 rounded-xl font-semibold hover:bg-slate-50"
        >
          <RefreshCw className={cn("h-4 w-4 mr-2", isFetching && "animate-spin")} />
          Refresh Data
        </Button>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="flex items-center gap-2 p-4 rounded-lg bg-amber-50 text-amber-600">
          <AlertTriangle className="h-5 w-5" />
          <span>{error}</span>
        </div>
      )}
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          ...(summary ? [
            { label: "Total Plans", value: summary.total_plans, icon: BookOpen, color: "text-slate-600", bg: "bg-slate-50" },
            { label: "Active Plans", value: summary.active_plans, icon: Clock, color: "text-blue-600", bg: "bg-blue-50" },
            { label: "Completed", value: summary.completed_plans, icon: CheckCircle2, color: "text-emerald-600", bg: "bg-emerald-50" },
            { label: "Study Hours", value: summary.total_study_hours, icon: Layers, color: "text-indigo-600", bg: "bg-indigo-50" },
            { label: "Total Quizzes", value: summary.total_quizzes, icon: Target, color: "text-purple-600", bg: "bg-purple-50" },
            { label: "Avg. Score", value: `${summary.average_quiz_score || 0}%`, icon: Trophy, color: "text-amber-600", bg: "bg-amber-50" },
          ] : [
            { label: "Total Plans", value: "—", icon: BookOpen, color: "text-slate-600", bg: "bg-slate-50" },
            { label: "Active Plans", value: "—", icon: Clock, color: "text-blue-600", bg: "bg-blue-50" },
            { label: "Completed", value: "—", icon: CheckCircle2, color: "text-emerald-600", bg: "bg-emerald-50" },
            { label: "Study Hours", value: "—", icon: Layers, color: "text-indigo-600", bg: "bg-indigo-50" },
            { label: "Total Quizzes", value: "—", icon: Target, color: "text-purple-600", bg: "bg-purple-50" },
            { label: "Avg. Score", value: "—", icon: Trophy, color: "text-amber-600", bg: "bg-amber-50" },
          ])
        ].map((stat, i) => (
          <Card key={i} className="border-none shadow-sm rounded-2xl overflow-hidden bg-white">
            <CardContent className="p-4 flex flex-col items-center text-center space-y-2">
              <div className={cn("p-2 rounded-lg", stat.bg)}>
                <stat.icon className={cn("h-5 w-5", stat.color)} />
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{stat.label}</p>
                <p className="text-xl font-bold text-slate-900 leading-tight">
                  {typeof stat.value === 'number' ? stat.value.toLocaleString() : stat.value}
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Plans by Department */}
        <Card className="border-none shadow-md rounded-3xl overflow-hidden bg-white">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-slate-400" />
              Plans by Department
            </CardTitle>
            <CardDescription>Distribution of study plans across different academic departments</CardDescription>
          </CardHeader>
          <CardContent className="p-6 h-[350px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={department_distribution}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <Tooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                />
                <Bar dataKey="count" fill="#594fb6" radius={[6, 6, 0, 0]} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Plans by Purpose */}
        <Card className="border-none shadow-md rounded-3xl overflow-hidden bg-white">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <PieChartIcon className="h-5 w-5 text-slate-400" />
              Plans by Purpose
            </CardTitle>
            <CardDescription>Breakdown of study goals (Exit Exam, Revision, etc.)</CardDescription>
          </CardHeader>
          <CardContent className="p-6 h-[350px] flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie 
                  data={purpose_distribution} 
                  cx="50%" 
                  cy="50%" 
                  innerRadius={60} 
                  outerRadius={100} 
                  paddingAngle={5} 
                  dataKey="count"
                >
                  {purpose_distribution?.map((entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Task Completion Rate */}
        <Card className="border-none shadow-md rounded-3xl overflow-hidden bg-white">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-slate-400" />
              Task Completion Rate
            </CardTitle>
            <CardDescription>Daily trend of completed vs missed study tasks</CardDescription>
          </CardHeader>
          <CardContent className="p-6 h-[350px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={completion_rates}>
                <defs>
                  <linearGradient id="colorCompleted" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <Tooltip />
                <Area type="monotone" dataKey="completed" stroke="#10b981" fillOpacity={1} fill="url(#colorCompleted)" strokeWidth={3} />
                <Area type="monotone" dataKey="missed" stroke="#f43f5e" fill="transparent" strokeWidth={3} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Quiz Score Trend */}
        <Card className="border-none shadow-md rounded-3xl overflow-hidden bg-white">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-slate-400" />
              Average Quiz Score Trend
            </CardTitle>
            <CardDescription>Progression of learning effectiveness over time</CardDescription>
          </CardHeader>
          <CardContent className="p-6 h-[350px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={quiz_score_trend}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} domain={[0, 100]} />
                <Tooltip />
                <Line type="monotone" dataKey="score" stroke="#594fb6" strokeWidth={3} dot={{ r: 4, fill: '#594fb6' }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Difficulty Analysis Section */}
      <div className="space-y-6">
        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2 px-1">
          <AlertTriangle className="h-5 w-5 text-amber-500" />
          Content Difficulty Analysis
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            { title: "Most Difficult Courses", data: difficulty_analysis?.courses, icon: BookOpen, color: "text-rose-600" },
            { title: "Most Difficult Chapters", data: difficulty_analysis?.chapters, icon: Layers, color: "text-amber-600" },
            { title: "Most Difficult Topics", data: difficulty_analysis?.topics, icon: Target, color: "text-orange-600" },
          ].map((item, i) => (
            <Card key={i} className="border-none shadow-md rounded-3xl overflow-hidden bg-white">
              <CardHeader className="bg-slate-50/50 border-b border-slate-100">
                <CardTitle className="text-md flex items-center gap-2">
                  <item.icon className={cn("h-4 w-4", item.color)} />
                  {item.title}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-4">
                  {item.data && item.data.length > 0 ? (
                    item.data.map((entry: any, idx: number) => (
                      <div key={idx} className="flex items-center justify-between">
                        <span className="text-sm font-medium text-slate-700 truncate mr-2">{safeRender(entry.name)}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black text-rose-600">{entry.failure_rate}%</span>
                          <div className="h-1.5 w-16 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-rose-500" style={{ width: `${entry.failure_rate}%` }} />
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-400 italic text-center py-4">No data available</p>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
