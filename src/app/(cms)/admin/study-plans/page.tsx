"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { studyPlanApi, type StudyPlan, type StudyPlanAnalytics } from "@/lib/api";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  ClipboardList,
  BookOpen,
  TrendingUp,
  Users,
  Clock,
  Search,
  Eye,
  BarChart,
  Calendar,
} from "lucide-react";

export default function AdminStudyPlansPage() {
  const router = useRouter();
  const [cachedPlans, setCachedPlans] = useState<StudyPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [stats, setStats] = useState<StudyPlanAnalytics | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [examTypeFilter, setExamTypeFilter] = useState("");
  const [progressMin, setProgressMin] = useState("");
  const [progressMax, setProgressMax] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  const fetchStats = async () => {
    try {
      const data = await studyPlanApi.getStatistics();
      setStats(data);
    } catch (err) {
      console.error("Failed to fetch study plan stats:", err);
    }
  };

  const [localPage, setLocalPage] = useState(1);
  const ITEMS_PER_PAGE = pagination.limit;

  // ─── Client-side slice: show items for the current page ───
  const displayedPlans = useMemo(() => {
    const start = (localPage - 1) * ITEMS_PER_PAGE;
    return cachedPlans.slice(start, start + ITEMS_PER_PAGE);
  }, [cachedPlans, localPage, ITEMS_PER_PAGE]);

  // ─── Fetch from proxy/backend ────────────────────────────
  const fetchPlans = async (search = "") => {
    try {
      setLoading(true);
      setError(null);

      const params: any = { page: 1, limit: 100 }; // Fetch enough items for local pagination
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      if (departmentFilter) params.department = departmentFilter;
      if (examTypeFilter) params.exam_type = examTypeFilter;
      if (progressMin) params.progress_min = Number(progressMin);
      if (progressMax) params.progress_max = Number(progressMax);
      if (dateFrom) params.date_from = dateFrom;
      if (dateTo) params.date_to = dateTo;

      const result = await studyPlanApi.getAll(params);

      let items: StudyPlan[] = [];
      let total = 0;

      if (Array.isArray(result)) {
        items = result;
        total = (result as any).total || (result as any).meta?.total || result.length;
      } else if (Array.isArray(result?.data)) {
        items = result.data;
        total = result.total || result.meta?.total || items.length;
      } else if (Array.isArray(result?.data?.data)) {
        items = result.data.data;
        total = result.data.total || result.data.meta?.total || result.total || items.length;
      } else if (result?.plans && Array.isArray(result.plans)) {
        items = result.plans;
        total = result.total || items.length;
      } else if (result?.items && Array.isArray(result.items)) {
        items = result.items;
        total = result.total || items.length;
      }

      const totalItems = total || items.length;
      const totalPages = Math.max(1, Math.ceil(totalItems / ITEMS_PER_PAGE));

      setCachedPlans(items);
      setLocalPage(1);
      setPagination({ page: 1, limit: ITEMS_PER_PAGE, total: totalItems, totalPages });
    } catch (err: any) {
      console.error("Failed to fetch study plans:", err);
      setError(err?.message || "Failed to load study plans.");
      setCachedPlans([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPlans();
    fetchStats();
  }, []);

  useEffect(() => {
    fetchPlans(searchQuery);
  }, [statusFilter, departmentFilter, examTypeFilter, progressMin, progressMax, dateFrom, dateTo]);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    setLocalPage(1);
    fetchPlans(query);
  };

  // ─── Client-side page change — no API call ──────────────
  const handlePageChange = (page: number) => {
    setLocalPage(page);
    setPagination(prev => ({ ...prev, page }));
  };

  const statusColors: Record<string, string> = {
    active: "bg-emerald-100 text-emerald-700 border-emerald-200",
    completed: "bg-blue-100 text-blue-700 border-blue-200",
    paused: "bg-amber-100 text-amber-700 border-amber-200",
    expired: "bg-red-100 text-red-700 border-red-200",
  };

  const columns: Column<StudyPlan>[] = [
    {
      key: "id",
      header: "Plan ID",
      render: (p) => <span className="font-mono text-sm text-slate-500">#{p.id}</span>,
    },
    {
      key: "student_name",
      header: "Student Name",
      render: (p) => <span className="font-medium text-slate-900">{p.student?.name || p.student_name || '-'}</span>,
    },
    {
      key: "department",
      header: "Department",
      render: (p) => <Badge variant="outline" className="bg-slate-50">{(typeof p.department === 'object' ? p.department?.name : p.department) || '-'}</Badge>,
    },
    {
      key: "exam_type",
      header: "Exam Type",
      render: (p) => <Badge variant="secondary">{p.purpose_label || p.purpose || p.exam_type || '-'}</Badge>,
    },
    {
      key: "target_duration_days",
      header: "Duration",
      render: (p) => <span className="text-slate-600">{(p.duration_days ?? p.target_duration_days) ? `${p.duration_days ?? p.target_duration_days}d` : '-'}</span>,
    },
    {
      key: "start_date",
      header: "Start Date",
      render: (p) => {
        const d = p.start_date || p.created_at;
        return <span className="text-slate-600">{d ? new Date(d).toLocaleDateString() : '-'}</span>;
      },
    },
    {
      key: "expected_completion_date",
      header: "Expected Completion",
      render: (p) => {
        const d = p.expected_completion_date || p.exam_date;
        return <span className="text-slate-600">{d ? new Date(d).toLocaleDateString() : '-'}</span>;
      },
    },
    {
      key: "current_progress",
      header: "Progress",
      render: (p) => {
        const progress = p.progress ?? p.current_progress ?? 0;
        return (
          <div className="flex items-center gap-2 min-w-[100px]">
            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  progress >= 80 ? "bg-emerald-500" :
                  progress >= 50 ? "bg-blue-500" :
                  progress >= 25 ? "bg-amber-500" : "bg-red-500"
                }`}
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="text-xs font-medium text-slate-600 w-10 text-right">{progress}%</span>
          </div>
        );
      },
    },
    {
      key: "completed_topics",
      header: "Completed",
      render: (p) => <span className="text-emerald-600 font-medium">{p.completed_tasks ?? p.completed_topics ?? 0}</span>,
    },
    {
      key: "remaining_topics",
      header: "Remaining",
      render: (p) => <span className="text-slate-500">{p.remaining_tasks ?? p.remaining_topics ?? 0}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (p) => (
        <Badge className={`capitalize ${statusColors[p.status] || "bg-slate-100"}`}>
          {p.status_label || p.status}
        </Badge>
      ),
    },
    {
      key: "last_activity",
      header: "Last Activity",
      render: (p) => (
        <span className="text-xs text-slate-500">
          {p.last_activity ? new Date(p.last_activity).toLocaleDateString() : p.updated_at ? new Date(p.updated_at).toLocaleDateString() : '-'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-violet-500 to-violet-600 text-white border-0">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-violet-100 text-xs font-medium">Active Plans</p>
                <p className="text-2xl font-bold">{stats?.active_plans ?? "-"}</p>
              </div>
              <ClipboardList className="h-8 w-8 text-violet-200" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-blue-500 to-blue-600 text-white border-0">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-blue-100 text-xs font-medium">Completed Plans</p>
                <p className="text-2xl font-bold">{stats?.completed_plans ?? "-"}</p>
              </div>
              <BookOpen className="h-8 w-8 text-blue-200" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-emerald-500 to-emerald-600 text-white border-0">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-emerald-100 text-xs font-medium">Currently Studying</p>
                <p className="text-2xl font-bold">{stats?.students_studying ?? "-"}</p>
              </div>
              <Users className="h-8 w-8 text-emerald-200" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-amber-500 to-amber-600 text-white border-0">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-amber-100 text-xs font-medium">Avg Completion Rate</p>
                <p className="text-2xl font-bold">{stats?.average_completion_rate ? `${Math.round(stats.average_completion_rate)}%` : "-"}</p>
              </div>
              <TrendingUp className="h-8 w-8 text-amber-200" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4">
        <div className="flex items-center justify-between mb-3">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="flex items-center gap-2 text-sm font-medium text-slate-700"
          >
            <Search className="h-4 w-4" />
            Filters
            <span className={`text-xs transition-transform ${showFilters ? "rotate-180" : ""}`}>▼</span>
          </button>
          {(statusFilter || departmentFilter || examTypeFilter || progressMin || progressMax || dateFrom || dateTo) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setStatusFilter("");
                setDepartmentFilter("");
                setExamTypeFilter("");
                setProgressMin("");
                setProgressMax("");
                setDateFrom("");
                setDateTo("");
              }}
              className="text-xs text-slate-500"
            >
              Clear Filters
            </Button>
          )}
        </div>
        {showFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1">
              <Label className="text-xs text-slate-500">Status</Label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-[#594fb6]/20"
              >
                <option value="">All Statuses</option>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="paused">Paused</option>
                <option value="expired">Expired</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-slate-500">Department</Label>
              <Input
                placeholder="Filter by department..."
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className="h-9 text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-slate-500">Exam Type</Label>
              <Input
                placeholder="e.g. Medical, Engineering..."
                value={examTypeFilter}
                onChange={(e) => setExamTypeFilter(e.target.value)}
                className="h-9 text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-slate-500">Progress Range</Label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={0}
                  max={100}
                  placeholder="Min"
                  value={progressMin}
                  onChange={(e) => setProgressMin(e.target.value)}
                  className="h-9 text-sm w-full"
                />
                <span className="text-slate-400">-</span>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  placeholder="Max"
                  value={progressMax}
                  onChange={(e) => setProgressMax(e.target.value)}
                  className="h-9 text-sm w-full"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-slate-500">Date Created From</Label>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="h-9 text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-slate-500">Date Created To</Label>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="h-9 text-sm"
              />
            </div>
          </div>
        )}
      </div>

      {/* Table */}
      <AdminDataTable
        title="Study Plans"
        description="Monitor and manage student study plans"
        columns={columns}
        data={displayedPlans}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={handlePageChange}
        onSearch={handleSearch}
        searchPlaceholder="Search by student name, ID, or plan ID..."
        onView={(plan) => router.push(`/admin/study-plans/${plan.id}`)}
        actions={[
          {
            label: "View Progress",
            icon: BarChart,
            onClick: (plan) => router.push(`/admin/study-plans/${plan.id}`),
          },
          {
            label: "View Timeline",
            icon: Calendar,
            onClick: (plan) => router.push(`/admin/study-plans/${plan.id}`),
          },
        ]}
        emptyMessage="No study plans found"
      />
    </div>
  );
}
