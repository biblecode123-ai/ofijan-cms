"use client";

import React, { useCallback, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileJson,
  FileUp,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import { questionBankImportApi } from "@/lib/api";

interface DepartmentOption {
  id: number;
  name: string;
}

interface Props {
  department: DepartmentOption | null;
  departments: DepartmentOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported?: () => void;
}

type Step = "select" | "preview" | "result";

const STRATEGY_LABELS: Record<string, string> = {
  create_only: "Create Only (default)",
  update_existing: "Update Existing",
  upsert: "Upsert",
};

const STRATEGY_HELP: Record<string, string> = {
  create_only: "New questions are created. Existing questions are never overwritten.",
  update_existing: "Existing questions with the same text in the same topic are updated in place.",
  upsert: "Existing questions are updated and new questions are created.",
};

function reportOf(response: any) {
  return response?.data ?? response;
}

function formatBytes(bytes: number) {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DepartmentQuestionImportDialog({
  department,
  departments,
  open,
  onOpenChange,
  onImported,
}: Props) {
  const [step, setStep] = useState<Step>("select");
  const [selectedId, setSelectedId] = useState<string>("");
  const [document, setDocument] = useState<any>(null);
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<any>(null);
  const [result, setResult] = useState<any>(null);
  const [strategy, setStrategy] = useState("create_only");
  const [loading, setLoading] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);
  const [showErrors, setShowErrors] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const currentId = selectedId || (department ? String(department.id) : "");
  const currentDepartment = useMemo(
    () => departments.find((d) => String(d.id) === currentId) ?? department,
    [departments, currentId, department]
  );

  const reset = useCallback(() => {
    setStep("select");
    setDocument(null);
    setFile(null);
    setReport(null);
    setResult(null);
    setClientError(null);
    setStrategy("create_only");
  }, []);

  const handleOpenChange = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };

  const readFile = (fileToRead: File) => {
    setClientError(null);
    setReport(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? ""));
        const declaredDepartment =
          parsed?.department_id ?? parsed?.department?.id ?? parsed?.data?.department_id ?? null;
        if (
          declaredDepartment != null &&
          currentDepartment &&
          Number(declaredDepartment) !== Number(currentDepartment.id)
        ) {
          setClientError(
            `This file declares department ID ${declaredDepartment}, but the selected department is ${currentDepartment.id} (${currentDepartment.name}).`
          );
          return;
        }
        setDocument(parsed);
        setFile(fileToRead);
      } catch (error: any) {
        setClientError(`Invalid JSON: ${error?.message || "parse error"}`);
      }
    };
    reader.onerror = () => setClientError("Failed to read the file.");
    reader.readAsText(fileToRead);
  };

  const onInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];
    if (picked) readFile(picked);
    event.target.value = "";
  };

  const onDrop = (event: React.DragEvent) => {
    event.preventDefault();
    setDragOver(false);
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) readFile(dropped);
  };

  const handleValidate = async () => {
    if (!document || !currentDepartment) return;
    setLoading(true);
    setClientError(null);
    try {
      const response = await questionBankImportApi.validate({
        department_id: currentDepartment.id,
        department_name: currentDepartment.name,
        strategy,
        document,
      });
      setReport(reportOf(response));
      setStep("preview");
    } catch (error: any) {
      const message = error?.message || "Validation failed.";
      setClientError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const handleImport = async () => {
    if (!document || !currentDepartment) return;
    setLoading(true);
    setClientError(null);
    try {
      const response = await questionBankImportApi.import({
        department_id: currentDepartment.id,
        department_name: currentDepartment.name,
        strategy,
        document,
      });
      setResult(reportOf(response));
      setStep("result");
      toast.success("Question import completed.");
      onImported?.();
    } catch (error: any) {
      const message = error?.message || "Import failed.";
      setClientError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const stats = useMemo(
    () => [
      ["Questions Found", report?.total ?? 0],
      ["Valid Questions", report?.valid ?? 0],
      ["Invalid Questions", report?.invalid ?? 0],
      ["New Questions", report?.new_questions ?? 0],
      ["Existing Questions", report?.existing_questions ?? 0],
      ["Duplicates In File", report?.duplicates ?? 0],
    ],
    [report]
  );

  const mappingRows = useMemo(
    () => [
      ["Department", report?.mapping?.department ?? 0],
      ["Course", report?.mapping?.course ?? 0],
      ["Chapter", report?.mapping?.chapter ?? 0],
      ["Topic", report?.mapping?.topic ?? 0],
      ["Subtopic", report?.mapping?.subtopic ?? 0],
    ],
    [report]
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileUp className="h-5 w-5 text-[#594fb6]" />
            Import Corrected Question Bank
          </DialogTitle>
          <DialogDescription>
            Import curriculum-mapped questions into{" "}
            <strong>{currentDepartment ? currentDepartment.name : "the selected department"}</strong>{" "}
            without changing any supplied content. Questions are attached to existing curriculum
            records only — nothing is renamed, remapped or created in the hierarchy. Imports are
            all-or-nothing: if one question fails validation the whole file is rejected and nothing
            is saved, and a backend failure part-way through deletes the questions already created
            in that run.
          </DialogDescription>
        </DialogHeader>

        {step === "select" && (
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-800">Department</label>
              <Select value={currentId} onValueChange={(value) => setSelectedId(value)}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select a department" />
                </SelectTrigger>
                <SelectContent>
                  {departments.map((option) => (
                    <SelectItem key={option.id} value={String(option.id)}>
                      {option.name} (ID: {option.id})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-800">Import strategy</label>
              <Select value={strategy} onValueChange={setStrategy}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.keys(STRATEGY_LABELS).map((key) => (
                    <SelectItem key={key} value={key}>
                      {STRATEGY_LABELS[key]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-slate-500">{STRATEGY_HELP[strategy]}</p>
            </div>

            <div
              onDragOver={(event) => {
                event.preventDefault();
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
                Drag &amp; drop the corrected question JSON here, or click to browse.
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
                    setDocument(null);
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
              <Button
                onClick={handleValidate}
                disabled={!file || !document || !currentDepartment || loading}
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                )}
                Validate &amp; Preview
              </Button>
            </DialogFooter>
          </div>
        )}

        {step === "preview" && report && (
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {stats.map(([label, value]) => (
                <div key={String(label)} className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <div className="text-lg font-semibold text-slate-900">{String(value)}</div>
                  <div className="text-[11px] text-slate-500 truncate">{String(label)}</div>
                </div>
              ))}
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
              <h3 className="text-sm font-semibold text-slate-800">Curriculum mapping</h3>
              {mappingRows.map(([label, value]) => {
                const total = Number(report?.total ?? 0) || 1;
                const percent = Math.min(100, Math.round((Number(value) / total) * 100));
                return (
                  <div key={String(label)} className="space-y-1">
                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <span>{String(label)}</span>
                      <span className="font-medium text-slate-800">
                        {String(value)}/{String(report?.total ?? 0)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded bg-slate-100">
                      <div className="h-1.5 rounded bg-[#594fb6]" style={{ width: `${percent}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-800">Import strategy</h3>
                <span className="text-xs text-slate-500">{STRATEGY_LABELS[strategy]}</span>
              </div>
              <Select value={strategy} onValueChange={setStrategy}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.keys(STRATEGY_LABELS).map((key) => (
                    <SelectItem key={key} value={key}>
                      {STRATEGY_LABELS[key]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-slate-500">{STRATEGY_HELP[strategy]}</p>
            </div>

            {Array.isArray(report?.warnings) && report.warnings.length > 0 && (
              <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 space-y-1">
                {report.warnings.map((warning: string, index: number) => (
                  <div key={index} className="flex items-start gap-2">
                    <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                    <span>{warning}</span>
                  </div>
                ))}
              </div>
            )}

            {Number(report?.invalid ?? 0) > 0 && (
              <div className="flex items-start gap-2 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800">
                <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                <div className="space-y-1">
                  <p className="font-semibold">
                    Nothing was imported: {report?.invalid} of {report?.total} questions failed validation.
                  </p>
                  <p>
                    This is an all-or-nothing import. No question from this file is saved until every
                    error below is fixed. Questions that already exist are matched, never duplicated,
                    so it is safe to correct the file and upload it again.
                  </p>
                </div>
              </div>
            )}

            {Array.isArray(report?.errors) && report.errors.length > 0 && (
              <div className="rounded-lg border border-red-200 bg-white">
                <button
                  type="button"
                  className="flex w-full items-center justify-between px-3 py-2 text-sm font-semibold text-red-700"
                  onClick={() => setShowErrors((value) => !value)}
                >
                  <span>Validation errors ({report.errors.length})</span>
                  {showErrors ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                {showErrors && (
                  <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 border-t border-red-100">
                    {report.errors.map((error: any, index: number) => (
                      <div key={index} className="px-3 py-2 text-xs space-y-0.5">
                        <div className="font-semibold text-slate-800">
                          Question #{error.question_number} · {error.field}
                        </div>
                        {(error.course || error.chapter || error.topic) && (
                          <div className="text-slate-500">
                            {[error.course, error.chapter, error.topic].filter(Boolean).join(" → ")}
                          </div>
                        )}
                        <div className="text-red-700">{error.message}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {clientError && (
              <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                <span>{clientError}</span>
              </div>
            )}

            <DialogFooter className="gap-2 sm:justify-between">
              {Number(report?.invalid ?? 0) > 0 ? (
                <p className="mr-auto text-xs text-red-600">
                  Import is disabled while the file has invalid questions. Fix the{" "}
                  {report?.invalid} error{(report?.invalid ?? 0) === 1 ? "" : "s"} listed above and
                  upload the file again.
                </p>
              ) : (
                <span className="mr-auto" />
              )}
              <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setStep("select");
                  setClientError(null);
                }}
                disabled={loading}
              >
                Back
              </Button>
              <Button onClick={handleImport} disabled={loading || Number(report?.invalid ?? 0) > 0}>
                {loading ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                )}
                Confirm Import
              </Button>
              </div>
            </DialogFooter>

            {loading && (
              <div className="space-y-1">
                <div className="text-xs text-slate-500">
                  Validating again and writing {report?.new_questions ?? 0} new question(s) to the
                  backend…
                </div>
                <div className="h-2 w-full overflow-hidden rounded bg-slate-100">
                  <div className="h-2 w-1/3 animate-pulse rounded bg-[#594fb6]" />
                </div>
              </div>
            )}
          </div>
        )}

        {step === "result" && result && (
          <div className="space-y-4 py-2">
            <div className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
              <span>Import completed. The questions are attached to the resolved curriculum records.</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                ["Imported", result?.imported ?? 0],
                ["Updated", result?.updated ?? 0],
                ["Skipped", result?.skipped ?? 0],
                ["Duplicates", result?.duplicates ?? 0],
                ["Failed", result?.failed ?? 0],
                ["Rolled Back", result?.rolled_back ?? 0],
              ].map(([label, value]) => (
                <div key={String(label)} className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <div className="text-lg font-semibold text-slate-900">{String(value)}</div>
                  <div className="text-[11px] text-slate-500 truncate">{String(label)}</div>
                </div>
              ))}
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-600 space-y-1">
              <div>
                Department: <span className="font-medium text-slate-800">{currentDepartment?.name}</span>
              </div>
              <div>
                Strategy: <span className="font-medium text-slate-800">{STRATEGY_LABELS[result?.strategy] ?? result?.strategy}</span>
              </div>
              <div>
                Questions in file: <span className="font-medium text-slate-800">{result?.total ?? 0}</span>
              </div>
              {Array.isArray(result?.created_ids) && result.created_ids.length > 0 && (
                <div>
                  New question IDs:{" "}
                  <span className="font-medium text-slate-800">{result.created_ids.join(", ")}</span>
                </div>
              )}
            </div>

            {Array.isArray(result?.errors) && result.errors.length > 0 && (
              <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-red-200 bg-white">
                {result.errors.map((error: any, index: number) => (
                  <div key={index} className="px-3 py-2 text-xs">
                    <span className="font-semibold text-slate-800">Q#{error.question_number}: </span>
                    <span className="text-red-700">{error.message}</span>
                  </div>
                ))}
              </div>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={reset}>
                Import Another File
              </Button>
              <Button onClick={() => handleOpenChange(false)}>Done</Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
