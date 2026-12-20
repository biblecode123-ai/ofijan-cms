"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { format, formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import {
  CheckCircle,
  Clock,
  ExternalLink,
  FileText,
  Inbox,
  Loader2,
  MessageSquare,
  RotateCcw,
  Search,
  Trash2,
  User,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  FEEDBACK_TYPES,
  describeLoadError,
  questionFeedbackApi,
  typeLabel,
  type FeedbackStatus,
  type QuestionReport,
  type ReportStats,
  type StatusFilter,
  type TypeFilter,
} from "@/lib/question-feedback";

const STATUS_TABS: { value: StatusFilter; label: string }[] = [
  { value: "pending", label: "Pending" },
  { value: "resolved", label: "Resolved" },
  { value: "all", label: "All" },
];

const TYPE_STYLES: Record<string, string> = {
  wrong_answer: "bg-red-50 text-red-600 border-red-200",
  unclear: "bg-amber-50 text-amber-700 border-amber-200",
  typo: "bg-blue-50 text-blue-600 border-blue-200",
  difficult: "bg-purple-50 text-purple-600 border-purple-200",
  easy: "bg-green-50 text-green-600 border-green-200",
  other: "bg-slate-50 text-slate-600 border-slate-200",
};

function actionError(err: unknown, fallback: string) {
  return err instanceof Error && err.message ? err.message : fallback;
}

/** Question text can hold HTML from the editor; show it as plain text. */
function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

