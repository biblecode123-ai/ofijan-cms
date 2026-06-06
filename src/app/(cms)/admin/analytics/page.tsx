"use client";

import { useEffect, useState } from "react";
import { getDashboardAnalytics, DashboardAnalyticsData } from "@/lib/analytics-api";
import { AnalyticsFilters } from "@/components/analytics/AnalyticsFilters";
import { MetricsCards } from "@/components/analytics/MetricsCards";
import { DifficultAreasChart } from "@/components/analytics/DifficultAreasChart";
import { WeakTopicsTable } from "@/components/analytics/WeakTopicsTable";
import { MissedTasksChart } from "@/components/analytics/MissedTasksChart";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

export default function AnalyticsDashboardPage() {
  const [data, setData] = useState<DashboardAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ department: "all" });

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const result = await getDashboardAnalytics(filters);
        setData(result);
      } catch (error: any) {
        toast.error("Failed to load analytics data", {
          description: error.message
        });
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [filters]);

  const handleFilterChange = (newFilters: any) => {
    setFilters(prev => ({ ...prev, ...newFilters }));
  };

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex items-center justify-between space-y-2 mb-4">
        <h2 className="text-3xl font-bold tracking-tight">Analytics Dashboard</h2>
      </div>

      <AnalyticsFilters onFilterChange={handleFilterChange} />

      {loading ? (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-[120px] w-full rounded-xl" />
            <Skeleton className="h-[120px] w-full rounded-xl" />
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-2">
            <Skeleton className="h-[400px] w-full rounded-xl" />
            <Skeleton className="h-[400px] w-full rounded-xl" />
          </div>
        </div>
      ) : data ? (
        <>
          <MetricsCards 
            averageScore={data.averageScore} 
            completionRate={data.completionRate} 
          />
          
          <div className="grid gap-4 grid-cols-1 lg:grid-cols-2 mb-8">
            <DifficultAreasChart 
              courses={data.mostDifficultCourses} 
              chapters={data.mostDifficultChapters} 
            />
            <MissedTasksChart data={data.missedTasks} />
          </div>

          <div className="grid gap-4 grid-cols-1">
            <WeakTopicsTable topics={data.weakTopics} />
          </div>
        </>
      ) : (
        <div className="text-center p-8 text-slate-500 bg-slate-50 rounded-lg">
          No analytics data available for the selected filters.
        </div>
      )}
    </div>
  );
}
