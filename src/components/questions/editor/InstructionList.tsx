"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { RichMathContent } from "@/components/ui/rich-math-content";
import { RichContentEditor } from "@/components/ui/rich-content-editor";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Check, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { instructionApi, type Instruction } from "@/lib/api";
import {
  dedupeInstructionContent,
  dedupeInstructions,
  normalizeInstructionTextForCompare,
} from "@/lib/instruction-text";

export type InstructionScope = Instruction["type"];

const MODEL_FOR_SCOPE: Record<Exclude<InstructionScope, "global">, string> = {
  exam: "App\\Models\\Exam",
  passage: "App\\Models\\Passage",
  group: "App\\Models\\QuestionGroup",
  question: "App\\Models\\Question",
};

/** The backend's context_type for a scope (null for global instructions). */
export function contextTypeFor(scope: InstructionScope): string | null {
  return scope === "global" ? null : MODEL_FOR_SCOPE[scope];
}

function sortByOrder(list: Instruction[]): Instruction[] {
  return [...list].sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0) || a.id - b.id);
}

export interface InstructionListProps {
  scope: InstructionScope;
  /** Required for every scope but global. */
  contextId?: number | null;
  emptyText?: string;
  onChanged?: () => void;
}

/**
 * The instructions attached to one exam, passage, question or group (or the
 * global ones): add, edit in place, reorder and delete.
 */
