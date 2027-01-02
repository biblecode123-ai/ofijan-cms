"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  BarChart3,
  CheckCircle2,
  Eye,
  FileText,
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
    case "completed":
    case "ready":
      return <Badge className="bg-green-50 text-green-700 border-green-200">{status}</Badge>;
    case "queued":
    case "generating":
      return <Badge className="bg-amber-50 text-amber-700 border-amber-200">Generating</Badge>;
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
  const [preview, setPreview] = useState<any>(null);
  const [switches, setSwitches] = useState<any[]>([]);
  const [switchBusy, setSwitchBusy] = useState(false);
  const [rebuildingId, setRebuildingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [res, switchRes]: any[] = await Promise.all([
        weeklyReportsApi.list({ delivery_status: statusFilter || undefined, page }),
        weeklyReportsApi.switches(),
      ]);
      const switchPayload = switchRes?.data ?? switchRes;
      setSwitches(Array.isArray(switchPayload?.features) ? switchPayload.features : []);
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


  const reportGenerationSwitch = switches.find((item) => item.key === "report_generation");

  const handleSwitch = async (enabled: boolean) => {
    setSwitchBusy(true);
    try {
      const res: any = await weeklyReportsApi.updateSwitch("report_generation", enabled);
      const payload = res?.data ?? res;
      setSwitches(Array.isArray(payload?.features) ? payload.features : switches);
      toast.success(enabled ? "Weekly report generation enabled" : "Weekly report generation disabled");
    } catch (err: any) {
      toast.error(err?.message || "Could not update report generation switch");
    } finally {
      setSwitchBusy(false);
    }
  };

  const handlePreview = async (id: number) => {
    try {
      const res: any = await weeklyReportsApi.preview(id);
      setPreview(res?.data ?? res);
    } catch (err: any) {
      toast.error(err?.message || "Could not load report preview");
    }
  };

  const handleRebuildPdf = async (id: number) => {
    setRebuildingId(id);
    try {
      await weeklyReportsApi.regeneratePdf(id);
      toast.success("PDF rebuild queued");
      await load();
    } catch (err: any) {
      toast.error(err?.message || "Could not queue PDF rebuild");
    } finally {
      setRebuildingId(null);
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
          {reportGenerationSwitch && <Button variant={reportGenerationSwitch.enabled ? "default" : "outline"} onClick={() => handleSwitch(!reportGenerationSwitch.enabled)} disabled={switchBusy}>{switchBusy ? "Updating…" : reportGenerationSwitch.enabled ? "Disable generation" : "Enable generation"}</Button>}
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
        <div className="grid grid-cols-2 md:grid-cols-9 gap-4">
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
              <CardDescription>Generation queued</CardDescription>
              <CardTitle className="text-2xl">{summary.generation_queued ?? 0}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Generating</CardDescription>
              <CardTitle className="text-2xl">{summary.generation_generating ?? 0}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Generation failed</CardDescription>
              <CardTitle className="text-2xl text-red-700">{summary.generation_failed ?? 0}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>PDF failed</CardDescription>
              <CardTitle className="text-2xl text-red-700">{summary.pdf_failed ?? 0}</CardTitle>
            </CardHeader>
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


      {preview && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div><CardTitle>Report preview · #{preview.id}</CardTitle><CardDescription>{preview.student?.name || "Student"} · {preview.period_start} – {preview.period_end}</CardDescription></div>
            <Button variant="outline" size="sm" onClick={() => setPreview(null)}>Close</Button>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 text-sm">
              <div><span className="text-muted-foreground">Generation</span><p className="font-semibold">{preview.generation_status}</p></div>
              <div><span className="text-muted-foreground">PDF</span><p className="font-semibold">{preview.pdf_status}</p></div>
              <div><span className="text-muted-foreground">Questions in appendix</span><p className="font-semibold">{preview.question_count ?? 0}</p></div>
              <div><span className="text-muted-foreground">Generated</span><p className="font-semibold">{preview.generated_at ? new Date(preview.generated_at).toLocaleString() : "—"}</p></div>
            </div>
            <pre className="max-h-96 overflow-auto rounded-lg bg-muted p-3 text-xs">{JSON.stringify(preview.payload?.performance_report?.summary || preview.payload, null, 2)}</pre>
            <p className="text-xs text-muted-foreground">Question preview is limited to the first 50 rows. The saved report snapshot remains immutable.</p>
          </CardContent>
        </Card>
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
                    <th className="py-2 pr-4">Generation</th>
                    <th className="py-2 pr-4">PDF</th>
                    <th className="py-2 pr-4">Delivery</th>
                    <th className="py-2 pr-4">Error</th>
                    <th className="py-2 pr-4">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-b last:border-0">
                      <td className="py-2 pr-4">{r.id}</td>
                      <td className="py-2 pr-4">{r.student?.name || "Student #" + r.student_id}</td>
                      <td className="py-2 pr-4">
                        {r.period_start} → {r.period_end}
                      </td>
                      <td className="py-2 pr-4">
                        {(r.payload?.performance_report?.summary?.score ?? r.payload?.accuracy) != null ? `${r.payload?.performance_report?.summary?.score ?? r.payload?.accuracy}%` : "—"}
                      </td>
                      <td className="py-2 pr-4">{statusBadge(r.generation_status || "completed")}</td>
                      <td className="py-2 pr-4">{statusBadge(r.pdf_status || "pending")}</td>
                      <td className="py-2 pr-4">{statusBadge(r.delivery_status)}</td>
                      <td className="py-2 pr-4 text-xs text-red-600 max-w-[200px] truncate">
                        {r.generation_error || r.delivery_error || "—"}
                      </td>
                      <td className="py-2 pr-4"><div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => handlePreview(r.id)}><Eye className="mr-1 h-3 w-3"/>Preview</Button><Button size="sm" variant="outline" disabled={rebuildingId === r.id} onClick={() => handleRebuildPdf(r.id)}><FileText className="mr-1 h-3 w-3"/>{rebuildingId === r.id ? "Queueing…" : "Rebuild PDF"}</Button></div></td>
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
