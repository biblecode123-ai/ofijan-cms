"use client";

import React from "react";
import { InstructionList, type InstructionScope } from "@/components/questions/editor/InstructionList";

interface InstructionManagerProps {
  contextType: InstructionScope;
  contextId?: number;
  onUpdate?: () => void;
}

/**
 * Instructions for one exam, passage, group or question, or the global ones.
 * Kept as a thin wrapper so existing pages keep working; the list itself
 * (edit, reorder, delete with a confirm) lives in InstructionList.
 */
export function InstructionManager({ contextType, contextId, onUpdate }: InstructionManagerProps) {
  return (
    <div className="rounded-lg border bg-slate-50/50 p-4">
      <InstructionList
        scope={contextType}
        contextId={contextId}
        onChanged={onUpdate}
        emptyText={contextType === "question" ? "Save the question first to add instructions to it." : undefined}
      />
    </div>
  );
}
