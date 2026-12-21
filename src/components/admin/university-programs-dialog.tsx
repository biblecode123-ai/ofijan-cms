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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Download, FileUp, GraduationCap, Loader2, Plus, Trash2 } from "lucide-react";
import {
  DEGREE_LEVELS,
  STUDY_MODES,
  universityApi,
  universityImportApi,
  type UniversityProgram,
} from "@/lib/api";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  university: { id: number; slug?: string; name_en: string } | null;
}

type Row = UniversityProgram & { _key: string };

const NO_CAMPUS = "__none__";
let keySeq = 0;
const newKey = () => `p${++keySeq}`;

const emptyRow = (college = ""): Row => ({
  _key: newKey(),
  name: "",
  college,
  degree_level: "Bachelor",
  study_modes: ["Regular"],
  duration_years: null,
  campus: null,
  description: "",
  admission_requirements: "",
  is_active: true,
});

export function UniversityProgramsDialog({ open, onOpenChange, university }: Props) {
  const [rows, setRows] = useState<Row[]>([]);
  const [campuses, setCampuses] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const jsonInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open || !university) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const id = university.slug || university.id;
        const [programs, detail] = await Promise.all([
          universityImportApi.getPrograms(id),
          universityApi.getById(university.id).catch(() => null),
        ]);
        if (cancelled) return;
        setRows((Array.isArray(programs) ? programs : []).map((p) => ({ ...p, _key: newKey() })));
        const names = ((detail as any)?.campuses || [])
          .map((c: any) => c?.campus_name || c?.name)
          .filter(Boolean);
        setCampuses(names);
      } catch (e: any) {
        toast.error(e?.message || "Could not load programs.");
        setRows([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, university]);

  const update = (key: string, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r._key === key ? { ...r, ...patch } : r)));

  const move = (index: number, dir: -1 | 1) =>
    setRows((rs) => {
      const next = [...rs];
      const j = index + dir;
      if (j < 0 || j >= next.length) return rs;
      [next[index], next[j]] = [next[j], next[index]];
      return next;
    });

  const toggleMode = (row: Row, mode: string) => {
    const modes = new Set(row.study_modes || []);
    modes.has(mode) ? modes.delete(mode) : modes.add(mode);
    update(row._key, { study_modes: STUDY_MODES.filter((m) => modes.has(m)) });
  };

  const add = () => {
    const last = rows[rows.length - 1];
    const row = emptyRow(last?.college || "");
    setRows((rs) => [...rs, row]);
    setExpanded(row._key);
  };

  // JSON imports are staged in the editor; omitted programs are never deleted.
  const downloadProgramTemplate = () => {
    const template = { programs: [{ name: "Nursing", college: "College of Health Sciences", degree_level: "Bachelor", duration_years: 4, study_modes: ["Regular", "Extension"], campus: null, description: "Brief program overview.", admission_requirements: "Admission requirements.", is_active: true }] };
    const blob = new Blob([JSON.stringify(template, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = (university?.slug || "university") + "-programs-template.json"; a.click();
    URL.revokeObjectURL(url);
  };

  const importProgramFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; event.target.value = "";
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast.error("JSON file must be 2 MB or smaller."); return; }
    try {
      const parsed = JSON.parse(await file.text());
      const incoming = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.programs) ? parsed.programs : [parsed];
      if (!incoming.length) throw new Error("The JSON file contains no programs.");
      const errors: string[] = [];
      const normalized = incoming.map((item: any, index: number) => {
        const label = "Program #" + (index + 1);
        if (!item || typeof item !== "object" || Array.isArray(item)) { errors.push(label + ": must be a JSON object."); return null; }
        if (typeof item.name !== "string" || !item.name.trim()) errors.push(label + ": name is required.");
        const degree = item.degree_level || "Bachelor";
        if (!DEGREE_LEVELS.includes(degree)) errors.push(label + ": invalid degree_level. Allowed: " + DEGREE_LEVELS.join(", ") + ".");
        const modes = item.study_modes === undefined ? ["Regular"] : item.study_modes;
        if (!Array.isArray(modes) || modes.some((m: unknown) => typeof m !== "string" || !STUDY_MODES.includes(m as any))) errors.push(label + ": study_modes contains an unsupported value.");
        const duration = item.duration_years === undefined || item.duration_years === null || item.duration_years === "" ? null : Number(item.duration_years);
        if (duration !== null && (!Number.isFinite(duration) || duration <= 0 || duration > 12)) errors.push(label + ": duration_years must be greater than 0 and at most 12.");
        if (item.campus && !campuses.some(c => c.toLowerCase() === String(item.campus).trim().toLowerCase())) errors.push(label + ": campus does not match a campus recorded for this university.");
        for (const field of ["college", "description", "admission_requirements"]) if (item[field] != null && typeof item[field] !== "string") errors.push(label + ": " + field + " must be text.");
        if (item.is_active !== undefined && typeof item.is_active !== "boolean") errors.push(label + ": is_active must be true or false.");
        return { name: String(item.name || "").trim(), college: item.college?.trim?.() || null, degree_level: degree, study_modes: modes, duration_years: duration, campus: item.campus || null, description: item.description?.trim?.() || null, admission_requirements: item.admission_requirements?.trim?.() || null, is_active: item.is_active ?? true };
      });
      if (errors.length) { toast.error(errors.slice(0, 3).join(" ") + (errors.length > 3 ? " And " + (errors.length - 3) + " more error(s)." : "")); return; }
      const staged = [...rows]; let added = 0; let updated = 0;
      for (const program of normalized as any[]) {
        const key = program.name.toLowerCase() + "::" + program.degree_level.toLowerCase();
        const index = staged.findIndex(r => r.name.trim().toLowerCase() + "::" + r.degree_level.toLowerCase() === key);
        if (index >= 0) { staged[index] = { ...staged[index], ...program }; updated++; }
        else { staged.push({ ...emptyRow(), ...program, _key: newKey() }); added++; }
      }
      setRows(staged); setExpanded(null);
      toast.success("JSON checked: " + added + " new, " + updated + " matched and updated. Review the list, then click Save programs.");
    } catch (error: any) { toast.error(error instanceof SyntaxError ? "Invalid JSON. Please check the file syntax." : error?.message || "Could not import program JSON."); }
  };

  const save = async () => {
    if (!university) return;
    const blank = rows.findIndex((r) => !r.name.trim());
    if (blank >= 0) {
      toast.error(`Program #${blank + 1} needs a name.`);
      setExpanded(rows[blank]._key);
      return;
    }
    setSaving(true);
    try {
      const payload: UniversityProgram[] = rows.map(({ _key, id, ...r }) => ({
        ...r,
        name: r.name.trim(),
        college: r.college?.trim() || null,
        duration_years: r.duration_years === null || r.duration_years === undefined || (r.duration_years as any) === ""
          ? null
          : Number(r.duration_years),
        campus: r.campus || null,
        description: r.description?.trim() || null,
        admission_requirements: r.admission_requirements?.trim() || null,
      }));
      const res = await universityImportApi.savePrograms(university.slug || university.id, payload);
      setRows((res?.programs || []).map((p) => ({ ...p, _key: newKey() })));
      toast.success(`Saved ${payload.length} program${payload.length === 1 ? "" : "s"}.`);
    } catch (e: any) {
      toast.error(e?.message || "Could not save programs.");
    } finally {
      setSaving(false);
    }
  };

  // Group by college for the summary line.
  const colleges = Array.from(new Set(rows.map((r) => r.college?.trim()).filter(Boolean)));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[820px] max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-primary" />
            Programs taught at {university?.name_en}
          </DialogTitle>
          <DialogDescription>
            {rows.length} program{rows.length === 1 ? "" : "s"}
            {colleges.length > 0 ? ` across ${colleges.length} college${colleges.length === 1 ? "" : "s"}` : ""}.
            Programs switched off stay saved but are hidden from the public page.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading programs…
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="mr-auto">
                <p className="text-sm font-medium text-slate-800">Bulk program import</p>
                <p className="text-xs text-slate-500">Upload a JSON file to add or update many programs.</p>
              </div>
              <input ref={jsonInput} type="file" accept=".json,application/json" className="hidden" onChange={importProgramFile} />
              <Button type="button" size="sm" variant="outline" onClick={downloadProgramTemplate}>
                <Download className="mr-2 h-4 w-4" /> JSON template
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => jsonInput.current?.click()}>
                <FileUp className="mr-2 h-4 w-4" /> Upload JSON
              </Button>
            </div>
            <p className="text-xs text-slate-500">Import is non-destructive: matching name + degree level updates that program; new programs are added; omitted programs remain unchanged. Nothing is saved until you click Save programs.</p>
            {rows.length === 0 && (
              <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
                No programs yet. Add them one by one here, or paste many at once with Import JSON.
              </p>
            )}

            {rows.map((row, i) => {
              const isOpen = expanded === row._key;
              return (
                <div key={row._key} className={`rounded-lg border ${row.is_active === false ? "border-slate-200 bg-slate-50" : "border-slate-200 bg-white"}`}>
                  <div className="flex flex-wrap items-center gap-2 p-2">
                    <span className="w-6 text-center text-xs text-slate-400">{i + 1}</span>
                    <Input
                      value={row.name}
                      onChange={(e) => update(row._key, { name: e.target.value })}
                      placeholder="Program name, e.g. Nursing"
                      className="h-9 min-w-[180px] flex-1"
                    />
                    <Select value={row.degree_level} onValueChange={(v) => update(row._key, { degree_level: v })}>
                      <SelectTrigger className="h-9 w-[130px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {DEGREE_LEVELS.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <div className="flex items-center gap-1.5" title="Shown on the public page">
                      <Switch
                        checked={row.is_active !== false}
                        onCheckedChange={(v) => update(row._key, { is_active: v })}
                        aria-label="Active"
                      />
                    </div>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setExpanded(isOpen ? null : row._key)}>
                      {isOpen ? "Less" : "More"}
                    </Button>
                    <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => move(i, 1)} disabled={i === rows.length - 1} aria-label="Move down">
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-red-600 hover:text-red-700"
                      onClick={() => setRows((rs) => rs.filter((r) => r._key !== row._key))}
                      aria-label="Remove"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>

                  {isOpen && (
                    <div className="grid gap-3 border-t border-slate-100 p-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label className="text-xs">College / faculty / school</Label>
                        <Input
                          value={row.college || ""}
                          onChange={(e) => update(row._key, { college: e.target.value })}
                          placeholder="e.g. College of Health Sciences"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs">Duration (years)</Label>
                          <Input
                            type="number"
                            step="0.5"
                            min="0.5"
                            max="12"
                            value={row.duration_years ?? ""}
                            onChange={(e) => update(row._key, { duration_years: e.target.value === "" ? null : Number(e.target.value) })}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Campus</Label>
                          <Select
                            value={row.campus || NO_CAMPUS}
                            onValueChange={(v) => update(row._key, { campus: v === NO_CAMPUS ? null : v })}
                            disabled={campuses.length === 0}
                          >
                            <SelectTrigger><SelectValue placeholder="Any" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value={NO_CAMPUS}>Not specified</SelectItem>
                              {campuses.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="space-y-1 sm:col-span-2">
                        <Label className="text-xs">Study modes</Label>
                        <div className="flex flex-wrap gap-1.5">
                          {STUDY_MODES.map((m) => {
                            const on = (row.study_modes || []).includes(m);
                            return (
                              <button
                                key={m}
                                type="button"
                                onClick={() => toggleMode(row, m)}
                                className={`rounded-full border px-3 py-1 text-xs font-medium transition ${on ? "border-primary bg-primary text-white" : "border-slate-300 text-slate-600 hover:border-primary"}`}
                                aria-pressed={on}
                              >
                                {m}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="space-y-1 sm:col-span-2">
                        <Label className="text-xs">Description</Label>
                        <Textarea
                          rows={2}
                          value={row.description || ""}
                          onChange={(e) => update(row._key, { description: e.target.value })}
                          placeholder="What students learn, career paths…"
                        />
                      </div>
                      <div className="space-y-1 sm:col-span-2">
                        <Label className="text-xs">Admission requirements</Label>
                        <Textarea
                          rows={2}
                          value={row.admission_requirements || ""}
                          onChange={(e) => update(row._key, { admission_requirements: e.target.value })}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            <Button type="button" variant="outline" size="sm" onClick={add}>
              <Plus className="mr-2 h-4 w-4" /> Add program
            </Button>
            {campuses.length === 0 && rows.length > 0 && (
              <p className="text-xs text-slate-500">
                This university has no campuses recorded, so programs can't be tied to a campus yet. Add campuses with Import JSON.
              </p>
            )}
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          <Button onClick={save} disabled={saving || loading}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save programs
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
