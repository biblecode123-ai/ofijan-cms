"use client";

import React from "react";
import type { QuestionQuality } from "@/lib/api";
import { CheckCircle2, XCircle, AlertCircle } from "lucide-react";

interface QuestionQualityPanelProps {
  quality: QuestionQuality | null;
  loading?: boolean;
}

const qualityLabels: Record<string, { label: string; description: string }> = {
  complete: { label: "Complete", description: "Question is complete" },
  incomplete: { label: "Incomplete", description: "Question is incomplete" },
  missing_correct_answer: { label: "Correct Answer Missing", description: "No correct answer assigned" },
  missing_explanation: { label: "Explanation Missing", description: "No explanation provided" },
  missing_topic: { label: "Topic Missing", description: "No topic assigned" },
};

export function QuestionQualityPanel({ quality, loading }: QuestionQualityPanelProps) {
  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 shadow-[0_4px_12px_-2px_rgba(0,0,0,0.08)] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 animate-pulse" />
            <div>
              <div className="h-4 w-28 bg-slate-100 rounded animate-pulse" />
              <div className="h-3 w-20 bg-slate-100 rounded animate-pulse mt-1" />
            </div>
          </div>
        </div>
        <div className="px-5 py-4 space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-2">
              <div className="h-4 w-4 rounded-full bg-slate-100 animate-pulse" />
              <div className="h-3 flex-1 bg-slate-100 rounded animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!quality) {
    return null;
  }

  const isComplete = quality.is_complete;
  const labels = quality.labels || [];

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-[0_4px_12px_-2px_rgba(0,0,0,0.08)] overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${isComplete ? "bg-emerald-100" : "bg-amber-100"}`}>
            {isComplete ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            ) : (
              <AlertCircle className="h-4 w-4 text-amber-600" />
            )}
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">Question Quality</p>
            <p className={`text-[11px] font-medium ${isComplete ? "text-emerald-600" : "text-amber-600"}`}>
              {isComplete ? "Complete" : "Incomplete"}
            </p>
          </div>
        </div>
      </div>
      <div className="px-5 py-4 space-y-2.5">
        {labels.length === 0 && (
          <p className="text-xs text-slate-400">No quality data available</p>
        )}
        {labels.map((item) => {
          const info = qualityLabels[item.type] || { label: item.label, description: item.label };
          const isPositive = item.type === "complete";
          return (
            <div key={item.type} className="flex items-center gap-2">
              {isPositive ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-500 flex-shrink-0" />
              ) : (
                <XCircle className="h-4 w-4 text-red-400 flex-shrink-0" />
              )}
              <span className={`text-xs ${isPositive ? "text-emerald-700" : "text-slate-600"}`}>
                {info.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
