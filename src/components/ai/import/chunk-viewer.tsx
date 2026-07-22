"use client";

import React, { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ChevronDown, ChevronRight, CheckCircle2, Loader2, XCircle, Clock, FileText, Code, ShieldCheck } from "lucide-react";
import type { ChunkInfo } from "./types";

const STATUS_CONFIG: Record<string, { label: string; icon: any; color: string }> = {
  waiting: { label: "Waiting", icon: Clock, color: "text-slate-400 border-slate-200" },
  processing: { label: "Processing", icon: Loader2, color: "text-primary border-primary/30 bg-primary/5" },
  completed: { label: "Completed", icon: CheckCircle2, color: "text-emerald-600 border-emerald-200 bg-emerald-50" },
  error: { label: "Error", icon: XCircle, color: "text-red-600 border-red-200 bg-red-50" },
};

interface ChunkViewerProps {
  chunks: ChunkInfo[];
  onChunkClick?: (chunk: ChunkInfo) => void;
}

export function ChunkViewer({ chunks, onChunkClick }: ChunkViewerProps) {
  const [expandedId, setExpandedId] = useState<string | number | null>(null);

  const activeChunk = chunks.find((c) => c.status === "processing");
  const completedCount = chunks.filter((c) => c.status === "completed").length;

  return (
    <Card className="border-0 bg-white shadow-lg shadow-slate-200/50">
      <div className="p-4 border-b border-slate-100 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900">Processing Chunks</h3>
        <span className="text-xs text-slate-500">
          {completedCount} / {chunks.length} completed
        </span>
      </div>
      <div className="divide-y divide-slate-50 max-h-[500px] overflow-y-auto">
        {chunks.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-8">No chunks yet.</p>
        ) : (
          chunks.map((chunk) => {
            const cfg = STATUS_CONFIG[chunk.status] || STATUS_CONFIG.waiting;
            const Icon = cfg.icon;
            const isExpanded = expandedId === chunk.id;
            const isActive = chunk.status === "processing";

            return (
              <div key={chunk.id}>
                <button
                  type="button"
                  onClick={() => {
                    setExpandedId(isExpanded ? null : chunk.id);
                    onChunkClick?.(chunk);
                  }}
                  className={cn(
                    "w-full flex items-center justify-between p-4 text-left transition-colors hover:bg-slate-50",
                    isActive && "ai-shimmer"
                  )}
                >
                  <div className="flex items-center gap-3">
                    {isExpanded ? (
                      <ChevronDown className="h-4 w-4 text-slate-400" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-slate-400" />
                    )}
                    <span className={cn(
                      "h-7 w-7 rounded-lg flex items-center justify-center text-xs font-bold",
                      isActive ? "bg-primary/10 text-primary" : "bg-slate-100 text-slate-500"
                    )}>
                      {chunk.number}
                    </span>
                    <div>
                      <p className={cn("text-sm font-medium", isActive ? "text-primary" : "text-slate-700")}>
                        Chunk {chunk.number}
                      </p>
                      {chunk.text && (
                        <p className="text-xs text-slate-400 mt-0.5 truncate max-w-[200px] md:max-w-[300px]">
                          {chunk.text.substring(0, 80)}...
                        </p>
                      )}
                    </div>
                  </div>
                  <Badge variant="outline" className={cn("text-[11px] gap-1", cfg.color)}>
                    <Icon className={cn("h-3 w-3", chunk.status === "processing" && "animate-spin")} />
                    {cfg.label}
                  </Badge>
                </button>

                {isExpanded && (
                  <div className="px-4 pb-4 space-y-3 ai-scale-in">
                    {chunk.text && (
                      <div className="rounded-lg bg-slate-50 p-3">
                        <div className="flex items-center gap-1.5 mb-2">
                          <FileText className="h-3.5 w-3.5 text-slate-400" />
                          <span className="text-[11px] font-medium text-slate-500">Extracted Text</span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed max-h-[120px] overflow-y-auto">
                          {chunk.text}
                        </p>
                      </div>
                    )}
                    {chunk.ai_json && (
                      <div className="rounded-lg bg-slate-50 p-3">
                        <div className="flex items-center gap-1.5 mb-2">
                          <Code className="h-3.5 w-3.5 text-slate-400" />
                          <span className="text-[11px] font-medium text-slate-500">AI JSON Response</span>
                        </div>
                        <pre className="text-xs text-slate-600 max-h-[120px] overflow-y-auto font-mono">
                          {chunk.ai_json}
                        </pre>
                      </div>
                    )}
                    {chunk.validation_result && (
                      <div className="rounded-lg bg-slate-50 p-3">
                        <div className="flex items-center gap-1.5 mb-2">
                          <ShieldCheck className="h-3.5 w-3.5 text-slate-400" />
                          <span className="text-[11px] font-medium text-slate-500">Validation Result</span>
                        </div>
                        <p className="text-xs text-slate-600">{chunk.validation_result}</p>
                      </div>
                    )}
                    {chunk.questions && chunk.questions.length > 0 && (
                      <div className="rounded-lg bg-slate-50 p-3">
                        <span className="text-[11px] font-medium text-slate-500">
                          {chunk.questions.length} Questions
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </Card>
  );
}
