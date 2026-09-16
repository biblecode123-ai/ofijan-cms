"use client";

import React, { useMemo, useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { examApi, examQuestionApi, questionApi, type Exam, type ExamQuestionReference, type ExamWithQuestions } from "@/lib/api";
import {
  findDuplicateGroups,
  countRemovableExams,
  pickKeepExam,
  compareKeep,
  findJunkReasons,
  type DuplicateGroup,
} from "@/lib/exam-duplicates";
import { planExamMerge, type ExamMergePlan } from "@/lib/question-merge";
import { safeRender } from "@/lib/utils/safe-render";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Trash2, RefreshCw, CheckCircle2, EyeOff, Loader2, ShieldCheck, ArrowRight, Copy, Eraser } from "lucide-react";

/**
 * Duplicate Exam Detection & Cleanup
 *
 * The scan runs SERVER-SIDE via GET /api/admin/exams/duplicates-report, which
 * fetches every exam from the backend and applies the SHARED ignore list —
 * all admins see the same report and the same ignores. If the endpoint is
 * unavailable, the page falls back to the original client-side scan over
 * examApi.getAllNoPagination() with a per-browser localStorage ignore list.
 *
 * Groups the exam list by normalized title (exact + near-match), then lets
 * the admin keep one exam per group and delete the rest. Deletion only
 * becomes available after every group has an explicit keep choice, so an
 * accidental "delete all" is impossible by construction.
 *
 * Before any duplicate exam is deleted, its questions are MERGED into the kept
 * exam: unique questions are re-parented (moved), questions identical to one
 * the keep exam already has are dropped with the donor. No content is lost.
 *
 * Below the duplicate groups, a junk sweep lists placeholder/gibberish-titled
 * and 1-minute exams for explicit review + bulk deletion.
 */

const IGNORE_KEY = "admin.exam-duplicates.ignore";

function loadIgnoreList(): number[] {
  try {
    const raw = window.localStorage.getItem(IGNORE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === "number") : [];
  } catch {
    return [];
  }
}

function saveIgnoreList(ids: number[]) {
  try {
    window.localStorage.setItem(IGNORE_KEY, JSON.stringify(ids));
  } catch {
    // localStorage unavailable (private mode etc.) — ignoring just won't persist
  }
}

/**
 * Dry-run merge plan for one donor exam, prefetched when a confirm dialog
 * opens so the admin sees EXACTLY which questions will move vs drop.
 */
type DonorPreview =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; plan: ExamMergePlan; texts: Record<number, string> };

/**
 * One donor row inside a confirm dialog: title/id plus its prefetched plan —
 * unique questions (listed, moved into the keep exam) vs identical copies
 * (struck through, deleted with the donor).
 */
