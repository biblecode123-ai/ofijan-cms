"use client";

import React, { useEffect, useState, useCallback } from "react";
import { studyAdminApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  RefreshCw,
  CheckCircle2,
  XCircle,
  TrendingUp,
  Calendar,
  Filter,
  Search,
  Timer,
  Target
} from "lucide-react";
import dynamic from "next/dynamic";
import { apiCache } from "@/lib/cache";
import { cn } from "@/lib/utils";

// recharts (~500KB) lives in a separate chunk — it only loads when the data arrives.
const StudyProgressCharts = dynamic(
  () => import("./charts").then((m) => m.StudyProgressCharts),
  {
    ssr: false,
    loading: () => (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className={i === 3 ? "h-[300px] lg:col-span-2" : "h-[300px]"} />
        ))}
      </div>
    ),
  }
);

export default function StudyProgressPage() {
  const [data, setData] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(false);

  const [filters, setFilters] = useState({
    department: "all",
    student: "all",
    dateRange: "30",
  });

  const fetchProgress = useCallback(async () => {
    setIsFetching(true);
    try {
      const params: Record<string, any> = {};
      if (filters.department !== "all") params.department_id = filters.department;
      if (filters.student !== "all") params.student_id = filters.student;
      if (filters.dateRange !== "all") params.days = filters.dateRange;

      const response: any = await studyAdminApi.getProgress?.(params) || { data: null };
      setData(response.data || response);
    } catch (err) {
      console.error("[StudyProgress] Error:", err);
    } finally {
      setIsLoading(false);
      setIsFetching(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchProgress();
  }, [fetchProgress]);

  const handleRefresh = async () => {
    apiCache.invalidatePattern("study-progress");
    await fetchProgress();
  };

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

  const stats = data?.stats || {
    total_tasks: 0,
    completed_tasks: 0,
    missed_tasks: 0,
    completion_percentage: 0,
    total_study_hours: 0,
  };

  const weeklyData = data?.weekly_progress || [];
  const completionTrend = data?.completion_trend || [];
  const studyHoursTrend = data?.study_hours_trend || [];

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-4 md:p-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold text-slate-900 tracking-tight">Study Progress</h1>
          <p className="text-slate-600 font-normal text-base mt-1">Track student study execution and completion</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isFetching}
            className="border-slate-200 text-slate-600 bg-white h-9 px-4 rounded-lg font-semibold hover:bg-slate-50"
          >
            <RefreshCw className={cn("h-4 w-4 mr-2", isFetching && "animate-spin")} />
            Refresh
          </Button>
        </div>
      </div>

      <div className="sticky top-0 z-20 bg-[#f9fafb]/90 backdrop-blur-md pt-2 pb-4 -mx-1 px-1">
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-2 flex flex-col lg:flex-row items-center gap-2">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search student..."
              className="pl-9 h-10 border-transparent bg-slate-50 focus-visible:bg-white focus-visible:ring-1 focus-visible:ring-[#594fb6]/30 focus-visible:border-[#594fb6]/50 rounded-lg text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            <Select
              value={filters.department}
              onValueChange={(val) => setFilters(prev => ({ ...prev, department: val }))}
            >
              <SelectTrigger className="h-10 w-[160px] border-slate-100 bg-slate-50 rounded-lg text-xs font-medium focus:ring-[#594fb6]/20">
                <div className="flex items-center gap-2">
                  <Filter className="h-3.5 w-3.5 text-slate-400" />
                  <SelectValue placeholder="Department" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-xl border-slate-200">
                <SelectItem value="all">All Departments</SelectItem>
                <SelectItem value="1">Computer Science</SelectItem>
                <SelectItem value="2">Engineering</SelectItem>
                <SelectItem value="3">Medicine</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={filters.dateRange}
              onValueChange={(val) => setFilters(prev => ({ ...prev, dateRange: val }))}
            >
              <SelectTrigger className="h-10 w-[140px] border-slate-100 bg-slate-50 rounded-lg text-xs font-medium focus:ring-[#594fb6]/20">
                <Calendar className="h-3.5 w-3.5 text-slate-400 mr-2" />
                <SelectValue placeholder="Date Range" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-slate-200">
                <SelectItem value="7">Last 7 Days</SelectItem>
                <SelectItem value="30">Last 30 Days</SelectItem>
                <SelectItem value="90">Last 90 Days</SelectItem>
                <SelectItem value="all">All Time</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          { label: "Total Tasks", value: stats.total_tasks, icon: Target, color: "text-slate-600", bg: "bg-slate-50" },
          { label: "Completed", value: stats.completed_tasks, icon: CheckCircle2, color: "text-emerald-600", bg: "bg-emerald-50" },
          { label: "Missed", value: stats.missed_tasks, icon: XCircle, color: "text-red-600", bg: "bg-red-50" },
          { label: "Completion %", value: `${stats.completion_percentage}%`, icon: TrendingUp, color: "text-blue-600", bg: "bg-blue-50" },
          { label: "Study Hours", value: `${stats.total_study_hours}h`, icon: Timer, color: "text-purple-600", bg: "bg-purple-50" },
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

      <StudyProgressCharts weeklyData={weeklyData} completionTrend={completionTrend} studyHoursTrend={studyHoursTrend} />
    </div>
  );
}
