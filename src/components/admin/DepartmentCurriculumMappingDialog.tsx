"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileJson,
  History,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import {
  questionMappingApi,
  type QuestionMappingBatch,
  type QuestionMappingReport,
  type QuestionMappingRow,
} from "@/lib/api";

interface Department {
  id: number;
  name: string;
}

interface Props {
  department: Department | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApplied?: () => void;
}

const STATUS_STYLE: Record<QuestionMappingRow["status"], string> = {
  will_update: "bg-emerald-50 text-emerald-700 border-emerald-200",
  unchanged: "bg-slate-50 text-slate-600 border-slate-200",
  skipped: "bg-amber-50 text-amber-700 border-amber-200",
  error: "bg-red-50 text-red-700 border-red-200",
};

const STATUS_LABEL: Record<QuestionMappingRow["status"], string> = {
  will_update: "Will update",
  unchanged: "Unchanged",
  skipped: "Skipped",
  error: "Error",
};

function idsLabel(ids?: { course_id: number | null; chapter_id: number | null; topic_id: number | null; sub_topic_id: number | null }) {
  if (!ids) return "—";
  const parts = [
    ids.course_id ? `C${ids.course_id}` : null,
    ids.chapter_id ? `Ch${ids.chapter_id}` : null,
    ids.topic_id ? `T${ids.topic_id}` : null,
    ids.sub_topic_id ? `S${ids.sub_topic_id}` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(" › ") : "none";
}

/**
 * Question → curriculum mapping for one department.
 *
 * 1. Export: one JSON with the department's real curriculum (IDs) and all its questions.
 * 2. Fill each question's "mapping" (yourself or with Claude).
 * 3. Upload: a dry-run check shows what will change and every error.
 * 4. Apply: only course / chapter / topic / sub-topic IDs are saved. Undo is available.
 */
export function DepartmentCurriculumMappingDialog({ department, open, onOpenChange, onApplied }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<QuestionMappingReport | null>(null);
  const [applied, setApplied] = useState<QuestionMappingReport | null>(null);
  const [batches, setBatches] = useState<QuestionMappingBatch[]>([]);
  const [busy, setBusy] = useState<null | "export" | "validate" | "apply" | "revert">(null);
  const [filter, setFilter] = useState<"all" | QuestionMappingRow["status"]>("all");

  const loadBatches = useCallback(async () => {
    if (!department) return;
    try {
      const res: any = await questionMappingApi.batches(department.id);
      setBatches(Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : []);
    } catch {
      setBatches([]);
    }
  }, [department]);

  useEffect(() => {
    if (open) {
      setFile(null);
      setReport(null);
      setApplied(null);
      setFilter("all");
      loadBatches();
    }
  }, [open, loadBatches]);

  if (!department) return null;

  const handleExport = async () => {
    setBusy("export");
    try {
      const data = await questionMappingApi.exportDepartment(department.id);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const stamp = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `department-${department.id}-curriculum-mapping-${stamp}.json`;
      a.click();
      URL.revokeObjectURL(url);
      const t = data?.totals;
      toast.success(
        t
          ? `Exported ${t.questions} questions (${t.questions_without_topic} without a topic) and ${t.topics} topics.`
          : "Mapping file exported."
      );
      if (t && t.courses === 0) {
        toast.warning("This department has no courses linked yet. Add its curriculum before mapping.");
      }
    } catch (e: any) {
      toast.error(`Export failed: ${e?.message || "Server error"}`);
    } finally {
      setBusy(null);
    }
  };

  const handleFile = async (f: File | null) => {
    setFile(f);
    setReport(null);
    setApplied(null);
    if (!f) return;
    if (!f.name.toLowerCase().endsWith(".json")) {
      toast.error("Please choose a .json file.");
      return;
    }
    setBusy("validate");
    try {
      const res = await questionMappingApi.validate(department.id, f);
      setReport(res);
      setFilter(res.summary && res.summary.errors > 0 ? "error" : "all");
    } catch (e: any) {
      setReport({
        ok: false,
        file_errors: [e?.message || "The file could not be checked."],
        summary: null,
        rows: [],
        rows_truncated: false,
      });
    } finally {
      setBusy(null);
    }
  };

  const handleApply = async () => {
    if (!file || !report?.summary) return;
    const n = report.summary.will_update;
    const errs = report.summary.errors;
    const ok = window.confirm(
      `Update the curriculum of ${n} question(s) in ${department.name}?` +
        (errs ? `\n\n${errs} row(s) with errors will be left unchanged.` : "") +
        "\n\nOnly course, chapter, topic and sub-topic change. You can undo this batch later."
    );
    if (!ok) return;

    setBusy("apply");
    try {
      const res = await questionMappingApi.apply(department.id, file);
      setApplied(res);
      toast.success(`Updated ${res.summary?.updated ?? 0} question(s).`);
      loadBatches();
      onApplied?.();
    } catch (e: any) {
      toast.error(`Apply failed: ${e?.message || "Server error"}`);
    } finally {
      setBusy(null);
    }
  };

  const handleRevert = async (batch: QuestionMappingBatch) => {
    if (!window.confirm(`Undo batch #${batch.id}? The previous curriculum of ${batch.updated_count} question(s) will be restored.`)) {
      return;
    }
    setBusy("revert");
    try {
      const res = await questionMappingApi.revert(batch.id);
      toast.success(`Restored ${res.reverted} question(s).`);
      if (res.conflicts?.length) {
        toast.warning(`${res.conflicts.length} question(s) were changed again after this batch and were left as they are.`);
      }
      loadBatches();
      onApplied?.();
    } catch (e: any) {
      toast.error(`Undo failed: ${e?.message || "Server error"}`);
    } finally {
      setBusy(null);
    }
  };

  const s = applied?.summary ?? report?.summary ?? null;
  const rows = (applied ?? report)?.rows ?? [];
  const visibleRows = filter === "all" ? rows : rows.filter((r) => r.status === filter);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#594fb6]" />
            Curriculum mapping — {department.name}
          </DialogTitle>
          <DialogDescription>
            Place every question under the right course, chapter, topic and sub-topic. Only those four
            links change; question text, options and answers are never touched.
          </DialogDescription>
        </DialogHeader>

        {/* Step 1 */}
        <section className="rounded-lg border p-4 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">1. Export</p>
              <p className="text-xs text-slate-500">
                One JSON file with this department&apos;s curriculum (with IDs) and all its questions.
              </p>
            </div>
            <Button onClick={handleExport} disabled={busy !== null} variant="outline" className="shrink-0">
              {busy === "export" ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
              Export mapping file
            </Button>
          </div>
          <p className="text-xs text-slate-500">
            <strong>2. Map:</strong> fill each question&apos;s <code>mapping</code> with IDs from the file&apos;s
            <code> curriculum</code>. A sub-topic or topic ID alone is enough; parents are filled in automatically.
          </p>
        </section>

        {/* Step 3 */}
        <section className="rounded-lg border p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">3. Upload &amp; check</p>
              <p className="text-xs text-slate-500">A dry run: nothing is saved until you press Apply.</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <input
                ref={fileInput}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
              />
              {file && (
                <span className="flex items-center gap-1 text-xs text-slate-600 max-w-[220px] truncate">
                  <FileJson className="h-4 w-4 shrink-0" /> {file.name}
                  <button
                    type="button"
                    aria-label="Remove file"
                    className="ml-1 text-slate-400 hover:text-slate-700"
                    onClick={() => {
                      handleFile(null);
                      if (fileInput.current) fileInput.current.value = "";
                    }}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              )}
              <Button onClick={() => fileInput.current?.click()} disabled={busy !== null}>
                {busy === "validate" ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
                {file ? "Choose another" : "Upload mapped file"}
              </Button>
            </div>
          </div>

          {report && !report.ok && (
            <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700 flex gap-2">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
              <div>{report.file_errors.map((e, i) => <p key={i}>{e}</p>)}</div>
            </div>
          )}

          {s && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
                {([
                  ["all", "Rows", s.total],
                  ["will_update", applied ? "Updated" : "Will update", applied ? s.updated ?? 0 : s.will_update],
                  ["unchanged", "Unchanged", s.unchanged],
                  ["skipped", "Skipped", s.skipped],
                  ["error", "Errors", s.errors],
                ] as const).map(([key, label, value]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={`rounded-md border p-2 transition ${filter === key ? "ring-2 ring-[#594fb6]" : ""} ${
                      key === "error" && value > 0 ? "border-red-200 bg-red-50" : "bg-white"
                    }`}
                  >
                    <div className="text-lg font-semibold">{value}</div>
                    <div className="text-[11px] text-slate-500">{label}</div>
                  </button>
                ))}
              </div>

              {applied ? (
                <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 flex gap-2">
                  <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
                  <span>
                    Saved as batch #{applied.batch_id}. {s.errors > 0 ? `${s.errors} row(s) with errors were not applied.` : ""} You can undo it below.
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-slate-500">
                    {s.will_update > 0
                      ? `${s.will_update} question(s) will be updated${s.errors ? `; ${s.errors} row(s) with errors will be skipped` : ""}.`
                      : "Nothing to update."}
                  </p>
                  <Button onClick={handleApply} disabled={busy !== null || s.will_update === 0} className="bg-[#594fb6] hover:bg-[#4a42a0]">
                    {busy === "apply" ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
                    Apply {s.will_update} update(s)
                  </Button>
                </div>
              )}

              <div className="rounded-md border max-h-72 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 sticky top-0">
                    <tr className="text-left text-slate-500">
                      <th className="p-2">Row</th>
                      <th className="p-2">Question</th>
                      <th className="p-2">Status</th>
                      <th className="p-2">Now</th>
                      <th className="p-2">New</th>
                      <th className="p-2">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.length === 0 && (
                      <tr>
                        <td colSpan={6} className="p-3 text-center text-slate-400">No rows in this view.</td>
                      </tr>
                    )}
                    {visibleRows.map((r) => (
                      <tr key={`${r.row}-${r.question_id}`} className="border-t">
                        <td className="p-2 text-slate-400">{r.row}</td>
                        <td className="p-2 font-mono">{r.question_id ?? "—"}</td>
                        <td className="p-2">
                          <span className={`inline-block rounded border px-1.5 py-0.5 ${STATUS_STYLE[r.status]}`}>
                            {STATUS_LABEL[r.status]}
                          </span>
                        </td>
                        <td className="p-2 font-mono text-slate-500">{idsLabel(r.current)}</td>
                        <td className="p-2 font-mono">{r.new ? idsLabel(r.new) : "—"}</td>
                        <td className="p-2 text-slate-600">
                          {r.message || [r.confidence && `confidence: ${r.confidence}`, r.note].filter(Boolean).join(" · ") || ""}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {(applied ?? report)?.rows_truncated && (
                <p className="text-[11px] text-slate-400">Showing the first 500 rows (errors first). The counts above include every row.</p>
              )}
            </>
          )}
        </section>

        {/* History */}
        <section className="rounded-lg border p-4 space-y-2">
          <p className="text-sm font-semibold flex items-center gap-2">
            <History className="h-4 w-4" /> Applied batches
          </p>
          {batches.length === 0 ? (
            <p className="text-xs text-slate-400">No mapping has been applied to this department yet.</p>
          ) : (
            <div className="space-y-1">
              {batches.map((b) => (
                <div key={b.id} className="flex items-center justify-between gap-2 text-xs border-t pt-1">
                  <span>
                    <strong>#{b.id}</strong> · {new Date(b.created_at).toLocaleString()} · {b.updated_count} updated
                    {b.error_count ? ` · ${b.error_count} errors` : ""}
                    {b.file_name ? ` · ${b.file_name}` : ""}
                  </span>
                  {b.status === "applied" ? (
                    <Button variant="ghost" size="sm" onClick={() => handleRevert(b)} disabled={busy !== null}>
                      <RotateCcw className="h-3.5 w-3.5 mr-1" /> Undo
                    </Button>
                  ) : (
                    <span className="text-slate-400">{b.status === "reverted" ? "Undone" : "Partly undone"}</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </DialogContent>
    </Dialog>
  );
}