export function InstructionList({ scope, contextId, emptyText, onChanged }: InstructionListProps) {
  const [items, setItems] = useState<Instruction[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<number | "new" | null>(null);
  const [draft, setDraft] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editText, setEditText] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const ready = scope === "global" || !!contextId;

  const load = useCallback(async () => {
    if (!ready) {
      setItems([]);
      return;
    }
    try {
      setLoading(true);
      const data =
        scope === "global"
          ? await instructionApi.getByType("global")
          : await instructionApi.getAll(contextTypeFor(scope) as string, contextId as number);
      const sorted = sortByOrder(Array.isArray(data) ? data : []);
      const cleaned = dedupeInstructions(sorted);
      setItems(cleaned.items);

      // Old imports stored the same instruction many times. Remove the
      // duplicate rows and save the cleaned text so every screen reads one copy.
      const writes = [
        ...cleaned.changed
          .filter((item) => item.id)
          .map((item) => instructionApi.update(item.id, { content: item.content }).catch(() => undefined)),
        ...cleaned.duplicates
          .filter((item) => item.id)
          .map((item) => instructionApi.delete(item.id).catch(() => undefined)),
      ];
      if (writes.length > 0) {
        await Promise.allSettled(writes);
        onChanged?.();
      }
    } catch (err) {
      console.error("Failed to load instructions", err);
      toast.error("Instructions couldn't be loaded.");
    } finally {
      setLoading(false);
    }
  }, [scope, contextId, ready]);

  useEffect(() => {
    load();
  }, [load]);

  const add = async () => {
    const content = dedupeInstructionContent(draft).trim();
    if (!content || !ready) return;
    if (items.some((item) => normalizeInstructionTextForCompare(item.content) === normalizeInstructionTextForCompare(content))) {
      toast.info("This instruction already exists.");
      setDraft("");
      return;
    }
    try {
      setBusyId("new");
      const created = await instructionApi.create({
        content,
        type: scope,
        context_type: contextTypeFor(scope),
        context_id: scope === "global" ? null : (contextId as number),
        order_index: items.length ? Math.max(...items.map((i) => i.order_index ?? 0)) + 1 : 0,
        is_active: true,
      });
      setDraft("");
      if (created && typeof created === "object" && "id" in created) {
        setItems((list) => sortByOrder([...list, created as Instruction]));
      } else {
        await load();
      }
      onChanged?.();
    } catch (err: any) {
      toast.error(err?.message || "The instruction wasn't added.");
    } finally {
      setBusyId(null);
    }
  };

  const saveEdit = async (item: Instruction) => {
    const content = dedupeInstructionContent(editText).trim();
    if (!content) return;
    if (items.some((other) => other.id !== item.id && normalizeInstructionTextForCompare(other.content) === normalizeInstructionTextForCompare(content))) {
      toast.info("An instruction with this text already exists.");
      return;
    }
    try {
      setBusyId(item.id);
      await instructionApi.update(item.id, { content });
      setItems((list) => list.map((i) => (i.id === item.id ? { ...i, content } : i)));
      setEditingId(null);
      onChanged?.();
    } catch (err: any) {
      toast.error(err?.message || "The instruction wasn't updated.");
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (item: Instruction) => {
    try {
      setBusyId(item.id);
      await instructionApi.delete(item.id);
      setItems((list) => list.filter((i) => i.id !== item.id));
      setConfirmDeleteId(null);
      onChanged?.();
    } catch (err: any) {
      toast.error(err?.message || "The instruction wasn't deleted.");
    } finally {
      setBusyId(null);
    }
  };

  const move = async (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const reordered = [...items];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    const withOrder = reordered.map((i, n) => ({ ...i, order_index: n }));
    const changed = withOrder.filter((i) => items.find((o) => o.id === i.id)?.order_index !== i.order_index);
    const previous = items;
    setItems(withOrder);
    try {
      setBusyId(withOrder[target].id);
      await Promise.all(changed.map((i) => instructionApi.update(i.id, { order_index: i.order_index })));
      onChanged?.();
    } catch (err: any) {
      setItems(previous);
      toast.error(err?.message || "The new order wasn't saved.");
    } finally {
      setBusyId(null);
    }
  };

  if (!ready) {
    return <p className="text-sm text-slate-500">{emptyText || "Nothing to attach instructions to yet."}</p>;
  }

  return (
    <div className="space-y-3">
      {loading ? (
        <p className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading instructions…
        </p>
      ) : items.length === 0 ? (
        <p className="text-sm text-slate-500">No instructions yet.</p>
      ) : (
        <ol className="space-y-2">
          {items.map((item, idx) => (
            <li key={item.id} className="rounded-lg border border-slate-200 bg-white p-2.5">
              {editingId === item.id ? (
                <div className="space-y-2">
                  <RichContentEditor value={editText} onChange={setEditText} minHeight={100} placeholder="Edit instruction. Use Image URL to add an illustration." />
                  <div className="flex justify-end gap-1">
                    <Button type="button" variant="ghost" size="sm" onClick={() => setEditingId(null)}>
                      <X className="mr-1 h-3.5 w-3.5" /> Cancel
                    </Button>
                    <Button type="button" size="sm" onClick={() => saveEdit(item)} disabled={!editText.trim() || busyId === item.id}>
                      {busyId === item.id ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Check className="mr-1 h-3.5 w-3.5" />}
                      Save
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-2">
                  <span className="mt-0.5 w-5 flex-shrink-0 text-right text-xs font-semibold text-slate-400">{idx + 1}.</span>
                  <RichMathContent className="flex-1 text-sm text-slate-800">{item.content}</RichMathContent>
                  {confirmDeleteId === item.id ? (
                    <div className="flex items-center gap-1">
                      <span className="text-xs text-red-600">Delete?</span>
                      <Button type="button" variant="destructive" size="sm" className="h-7" onClick={() => remove(item)} disabled={busyId === item.id}>
                        {busyId === item.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Delete"}
                      </Button>
                      <Button type="button" variant="ghost" size="sm" className="h-7" onClick={() => setConfirmDeleteId(null)}>
                        Keep
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center">
                      <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => move(idx, -1)} disabled={idx === 0 || busyId !== null} aria-label="Move instruction up">
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => move(idx, 1)} disabled={idx === items.length - 1 || busyId !== null} aria-label="Move instruction down">
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => {
                          setEditingId(item.id);
                          setEditText(item.content);
                        }}
                        aria-label="Edit instruction"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        onClick={() => setConfirmDeleteId(item.id)}
                        aria-label="Delete instruction"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </li>
          ))}
        </ol>
      )}

      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <RichContentEditor value={draft} onChange={setDraft} minHeight={100} placeholder="Write an instruction. Use Image URL to add an illustration." />
        </div>
        <Button type="button" onClick={add} disabled={!draft.trim() || busyId === "new"} className="bg-[#594fb6] hover:bg-[#4a41a0]">
          {busyId === "new" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          <span className="ml-1">Add</span>
        </Button>
      </div>
    </div>
  );
}

/**
 * Instructions for a question that isn't saved yet. They are kept here and
 * attached to the question when it is saved.
 */
export function PendingInstructionList({ items, onChange }: { items: string[]; onChange: (items: string[]) => void }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const text = dedupeInstructionContent(draft).trim();
    if (!text) return;
    if (items.some((item) => normalizeInstructionTextForCompare(item) === normalizeInstructionTextForCompare(text))) {
      toast.info("This instruction already exists.");
      setDraft("");
      return;
    }
    onChange([...items, text]);
    setDraft("");
  };
  return (
    <div className="space-y-3">
      {items.length > 0 && (
        <ol className="space-y-2">
          {items.map((text, idx) => (
            <li key={`${idx}-${text.slice(0, 12)}`} className="flex items-start gap-2 rounded-lg border border-dashed border-slate-300 bg-white p-2.5">
              <span className="mt-0.5 w-5 flex-shrink-0 text-right text-xs font-semibold text-slate-400">{idx + 1}.</span>
              <RichMathContent className="flex-1 text-sm text-slate-800">{text}</RichMathContent>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-slate-400 hover:bg-red-50 hover:text-red-600"
                onClick={() => onChange(items.filter((_, i) => i !== idx))}
                aria-label="Remove instruction"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </li>
          ))}
        </ol>
      )}
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <RichContentEditor value={draft} onChange={setDraft} minHeight={100} placeholder="Write an instruction for this question. Use Image URL to add an illustration." />
        </div>
        <Button type="button" variant="outline" onClick={add} disabled={!draft.trim()}>
          <Plus className="mr-1 h-4 w-4" /> Add
        </Button>
      </div>
      <p className="text-xs text-slate-500">These are saved with the question.</p>
    </div>
  );
}
