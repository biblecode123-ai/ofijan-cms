"use client";

import React, { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { X, AlertTriangle, CheckCircle2, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { QuestionEditor } from "./question-editor";
import type { ExtractedQuestion } from "./types";

interface QuestionDrawerProps {
  question: ExtractedQuestion | null;
  open: boolean;
  onClose: () => void;
  onSave: (question: ExtractedQuestion) => void;
}

export function QuestionDrawer({ question, open, onClose, onSave }: QuestionDrawerProps) {
  const [edited, setEdited] = React.useState<ExtractedQuestion | null>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (question) setEdited({ ...question });
  }, [question]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (open) {
        document.body.style.overflow = "hidden";
      } else {
        document.body.style.overflow = "";
      }
      return () => { document.body.style.overflow = ""; };
    }
  }, [open]);

  if (!open || !question || !edited) return null;

  return (
    <>
      <div
        className="fixed inset-0 bg-black/30 z-40 drawer-overlay"
        onClick={onClose}
      />
      <div
        ref={drawerRef}
        className={cn(
          "fixed top-0 right-0 h-full w-full max-w-lg bg-white shadow-2xl z-50 flex flex-col",
          "ai-slide-in-right"
        )}
      >
        <div className="flex items-center justify-between p-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-slate-900">Edit Question</h3>
          </div>
          <div className="flex items-center gap-2">
            {question.ai_confidence && (
              <Badge variant="secondary" className="text-[10px]">
                {Math.round(question.ai_confidence * 100)}% confidence
              </Badge>
            )}
            <button
              type="button"
              onClick={onClose}
              className="h-7 w-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <ScrollArea className="flex-1 p-5">
          <QuestionEditor question={edited} onChange={setEdited} />
        </ScrollArea>

        <div className="p-4 border-t border-slate-100 flex items-center justify-between bg-white">
          <div className="flex items-center gap-2">
            {edited.validation_warnings?.length > 0 && (
              <Badge variant="secondary" className="text-[10px] bg-amber-50 text-amber-700 border-amber-200">
                <AlertTriangle className="h-3 w-3 mr-1" />
                {edited.validation_warnings.length} warnings
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="h-8 text-xs" onClick={onClose}>
              Cancel
            </Button>
            <Button size="sm" className="h-8 text-xs" onClick={() => { onSave(edited); onClose(); }}>
              <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Save Changes
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