export default function AdminFeedbackPage() {
  const [rows, setRows] = useState<QuestionReport[]>([]);
  const [stats, setStats] = useState<ReportStats | null>(null);
  const [status, setStatus] = useState<StatusFilter>("pending");
  const [type, setType] = useState<TypeFilter>("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  // Wait for typing to stop before searching.
  useEffect(() => {
    if (searchInput === search) return;
    const t = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput, search]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [list, s] = await Promise.all([
        questionFeedbackApi.list({ status, type, search, page }),
        questionFeedbackApi.stats(),
      ]);
      setRows(list.data);
      setLastPage(Math.max(1, list.meta.last_page));
      setTotal(list.meta.total);
      setStats(s);
    } catch (err) {
      setRows([]);
      setLoadError(describeLoadError(err, "exam feedback"));
    } finally {
      setLoading(false);
    }
  }, [status, type, search, page]);

  useEffect(() => {
    load();
  }, [load]);

  const changeStatus = async (report: QuestionReport, next: FeedbackStatus) => {
    setBusyId(report.id);
    try {
      await questionFeedbackApi.setStatus(report.id, next);
      toast.success(next === "resolved" ? "Marked as resolved" : "Moved back to pending");
      await load();
    } catch (err) {
      toast.error(actionError(err, "Couldn't update it. Try again."));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (report: QuestionReport) => {
    if (!confirm("Delete this report? This can't be undone.")) return;
    setBusyId(report.id);
    try {
      await questionFeedbackApi.remove(report.id);
      toast.success("Report deleted");
      await load();
    } catch (err) {
      toast.error(actionError(err, "Couldn't delete it."));
    } finally {
      setBusyId(null);
    }
  };

  const canResolve = stats?.can_resolve !== false;

  return (
    <div className="flex-1 space-y-6 p-8 pb-10 bg-slate-50/50 dark:bg-[#0a0f1c]">
      <div className="flex flex-col space-y-2 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
            <MessageSquare className="w-8 h-8 text-primary" />
            Exam Feedback
          </h2>
          <p className="text-muted-foreground mt-2 text-lg">
            Problems students reported on exam questions, such as a wrong answer key or a typo.
          </p>
        </div>
        <Button onClick={load} variant="outline" className="w-fit" disabled={loading}>
          {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <RotateCcw className="w-4 h-4 mr-2" />}
          Refresh
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <StatCard title="All reports" value={stats?.total} icon={<Inbox className="w-4 h-4 text-slate-400" />} />
        <StatCard title="Pending" value={stats?.pending} icon={<Clock className="w-4 h-4 text-amber-500" />} />
        <StatCard title="Resolved" value={stats?.resolved} icon={<CheckCircle className="w-4 h-4 text-green-500" />} />
      </div>

      {stats && !stats.can_resolve && (
        <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          Reports can be read but not marked resolved until the latest backend migration has run.
        </p>
      )}

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Status">
          {STATUS_TABS.map((tab) => (
            <Button
              key={tab.value}
              role="tab"
              aria-selected={status === tab.value}
              size="sm"
              variant={status === tab.value ? "default" : "outline"}
              onClick={() => {
                setStatus(tab.value);
                setPage(1);
              }}
            >
              {tab.label}
            </Button>
          ))}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <select
            aria-label="Problem type"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            value={type}
            onChange={(e) => {
              setType(e.target.value as TypeFilter);
              setPage(1);
            }}
          >
            <option value="all">All problem types</option>
            {FEEDBACK_TYPES.map((t) => (
              <option key={t} value={t}>
                {typeLabel(t)}
                {stats ? ` (${stats.by_type?.[t] ?? 0})` : ""}
              </option>
            ))}
          </select>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-8 sm:w-64"
              placeholder="Search comment, student or question"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              aria-label="Search exam feedback"
            />
          </div>
        </div>
      </div>

      {loadError ? (
        <div className="rounded-md border border-destructive/40 p-6 text-center">
          <p className="text-sm">{loadError}</p>
          <Button className="mt-3" size="sm" variant="outline" onClick={load}>
            Try again
          </Button>
        </div>
      ) : loading && rows.length === 0 ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
        </div>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
          <MessageSquare className="w-12 h-12 text-slate-300 dark:text-slate-600 mb-4" />
          <h3 className="text-lg font-medium text-slate-900 dark:text-slate-200">No reports here</h3>
          <p className="text-slate-500 text-sm mt-1">Nothing matches these filters.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((item) => (
            <Card key={item.id} className="bg-white/70 dark:bg-slate-950/70 border-slate-200/60 dark:border-slate-800/60">
              <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800/50">
                <div className="flex justify-between items-start gap-2">
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <Badge
                      variant="outline"
                      className={`${TYPE_STYLES[item.feedback_type] || TYPE_STYLES.other} text-[10px] uppercase font-bold tracking-wide`}
                    >
                      {typeLabel(item.feedback_type)}
                    </Badge>
                    <CardTitle className="text-sm font-semibold text-slate-900 dark:text-slate-100 line-clamp-2">
                      {item.question?.text ? stripHtml(item.question.text) : `Question #${item.question?.id ?? "?"}`}
                    </CardTitle>
                    <CardDescription className="flex items-center flex-wrap text-xs gap-x-1">
                      <User className="w-3 h-3" />
                      <span title={item.user?.email || undefined}>{item.user?.name || "Unknown student"}</span>
                      {item.exam && (
                        <>
                          <span className="mx-1">•</span>
                          <FileText className="w-3 h-3" />
                          <span
                            className="truncate max-w-[160px]"
                            title={item.exam.via === "question" ? "Reported outside an exam; this is the question's exam" : undefined}
                          >
                            {item.exam.title || `Exam #${item.exam.id}`}
                          </span>
                        </>
                      )}
                    </CardDescription>
                  </div>
                  {item.status === "resolved" ? (
                    <Badge className="bg-green-100 text-green-700 border-green-200">
                      <CheckCircle className="w-3 h-3 mr-1" />
                      Resolved
                    </Badge>
                  ) : (
                    <Badge className="bg-amber-100 text-amber-700 border-amber-200">
                      <Clock className="w-3 h-3 mr-1" />
                      Pending
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="py-3 space-y-2">
                {item.comment ? (
                  <p className="text-sm text-slate-600 dark:text-slate-400 whitespace-pre-wrap leading-relaxed">{item.comment}</p>
                ) : (
                  <p className="text-xs italic text-slate-400">No comment</p>
                )}
                {item.admin_notes && <p className="text-xs text-slate-500">Note: {item.admin_notes}</p>}
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                  {item.created_at ? (
                    <time dateTime={item.created_at} title={format(new Date(item.created_at), "PPpp")}>
                      {formatDistanceToNow(new Date(item.created_at), { addSuffix: true })}
                    </time>
                  ) : (
                    <span />
                  )}
                  {item.question?.id ? (
                    <Link
                      href={`/admin/questions/${item.question.id}`}
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                    >
                      Open question #{item.question.id}
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  ) : null}
                </div>
              </CardContent>
              <CardFooter className="flex justify-between gap-2 border-t border-slate-100 dark:border-slate-800/50 pt-3">
                {item.status === "resolved" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busyId === item.id || !canResolve}
                    onClick={() => changeStatus(item, "pending")}
                  >
                    Reopen
                  </Button>
                ) : (
                  <Button size="sm" disabled={busyId === item.id || !canResolve} onClick={() => changeStatus(item, "resolved")}>
                    {busyId === item.id ? (
                      <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                    ) : (
                      <CheckCircle className="w-3.5 h-3.5 mr-1" />
                    )}
                    Mark resolved
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-red-600 hover:text-red-700"
                  disabled={busyId === item.id}
                  onClick={() => remove(item)}
                  aria-label="Delete report"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {!loadError && lastPage > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Page {page} of {lastPage} · {total} reports
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <Button size="sm" variant="outline" disabled={page >= lastPage || loading} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ title, value, icon }: { title: string; value: number | undefined; icon: React.ReactNode }) {
  return (
    <Card className="bg-white/50 dark:bg-slate-950/50 border-slate-200/50 dark:border-slate-800/50 shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-slate-500">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">{value ?? "–"}</div>
      </CardContent>
    </Card>
  );
}
