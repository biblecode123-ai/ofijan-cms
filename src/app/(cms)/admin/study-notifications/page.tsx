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
import { Search, Bell, BellOff } from "lucide-react";

interface Notification {
  id: number;
  student: { id: number; name: string };
  type: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

const getTypeBadge = (type: string) => {
  switch (type) {
    case "reminder":
      return <Badge className="bg-blue-100 text-blue-700 border-blue-200">Reminder</Badge>;
    case "missed":
      return <Badge className="bg-red-100 text-red-700 border-red-200">Missed</Badge>;
    case "reschedule":
      return <Badge className="bg-yellow-100 text-yellow-700 border-yellow-200">Reschedule</Badge>;
    case "suggestion":
      return <Badge className="bg-purple-100 text-purple-700 border-purple-200">Suggestion</Badge>;
    default:
      return <Badge variant="outline">{type}</Badge>;
  }
};

const getReadBadge = (isRead: boolean) => {
  return isRead ? (
    <Badge className="bg-green-100 text-green-700 border-green-200">Read</Badge>
  ) : (
    <Badge className="bg-yellow-100 text-yellow-700 border-yellow-200">Unread</Badge>
  );
};

export default function AdminStudyNotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({
    type: "all",
    is_read: "all",
    date_from: "",
    date_to: "",
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  const fetchNotifications = useCallback(async (page = 1) => {
    setLoading(true);
    setError(null);

    try {
      const params: Record<string, any> = {
        page,
        limit: pagination.limit,
      };

      if (search) params.q = search;
      if (filters.type !== "all") params.type = filters.type;
      if (filters.is_read !== "all") params.is_read = filters.is_read === "true";
      if (filters.date_from) params.date_from = filters.date_from;
      if (filters.date_to) params.date_to = filters.date_to;

      const response: any = await studyAdminApi.getNotifications(params);

      const items = Array.isArray(response?.data) ? response.data : [];
      const total = response?.total ?? items.length;
      const lastPage = response?.last_page ?? (Math.ceil(total / pagination.limit) || 1);

      setNotifications(items);
      setPagination((prev) => ({
        ...prev,
        total,
        totalPages: lastPage,
        page: typeof response?.current_page === "number" ? response.current_page : page,
      }));
    } catch (err: any) {
      console.error("[StudyNotifications] Fetch error:", err);
      setError(err.message || "Failed to load notifications");
      toast.error("Failed to load notifications");
    } finally {
      setLoading(false);
    }
  }, [search, filters, pagination.limit]);

  useEffect(() => {
    fetchNotifications(pagination.page);
  }, []);

  const handleRetry = () => {
    fetchNotifications(pagination.page);
  };

  const handlePageChange = (page: number) => {
    fetchNotifications(page);
  };

  const applyFilters = () => {
    setPagination((prev) => ({ ...prev, page: 1 }));
    fetchNotifications(1);
  };

  const columns: Column<Notification>[] = [
    {
      key: "student",
      header: "Student",
      render: (n) => (
        <span className="font-medium text-slate-900">
          {safeRender(n.student?.name || "Unknown")}
        </span>
      ),
    },
    {
      key: "type",
      header: "Type",
      render: (n) => getTypeBadge(n.type),
    },
    {
      key: "title",
      header: "Title",
      render: (n) => (
        <span className="text-slate-700">{safeRender(n.title)}</span>
      ),
    },
    {
      key: "message",
      header: "Message",
      render: (n) => (
        <span className="text-slate-600 text-sm">
          {n.message && n.message.length > 80
            ? n.message.slice(0, 80) + "..."
            : n.message || "-"}
        </span>
      ),
    },
    {
      key: "created_at",
      header: "Created Date",
      render: (n) => (
        <span className="text-slate-600 text-sm">
          {n.created_at ? new Date(n.created_at).toLocaleDateString() : "-"}
        </span>
      ),
    },
    {
      key: "is_read",
      header: "Read Status",
      render: (n) => getReadBadge(n.is_read),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <Bell className="h-6 w-6 text-[#594fb6]" />
          Study Notifications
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
              placeholder="Search by student name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") applyFilters(); }}
              className="h-9"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Type</label>
            <Select
              value={filters.type}
              onValueChange={(val) => setFilters((prev) => ({ ...prev, type: val }))}
            >
              <SelectTrigger className="h-9">
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="reminder">Reminder</SelectItem>
                <SelectItem value="missed">Missed</SelectItem>
                <SelectItem value="reschedule">Reschedule</SelectItem>
                <SelectItem value="suggestion">Suggestion</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Read Status</label>
            <Select
              value={filters.is_read}
              onValueChange={(val) => setFilters((prev) => ({ ...prev, is_read: val }))}
            >
              <SelectTrigger className="h-9">
                <SelectValue placeholder="All" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="true">Read</SelectItem>
                <SelectItem value="false">Unread</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Date From</label>
            <Input
              type="date"
              value={filters.date_from}
              onChange={(e) => setFilters((prev) => ({ ...prev, date_from: e.target.value }))}
              className="h-9"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Date To</label>
            <Input
              type="date"
              value={filters.date_to}
              onChange={(e) => setFilters((prev) => ({ ...prev, date_to: e.target.value }))}
              className="h-9"
            />
          </div>
          <div className="flex items-end">
            <Button onClick={applyFilters} className="h-9" disabled={loading}>
              Apply Filters
            </Button>
          </div>
        </div>
      </div>

      <AdminDataTable
        title="Notifications"
        description="Monitor study plan notifications sent to students"
        columns={columns}
        data={notifications}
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
        emptyMessage="No notifications found"
      />
    </div>
  );
}
