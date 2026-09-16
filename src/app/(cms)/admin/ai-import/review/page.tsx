"use client";

import { useCallback, useEffect, useMemo, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { aiImportApi, courseApi, chapterApi, topicApi, subtopicApi, departmentApi, examApi } from "@/lib/api";
import type { ImportItem, Exam } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  Loader2,
  Search,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Check,
  X,
  Save,
  RotateCcw,
  FileText,
  Stamp,
  Ban,
  Copy,
  Link2,
} from "lucide-react";

/* ============================ types ============================ */

interface ItemStats {
  total: number;
  valid: number;
  needs_review: number;
  invalid: number;
  duplicates: number;
  pending: number;
  approved: number;
  rejected: number;
  imported: number;
  missing_answer: number;
  missing_explanation: number;
}

interface DocInfo {
  id: number;
  original_name: string;
  status: string;
  total_pages?: number | null;
  questions_found?: number | null;
}

interface Filters {
  validation_status: string;
  review_status: string;
  duplicate_status: string;
  missing: string;
  source_page: string;
  q: string;
}

const EMPTY_FILTERS: Filters = {
  validation_status: "all",
  review_status: "all",
  duplicate_status: "all",
  missing: "all",
  source_page: "",
  q: "",
};

const TYPE_LABELS: Record<string, string> = {
  multiple_choice: "Multiple choice",
  true_false: "True / false",
  essay: "Essay",
  blank: "Fill in the blank",
  matching: "Matching",
};

const DIFFICULTIES = ["easy", "medium", "hard"] as const;
const BLOOMS = ["remember", "understand", "apply", "analyze", "evaluate", "create"] as const;

/* ============================ page ============================ */

export default function ImportReviewPageWrapper() {
  return (
    <Suspense fallback={
      <div className="flex justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-stone-400" />
      </div>
    }>
      <ImportReviewPage />
    </Suspense>
  );
}

