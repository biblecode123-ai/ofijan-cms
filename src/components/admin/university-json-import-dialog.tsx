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
import { universityApi, universityImportApi, type UniversityImportResult } from "@/lib/api";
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
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [galleryFiles, setGalleryFiles] = useState<File[]>([]);
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);
  const [retryUniversityId, setRetryUniversityId] = useState<number | null>(null);
  const [uploadingImages, setUploadingImages] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const hasSelectedImages = !!logoFile || !!coverFile || galleryFiles.length > 0;

  const resetImages = () => {
    setLogoFile(null);
    setCoverFile(null);
    setGalleryFiles([]);
    setImageUploadError(null);
    setRetryUniversityId(null);
    if (logoInput.current) logoInput.current.value = "";
    if (coverInput.current) coverInput.current.value = "";
    if (galleryInput.current) galleryInput.current.value = "";
  };

  const validateImage = (file: File): string | null => {
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      return `${file.name}: use JPG, PNG, WEBP or GIF.`;
    }
    if (file.size > 5 * 1024 * 1024) return `${file.name}: maximum size is 5 MB.`;
    return null;
  };

  const uploadSelectedImages = async (universityId: number) => {
    if (!hasSelectedImages) return;
    setUploadingImages(true);
    setImageUploadError(null);
    try {
      await universityApi.update(universityId, {
        logo_file: logoFile,
        cover_image_file: coverFile,
        gallery_files: galleryFiles,
      });
      setRetryUniversityId(null);
      resetImages();
      toast.success("University images uploaded successfully.");
      onImported?.();
    } catch (e: any) {
      setRetryUniversityId(universityId);
      setImageUploadError(e?.message || "University details were imported, but image upload failed.");
      toast.error("University details were saved, but one or more images could not be uploaded. Retry image upload below.");
    } finally {
      setUploadingImages(false);
    }
  };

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
    resetImages();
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
    setImageUploadError(null);
    setImageUploadError(null);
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
    const payload = parsed.value as any;
    const itemCount = Array.isArray(payload)
      ? payload.length
      : Array.isArray(payload?.universities)
        ? payload.universities.length
        : 1;
    if (hasSelectedImages && itemCount !== 1) {
      toast.error("Attach local image files to one university per import. For batch imports, put image URLs in each university's logo and cover_image fields.");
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
        if (hasSelectedImages) {
          const importedId = res.results[0]?.university?.id;
          if (importedId) await uploadSelectedImages(importedId);
          else setImageUploadError("University details were imported, but the new university ID was not returned. Refresh the list and upload images from Edit.");
        }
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

        <section className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">University images</p>
            <p className="text-xs text-slate-600 mt-1">
              Attach image files to this one university. They are uploaded after the JSON passes validation and the university record is saved.
              JPG, PNG, WEBP or GIF · maximum 5 MB per image.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Button type="button" variant="outline" size="sm" className="w-full justify-start" onClick={() => logoInput.current?.click()}>
                <FileUp className="mr-2 h-4 w-4" /> {logoFile ? "Change logo" : "Choose logo"}
              </Button>
              <input ref={logoInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(e) => {
                const file = e.target.files?.[0] || null;
                if (file) {
                  const error = validateImage(file);
                  if (error) { toast.error(error); e.target.value = ""; return; }
                }
                setLogoFile(file);
                setImageUploadError(null);
              }} />
              <p className="text-xs text-slate-600 truncate">{logoFile?.name || "University logo (optional)"}</p>
            </div>
            <div className="space-y-1.5">
              <Button type="button" variant="outline" size="sm" className="w-full justify-start" onClick={() => coverInput.current?.click()}>
                <FileUp className="mr-2 h-4 w-4" /> {coverFile ? "Change cover image" : "Choose cover image"}
              </Button>
              <input ref={coverInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(e) => {
                const file = e.target.files?.[0] || null;
                if (file) {
                  const error = validateImage(file);
                  if (error) { toast.error(error); e.target.value = ""; return; }
                }
                setCoverFile(file);
                setImageUploadError(null);
              }} />
              <p className="text-xs text-slate-600 truncate">{coverFile?.name || "Profile cover (optional)"}</p>
            </div>
          </div>
          <div className="space-y-1.5">
            <Button type="button" variant="outline" size="sm" onClick={() => galleryInput.current?.click()}>
              <FileUp className="mr-2 h-4 w-4" /> Choose gallery photos
            </Button>
            <input ref={galleryInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple className="hidden" onChange={(e) => {
              const files = Array.from(e.target.files || []);
              const invalid = files.map(validateImage).find(Boolean);
              if (invalid) { toast.error(invalid); e.target.value = ""; return; }
              if (files.length > 10) { toast.error("Choose up to 10 gallery photos at a time."); e.target.value = ""; return; }
              setGalleryFiles(files);
              setImageUploadError(null);
            }} />
            <p className="text-xs text-slate-600">{galleryFiles.length ? galleryFiles.map((f) => f.name).join(", ") : "Optional gallery photos (up to 10)"}</p>
          </div>
          {hasSelectedImages && (
            <div className="flex justify-end">
              <Button type="button" size="sm" variant="ghost" onClick={resetImages}>Clear selected images</Button>
            </div>
          )}
          {imageUploadError && (
            <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <p>{imageUploadError}</p>
              {retryUniversityId && (
                <Button type="button" size="sm" variant="outline" className="mt-2" onClick={() => uploadSelectedImages(retryUniversityId)} disabled={uploadingImages}>
                  {uploadingImages && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Retry image upload
                </Button>
              )}
            </div>
          )}
        </section>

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
          <Button variant="secondary" onClick={() => run(true)} disabled={!!busy || uploadingImages || !!parsed.error}>
            {busy === "check" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Check (dry run)
          </Button>
          <Button
            onClick={() => run(false)}
            disabled={!!busy || uploadingImages || !canImport}
            title={canImport ? undefined : "Run a successful check on this exact JSON first"}
          >
            {(busy === "import" || uploadingImages) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {uploadingImages ? "Uploading images…" : "Import"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
