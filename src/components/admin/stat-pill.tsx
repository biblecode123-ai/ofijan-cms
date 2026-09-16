import React from "react";
import { cn } from "@/lib/utils";

interface StatPillProps {
  label: string;
  value: string | number;
  color?: "blue" | "emerald" | "amber" | "violet" | "indigo" | "purple" | "cyan" | "rose";
  className?: string;
}

const BG_MAP: Record<string, string> = {
  blue: "bg-blue-50",
  emerald: "bg-emerald-50",
  amber: "bg-amber-50",
  violet: "bg-violet-50",
  indigo: "bg-indigo-50",
  purple: "bg-purple-50",
  cyan: "bg-cyan-50",
  rose: "bg-rose-50",
};

const TX_MAP: Record<string, string> = {
  blue: "text-blue-700",
  emerald: "text-emerald-700",
  amber: "text-amber-700",
  violet: "text-violet-700",
  indigo: "text-indigo-700",
  purple: "text-purple-700",
  cyan: "text-cyan-700",
  rose: "text-rose-700",
};

export function StatPill({ label, value, color = "blue", className }: StatPillProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 px-3 py-2 rounded-lg",
        BG_MAP[color] || "bg-slate-50",
        className
      )}
    >
      <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </span>
      <span className={cn("text-sm font-extrabold", TX_MAP[color] || "text-slate-900")}>
        {value}
      </span>
    </div>
  );
}
