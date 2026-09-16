"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { studyPlanApi, type StudyPlan, type StudyPlanAnalytics } from "@/lib/api";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ClipboardList,
  BookOpen,
  TrendingUp,
  Users,
  Search,
  BarChart,
  Calendar,
} from "lucide-react";

export default function TeacherStudyPlansPage() {
  const router = useRouter();
  const [plans, setPlans] = useState<StudyPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [stats, setStats] = useState<StudyPlanAnalytics | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [showFilters, setShowFilters] = useState(false);

  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  useEffect(() => {
    fetchPlans();
    studyPlanApi.getStatistics().then(setStats).catch(() => {});
  }, []);

  useEffect(() => {
    fetchPlans(1, searchQuery);
  }, [statusFilter]);

  const fetchPlans = async (page = 1, search = "") => {
    try {
      setLoading(true);
      setError(null);
      const params: any = { page, limit: pagination.limit };
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;

      const result = await studyPlanApi.getAll(params);
      const responseData = result?.data || result || [];
      const items = Array.isArray(responseData) ? responseData : [];
      const total = result?.total || result?.meta?.total || items.length;
      const totalPages = result?.last_page || result?.meta?.last_page || Math.ceil(total / pagination.limit);

      setPlans(items.slice(0, pagination.limit));
      setPagination({ page, limit: pagination.limit, total, totalPages });
    } catch (err: any) {
      setError(err?.message || "Failed to load study plans.");
      setPlans([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    fetchPlans(1, query);
  };

  const handlePageChange = (page: number) => {
    fetchPlans(page, searchQuery);
  };

  const statusColors: Record<string, string> = {
    active: "bg-emerald-100 text-emerald-700",
    completed: "bg-blue-100 text-blue-700",
    paused: "bg-amber-100 text-amber-700",
    expired: "bg-red-100 text-red-700",
  };

  const columns: Column<StudyPlan>[] = [
    { key: "id", header: "Plan ID", render: (p) => <span className="font-mono text-sm text-slate-500">#{p.id}</span> },
    { key: "student_name", header: "Student", render: (p) => <span className="font-medium text-slate-900">{p.student_name}</span> },
    { key: "department", header: "Department", render: (p) => <Badge variant="outline" className="bg-slate-50">{p.department?.name ?? "-"}</Badge> },
    { key: "exam_type", header: "Exam Type", render: (p) => <Badge variant="secondary">{p.exam_type}</Badge> },
    {
      key: "current_progress",
      header: "Progress",
      render: (p) => {
        const progress = p.current_progress ?? 0;
        return (
          <div className="flex items-center gap-2 min-w-[100px]">
            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div className={`h-full rounded-full ${progress >= 80 ? "bg-emerald-500" : progress >= 50 ? "bg-blue-500" : "bg-amber-500"}`}
                style={{ width: `${progress}%` }} />
            </div>
            <span className="text-xs font-medium text-slate-600 w-10 text-right">{progress}%</span>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      render: (p) => (
        <Badge className={`capitalize ${statusColors[p.status] || "bg-slate-100"}`}>{p.status}</Badge>
      ),
    },
    {
      key: "last_activity",
      header: "Last Activity",
      render: (p) => <span className="text-xs text-slate-500">{p.last_activity ? new Date(p.last_activity).toLocaleDateString() : "-"}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-violet-500 to-violet-600 text-white border-0">
          <CardContent className="p-4">
            <p className="text-violet-100 text-xs font-medium">Active Plans</p>
            <p className="text-2xl font-bold">{stats?.active_plans ?? "-"}</p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-blue-500 to-blue-600 text-white border-0">
          <CardContent className="p-4">
            <p className="text-blue-100 text-xs font-medium">Completed</p>
            <p className="text-2xl font-bold">{stats?.completed_plans ?? "-"}</p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-emerald-500 to-emerald-600 text-white border-0">
          <CardContent className="p-4">
            <p className="text-emerald-100 text-xs font-medium">Studying Now</p>
            <p className="text-2xl font-bold">{stats?.students_studying ?? "-"}</p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-amber-500 to-amber-600 text-white border-0">
          <CardContent className="p-4">
            <p className="text-amber-100 text-xs font-medium">Avg Completion</p>
            <p className="text-2xl font-bold">{stats?.average_completion_rate ? `${Math.round(stats.average_completion_rate)}%` : "-"}</p>
          </CardContent>
        </Card>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4">
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="flex items-center gap-2 text-sm font-medium text-slate-700 mb-3"
        >
          <Search className="h-4 w-4" /> Filters <span className={`text-xs transition-transform ${showFilters ? "rotate-180" : ""}`}>▼</span>
        </button>
        {showFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-xs text-slate-500">Status</Label>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-[#594fb6]/20">
                <option value="">All</option>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="paused">Paused</option>
                <option value="expired">Expired</option>
              </select>
            </div>
          </div>
        )}
      </div>

      <AdminDataTable
        title="Study Plans"
        description="Monitor student study plans"
        columns={columns}
        data={plans}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={handlePageChange}
        onSearch={handleSearch}
        searchPlaceholder="Search by student name or plan ID..."
        onView={(plan) => router.push(`/teacher/study-plans/${plan.id}`)}
        actions={[
          { label: "View Progress", icon: BarChart, onClick: (plan) => router.push(`/teacher/study-plans/${plan.id}`) },
          { label: "View Timeline", icon: Calendar, onClick: (plan) => router.push(`/teacher/study-plans/${plan.id}`) },
        ]}
        emptyMessage="No study plans found"
      />
    </div>
  );
}
