"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  departmentApi,
  questionReviewApi,
  type Department,
  type QuestionReviewBatch,
  type QuestionReviewExportSummary,
  type QuestionReviewPreview,
} from "@/lib/api";
import { buildStoredZip } from "@/lib/zip-store";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { AlertTriangle, Bot, CheckCircle2, Download, FileSearch, Loader2, Upload } from "lucide-react";

const STATUS_STYLE: Record<string, string> = {
  in_review: "bg-amber-50 text-amber-700 border-amber-200",
  completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  cancelled: "bg-slate-100 text-slate-500 border-slate-200",
};

function downloadBytes(bytes: Uint8Array | string, name: string, type: string) {
  const blob = new Blob([bytes as BlobPart], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function QuestionReviewPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [departmentId, setDepartmentId] = useState<number | "">("");
  const [scope, setScope] = useState<"all" | "unmapped">("all");
  const [includeProtected, setIncludeProtected] = useState(false);
  const [summary, setSummary] = useState<QuestionReviewExportSummary | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [exportingPage, setExportingPage] = useState<number | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<QuestionReviewPreview | null>(null);
  const [checking, setChecking] = useState(false);
  const [importing, setImporting] = useState(false);

  const [batches, setBatches] = useState<QuestionReviewBatch[]>([]);
  const [loadingBatches, setLoadingBatches] = useState(true);
  const [batchError, setBatchError] = useState<string | null>(null);

  useEffect(() => {
    departmentApi
      .getAll()
      .then((rows) => setDepartments(rows as Department[]))
      .catch(() => toast.error("Could not load departments."));
  }, []);

  const loadBatches = useCallback(async () => {
    setLoadingBatches(true);
    setBatchError(null);
    try {
      const page = await questionReviewApi.batches(departmentId === "" ? {} : { department_id: departmentId });
      setBatches(Array.isArray((page as any)?.data) ? page.data : Array.isArray(page) ? (page as any) : []);
    } catch (e: any) {
      setBatchError(e?.message || "Could not load batches.");
    } finally {
      setLoadingBatches(false);
    }
  }, [departmentId]);

  useEffect(() => {
    loadBatches();
  }, [loadBatches]);

  useEffect(() => {
    setSummary(null);
    setPreview(null);
    if (departmentId === "") return;
    setLoadingSummary(true);
    questionReviewApi
      .exportSummary(departmentId, { scope, include_protected: includeProtected })
      .then(setSummary)
      .catch((e) => toast.error(e?.message || "Could not count the questions."))
      .finally(() => setLoadingSummary(false));
  }, [departmentId, scope, includeProtected]);

  const exportPage = async (page: number) => {
    if (departmentId === "") return;
    setExportingPage(page);
    try {
      const doc = await questionReviewApi.exportPackage(departmentId, { scope, include_protected: includeProtected, page });
      const json = (v: unknown) => JSON.stringify(v, null, 2);
      const zip = buildStoredZip([
        { name: "manifest.json", content: json(doc.manifest) },
        { name: "curriculum.json", content: json(doc.curriculum) },
        { name: "questions.json", content: json(doc.questions) },
        { name: "AI_INSTRUCTIONS.md", content: doc.instructions },
      ]);
      downloadBytes(zip, `ofijan-question-review-d${departmentId}-${doc.manifest.batch_code}.zip`, "application/zip");
      toast.success(`Package ${doc.manifest.batch_code} downloaded (${doc.questions.length} questions).`);
    } catch (e: any) {
      toast.error(e?.message || "Could not export the package.");
    } finally {
      setExportingPage(null);
    }
  };

  const check = async () => {
    if (departmentId === "" || !file) return;
    setChecking(true);
    setPreview(null);
    try {
      setPreview(await questionReviewApi.preview(departmentId, file));
    } catch (e: any) {
      toast.error(e?.message || "Could not check the file.");
    } finally {
      setChecking(false);
    }
  };

  const doImport = async () => {
    if (departmentId === "" || !file) return;
    setImporting(true);
    try {
      const result = await questionReviewApi.import(departmentId, file);
      toast.success(result.created ? "Batch saved. Nothing changes until you approve it." : "This file was already uploaded; opening its batch.");
      setFile(null);
      setPreview(null);
      await loadBatches();
      window.location.href = `/admin/question-review/${result.batch.id}`;
    } catch (e: any) {
      toast.error(e?.message || "Could not save the batch.");
    } finally {
      setImporting(false);
    }
  };

  const canImport = !!preview && preview.file_errors.length === 0 && (preview.summary?.to_review ?? 0) > 0;

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-800 flex items-center gap-2">
          <Bot className="h-6 w-6 text-indigo-500" /> AI processing batches
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Export a department&apos;s questions for an AI tool, upload what it returns, and approve each suggestion. Nothing
          changes a question until you approve it.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">1. Export a package</CardTitle>
          <CardDescription>
            Each package holds up to 2,000 questions with the department curriculum, a manifest and instructions for the AI.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-xs text-slate-500">
              Department
              <select
                className="h-9 min-w-56 rounded-md border border-slate-200 bg-white px-2 text-sm text-slate-800"
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value === "" ? "" : Number(e.target.value))}
              >
                <option value="">Pick a department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-500">
              Questions
              <select
                className="h-9 rounded-md border border-slate-200 bg-white px-2 text-sm text-slate-800"
                value={scope}
                onChange={(e) => setScope(e.target.value as "all" | "unmapped")}
              >
                <option value="all">All questions</option>
                <option value="unmapped">Only questions without a topic</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-600 h-9">
              <input type="checkbox" checked={includeProtected} onChange={(e) => setIncludeProtected(e.target.checked)} />
              Include real exam questions
            </label>
          </div>
          {includeProtected && (
            <p className="text-xs text-amber-700 flex items-center gap-1">
              <AlertTriangle className="h-3 w-3" /> Real exam questions are stored encrypted. The package holds them as plain
              text, so only share it with a tool you trust.
            </p>
          )}

          {departmentId !== "" &&
            (loadingSummary ? (
              <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
            ) : summary ? (
              <div className="space-y-2">
                <p className="text-sm text-slate-600">
                  {summary.questions.toLocaleString()} questions in {summary.pages} package{summary.pages === 1 ? "" : "s"}
                  {summary.protected_questions_left_out > 0 &&
                    ` (${summary.protected_questions_left_out.toLocaleString()} real exam questions left out)`}
                  .
                </p>
                <div className="flex flex-wrap gap-2">
                  {Array.from({ length: summary.pages }, (_, i) => i + 1).map((page) => (
                    <Button key={page} size="sm" variant="outline" onClick={() => exportPage(page)} disabled={exportingPage !== null || summary.questions === 0}>
                      {exportingPage === page ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Download className="h-3 w-3 mr-1" />}
                      Package {page}
                    </Button>
                  ))}
                </div>
              </div>
            ) : null)}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">2. Upload the filled package</CardTitle>
          <CardDescription>Upload the ZIP (or a JSON file with manifest and questions). Check it first; checking saves nothing.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="file"
              accept=".zip,.json,application/zip,application/json"
              disabled={departmentId === ""}
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setPreview(null);
              }}
              className="text-sm"
            />
            <Button size="sm" variant="outline" onClick={check} disabled={!file || departmentId === "" || checking}>
              {checking ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <FileSearch className="h-3 w-3 mr-1" />}
              Check file
            </Button>
            <Button size="sm" onClick={doImport} disabled={!canImport || importing}>
              {importing ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Upload className="h-3 w-3 mr-1" />}
              Save as batch
            </Button>
          </div>
          {departmentId === "" && <p className="text-xs text-slate-400">Pick the department first.</p>}

          {preview && (
            <div className="space-y-3">
              {preview.file_errors.map((e) => (
                <p key={e} className="text-sm text-rose-600 flex items-start gap-1">
                  <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" /> {e}
                </p>
              ))}
              {preview.file_warnings.map((w) => (
                <p key={w} className="text-sm text-amber-700 flex items-start gap-1">
                  <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" /> {w}
                </p>
              ))}
              {preview.summary && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm">
                  {[
                    ["In file", preview.summary.questions_in_file],
                    ["To review", preview.summary.to_review],
                    ["Unchanged", preview.summary.unchanged],
                    ["With errors", preview.summary.with_errors],
                    ["Changed since export", preview.summary.stale],
                    ["Content changes", preview.summary.content_changes],
                    ["New places", preview.summary.place_changes],
                    ["Flags", preview.summary.flags],
                  ].map(([label, value]) => (
                    <div key={label as string} className="rounded-md border border-slate-100 p-2">
                      <p className="text-xs text-slate-400">{label}</p>
                      <p className="text-lg font-semibold text-slate-800">{value as number}</p>
                    </div>
                  ))}
                </div>
              )}
              {preview.items.filter((i) => i.errors.length > 0).length > 0 && (
                <div className="rounded-md border border-rose-100 bg-rose-50/40 p-3 max-h-60 overflow-y-auto">
                  <p className="text-xs font-semibold text-rose-700 mb-1">Questions with errors (they will be saved but can&apos;t be approved)</p>
                  {preview.items
                    .filter((i) => i.errors.length > 0)
                    .slice(0, 100)
                    .map((i) => (
                      <p key={`${i.position}-${i.question_id}`} className="text-xs text-rose-700">
                        Question {i.question_id ?? `in entry ${i.position + 1}`}: {i.errors.join(" ")}
                      </p>
                    ))}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">3. Review batches</CardTitle>
        </CardHeader>
        <CardContent>
          {loadingBatches ? (
            <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
          ) : batchError ? (
            <p className="text-sm text-rose-600">{batchError}</p>
          ) : batches.length === 0 ? (
            <p className="text-sm text-slate-400">No batches yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-400 border-b">
                    <th className="py-2 pr-3">Batch</th>
                    <th className="py-2 pr-3">Department</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Waiting</th>
                    <th className="py-2 pr-3">Approved</th>
                    <th className="py-2 pr-3">Errors</th>
                    <th className="py-2 pr-3">Uploaded</th>
                  </tr>
                </thead>
                <tbody>
                  {batches.map((b) => (
                    <tr key={b.id} className="border-b border-slate-50 hover:bg-slate-50">
                      <td className="py-2 pr-3">
                        <Link className="text-indigo-600 hover:underline" href={`/admin/question-review/${b.id}`}>
                          {b.batch_code}
                        </Link>
                      </td>
                      <td className="py-2 pr-3">{b.department?.name ?? `#${b.department_id}`}</td>
                      <td className="py-2 pr-3">
                        <Badge variant="outline" className={STATUS_STYLE[b.status] ?? ""}>
                          {b.status === "in_review" ? "In review" : b.status === "completed" ? "Completed" : "Cancelled"}
                        </Badge>
                      </td>
                      <td className="py-2 pr-3">{b.pending_items + b.flagged_items}</td>
                      <td className="py-2 pr-3 flex items-center gap-1">
                        {b.approved_items > 0 && <CheckCircle2 className="h-3 w-3 text-emerald-500" />}
                        {b.approved_items}
                      </td>
                      <td className="py-2 pr-3">{b.error_items}</td>
                      <td className="py-2 pr-3 text-slate-500">{new Date(b.created_at).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
