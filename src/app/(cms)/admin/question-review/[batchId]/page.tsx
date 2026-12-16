"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  questionReviewApi,
  type QuestionReviewBatch,
  type QuestionReviewDecision,
  type QuestionReviewItem,
  type QuestionReviewItemDetail,
  type QuestionReviewItemStatus,
} from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { AlertTriangle, ArrowLeft, Check, CheckCheck, Flag, Loader2, SkipForward, X } from "lucide-react";

const FIELD_LABELS: Record<string, string> = {
  question_text: "Question text",
  explanation: "Explanation",
  options: "Options",
  difficulty: "Difficulty",
  bloom_level: "Bloom level",
  answer: "Answer",
};

const ITEM_STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  rejected: "bg-rose-50 text-rose-700 border-rose-200",
  skipped: "bg-slate-100 text-slate-500 border-slate-200",
  flagged: "bg-violet-50 text-violet-700 border-violet-200",
  invalid: "bg-rose-100 text-rose-800 border-rose-300",
};

function show(value: unknown): string {
  if (value === null || value === undefined || value === "") return "(empty)";
  if (Array.isArray(value)) {
    return value
      .map((o: any, i) =>
        o && typeof o === "object" && "text" in o ? `${o.label ?? String.fromCharCode(65 + i)}. ${o.text ?? ""}${o.is_correct ? "  ✓ correct" : ""}` : String(o)
      )
      .join("\n");
  }
  return typeof value === "object" ? JSON.stringify(value, null, 2) : String(value);
}

function placeText(p: { course_id: number | null; chapter_id: number | null; topic_id: number | null; sub_topic_id: number | null; role: string }) {
  return `Course ${p.course_id ?? "?"} › Chapter ${p.chapter_id ?? "?"} › Topic ${p.topic_id ?? "?"}${p.sub_topic_id ? ` › Subtopic ${p.sub_topic_id}` : ""} (${p.role})`;
}

