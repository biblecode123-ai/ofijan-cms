"use client";

// Question-count filter row shared by the teacher and encoder exam lists.
// Options derive from the shared bucket config so the tabs always match the
// chart bars.

import { Button } from "@/components/ui/button";
import { QUESTION_COUNT_BUCKETS } from "@/lib/exam-count-buckets";

export const QUESTION_COUNT_TAB_OPTIONS = [
  { value: "all", label: "All Sizes" },
  ...QUESTION_COUNT_BUCKETS.map((b) => ({ value: b.tabValue, label: b.label })),
];

interface QuestionCountFilterProps {
  value: string;
  onChange: (tabValue: string) => void;
}

export function QuestionCountFilter({ value, onChange }: QuestionCountFilterProps) {
  return (
    <div className="flex flex-wrap gap-2 items-center">
      <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider mr-1">
        Questions:
      </span>
      {QUESTION_COUNT_TAB_OPTIONS.map((opt) => (
        <Button
          key={opt.value}
          variant={value === opt.value ? "default" : "outline"}
          size="sm"
          onClick={() => onChange(opt.value)}
          className="rounded-lg text-xs"
        >
          {opt.label}
        </Button>
      ))}
    </div>
  );
}
