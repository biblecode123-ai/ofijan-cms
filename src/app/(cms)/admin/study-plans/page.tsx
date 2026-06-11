"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { studyAdminApi, departmentApi, type StudyPlan, type Department } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Search, Filter, BookOpen } from "lucide-react";

export default function AdminStudyPlansPage() {
  const router = useRouter();
  const [studyPlans, setStudyPlans] = useState<StudyPlan[]>([]);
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

      const response: any = await studyAdminApi.getPlans(params);
      const respData = response?.data ?? response;
      const items = Array.isArray(respData?.data) ? respData.data : (Array.isArray(respData) ? respData : []);
      setStudyPlans(items);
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
      setError(err.message || "Failed to load study plans");
      toast.error(err.message || "Failed to load study plans");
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

  const handleDelete = async (plan: StudyPlan) => {
    if (!confirm(`Are you sure you want to delete study plan for ${plan.student?.name || plan.student_id}?`)) return;
    try {
      await studyAdminApi.deletePlan(plan.id);
      toast.success("Study plan deleted successfully");
      fetchData(pagination.page);
    } catch (err: any) {
      toast.error(err.message || "Failed to delete study plan");
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge className="bg-green-100 text-green-700">Completed</Badge>;
      case 'in_progress':
        return <Badge className="bg-blue-100 text-blue-700">In Progress</Badge>;
      case 'cancelled':
        return <Badge className="bg-red-100 text-red-700">Cancelled</Badge>;
      case 'pending':
      default:
        return <Badge className="bg-yellow-100 text-yellow-700">Pending</Badge>;
    }
  };

  const columns: Column<StudyPlan>[] = [
    {
      key: "id",
      header: "ID",
      render: (p) => <span className="text-slate-500">#{p.id}</span>,
    },
    {
      key: "student",
      header: "Student",
      render: (p) => (
        <span className="font-medium text-slate-900">
          {safeRender(p.student?.name || `User #${p.student_id}`)}
        </span>
      ),
    },
    {
      key: "department",
      header: "Department",
      render: (p) => {
        const dept = p.department?.name || departments.find(d => d.id === p.department_id)?.name || "Unknown";
        return <span className="text-slate-600">{safeRender(dept)}</span>;
      },
    },
    {
      key: "purpose",
      header: "Purpose",
      render: (p) => <span className="text-slate-700">{safeRender(p.purpose)}</span>,
    },
    {
      key: "exam_date",
      header: "Exam Date",
      render: (p) => (
        <div className="flex items-center gap-1.5 text-slate-600 text-sm">
          {p.exam_date ? new Date(p.exam_date).toLocaleDateString() : "—"}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (p) => getStatusBadge(p.status),
    },
    {
      key: "created_at",
      header: "Created Date",
      render: (p) => <span className="text-slate-500 text-sm">{p.created_at ? new Date(p.created_at).toLocaleDateString() : "—"}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <BookOpen className="h-6 w-6 text-[#594fb6]" />
          Study Plans Management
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
                placeholder="Student name or ID..."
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
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Purpose</label>
            <Input
              placeholder="Search purpose..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9"
            />
          </div>
        </div>
      </div>

      <AdminDataTable
        title="Study Plans"
        description="View and manage student study plans"
        columns={columns}
        data={studyPlans}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={handlePageChange}
        searchPlaceholder="Use advanced filters above..."
        onView={(p) => router.push(`/admin/study-plans/${p.id}`)}
        onDelete={handleDelete}
        emptyMessage="No study plans found matching your filters."
      />
    </div>
  );
}
