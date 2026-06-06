"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { departmentApi, type Department } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Filter, ClipboardList } from "lucide-react";

// Mock types
export interface StudyTask {
  id: number;
  task_date: string;
  student_id: number;
  student: { id: number; name: string };
  department_id: number;
  department: { id: number; name: string };
  course: string;
  chapter: string;
  topic: string;
  status: "completed" | "pending" | "missed";
  created_at: string;
}

// Mock API
const studyTaskApi = {
  getAll: async (): Promise<StudyTask[]> => {
    // Return mock data
    return [
      {
        id: 1,
        task_date: "2026-06-05",
        student_id: 101,
        student: { id: 101, name: "John Doe" },
        department_id: 1,
        department: { id: 1, name: "Computer Science" },
        course: "Data Structures",
        chapter: "Trees",
        topic: "Binary Search Trees",
        status: "completed",
        created_at: new Date().toISOString(),
      },
      {
        id: 2,
        task_date: "2026-06-06",
        student_id: 102,
        student: { id: 102, name: "Jane Smith" },
        department_id: 2,
        department: { id: 2, name: "Mathematics" },
        course: "Calculus I",
        chapter: "Derivatives",
        topic: "Chain Rule",
        status: "pending",
        created_at: new Date().toISOString(),
      },
      {
        id: 3,
        task_date: "2026-06-01",
        student_id: 103,
        student: { id: 103, name: "Alice Johnson" },
        department_id: 1,
        department: { id: 1, name: "Computer Science" },
        course: "Algorithms",
        chapter: "Sorting",
        topic: "Quick Sort",
        status: "missed",
        created_at: new Date().toISOString(),
      }
    ];
  },
  delete: async (id: number): Promise<void> => {
    return new Promise(resolve => setTimeout(resolve, 500));
  }
};

export default function AdminStudyTasksPage() {
  const router = useRouter();
  const [studyTasks, setStudyTasks] = useState<StudyTask[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [filterDepartment, setFilterDepartment] = useState<number | "">("");
  const [filterDate, setFilterDate] = useState<string>("");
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
      try {
        const depsData: any = await departmentApi.getAllSimple();
        const depsList = Array.isArray(depsData) ? depsData : (depsData?.data && Array.isArray(depsData.data) ? depsData.data : []);
        setDepartments(depsList.length > 0 ? depsList : [
          { id: 1, name: "Computer Science", code: "CS", description: "" },
          { id: 2, name: "Mathematics", code: "MATH", description: "" }
        ]);
      } catch {
        setDepartments([
          { id: 1, name: "Computer Science", code: "CS", description: "" },
          { id: 2, name: "Mathematics", code: "MATH", description: "" }
        ]);
      }

      // Fetch study tasks
      const tasks = await studyTaskApi.getAll();
      setStudyTasks(tasks);
    } catch (err: any) {
      console.error("Failed to fetch study tasks:", err);
      setError(err.message || "Failed to load study tasks");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredTasks = useMemo(() => {
    let result = [...studyTasks];

    if (filterDepartment) {
      result = result.filter(p => p.department_id === filterDepartment);
    }

    if (filterDate) {
      result = result.filter(p => p.task_date === filterDate);
    }

    if (filterStatus && filterStatus !== "all") {
      result = result.filter(p => p.status === filterStatus);
    }

    return result;
  }, [studyTasks, filterDepartment, filterDate, filterStatus]);

  useEffect(() => {
    const total = filteredTasks.length;
    const totalPages = Math.max(Math.ceil(total / pagination.limit), 1);
    const newPage = pagination.page > totalPages ? 1 : pagination.page;
    setPagination(prev => ({ ...prev, total, totalPages, page: newPage }));
  }, [filteredTasks.length, pagination.limit]);

  const paginatedTasks = useMemo(() => {
    const start = (pagination.page - 1) * pagination.limit;
    return filteredTasks.slice(start, start + pagination.limit);
  }, [filteredTasks, pagination.page, pagination.limit]);

  const handlePageChange = (page: number) => {
    setPagination(prev => ({ ...prev, page }));
  };

  const handleClearFilters = () => {
    setFilterDepartment("");
    setFilterDate("");
    setFilterStatus("all");
  };

  const handleDelete = async (task: StudyTask) => {
    if (!confirm(`Are you sure you want to delete this study task for ${task.student?.name || task.student_id}?`)) return;

    try {
      await studyTaskApi.delete(task.id);
      toast.success("Study task deleted successfully");
      // Fallback for mock mode
      setStudyTasks(prev => prev.filter(p => p.id !== task.id));
    } catch (err: any) {
      toast.error(err.message || "Failed to delete study task");
    }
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

  const columns: Column<StudyTask>[] = [
    {
      key: "task_date",
      header: "Task Date",
      render: (p) => (
        <div className="flex items-center gap-1.5 text-slate-600 text-sm">
          {new Date(p.task_date).toLocaleDateString()}
        </div>
      ),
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
      key: "course",
      header: "Course",
      render: (p) => <span className="text-slate-700">{safeRender(p.course)}</span>,
    },
    {
      key: "chapter",
      header: "Chapter",
      render: (p) => <span className="text-slate-700">{safeRender(p.chapter)}</span>,
    },
    {
      key: "topic",
      header: "Topic",
      render: (p) => <span className="text-slate-600">{safeRender(p.topic)}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (p) => getStatusBadge(p.status),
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

      {/* Filters */}
      <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-700 mb-2">
          <Filter className="h-4 w-4" /> Filters
          {(filterDepartment || filterDate || filterStatus !== 'all') && (
            <Button variant="ghost" size="sm" onClick={handleClearFilters} className="ml-auto text-xs h-8 text-slate-500">
              Clear Filters
            </Button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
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
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Date</label>
            <Input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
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
        data={paginatedTasks}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={handlePageChange}
        searchPlaceholder="Use advanced filters above..."
        onView={(p) => router.push(`/admin/study-tasks/${p.id}`)}
        onDelete={handleDelete}
        emptyMessage="No study tasks found matching your filters."
      />
    </div>
  );
}
