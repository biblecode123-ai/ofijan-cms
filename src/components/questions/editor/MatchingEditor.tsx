"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Plus, Trash2, MessageSquareText } from "lucide-react";
import { MathTextarea } from "./MathTextarea";
import {
  newKey,
  optionLetter,
  type MatchingChoice,
  type MatchingFormat,
  type MatchingItem,
} from "@/lib/question-editor/model";

const MAX_ROWS = 26;

export interface MatchingEditorProps {
  items: MatchingItem[];
  choices: MatchingChoice[];
  format: MatchingFormat;
  onChange: (next: { items?: MatchingItem[]; choices?: MatchingChoice[]; format?: MatchingFormat }) => void;
  /** Editing a saved question: the format is fixed, and a per-item question has exactly one item. */
  isEdit?: boolean;
  invalidItems?: boolean;
  invalidChoices?: boolean;
  invalidAnswers?: boolean;
}

/**
 * Matching: Column A items are matched to Column B options. Options are
 * lettered by position, so removing one never leaves a gap or a duplicate
 * letter, and an item's answer follows its option when options move.
 */
export function MatchingEditor({
  items,
  choices,
  format,
  onChange,
  isEdit,
  invalidItems,
  invalidChoices,
  invalidAnswers,
}: MatchingEditorProps) {
  const [openExplanations, setOpenExplanations] = useState<Record<string, boolean>>({});
  const singleItem = isEdit && format === "per_item";

  const updateItem = (key: string, patch: Partial<MatchingItem>) =>
    onChange({ items: items.map((i) => (i.key === key ? { ...i, ...patch } : i)) });
  const updateChoice = (key: string, text: string) =>
    onChange({ choices: choices.map((c) => (c.key === key ? { ...c, text } : c)) });
  const removeChoice = (key: string) => {
    if (choices.length <= 2) return;
    onChange({
      choices: choices.filter((c) => c.key !== key),
      items: items.map((i) => (i.answerKey === key ? { ...i, answerKey: null } : i)),
    });
  };
  const removeItem = (key: string) => {
    if (items.length <= 1) return;
    onChange({ items: items.filter((i) => i.key !== key) });
  };

  return (
    <div className="space-y-4">
      {!isEdit && (
        <fieldset className="space-y-2">
          <legend className="mb-1 text-xs font-medium text-slate-600">How students answer</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                ["per_item", "One question per item", "Each Column A item becomes its own question with all the options. Best for printed-style matching."],
                ["pairs", "One question with all pairs", "Saved as a single question that holds every pair."],
              ] as Array<[MatchingFormat, string, string]>
            ).map(([value, label, hint]) => (
              <label
                key={value}
                className={cn(
                  "flex cursor-pointer gap-2 rounded-lg border p-3 text-sm",
                  format === value ? "border-[#594fb6] bg-[#594fb6]/5" : "border-slate-200 bg-white hover:bg-slate-50",
                )}
              >
                <input
                  type="radio"
                  name="matching-format"
                  value={value}
                  checked={format === value}
                  onChange={() => onChange({ format: value })}
                  className="mt-0.5 accent-[#594fb6]"
                />
                <span>
                  <span className="block font-medium text-slate-800">{label}</span>
                  <span className="block text-xs text-slate-500">{hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-label="Column A items" className="space-y-2">
          <h4 className="text-sm font-semibold text-slate-800">
            Column A <span className="font-normal text-slate-500">· {singleItem ? "item" : "items to match"}</span>
          </h4>
          <ol className="space-y-2">
            {items.map((item, idx) => {
              const answerMissing = invalidAnswers && item.text.trim() && !choices.some((c) => c.key === item.answerKey && c.text.trim());
              return (
                <li key={item.key} className="rounded-xl border border-slate-200 bg-white p-2">
                  <div className="flex items-start gap-2">
                    <span className="mt-2 w-5 flex-shrink-0 text-right text-xs font-semibold text-slate-400">{idx + 1}.</span>
                    <MathTextarea
                      singleLine
                      compactToolbar
                      value={item.text}
                      onChange={(text) => updateItem(item.key, { text })}
                      placeholder={`Item ${idx + 1}`}
                      ariaLabel={`Column A item ${idx + 1}`}
                      invalid={invalidItems && !items.some((i) => i.text.trim())}
                      className="flex-1"
                    />
                    <select
                      aria-label={`Matching option for item ${idx + 1}`}
                      value={item.answerKey ?? ""}
                      onChange={(e) => updateItem(item.key, { answerKey: e.target.value || null })}
                      className={cn(
                        "h-10 w-20 flex-shrink-0 rounded-md border bg-white px-2 text-sm",
                        answerMissing ? "border-red-400" : "border-slate-200",
                      )}
                    >
                      <option value="">—</option>
                      {choices.map((c, ci) => (
                        <option key={c.key} value={c.key} disabled={!c.text.trim()}>
                          {optionLetter(ci)}
                        </option>
                      ))}
                    </select>
                    {format === "per_item" && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className={cn("mt-0.5 h-9 w-9", item.explanation.trim() ? "text-[#594fb6]" : "text-slate-400")}
                        onClick={() => setOpenExplanations((s) => ({ ...s, [item.key]: !s[item.key] }))}
                        aria-label={`Explanation for item ${idx + 1}`}
                        aria-expanded={!!openExplanations[item.key]}
                      >
                        <MessageSquareText className="h-4 w-4" />
                      </Button>
                    )}
                    {!singleItem && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="mt-0.5 h-9 w-9 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        onClick={() => removeItem(item.key)}
                        disabled={items.length <= 1}
                        aria-label={`Remove item ${idx + 1}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  {format === "per_item" && openExplanations[item.key] && (
                    <Input
                      value={item.explanation}
                      onChange={(e) => updateItem(item.key, { explanation: e.target.value })}
                      placeholder="Explanation for this item (optional)"
                      aria-label={`Explanation text for item ${idx + 1}`}
                      className="ml-7 mt-2 w-[calc(100%-1.75rem)] text-sm"
                    />
                  )}
                </li>
              );
            })}
          </ol>
          {!singleItem && items.length < MAX_ROWS && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="border-dashed text-slate-600"
              onClick={() => onChange({ items: [...items, { key: newKey("item"), text: "", answerKey: null, explanation: "" }] })}
            >
              <Plus className="mr-1 h-4 w-4" /> Add item
            </Button>
          )}
        </section>

        <section aria-label="Column B options" className="space-y-2">
          <h4 className="text-sm font-semibold text-slate-800">
            Column B <span className="font-normal text-slate-500">· options</span>
          </h4>
          <ul className="space-y-2">
            {choices.map((c, ci) => (
              <li key={c.key} className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-2">
                <span className="mt-1.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">
                  {optionLetter(ci)}
                </span>
                <MathTextarea
                  singleLine
                  compactToolbar
                  value={c.text}
                  onChange={(text) => updateChoice(c.key, text)}
                  placeholder={`Option ${optionLetter(ci)}`}
                  ariaLabel={`Column B option ${optionLetter(ci)}`}
                  invalid={invalidChoices && !c.text.trim()}
                  className="flex-1"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="mt-0.5 h-9 w-9 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  onClick={() => removeChoice(c.key)}
                  disabled={choices.length <= 2}
                  aria-label={`Remove option ${optionLetter(ci)}`}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
          {choices.length < MAX_ROWS && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="border-dashed text-slate-600"
              onClick={() => onChange({ choices: [...choices, { key: newKey("choice"), text: "" }] })}
            >
              <Plus className="mr-1 h-4 w-4" /> Add option
            </Button>
          )}
          <p className="text-xs text-slate-500">Options can be used by more than one item, and extra options make guessing harder.</p>
        </section>
      </div>
    </div>
  );
}
