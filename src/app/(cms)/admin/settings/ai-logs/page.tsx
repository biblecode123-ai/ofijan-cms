"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ArrowLeft,
  RefreshCw,
  Search,
  Terminal,
  Code2,
  List,
  ShieldAlert,
  AlertCircle,
  Clock,
  User as UserIcon,
} from "lucide-react";
import { adminApi } from "@/lib/api";

interface ActivityLog {
  id: number | string;
  activity_type?: string;
  activity_type_label?: string;
  activity_description?: string;
  description?: string;
  activity_category?: string;
  duration_formatted?: string;
  duration_seconds?: number;
  ip_address?: string;
  created_at?: string;
  student?: { name?: string; email?: string } | null;
  student_name?: string;
  user_name?: string;
}

function actorName(log: ActivityLog): string {
  return log.student?.name || log.student_name || log.user_name || "Guest / System";
}

function formatTime(value?: string): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString();
}

const CATEGORY_OPTIONS = [
  { value: "all", label: "All categories" },
  { value: "authentication", label: "Authentication" },
  { value: "academic", label: "Academic" },
  { value: "content", label: "Content" },
  { value: "interaction", label: "Interaction" },
  { value: "user_management", label: "User management" },
  { value: "general", label: "General" },
];

export default function AiLogsPage() {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [limit, setLimit] = useState(50);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [view, setView] = useState<"table" | "raw">("table");

  const fetchLogs = useCallback(async (nextLimit: number) => {
    try {
      setLoading(true);
      setError(null);
      const res: any = await adminApi.getActivityLogs(nextLimit);
      const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
      setLogs(list);
    } catch (err) {
      console.error("Failed to load activity logs:", err);
      setError(err instanceof Error ? err.message : "Failed to load activity logs.");
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLogs(limit);
  }, [fetchLogs, limit]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (category !== "all" && (log.activity_category || "general") !== category) return false;
      if (!q) return true;
      const haystack = [
        actorName(log),
        log.activity_type,
        log.activity_type_label,
        log.activity_description,
        log.description,
        log.ip_address,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [logs, search, category]);

  const uniqueActors = useMemo(
    () => new Set(logs.map((l) => l.student?.email || l.student?.name || l.student_name || "guest")).size,
    [logs]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/admin/settings">
            <Button variant="ghost" size="icon" className="rounded-xl" aria-label="Back to settings">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-rose-50 rounded-2xl">
              <Terminal className="h-6 w-6 text-rose-600" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">AI Logs</h1>
              <p className="text-slate-500 text-sm">
                Recent platform activity records for monitoring and troubleshooting
              </p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-slate-200 p-1">
            <Button
              size="sm"
              variant={view === "table" ? "secondary" : "ghost"}
              className="h-7 gap-1.5"
              onClick={() => setView("table")}
            >
              <List className="h-3.5 w-3.5" /> Table
            </Button>
            <Button
              size="sm"
              variant={view === "raw" ? "secondary" : "ghost"}
              className="h-7 gap-1.5"
              onClick={() => setView("raw")}
            >
              <Code2 className="h-3.5 w-3.5" /> Raw
            </Button>
          </div>
          <Button variant="outline" size="sm" onClick={() => fetchLogs(limit)} disabled={loading} className="gap-2">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="cms-kpi p-4 flex items-center gap-3">
          <Terminal className="h-5 w-5 text-slate-400" />
          <div>
            <p className="cms-tag">Records shown</p>
            <p className="font-mono text-xl font-semibold tabular-nums text-slate-900">
              {filtered.length}
            </p>
          </div>
        </div>
        <div className="cms-kpi p-4 flex items-center gap-3">
          <UserIcon className="h-5 w-5 text-slate-400" />
          <div>
            <p className="cms-tag">Unique actors</p>
            <p className="font-mono text-xl font-semibold tabular-nums text-slate-900">{uniqueActors}</p>
          </div>
        </div>
        <div className="cms-kpi p-4 flex items-center gap-3">
          <Clock className="h-5 w-5 text-slate-400" />
          <div>
            <p className="cms-tag">Latest record</p>
            <p className="text-sm font-semibold text-slate-900 truncate">
              {logs[0] ? formatTime(logs[0].created_at) : "—"}
            </p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search by user, activity, or IP..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 rounded-xl"
          />
        </div>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-full sm:w-48 rounded-xl">
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          <SelectContent>
            {CATEGORY_OPTIONS.map((c) => (
              <SelectItem key={c.value} value={c.value}>
                {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={String(limit)} onValueChange={(v) => setLimit(Number(v))}>
          <SelectTrigger className="w-full sm:w-36 rounded-xl">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="25">Last 25</SelectItem>
            <SelectItem value="50">Last 50</SelectItem>
            <SelectItem value="100">Last 100</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {error && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <ShieldAlert className="h-5 w-5 text-red-600 shrink-0" />
              <div>
                <p className="font-semibold text-red-900 text-sm">Could not load activity logs</p>
                <p className="text-xs text-red-700">{error}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => fetchLogs(limit)}>
              <RefreshCw className="h-4 w-4 mr-1.5" />
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {view === "raw" ? (
        <Card className="rounded-2xl border-slate-200 overflow-hidden">
          <CardContent className="p-0">
            <pre className="text-xs bg-slate-950 text-slate-50 p-4 rounded overflow-auto max-h-[32rem]">
              {JSON.stringify(logs, null, 2)}
            </pre>
          </CardContent>
        </Card>
      ) : loading && logs.length === 0 ? (
        <Card className="rounded-2xl border-slate-200">
          <CardContent className="p-5 space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center gap-4">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-4 flex-1" />
                <Skeleton className="h-6 w-20 rounded-full" />
              </div>
            ))}
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="rounded-2xl border-dashed border-2">
          <CardContent className="p-12 text-center space-y-2">
            <AlertCircle className="h-8 w-8 text-slate-400 mx-auto" />
            <p className="font-semibold text-slate-700">
              {logs.length === 0 ? "No activity logs yet" : "No logs match your filters"}
            </p>
            <p className="text-sm text-slate-500">
              {logs.length === 0
                ? "Activity appears here as users use the platform."
                : "Try another search or category."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="rounded-2xl border-slate-200 overflow-hidden">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Activity</TableHead>
                  <TableHead className="hidden lg:table-cell">Description</TableHead>
                  <TableHead className="hidden md:table-cell">IP</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="whitespace-nowrap text-xs text-slate-500 font-mono tabular-nums">
                      {formatTime(log.created_at)}
                    </TableCell>
                    <TableCell className="text-sm font-medium text-slate-900">
                      {actorName(log)}
                      {log.student?.email && (
                        <span className="block text-xs text-slate-400">{log.student.email}</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-medium">
                        {log.activity_type_label || log.activity_type || "Activity"}
                      </Badge>
                      {log.duration_formatted && (
                        <span className="block mt-1 font-mono text-[10px] text-slate-400">
                          {log.duration_formatted}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-sm text-slate-600 max-w-md truncate">
                      {log.activity_description || log.description || "—"}
                    </TableCell>
                    <TableCell className="hidden md:table-cell font-mono text-xs text-slate-400">
                      {log.ip_address || "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
