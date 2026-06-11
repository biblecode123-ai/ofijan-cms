"use client";

import React, { useEffect, useState, useCallback } from "react";
import { studyAdminApi } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Search, Clock, Eye } from "lucide-react";

interface Session {
  id: number;
  student: { id: number; name: string };
  task: { id: number; title: string };
  started_at: string;
  ended_at: string | null;
  actual_minutes: number | null;
  status: string;
}

export default function AdminStudySessionsPage() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({
    department_id: "",
    status: "all",
    date_from: "",
    date_to: "",
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  const fetchSessions = useCallback(async (page = 1) => {
    setLoading(true);
    setError(null);

    try {
      const params: Record<string, any> = {
        page,
        limit: pagination.limit,
      };

      if (search) params.q = search;
      if (filters.department_id && filters.department_id !== "all") params.department_id = filters.department_id;
      if (filters.status !== "all") params.status = filters.status;
      if (filters.date_from) params.date_from = filters.date_from;
      if (filters.date_to) params.date_to = filters.date_to;

      const response: any = await studyAdminApi.getSessions(params);

      const responsePagination = response?.pagination ?? {};
      const items = Array.isArray(response?.data) ? response.data : [];
      const total = responsePagination.total ?? response?.total ?? items.length;
      const lastPage = responsePagination.total_pages ?? response?.last_page ?? (Math.ceil(total / pagination.limit) || 1);

      setSessions(items);
      setPagination(prev => ({
        ...prev,
        total,
        totalPages: lastPage,
        page: typeof responsePagination.current_page === "number" ? responsePagination.current_page : page,
      }));
    } catch (err: any) {
      console.error("[StudySessions] Fetch error:", err);
      setError(err.message || "Failed to load study sessions");
      toast.error("Failed to load study sessions");
    } finally {
      setLoading(false);
    }
  }, [search, filters, pagination.limit]);

  useEffect(() => {
    fetchSessions(pagination.page);
  }, []);

  const handleRetry = () => {
    fetchSessions(pagination.page);
  };

  const handlePageChange = (page: number) => {
    fetchSessions(page);
  };

  const applyFilters = () => {
    setPagination(prev => ({ ...prev, page: 1 }));
    fetchSessions(1);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge className="bg-yellow-100 text-yellow-700 border-yellow-200">Active</Badge>;
      case "completed":
        return <Badge className="bg-green-100 text-green-700 border-green-200">Completed</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const columns: Column<Session>[] = [
    {
      key: "student",
      header: "Student",
      render: (s) => (
        <span className="font-medium text-slate-900">
          {safeRender(s.student?.name || "Unknown")}
        </span>
      ),
    },
    {
      key: "task",
      header: "Task Title",
      render: (s) => (
        <span className="text-slate-700">{safeRender(s.task?.title || "Unknown")}</span>
      ),
    },
    {
      key: "started_at",
      header: "Started At",
      render: (s) => (
        <span className="text-slate-600 text-sm">{s.started_at ? new Date(s.started_at).toLocaleString() : "-"}</span>
      ),
    },
    {
      key: "ended_at",
      header: "Ended At",
      render: (s) => (
        <span className="text-slate-600 text-sm">{s.ended_at ? new Date(s.ended_at).toLocaleString() : "-"}</span>
      ),
    },
    {
      key: "actual_minutes",
      header: "Actual Minutes",
      render: (s) => (
        <span className="text-slate-700">{s.actual_minutes ?? "-"}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (s) => getStatusBadge(s.status),
    },
    {
      key: "actions",
      header: "Actions",
      render: (s) => (
        <Button variant="ghost" size="sm" asChild>
          <a href={`/admin/study-tasks/${s.task?.id}`}>
            <Eye className="h-4 w-4 mr-1" />
            View
          </a>
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <Clock className="h-6 w-6 text-[#594fb6]" />
          Study Sessions
        </h2>
      </div>

      <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-700 mb-2">
          <Search className="h-4 w-4" /> Filters
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Search</label>
            <Input
              placeholder="Search by student or task..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") applyFilters(); }}
              className="h-9"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Department</label>
            <Select
              value={filters.department_id}
              onValueChange={(val) => setFilters(prev => ({ ...prev, department_id: val }))}
            >
              <SelectTrigger className="h-9">
                <SelectValue placeholder="All Departments" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Departments</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Date From</label>
            <Input
              type="date"
              value={filters.date_from}
              onChange={(e) => setFilters(prev => ({ ...prev, date_from: e.target.value }))}
              className="h-9"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Date To</label>
            <Input
              type="date"
              value={filters.date_to}
              onChange={(e) => setFilters(prev => ({ ...prev, date_to: e.target.value }))}
              className="h-9"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Status</label>
            <Select
              value={filters.status}
              onValueChange={(val) => setFilters(prev => ({ ...prev, status: val }))}
            >
              <SelectTrigger className="h-9">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-end">
            <Button onClick={applyFilters} className="h-9" disabled={loading}>
              Apply Filters
            </Button>
          </div>
        </div>
      </div>

      <AdminDataTable
        title="Study Sessions"
        description="View and monitor student study sessions"
        columns={columns}
        data={sessions}
        loading={loading}
        error={error}
        pagination={{
          page: pagination.page,
          limit: pagination.limit,
          total: pagination.total,
          totalPages: pagination.totalPages,
        }}
        onPageChange={handlePageChange}
        onRetry={handleRetry}
        emptyMessage="No study sessions found"
      />
    </div>
  );
}
