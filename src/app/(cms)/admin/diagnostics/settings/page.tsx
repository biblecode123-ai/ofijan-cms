"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ClipboardCheck, Loader2, Save, ShieldCheck } from "lucide-react";
import { fetchApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

type SelectionMode = "random" | "manual";
type DiagnosticSettings = {
  enabled: boolean;
  selection_mode: SelectionMode;
  manual_question_map: Record<string, number>;
};

const DEFAULT_SETTINGS: DiagnosticSettings = {
  enabled: true,
  selection_mode: "random",
  manual_question_map: {},
};

export default function DiagnosticSettingsPage() {
  const [settings, setSettings] = useState<DiagnosticSettings>(DEFAULT_SETTINGS);
  const [mappingText, setMappingText] = useState("{}");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetchApi<any>("/admin/diagnostic-settings")
      .then((response) => {
        const value = response?.data ?? response?.settings ?? response;
        const next: DiagnosticSettings = {
          enabled: value?.enabled !== false,
          selection_mode: value?.selection_mode === "manual" ? "manual" : "random",
          manual_question_map: value?.manual_question_map && typeof value.manual_question_map === "object"
            ? value.manual_question_map
            : {},
        };
        if (active) {
          setSettings(next);
          setMappingText(JSON.stringify(next.manual_question_map, null, 2));
        }
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : "Could not load diagnostic settings.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const mappingCount = useMemo(
    () => Object.keys(settings.manual_question_map).length,
    [settings.manual_question_map],
  );

  const save = async () => {
    setError("");
    let parsed: unknown;
    try {
      parsed = JSON.parse(mappingText || "{}");
    } catch {
      setError("Manual question mapping must be valid JSON.");
      return;
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      setError("Manual question mapping must be a JSON object: course ID → question ID.");
      return;
    }
    const entries = Object.entries(parsed as Record<string, unknown>);
    for (const [courseId, questionId] of entries) {
      if (!/^\\d+$/.test(courseId) || !Number.isInteger(Number(questionId)) || Number(questionId) < 1) {
        setError("Every mapping must use a numeric course ID as its key and a positive question ID as its value.");
        return;
      }
    }

    const manualMap = Object.fromEntries(entries.map(([courseId, questionId]) => [courseId, Number(questionId)]));
    setSaving(true);
    try {
      await fetchApi("/admin/diagnostic-settings", {
        method: "PUT",
        body: JSON.stringify({
          enabled: settings.enabled,
          selection_mode: settings.selection_mode,
          manual_question_map: manualMap,
        }),
      });
      setSettings((current) => ({ ...current, manual_question_map: manualMap }));
      setMappingText(JSON.stringify(manualMap, null, 2));
      toast.success("Diagnostic settings saved.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save diagnostic settings.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-slate-500"><Loader2 className="h-5 w-5 animate-spin" /> Loading diagnostic settings…</div>;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-12">
      <div className="flex items-center gap-3">
        <Link href="/admin/settings" className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-[#594fb6]" aria-label="Back to settings">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#594fb6]">Student assessment</p>
          <h1 className="text-2xl font-bold text-slate-900">Diagnostic assessment</h1>
          <p className="mt-1 text-sm text-slate-500">Control the first-registration Exit Exam diagnostic question selection.</p>
        </div>
      </div>

      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><ClipboardCheck className="h-5 w-5 text-[#594fb6]" /> Availability and selection</CardTitle>
          <CardDescription>These settings affect new diagnostic attempts. Existing attempts keep their saved question set.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-4">
            <div>
              <Label htmlFor="diagnostic-enabled" className="font-semibold text-slate-900">Enable first-registration diagnostic</Label>
              <p className="mt-1 text-sm text-slate-500">When disabled, students cannot start a new diagnostic. Existing attempts remain available to resume.</p>
            </div>
            <Switch id="diagnostic-enabled" checked={settings.enabled} onCheckedChange={(enabled) => setSettings((current) => ({ ...current, enabled }))} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="selection-mode" className="font-semibold text-slate-900">Question selection mode</Label>
            <select
              id="selection-mode"
              value={settings.selection_mode}
              onChange={(event) => setSettings((current) => ({ ...current, selection_mode: event.target.value as SelectionMode }))}
              className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#594fb6] focus:ring-2 focus:ring-[#594fb6]/15"
            >
              <option value="random">Automatic — randomly select one eligible question per blueprint course</option>
              <option value="manual">Manual — use the question IDs mapped below</option>
            </select>
            <p className="text-xs leading-5 text-slate-500">Automatic selection is the recommended default. Both modes preserve one question per course; a missing or invalid manual mapping is reported as “Not tested”, never replaced from another course.</p>
          </div>

          {settings.selection_mode === "manual" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="manual-map" className="font-semibold text-slate-900">Manual course → question mapping</Label>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{mappingCount} mappings</span>
              </div>
              <textarea
                id="manual-map"
                value={mappingText}
                onChange={(event) => setMappingText(event.target.value)}
                rows={10}
                spellCheck={false}
                className="w-full rounded-xl border border-slate-300 bg-slate-950 p-4 font-mono text-sm leading-6 text-slate-100 outline-none focus:border-[#594fb6] focus:ring-2 focus:ring-[#594fb6]/20"
                placeholder={'{\n  "COURSE_ID": QUESTION_ID\n}'}
              />
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <p className="font-semibold">Question eligibility is checked by the backend</p>
                <p className="mt-1 leading-6">Each mapped question must belong to that course, be approved, be a four-option multiple-choice question, and have exactly one correct option. Invalid mappings will not be served.</p>
              </div>
            </div>
          )}

          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="inline-flex items-center gap-2 text-xs text-slate-500"><ShieldCheck className="h-4 w-4" /> Students on the Free plan can take this diagnostic.</p>
            <Button onClick={save} disabled={saving} className="bg-[#594fb6] text-white hover:bg-[#4b419f]">
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {saving ? "Saving…" : "Save diagnostic settings"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
