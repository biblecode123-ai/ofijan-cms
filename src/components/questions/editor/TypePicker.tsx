"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { CheckSquare, ToggleLeft, TextCursorInput, Shuffle, PenLine } from "lucide-react";
import { QUESTION_TYPES, type QuestionType } from "@/lib/question-editor/model";

const ICONS: Record<QuestionType, React.ComponentType<{ className?: string }>> = {
  multiple_choice: CheckSquare,
  true_false: ToggleLeft,
  blank: TextCursorInput,
  matching: Shuffle,
  essay: PenLine,
};

export function TypePicker({
  value,
  onChange,
  disabled,
}: {
  value: QuestionType;
  onChange: (type: QuestionType) => void;
  disabled?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label="Question type" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
      {QUESTION_TYPES.map((t) => {
        const Icon = ICONS[t.value];
        const selected = value === t.value;
        return (
          <button
            key={t.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(t.value)}
            className={cn(
              "flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#594fb6]/40",
              selected
                ? "border-[#594fb6] bg-[#594fb6]/5 shadow-sm"
                : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50",
              disabled && "cursor-not-allowed opacity-60",
            )}
          >
            <Icon className={cn("h-4 w-4", selected ? "text-[#594fb6]" : "text-slate-400")} />
            <span className={cn("text-sm font-semibold", selected ? "text-[#594fb6]" : "text-slate-800")}>{t.label}</span>
            <span className="text-xs text-slate-500">{t.hint}</span>
          </button>
        );
      })}
    </div>
  );
}
