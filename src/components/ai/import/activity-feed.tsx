"use client";

import React, { useEffect, useRef } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Loader2, CheckCircle2, XCircle, Clock, ArrowRight } from "lucide-react";
import type { ActivityEvent } from "./types";

const STATUS_ICONS = {
  pending: Clock,
  processing: Loader2,
  completed: CheckCircle2,
  error: XCircle,
};

const STATUS_COLORS = {
  pending: "text-slate-400",
  processing: "text-primary",
  completed: "text-emerald-500",
  error: "text-red-500",
};

export function ActivityFeed({ events }: { events: ActivityEvent[] }) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [events]);

  return (
    <Card className="border-0 bg-white shadow-lg shadow-slate-200/50">
      <div className="p-4 border-b border-slate-100">
        <h3 className="text-sm font-semibold text-slate-900">Live Activity</h3>
      </div>
      <div className="max-h-[400px] overflow-y-auto p-4 space-y-1">
        {events.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-8">No activity yet. Start processing to see events.</p>
        ) : (
          events.map((event, i) => {
            const Icon = STATUS_ICONS[event.status];
            const colorClass = STATUS_COLORS[event.status];
            return (
              <div
                key={event.id}
                className={cn(
                  "flex items-start gap-3 py-2.5 ai-slide-up",
                  i === events.length - 1 && "ai-processing-dot"
                )}
                style={{ animationDelay: `${i * 30}ms` }}
              >
                <div className={cn("mt-0.5", colorClass)}>
                  <Icon className={cn("h-4 w-4", event.status === "processing" && "animate-spin")} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-700">{event.message}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {new Date(event.timestamp).toLocaleTimeString()}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>
    </Card>
  );
}
