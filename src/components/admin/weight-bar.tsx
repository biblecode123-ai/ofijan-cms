import React from "react";
import { cn } from "@/lib/utils";

interface WeightBarProps {
  value: number;
  max?: number;
  color?: string;
  label?: string;
  showPercent?: boolean;
  height?: "sm" | "md" | "lg";
  className?: string;
}

const HEIGHT_MAP = { sm: "h-1.5", md: "h-2", lg: "h-3" };

export function WeightBar({
  value,
  max = 100,
  color = "#6366F1",
  label,
  showPercent = true,
  height = "md",
  className,
}: WeightBarProps) {
  const pct = Math.min((value / max) * 100, 100);

  return (
    <div className={cn("flex items-center gap-2 group", className)}>
      {label && (
        <span className="text-xs text-slate-500 w-16 truncate shrink-0">{label}</span>
      )}
      <div className="flex-1 bg-slate-100 rounded-full overflow-hidden">
        <div
          className={cn("rounded-full transition-all duration-500 ease-out", HEIGHT_MAP[height])}
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
      {showPercent && (
        <span className="text-xs font-bold text-slate-700 w-10 text-right shrink-0">
          {value}%
        </span>
      )}
    </div>
  );
}
