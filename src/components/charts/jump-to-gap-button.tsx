"use client";

// "Jump to largest gap" action shared by the admin/teacher/encoder exam lists.
// Picks the most under-built at-risk bucket (No Questions, then Under 10) and
// asks the parent to select it AND scroll the exam table into view so the
// follow-up work (adding questions to thin exams) starts immediately.

import { Button } from "@/components/ui/button";
import { Target } from "lucide-react";
import type { QuestionCountBucket } from "@/lib/exam-count-buckets";

interface JumpToGapButtonProps {
  buckets: QuestionCountBucket[];
  onJump: (tabValue: string) => void;
}

// The most under-built buckets, in severity order.
const AT_RISK_TAB_VALUES = ["0-0", "1-9"];

export function JumpToGapButton({ buckets, onJump }: JumpToGapButtonProps) {
  // Largest gap = the at-risk bucket holding the most exams. Ties are broken
  // by severity order above (No Questions beats Under 10). Computed as a const
  // so TypeScript can narrow it inside the JSX callbacks below.
  const target = (() => {
    let best: QuestionCountBucket | null = null;
    for (const tabValue of AT_RISK_TAB_VALUES) {
      const bucket = buckets.find((b) => b.tabValue === tabValue);
      if (!bucket) continue;
      if (!best || bucket.count > best.count) best = bucket;
    }
    return best;
  })();

  const disabled = !target || target.count === 0;

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={disabled}
      onClick={() => {
        if (target) onJump(target.tabValue);
      }}
      title={
        disabled
          ? "No under-built exams (everything has questions)"
          : `Jump to ${target.label} (${target.count.toLocaleString()} exam${target.count === 1 ? "" : "s"})`
      }
      className="rounded-lg text-xs gap-1.5"
    >
      <Target className="h-3.5 w-3.5" />
      Jump to largest gap
    </Button>
  );
}
