"use client";

import React from "react";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { FileText, Layers, Activity, Timer, Clock } from "lucide-react";

interface ProcessingCardProps {
  filename: string;
  totalPages: number;
  totalChunks: number;
  currentChunk: number;
  progress: number;
  elapsedTime: number;
  estimatedRemaining: number;
}

export function ProcessingCard({
  filename,
  totalPages,
  totalChunks,
  currentChunk,
  progress,
  elapsedTime,
  estimatedRemaining,
}: ProcessingCardProps) {
  return (
    <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 overflow-hidden">
      <div className="p-5 border-b border-slate-100">
        <h3 className="text-sm font-semibold text-slate-900 truncate">{filename}</h3>
      </div>
      <div className="p-5 space-y-5">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[
            { icon: FileText, label: "Pages", value: totalPages },
            { icon: Layers, label: "Chunks", value: totalChunks },
            { icon: Activity, label: "Current Chunk", value: currentChunk },
            { icon: Timer, label: "Elapsed", value: `${elapsedTime}s` },
            { icon: Clock, label: "Remaining", value: `${estimatedRemaining}s` },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="text-center">
              <div className="flex justify-center mb-1">
                <Icon className="h-4 w-4 text-slate-400" />
              </div>
              <p className="text-lg font-bold text-slate-900">{value}</p>
              <p className="text-[10px] text-slate-500">{label}</p>
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">Processing Progress</span>
            <span className="font-semibold text-primary">{progress}%</span>
          </div>
          <div className="relative">
            <Progress
              value={progress}
              className="h-3 rounded-full bg-slate-100"
            />
            <div
              className={cn(
                "absolute inset-0 h-3 rounded-full ai-progress-glow",
                progress > 0 && progress < 100 ? "opacity-50" : "opacity-0"
              )}
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400 text-right">
            Processing Chunk {currentChunk} / {totalChunks}
          </p>
        </div>
      </div>
    </Card>
  );
}
