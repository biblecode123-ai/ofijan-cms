"use client";

import React from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ImportSummaryData } from "./types";
import {
  CheckCircle2,
  XCircle,
  CopyCheck,
  AlertTriangle,
  Timer,
  Layers,
  FileText,
  DollarSign,
  BarChart3,
} from "lucide-react";

interface ImportSummaryProps {
  summary: ImportSummaryData;
  onConfirm: () => void;
  onCancel: () => void;
  importing: boolean;
}

const SUMMARY_CARDS = [
  { key: "questions_found" as const, icon: FileText, label: "Questions Found", color: "text-blue-600 bg-blue-100" },
  { key: "questions_imported" as const, icon: CheckCircle2, label: "Questions Imported", color: "text-emerald-600 bg-emerald-100" },
  { key: "duplicates" as const, icon: CopyCheck, label: "Duplicates", color: "text-amber-600 bg-amber-100" },
  { key: "failed" as const, icon: XCircle, label: "Failed", color: "text-red-600 bg-red-100" },
  { key: "warnings" as const, icon: AlertTriangle, label: "Warnings", color: "text-orange-600 bg-orange-100" },
  { key: "processing_time" as const, icon: Timer, label: "Processing Time", color: "text-cyan-600 bg-cyan-100" },
  { key: "chunks" as const, icon: Layers, label: "Chunks", color: "text-purple-600 bg-purple-100" },
  { key: "pages" as const, icon: FileText, label: "Pages", color: "text-indigo-600 bg-indigo-100" },
  { key: "ai_cost" as const, icon: DollarSign, label: "AI Cost", color: "text-rose-600 bg-rose-100" },
];

function SummaryBar({ data, labelKey, valueKey, color }: { data: { name: string; count: number }[]; labelKey: string; valueKey: string; color: string }) {
  const max = Math.max(...data.map((d) => d.count), 1);
  return (
    <div className="space-y-2">
      {data.map((item) => (
        <div key={item.name} className="flex items-center gap-3">
          <span className="text-xs text-slate-600 w-24 truncate">{item.name}</span>
          <div className="flex-1 h-5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className={cn("h-full rounded-full transition-all duration-700", color)}
              style={{ width: `${(item.count / max) * 100}%` }}
            />
          </div>
          <span className="text-xs font-medium text-slate-700 w-8 text-right">{item.count}</span>
        </div>
      ))}
    </div>
  );
}

export function ImportSummary({ summary, onConfirm, onCancel, importing }: ImportSummaryProps) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        {SUMMARY_CARDS.map(({ key, icon: Icon, label, color }) => (
          <Card key={key} className="border-0 bg-white shadow-lg shadow-slate-200/50">
            <div className="p-4 text-center">
              <div className={cn("h-8 w-8 rounded-lg flex items-center justify-center mx-auto mb-2", color)}>
                <Icon className="h-4 w-4" />
              </div>
              <p className="text-lg font-bold text-slate-900">
                {key === "ai_cost" ? `$${summary[key].toFixed(4)}` : key === "processing_time" ? `${summary[key]}s` : summary[key]}
              </p>
              <p className="text-[10px] text-slate-500">{label}</p>
            </div>
          </Card>
        ))}
      </div>

      {(summary.chapters_distribution.length > 0 ||
        summary.difficulty_distribution.length > 0 ||
        summary.question_types.length > 0 ||
        summary.bloom_levels.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {summary.chapters_distribution.length > 0 && (
            <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 p-5">
              <h4 className="text-xs font-semibold text-slate-900 mb-3 flex items-center gap-1.5">
                <BarChart3 className="h-3.5 w-3.5 text-primary" /> Questions per Chapter
              </h4>
              <SummaryBar data={summary.chapters_distribution} labelKey="name" valueKey="count" color="bg-primary" />
            </Card>
          )}
          {summary.difficulty_distribution.length > 0 && (
            <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 p-5">
              <h4 className="text-xs font-semibold text-slate-900 mb-3 flex items-center gap-1.5">
                <BarChart3 className="h-3.5 w-3.5 text-primary" /> Difficulty Distribution
              </h4>
              <SummaryBar data={summary.difficulty_distribution} labelKey="name" valueKey="count" color="bg-amber-500" />
            </Card>
          )}
          {summary.question_types.length > 0 && (
            <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 p-5">
              <h4 className="text-xs font-semibold text-slate-900 mb-3 flex items-center gap-1.5">
                <BarChart3 className="h-3.5 w-3.5 text-primary" /> Question Types
              </h4>
              <SummaryBar data={summary.question_types} labelKey="name" valueKey="count" color="bg-emerald-500" />
            </Card>
          )}
          {summary.bloom_levels.length > 0 && (
            <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 p-5">
              <h4 className="text-xs font-semibold text-slate-900 mb-3 flex items-center gap-1.5">
                <BarChart3 className="h-3.5 w-3.5 text-primary" /> Bloom's Taxonomy Levels
              </h4>
              <SummaryBar data={summary.bloom_levels} labelKey="name" valueKey="count" color="bg-purple-500" />
            </Card>
          )}
        </div>
      )}

      <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 p-6">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <p className="text-base font-bold text-slate-900">Ready to Import</p>
            <p className="text-xs text-slate-500 mt-1">
              {summary.questions_imported} questions will be imported. {summary.duplicates} duplicates and {summary.warnings} warnings detected.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={onCancel} disabled={importing}>
              Cancel
            </Button>
            <Button size="sm" onClick={onConfirm} disabled={importing}>
              {importing ? "Importing..." : `Import ${summary.questions_found} Questions`}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
