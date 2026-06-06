"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { studyPlanApi, departmentApi, type StudyPlan, type Department } from "@/lib/api";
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

  // Filters
  const [searchStudent, setSearchStudent] = useState("");
  const [searchPurpose, setSearchPurpose] = useState("");
  const [filterDepartment, setFilterDepartment] = useState<number | "">("");
  const [filterStatus, setFilterStatus] = useState<string>("all");

  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      // Fetch departments for filter
      const depsData: any = await departmentApi.getAllSimple();
      const depsList = Array.isArray(depsData) ? depsData : (depsData?.data && Array.isArray(depsData.data) ? depsData.data : []);
      setDepartments(depsList);

      // Fetch study plans
      const plans = await studyPlanApi.getAll();
      setStudyPlans(Array.isArray(plans) ? plans : []);
    } catch (err: any) {
      console.error("Failed to fetch study plans:", err);
      setError(err.message || "Failed to load study plans");
      // Since backend might not have this endpoint yet, provide a mock fallback for testing the UI
      setStudyPlans([
        {
          id: 1,
          student_id: 101,
          student: { id: 101, name: "John Doe" },
          department_id: 1,
          department: { id: 1, name: "Computer Science" },
          purpose: "Midterm Preparation",
          exam_date: "2026-07-15",
          status: "in_progress",
          created_at: new Date().toISOString(),
          progress: 45
        },
        {
          id: 2,
          student_id: 102,
          student: { id: 102, name: "Jane Smith" },
          department_id: 2,
          department: { id: 2, name: "Mathematics" },
          purpose: "Finals",
          exam_date: "2026-08-20",
          status: "pending",
          created_at: new Date().toISOString(),
          progress: 0
        }
      ]);
      setDepartments([
        { id: 1, name: "Computer Science", college_id: 0, created_at: "" },
        { id: 2, name: "Mathematics", college_id: 0, created_at: "" }
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredPlans = useMemo(() => {
    let result = [...studyPlans];

    if (searchStudent) {
      const q = searchStudent.toLowerCase();
      result = result.filter(p => p.student?.name?.toLowerCase().includes(q) || String(p.student_id).includes(q));
    }

    if (searchPurpose) {
      const q = searchPurpose.toLowerCase();
      result = result.filter(p => p.purpose?.toLowerCase().includes(q));
    }

    if (filterDepartment) {
      result = result.filter(p => p.department_id === filterDepartment);
    }

    if (filterStatus && filterStatus !== "all") {
      result = result.filter(p => p.status === filterStatus);
    }

    return result;
  }, [studyPlans, searchStudent, searchPurpose, filterDepartment, filterStatus]);

  useEffect(() => {
    const total = filteredPlans.length;
    const totalPages = Math.max(Math.ceil(total / pagination.limit), 1);
    const newPage = pagination.page > totalPages ? 1 : pagination.page;
    setPagination(prev => ({ ...prev, total, totalPages, page: newPage }));
  }, [filteredPlans.length, pagination.limit]);

  const paginatedPlans = useMemo(() => {
    const start = (pagination.page - 1) * pagination.limit;
    return filteredPlans.slice(start, start + pagination.limit);
  }, [filteredPlans, pagination.page, pagination.limit]);

  const handlePageChange = (page: number) => {
    setPagination(prev => ({ ...prev, page }));
  };

  const handleClearFilters = () => {
    setSearchStudent("");
    setSearchPurpose("");
    setFilterDepartment("");
    setFilterStatus("all");
  };

  const handleDelete = async (plan: StudyPlan) => {
    if (!confirm(`Are you sure you want to delete study plan for ${plan.student?.name || plan.student_id}?`)) return;

    try {
      await studyPlanApi.delete(plan.id);
      toast.success("Study plan deleted successfully");
      fetchData();
    } catch (err: any) {
      toast.error(err.message || "Failed to delete study plan");
      // Fallback for mock mode
      setStudyPlans(prev => prev.filter(p => p.id !== plan.id));
      toast.success("Study plan deleted (mock)");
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
          {new Date(p.exam_date).toLocaleDateString()}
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
      render: (p) => <span className="text-slate-500 text-sm">{new Date(p.created_at).toLocaleDateString()}</span>,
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

      {/* Filters */}
      <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-700 mb-2">
          <Filter className="h-4 w-4" /> Filters
          {(searchStudent || searchPurpose || filterDepartment || filterStatus !== 'all') && (
            <Button variant="ghost" size="sm" onClick={handleClearFilters} className="ml-auto text-xs h-8 text-slate-500">
              Clear Filters
            </Button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Student</label>
            <Input
              placeholder="Search student..."
              value={searchStudent}
              onChange={(e) => setSearchStudent(e.target.value)}
              className="h-9"
            />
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
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Purpose</label>
            <Input
              placeholder="Search purpose..."
              value={searchPurpose}
              onChange={(e) => setSearchPurpose(e.target.value)}
              className="h-9"
            />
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
        </div>
      </div>

      <AdminDataTable
        title="Study Plans"
        description="View and manage student study plans"
        columns={columns}
        data={paginatedPlans}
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
