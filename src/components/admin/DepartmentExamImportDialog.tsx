"use client";

import React, { useState, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  FileUp,
  Upload,
  X,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  FileJson,
  ChevronDown,
  ChevronUp,
  Download,
} from "lucide-react";
import { examImportApi } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";

interface Department {
  id: number;
  name: string;
}

interface Props {
  department: Department | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported?: () => void;
}

type Step = "select" | "preview" | "confirm" | "result";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DepartmentExamImportDialog({ department, open, onOpenChange, onImported }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);
  const [step, setStep] = useState<Step>("select");
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<any>(null);
  const [result, setResult] = useState<any>(null);
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const inputRef = useRef<HTMLInputElement>(null);

  const reset = useCallback(() => {
    setFile(null);
    setDragOver(false);
    setClientError(null);
    setStep("select");
    setLoading(false);
    setPreview(null);
    setResult(null);
    setExpanded({});
    if (inputRef.current) inputRef.current.value = "";
  }, []);

  const handleOpenChange = (v: boolean) => {
    if (!v) reset();
    onOpenChange(v);
  };

  const validateAndSetFile = (f: File) => {
    setClientError(null);
    if (!f.name.toLowerCase().endsWith(".json")) {
      setClientError("Only .json files are accepted.");
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target?.result as string);
        // basic structure check
        const exams = Array.isArray(parsed?.exams)
          ? parsed.exams
          : Array.isArray(parsed)
          ? parsed
          : parsed?.exam
          ? [parsed.exam]
          : null;
        if (!exams) {
          setClientError("JSON must contain an 'exams' array (or a single exam).");
          return;
        }
        // department consistency check
        for (const ex of exams) {
          const did = ex?.department_id != null ? Number(ex.department_id) : null;
          if (did !== null && department && did !== department.id) {
            setClientError(
              `Department mismatch: file contains exams for department ${did}, but selected department is ${department.id} (${department.name}).`
            );
            return;
          }
        }
        setFile(f);
      } catch (err: any) {
        setClientError(`Invalid JSON: ${err?.message || "parse error"}`);
      }
    };
    reader.onerror = () => setClientError("Failed to read file.");
    reader.readAsText(f);
  };

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) validateAndSetFile(f);
    e.target.value = "";
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) validateAndSetFile(f);
  };

  const handlePreview = async () => {
    if (!file || !department) return;
    setLoading(true);
    setClientError(null);
    try {
      const data = await examImportApi.departmentPreview(department.id, file);
      setPreview(data);
      setStep("preview");
    } catch (err: any) {
      const msg = err?.message || "Failed to preview import.";
      setClientError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async () => {
    if (!file || !department) return;
    setLoading(true);
    try {
      const data = await examImportApi.departmentApply(department.id, file);
      setResult(data);
      setStep("result");
      if (data?.ok === false) {
        toast.warning(data?.message || "Some updates were not saved.");
      } else {
        toast.success(data?.message || "Import applied successfully.");
      }
      onImported?.();
    } catch (err: any) {
      const msg = err?.message || "Failed to apply import.";
      setClientError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const downloadReport = () => {
    const payload = result || preview;
    if (!payload) return;
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${department?.name?.replace(/[^a-zA-Z0-9_-]/g, "_").toLowerCase() || "department"}_import_report_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const summary = preview?.summary || preview || {};
  const resultMetrics = result?.metrics || result || {};

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileUp className="h-5 w-5 text-[#594fb6]" />
            Import Updated Exams
          </DialogTitle>
          <DialogDescription>
            Synchronize corrected exam questions back into{" "}
            <strong>{department ? department.name : "—"}</strong> (Department ID: {department?.id}).
            Existing records are updated only — no duplicates are created.
          </DialogDescription>
        </DialogHeader>

        {/* Step 1: Select file */}
        {step === "select" && (
          <div className="space-y-4 py-2">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
                dragOver ? "border-[#594fb6] bg-purple-50" : "border-slate-300 bg-slate-50"
              }`}
            >
              <Upload className="h-8 w-8 mx-auto text-slate-400 mb-2" />
              <p className="text-sm text-slate-600 mb-2">
                Drag &amp; drop a JSON file here, or click to browse.
              </p>
              <Button variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
                <FileJson className="h-4 w-4 mr-2" />
                Browse JSON
              </Button>
              <input
                ref={inputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={onInputChange}
              />
              <p className="text-xs text-slate-400 mt-2">Accepted: .json only</p>
            </div>

            {file && (
              <div className="flex items-center justify-between rounded-md border border-slate-200 bg-white px-3 py-2">
                <div className="flex items-center gap-2 min-w-0">
                  <FileJson className="h-4 w-4 text-[#594fb6] shrink-0" />
                  <span className="text-sm font-medium text-slate-800 truncate">{file.name}</span>
                  <span className="text-xs text-slate-500 shrink-0">({formatBytes(file.size)})</span>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => {
                    setFile(null);
                    if (inputRef.current) inputRef.current.value = "";
                  }}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            )}

            {clientError && (
              <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                <span>{clientError}</span>
              </div>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={loading}>
                Cancel
              </Button>
              <Button onClick={handlePreview} disabled={!file || loading}>
                {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
                Validate &amp; Preview
              </Button>
            </DialogFooter>
          </div>
        )}

        {/* Step 2: Preview */}
        {step === "preview" && preview && (
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
              {[
                ["Exams detected", summary.exams_detected ?? summary.total_exams ?? 0],
                ["Existing exams matched", summary.existing_exams_matched ?? 0],
                ["Questions detected", summary.questions_detected ?? summary.total_questions ?? 0],
                ["Existing questions matched", summary.existing_questions_matched ?? 0],
                ["Wording changes", summary.questions_with_wording_changes ?? 0],
                ["Answer changes", summary.questions_with_updated_answers ?? 0],
                ["Explanations added", summary.explanations_added ?? 0],
                ["Explanations improved", summary.explanations_improved ?? 0],
                ["Curriculum mappings", summary.curriculum_mappings_updated ?? 0],
                ["Changed options", summary.changed_options ?? 0],
                ["Manual review", summary.manual_review_required ?? 0],
                ["Unknown records", summary.unknown_records ?? 0],
                ["Missing records", summary.missing_records ?? 0],
              ].map(([label, val]) => (
                <div key={String(label)} className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <div className="text-lg font-semibold text-slate-900">{String(val)}</div>
                  <div className="text-[11px] text-slate-500 truncate">{String(label)}</div>
                </div>
              ))}
            </div>

            {Array.isArray(preview.question_comparisons) && preview.question_comparisons.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-800">Question-level changes (sample)</h3>
                <div className="rounded-lg border border-slate-200 divide-y divide-slate-100 max-h-64 overflow-y-auto">
                  {preview.question_comparisons.map((qc: any, idx: number) => {
                    const key = qc.question_id ?? idx;
                    const isOpen = !!expanded[key];
                    return (
                      <div key={key} className="p-3">
                        <button
                          type="button"
                          className="flex w-full items-center justify-between text-left"
                          onClick={() => setExpanded((p) => ({ ...p, [key]: !p[key] }))}
                        >
                          <span className="text-sm font-medium text-slate-800">
                            Q#{qc.question_id} (Exam {qc.exam_id})
                          </span>
                          {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                        </button>
                        {isOpen && (
                          <div className="mt-2 space-y-2 text-xs">
                            <div>
                              <div className="font-semibold text-slate-600">Previous text</div>
                              <div className="text-slate-700 whitespace-pre-wrap">{safeRender(qc.previous_text)}</div>
                            </div>
                            <div>
                              <div className="font-semibold text-slate-600">Updated text</div>
                              <div className="text-slate-700 whitespace-pre-wrap">{safeRender(qc.updated_text)}</div>
                            </div>
                            <div>
                              <div className="font-semibold text-slate-600">Previous explanation</div>
                              <div className="text-slate-700 whitespace-pre-wrap">{safeRender(qc.previous_explanation)}</div>
                            </div>
                            <div>
                              <div className="font-semibold text-slate-600">Updated explanation</div>
                              <div className="text-slate-700 whitespace-pre-wrap">{safeRender(qc.updated_explanation)}</div>
                            </div>
                            <div className="text-slate-500">
                              Changes:{" "}
                              {Object.entries(qc.changes_detected || {})
                                .filter(([, v]) => v)
                                .map(([k]) => k)
                                .join(", ") || "none"}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {Array.isArray(preview?.curriculum_problems) && preview.curriculum_problems.length > 0 ? (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                <div className="font-semibold mb-1">
                  {summary.curriculum_problems ?? preview.curriculum_problems.length} curriculum place(s) don't fit this department. Applying will be refused until they are fixed.
                </div>
                <ul className="list-disc pl-5 space-y-0.5 text-xs">
                  {preview.curriculum_problems.slice(0, 10).map((p: string, i: number) => (
                    <li key={i}>{safeRender(p)}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {summary.unknown_records > 0 || summary.manual_review_required > 0 ? (
              <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                <span>
                  Some records require manual review or are unknown. Review before applying.
                </span>
              </div>
            ) : null}

            <DialogFooter>
              <Button variant="outline" onClick={() => setStep("select")} disabled={loading}>
                Back
              </Button>
              <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={loading}>
                Cancel
              </Button>
              <Button
                onClick={() => setStep("confirm")}
                disabled={loading}
                className="bg-[#594fb6] hover:bg-[#4a41a0]"
              >
                Continue to Confirm
              </Button>
            </DialogFooter>
          </div>
        )}

        {/* Step 3: Confirm */}
        {step === "confirm" && (
          <div className="space-y-4 py-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2 text-sm">
              <div className="font-semibold text-slate-800">Confirm import</div>
              <ul className="list-disc pl-5 space-y-1 text-slate-700">
                <li>Target department: {department?.name} (ID {department?.id})</li>
                <li>Exams detected: {summary.exams_detected ?? summary.total_exams ?? 0}</li>
                <li>Exams matched: {summary.existing_exams_matched ?? 0}</li>
                <li>Questions detected: {summary.questions_detected ?? summary.total_questions ?? 0}</li>
                <li>Questions matched: {summary.existing_questions_matched ?? 0}</li>
                <li>Answer changes: {summary.questions_with_updated_answers ?? 0}</li>
                <li>Explanation changes: {(summary.explanations_added ?? 0) + (summary.explanations_improved ?? 0)}</li>
                <li>Curriculum changes: {summary.curriculum_mappings_updated ?? 0}</li>
                <li>Manual review required: {summary.manual_review_required ?? 0}</li>
              </ul>
            </div>
            <p className="text-xs text-slate-500">
              Existing records will be updated only. Unknown exams/questions will not be created. Records
              missing from the file will not be deleted.
            </p>
            <DialogFooter>
              <Button variant="outline" onClick={() => setStep("preview")} disabled={loading}>
                Back
              </Button>
              <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={loading}>
                Cancel
              </Button>
              <Button onClick={handleApply} disabled={loading} className="bg-[#594fb6] hover:bg-[#4a41a0]">
                {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
                Confirm and Apply Updates
              </Button>
            </DialogFooter>
          </div>
        )}

        {/* Step 4: Result */}
        {step === "result" && result && (
          <div className="space-y-4 py-2">
            <div className="flex items-center gap-2 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
              <span className="font-semibold">{result.message || "Import completed."}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
              {[
                ["Exams detected", resultMetrics.exams_detected ?? 0],
                ["Exams updated", resultMetrics.exams_updated ?? 0],
                ["Questions detected", resultMetrics.questions_detected ?? 0],
                ["Questions updated", resultMetrics.questions_updated ?? 0],
                ["Answers corrected", resultMetrics.answers_corrected ?? 0],
                ["Explanations added", resultMetrics.explanations_added ?? 0],
                ["Explanations improved", resultMetrics.explanations_improved ?? 0],
                ["Curriculum mappings", resultMetrics.curriculum_mappings_updated ?? 0],
                ["Unchanged", resultMetrics.unchanged_questions ?? 0],
                ["Skipped", resultMetrics.skipped_questions ?? 0],
                ["Failed", resultMetrics.failed_updates ?? 0],
                ["Manual review", resultMetrics.manual_review_required ?? 0],
              ].map(([label, val]) => (
                <div key={String(label)} className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <div className="text-lg font-semibold text-slate-900">{String(val)}</div>
                  <div className="text-[11px] text-slate-500 truncate">{String(label)}</div>
                </div>
              ))}
            </div>
            {Array.isArray(result.failures) && result.failures.length > 0 ? (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                <div className="font-semibold mb-1">Not saved</div>
                <ul className="list-disc pl-5 space-y-0.5 text-xs">
                  {result.failures.slice(0, 20).map((f: string, i: number) => (
                    <li key={i}>{safeRender(f)}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <DialogFooter>
              <Button variant="outline" onClick={downloadReport}>
                <Download className="h-4 w-4 mr-2" />
                Download Report
              </Button>
              <Button onClick={() => handleOpenChange(false)} className="bg-[#594fb6] hover:bg-[#4a41a0]">
                Done
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}