"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  BarChart3,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  Send,
  XCircle,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  weeklyReportsApi,
  type WeeklyReportRow,
  type WeeklyReportSummary,
} from "@/lib/weekly-reports-api";

const STATUS_TABS = [
  { value: "", label: "All" },
  { value: "sent", label: "Sent" },
  { value: "failed", label: "Failed" },
  { value: "skipped", label: "Skipped" },
  { value: "pending", label: "Pending" },
];

function statusBadge(status: string | null | undefined) {
  switch (status) {
    case "sent":
      return <Badge className="bg-green-50 text-green-700 border-green-200">Sent</Badge>;
    case "failed":
      return <Badge className="bg-red-50 text-red-700 border-red-200">Failed</Badge>;
    case "skipped":
      return <Badge className="bg-slate-50 text-slate-600 border-slate-200">Skipped</Badge>;
    case "pending":
      return <Badge className="bg-amber-50 text-amber-700 border-amber-200">Pending</Badge>;
    default:
      return <Badge className="bg-slate-50 text-slate-600 border-slate-200">Unknown</Badge>;
  }
}

export default function AdminWeeklyReportsPage() {
  const [rows, setRows] = useState<WeeklyReportRow[]>([]);
  const [summary, setSummary] = useState<WeeklyReportSummary | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [delivering, setDelivering] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res: any = await weeklyReportsApi.list({
        delivery_status: statusFilter || undefined,
        page,
      });
      setSummary(res?.summary ?? null);
      const reports = res?.reports ?? {};
      setRows(Array.isArray(reports.data) ? reports.data : []);
      setLastPage(reports.last_page ?? 1);
      setTotal(reports.total ?? (Array.isArray(reports.data) ? reports.data.length : 0));
    } catch (err: any) {
      setLoadError(err?.message || "Failed to load weekly reports");
      toast.error(err?.message || "Failed to load weekly reports");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page]);

  useEffect(() => {
    load();
  }, [load]);

  const handleDeliver = async () => {
    setDelivering(true);
    try {
      const res: any = await weeklyReportsApi.deliver(200);
      toast.success(`Delivered ${res?.delivered ?? 0} weekly reports`);
      await load();
    } catch (err: any) {
      toast.error(err?.message || "Delivery failed");
    } finally {
      setDelivering(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Weekly Reports</h1>
          <p className="text-sm text-muted-foreground">
            Monitor generated weekly student reports and their Telegram delivery status.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild><Link href="/admin/recommendation-rules">Recommendation Rules</Link></Button>
          <Button variant="outline" onClick={load} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button onClick={handleDeliver} disabled={delivering}>
            {delivering ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Send className="h-4 w-4 mr-2" />
            )}
            Trigger Delivery
          </Button>
        </div>
      </div>

      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Total</CardDescription>
              <CardTitle className="text-2xl">{summary.total ?? 0}</CardTitle>
            </CardHeader>
            <CardContent>
              <BarChart3 className="h-5 w-5 text-muted-foreground" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Sent</CardDescription>
              <CardTitle className="text-2xl text-green-700">{summary.sent ?? 0}</CardTitle>
            </CardHeader>
            <CardContent>
              <CheckCircle2 className="h-5 w-5 text-green-600" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Failed</CardDescription>
              <CardTitle className="text-2xl text-red-700">{summary.failed ?? 0}</CardTitle>
            </CardHeader>
            <CardContent>
              <XCircle className="h-5 w-5 text-red-600" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Skipped</CardDescription>
              <CardTitle className="text-2xl text-slate-700">{summary.skipped ?? 0}</CardTitle>
            </CardHeader>
            <CardContent>
              <Clock className="h-5 w-5 text-slate-500" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Pending</CardDescription>
              <CardTitle className="text-2xl text-amber-700">{summary.pending ?? 0}</CardTitle>
            </CardHeader>
            <CardContent>
              <Clock className="h-5 w-5 text-amber-600" />
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Reports</CardTitle>
          <CardDescription>
            {total} report{total === 1 ? "" : "s"} found
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2 mb-4">
            {STATUS_TABS.map((tab) => (
              <Button
                key={tab.value || "all"}
                variant={statusFilter === tab.value ? "default" : "outline"}
                size="sm"
                onClick={() => {
                  setStatusFilter(tab.value);
                  setPage(1);
                }}
              >
                {tab.label}
              </Button>
            ))}
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : loadError ? (
            <div className="text-sm text-red-600 py-6">{loadError}</div>
          ) : rows.length === 0 ? (
            <div className="text-sm text-muted-foreground py-6">No reports found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="py-2 pr-4">ID</th>
                    <th className="py-2 pr-4">Student</th>
                    <th className="py-2 pr-4">Period</th>
                    <th className="py-2 pr-4">Accuracy</th>
                    <th className="py-2 pr-4">Delivery</th>
                    <th className="py-2 pr-4">Error</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-b last:border-0">
                      <td className="py-2 pr-4">{r.id}</td>
                      <td className="py-2 pr-4">{r.student_id}</td>
                      <td className="py-2 pr-4">
                        {r.period_start} → {r.period_end}
                      </td>
                      <td className="py-2 pr-4">
                        {r.payload?.accuracy != null ? `${r.payload.accuracy}%` : "—"}
                      </td>
                      <td className="py-2 pr-4">{statusBadge(r.delivery_status)}</td>
                      <td className="py-2 pr-4 text-xs text-red-600 max-w-[200px] truncate">
                        {r.delivery_error || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {lastPage > 1 && (
            <div className="flex items-center justify-between mt-4">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {page} of {lastPage}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= lastPage}
                onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
              >
                Next
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
