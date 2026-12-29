"use client";

import React, { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RichMathContent } from "@/components/ui/rich-math-content";
import { RichContentEditor } from "@/components/ui/rich-content-editor";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { AlertTriangle, Loader2, Pencil, RefreshCw, Search, X } from "lucide-react";
import { passageApi, type Passage } from "@/lib/api";
import type { PassageMode } from "@/lib/question-editor/model";
import { normalizeInstructionList } from "@/lib/instruction-text";

export interface PassagePanelProps {
  mode: PassageMode;
  passageId: number | null;
  newTitle: string;
  newContent: string;
  onChange: (next: { passageMode?: PassageMode; passageId?: number | null; newPassageTitle?: string; newPassageContent?: string }) => void;
  passages: Passage[];
  loading: boolean;
  onReload: () => void;
  onPassageSaved: (passage: Passage) => void;
  invalid?: boolean;
}

const MODES: Array<[PassageMode, string]> = [
  ["none", "No passage"],
  ["existing", "Use a saved passage"],
  ["new", "Write a new passage"],
];

function passageLabel(p: Passage): string {
  const title = (p.title || "").trim();
  if (title) return title;
  const text = (p.content || "").trim().replace(/\s+/g, " ");
  return text.length > 70 ? `${text.slice(0, 70)}…` : text || `Passage #${p.id}`;
}

