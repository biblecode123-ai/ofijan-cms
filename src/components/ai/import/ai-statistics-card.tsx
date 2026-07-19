"use client";

import React from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  Brain,
  Sparkles,
  CopyCheck,
  AlertTriangle,
  XCircle,
  SkipForward,
  Timer,
  DollarSign,
  FileText,
  LucideIcon,
} from "lucide-react";
import type { AIMetrics } from "./types";

const METRICS_CONFIG: { key: keyof AIMetrics; label: string; icon: LucideIcon; color: string }[] = [
  { key: "questions_found", label: "Questions Found", icon: FileText, color: "text-blue-600 bg-blue-100" },
  { key: "questions_generated", label: "Generated Questions", icon: Sparkles, color: "text-purple-600 bg-purple-100" },
  { key: "duplicates", label: "Duplicates", icon: CopyCheck, color: "text-amber-600 bg-amber-100" },
  { key: "warnings", label: "Warnings", icon: AlertTriangle, color: "text-orange-600 bg-orange-100" },
  { key: "errors", label: "Errors", icon: XCircle, color: "text-red-600 bg-red-100" },
  { key: "skipped_questions", label: "Skipped", icon: SkipForward, color: "text-slate-600 bg-slate-100" },
  { key: "avg_response_time", label: "Avg Response Time", icon: Timer, color: "text-cyan-600 bg-cyan-100" },
  { key: "ai_cost", label: "AI Cost", icon: DollarSign, color: "text-emerald-600 bg-emerald-100" },
];

export function AIStatisticsPanel({ metrics }: { metrics: AIMetrics }) {
  return (
    <Card className="border-0 bg-white shadow-lg shadow-slate-200/50">
      <div className="p-5 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <Brain className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold text-slate-900">AI Statistics</h3>
        </div>
      </div>
      <div className="grid grid-cols-2 divide-x divide-y divide-slate-100">
        {METRICS_CONFIG.map(({ key, label, icon: Icon, color }) => {
          let value: string | number = metrics[key];
          if (key === "avg_response_time") value = `${(value as number).toFixed(1)}s`;
          else if (key === "ai_cost") value = `$${(value as number).toFixed(4)}`;
          else if (key === "tokens_used") value = (value as number).toLocaleString();
          return (
            <div key={key} className="p-4">
              <div className="flex items-center gap-2.5">
                <div className={cn("h-7 w-7 rounded-lg flex items-center justify-center", color)}>
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <div>
                  <p className="text-lg font-bold text-slate-900">{value}</p>
                  <p className="text-[11px] text-slate-500">{label}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
