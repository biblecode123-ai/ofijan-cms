"use client";

import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { AlertTriangle, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { questionApi } from "@/lib/api";
import { optionLetter } from "@/lib/question-editor/model";

type ShuffleMode = "none" | "all" | "partial" | "group";
interface ShuffleGroup {
  id: string;
  name: string;
  options: number[];
}

/**
 * How a saved multiple-choice question's options are shuffled for students.
 * The rule points at saved option ids, so it is only offered once the
 * question exists, and the author is warned when unsaved option changes would
 * replace those ids.
 */
export function ShuffleRulePanel({
  questionId,
  savedOptions,
  answersChanged,
}: {
  questionId: number;
  savedOptions: Array<{ id: number; option_text: string }>;
  answersChanged: boolean;
}) {
  const [mode, setMode] = useState<ShuffleMode>("none");
  const [selected, setSelected] = useState<number[]>([]);
  const [groups, setGroups] = useState<ShuffleGroup[]>([]);
  const [withinGroups, setWithinGroups] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const rule: any = await questionApi.getShuffleRule(questionId);
        if (cancelled || !rule?.shuffle_type) return;
        setMode(rule.shuffle_type);
        const valid = new Set(savedOptions.map((o) => o.id));
        if (rule.shuffle_type === "partial") setSelected((rule.shuffle_config?.selected_options || []).filter((id: number) => valid.has(id)));
        if (rule.shuffle_type === "group") {
          setGroups(
            (rule.shuffle_config?.groups || []).map((g: ShuffleGroup) => ({ ...g, options: (g.options || []).filter((id) => valid.has(id)) })),
          );
          setWithinGroups(rule.shuffle_config?.shuffle_within_groups !== false);
        }
      } catch {
        // No rule saved yet: keep "none".
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [questionId, savedOptions]);

  const save = async () => {
    const payload: any = { shuffle_type: mode };
    if (mode === "partial") payload.shuffle_config = { selected_options: selected };
    if (mode === "group") payload.shuffle_config = { groups, shuffle_within_groups: withinGroups };
    try {
      setSaving(true);
      await questionApi.saveShuffleRule(questionId, payload);
      toast.success("Shuffle rule saved");
    } catch (err: any) {
      toast.error(err?.message || "The shuffle rule wasn't saved.");
    } finally {
      setSaving(false);
    }
  };

  const optionLabel = (id: number) => {
    const index = savedOptions.findIndex((o) => o.id === id);
    const opt = savedOptions[index];
    return `${optionLetter(index)}. ${opt?.option_text || `Option ${id}`}`;
  };

  if (loading) {
    return (
      <p className="flex items-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading shuffle rule…
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {answersChanged && (
        <p className="flex items-start gap-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
          You changed the options. Saving the question replaces them, so set this rule again after you save.
        </p>
      )}
      <select
        aria-label="Shuffle mode"
        value={mode}
        onChange={(e) => setMode(e.target.value as ShuffleMode)}
        className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
      >
        <option value="none">Keep the order as written</option>
        <option value="all">Shuffle all options</option>
        <option value="partial">Shuffle some options, keep the rest in place</option>
        <option value="group">Shuffle in groups</option>
      </select>

      {mode === "partial" && (
        <fieldset className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <legend className="px-1 text-xs font-medium text-slate-600">Options that may move (the rest stay in place)</legend>
          {savedOptions.map((o) => (
            <label key={o.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="accent-[#594fb6]"
                checked={selected.includes(o.id)}
                onChange={(e) => setSelected((s) => (e.target.checked ? [...s, o.id] : s.filter((id) => id !== o.id)))}
              />
              <span className="truncate">{optionLabel(o.id)}</span>
            </label>
          ))}
        </fieldset>
      )}

      {mode === "group" && (
        <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="accent-[#594fb6]" checked={withinGroups} onChange={(e) => setWithinGroups(e.target.checked)} />
            Also shuffle options inside each group
          </label>
          {groups.map((g, gi) => (
            <div key={g.id} className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-2">
              <div className="flex items-center gap-2">
                <Input
                  value={g.name}
                  aria-label={`Group ${gi + 1} name`}
                  onChange={(e) => setGroups((list) => list.map((x) => (x.id === g.id ? { ...x, name: e.target.value } : x)))}
                  className="h-8 text-sm"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-slate-400 hover:text-red-600"
                  onClick={() => setGroups((list) => list.filter((x) => x.id !== g.id))}
                  aria-label={`Remove group ${gi + 1}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
              {savedOptions.map((o) => (
                <label key={o.id} className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    className="accent-[#594fb6]"
                    checked={g.options.includes(o.id)}
                    onChange={(e) =>
                      setGroups((list) =>
                        list.map((x) =>
                          x.id === g.id
                            ? { ...x, options: e.target.checked ? [...x.options, o.id] : x.options.filter((id) => id !== o.id) }
                            : // An option belongs to one group only.
                              e.target.checked
                              ? { ...x, options: x.options.filter((id) => id !== o.id) }
                              : x,
                        ),
                      )
                    }
                  />
                  <span className="truncate">{optionLabel(o.id)}</span>
                </label>
              ))}
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="border-dashed"
            onClick={() => setGroups((list) => [...list, { id: `group_${Date.now()}`, name: `Group ${list.length + 1}`, options: [] }])}
          >
            <Plus className="mr-1 h-3.5 w-3.5" /> Add group
          </Button>
        </div>
      )}

      <Button type="button" variant="outline" onClick={save} disabled={saving} className="w-full">
        {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
        Save shuffle rule
      </Button>
    </div>
  );
}
