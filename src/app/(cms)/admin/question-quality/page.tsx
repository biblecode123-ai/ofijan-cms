"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  curriculumApi,
  departmentApi,
  questionQualityDashboardApi,
  questionReviewApi,
  type Department,
  type QuestionQualityFilters,
  type QuestionQualityMetric,
  type QuestionQualityRow,
  type QuestionQualitySummary,
  type QuestionReviewBatch,
  type QuestionReviewItemStatus,
} from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Loader2, RefreshCw } from "lucide-react";

type Option = { id: number; label: string };

function asList(value: unknown): any[] {
  if (Array.isArray(value)) return value;
  const inner = (value as any)?.data;
  if (Array.isArray(inner)) return inner;
  if (Array.isArray(inner?.data)) return inner.data;
  return [];
}

function toOptions(value: unknown): Option[] {
  return asList(value)
    .map((row: any) => ({ id: Number(row?.id), label: String(row?.name ?? row?.topic_name ?? row?.title ?? `#${row?.id}`) }))
    .filter((o) => Number.isFinite(o.id) && o.id > 0);
}

function pct(part: number, whole: number) {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

const TYPE_LABELS: Record<string, string> = {
  multiple_choice: "Multiple choice",
  mcq: "Multiple choice (old)",
  true_false: "True / false",
  matching: "Matching",
  blank: "Fill in the blank",
  essay: "Essay",
  text: "Free text",
  image: "Image",
  unset: "No type",
};

type Stat = { label: string; value: number; of?: number; metric?: QuestionQualityMetric; tone?: "good" | "bad" | "warn"; unavailable?: boolean };

function StatGroup({ title, description, stats, onPick, active }: { title: string; description?: string; stats: Stat[]; onPick: (m: QuestionQualityMetric, label: string) => void; active: QuestionQualityMetric | null }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {stats.map((s) => {
          const tone = s.tone === "bad" ? "text-rose-700" : s.tone === "warn" ? "text-amber-700" : s.tone === "good" ? "text-emerald-700" : "text-slate-800";
          const body = s.unavailable ? (
            <>
              <p className="text-xs text-slate-500">{s.label}</p>
              <p className="text-sm font-medium text-slate-400">Not available</p>
            </>
          ) : (
            <>
              <p className="text-xs text-slate-500">{s.label}</p>
              <p className={`text-xl font-semibold ${tone}`}>{s.value.toLocaleString()}</p>
              {s.of !== undefined && <p className="text-[11px] text-slate-400">{pct(s.value, s.of)}% of {s.of.toLocaleString()}</p>}
            </>
          );
          return s.metric && !s.unavailable ? (
            <button
              key={s.label}
              onClick={() => onPick(s.metric!, s.label)}
              className={`text-left rounded-md border p-2 hover:border-indigo-300 hover:bg-indigo-50/40 ${active === s.metric ? "border-indigo-400 bg-indigo-50/60" : "border-slate-100"}`}
            >
              {body}
            </button>
          ) : (
            <div key={s.label} className="rounded-md border border-slate-100 p-2">
              {body}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

export default function QuestionQualityPage() {
  const [departments, setDepartments] = useState<Option[]>([]);
  const [courses, setCourses] = useState<Option[]>([]);
  const [chapters, setChapters] = useState<Option[]>([]);
  const [topics, setTopics] = useState<Option[]>([]);
  const [batches, setBatches] = useState<QuestionReviewBatch[]>([]);

  const [filters, setFilters] = useState<QuestionQualityFilters>({});
  const [summary, setSummary] = useState<QuestionQualitySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [metric, setMetric] = useState<{ key: QuestionQualityMetric; label: string } | null>(null);
  const [rows, setRows] = useState<QuestionQualityRow[]>([]);
  const [rowsPage, setRowsPage] = useState(1);
  const [rowsLast, setRowsLast] = useState(1);
  const [rowsTotal, setRowsTotal] = useState(0);
  const [rowsPartial, setRowsPartial] = useState(false);
  const [loadingRows, setLoadingRows] = useState(false);

  useEffect(() => {
    departmentApi
      .getAll()
      .then((r) => setDepartments((r as Department[]).map((d) => ({ id: d.id, label: d.name }))))
      .catch(() => toast.error("Could not load departments."));
  }, []);

  const reviewAvailable = summary?.review_data_available !== false;
  const batchAvailable = summary?.batch_data_available !== false;

  useEffect(() => {
    setCourses([]);
    if (!filters.department_id) return;
    curriculumApi.getCourses(filters.department_id).then((r) => setCourses(toOptions(r))).catch(() => setCourses([]));
  }, [filters.department_id]);

  useEffect(() => {
    setBatches([]);
    // Only ask for batches when the summary says batch data exists.
    if (!filters.department_id || summary?.batch_data_available !== true) return;
    questionReviewApi
      .batches({ department_id: filters.department_id })
      .then((r) => setBatches(Array.isArray(r?.data) ? r.data : []))
      .catch(() => setBatches([]));
  }, [filters.department_id, summary?.batch_data_available]);

  useEffect(() => {
    setChapters([]);
    if (!filters.course_id) return;
    curriculumApi.getChapters(filters.course_id).then((r) => setChapters(toOptions(r))).catch(() => setChapters([]));
  }, [filters.course_id]);

  useEffect(() => {
    setTopics([]);
    if (!filters.chapter_id) return;
    curriculumApi.getChapterTopics(filters.chapter_id).then((r) => setTopics(toOptions(r))).catch(() => setTopics([]));
  }, [filters.chapter_id]);

  const load = useCallback(
    async (fresh = false) => {
      setLoading(true);
      setError(null);
      try {
        setSummary(await questionQualityDashboardApi.summary(filters, fresh));
      } catch (e: any) {
        setError(e?.message || "Could not load the quality numbers.");
      } finally {
        setLoading(false);
      }
    },
    [filters]
  );

  useEffect(() => {
    load();
    setMetric(null);
  }, [load]);

  // While the snapshot is still building, refresh every few seconds so the
  // numbers fill in without the user reloading the page.
  useEffect(() => {
    if (!summary?.partial) return;
    const timer = setTimeout(() => {
      load();
    }, 4000);
    return () => clearTimeout(timer);
  }, [summary?.partial, summary?.progress?.loaded, load]);

  // Refresh when the tab becomes visible or the window regains focus.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") load();
    };
    const onFocus = () => load();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", onFocus);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", onFocus);
    };
  }, [load]);

  useEffect(() => {
    if (!metric) return;
    setLoadingRows(true);
    questionQualityDashboardApi
      .questions(filters, metric.key, rowsPage)
      .then((r) => {
        setRows(r.data ?? []);
        setRowsLast(r.last_page ?? 1);
        setRowsTotal(r.total ?? 0);
        setRowsPartial(Boolean((r as any).partial));
      })
      .catch((e) => toast.error(e?.message || "Could not load the questions."))
      .finally(() => setLoadingRows(false));
    // Reload the list when the background build flips from partial to complete.
  }, [filters, metric, rowsPage, summary?.partial]);

  const pick = (key: QuestionQualityMetric, label: string) => {
    setRowsPage(1);
    setMetric({ key, label });
  };

  const setFilter = (patch: Partial<QuestionQualityFilters>) => setFilters((f) => ({ ...f, ...patch }));
  const num = (v: string) => (v === "" ? undefined : Number(v));

  const s = summary;
  const select = "h-9 rounded-md border border-slate-200 bg-white px-2 text-sm";

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800">Question quality</h1>
          <p className="text-sm text-slate-500">
            Totals are worked out on the server. Pick any number to see the questions behind it.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => load(true)} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-1 ${loading ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </div>

      <Card>
        <CardContent className="pt-4 flex flex-wrap gap-2">
          <select className={select} value={filters.department_id ?? ""} onChange={(e) => setFilters({ department_id: num(e.target.value) })}>
            <option value="">All departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.label}</option>
            ))}
          </select>
          <select className={select} disabled={!courses.length} value={filters.course_id ?? ""} onChange={(e) => setFilter({ course_id: num(e.target.value), chapter_id: undefined, topic_id: undefined })}>
            <option value="">All courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </select>
          <select className={select} disabled={!chapters.length} value={filters.chapter_id ?? ""} onChange={(e) => setFilter({ chapter_id: num(e.target.value), topic_id: undefined })}>
            <option value="">All chapters</option>
            {chapters.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </select>
          <select className={select} disabled={!topics.length} value={filters.topic_id ?? ""} onChange={(e) => setFilter({ topic_id: num(e.target.value) })}>
            <option value="">All topics</option>
            {topics.map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>
          <select className={select} value={filters.question_type ?? ""} onChange={(e) => setFilter({ question_type: e.target.value || undefined })}>
            <option value="">All question types</option>
            {Object.entries(TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          {batchAvailable && (
            <select className={select} disabled={!batches.length} value={filters.batch_id ?? ""} onChange={(e) => setFilter({ batch_id: num(e.target.value) })}>
              <option value="">All batches</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>{b.batch_code}</option>
              ))}
            </select>
          )}
          {reviewAvailable && (
            <select className={select} value={filters.review_status ?? ""} onChange={(e) => setFilter({ review_status: (e.target.value || undefined) as QuestionReviewItemStatus | undefined })}>
              <option value="">Any review status</option>
              <option value="pending">Waiting for approval</option>
              <option value="flagged">Flagged</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="skipped">Skipped</option>
              <option value="invalid">Failed checks</option>
            </select>
          )}
        </CardContent>
      </Card>

      {error && <p className="text-sm text-rose-600">{error}</p>}
      {loading && !s && <Loader2 className="h-6 w-6 animate-spin text-slate-400" />}

      {s && (
        <>
          <p className="text-sm text-slate-600">
            <span className="text-2xl font-semibold text-slate-800 mr-2">{s.total.toLocaleString()}</span>
            questions in this selection · worked out {new Date(s.generated_at).toLocaleTimeString()}
          </p>
          {s.partial && (
            <div role="status" className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800">
              <Loader2 className="h-4 w-4 mt-0.5 shrink-0 animate-spin" />
              <div>
                <p className="text-sm font-medium">Partial data: question quality is still loading.</p>
                <p className="text-xs">
                  {(s.progress?.total ?? 0) > 0
                    ? `${(s.progress?.loaded ?? 0).toLocaleString()} of ${(s.progress?.total ?? 0).toLocaleString()} questions checked. `
                    : "Loading the question list. "}
                  These numbers are not final. They update automatically when the count finishes.
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <StatGroup
              title="Completeness"
              onPick={pick}
              active={metric?.key ?? null}
              stats={[
                { label: "Missing text", value: s.completeness.missing_text, of: s.total, metric: "missing_text", tone: "bad" },
                { label: "Valid options", value: s.completeness.with_valid_options, of: s.completeness.options_apply, tone: "good" },
                { label: "Problems with options", value: s.completeness.invalid_options, of: s.completeness.options_apply, metric: "invalid_options", tone: "bad" },
                { label: "Have an answer", value: s.completeness.with_answer, of: s.completeness.answer_needed, tone: "good" },
                { label: "Missing answer", value: s.completeness.missing_answer, of: s.completeness.answer_needed, metric: "missing_answer", tone: "bad" },
                { label: "Missing explanation", value: s.completeness.missing_explanation, of: s.total, metric: "missing_explanation", tone: "bad" },
              ]}
            />
            <StatGroup
              title="Academic tagging"
              description="Every question should have an explicit difficulty and Bloom taxonomy level before it is used for learning insights."
              onPick={pick}
              active={metric?.key ?? null}
              stats={[
                { label: "Missing difficulty", value: s.completeness.missing_difficulty, of: s.total, metric: "missing_difficulty", tone: "warn" },
                { label: "Missing Bloom level", value: s.completeness.missing_bloom_level, of: s.total, metric: "missing_bloom_level", tone: "warn" },
                { label: "Questions in subtopics with fewer than 10", value: s.completeness.underfilled_subtopic, of: s.total, metric: "underfilled_subtopic", tone: "warn" },
              ]}
            />
            <StatGroup
              title="Curriculum places"
              description="Several places, broken places and place review states are not available from the question list."
              onPick={pick}
              active={metric?.key ?? null}
              stats={[
                { label: "Mapped to a topic", value: s.classification.fully_mapped, of: s.total, metric: "fully_mapped", tone: "good" },
                { label: "Course or chapter only", value: s.classification.partially_mapped, of: s.total, metric: "partially_mapped", tone: "warn" },
                { label: "Not mapped", value: s.classification.unmapped, of: s.total, metric: "unmapped", tone: "bad" },
              ]}
            />
            <StatGroup
              title="Checking"
              description={
                reviewAvailable
                  ? "An answer counts as verified when an admin approved an AI review of the question."
                  : "AI review and answer verification data is not available from the question list. Only explanation checks are shown."
              }
              onPick={pick}
              active={metric?.key ?? null}
              stats={[
                ...(reviewAvailable
                  ? [
                      { label: "Verified answers", value: s.verification.verified_answer, of: s.completeness.answer_needed, metric: "verified_answer" as QuestionQualityMetric, tone: "good" as const },
                      { label: "Not verified yet", value: s.verification.unverified_answer, of: s.completeness.answer_needed, metric: "unverified_answer" as QuestionQualityMetric },
                      { label: "Answer may be wrong", value: s.verification.answer_needs_correction, metric: "answer_needs_correction" as QuestionQualityMetric, tone: "bad" as const },
                      { label: "Needs academic review", value: s.verification.needs_academic_review, metric: "needs_academic_review" as QuestionQualityMetric, tone: "warn" as const },
                    ]
                  : []),
                { label: "Full explanation", value: s.verification.complete_explanation, of: s.total, tone: "good" },
                { label: "Very short explanation", value: s.verification.short_explanation, of: s.total, metric: "short_explanation", tone: "warn" },
              ]}
            />
            {batchAvailable && (
              <StatGroup
                title="AI processing"
                description={`${s.workflow.batches.in_review} batch(es) in review, ${s.workflow.batches.completed} completed, ${s.workflow.batches.cancelled} cancelled.`}
                onPick={pick}
                active={metric?.key ?? null}
                stats={[
                  { label: "Questions exported", value: s.workflow.exported_questions },
                  { label: "Questions imported", value: s.workflow.imported_questions },
                  { label: "Waiting for approval", value: s.workflow.awaiting_approval, metric: "review_pending", tone: "warn" },
                  { label: "Flagged", value: s.workflow.flagged, metric: "review_flagged", tone: "warn" },
                  { label: "Approved", value: s.workflow.approved, metric: "review_approved", tone: "good" },
                  { label: "Rejected", value: s.workflow.rejected, metric: "review_rejected" },
                  { label: "Skipped", value: s.workflow.skipped, metric: "review_skipped" },
                  { label: "Failed checks", value: s.workflow.failed_validation, metric: "review_invalid", tone: "bad" },
                ]}
              />
            )}
          </div>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Subtopics below the 10-question minimum</CardTitle>
              <CardDescription>Question counts are calculated from direct tags and approved curriculum mappings in the selected scope.</CardDescription>
            </CardHeader>
            <CardContent>
              {s.underfilled_subtopics.length === 0 ? (
                <p className="text-sm text-slate-500">No underfilled subtopics in this scope.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-xs text-slate-400">
                        <th className="py-2 pr-3">Subtopic</th>
                        <th className="py-2 pr-3">Questions</th>
                        <th className="py-2">Minimum</th>
                      </tr>
                    </thead>
                    <tbody>
                      {s.underfilled_subtopics.map((subtopic) => (
                        <tr key={subtopic.id} className="border-b border-slate-100">
                          <td className="py-2 pr-3">{subtopic.name} <span className="text-xs text-slate-400">#{subtopic.id}</span></td>
                          <td className="py-2 pr-3 font-semibold">{subtopic.question_count}</td>
                          <td className="py-2">10</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          {metric && (
            <Card className="border-indigo-100">
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <CardTitle className="text-base">
                  {metric.label}: {rowsTotal.toLocaleString()} question{rowsTotal === 1 ? "" : "s"}
                </CardTitle>
                <Button size="sm" variant="ghost" onClick={() => { setMetric(null); setRowsPartial(false); }}>Close</Button>
              </CardHeader>
              <CardContent>
                {rowsPartial && (
                  <p className="mb-2 text-xs text-amber-700">
                    Partial list: the quality count is still loading. This list reloads when the count finishes.
                  </p>
                )}
                {loadingRows ? (
                  <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
                ) : rows.length === 0 ? (
                  <p className="text-sm text-slate-400">None.</p>
                ) : (
                  <ul className="divide-y divide-slate-100 text-sm">
                    {rows.map((r) => (
                      <li key={r.id} className="py-2 flex items-start justify-between gap-3">
                        <Link className="text-indigo-600 hover:underline" href={`/admin/questions/${r.id}`}>
                          #{r.id} {r.preview || "(no text)"}
                        </Link>
                        <span className="text-right text-xs text-slate-400 whitespace-nowrap">
                          <span className="block">{TYPE_LABELS[r.question_type ?? "unset"] ?? r.question_type}</span>
                          <span className="block">Difficulty: {r.difficulty || "Missing"} · Bloom: {r.bloom_level || "Missing"}{r.sub_topic_id ? ` · Subtopic #${r.sub_topic_id}` : ""}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {rowsLast > 1 && (
                  <div className="flex justify-end items-center gap-2 mt-3">
                    <Button size="sm" variant="outline" disabled={rowsPage <= 1} onClick={() => setRowsPage((p) => p - 1)}>Previous</Button>
                    <span className="text-xs text-slate-500">Page {rowsPage} of {rowsLast}</span>
                    <Button size="sm" variant="outline" disabled={rowsPage >= rowsLast} onClick={() => setRowsPage((p) => p + 1)}>Next</Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <Card className="xl:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">By course</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-400 border-b">
                      <th className="py-2 pr-3">Course</th>
                      <th className="py-2 pr-3">Questions</th>
                      <th className="py-2 pr-3">Mapped to topic</th>
                      <th className="py-2 pr-3">Missing answer</th>
                      <th className="py-2 pr-3">Missing explanation</th>
                      {reviewAvailable && <th className="py-2 pr-3">Needs review</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {s.by_course.map((c) => (
                      <tr key={c.course_id ?? 0} className="border-b border-slate-50">
                        <td className="py-1.5 pr-3">
                          {c.course_id && filters.department_id ? (
                            <button className="text-indigo-600 hover:underline text-left" onClick={() => setFilter({ course_id: c.course_id!, chapter_id: undefined, topic_id: undefined })}>
                              {c.course_name}
                            </button>
                          ) : (
                            c.course_name
                          )}
                        </td>
                        <td className="py-1.5 pr-3">{c.total.toLocaleString()}</td>
                        <td className="py-1.5 pr-3">{pct(c.fully_mapped, c.total)}%</td>
                        <td className="py-1.5 pr-3">{c.missing_answer.toLocaleString()}</td>
                        <td className="py-1.5 pr-3">{c.missing_explanation.toLocaleString()}</td>
                        {reviewAvailable && <td className="py-1.5 pr-3">{c.needs_academic_review.toLocaleString()}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">By type and difficulty</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <ul className="space-y-1">
                  {Object.entries(s.by_type).map(([k, v]) => (
                    <li key={k} className="flex justify-between">
                      <span>{TYPE_LABELS[k] ?? k}</span>
                      <span className="text-slate-500">{v.toLocaleString()}</span>
                    </li>
                  ))}
                </ul>
                <ul className="space-y-1 border-t border-slate-100 pt-2">
                  {Object.entries(s.by_difficulty).map(([k, v]) => (
                    <li key={k} className="flex justify-between capitalize">
                      <span>{k === "unset" ? "No difficulty" : k}</span>
                      <span className="text-slate-500">{v.toLocaleString()}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

          <details className="text-xs text-slate-500">
            <summary className="cursor-pointer">How these are counted</summary>
            <ul className="list-disc pl-5 mt-2 space-y-1">
              {Object.entries(s.definitions).map(([k, v]) => (
                <li key={k}>{v}</li>
              ))}
            </ul>
          </details>
        </>
      )}
    </div>
  );
}