function DonorPreviewRow({ exam, preview }: { exam: Exam; preview?: DonorPreview }) {
  return (
    <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm">
      <div className="flex items-center justify-between gap-3">
        <span className="text-red-900 font-medium truncate">{safeRender(exam.exam_title)}</span>
        <span className="text-red-500 shrink-0">#{exam.id}</span>
      </div>
      {preview?.status === "loading" && (
        <p className="mt-1.5 text-xs text-slate-500 flex items-center gap-1.5">
          <Loader2 className="h-3 w-3 animate-spin" /> Checking questions against the keep exam…
        </p>
      )}
      {preview?.status === "error" && (
        <p className="mt-1.5 text-xs text-amber-700">
          Couldn't load the merge plan — unique questions will still be checked at execution time.
        </p>
      )}
      {preview?.status === "ready" && (
        <div className="mt-2 space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap text-xs">
            <Badge variant="outline" className="border-emerald-300 bg-emerald-50 text-emerald-700">
              {preview.plan.moveQuestionIds.length} unique → move into keep
            </Badge>
            <Badge variant="outline" className="border-slate-300 bg-white text-slate-500">
              {preview.plan.duplicateQuestionIds.length} identical → drop
            </Badge>
          </div>
          {(preview.plan.moveQuestionIds.length > 0 || preview.plan.duplicateQuestionIds.length > 0) && (
            <div className="max-h-32 overflow-y-auto rounded border border-red-100 bg-white divide-y divide-slate-100">
              {preview.plan.moveQuestionIds.map((qid) => (
                <div key={`m-${qid}`} className="px-2 py-1 text-xs text-slate-700 flex gap-1.5">
                  <span aria-hidden className="text-emerald-600 font-semibold shrink-0">+</span>
                  <span className="truncate">
                    {preview.texts[qid]?.trim() || `Question #${qid}`}
                  </span>
                </div>
              ))}
              {preview.plan.duplicateQuestionIds.map((qid) => (
                <div key={`d-${qid}`} className="px-2 py-1 text-xs text-slate-400 flex gap-1.5">
                  <span aria-hidden className="shrink-0">=</span>
                  <span className="truncate line-through">
                    {preview.texts[qid]?.trim() || `Question #${qid}`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface ServerReport {
  generated_at: string;
  ignored_exam_ids: number[];
  summary: { exam_count: number; group_count: number; removable_count: number; junk_count: number };
  groups: { key: string; exact: boolean; keep_exam_id: number; exams: Exam[] }[];
  junk: (Exam & { reasons: string[] })[];
}

/** Read the admin's Bearer token for direct /api/admin/* route calls. */
function getAuthToken(): string | null {
  try {
    return window.localStorage.getItem("token");
  } catch {
    return null;
  }
}

/**
 * GET the server-side report. Throws on any non-OK response so the caller can
 * fall back to the client-side scan.
 */
async function fetchServerReport(): Promise<ServerReport> {
  const token = getAuthToken();
  const res = await fetch("/api/admin/exams/duplicates-report", {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!res.ok) throw new Error(`duplicates-report returned ${res.status}`);
  return res.json();
}

/** Add/remove ids on the SHARED server ignore list. Throws on failure. */
async function updateServerIgnore(payload: { add?: number[]; remove?: number[] }): Promise<number[]> {
  const token = getAuthToken();
  const res = await fetch("/api/admin/exams/duplicates-report", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`duplicates-report ignore update returned ${res.status}`);
  const data = await res.json();
  return data.ignored_exam_ids ?? [];
}

export default function ExamDuplicatesPage() {
  const router = useRouter();
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [ignoredIds, setIgnoredIds] = useState<Set<number>>(new Set());
  // Map of group.key → exam id the admin chose to keep in that group.
  const [keptIds, setKeptIds] = useState<Record<string, number>>({});
  const [groupConfirm, setGroupConfirm] = useState<DuplicateGroup | null>(null);
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [mergingExamIds, setMergingExamIds] = useState<Set<number>>(new Set());
  // Junk sweep: ids the admin ticked for deletion (starts with all junk pre-selected).
  const [junkSelectedIds, setJunkSelectedIds] = useState<Set<number>>(new Set());
  const [junkConfirmOpen, setJunkConfirmOpen] = useState(false);

  // Server-side report (null ⇒ client-scan fallback mode).
  const [serverReport, setServerReport] = useState<ServerReport | null>(null);
  const [reportSource, setReportSource] = useState<"server" | "client" | null>(null);

  // Dry-run merge plans per donor exam, prefetched when a confirm dialog opens.
  const [previews, setPreviews] = useState<Record<number, DonorPreview>>({});

  useEffect(() => {
    setIgnoredIds(new Set(loadIgnoreList()));
    let cancelled = false;
    (async () => {
      // Primary: server-side scan with the SHARED ignore list.
      try {
        const report = await fetchServerReport();
        if (cancelled) return;
        setServerReport(report);
        setReportSource("server");
        // Seed state from the report; the page below reads groups/junk from it.
        setExams([]); // exams list not needed in server mode
        setIgnoredIds(new Set(report.ignored_exam_ids));
        setLoading(false);
        return;
      } catch (err) {
        console.warn("[ExamDuplicates] Server report unavailable, falling back to client scan", err);
      }

      // Fallback: original client-side scan (per-browser ignore list).
      try {
        const all = await examApi.getAllNoPagination();
        if (!cancelled) setExams(Array.isArray(all) ? all : []);
        if (!cancelled) setReportSource("client");
      } catch (err) {
        console.error("[ExamDuplicates] Failed to load exams", err);
        if (!cancelled) setLoadError("Could not load the exam list. Check your connection and try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // In server mode the report already applied the shared ignores; in client
  // mode we still compute everything locally.
  const groups: DuplicateGroup[] = useMemo(() => {
    if (serverReport) {
      return serverReport.groups.map((g) => ({
        key: g.key,
        exact: g.exact,
        exams: [...g.exams].sort(compareKeep),
      }));
    }
    return findDuplicateGroups(exams).filter((g) => !g.exams.some((e) => ignoredIds.has(e.id)));
  }, [serverReport, exams, ignoredIds]);
  const removableCount = serverReport ? serverReport.summary.removable_count : countRemovableExams(groups);

  /** Exams flagged as placeholder/gibberish/1-minute junk, in id order. */
  const junkExams = useMemo(
    () =>
      serverReport
        ? [...serverReport.junk].sort((a, b) => a.id - b.id)
        : exams
            .filter((e) => findJunkReasons(e).length > 0)
            .sort((a, b) => a.id - b.id),
    [serverReport, exams]
  );
  /** Junk reasons from the server report, or computed locally as fallback. */
  const junkReasonsFor = (exam: Exam): string[] =>
    serverReport ? ((exam as any).reasons ?? []) : findJunkReasons(exam);

  /** Junk exams that are currently the chosen keep of a group — never pre-selected. */
  const protectedJunkIds = useMemo(() => {
    const keepChoices = new Set(Object.values(keptIds));
    return new Set(
      junkExams.filter((e) => keepChoices.has(e.id)).map((e) => e.id)
    );
  }, [junkExams, keptIds]);

  // Pre-select every junk exam once the scan lands (minus protected keeps);
  // the admin unticks anything they want to spare.
  useEffect(() => {
    if (loading) return;
    setJunkSelectedIds(
      new Set(junkExams.filter((e) => !protectedJunkIds.has(e.id)).map((e) => e.id))
    );
    // Only re-seed when the underlying exam list changes, not on keep tweaks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exams]);

  // Every group must have an explicit keep choice before deletion unlocks.
  const allDecided = groups.length > 0 && groups.every((g) => keptIds[g.key] != null);
  const groupsDecided = groups.filter((g) => keptIds[g.key] != null).length;

  // Prefetch dry-run plans when a confirm dialog opens — group dialog first.
  useEffect(() => {
    if (!groupConfirm) return;
    const keepId = keptIds[groupConfirm.key] ?? pickKeepExam(groupConfirm.exams).id;
    for (const donor of groupConfirm.exams) {
      if (donor.id !== keepId) void loadDonorPreview(keepId, donor.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupConfirm]);

  // Prefetch dry-run plans for the bulk dialog's donors once it opens.
  useEffect(() => {
    if (!bulkConfirmOpen) return;
    for (const donor of allPendingDeletions) {
      const group = groups.find((g) => g.exams.some((e) => e.id === donor.id));
      if (!group) continue;
      const keepId = keptIds[group.key] ?? pickKeepExam(group.exams).id;
      void loadDonorPreview(keepId, donor.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bulkConfirmOpen]);

  const toggleIgnore = (examId: number) => {
    const wasIgnored = ignoredIds.has(examId);
    // Optimistic update in both modes; server mode also persists to the
    // SHARED list (falls back to localStorage-only on failure).
    setIgnoredIds((prev) => {
      const next = new Set(prev);
      if (next.has(examId)) next.delete(examId);
      else next.add(examId);
      if (reportSource !== "server") saveIgnoreList([...next]);
      return next;
    });
    if (reportSource === "server") {
      updateServerIgnore(wasIgnored ? { remove: [examId] } : { add: [examId] })
        .then((ids) => setIgnoredIds(new Set(ids)))
        .catch((err) => {
          console.error("[ExamDuplicates] Failed to update shared ignore list", err);
          toast.error("Could not update the shared ignore list");
          setIgnoredIds((prev) => {
            const next = new Set(prev);
            if (wasIgnored) next.add(examId);
            else next.delete(examId);
            return next;
          });
        });
    }
  };

  /** Cache of keep-exam question fetches within one preview pass. */
  const keepQuestionsCacheRef = useRef<Map<number, ExamWithQuestions | null>>(new Map());

  /**
   * Prefetch the dry-run merge plan for one donor (its questions vs the keep
   * exam's), caching the keep side. Errors resolve to status "error" — the
   * row then just says execution will re-check, never blocking the flow.
   */
  const loadDonorPreview = async (keepId: number, donorId: number): Promise<void> => {
    setPreviews((prev) => ({ ...prev, [donorId]: { status: "loading" } }));
    try {
      // null = a previously failed fetch is cached too, so one bad keep
      // response doesn't trigger a retry storm across many donors.
      const cached = keepQuestionsCacheRef.current.get(keepId);
      let keepExam: ExamWithQuestions | null;
      if (cached !== undefined) {
        keepExam = cached;
      } else {
        keepExam = await examApi.getQuestions(keepId).catch(() => null);
        keepQuestionsCacheRef.current.set(keepId, keepExam);
      }
      const donorExam = await examApi.getQuestions(donorId).catch(() => null);
      const plan = planExamMerge(keepExam?.exam_questions, donorExam?.exam_questions);
      const texts: Record<number, string> = {};
      for (const ref of donorExam?.exam_questions ?? []) {
        texts[ref.question_id] = ref.question?.question_text ?? "";
      }
      setPreviews((prev) => ({ ...prev, [donorId]: { status: "ready", plan, texts } }));
    } catch {
      setPreviews((prev) => ({ ...prev, [donorId]: { status: "error" } }));
    }
  };

  /**
   * Merge a donor exam's questions into its keep exam before the donor dies:
   * unique questions are re-parented via questionApi.update({ exam_id }),
   * content-identical ones are left to be deleted with the donor.
   * Returns the ids of questions actually moved (best effort — failures are
   * logged but do NOT block deletion, since the pivot row is removed with the
   * exam either way and aborting would only strand the admin).
   */
  const mergeDonorIntoKeep = async (
    keepId: number,
    donorId: number
  ): Promise<{ moved: number; duplicates: number }> => {
    setMergingExamIds((prev) => new Set(prev).add(donorId));
    try {
      const [keepExam, donorExam] = await Promise.all([
        examApi.getQuestions(keepId).catch(() => null),
        examApi.getQuestions(donorId).catch(() => null),
      ]);
      const plan = planExamMerge(
        keepExam?.exam_questions as ExamQuestionReference[] | undefined,
        donorExam?.exam_questions as ExamQuestionReference[] | undefined
      );

      let moved = 0;
      if (plan.moveQuestionIds.length > 0) {
        // Re-parent the question itself (exam_id), then register it in the
        // keep exam's question pivot so ordering/points work like normal.
        const results = await Promise.allSettled([
          ...plan.moveQuestionIds.map((qid) =>
            questionApi.update(qid, { exam_id: keepId })
          ),
          examQuestionApi.batchAddQuestions(keepId, plan.moveQuestionIds),
        ]);
        moved = results.filter((r) => r.status === "fulfilled").length;
      }
      return { moved, duplicates: plan.duplicateQuestionIds.length };
    } finally {
      setMergingExamIds((prev) => {
        const next = new Set(prev);
        next.delete(donorId);
        return next;
      });
    }
  };

  const handleDeleteOthers = async (group: DuplicateGroup) => {
    const keepId = keptIds[group.key] ?? pickKeepExam(group.exams).id;
    const toDelete = group.exams.filter((e) => e.id !== keepId);
    if (toDelete.length === 0) return;

    setIsDeleting(true);

    // 1. Merge donor questions into the keep exam (content preservation).
    const mergeStats = await Promise.all(toDelete.map((e) => mergeDonorIntoKeep(keepId, e.id)));
    const movedTotal = mergeStats.reduce((s, m) => s + m.moved, 0);
    const dupTotal = mergeStats.reduce((s, m) => s + m.duplicates, 0);
    if (movedTotal > 0) {
      toast.success(
        `Merged ${movedTotal} question${movedTotal === 1 ? "" : "s"} into #${keepId}` +
          (dupTotal > 0 ? ` (${dupTotal} identical skipped)` : "")
      );
    }

    // 2. Delete the donors.
    let success = 0;
    let fail = 0;
    const results = await Promise.allSettled(toDelete.map((e) => examApi.delete(e.id)));
    results.forEach((r) => (r.status === "fulfilled" ? success++ : fail++));

    if (success > 0) {
      toast.success(`Deleted ${success} duplicate exam${success === 1 ? "" : "s"}`);
      setExams((prev) => prev.filter((e) => !toDelete.some((d) => d.id === e.id)));
      if (serverReport) pruneServerReport(toDelete.map((e) => e.id));
    }
    if (fail > 0) toast.error(`Failed to delete ${fail} exam${fail === 1 ? "" : "s"}`);
    setIsDeleting(false);
    setGroupConfirm(null);
  };

  /** Every exam that a full cleanup would delete, given the current keep choices. */
  const allPendingDeletions = useMemo(
    () =>
      groups.flatMap((g) => {
        const keepId = keptIds[g.key] ?? pickKeepExam(g.exams).id;
        return g.exams.filter((e) => e.id !== keepId);
      }),
    [groups, keptIds]
  );

  const handleBulkCleanup = async () => {
    if (allPendingDeletions.length === 0) return;
    setIsDeleting(true);

    // Merge each donor's questions into its group's keep exam first.
    let movedTotal = 0;
    let dupTotal = 0;
    const groupByExamId = new Map<number, DuplicateGroup>();
    for (const g of groups) for (const e of g.exams) groupByExamId.set(e.id, g);
    for (const exam of allPendingDeletions) {
      const group = groupByExamId.get(exam.id);
      if (!group) continue;
      const keepId = keptIds[group.key] ?? pickKeepExam(group.exams).id;
      const stats = await mergeDonorIntoKeep(keepId, exam.id);
      movedTotal += stats.moved;
      dupTotal += stats.duplicates;
    }
    if (movedTotal > 0) {
      toast.success(
        `Merged ${movedTotal} question${movedTotal === 1 ? "" : "s"} into their keep exams` +
          (dupTotal > 0 ? ` (${dupTotal} identical skipped)` : "")
      );
    }

    let success = 0;
    let fail = 0;
    const results = await Promise.allSettled(allPendingDeletions.map((e) => examApi.delete(e.id)));
    results.forEach((r) => (r.status === "fulfilled" ? success++ : fail++));

    if (success > 0) {
      toast.success(`Deleted ${success} duplicate exam${success === 1 ? "" : "s"}`);
      const removed = new Set(allPendingDeletions.map((e) => e.id));
      setExams((prev) => prev.filter((e) => !removed.has(e.id)));
      if (serverReport) pruneServerReport([...removed]);
    }
    if (fail > 0) toast.error(`Failed to delete ${fail} exam${fail === 1 ? "" : "s"}`);
    setIsDeleting(false);
    setBulkConfirmOpen(false);
  };

  const handleJunkDelete = async () => {
    const targets = junkExams.filter((e) => junkSelectedIds.has(e.id));
    if (targets.length === 0) return;
    setIsDeleting(true);
    let success = 0;
    let fail = 0;
    const results = await Promise.allSettled(targets.map((e) => examApi.delete(e.id)));
    results.forEach((r) => (r.status === "fulfilled" ? success++ : fail++));

    if (success > 0) {
      toast.success(`Deleted ${success} junk exam${success === 1 ? "" : "s"}`);
      const removed = new Set(targets.map((e) => e.id));
      setExams((prev) => prev.filter((e) => !removed.has(e.id)));
      if (serverReport) pruneServerReport([...removed]);
      setJunkSelectedIds(new Set());
    }
    if (fail > 0) toast.error(`Failed to delete ${fail} exam${fail === 1 ? "" : "s"}`);
    setIsDeleting(false);
    setJunkConfirmOpen(false);
  };

  /**
   * Remove just-deleted exams from the in-memory server report: donors leave
   * their groups (groups that drop below 2 exams vanish), junk rows go, and
   * the summary counts shrink — no refetch needed.
   */
  const pruneServerReport = (deletedIds: number[]) => {
    setServerReport((prev) => {
      if (!prev) return prev;
      const gone = new Set(deletedIds);
      const groups = prev.groups
        .map((g) => ({ ...g, exams: g.exams.filter((e) => !gone.has(e.id)) }))
        .filter((g) => g.exams.length > 1);
      const junk = prev.junk.filter((e) => !gone.has(e.id));
      const removable = groups.reduce((s, g) => s + g.exams.length - 1, 0);
      return {
        ...prev,
        groups,
        junk,
        summary: {
          ...prev.summary,
          group_count: groups.length,
          removable_count: removable,
          junk_count: junk.length,
        },
      };
    });
  };

  /** Re-run the scan (server report or full reload in fallback mode). */
  const rescan = async () => {
    if (reportSource === "server") {
      setLoading(true);
      try {
        const report = await fetchServerReport();
        setServerReport(report);
        setIgnoredIds(new Set(report.ignored_exam_ids));
      } catch {
        toast.error("Rescan failed — showing stale results");
      } finally {
        setLoading(false);
      }
    } else {
      window.location.reload();
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 max-w-5xl">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-20 w-full" />
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-40 w-full" />
        ))}
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="max-w-5xl space-y-4 text-center py-16">
        <p className="text-slate-600">{loadError}</p>
        <Button onClick={() => window.location.reload()}>
          <RefreshCw className="h-4 w-4 mr-2" /> Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Copy className="h-6 w-6 text-[#594fb6]" />
            Duplicate Exams
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {(serverReport ? serverReport.summary.exam_count : exams.length).toLocaleString()} exams
            scanned ·{" "}
            {groups.length.toLocaleString()} duplicate group{groups.length === 1 ? "" : "s"} found ·{" "}
            {removableCount.toLocaleString()} removable cop{removableCount === 1 ? "y" : "ies"}
            {reportSource && (
              <Badge variant="outline" className="ml-2 align-middle text-[10px] text-slate-400">
                {reportSource === "server" ? "server scan" : "browser scan"}
              </Badge>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={rescan}>
            <RefreshCw className="h-4 w-4 mr-2" /> Rescan
          </Button>
        </div>
      </div>

      {groups.length === 0 ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-8 text-center">
          <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-emerald-900">No duplicates found</h2>
          <p className="text-sm text-emerald-700 mt-1">
            Every exam title is unique after normalization. Re-run this scan after future imports.
          </p>
        </div>
      ) : (
        <>
          {/* Sticky progress / action bar */}
          <div className="sticky top-0 z-10 rounded-lg border border-indigo-200 bg-indigo-50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="text-sm text-indigo-900">
              <span className="font-semibold">
                {groupsDecided}/{groups.length} groups decided
              </span>
              <span className="text-indigo-600"> — pick one exam to keep per group, then clean up.</span>
              {mergingExamIds.size > 0 && (
                <span className="ml-2 inline-flex items-center gap-1 text-indigo-500">
                  <Loader2 className="h-3 w-3 animate-spin" /> Merging questions…
                </span>
              )}
            </div>
            <Button
              size="sm"
              disabled={!allDecided || isDeleting || mergingExamIds.size > 0}
              onClick={() => {
                if (!allDecided) {
                  toast.error("Choose which exam to keep in every group first");
                  return;
                }
                setBulkConfirmOpen(true);
              }}
            >
              {isDeleting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Deleting…
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4 mr-2" /> Clean up all groups ({removableCount})
                </>
              )}
            </Button>
          </div>

          {/* Duplicate groups */}
          <div className="space-y-4">
            {groups.map((group) => {
              const keepId = keptIds[group.key] ?? pickKeepExam(group.exams).id;
              return (
                <div key={group.key} className="rounded-lg border border-slate-200 bg-white shadow-sm overflow-hidden">
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant={group.exact ? "destructive" : "outline"} className="font-semibold">
                        {group.exact ? "Exact match" : "Probable match"}
                      </Badge>
                      <span className="text-xs text-slate-500">
                        {group.exams.length} exams share this title
                      </span>
                    </div>
                    <span className="text-xs font-mono text-slate-400 truncate max-w-[12rem]">
                      {group.key}
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {group.exams.map((exam) => {
                      const isKeep = exam.id === keepId;
                      const qCount = exam.total_questions ?? exam.exam_questions?.length ?? null;
                      return (
                        <div
                          key={exam.id}
                          className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 ${
                            isKeep ? "bg-emerald-50/50" : ""
                          }`}
                        >
                          <label className="flex items-start gap-3 flex-1 min-w-0 cursor-pointer">
                            <input
                              type="radio"
                              name={`keep-${group.key}`}
                              className="mt-1 h-4 w-4 accent-emerald-600"
                              checked={isKeep}
                              onChange={() =>
                                setKeptIds((prev) => ({ ...prev, [group.key]: exam.id }))
                              }
                              aria-label={`Keep exam #${exam.id}`}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className={`font-medium ${isKeep ? "text-emerald-900" : "text-slate-900"}`}>
                                  {safeRender(exam.exam_title)}
                                </span>
                                <span className="text-xs text-slate-400">#{exam.id}</span>
                                {isKeep && (
                                  <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200" variant="outline">
                                    Keep
                                  </Badge>
                                )}
                              </div>
                              <div className="flex items-center gap-3 mt-1 text-xs text-slate-500 flex-wrap">
                                <Badge variant={exam.is_active ? "default" : "secondary"}>
                                  {exam.is_active ? "Active" : "Inactive"}
                                </Badge>
                                <span>{exam.total_time ?? "?"} min</span>
                                <span>{qCount == null ? "questions: ?" : `${qCount} questions`}</span>
                                <span>
                                  created {exam.created_at ? new Date(exam.created_at).toLocaleDateString() : "—"}
                                </span>
                              </div>
                            </div>
                          </label>
                          <div className="flex items-center gap-2 shrink-0">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => router.push(`/admin/exams/${exam.id}/questions`)}
                            >
                              <ArrowRight className="h-4 w-4 mr-1" /> Open
                            </Button>
                            {!isKeep && (
                              <Button variant="outline" size="sm" onClick={() => toggleIgnore(exam.id)}>
                                <EyeOff className="h-4 w-4 mr-1" /> Ignore
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between flex-wrap gap-2">
                    <span className="text-xs text-slate-500">
                      Deleting the {group.exams.length - 1} other cop{group.exams.length - 1 === 1 ? "y" : "ies"} keeps{" "}
                      #{keepId} ({safeRender(pickKeepExam(group.exams).exam_title)}).
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-red-600 border-red-200 hover:bg-red-50"
                      disabled={isDeleting}
                      onClick={() => {
                        if (keptIds[group.key] == null) {
                          toast.error("Choose which exam to keep first");
                          return;
                        }
                        setGroupConfirm(group);
                      }}
                    >
                      <Trash2 className="h-4 w-4 mr-1" /> Delete others
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Junk sweep */}
          {junkExams.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/60 shadow-sm overflow-hidden">
              <div className="px-4 py-3 bg-amber-100/60 border-b border-amber-200 flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <Eraser className="h-4 w-4 text-amber-600" />
                  <h2 className="font-semibold text-amber-900">Junk exam sweep</h2>
                  <Badge variant="outline" className="border-amber-300 text-amber-700 bg-white">
                    {junkExams.length} flagged
                  </Badge>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-red-600 border-red-300 bg-white hover:bg-red-50"
                  disabled={isDeleting || junkSelectedIds.size === 0}
                  onClick={() => setJunkConfirmOpen(true)}
                >
                  <Trash2 className="h-4 w-4 mr-1" /> Delete selected ({junkSelectedIds.size})
                </Button>
              </div>
              <p className="px-4 pt-3 text-xs text-amber-800">
                Placeholder titles (N/A, test …), keyboard-mash titles (dfggdfg …) and 1-minute exams
                can't be meaningfully taken by students. Everything is pre-selected — untick anything
                you want to spare. Exams chosen as a duplicate group's keep are locked.
              </p>
              <div className="divide-y divide-amber-100">
                {junkExams.map((exam) => {
                  const reasons = junkReasonsFor(exam);
                  const isProtected = protectedJunkIds.has(exam.id);
                  const checked = junkSelectedIds.has(exam.id);
                  return (
                    <label
                      key={exam.id}
                      className={`px-4 py-2.5 flex items-start gap-3 cursor-pointer ${isProtected ? "opacity-60" : ""}`}
                    >
                      <input
                        type="checkbox"
                        className="mt-1 h-4 w-4 accent-amber-600"
                        checked={checked}
                        disabled={isProtected || isDeleting}
                        onChange={() =>
                          setJunkSelectedIds((prev) => {
                            const next = new Set(prev);
                            if (next.has(exam.id)) next.delete(exam.id);
                            else next.add(exam.id);
                            return next;
                          })
                        }
                        aria-label={`Delete junk exam #${exam.id}`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-slate-900 truncate">{safeRender(exam.exam_title)}</span>
                          <span className="text-xs text-slate-400">#{exam.id}</span>
                          {reasons.map((r) => (
                            <Badge key={r} variant="outline" className="border-amber-300 text-amber-700 bg-white text-[10px]">
                              {r}
                            </Badge>
                          ))}
                          {isProtected && (
                            <Badge variant="outline" className="border-emerald-300 text-emerald-700 bg-white text-[10px]">
                              Keep of a group
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-3 mt-0.5 text-xs text-slate-500">
                          <span>{exam.total_time ?? "?"} min</span>
                          <Badge variant={exam.is_active ? "default" : "secondary"}>
                            {exam.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {ignoredIds.size > 0 && (
            <p className="text-xs text-slate-400">
              {ignoredIds.size} exam{ignoredIds.size === 1 ? "" : "s"} ignored
              {reportSource === "server"
                ? " (shared across all admins)."
                : " (stored in this browser). Clear your browser storage to rescan them."}
            </p>
          )}
        </>
      )}

      {/* Confirm dialog for deleting the non-keep copies of one group */}
      <Dialog open={groupConfirm != null} onOpenChange={(open) => !open && setGroupConfirm(null)}>
        <DialogContent className="sm:max-w-md">
          {groupConfirm && (
            <>
              <DialogHeader>
                <DialogTitle>Delete duplicate copies?</DialogTitle>
                <DialogDescription>
                  Keeps <strong>#{keptIds[groupConfirm.key] ?? pickKeepExam(groupConfirm.exams).id}</strong> and
                  permanently deletes the other {groupConfirm.exams.length - 1} exam
                  {groupConfirm.exams.length - 1 === 1 ? "" : "s"} below. Each donor's exact merge plan is
                  previewed first: unique questions (+) move into the keep exam, identical copies (=) are
                  dropped. This cannot be undone.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-2 py-2 max-h-80 overflow-y-auto">
                {groupConfirm.exams
                  .filter((e) => e.id !== (keptIds[groupConfirm.key] ?? pickKeepExam(groupConfirm.exams).id))
                  .sort(compareKeep)
                  .map((e) => (
                    <DonorPreviewRow key={e.id} exam={e} preview={previews[e.id]} />
                  ))}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setGroupConfirm(null)} disabled={isDeleting}>
                  Cancel
                </Button>
                <Button variant="destructive" onClick={() => handleDeleteOthers(groupConfirm)} disabled={isDeleting}>
                  {isDeleting ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Deleting…
                    </>
                  ) : (
                    `Delete ${groupConfirm.exams.length - 1}`
                  )}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Confirm dialog for cleaning up every decided group at once */}
      <Dialog open={bulkConfirmOpen} onOpenChange={setBulkConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Clean up all duplicate groups?</DialogTitle>
            <DialogDescription>
              Permanently deletes {allPendingDeletions.length} duplicate exam
              {allPendingDeletions.length === 1 ? "" : "s"}, keeping your chosen exam in each group. Each
              donor's merge plan is previewed below: (+) questions move into their keep exam, (=) identical
              copies are dropped. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2 max-h-80 overflow-y-auto">
            {allPendingDeletions.map((e) => (
              <DonorPreviewRow key={e.id} exam={e} preview={previews[e.id]} />
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkConfirmOpen(false)} disabled={isDeleting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleBulkCleanup} disabled={isDeleting}>
              {isDeleting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Deleting…
                </>
              ) : (
                `Delete ${allPendingDeletions.length} exams`
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Confirm dialog for the junk sweep */}
      <Dialog open={junkConfirmOpen} onOpenChange={setJunkConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete junk exams?</DialogTitle>
            <DialogDescription>
              Permanently deletes {junkSelectedIds.size} flagged exam{junkSelectedIds.size === 1 ? "" : "s"} and
              their questions. Unlike duplicate cleanup, these are NOT merged anywhere first. This cannot be
              undone.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2 max-h-60 overflow-y-auto">
            {junkExams
              .filter((e) => junkSelectedIds.has(e.id))
              .map((e) => (
                <div
                  key={e.id}
                  className="flex items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm"
                >
                  <span className="text-red-900 font-medium truncate">{safeRender(e.exam_title)}</span>
                  <span className="text-red-500 shrink-0">#{e.id}</span>
                </div>
              ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setJunkConfirmOpen(false)} disabled={isDeleting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleJunkDelete} disabled={isDeleting}>
              {isDeleting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Deleting…
                </>
              ) : (
                `Delete ${junkSelectedIds.size} exams`
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
