"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { studyAdminApi, departmentApi, type StudyPlanTask, type Department } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Filter, ClipboardList, Search } from "lucide-react";

export default function AdminStudyTasksPage() {
  const router = useRouter();
  const [tasks, setTasks] = useState<StudyPlanTask[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [filterDepartment, setFilterDepartment] = useState<number | "">("");
  const [filterStatus, setFilterStatus] = useState<string>("all");

  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  const fetchData = useCallback(async (page = 1) => {
    try {
      setLoading(true);
      setError(null);

      const params: Record<string, any> = { page, limit: pagination.limit };
      if (search) params.search = search;
      if (filterDepartment) params.department_id = filterDepartment;
      if (filterStatus && filterStatus !== "all") params.status = filterStatus;

      const response: any = await studyAdminApi.getTasks(params);
      const respData = response?.data ?? response;
      const items = Array.isArray(respData?.data) ? respData.data : (Array.isArray(respData) ? respData : []);
      setTasks(items);
      setPagination(prev => ({
        ...prev,
        page: respData.current_page ?? page,
        total: respData.total ?? items.length,
        totalPages: respData.total_pages ?? respData.last_page ?? (Math.ceil((respData.total ?? items.length) / pagination.limit) || 1),
      }));

      if (!departments.length) {
        try {
          const depsData: any = await departmentApi.getAllSimple();
          setDepartments(Array.isArray(depsData) ? depsData : (depsData?.data && Array.isArray(depsData.data) ? depsData.data : []));
        } catch { /* ignore */ }
      }
    } catch (err: any) {
      setError(err.message || "Failed to load study tasks");
      toast.error(err.message || "Failed to load study tasks");
    } finally {
      setLoading(false);
    }
  }, [search, filterDepartment, filterStatus, pagination.limit, departments.length]);

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (!loading) fetchData(1);
  }, [search, filterDepartment, filterStatus]);

  const handlePageChange = (page: number) => {
    fetchData(page);
  };

  const handleClearFilters = () => {
    setSearch("");
    setFilterDepartment("");
    setFilterStatus("all");
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge className="bg-green-100 text-green-700">Completed</Badge>;
      case 'missed':
        return <Badge className="bg-red-100 text-red-700">Missed</Badge>;
      case 'pending':
      default:
        return <Badge className="bg-yellow-100 text-yellow-700">Pending</Badge>;
    }
  };

  const columns: Column<StudyPlanTask>[] = [
    {
      key: "scheduled_date",
      header: "Scheduled Date",
      render: (p) => (
        <div className="flex items-center gap-1.5 text-slate-600 text-sm">
          {p.scheduled_date ? new Date(p.scheduled_date).toLocaleDateString() : "—"}
        </div>
      ),
    },
    {
      key: "student",
      header: "Student",
      render: (p) => (
        <span className="font-medium text-slate-900">
          {safeRender(p.studyPlan?.student?.name || `User #${p.studyPlan?.student_id}`)}
        </span>
      ),
    },
    {
      key: "department",
      header: "Department",
      render: (p) => {
        const dept = p.studyPlan?.department?.name || departments.find(d => d.id === p.studyPlan?.department_id)?.name || "Unknown";
        return <span className="text-slate-600">{safeRender(dept)}</span>;
      },
    },
    {
      key: "title",
      header: "Task Title",
      render: (p) => <span className="text-slate-700 font-medium">{safeRender(p.title)}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (p) => getStatusBadge(p.status),
    },
    {
      key: "created_at",
      header: "Created",
      render: (p) => <span className="text-slate-500 text-sm">{p.created_at ? new Date(p.created_at).toLocaleDateString() : "—"}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <ClipboardList className="h-6 w-6 text-[#594fb6]" />
          Study Tasks
        </h2>
      </div>

      <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-700 mb-2">
          <Filter className="h-4 w-4" /> Filters
          {(search || filterDepartment || filterStatus !== 'all') && (
            <Button variant="ghost" size="sm" onClick={handleClearFilters} className="ml-auto text-xs h-8 text-slate-500">
              Clear Filters
            </Button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Search</label>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Student or task..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-9 pl-9"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Department</label>
            <select
              className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-950"
              value={filterDepartment}
              onChange={(e) => setFilterDepartment(e.target.value ? Number(e.target.value) : "")}
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Status</label>
            <select
              className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-950"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending Tasks</option>
              <option value="completed">Completed Tasks</option>
              <option value="missed">Missed Tasks</option>
            </select>
          </div>
        </div>
      </div>

      <AdminDataTable
        title="Study Tasks"
        description="View and manage daily study tasks for students"
        columns={columns}
        data={tasks}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={handlePageChange}
        searchPlaceholder="Use advanced filters above..."
        onView={(p) => router.push(`/admin/study-tasks/${p.id}`)}
        emptyMessage="No study tasks found matching your filters."
      />
    </div>
  );
}
