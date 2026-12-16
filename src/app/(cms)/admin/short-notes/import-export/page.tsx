"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { departmentApi, shortNoteWorkflowApi, type Department, type ShortNoteImportPreview, type ShortNoteStatus } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Download, FileJson, Loader2, Upload } from "lucide-react";

const ACTION_LABELS: Record<string, string> = {
  create: "New draft",
  update: "Change draft",
  propose: "Change waits for admin",
  unchanged: "No change",
  error: "Problem",
};

/**
 * Export a department's short notes as JSON, edit them (by hand or with AI),
 * then check and import the file. Importing never publishes a note.
 */
export default function ShortNoteImportExportPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [departmentId, setDepartmentId] = useState<number | "">("");
  const [status, setStatus] = useState<ShortNoteStatus | "">("");
  const [exporting, setExporting] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ShortNoteImportPreview | null>(null);
  const [checking, setChecking] = useState(false);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  useEffect(() => {
    departmentApi
      .getAll()
      .then((rows) => setDepartments(rows as Department[]))
      .catch(() => toast.error("Could not load departments."));
  }, []);

  const doExport = async () => {
    if (departmentId === "") return;
    setExporting(true);
    try {
      const doc = await shortNoteWorkflowApi.exportDepartment(departmentId, status ? { status } : {});
      const blob = new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ofijan-short-notes-d${departmentId}-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${doc?.notes?.length ?? 0} notes.`);
    } catch (e: any) {
      toast.error(e?.message || "Export failed.");
    } finally {
      setExporting(false);
    }
  };

  const check = async () => {
    if (departmentId === "" || !file) return;
    setChecking(true);
    setResult(null);
    try {
      setPreview(await shortNoteWorkflowApi.previewImport(departmentId, file));
    } catch (e: any) {
      toast.error(e?.message || "Could not check the file.");
    } finally {
      setChecking(false);
    }
  };

  const doImport = async () => {
    if (departmentId === "" || !file || !preview?.ok) return;
    if (!window.confirm("Import this file? New notes arrive as drafts. Changes to published notes wait for an admin.")) return;
    setImporting(true);
    try {
      const r = await shortNoteWorkflowApi.importFile(departmentId, file);
      const text = `${r.created.length} added as drafts, ${r.updated.length} changed, ${r.proposed.length} waiting for an admin, ${r.unchanged} unchanged.`;
      setResult(text);
      setPreview(null);
      toast.success(text);
    } catch (e: any) {
      toast.error(e?.message || "Import failed.");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <FileJson className="h-6 w-6 text-indigo-500" /> Short Notes import and export
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          The file lists the department's curriculum with ids, and each note with its places. Keep a note's "id" to change it; leave it out to add a new
          note. Importing never publishes. See the <Link className="text-indigo-600 underline" href="/admin/short-notes/review">review queue</Link>.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <select
          className="border rounded px-2 py-1 text-sm"
          value={departmentId}
          onChange={(e) => {
            setDepartmentId(e.target.value ? Number(e.target.value) : "");
            setPreview(null);
          }}
        >
          <option value="">Choose a department…</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Export</CardTitle>
          <CardDescription>Downloads a JSON file with the department's notes and curriculum.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2 items-center">
          <select className="border rounded px-2 py-1 text-sm" value={status} onChange={(e) => setStatus(e.target.value as ShortNoteStatus | "")}>
            <option value="">All states</option>
            <option value="draft">Drafts</option>
            <option value="in_review">In review</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </select>
          <Button size="sm" disabled={departmentId === "" || exporting} onClick={doExport}>
            {exporting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Download className="h-4 w-4 mr-1" />} Export JSON
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Import</CardTitle>
          <CardDescription>Check the file first. Nothing is saved until you import a file with no problems. Admins only.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <input
            type="file"
            accept="application/json,.json"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setPreview(null);
              setResult(null);
            }}
          />
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={departmentId === "" || !file || checking} onClick={check}>
              {checking && <Loader2 className="h-4 w-4 animate-spin mr-1" />} Check file
            </Button>
            <Button size="sm" disabled={!preview?.ok || importing} onClick={doImport}>
              {importing ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Upload className="h-4 w-4 mr-1" />} Import
            </Button>
          </div>
          {result && <p className="text-sm text-emerald-700">{result}</p>}

          {preview && (
            <div className="space-y-2 text-sm">
              {preview.file_errors.map((m, i) => (
                <p key={i} className="text-red-600">
                  {m}
                </p>
              ))}
              {preview.summary?.total > 0 && (
                <p>
                  {preview.summary.total} notes: {preview.summary.create} new, {preview.summary.update} changed drafts, {preview.summary.propose} changes
                  to published notes, {preview.summary.unchanged} unchanged, {preview.summary.error} with problems.
                </p>
              )}
              <table className="w-full">
                <thead>
                  <tr className="text-left text-slate-500 border-b">
                    <th className="py-1">#</th>
                    <th>Note</th>
                    <th>Result</th>
                    <th>Places and messages</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.map((r) => (
                    <tr key={r.index} className="border-b align-top">
                      <td className="py-1">{r.index + 1}</td>
                      <td>
                        {r.title ?? "(no title)"}
                        {r.id ? <span className="text-slate-400"> · note {r.id}</span> : null}
                      </td>
                      <td>
                        <Badge variant="outline" className={r.action === "error" ? "bg-red-50 text-red-700" : r.action === "propose" ? "bg-amber-50 text-amber-800" : ""}>
                          {ACTION_LABELS[r.action] ?? r.action}
                        </Badge>
                      </td>
                      <td>
                        {r.places.map((p, i) => (
                          <div key={i} className="text-xs text-slate-600">
                            {p.role === "primary" ? "★ " : ""}
                            {p.label}
                          </div>
                        ))}
                        {r.errors.map((m, i) => (
                          <div key={`e${i}`} className="text-xs text-red-600">
                            {m}
                          </div>
                        ))}
                        {r.warnings.map((m, i) => (
                          <div key={`w${i}`} className="text-xs text-amber-700">
                            {m}
                          </div>
                        ))}
                      </td>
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