export default function QuestionReviewBatchPage() {
  const params = useParams();
  const batchId = Number(params.batchId);

  const [batch, setBatch] = useState<QuestionReviewBatch | null>(null);
  const [items, setItems] = useState<QuestionReviewItem[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [status, setStatus] = useState<QuestionReviewItemStatus | "">("pending");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [working, setWorking] = useState(false);

  const [openId, setOpenId] = useState<number | null>(null);
  const [detail, setDetail] = useState<QuestionReviewItemDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [b, list] = await Promise.all([
        questionReviewApi.batch(batchId),
        questionReviewApi.items(batchId, { status: status || undefined, page }),
      ]);
      setBatch(b);
      setItems(Array.isArray(list?.data) ? list.data : []);
      setLastPage(list?.last_page ?? 1);
      setSelected(new Set());
    } catch (e: any) {
      setError(e?.message || "Could not load this batch.");
    } finally {
      setLoading(false);
    }
  }, [batchId, status, page]);

  useEffect(() => {
    if (batchId) load();
  }, [batchId, load]);

  useEffect(() => {
    setDetail(null);
    setNote("");
    if (openId === null) return;
    setLoadingDetail(true);
    questionReviewApi
      .item(batchId, openId)
      .then(setDetail)
      .catch((e) => toast.error(e?.message || "Could not load this question."))
      .finally(() => setLoadingDetail(false));
  }, [batchId, openId]);

  const inReview = batch?.status === "in_review";
  const selectable = useMemo(() => items.filter((i) => ["pending", "flagged", "invalid"].includes(i.status)), [items]);

  const decide = async (ids: number[], decision: QuestionReviewDecision, allowStale = false, reviewNote?: string) => {
    if (!ids.length) return;
    setWorking(true);
    try {
      const result = await questionReviewApi.decide(batchId, { item_ids: ids, decision, allow_stale: allowStale, note: reviewNote || undefined });
      const refused = Object.values(result.refused ?? {});
      if (result.done) toast.success(`${result.done} question${result.done === 1 ? "" : "s"} ${decision === "approve" ? "approved" : decision === "reject" ? "rejected" : decision === "skip" ? "skipped" : "flagged"}.`);
      if (refused.length) toast.error(`${refused.length} not done: ${refused[0]}`);
      setOpenId(null);
      await load();
    } catch (e: any) {
      toast.error(e?.message || "Could not save that decision.");
    } finally {
      setWorking(false);
    }
  };

  const approveAll = async () => {
    setWorking(true);
    try {
      const result = await questionReviewApi.approveAll(batchId);
      toast.success(`${result.approved} approved. ${result.left_for_review} left for one-by-one review.`);
      const failed = Object.values(result.failed ?? {});
      if (failed.length) toast.error(`${failed.length} could not be applied: ${failed[0]}`);
      await load();
    } catch (e: any) {
      toast.error(e?.message || "Could not approve the batch.");
    } finally {
      setWorking(false);
    }
  };

  const cancel = async () => {
    if (!window.confirm("Cancel this batch? Everything still waiting is marked as skipped. Approved changes stay.")) return;
    setWorking(true);
    try {
      await questionReviewApi.cancel(batchId);
      toast.success("Batch cancelled.");
      await load();
    } catch (e: any) {
      toast.error(e?.message || "Could not cancel the batch.");
    } finally {
      setWorking(false);
    }
  };

  const toggle = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const stale = !!detail && (detail.item.is_stale || detail.changed_since_upload);

  return (
    <div className="space-y-6 p-6">
      <Link href="/admin/question-review" className="text-sm text-slate-500 hover:text-slate-700 inline-flex items-center gap-1">
        <ArrowLeft className="h-4 w-4" /> All batches
      </Link>

      {error && <p className="text-sm text-rose-600">{error}</p>}

      {batch && (
        <Card>
          <CardHeader className="flex flex-row items-start justify-between space-y-0 gap-4">
            <div>
              <CardTitle className="text-lg">Batch {batch.batch_code}</CardTitle>
              <p className="text-sm text-slate-500">
                {batch.department?.name ?? `Department ${batch.department_id}`} · uploaded {new Date(batch.created_at).toLocaleString()}
                {batch.file_name ? ` · ${batch.file_name}` : ""}
              </p>
            </div>
            {inReview && (
              <div className="flex gap-2">
                <Button size="sm" onClick={approveAll} disabled={working || batch.pending_items === 0}>
                  {working ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <CheckCheck className="h-3 w-3 mr-1" />}
                  Approve all eligible
                </Button>
                <Button size="sm" variant="outline" onClick={cancel} disabled={working}>
                  Cancel batch
                </Button>
              </div>
            )}
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 sm:grid-cols-7 gap-2 text-sm">
              {[
                ["Waiting", batch.pending_items],
                ["Flagged", batch.flagged_items],
                ["Approved", batch.approved_items],
                ["Rejected", batch.rejected_items],
                ["Skipped", batch.skipped_items],
                ["Errors", batch.error_items],
                ["Changed since export", batch.stale_items],
              ].map(([label, value]) => (
                <div key={label as string} className="rounded-md border border-slate-100 p-2">
                  <p className="text-xs text-slate-400">{label}</p>
                  <p className="text-lg font-semibold text-slate-800">{value as number}</p>
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-400 mt-2">
              &quot;Approve all eligible&quot; applies only suggestions with no errors that weren&apos;t edited after export. Flags and
              changed questions wait for you to look at them one by one.
            </p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 gap-3 flex-wrap">
          <CardTitle className="text-base">Questions</CardTitle>
          <div className="flex items-center gap-2 flex-wrap">
            <select
              className="h-8 rounded-md border border-slate-200 bg-white px-2 text-sm"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as QuestionReviewItemStatus | "");
                setPage(1);
              }}
            >
              <option value="">All</option>
              <option value="pending">Waiting</option>
              <option value="flagged">Flagged</option>
              <option value="invalid">With errors</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="skipped">Skipped</option>
            </select>
            {inReview && selected.size > 0 && (
              <>
                <span className="text-xs text-slate-500">{selected.size} selected</span>
                <Button size="sm" variant="outline" disabled={working} onClick={() => decide(Array.from(selected), "approve")}>
                  <Check className="h-3 w-3 mr-1" /> Approve
                </Button>
                <Button size="sm" variant="outline" disabled={working} onClick={() => decide(Array.from(selected), "reject")}>
                  <X className="h-3 w-3 mr-1" /> Reject
                </Button>
                <Button size="sm" variant="outline" disabled={working} onClick={() => decide(Array.from(selected), "skip")}>
                  <SkipForward className="h-3 w-3 mr-1" /> Skip
                </Button>
                <Button size="sm" variant="outline" disabled={working} onClick={() => decide(Array.from(selected), "flag")}>
                  <Flag className="h-3 w-3 mr-1" /> Flag
                </Button>
              </>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
          ) : items.length === 0 ? (
            <p className="text-sm text-slate-400">Nothing here.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-400 border-b">
                    <th className="py-2 pr-2">
                      {inReview && (
                        <input
                          type="checkbox"
                          aria-label="Select all on this page"
                          checked={selectable.length > 0 && selectable.every((i) => selected.has(i.id))}
                          onChange={(e) => setSelected(e.target.checked ? new Set(selectable.map((i) => i.id)) : new Set())}
                        />
                      )}
                    </th>
                    <th className="py-2 pr-3">Question</th>
                    <th className="py-2 pr-3">Suggestion</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Confidence</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((i) => (
                    <tr key={i.id} className="border-b border-slate-50 hover:bg-slate-50 align-top">
                      <td className="py-2 pr-2">
                        {inReview && ["pending", "flagged", "invalid"].includes(i.status) && (
                          <input type="checkbox" checked={selected.has(i.id)} onChange={() => toggle(i.id)} aria-label={`Select question ${i.question_id}`} />
                        )}
                      </td>
                      <td className="py-2 pr-3 max-w-md">
                        <button className="text-left text-indigo-600 hover:underline" onClick={() => setOpenId(i.id)}>
                          #{i.question_id} {i.question?.preview || "(no text)"}
                        </button>
                        {i.errors?.length ? <p className="text-xs text-rose-600 mt-1">{i.errors.join(" ")}</p> : null}
                        {i.warnings?.length ? <p className="text-xs text-amber-700 mt-1">{i.warnings.join(" ")}</p> : null}
                      </td>
                      <td className="py-2 pr-3 text-xs text-slate-600">
                        <span className="capitalize">{i.action}</span>
                        {i.changed_fields?.length ? `: ${i.changed_fields.map((f) => FIELD_LABELS[f] ?? f).join(", ")}` : ""}
                        {i.places?.length ? ` · ${i.places.length} place${i.places.length === 1 ? "" : "s"}` : ""}
                        {i.quality_flags?.length ? ` · flags: ${i.quality_flags.join(", ")}` : ""}
                        {i.is_stale && (
                          <span className="ml-1 inline-flex items-center gap-0.5 text-amber-700">
                            <AlertTriangle className="h-3 w-3" /> changed since export
                          </span>
                        )}
                      </td>
                      <td className="py-2 pr-3">
                        <Badge variant="outline" className={`capitalize ${ITEM_STATUS_STYLE[i.status] ?? ""}`}>
                          {i.status === "pending" ? "Waiting" : i.status === "invalid" ? "Errors" : i.status}
                        </Badge>
                      </td>
                      <td className="py-2 pr-3 text-slate-500">{i.confidence !== null ? `${Math.round(Number(i.confidence) * 100)}%` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {lastPage > 1 && (
            <div className="flex justify-end items-center gap-2 mt-3">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <span className="text-xs text-slate-500">
                Page {page} of {lastPage}
              </span>
              <Button size="sm" variant="outline" disabled={page >= lastPage} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {openId !== null && (
        <Card className="border-indigo-100">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Compare question #{detail?.item.question_id ?? ""}</CardTitle>
            <Button size="sm" variant="ghost" onClick={() => setOpenId(null)}>
              Close
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {loadingDetail || !detail ? (
              <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
            ) : (
              <>
                {stale && (
                  <p className="text-sm text-amber-700 flex items-center gap-1">
                    <AlertTriangle className="h-4 w-4" /> This question was edited after the package was made. Check both
                    sides before approving.
                  </p>
                )}
                {detail.item.note && <p className="text-sm text-slate-600">AI note: {detail.item.note}</p>}
                {detail.changed_fields.length === 0 && !detail.proposed && (
                  <p className="text-sm text-slate-500">No content change was suggested.</p>
                )}
                {(detail.changed_fields.length ? detail.changed_fields : []).map((field) => (
                  <div key={field} className="rounded-md border border-slate-100">
                    <p className="px-2 py-1 text-xs font-semibold text-slate-600 bg-slate-50">{FIELD_LABELS[field] ?? field}</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-slate-100 text-xs">
                      <div className="bg-white p-2">
                        <p className="text-[10px] uppercase text-slate-400 mb-1">Now</p>
                        <pre className="whitespace-pre-wrap break-words text-slate-700">{show((detail.current as unknown as Record<string, unknown> | null)?.[field])}</pre>
                      </div>
                      <div className="bg-emerald-50/50 p-2">
                        <p className="text-[10px] uppercase text-emerald-600 mb-1">Suggested</p>
                        <pre className="whitespace-pre-wrap break-words text-slate-700">{show((detail.proposed as unknown as Record<string, unknown> | null)?.[field])}</pre>
                      </div>
                    </div>
                  </div>
                ))}
                {(detail.proposed_places?.length ?? 0) > 0 && (
                  <div className="text-xs text-slate-600 space-y-1">
                    <p className="font-semibold">Curriculum places</p>
                    <p>Now: {detail.current_places.length ? detail.current_places.map(placeText).join("; ") : "none"}</p>
                    <p>Suggested to add: {detail.proposed_places!.map((p) => placeText(p)).join("; ")}</p>
                  </div>
                )}
                {detail.item.errors?.length ? <p className="text-sm text-rose-600">{detail.item.errors.join(" ")}</p> : null}

                {inReview && ["pending", "flagged", "invalid"].includes(detail.item.status) && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                    <input
                      className="h-8 flex-1 min-w-48 rounded-md border border-slate-200 px-2 text-sm"
                      placeholder="Review note (optional)"
                      maxLength={500}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                    />
                    {!detail.item.errors?.length && detail.item.action !== "flag" && (
                      <Button size="sm" disabled={working} onClick={() => decide([detail.item.id], "approve", stale, note)}>
                        <Check className="h-3 w-3 mr-1" /> {stale ? "Approve anyway" : "Approve"}
                      </Button>
                    )}
                    <Button size="sm" variant="outline" disabled={working} onClick={() => decide([detail.item.id], "reject", false, note)}>
                      Reject
                    </Button>
                    <Button size="sm" variant="outline" disabled={working} onClick={() => decide([detail.item.id], "skip", false, note)}>
                      Skip
                    </Button>
                    {detail.item.status !== "flagged" && (
                      <Button size="sm" variant="outline" disabled={working} onClick={() => decide([detail.item.id], "flag", false, note)}>
                        Flag
                      </Button>
                    )}
                    <Link className="text-xs text-indigo-600 hover:underline" href={`/admin/questions/${detail.item.question_id}`}>
                      Open question
                    </Link>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
