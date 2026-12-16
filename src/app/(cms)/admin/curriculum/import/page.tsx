"use client";

import { useState, useRef } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  curriculumApi,
  type CurriculumCounts,
  type CurriculumImportResult,
  type CurriculumImportStrategy,
  type CurriculumStrategyProjection,
  type CurriculumValidationReport,
} from "@/lib/api";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Download,
  FileJson,
  FileUp,
  GraduationCap,
  Info,
  Loader2,
  RefreshCw,
  Sparkles,
  Upload,
  XCircle,
} from "lucide-react";

const LEVELS: { key: keyof CurriculumCounts; label: string; plural: string }[] = [
  { key: "courses", label: "Course", plural: "Courses" },
  { key: "chapters", label: "Chapter", plural: "Chapters" },
  { key: "topics", label: "Topic", plural: "Topics" },
  { key: "subtopics", label: "Subtopic", plural: "Subtopics" },
];

const STRATEGIES: { value: CurriculumImportStrategy; title: string; description: string }[] = [
  {
    value: "create",
    title: "Create Only (Recommended)",
    description: "Inserts new courses and missing chapters/topics/subtopics. Reuses matching existing records without creating duplicates.",
  },
  {
    value: "update",
    title: "Update Existing",
    description: "Updates matching courses and chapters in-place (preserving all question linkages), and inserts any missing records.",
  },
  {
    value: "preview",
    title: "Preview Only (Dry Run)",
    description: "Simulates the import and projects database changes without writing anything to the database.",
  },
];

function totalRecords(counts: CurriculumCounts): number {
  return counts.courses + counts.chapters + counts.topics + counts.subtopics;
}

function projectionSummary(projection: CurriculumStrategyProjection): string {
  return `Will create ${totalRecords(projection.created)}, update ${totalRecords(projection.updated)} and skip ${totalRecords(projection.skipped)} records`;
}

function normalizeEntry(item: any): any {
  if (!item) return { course: {}, chapters: [] };
  if (item.course && typeof item.course === 'object') {
    return {
      course: item.course,
      chapters: item.chapters || item.course.chapters || []
    };
  }
  if (item.name || item.code || item.title) {
    const { chapters, topics, subtopics, ...courseProps } = item;
    return {
      course: courseProps,
      chapters: chapters || []
    };
  }
  return { course: item.course || {}, chapters: item.chapters || [] };
}

function normalizeCurriculumEntries(payload: any): any[] {
  if (!payload) return [];
  if (Array.isArray(payload)) {
    return payload.map(item => normalizeEntry(item));
  }
  if (Array.isArray(payload.curriculum)) {
    return payload.curriculum.map((item: any) => normalizeEntry(item));
  }
  if (Array.isArray(payload.courses)) {
    return payload.courses.map((item: any) => normalizeEntry(item));
  }
  if (Array.isArray(payload.course_list)) {
    return payload.course_list.map((item: any) => normalizeEntry(item));
  }
  if (Array.isArray(payload.data)) {
    return payload.data.map((item: any) => normalizeEntry(item));
  }
  if (payload.course || payload.name || payload.code || payload.title) {
    return [normalizeEntry(payload)];
  }
  return [];
}

function countCurriculum(document: any): CurriculumCounts {
  const totals: CurriculumCounts = { courses: 0, chapters: 0, topics: 0, subtopics: 0 };
  const entries = normalizeCurriculumEntries(document);

  for (const entry of entries) {
    totals.courses += entry?.course ? 1 : 0;
    for (const chapter of Array.isArray(entry?.chapters) ? entry.chapters : []) {
      totals.chapters += 1;
      for (const topic of Array.isArray(chapter?.topics) ? chapter.topics : []) {
        totals.topics += 1;
        totals.subtopics += Array.isArray(topic?.subtopics) ? topic.subtopics.length : 0;
      }
    }
  }

  return totals;
}

