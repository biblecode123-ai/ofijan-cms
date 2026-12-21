"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Download, FileJson, FileUp, Loader2, RotateCcw, ShieldCheck } from "lucide-react";
import { universityImportApi, type UniversityImportResult } from "@/lib/api";
import { IMPORT_RULES, UNIVERSITY_IMPORT_TEMPLATE } from "@/lib/university-import-template";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called after a real (not dry-run) import succeeded. */
  onImported?: () => void;
  /** When set, the dialog opens with this university's current data. */
  university?: { id: number; slug?: string; name_en: string } | null;
}

const pretty = (value: unknown) => JSON.stringify(value, null, 2);

function parse(text: string): { value: unknown; error: string | null } {
  if (!text.trim()) return { value: null, error: "Paste JSON, upload a .json file, or start from the template." };
  try {
    return { value: JSON.parse(text), error: null };
  } catch (e: any) {
    const msg = String(e?.message || e);
    const pos = /position (\d+)/.exec(msg);
    if (pos) {
      const upTo = text.slice(0, Number(pos[1]));
      const line = upTo.split("\n").length;
      return { value: null, error: `Invalid JSON near line ${line}: ${msg}` };
    }
    return { value: null, error: `Invalid JSON: ${msg}` };
  }
}

function sectionText(sections: Record<string, Record<string, number | boolean>>): string {
  return Object.entries(sections)
    .map(([name, stats]) => {
      const parts = Object.entries(stats)
        .filter(([, v]) => v !== 0 && v !== false)
        .map(([k, v]) => (v === true ? k : `${v} ${k}`));
      return `${name.replace("_", " ")}: ${parts.join(", ") || "no change"}`;
    })
    .join(" · ");
}

export function UniversityJsonImportDialog({ open, onOpenChange, onImported, university }: Props) {
  const [text, setText] = useState("");
  const [loadingCurrent, setLoadingCurrent] = useState(false);
  const [busy, setBusy] = useState<"check" | "import" | null>(null);
  const [result, setResult] = useState<(UniversityImportResult & { message?: string }) | null>(null);
  const [checkedText, setCheckedText] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const parsed = parse(text);
  const canImport = checkedText === text && result?.ok === true && result.dry_run;

  const loadCurrent = async () => {
    if (!university) return;
    setLoadingCurrent(true);
    try {
      const data = await universityImportApi.export(university.slug || university.id);
      setText(pretty(data));
      setResult(null);
      setCheckedText(null);
    } catch (e: any) {
      toast.error(e?.message || "Could not load this university's data.");
    } finally {
      setLoadingCurrent(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setResult(null);
    setCheckedText(null);
    if (university) {
      setText("");
      void loadCurrent();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, university?.id]);

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("That file is larger than 5 MB.");
      return;
    }
    setText(await file.text());
    setResult(null);
    setCheckedText(null);
  };

  const download = () => {
    const name = university?.slug || (parsed.value as any)?.slug || "university-import";
    const blob = new Blob([text || pretty(UNIVERSITY_IMPORT_TEMPLATE)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${name}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const run = async (dryRun: boolean) => {
    if (parsed.error) {
      toast.error(parsed.error);
      return;
    }
    setBusy(dryRun ? "check" : "import");
    try {
      const res = await universityImportApi.import(parsed.value, dryRun);
      setResult(res);
      if (dryRun) {
        setCheckedText(res.ok ? text : null);
        if (res.ok) toast.success("Check passed. Review the summary, then click Import.");
      } else if (res.ok) {
        toast.success(res.message || "Imported.");
        setCheckedText(null);
        onImported?.();
      }
    } catch (e: any) {
      toast.error(e?.message || "Import failed.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[900px] max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileJson className="h-5 w-5 text-primary" />
            {university ? `Edit "${university.name_en}" as JSON` : "Import universities from JSON"}
          </DialogTitle>
          <DialogDescription>
            One JSON object fills one university page: details, campuses, travel, social links and the programs it teaches.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-2">
          {university && (
            <Button type="button" variant="outline" size="sm" onClick={loadCurrent} disabled={loadingCurrent}>
              {loadingCurrent ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RotateCcw className="mr-2 h-4 w-4" />}
              Reload current data
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setText(pretty(UNIVERSITY_IMPORT_TEMPLATE));
              setResult(null);
              setCheckedText(null);
            }}
          >
            <FileJson className="mr-2 h-4 w-4" />
            Use template
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
            <FileUp className="mr-2 h-4 w-4" />
            Upload .json file
          </Button>
          <input ref={fileInput} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
          <Button type="button" variant="outline" size="sm" onClick={download}>
            <Download className="mr-2 h-4 w-4" />
            Download
          </Button>
        </div>

        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          spellCheck={false}
          placeholder={loadingCurrent ? "Loading…" : '{\n  "name_en": "…",\n  "programs": [ … ]\n}'}
          className="min-h-[340px] font-mono text-xs leading-5"
        />
        {text.trim() && parsed.error && (
          <p className="text-sm text-red-600 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" /> {parsed.error}
          </p>
        )}

        {result && !result.ok && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm">
            <p className="font-semibold text-red-800">Nothing was saved. Fix these and check again:</p>
            <ul className="mt-2 space-y-2">
              {result.errors.map((err, i) => (
                <li key={i}>
                  {err.index !== null && (
                    <span className="font-medium text-red-900">
                      University #{err.index + 1}{err.name ? ` (${err.name})` : ""}:
                    </span>
                  )}
                  <ul className="ml-4 list-disc text-red-700">
                    {err.messages.map((m, j) => <li key={j}>{m}</li>)}
                  </ul>
                </li>
              ))}
            </ul>
          </div>
        )}

        {result && result.ok && (
          <div className={`rounded-lg border p-3 text-sm ${result.dry_run ? "border-blue-200 bg-blue-50" : "border-green-200 bg-green-50"}`}>
            <p className={`font-semibold flex items-center gap-2 ${result.dry_run ? "text-blue-900" : "text-green-800"}`}>
              {result.dry_run ? <ShieldCheck className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
              {result.dry_run ? "Check passed — nothing saved yet." : "Saved."}{" "}
              {result.summary.created} to create, {result.summary.updated} to update.
            </p>
            <ul className="mt-2 space-y-1.5">
              {result.results.map((r) => (
                <li key={r.index} className="text-slate-700">
                  <span className="font-medium">{r.university.name}</span>{" "}
                  <span className="text-xs uppercase tracking-wide text-slate-500">{r.action}</span>
                  {Object.keys(r.sections).length > 0 && (
                    <span className="block text-xs text-slate-600">{sectionText(r.sections)}</span>
                  )}
                  {r.warnings.map((w, i) => (
                    <span key={i} className="block text-xs text-amber-700">⚠ {w}</span>
                  ))}
                  {!result.dry_run && r.university.slug && (
                    <span className="block text-xs text-slate-500">/student/universities/{r.university.slug}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        <details className="rounded-lg border border-slate-200 p-3 text-sm text-slate-600">
          <summary className="cursor-pointer font-medium text-slate-800">How the import works</summary>
          <ul className="mt-2 ml-4 list-disc space-y-1">
            {IMPORT_RULES.map((r, i) => <li key={i}>{r}</li>)}
          </ul>
        </details>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          <Button variant="secondary" onClick={() => run(true)} disabled={!!busy || !!parsed.error}>
            {busy === "check" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Check (dry run)
          </Button>
          <Button
            onClick={() => run(false)}
            disabled={!!busy || !canImport}
            title={canImport ? undefined : "Run a successful check on this exact JSON first"}
          >
            {busy === "import" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Import
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