/** A reading passage shared by several questions: none, a saved one, or a new one. */
export function PassagePanel({
  mode,
  passageId,
  newTitle,
  newContent,
  onChange,
  passages,
  loading,
  onReload,
  onPassageSaved,
  invalid,
}: PassagePanelProps) {
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const selected = useMemo(() => passages.find((p) => Number(p.id) === Number(passageId)) || null, [passages, passageId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? passages.filter((p) => `${p.title || ""} ${p.content || ""}`.toLowerCase().includes(q) || String(p.id) === q)
      : passages;
    return list.slice(0, 50);
  }, [passages, query]);

  const startEdit = () => {
    if (!selected) return;
    setEditTitle(selected.title || "");
    setEditContent(selected.content || "");
    setEditing(true);
  };

  const saveEdit = async () => {
    if (!selected || !editContent.trim()) return;
    try {
      setSavingEdit(true);
      const updated = await passageApi.update(selected.id, { title: editTitle.trim() || undefined, content: editContent.trim() });
      onPassageSaved({ ...selected, ...(updated && typeof updated === "object" ? updated : {}), title: editTitle.trim(), content: editContent.trim() });
      setEditing(false);
      toast.success("Passage updated");
    } catch (err: any) {
      toast.error(err?.message || "The passage wasn't updated.");
    } finally {
      setSavingEdit(false);
    }
  };

  const usedBy = Number(selected?.questions_count ?? selected?.questions?.length ?? 0);
  const selectedInstructions = normalizeInstructionList(
    ((selected as any)?.instructions ?? []).map((instruction: any) =>
      typeof instruction === "string" ? instruction : instruction?.content || "",
    ),
  );

  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="Passage" className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-50 p-1">
        {MODES.map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={mode === value}
            onClick={() => {
              setEditing(false);
              onChange({ passageMode: value });
            }}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm transition-colors",
              mode === value ? "bg-white font-medium text-[#594fb6] shadow-sm" : "text-slate-600 hover:text-slate-900",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "existing" && (
        <div className="space-y-3">
          {!selected && (
            <>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search passages by title or text"
                    aria-label="Search passages"
                    className="pl-8"
                  />
                </div>
                <Button type="button" variant="outline" size="icon" onClick={onReload} disabled={loading} aria-label="Reload passages">
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                </Button>
              </div>
              <div
                className={cn("max-h-64 overflow-y-auto rounded-lg border bg-white", invalid ? "border-red-300" : "border-slate-200")}
                role="listbox"
                aria-label="Saved passages"
              >
                {loading && passages.length === 0 ? (
                  <p className="p-3 text-sm text-slate-500">Loading passages…</p>
                ) : filtered.length === 0 ? (
                  <p className="p-3 text-sm text-slate-500">{query ? "No passage matches that search." : "There are no saved passages yet."}</p>
                ) : (
                  filtered.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      role="option"
                      aria-selected={false}
                      onClick={() => onChange({ passageId: Number(p.id) })}
                      className="block w-full border-b border-slate-100 px-3 py-2 text-left last:border-0 hover:bg-[#594fb6]/5"
                    >
                      <span className="block text-sm font-medium text-slate-800">{passageLabel(p)}</span>
                      {p.title && <span className="line-clamp-1 block text-xs text-slate-500">{(p.content || "").slice(0, 140)}</span>}
                    </button>
                  ))
                )}
              </div>
            </>
          )}

          {selected && !editing && (
            <div className="rounded-xl border border-[#594fb6]/30 bg-[#594fb6]/5 p-3">
              <div className="mb-2 flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{selected.title?.trim() || `Passage #${selected.id}`}</p>
                  {usedBy > 0 && <p className="text-xs text-slate-500">Used by {usedBy} question{usedBy === 1 ? "" : "s"}</p>}
                </div>
                <div className="flex gap-1">
                  <Button type="button" variant="ghost" size="sm" onClick={startEdit} className="h-8 text-slate-600">
                    <Pencil className="mr-1 h-3.5 w-3.5" /> Edit
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => onChange({ passageId: null })} className="h-8 text-slate-600">
                    <X className="mr-1 h-3.5 w-3.5" /> Change
                  </Button>
                </div>
              </div>
              <div className="max-h-72 overflow-y-auto rounded-lg bg-white p-3 text-sm leading-relaxed text-slate-800">
                <RichMathContent className="leading-relaxed">{selected.content}</RichMathContent>
                {selectedInstructions.map((instruction, index) => (
                  <RichMathContent key={index} className="mt-2 text-xs text-blue-900">
                    {instruction}
                  </RichMathContent>
                ))}
              </div>
            </div>
          )}

          {selected && editing && (
            <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/50 p-3">
              <p className="flex items-start gap-2 text-xs text-amber-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                Changes apply to every question that uses this passage{usedBy > 1 ? ` (${usedBy} questions)` : ""}, including ones students may be taking now.
              </p>
              <div className="space-y-1">
                <Label htmlFor="edit-passage-title" className="text-xs">Title (optional)</Label>
                <Input id="edit-passage-title" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="bg-white" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="edit-passage-content" className="text-xs">Passage text</Label>
                <RichContentEditor value={editContent} onChange={setEditContent} minHeight={220} placeholder="Write the passage. Use Image URL to insert an illustration." />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(false)} disabled={savingEdit}>
                  Cancel
                </Button>
                <Button type="button" size="sm" onClick={saveEdit} disabled={savingEdit || !editContent.trim()} className="bg-[#594fb6] hover:bg-[#4a41a0]">
                  {savingEdit && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />}
                  Save passage
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {mode === "new" && (
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="new-passage-title" className="text-xs">Title (optional)</Label>
            <Input
              id="new-passage-title"
              value={newTitle}
              onChange={(e) => onChange({ newPassageTitle: e.target.value })}
              placeholder="For example: The Nile and Ethiopian farming"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="new-passage-content" className="text-xs">
              Passage text <span className="text-red-500">*</span>
            </Label>
            <RichContentEditor
              value={newContent}
              onChange={(content) => onChange({ newPassageContent: content })}
              minHeight={220}
              placeholder="Write the reading passage students will see above the question. Use Image URL to insert an illustration."
            />
          </div>
          <p className="text-xs text-slate-500">The passage is saved together with this question. Later questions you add here will use it too.</p>
        </div>
      )}
    </div>
  );
}
