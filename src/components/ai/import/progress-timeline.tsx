"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { CheckCircle2, Circle, Loader2 } from "lucide-react";

interface TimelineStep {
  label: string;
  status: "pending" | "processing" | "completed";
}

interface ProgressTimelineProps {
  steps: TimelineStep[];
}

export function ProgressTimeline({ steps }: ProgressTimelineProps) {
  return (
    <div className="space-y-0">
      {steps.map((step, i) => {
        const isLast = i === steps.length - 1;
        return (
          <div key={step.label} className="flex items-start gap-3">
            <div className="flex flex-col items-center">
              <div className={cn(
                "h-6 w-6 rounded-full flex items-center justify-center",
                step.status === "completed" && "bg-emerald-100",
                step.status === "processing" && "bg-primary/10",
                step.status === "pending" && "bg-slate-100"
              )}>
                {step.status === "completed" ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                ) : step.status === "processing" ? (
                  <Loader2 className="h-3.5 w-3.5 text-primary animate-spin" />
                ) : (
                  <Circle className="h-3.5 w-3.5 text-slate-300" />
                )}
              </div>
              {!isLast && (
                <div className={cn(
                  "w-px h-8",
                  step.status === "completed" ? "bg-emerald-200" : "bg-slate-200"
                )} />
              )}
            </div>
            <div className={cn(
              "pb-6 pt-0.5",
              isLast && "pb-0"
            )}>
              <p className={cn(
                "text-xs font-medium",
                step.status === "completed" && "text-emerald-700",
                step.status === "processing" && "text-primary",
                step.status === "pending" && "text-slate-400"
              )}>
                {step.label}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