export default function CurriculumImportPage() {
  const searchParams = useSearchParams();
  const departmentId = searchParams.get("departmentId") || searchParams.get("department_id");
  const departmentName = searchParams.get("departmentName");
  const [fileName, setFileName] = useState<string | null>(null);
  const [document, setDocument] = useState<any | null>(null);
  const [report, setReport] = useState<CurriculumValidationReport | null>(null);
  const [strategy, setStrategy] = useState<CurriculumImportStrategy>("create");
  const [validating, setValidating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<CurriculumImportResult | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setFileName(null);
    setDocument(null);
    setReport(null);
    setResult(null);
    setValidating(false);
    setImporting(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const readFile = async (file: File) => {
    const looksJson = file.name.toLowerCase().endsWith(".json") || file.type === "application/json";
    if (!looksJson) {
      toast.error("Choose a .json curriculum file.");
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      toast.error("That file is not valid JSON.");
      return;
    }

    setFileName(file.name);
    setDocument(parsed);
    setReport(null);
    setResult(null);
    setValidating(true);

    try {
      const validation = await curriculumApi.validateImport(
        parsed,
        departmentId ? Number(departmentId) : undefined
      );
      setReport(validation);
      if (validation.valid) {
        toast.success("File validated successfully");
      } else {
        toast.error(`${validation.errors.length} validation ${validation.errors.length === 1 ? "error" : "errors"} found`);
      }
    } catch (error: any) {
      toast.error(error?.message || "Could not validate that file");
      setDocument(null);
      setFileName(null);
    } finally {
      setValidating(false);
    }
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) void readFile(file);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void readFile(file);
  };

  const confirmImport = async () => {
    if (!document || !report?.valid) return;

    setImporting(true);
    try {
      let response: CurriculumImportResult;
      if (departmentId) {
        response = await curriculumApi.importDepartment(
          Number(departmentId),
          document,
          strategy
        );
      } else {
        response = await curriculumApi.import(
          document,
          strategy,
          departmentId ? Number(departmentId) : undefined
        );
      }
      setResult(response);

      if (strategy === "preview") {
        toast.info("Preview simulation complete (0 database changes written)");
      } else {
        toast.success(
          departmentName || response.detected_department?.name
            ? `Curriculum imported into ${departmentName || response.detected_department?.name} successfully`
            : "Curriculum imported successfully"
        );
      }
    } catch (error: any) {
      toast.error(error?.message || "The import failed");
    } finally {
      setImporting(false);
    }
  };

  const downloadValidationErrors = () => {
    if (!report) return;
    const payload = {
      filename: fileName,
      exported_at: new Date().toISOString(),
      schema_version: report.schema_version,
      valid: report.valid,
      total_errors: report.errors.length,
      errors: report.errors,
      total_warnings: report.warnings.length,
      warnings: report.warnings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "ofijan-curriculum-validation-" + new Date().toISOString().slice(0, 10) + ".json";
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Complete validation report downloaded");
  };

  const downloadReportJson = () => {
    if (!result) return;
    const reportData = {
      filename: fileName,
      imported_at: new Date().toISOString(),
      strategy: result.strategy,
      preview_only: Boolean(result.preview_only || strategy === "preview"),
      detected_department: result.detected_department || report?.detected_department,
      detected_curriculum: result.detected_curriculum || report?.detected_curriculum,
      counts: {
        created: result.created,
        updated: result.updated,
        skipped: result.skipped,
      },
      unsupported_fields: result.unsupported_fields || report?.unsupported_fields || [],
      warnings: report?.warnings || [],
    };

    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const deptSlug = (result.detected_department?.name || "curriculum")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    a.href = url;
    a.download = `ofijan-import-report-${deptSlug}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Import report downloaded as JSON");
  };

  const totals = report?.totals ?? (document ? countCurriculum(document) : null);
  const canImport = Boolean(document) && Boolean(report?.valid) && !importing;
  const detectedDept = report?.detected_department;
  const detectedCurriculum = report?.detected_curriculum;

  return (
    <div className="min-h-screen pb-20">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Link
          href="/admin/curriculum"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#78716C] hover:text-census-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Curriculum
        </Link>

        <div className="mt-4 flex items-start gap-3">
          <div className="h-12 w-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <FileUp className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-census-ink">Import Curriculum JSON</h1>
            <p className="text-sm text-[#78716C] mt-1">
              Upload a comprehensive curriculum JSON document (Schema 1.0, 2.0, or Ministry Blueprint). Nothing is written until you validate and confirm.
            </p>
          </div>
        </div>

        {/* Upload Box */}
        <Card className="mt-6 rounded-2xl border-stone-200">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-black">1. Choose curriculum JSON file</CardTitle>
            <CardDescription>
              Supports full curriculum hierarchy: Department &rarr; Course &rarr; Chapter &rarr; Topic &rarr; Subtopic.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div
              onDragOver={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setDragging(true);
              }}
              onDragLeave={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setDragging(false);
              }}
              onDrop={handleDrop}
              className={cn(
                "rounded-2xl border-2 border-dashed p-6 text-center transition",
                dragging ? "border-indigo-400 bg-indigo-50/60" : "border-stone-200 bg-stone-100/40"
              )}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleInputChange}
                className="sr-only"
                id="curriculum-import-file"
              />
              <div className="flex flex-col items-center gap-2">
                <div className="h-11 w-11 rounded-xl bg-white border border-stone-200 flex items-center justify-center">
                  {validating ? (
                    <Loader2 className="h-5 w-5 text-indigo-600 animate-spin" />
                  ) : (
                    <Upload className="h-5 w-5 text-indigo-600" />
                  )}
                </div>
                <p className="text-sm font-bold text-census-ink break-all px-2 max-w-full">
                  {fileName ?? "Drop a .json curriculum file here"}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={validating || importing}
                  className="mt-1 rounded-xl font-bold"
                >
                  <FileJson className="mr-1.5 h-4 w-4" />
                  Browse file
                </Button>
              </div>
            </div>

            {fileName && (
              <div className="mt-3 flex items-center justify-between gap-2 text-xs text-[#78716C]">
                <span className="flex items-center gap-1.5">
                  {validating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : report?.valid ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 text-red-500" />
                  )}
                  {validating ? "Validating against database..." : report?.valid ? "Validated and ready" : "Validation errors found"}
                </span>
                <button type="button" onClick={reset} className="font-bold text-indigo-600 hover:underline">
                  Choose another file
                </button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Detected Department & Program Badges */}
        {document && (detectedDept || detectedCurriculum) && (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
            {detectedDept && (
              <div className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 shadow-sm">
                <div className="h-9 w-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                  <Building2 className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#A8A29E]">Detected Department</p>
                  <p className="text-sm font-bold text-census-ink truncate">{detectedDept.name}</p>
                  <span className={cn("text-[10px] font-semibold px-1.5 py-0.5 rounded", detectedDept.is_new ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800")}>
                    {detectedDept.is_new ? "New department (will be created)" : `Matched existing #${detectedDept.id}`}
                  </span>
                </div>
              </div>
            )}

            {detectedCurriculum && (
              <div className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 shadow-sm">
                <div className="h-9 w-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                  <GraduationCap className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#A8A29E]">Curriculum / Program</p>
                  <p className="text-sm font-bold text-census-ink truncate">{detectedCurriculum}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Validation Review */}
        {document && totals && (
          <Card className="mt-5 rounded-2xl border-stone-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-black">2. Review detected hierarchy</CardTitle>
              <CardDescription>
                {report?.schema_version
                  ? `Schema version ${report.schema_version}. ${report.duplicates.length} matching existing record${report.duplicates.length === 1 ? "" : "s"} identified.`
                  : "Waiting for validation..."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {LEVELS.map((level) => (
                  <div key={level.key} className="rounded-xl border border-stone-200 bg-stone-100/40 px-3 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#A8A29E]">{level.plural}</p>
                    <p className="text-2xl font-black text-census-ink tabular-nums">{totals[level.key] ?? 0}</p>
                  </div>
                ))}
              </div>

              {report && (
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className={cn("rounded-xl border px-3 py-2 text-sm font-bold", report.errors.length ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700")}>
                    {report.errors.length} error{report.errors.length === 1 ? "" : "s"}
                  </div>
                  <div className={cn("rounded-xl border px-3 py-2 text-sm font-bold", report.warnings.length ? "border-amber-200 bg-amber-50 text-amber-700" : "border-stone-200 bg-stone-100/40 text-[#78716C]")}>
                    {report.warnings.length} warning{report.warnings.length === 1 ? "" : "s"}
                  </div>
                  <div className={cn("rounded-xl border px-3 py-2 text-sm font-bold", report.duplicates.length ? "border-amber-200 bg-amber-50 text-amber-700" : "border-stone-200 bg-stone-100/40 text-[#78716C]")}>
                    {report.duplicates.length} matching existing record{report.duplicates.length === 1 ? "" : "s"}
                  </div>
                </div>
              )}

              {/* Unsupported Fields Banner */}
              {report?.unsupported_fields && report.unsupported_fields.length > 0 && (
                <div className="rounded-xl border border-stone-300 bg-stone-50 p-4">
                  <p className="text-sm font-black text-census-ink flex items-center gap-1.5">
                    <Info className="h-4 w-4 text-stone-600" /> Additional metadata detected in JSON
                  </p>
                  <p className="text-xs text-[#78716C] mt-1">
                    These optional attributes are reported for verification and will not be stored in the database:
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {report.unsupported_fields.map((f, i) => (
                      <span key={i} className="inline-flex items-center gap-1 rounded-md bg-stone-200 px-2 py-0.5 text-xs font-semibold text-stone-800" title={f.notes}>
                        <span className="font-mono">{f.field}</span>
                        {f.sample_value && <span className="text-stone-500 text-[10px]">({f.sample_value.slice(0, 20)})</span>}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {report && report.errors.length > 0 && (
                <div className="rounded-xl border border-red-200 bg-red-50/60 p-4">
                  <p className="text-sm font-black text-red-800 flex items-center gap-1.5">
                    <XCircle className="h-4 w-4" /> Errors to fix before importing
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-3 flex-wrap">
                    <p className="text-xs text-red-700">
                      Showing all {report.errors.length} errors returned by the backend.
                    </p>
                    <Button type="button" size="sm" variant="outline" onClick={downloadValidationErrors} className="rounded-lg border-red-300 text-red-800 hover:bg-red-100">
                      <Download className="mr-1.5 h-3.5 w-3.5" />
                      Download all errors
                    </Button>
                  </div>
                  <ul className="mt-2 space-y-1.5 max-h-96 overflow-auto">
                    {report.errors.map((error, index) => (
                      <li key={`${error.path}-${index}`} className="text-xs">
                        <code className="font-mono font-bold text-red-700">{error.path}</code>
                        <span className="text-red-700/90"> — {error.message}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {report && report.warnings.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                  <p className="text-sm font-black text-amber-800 flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4" /> Validation Warnings
                  </p>
                  <ul className="mt-2 space-y-1.5 max-h-48 overflow-auto">
                    {report.warnings.slice(0, 50).map((warning, index) => (
                      <li key={`${warning.path}-${index}`} className="text-xs">
                        <code className="font-mono font-bold text-amber-700">{warning.path}</code>
                        <span className="text-amber-700/90"> — {warning.message}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {report && report.duplicates.length > 0 && (
                <div className="rounded-xl border border-stone-200 bg-white p-4">
                  <p className="text-sm font-black text-census-ink flex items-center gap-1.5">
                    <Info className="h-4 w-4 text-indigo-600" /> Existing matching records in database
                  </p>
                  <p className="text-xs text-[#78716C] mt-1">
                    Your chosen strategy below determines whether matching records are skipped or updated in-place.
                  </p>
                  <ul className="mt-2 space-y-1.5 max-h-48 overflow-auto">
                    {report.duplicates.slice(0, 50).map((duplicate, index) => (
                      <li key={`${duplicate.path}-${index}`} className="text-xs">
                        <span className="uppercase text-[10px] font-bold text-[#A8A29E]">{duplicate.level}</span>{" "}
                        <span className="font-bold text-census-ink">{duplicate.name}</span>{" "}
                        <span className="text-[#78716C]">
                          matches existing #{duplicate.existing_id} by {duplicate.match}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Strategy Selection & Confirmation */}
        {document && report?.valid && !result && (
          <Card className="mt-5 rounded-2xl border-stone-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-black">3. Select import behavior</CardTitle>
              <CardDescription>
                Existing question bank linkages are 100% preserved in all modes.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3">
                {STRATEGIES.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setStrategy(option.value)}
                    className={cn(
                      "text-left rounded-xl border px-4 py-3 transition",
                      strategy === option.value
                        ? "border-indigo-400 bg-indigo-50/60 ring-1 ring-indigo-300"
                        : "border-stone-200 bg-white hover:border-indigo-200"
                    )}
                  >
                    <p className="text-sm font-bold text-census-ink">{option.title}</p>
                    <p className="text-xs text-[#78716C] mt-0.5">{option.description}</p>
                    {report?.strategy_preview?.[option.value] && (
                      <p className="text-[11px] font-semibold text-indigo-600 mt-1.5">
                        {projectionSummary(report.strategy_preview[option.value])}
                      </p>
                    )}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={reset} disabled={importing} className="rounded-xl font-bold">
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={confirmImport}
                  disabled={!canImport}
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-700 font-bold"
                >
                  {importing ? (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  ) : strategy === "preview" ? (
                    <Sparkles className="mr-1.5 h-4 w-4" />
                  ) : (
                    <CheckCircle2 className="mr-1.5 h-4 w-4" />
                  )}
                  {importing
                    ? "Importing..."
                    : strategy === "preview"
                    ? "Run preview simulation"
                    : "Confirm import"}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Import Results View */}
        {result && (
          <Card className="mt-5 rounded-2xl border-emerald-200 bg-emerald-50/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-black text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5" />
                {strategy === "preview" || result.preview_only
                  ? "Curriculum preview simulation complete"
                  : "Curriculum imported successfully across all database tables"}
              </CardTitle>
              <CardDescription className="text-emerald-700/80">
                Strategy: <span className="font-semibold">{result.strategy}</span>
                {result.detected_department && ` • Department: ${result.detected_department.name}`}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="overflow-hidden rounded-xl border border-emerald-200 bg-white">
                <table className="w-full text-sm">
                  <thead className="bg-stone-100/60">
                    <tr>
                      <th className="text-left px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-[#A8A29E]">Level</th>
                      <th className="text-right px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-[#A8A29E]">Created</th>
                      <th className="text-right px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-[#A8A29E]">Updated</th>
                      <th className="text-right px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-[#A8A29E]">Skipped</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {LEVELS.map((level) => (
                      <tr key={level.key}>
                        <td className="px-4 py-2 font-bold text-census-ink">{level.plural}</td>
                        <td className="px-4 py-2 text-right tabular-nums text-emerald-700 font-bold">{result.created[level.key] ?? 0}</td>
                        <td className="px-4 py-2 text-right tabular-nums text-blue-700 font-bold">{result.updated[level.key] ?? 0}</td>
                        <td className="px-4 py-2 text-right tabular-nums text-stone-500">{result.skipped[level.key] ?? 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 flex-wrap">
                <Button
                  type="button"
                  variant="outline"
                  onClick={downloadReportJson}
                  className="rounded-xl font-bold border-emerald-300 text-emerald-800 hover:bg-emerald-100"
                >
                  <Download className="mr-1.5 h-4 w-4" />
                  Download import report as JSON
                </Button>

                <div className="flex items-center gap-2">
                  <Button type="button" variant="outline" onClick={reset} className="rounded-xl font-bold">
                    <RefreshCw className="mr-1.5 h-4 w-4" />
                    Import another file
                  </Button>
                  <Link
                    href="/admin/curriculum"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    View curriculum
                  </Link>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
