"use client";

import { memo } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { LucideIcon, TrendingUp, TrendingDown, Minus } from "lucide-react";

interface StatsCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  change?: number;
  changeLabel?: string;
  icon: LucideIcon;
  gradient?: string;
  className?: string;
}

export const StatsCard = memo(function StatsCard({
  title,
  value,
  subtitle,
  change,
  changeLabel = "vs last month",
  icon: Icon,
  gradient = "from-indigo-500 to-violet-500",
  className,
}: StatsCardProps) {
  const isPositive = change !== undefined && change > 0;
  const isNegative = change !== undefined && change < 0;

  return (
    <Card className={cn("relative overflow-hidden border-0 bg-white shadow-lg shadow-slate-200/50 group hover:shadow-xl hover:shadow-slate-300/40 transition-all duration-500", className)}>
      {/* Gradient accent bar */}
      <div className={cn("absolute top-0 left-0 right-0 h-1 bg-gradient-to-r", gradient)} />

      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{title}</p>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-extrabold text-slate-900 tracking-tight">{value}</span>
              {subtitle && <span className="text-xs text-slate-400 font-medium">{subtitle}</span>}
            </div>
            {change !== undefined && (
              <div className="flex items-center gap-2 pt-1">
                <div
                  className={cn(
                    "flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-semibold",
                    isPositive && "bg-emerald-50 text-emerald-600",
                    isNegative && "bg-red-50 text-red-500",
                    !isPositive && !isNegative && "bg-slate-50 text-slate-400"
                  )}
                >
                  {isPositive ? <TrendingUp className="h-3 w-3" /> : isNegative ? <TrendingDown className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                  {isPositive && "+"}{change}%
                </div>
                <span className="text-[10px] text-slate-400">{changeLabel}</span>
              </div>
            )}
          </div>

          <div className={cn(
            "flex h-11 w-11 items-center justify-center rounded-xl shadow-sm transition-all duration-300 group-hover:scale-110 group-hover:shadow-md bg-gradient-to-br",
            gradient
          )}>
            <Icon className="h-5 w-5 text-white" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
});
