"use client";

import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import {
  CheckCircle2,
  Clock3,
  Eye,
  EyeOff,
  Flag,
  Loader2,
  MessageSquareText,
  Pin,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Undo2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  questionDiscussionsAdminApi,
  type DiscussionReport,
  type DiscussionStats,
  type DiscussionStatus,
  type ManagedQuestionDiscussion,
} from "@/lib/question-discussions";

const FILTERS: { value: DiscussionStatus; label: string }[] = [
  { value: "all", label: "All" },
  { value: "published", label: "Published" },
  { value: "hidden", label: "Hidden" },
  { value: "deleted", label: "Deleted" },
];

function cleanQuestion(text: string | null): string {
  return (text || "Question text unavailable").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

function formatDate(value: string | null): string {
  if (!value) return "Unknown date";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown date" : formatDistanceToNow(date, { addSuffix: true });
}

function Stat({ title, value, icon }: { title: string; value?: number; icon: ReactNode }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent><div className="text-3xl font-bold">{value ?? "—"}</div></CardContent>
    </Card>
  );
}

export default function QuestionDiscussionsAdminPage() {
  const [rows, setRows] = useState<ManagedQuestionDiscussion[]>([]);
  const [stats, setStats] = useState<DiscussionStats | null>(null);
  const [status, setStatus] = useState<DiscussionStatus>("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [reports, setReports] = useState<DiscussionReport[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);

  useEffect(() => {
    if (searchInput === search) return;
    const timer = setTimeout(() => { setSearch(searchInput); setPage(1); }, 350);
    return () => clearTimeout(timer);
  }, [searchInput, search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, summary] = await Promise.all([
        questionDiscussionsAdminApi.list({ status, search, page }),
        questionDiscussionsAdminApi.stats(),
      ]);
      setRows(list.data || []);
      setLastPage(Math.max(1, list.meta?.last_page || 1));
      setTotal(list.meta?.total || 0);
      setStats(summary);
    } catch (err) {
      setRows([]);
      setError(err instanceof Error ? err.message : "Unable to load question discussions.");
    } finally {
      setLoading(false);
    }
  }, [status, search, page]);

  useEffect(() => { void load(); }, [load]);

  const moderate = async (item: ManagedQuestionDiscussion, changes: {
    status?: "published" | "hidden";
    is_pinned?: boolean;
    is_official_answer?: boolean;
    restore?: boolean;
  }) => {
    setBusyId(item.id);
    try {
      await questionDiscussionsAdminApi.update(item.id, changes);
      toast.success("Discussion moderation updated.");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to update discussion.");
    } finally {
      setBusyId(null);
    }
  };

  const openReports = async (item: ManagedQuestionDiscussion) => {
    setSelected(item.id);
    setReportsLoading(true);
    try {
      const response = await questionDiscussionsAdminApi.reports(item.id);
      setReports(response.data || []);
    } catch (err) {
      setReports([]);
      toast.error(err instanceof Error ? err.message : "Unable to load reports.");
    } finally {
      setReportsLoading(false);
    }
  };

  const reviewReport = async (report: DiscussionReport, next: DiscussionReport["status"]) => {
    try {
      await questionDiscussionsAdminApi.updateReport(report.id, next);
      toast.success(next === "reviewed" ? "Report marked as reviewed." : next === "dismissed" ? "Report dismissed." : "Report reopened.");
      if (selected) await openReports({ id: selected } as ManagedQuestionDiscussion);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to update report.");
    }
  };

  return (
    <div className="flex-1 space-y-6 bg-slate-50/60 p-5 pb-10 dark:bg-[#0a0f1c] md:p-8">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="flex items-center gap-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-white md:text-3xl">
            <MessageSquareText className="h-7 w-7 text-primary" /> Question Discussion Management
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">Moderate student conversations attached to individual exam questions. This is separate from question feedback and student testimonials.</p>
        </div>
        <Button variant="outline" onClick={() => void load()} disabled={loading} className="w-fit">
          {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />} Refresh
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat title="All discussions" value={stats?.total} icon={<MessageSquareText className="h-4 w-4 text-slate-400" />} />
        <Stat title="Published" value={stats?.published} icon={<CheckCircle2 className="h-4 w-4 text-emerald-500" />} />
        <Stat title="Hidden" value={stats?.hidden} icon={<EyeOff className="h-4 w-4 text-amber-500" />} />
        <Stat title="Pending reports" value={stats?.pending_reports} icon={<Flag className="h-4 w-4 text-red-500" />} />
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Discussion status">
          {FILTERS.map((filter) => (
            <Button key={filter.value} size="sm" variant={status === filter.value ? "default" : "outline"} aria-selected={status === filter.value} role="tab" onClick={() => { setStatus(filter.value); setPage(1); }}>
              {filter.label}
            </Button>
          ))}
        </div>
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input className="pl-8 sm:w-80" placeholder="Search comments, students or questions" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} aria-label="Search question discussions" />
        </div>
      </div>

      {error ? (
        <div className="rounded-lg border border-destructive/40 bg-white p-6 text-center text-sm">
          {error}
          <Button className="mt-3" size="sm" variant="outline" onClick={() => void load()}>Try again</Button>
        </div>
      ) : loading && rows.length === 0 ? (
        <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-slate-400" /></div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-slate-200 py-20 text-center dark:border-slate-800">
          <MessageSquareText className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="font-medium">No discussions found</p>
          <p className="mt-1 text-sm text-muted-foreground">Try another filter or search term.</p>
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {rows.map((item) => (
            <Card key={item.id} className="overflow-hidden">
              <CardHeader className="space-y-2 pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">Question #{item.question_id}</Badge>
                    <Badge variant={item.status === "published" ? "default" : "secondary"}>{item.is_deleted ? "Deleted" : item.status}</Badge>
                    {item.is_official_answer && <Badge className="bg-emerald-100 text-emerald-800"><ShieldCheck className="mr-1 h-3 w-3" /> Official answer</Badge>}
                    {item.is_pinned && <Badge className="bg-violet-100 text-violet-800"><Pin className="mr-1 h-3 w-3" /> Pinned</Badge>}
                  </div>
                  <span className="text-xs text-muted-foreground">{formatDate(item.created_at)}</span>
                </div>
                <CardTitle className="text-sm font-semibold leading-6">{cleanQuestion(item.question?.text || null)}</CardTitle>
                <p className="text-xs text-muted-foreground">
                  {item.author?.name || "Unknown student"} · {item.author?.email || "No email"} · {item.parent_id ? `Reply to #${item.parent_id}` : "Top-level discussion"}
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 text-sm leading-6 text-slate-700 dark:bg-slate-900 dark:text-slate-200">
                  {item.is_deleted ? "This comment was deleted by its author." : item.body}
                </p>
                <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                  <span>{item.helpful_count} helpful votes</span><span>{item.replies_count} replies</span><span>{item.reports_count} reports</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                  <Button size="sm" variant="outline" disabled={busyId === item.id || item.is_deleted} onClick={() => void moderate(item, { is_pinned: !item.is_pinned })}>
                    <Pin className="mr-1 h-3.5 w-3.5" /> {item.is_pinned ? "Unpin" : "Pin"}
                  </Button>
                  <Button size="sm" variant="outline" disabled={busyId === item.id || item.is_deleted} onClick={() => void moderate(item, { is_official_answer: !item.is_official_answer })}>
                    <ShieldCheck className="mr-1 h-3.5 w-3.5" /> {item.is_official_answer ? "Remove official" : "Mark official"}
                  </Button>
                  {item.is_deleted ? (
                    <Button size="sm" variant="outline" disabled={busyId === item.id} onClick={() => void moderate(item, { restore: true })}><Undo2 className="mr-1 h-3.5 w-3.5" /> Restore</Button>
                  ) : item.status === "published" ? (
                    <Button size="sm" variant="outline" disabled={busyId === item.id} onClick={() => void moderate(item, { status: "hidden" })}><EyeOff className="mr-1 h-3.5 w-3.5" /> Hide</Button>
                  ) : (
                    <Button size="sm" variant="outline" disabled={busyId === item.id} onClick={() => void moderate(item, { status: "published" })}><Eye className="mr-1 h-3.5 w-3.5" /> Restore visibility</Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => void openReports(item)}><Flag className="mr-1 h-3.5 w-3.5" /> Reports ({item.reports_count})</Button>
                </div>
                {selected === item.id && (
                  <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                    <div className="flex items-center justify-between"><h4 className="text-sm font-semibold">Reports on this discussion</h4><Button size="sm" variant="ghost" onClick={() => setSelected(null)}>Close</Button></div>
                    {reportsLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : reports.length === 0 ? <p className="text-xs text-muted-foreground">No reports submitted.</p> : reports.map((report) => (
                      <div key={report.id} className="rounded-md border bg-white p-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2"><strong>{report.reason.replace(/_/g, " ")}</strong><Badge variant="outline">{report.status}</Badge></div>
                        <p className="mt-1 text-muted-foreground">{report.reporter?.name || "Student"} · {report.details || "No additional details"}</p>
                        <div className="mt-2 flex gap-2">
                          <Button size="sm" variant="outline" disabled={report.status === "reviewed"} onClick={() => void reviewReport(report, "reviewed")}><CheckCircle2 className="mr-1 h-3 w-3" /> Reviewed</Button>
                          <Button size="sm" variant="ghost" disabled={report.status === "dismissed"} onClick={() => void reviewReport(report, "dismissed")}><Trash2 className="mr-1 h-3 w-3" /> Dismiss</Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {!error && lastPage > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Page {page} of {lastPage} · {total} discussions</span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>Previous</Button>
            <Button size="sm" variant="outline" disabled={page >= lastPage || loading} onClick={() => setPage((value) => value + 1)}>Next</Button>
          </div>
        </div>
      )}
    </div>
  );
}
