"use client";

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
  CheckCircle2,
  FileJson,
  FileUp,
  Info,
  Loader2,
  RefreshCw,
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
    title: "Create new records",
    description: "Inserts a fresh copy of every course, chapter, topic and subtopic in the file.",
  },
  {
    value: "skip",
    title: "Skip existing records",
    description: "Keeps anything that already exists and only creates the missing branches.",
  },
  {
    value: "update",
    title: "Update existing records",
    description: "Matches courses by code, children by name inside their parent, then updates those records.",
  },
];

function totalRecords(counts: CurriculumCounts): number {
  return counts.courses + counts.chapters + counts.topics + counts.subtopics;
}

function projectionSummary(projection: CurriculumStrategyProjection): string {
  return `Will create ${totalRecords(projection.created)}, update ${totalRecords(projection.updated)} and skip ${totalRecords(projection.skipped)} records`;
}

function countCurriculum(document: any): CurriculumCounts {
  const totals: CurriculumCounts = { courses: 0, chapters: 0, topics: 0, subtopics: 0 };
  const entries = Array.isArray(document?.curriculum) ? document.curriculum : [];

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
  const departmentId = searchParams.get("departmentId");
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
      toast.error("Choose a .json file exported from this page.");
      return;
    }
    // Check file size if needed, currently no limit
    // if (file.size > MAX_FILE_BYTES) {
    //   toast.error("That file is larger than the 5 MB import limit.");
    //   return;
    // }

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
      const validation = await curriculumApi.validateImport(parsed);
      setReport(validation);
      if (validation.valid) {
        toast.success("File validated");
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
      let response;
      if (departmentId) {
        response = await curriculumApi.importDepartment(
          Number(departmentId),
          document,
          strategy
        );
      } else {
        response = await curriculumApi.import(document, strategy);
      }
      setResult(response);
      toast.success(
        departmentName
          ? `Curriculum imported into ${departmentName} successfully`
          : "Curriculum imported successfully"
      );
    } catch (error: any) {
      toast.error(error?.message || "The import failed");
    } finally {
      setImporting(false);
    }
  };

  const totals = report?.totals ?? (document ? countCurriculum(document) : null);
  const canImport = Boolean(document) && Boolean(report?.valid) && !importing;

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
            <h1 className="text-2xl font-black tracking-tight text-census-ink">Import curriculum JSON</h1>
            <p className="text-sm text-[#78716C] mt-1">
              Upload a file exported from Ofijan CMS. Nothing is written until you validate the file and confirm.
            </p>
          </div>
        </div>

        {/* Upload */}
        <Card className="mt-6 rounded-2xl border-stone-200">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-black">1. Choose the file</CardTitle>
            <CardDescription>Exported curriculum documents are named ofijan-curriculum-*.json.</CardDescription>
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
                <p className="text-sm font-bold text-census-ink">
                  {fileName ?? "Drop a .json file here"}
                </p>
                <p className="text-xs text-[#A8A29E]"></p>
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
                  {validating ? "Validating against the backend..." : report?.valid ? "Validated" : "Not ready to import"}
                </span>
                <button type="button" onClick={reset} className="font-bold text-indigo-600 hover:underline">
                  Choose another file
                </button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Preview */}
        {document && totals && (
          <Card className="mt-5 rounded-2xl border-stone-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-black">2. Review the preview</CardTitle>
              <CardDescription>
                {report?.schema_version
                  ? `Schema version ${report.schema_version}. ${report.duplicates.length} potential duplicate${report.duplicates.length === 1 ? "" : "s"} found.`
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
                    {report.duplicates.length} potential duplicate{report.duplicates.length === 1 ? "" : "s"}
                  </div>
                </div>
              )}

              {report && report.errors.length > 0 && (
                <div className="rounded-xl border border-red-200 bg-red-50/60 p-4">
                  <p className="text-sm font-black text-red-800 flex items-center gap-1.5">
                    <XCircle className="h-4 w-4" /> Fix these before importing
                  </p>
                  <ul className="mt-2 space-y-1.5 max-h-64 overflow-auto">
                    {report.errors.slice(0, 100).map((error, index) => (
                      <li key={`${error.path}-${index}`} className="text-xs">
                        <code className="font-mono font-bold text-red-700">{error.path}</code>
                        <span className="text-red-700/90"> — {error.message}</span>
                      </li>
                    ))}
                  </ul>
                  {report.errors.length > 100 && (
                    <p className="mt-2 text-xs text-red-700/70">Showing the first 100 errors.</p>
                  )}
                </div>
              )}

              {report && report.warnings.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                  <p className="text-sm font-black text-amber-800 flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4" /> Warnings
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
                <div className="rounded-xl border border-amber-200 bg-white p-4">
                  <p className="text-sm font-black text-census-ink flex items-center gap-1.5">
                    <Info className="h-4 w-4 text-amber-600" /> Already in the database
                  </p>
                  <p className="text-xs text-[#78716C] mt-1">
                    The chosen strategy decides what happens to these records.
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

        {/* Strategy + confirm */}
        {document && report?.valid && !result && (
          <Card className="mt-5 rounded-2xl border-stone-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-black">3. Choose what to do with existing records</CardTitle>
              <CardDescription>Existing curriculum is never overwritten unless you pick "Update existing records".</CardDescription>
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

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button type="button" variant="outline" onClick={reset} disabled={importing} className="rounded-xl font-bold">
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={confirmImport}
                  disabled={!canImport}
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-700 font-bold"
                >
                  {importing ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-1.5 h-4 w-4" />}
                  {importing ? "Importing..." : "Confirm import"}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Result */}
        {result && (
          <Card className="mt-5 rounded-2xl border-emerald-200 bg-emerald-50/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-black text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5" />
                Curriculum imported successfully
              </CardTitle>
              <CardDescription className="text-emerald-700/80">
                Strategy: {result.strategy}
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
                        <td className="px-4 py-2 text-right tabular-nums">{result.created[level.key] ?? 0}</td>
                        <td className="px-4 py-2 text-right tabular-nums">{result.updated[level.key] ?? 0}</td>
                        <td className="px-4 py-2 text-right tabular-nums">{result.skipped[level.key] ?? 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-end gap-2">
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
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
