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
  RefreshCw,
  Layers,
  Target
} from "lucide-react";
import dynamic from "next/dynamic";
import { cn } from "@/lib/utils";
import { apiCache } from "@/lib/cache";

// recharts (~500KB) lives in a separate chunk — it only loads when the data arrives.
const StudyAnalyticsCharts = dynamic(
  () => import("./charts").then((m) => m.StudyAnalyticsCharts),
  {
    ssr: false,
    loading: () => (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-[350px] rounded-3xl" />
        ))}
      </div>
    ),
  }
);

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

      <StudyAnalyticsCharts data={data} />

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
