"use client";

import React from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Copy, Trash2, ArrowRight, CopyPlus } from "lucide-react";

interface DuplicateCardProps {
  existing: { question: string; answer: string };
  uploaded: { question: string; answer: string };
  similarity: number;
  onSkip: () => void;
  onReplace: () => void;
  onKeepBoth: () => void;
}

export function DuplicateCard({ existing, uploaded, similarity, onSkip, onReplace, onKeepBoth }: DuplicateCardProps) {
  return (
    <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 overflow-hidden">
      <div className="p-4 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Copy className="h-4 w-4 text-amber-500" />
          <span className="text-sm font-semibold text-slate-900">Duplicate Detected</span>
        </div>
        <Badge variant="secondary" className="text-xs font-mono bg-amber-50 text-amber-700 border-amber-200">
          {similarity}% Similar
        </Badge>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 divide-x divide-slate-100">
        <div className="p-4 space-y-2 bg-slate-50/50">
          <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Existing Question</p>
          <p className="text-xs text-slate-700">{existing.question}</p>
          <div className="pt-1">
            <span className="text-[10px] font-medium text-slate-400">Answer:</span>
            <p className="text-xs text-slate-600 mt-0.5">{existing.answer}</p>
          </div>
        </div>
        <div className="p-4 space-y-2 bg-white">
          <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Uploaded Question</p>
          <p className="text-xs text-slate-700">{uploaded.question}</p>
          <div className="pt-1">
            <span className="text-[10px] font-medium text-slate-400">Answer:</span>
            <p className="text-xs text-slate-600 mt-0.5">{uploaded.answer}</p>
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 p-3 border-t border-slate-100 bg-slate-50/50">
        <Button variant="outline" size="sm" className="h-8 text-xs" onClick={onSkip}>
          <Trash2 className="h-3 w-3 mr-1" /> Skip
        </Button>
        <Button variant="outline" size="sm" className="h-8 text-xs" onClick={onReplace}>
          <ArrowRight className="h-3 w-3 mr-1" /> Replace
        </Button>
        <Button variant="outline" size="sm" className="h-8 text-xs ml-auto" onClick={onKeepBoth}>
          <CopyPlus className="h-3 w-3 mr-1" /> Keep Both
        </Button>
      </div>
    </Card>
  );
}