function ImportReviewPage() {
  const searchParams = useSearchParams();
  const documentId = Number(searchParams.get("documentId")) || null;

  const [doc, setDoc] = useState<DocInfo | null>(null);
  const [items, setItems] = useState<ImportItem[]>([]);
  const [stats, setStats] = useState<ItemStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);

  // drafts: item id -> editable fields
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [showRaw, setShowRaw] = useState<Record<number, boolean>>({});

  // bulk selection + actions
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);

  // import flow
  const [importBarOpen, setImportBarOpen] = useState(false);
  const [duplicateAction, setDuplicateAction] = useState<"skip" | "import" | "replace">("skip");
  const [importBusy, setImportBusy] = useState(false);
  const [importResult, setImportResult] = useState<{ imported: number; skipped: number; failed: number; replaced: number } | null>(null);

  // attach-to-exam flow
  const [attachBarOpen, setAttachBarOpen] = useState(false);
  const [exams, setExams] = useState<Exam[]>([]);
  const [examsLoaded, setExamsLoaded] = useState(false);
  const [attachExamId, setAttachExamId] = useState<string>("");
  const [attachBusy, setAttachBusy] = useState(false);
  const [attachResult, setAttachResult] = useState<{ added: number; total: number; examTitle: string } | null>(null);

  // blueprint dimension lists (shared across cards)
  const [departments, setDepartments] = useState<{ id: number; name: string }[]>([]);
  const [courses, setCourses] = useState<{ id: number; name: string }[]>([]);
  const [chapters, setChapters] = useState<{ id: number; name: string }[]>([]);
  const [topics, setTopics] = useState<{ id: number; name: string }[]>([]);
  const [subtopics, setSubtopics] = useState<{ id: number; name: string }[]>([]);

  // exam list for the attach flow (lazy: fetched the first time the attach rail opens)
  useEffect(() => {
    if (!attachBarOpen || examsLoaded) return;
    let cancelled = false;
    examApi
      .getAllNoPagination()
      .then((rows) => {
        if (cancelled) return;
        const list = [...rows].sort((a, b) => (b.id ?? 0) - (a.id ?? 0));
        setExams(list);
        setExamsLoaded(true);
      })
      .catch(() => {
        if (!cancelled) toast.error("Could not load exams — reopen the attach panel to retry.");
      });
    return () => { cancelled = true; };
  }, [attachBarOpen, examsLoaded]);

  /* Debounce search input into committed filters. */
  useEffect(() => {
    const t = setTimeout(() => setFilters((f) => ({ ...f, q: searchInput })), 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    setPage(1);
  }, [filters]);

  /* Document header. */
  useEffect(() => {
    if (!documentId) return;
    let cancelled = false;
    aiImportApi
      .getById(documentId)
      .then((res) => {
        if (!cancelled) setDoc(((res as any)?.data ?? res) as DocInfo);
      })
      .catch(() => {
        /* header stays minimal; items may still load */
      });
    return () => {
      cancelled = true;
    };
  }, [documentId]);

  /* Items + stats. */
  const loadItems = useCallback(async () => {
    if (!documentId) return;
    setLoading(true);
    setError(null);
    try {
      const res: any = await aiImportApi.getItems(documentId, {
        page,
        per_page: 20,
        validation_status: filters.validation_status !== "all" ? filters.validation_status : undefined,
        review_status: filters.review_status !== "all" ? filters.review_status : undefined,
        duplicate_status: filters.duplicate_status !== "all" ? filters.duplicate_status : undefined,
        missing: filters.missing !== "all" ? (filters.missing as any) : undefined,
        source_page: filters.source_page ? Number(filters.source_page) : undefined,
        q: filters.q || undefined,
      });
      const rows: ImportItem[] = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      setItems(rows);
      setLastPage(res?.meta?.pagination?.total_pages ?? res?.last_page ?? 1);
      setTotal(res?.meta?.pagination?.total ?? res?.total ?? rows.length);
      setStats(res?.stats ?? res?.meta?.stats ?? null);
    } catch (err: any) {
      setError(err?.message || "Failed to load import items.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentId, page, filters]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  /* Dimension lists for the blueprint selects. */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const d = await departmentApi.getAllSimple().catch(() => null);
        if (!cancelled && d) {
          const list = Array.isArray((d as any)?.data?.data) ? (d as any).data.data : (d as any)?.data ?? d;
          setDepartments((list as any[]).map((x) => ({ id: x.id, name: x.name ?? `Department #${x.id}` })));
        }
      } catch {
        /* pickers stay empty */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const draftFor = (item: ImportItem): Draft =>
    drafts[item.id] ?? {
      question_text: item.question_text ?? "",
      explanation: item.explanation ?? "",
      options: (item.options ?? []).map((o) => ({ text: o.text, is_correct: !!o.is_correct })),
      question_type: item.question_type ?? "multiple_choice",
      difficulty: item.difficulty ?? "",
      bloom_level: item.bloom_level ?? "",
      course_id: item.course_id ? String(item.course_id) : "",
      chapter_id: item.chapter_id ? String(item.chapter_id) : "",
      topic_id: item.topic_id ? String(item.topic_id) : "",
      sub_topic_id: item.sub_topic_id ? String(item.sub_topic_id) : "",
    };

  const patchDraft = (id: number, patch: Partial<Draft>) =>
    setDrafts((prev) => ({ ...prev, [id]: { ...draftFor(items.find((i) => i.id === id)!), ...prev[id], ...patch } }));

  const discardDraft = (id: number) =>
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });

  const isDirty = (item: ImportItem) => {
    const d = drafts[item.id];
    if (!d) return false;
    return (
      d.question_text !== (item.question_text ?? "") ||
      d.explanation !== (item.explanation ?? "") ||
      JSON.stringify(d.options) !== JSON.stringify((item.options ?? []).map((o) => ({ text: o.text, is_correct: !!o.is_correct }))) ||
      d.question_type !== (item.question_type ?? "multiple_choice") ||
      d.difficulty !== (item.difficulty ?? "") ||
      d.bloom_level !== (item.bloom_level ?? "") ||
      d.course_id !== (item.course_id ? String(item.course_id) : "") ||
      d.chapter_id !== (item.chapter_id ? String(item.chapter_id) : "") ||
      d.topic_id !== (item.topic_id ? String(item.topic_id) : "") ||
      d.sub_topic_id !== (item.sub_topic_id ? String(item.sub_topic_id) : "")
    );
  };

  const saveItem = async (item: ImportItem) => {
    const d = drafts[item.id];
    if (!d) return;
    setSavingId(item.id);
    try {
      await aiImportApi.updateItem(item.id, {
        question_text: d.question_text,
        explanation: d.explanation || null,
        options: d.options.map((o) => ({ text: o.text, is_correct: o.is_correct })),
        question_type: d.question_type,
        difficulty: (d.difficulty || null) as any,
        bloom_level: (d.bloom_level || null) as any,
        course_id: d.course_id ? Number(d.course_id) : null,
        chapter_id: d.chapter_id ? Number(d.chapter_id) : null,
        topic_id: d.topic_id ? Number(d.topic_id) : null,
        sub_topic_id: d.sub_topic_id ? Number(d.sub_topic_id) : null,
      });
      toast.success(`Question ${item.source_question_number ?? item.id} saved`);
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      await loadItems();
    } catch (err: any) {
      toast.error(err?.message || "Save failed");
    } finally {
      setSavingId(null);
    }
  };

  const act = async (item: ImportItem, action: "approve" | "reject") => {
    if (isDirty(item)) await saveItem(item);
    try {
      await (action === "approve" ? aiImportApi.approveItem(item.id) : aiImportApi.rejectItem(item.id));
      toast.success(action === "approve" ? "Approved" : "Rejected");
      await loadItems();
    } catch (err: any) {
      toast.error(err?.message || `Cannot ${action}`);
    }
  };

  const bulkApprove = async () => {
    if (!documentId) return;
    setBulkBusy(true);
    try {
      const ids = selected.size > 0 ? [...selected] : undefined;
      const res = await aiImportApi.bulkApproveItems(documentId, ids, true);
      toast.success(`Approved ${res?.approved ?? 0}${res?.skipped ? ` · ${res.skipped} skipped` : ""}`);
      setSelected(new Set());
      await loadItems();
    } catch (err: any) {
      toast.error(err?.message || "Bulk approval failed");
    } finally {
      setBulkBusy(false);
    }
  };

  const runImport = async () => {
    if (!documentId) return;
    setImportBusy(true);
    try {
      // Selection scope: explicit checkboxes, otherwise every approved item.
      let ids: number[] | undefined;
      const actions: Record<number, "skip" | "import" | "replace"> = {};
      if (selected.size > 0) {
        ids = [...selected].filter((id) => items.find((i) => i.id === id)?.review_status === "approved");
        const dupIds = await collectDuplicateIds(documentId);
        for (const id of dupIds) actions[id] = duplicateAction;
      } else {
        const approved = await collectApprovedIds(documentId);
        ids = approved.map((i) => i.id);
        const dupIds = await collectDuplicateIds(documentId);
        for (const id of dupIds) actions[id] = duplicateAction;
      }
      const res = await aiImportApi.importApproved(documentId, {
        item_ids: ids,
        duplicate_actions: actions,
      });
      setImportResult(res ?? null);
      setImportBarOpen(false);
      toast.success(`Imported ${res?.imported ?? 0} · skipped ${res?.skipped ?? 0} · failed ${res?.failed ?? 0}`);
      setSelected(new Set());
      await loadItems();
    } catch (err: any) {
      toast.error(err?.message || "Import failed");
    } finally {
      setImportBusy(false);
    }
  };

  const collectImportedItems = async () => {
    if (!documentId) return [] as ImportItem[];
    const docId: number = documentId;
    const out: ImportItem[] = [];
    let p = 1;
    while (p <= 10) {
      const res: any = await aiImportApi.getItems(docId, { page: p, per_page: 200, import_status: "imported" });
      const rows: ImportItem[] = Array.isArray(res?.data) ? res.data : [];
      out.push(...rows);
      const last = res?.meta?.pagination?.total_pages ?? 1;
      if (p >= last || rows.length === 0) break;
      p++;
    }
    return out;
  };

  const attachToExam = async () => {
    if (!documentId || !attachExamId) return;
    setAttachBusy(true);
    try {
      // Resolve item id -> imported question id for the chosen scope.
      const qidByItem = new Map<number, number>();
      if (selected.size > 0) {
        // explicit scope: questions imported from the selected items
        const chosen = items.filter((i) => selected.has(i.id) && i.imported_question_id);
        for (const i of chosen) qidByItem.set(i.id, i.imported_question_id as number);
        if (qidByItem.size < selected.size) {
          // some selected items sit outside the current page — resolve from the full imported set
          const imported = await collectImportedItems();
          for (const it of imported) {
            if (it.imported_question_id && selected.has(it.id) && !qidByItem.has(it.id)) {
              qidByItem.set(it.id, it.imported_question_id);
            }
          }
        }
        if (qidByItem.size === 0) {
          toast.error("None of the selected items are imported yet. Run the import first.");
          return;
        }
      } else {
        // default scope: every question this document has imported
        const imported = await collectImportedItems();
        for (const it of imported) if (it.imported_question_id) qidByItem.set(it.id, it.imported_question_id);
        if (qidByItem.size === 0) {
          toast.error("Nothing imported yet for this document — approve and import first.");
          return;
        }
      }
      const qids = [...new Set(qidByItem.values())];
      const exam = exams.find((e) => String(e.id) === attachExamId);
      const res = await examApi.batchAddQuestionsToExam(Number(attachExamId), qids);
      const added = res?.added_count ?? 0;
      setAttachResult({ added, total: qids.length, examTitle: exam?.exam_title ?? `Exam #${attachExamId}` });
      toast.success(added > 0 ? `Attached ${added} question${added === 1 ? "" : "s"} to ${exam?.exam_title ?? "exam"}` : "All selected questions were already in that exam");
    } catch (err: any) {
      toast.error(err?.message || "Attach failed");
    } finally {
      setAttachBusy(false);
    }
  };

  /* ---------------- render ---------------- */

  if (!documentId) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">Import review</p>
        <h1 className="mt-3 text-2xl font-semibold text-stone-900">No document selected</h1>
        <p className="mt-2 text-sm text-stone-500">
          Open a processed import from the dashboard to review its questions.
        </p>
        <Link href="/admin/ai-import" className="mt-6 inline-block">
          <Button variant="outline">Go to import dashboard</Button>
        </Link>
      </div>
    );
  }

  const approvedCount = stats?.approved ?? 0;
  const pendingCount = stats?.pending ?? 0;
  const importedCount = stats?.imported ?? 0;

  return (
    <div className="space-y-6">
      {/* Masthead */}
      <header className="flex flex-col gap-4 border-b border-stone-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
            Import review · document #{documentId}
          </p>
          <h1 className="mt-1.5 truncate text-2xl font-semibold text-stone-900">{doc?.original_name ?? "Loading…"}</h1>
          <p className="mt-1 font-mono text-xs text-stone-500">
            {stats
              ? `${stats.total} extracted · ${stats.valid} valid · ${stats.needs_review} need review · ${stats.duplicates} duplicates · ${stats.invalid} invalid`
              : "…"}
          </p>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs">
          <CounterChip label="pending" value={pendingCount} />
          <CounterChip label="approved" value={approvedCount} tone="stamp" />
          <CounterChip label="imported" value={stats?.imported ?? 0} />
        </div>
      </header>

      {error && (
        <div className="flex items-center gap-2 border border-census-dried bg-red-50 p-3 text-sm text-census-dried">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {error}
          <Button variant="outline" size="sm" className="ml-auto" onClick={loadItems}>Retry</Button>
        </div>
      )}

      {/* Filters + bulk rail */}
      <div className="flex flex-wrap items-end gap-3 border border-stone-200 bg-white p-4">
        <div className="w-44">
          <FieldLabel>Validation</FieldLabel>
          <Select value={filters.validation_status} onValueChange={(v) => setFilters((f) => ({ ...f, validation_status: v }))}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="valid">Valid</SelectItem>
              <SelectItem value="needs_review">Needs review</SelectItem>
              <SelectItem value="invalid">Invalid</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="w-44">
          <FieldLabel>Review state</FieldLabel>
          <Select value={filters.review_status} onValueChange={(v) => setFilters((f) => ({ ...f, review_status: v }))}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="w-40">
          <FieldLabel>Duplicates</FieldLabel>
          <Select value={filters.duplicate_status} onValueChange={(v) => setFilters((f) => ({ ...f, duplicate_status: v }))}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="unique">Unique</SelectItem>
              <SelectItem value="duplicate">Duplicate</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="w-44">
          <FieldLabel>Missing</FieldLabel>
          <Select value={filters.missing} onValueChange={(v) => setFilters((f) => ({ ...f, missing: v }))}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Nothing</SelectItem>
              <SelectItem value="answer">Missing answer</SelectItem>
              <SelectItem value="explanation">Missing explanation</SelectItem>
              <SelectItem value="metadata">Missing metadata</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="w-24">
          <FieldLabel>Page</FieldLabel>
          <Input
            type="number"
            min={1}
            value={filters.source_page}
            onChange={(e) => setFilters((f) => ({ ...f, source_page: e.target.value }))}
            className="h-8 font-mono text-xs"
            placeholder="#"
          />
        </div>
        <div className="relative w-56">
          <FieldLabel>Search text</FieldLabel>
          <Search className="pointer-events-none absolute left-2.5 top-[30px] h-3.5 w-3.5 text-stone-400" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Question text…"
            className="h-8 pl-8 font-mono text-xs"
          />
        </div>

        <div className="ml-auto flex items-center gap-2">
          {selected.size > 0 && (
            <button
              onClick={() => setSelected(new Set())}
              className="font-mono text-[11px] text-stone-500 underline underline-offset-2 hover:text-stone-900"
            >
              clear {selected.size} selected
            </button>
          )}
          <Button
            variant="outline"
            size="sm"
            className="h-8 font-mono text-[11px] uppercase tracking-[0.12em]"
            disabled={bulkBusy || pendingCount === 0}
            onClick={bulkApprove}
          >
            {bulkBusy ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Stamp className="mr-1.5 h-3.5 w-3.5" />}
            {selected.size > 0 ? `Approve ${selected.size} selected` : "Approve all valid"}
          </Button>
          <Button
            size="sm"
            className="h-8 bg-census-stamp font-mono text-[11px] uppercase tracking-[0.12em] text-white hover:bg-census-stamp/90"
            disabled={approvedCount === 0 || importBusy}
            onClick={() => setImportBarOpen((v) => !v)}
          >
            <FileText className="mr-1.5 h-3.5 w-3.5" />
            Import approved ({approvedCount})
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-8 font-mono text-[11px] uppercase tracking-[0.12em]"
            disabled={importedCount === 0 || attachBusy}
            onClick={() => { setAttachBarOpen((v) => !v); setImportBarOpen(false); }}
          >
            <Link2 className="mr-1.5 h-3.5 w-3.5" />
            Attach to exam
          </Button>
        </div>

        {importBarOpen && (
          <div className="flex w-full flex-wrap items-center gap-3 border-t border-stone-200 pt-3">
            <span className="text-sm text-stone-700">Duplicates:</span>
            <Select value={duplicateAction} onValueChange={(v: any) => setDuplicateAction(v)}>
              <SelectTrigger className="h-8 w-44 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="skip">Skip duplicates</SelectItem>
                <SelectItem value="import">Import anyway</SelectItem>
                <SelectItem value="replace">Replace existing</SelectItem>
              </SelectContent>
            </Select>
            <span className="text-xs text-stone-500">
              {selected.size > 0 ? `Scope: ${selected.size} selected items` : "Scope: every approved item"}
            </span>
            <div className="ml-auto flex gap-2">
              <Button variant="ghost" size="sm" className="h-8" onClick={() => setImportBarOpen(false)}>Cancel</Button>
              <Button size="sm" className="h-8 bg-census-stamp text-white hover:bg-census-stamp/90" disabled={importBusy} onClick={runImport}>
                {importBusy ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Check className="mr-1.5 h-3.5 w-3.5" />}
                Confirm import
              </Button>
            </div>
          </div>
        )}

        {attachBarOpen && (
          <div className="flex w-full flex-wrap items-center gap-3 border-t border-stone-200 pt-3">
            <span className="text-sm text-stone-700">Exam:</span>
            <Select value={attachExamId} onValueChange={(v: string) => setAttachExamId(v)}>
              <SelectTrigger className="h-8 w-64 text-xs">
                <SelectValue placeholder={examsLoaded ? "Choose an exam…" : "Loading exams…"} />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {exams.map((e) => (
                  <SelectItem key={e.id} value={String(e.id)}>
                    #{e.id} · {e.exam_title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="text-xs text-stone-500">
              {selected.size > 0 ? `Scope: ${selected.size} selected item${selected.size === 1 ? "" : "s"}` : "Scope: every imported question from this document"}
            </span>
            <div className="ml-auto flex gap-2">
              <Button variant="ghost" size="sm" className="h-8" onClick={() => setAttachBarOpen(false)}>Cancel</Button>
              <Button
                size="sm"
                className="h-8 bg-census-stamp text-white hover:bg-census-stamp/90"
                disabled={attachBusy || !attachExamId}
                onClick={attachToExam}
              >
                {attachBusy ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Link2 className="mr-1.5 h-3.5 w-3.5" />}
                Attach
              </Button>
            </div>
          </div>
        )}
      </div>

      {importResult && (
        <div className="border border-stone-200 bg-white p-4 font-mono text-sm text-stone-800">
          <span className="mr-6 text-census-stamp">Imported {importResult.imported}</span>
          <span className="mr-6">Skipped {importResult.skipped}</span>
          <span className="mr-6">Failed {importResult.failed}</span>
          {importResult.replaced > 0 && <span>Replaced {importResult.replaced}</span>}
        </div>
      )}

      {attachResult && (
        <div className="border border-stone-200 bg-white p-4 font-mono text-sm text-stone-800">
          <span className="mr-6 text-census-stamp">Attached {attachResult.added} of {attachResult.total}</span>
          <span>→ {attachResult.examTitle}</span>
        </div>
      )}

      {/* Items */}
      {loading && items.length === 0 ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-stone-400" />
        </div>
      ) : items.length === 0 ? (
        <div className="border border-stone-200 bg-white p-12 text-center">
          <p className="text-sm text-stone-500">No questions match these filters.</p>
          <Button variant="outline" size="sm" className="mt-4" onClick={() => { setFilters(EMPTY_FILTERS); setSearchInput(""); }}>
            Clear filters
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              draft={draftFor(item)}
              dirty={isDirty(item)}
              saving={savingId === item.id}
              selected={selected.has(item.id)}
              rawOpen={!!showRaw[item.id]}
              onToggleRaw={() => setShowRaw((s) => ({ ...s, [item.id]: !s[item.id] }))}
              onSelect={(v) =>
                setSelected((prev) => {
                  const next = new Set(prev);
                  if (v) next.add(item.id);
                  else next.delete(item.id);
                  return next;
                })
              }
              onPatch={(patch) => patchDraft(item.id, patch)}
              onSave={() => saveItem(item)}
              onDiscard={() => discardDraft(item.id)}
              onApprove={() => act(item, "approve")}
              onReject={() => act(item, "reject")}
              onCourseChange={async (courseId) => {
                patchDraft(item.id, { course_id: courseId, chapter_id: "", topic_id: "", sub_topic_id: "" });
                const c = courseId ? await loadChapters(Number(courseId)) : [];
                setChapters(c);
                setTopics([]);
                setSubtopics([]);
              }}
              onChapterChange={async (chapterId) => {
                patchDraft(item.id, { chapter_id: chapterId, topic_id: "", sub_topic_id: "" });
                const t = chapterId ? await loadTopics(Number(chapterId)) : [];
                setTopics(t);
                setSubtopics([]);
              }}
              onTopicChange={async (topicId) => {
                patchDraft(item.id, { topic_id: topicId, sub_topic_id: "" });
                const s = topicId ? await loadSubtopics(Number(topicId)) : [];
                setSubtopics(s);
              }}
              onSubtopicChange={(subId) => patchDraft(item.id, { sub_topic_id: subId })}
              departments={departments}
              courses={courses}
              chapters={chapters}
              topics={topics}
              subtopics={subtopics}
              onDepartmentChange={async (deptId) => {
                const c = deptId ? await loadCourses(Number(deptId)) : [];
                setCourses(c);
                setChapters([]);
                setTopics([]);
                setSubtopics([]);
                patchDraft(item.id, { course_id: "", chapter_id: "", topic_id: "", sub_topic_id: "" });
              }}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {lastPage > 1 && (
        <div className="flex items-center justify-between border-t border-stone-200 pt-4 font-mono text-xs text-stone-500">
          <span>Page {page} of {lastPage} · {total.toLocaleString()} questions</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="h-8" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="sm" className="h-8" disabled={page >= lastPage} onClick={() => setPage((p) => p + 1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================ item card ============================ */

interface Draft {
  question_text: string;
  explanation: string;
  options: { text: string; is_correct: boolean }[];
  question_type: string;
  difficulty: string;
  bloom_level: string;
  course_id: string;
  chapter_id: string;
  topic_id: string;
  sub_topic_id: string;
}

function ItemCard({
  item, draft, dirty, saving, selected, rawOpen,
  onToggleRaw, onSelect, onPatch, onSave, onDiscard, onApprove, onReject,
  departments, courses, chapters, topics, subtopics,
  onDepartmentChange, onCourseChange, onChapterChange, onTopicChange, onSubtopicChange,
}: {
  item: ImportItem;
  draft: Draft;
  dirty: boolean;
  saving: boolean;
  selected: boolean;
  rawOpen: boolean;
  onToggleRaw: () => void;
  onSelect: (v: boolean) => void;
  onPatch: (patch: Partial<Draft>) => void;
  onSave: () => void;
  onDiscard: () => void;
  onApprove: () => void;
  onReject: () => void;
  departments: { id: number; name: string }[];
  courses: { id: number; name: string }[];
  chapters: { id: number; name: string }[];
  topics: { id: number; name: string }[];
  subtopics: { id: number; name: string }[];
  onDepartmentChange: (deptId: string) => void;
  onCourseChange: (courseId: string) => void;
  onChapterChange: (chapterId: string) => void;
  onTopicChange: (topicId: string) => void;
  onSubtopicChange: (subId: string) => void;
}) {
  const [deptId, setDeptId] = useState("");

  const statusTone =
    item.validation_status === "valid" ? "text-census-stamp"
    : item.validation_status === "invalid" ? "text-census-dried"
    : "text-amber-700";

  return (
    <article className={`border bg-white p-5 ${selected ? "border-census-stamp" : "border-stone-200"}`}>
      {/* Ledger header */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-stone-100 pb-3">
        <input
          type="checkbox"
          checked={selected}
          onChange={(e) => onSelect(e.target.checked)}
          aria-label={`Select question ${item.source_question_number ?? item.id}`}
          className="h-4 w-4 accent-[#166534]"
        />
        <span className="font-mono text-sm font-medium text-stone-900">
          Q{item.source_question_number ?? item.id}
        </span>
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-stone-500">
          page {item.source_page ?? "—"}
        </span>
        <span className={`font-mono text-[11px] uppercase tracking-[0.14em] ${statusTone}`}>
          {item.validation_status}
        </span>
        {item.review_status !== "pending" && (
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-stone-600">
            {item.review_status}
          </span>
        )}
        {item.duplicate_status === "duplicate" && (
          <span className="inline-flex items-center gap-1 border border-amber-300 bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-amber-800">
            <Copy className="h-3 w-3" /> duplicate
          </span>
        )}
        {item.answer_source && (
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-stone-400">
            answer: {item.answer_source}
          </span>
        )}
        <button
          onClick={onToggleRaw}
          className="ml-auto font-mono text-[11px] text-stone-400 underline underline-offset-2 hover:text-stone-700"
        >
          {rawOpen ? "hide source text" : "source text"}
        </button>
      </div>

      {rawOpen && item.raw_text && (
        <pre className="mt-3 max-h-40 overflow-auto whitespace-pre-wrap border border-stone-100 bg-stone-50 p-3 font-mono text-[11px] leading-relaxed text-stone-600">
          {item.raw_text}
        </pre>
      )}

      {/* Question */}
      <div className="mt-4">
        <FieldLabel>Question</FieldLabel>
        <Textarea
          value={draft.question_text}
          onChange={(e) => onPatch({ question_text: e.target.value })}
          rows={2}
          className="text-sm"
        />
      </div>

      {/* Options */}
      {draft.options.length > 0 && (
        <div className="mt-3 space-y-2">
          <FieldLabel>Options — tick the correct one</FieldLabel>
          {draft.options.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                type="radio"
                name={`correct-${item.id}`}
                checked={o.is_correct}
                onChange={() =>
                  onPatch({ options: draft.options.map((x, j) => ({ ...x, is_correct: j === i })) })
                }
                aria-label={`Mark option ${i + 1} correct`}
                className="h-4 w-4 accent-[#166534]"
              />
              <Input
                value={o.text}
                onChange={(e) =>
                  onPatch({ options: draft.options.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })
                }
                className="h-8 text-sm"
              />
              <button
                onClick={() => onPatch({ options: draft.options.filter((_, j) => j !== i) })}
                aria-label={`Remove option ${i + 1}`}
                className="text-stone-300 hover:text-census-dried"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
          <button
            onClick={() => onPatch({ options: [...draft.options, { text: "", is_correct: false }] })}
            className="font-mono text-[11px] text-stone-500 underline underline-offset-2 hover:text-stone-900"
          >
            + add option
          </button>
        </div>
      )}

      {/* Explanation */}
      <div className="mt-3">
        <FieldLabel>Explanation {item.explanation_source ? `(${item.explanation_source})` : "(optional)"}</FieldLabel>
        <Textarea
          value={draft.explanation}
          onChange={(e) => onPatch({ explanation: e.target.value })}
          rows={2}
          className="text-sm"
        />
      </div>

      {/* Meta selects */}
      <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-7">
        <MiniSelect label="Type" value={draft.question_type} onChange={(v) => onPatch({ question_type: v })}
          options={Object.entries(TYPE_LABELS).map(([value, label]) => ({ value, label }))} />
        <MiniSelect label="Difficulty" value={draft.difficulty} onChange={(v) => onPatch({ difficulty: v })}
          options={DIFFICULTIES.map((d) => ({ value: d, label: d }))} />
        <MiniSelect label="Bloom" value={draft.bloom_level} onChange={(v) => onPatch({ bloom_level: v })}
          options={BLOOMS.map((b) => ({ value: b, label: b }))} />
        <MiniSelect label="Department" value={deptId} onChange={onDepartmentChange}
          options={departments.map((d) => ({ value: String(d.id), label: d.name }))} placeholder="—" />
        <MiniSelect label="Course" value={draft.course_id} onChange={onCourseChange}
          options={courses.map((c) => ({ value: String(c.id), label: c.name }))} placeholder="—" />
        <MiniSelect label="Chapter" value={draft.chapter_id} onChange={onChapterChange}
          options={chapters.map((c) => ({ value: String(c.id), label: c.name }))} placeholder="—" />
        <MiniSelect label="Topic" value={draft.topic_id} onChange={onTopicChange}
          options={topics.map((t) => ({ value: String(t.id), label: t.name }))} placeholder="—" />
        <MiniSelect label="Subtopic" value={draft.sub_topic_id} onChange={onSubtopicChange}
          options={subtopics.map((s) => ({ value: String(s.id), label: s.name }))} placeholder="—" />
      </div>

      {/* Actions */}
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-stone-100 pt-3">
        <Button variant="outline" size="sm" className="h-8 font-mono text-[11px] uppercase tracking-[0.1em]" disabled={!dirty || saving} onClick={onSave}>
          {saving ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-1.5 h-3.5 w-3.5" />}
          Save
        </Button>
        <Button size="sm" className="h-8 bg-census-stamp font-mono text-[11px] uppercase tracking-[0.1em] text-white hover:bg-census-stamp/90" disabled={saving} onClick={onApprove}>
          <Check className="mr-1.5 h-3.5 w-3.5" /> Approve
        </Button>
        <Button size="sm" variant="outline" className="h-8 border-census-dried font-mono text-[11px] uppercase tracking-[0.1em] text-census-dried hover:bg-census-dried hover:text-white" disabled={saving} onClick={onReject}>
          <Ban className="mr-1.5 h-3.5 w-3.5" /> Reject
        </Button>
        {dirty && (
          <button
            onClick={onDiscard}
            className="ml-auto inline-flex items-center gap-1 font-mono text-[11px] text-stone-400 hover:text-stone-700"
          >
            <RotateCcw className="h-3 w-3" /> discard changes
          </button>
        )}
      </div>
    </article>
  );
}

/* ============================ helpers ============================ */

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.16em] text-stone-500">{children}</p>;
}

function CounterChip({ label, value, tone }: { label: string; value: number; tone?: "stamp" }) {
  return (
    <span className={`border px-2 py-1 ${tone === "stamp" ? "border-census-stamp text-census-stamp" : "border-stone-200 text-stone-600"}`}>
      {value.toLocaleString()} {label}
    </span>
  );
}

function MiniSelect({ label, value, onChange, options, placeholder }: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
}) {
  return (
    <div>
      <FieldLabel>{label}</FieldLabel>
      <Select value={value || "__none"} onValueChange={(v) => onChange(v === "__none" ? "" : v)}>
        <SelectTrigger className="h-8 text-xs"><SelectValue placeholder={placeholder ?? "—"} /></SelectTrigger>
        <SelectContent>
          <SelectItem value="__none">—</SelectItem>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

async function loadCourses(departmentId: number) {
  try {
    const res: any = await courseApi.getAll({ department_id: departmentId, per_page: 200 });
    const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : res?.data?.data ?? [];
    return (list as any[]).map((x) => ({ id: x.id, name: x.name ?? `Course #${x.id}` }));
  } catch {
    return [];
  }
}

async function loadChapters(courseId: number) {
  try {
    const res: any = await chapterApi.getAll({ course_id: courseId, per_page: 200 });
    const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : res?.data?.data ?? [];
    return (list as any[]).map((x) => ({ id: x.id, name: x.name ?? x.title ?? `Chapter #${x.id}` }));
  } catch {
    return [];
  }
}

async function loadTopics(chapterId: number) {
  try {
    const res: any = await topicApi.getAll({ chapter_id: chapterId, per_page: 200 });
    const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : res?.data?.data ?? [];
    return (list as any[]).map((x) => ({ id: x.id, name: x.name ?? `Topic #${x.id}` }));
  } catch {
    return [];
  }
}

async function loadSubtopics(topicId: number) {
  try {
    const res: any = await subtopicApi.getAll({ topic_id: topicId, per_page: 200 });
    const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : res?.data?.data ?? [];
    return (list as any[]).map((x) => ({ id: x.id, name: x.name ?? `Subtopic #${x.id}` }));
  } catch {
    return [];
  }
}

async function collectApprovedIds(documentId: number): Promise<ImportItem[]> {
  const out: ImportItem[] = [];
  let page = 1;
  for (; page <= 10; page++) {
    const res: any = await aiImportApi.getItems(documentId, { page, per_page: 200, review_status: "approved" });
    const rows: ImportItem[] = Array.isArray(res?.data) ? res.data : [];
    out.push(...rows);
    const last = res?.meta?.pagination?.total_pages ?? 1;
    if (page >= last || rows.length === 0) break;
  }
  return out;
}

async function collectDuplicateIds(documentId: number): Promise<number[]> {
  const out: number[] = [];
  let page = 1;
  for (; page <= 10; page++) {
    const res: any = await aiImportApi.getItems(documentId, { page, per_page: 200, duplicate_status: "duplicate" });
    const rows: ImportItem[] = Array.isArray(res?.data) ? res.data : [];
    out.push(...rows.map((r) => r.id));
    const last = res?.meta?.pagination?.total_pages ?? 1;
    if (page >= last || rows.length === 0) break;
  }
  return out;
}
