"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { AlertTriangle, CheckCircle, Info, XCircle } from "lucide-react";

interface ValidationBadgeProps {
  type: string;
  message: string;
  severity: "low" | "medium" | "high";
  autoFix?: boolean;
}

const SEVERITY_CONFIG = {
  low: { icon: Info, color: "text-blue-600 bg-blue-50 border-blue-200" },
  medium: { icon: AlertTriangle, color: "text-amber-600 bg-amber-50 border-amber-200" },
  high: { icon: XCircle, color: "text-red-600 bg-red-50 border-red-200" },
};

export function ValidationBadge({ type, message, severity, autoFix }: ValidationBadgeProps) {
  const cfg = SEVERITY_CONFIG[severity];
  const Icon = cfg.icon;

  return (
    <div className={cn("flex items-start gap-2.5 p-3 rounded-xl border text-xs", cfg.color)}>
      <Icon className="h-4 w-4 mt-0.5 shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="font-medium">{type}</p>
        <p className="opacity-80 mt-0.5">{message}</p>
      </div>
      {autoFix && (
        <span className="shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded bg-white/60">
          Auto-fixed
        </span>
      )}
    </div>
  );
}
