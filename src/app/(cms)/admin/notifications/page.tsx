"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { notificationApi, departmentApi, type Department } from "@/lib/api";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Filter, Bell, ArrowLeft, Trash2, Target, GraduationCap, Calendar, BookOpen } from "lucide-react";
import { toast } from "sonner";

// Notification interface (same as header)
interface Notification {
  id: number;
  title: string;
  message: string;
  type: "info" | "success" | "warning" | "danger";
  is_read: boolean;
  time_ago: string; // already formatted string from backend
  data?: any;
}

export default function AdminNotificationsPage() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [filterType, setFilterType] = useState<string>("all");
  const [filterDate, setFilterDate] = useState<string>("");
  const [filterDepartment, setFilterDepartment] = useState<number | "">("");
  const [departments, setDepartments] = useState<Department[]>([]);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await notificationApi.getAll();
      setNotifications(data);
      // Fetch departments for filter
      try {
        const depsData: any = await departmentApi.getAllSimple();
        const depsList = Array.isArray(depsData) ? depsData : (depsData?.data && Array.isArray(depsData.data) ? depsData.data : []);
        setDepartments(depsList);
      } catch {
        // Silent fail for departments
      }
    } catch (err: any) {
      console.error("Failed to fetch notifications:", err);
      setError(err.message || "Failed to load notifications");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filtered = useMemo(() => {
    let result = [...notifications];
    if (filterType && filterType !== "all") {
      result = result.filter((n) => n.type === filterType);
    }
    if (filterDate) {
      // Assume time_ago contains date string like "2026-06-05 14:23"
      result = result.filter((n) => n.time_ago.startsWith(filterDate));
    }
    return result;
  }, [notifications, filterType, filterDate]);

  const handleMarkAllRead = async () => {
    try {
      await notificationApi.markAllAsRead();
      toast.success("All notifications marked as read");
      // Optimistically update UI
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch (err: any) {
      toast.error(err.message || "Failed to mark all as read");
    }
  };

  const getReadBadge = (isRead: boolean) => {
    return isRead ? (
      <Badge className="bg-gray-100 text-gray-700">Read</Badge>
    ) : (
      <Badge className="bg-blue-100 text-blue-700">Unread</Badge>
    );
  };

  const getTypeBadge = (type: Notification["type"]) => {
    const map: Record<string, string> = {
      info: "bg-indigo-100 text-indigo-700",
      success: "bg-green-100 text-green-700",
      warning: "bg-yellow-100 text-yellow-700",
      danger: "bg-red-100 text-red-700",
    };
    return <Badge className={map[type] || "bg-gray-100 text-gray-700"}>{type}</Badge>;
  };

  const columns: Column<Notification>[] = [
    {
      key: "type",
      header: "Type",
      render: (n) => getTypeBadge(n.type),
    },
    {
      key: "title",
      header: "Title",
      render: (n) => <span className="font-medium text-slate-900">{n.title}</span>,
    },
    {
      key: "message",
      header: "Message",
      render: (n) => <span className="text-slate-600">{n.message}</span>,
    },
    {
      key: "date",
      header: "Date",
      render: (n) => <span className="text-slate-500 text-sm">{n.time_ago}</span>,
    },
    {
      key: "read",
      header: "Read Status",
      render: (n) => getReadBadge(n.is_read),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Bell className="h-6 w-6 text-[#594fb6]" /> Admin Notifications
        </h2>
        <Button variant="outline" onClick={handleMarkAllRead}>
          Mark all as read
        </Button>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-lg border shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-700 mb-2">
          <Filter className="h-4 w-4" /> Filters
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Type</label>
            <select
              className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-950"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
            >
              <option value="all">All Types</option>
              <option value="info">Info</option>
              <option value="success">Success</option>
              <option value="warning">Warning</option>
              <option value="danger">Danger</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Date</label>
            <Input type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} className="h-9" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Department</label>
            <select
              className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-950"
              value={filterDepartment}
              onChange={(e) => setFilterDepartment(e.target.value ? Number(e.target.value) : "")}
            >
              <option value="all">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <AdminDataTable
        title="Notifications"
        description="Manage system notifications sent to users"
        columns={columns}
        data={filtered}
        loading={loading}
        error={error}
        pagination={{ page: 1, limit: 20, total: filtered.length, totalPages: Math.max(Math.ceil(filtered.length / 20), 1) }}
        onPageChange={() => {}}
        emptyMessage="No notifications match the current filters."
      />
    </div>
  );
}
