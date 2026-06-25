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
  gradient?: string; // Will apply to the top-right brand accent triangle
  className?: string;
}

export const StatsCard = memo(function StatsCard({
  title,
  value,
  subtitle,
  change,
  changeLabel,
  icon: Icon,
  gradient = "from-indigo-500 to-violet-500",
  className,
}: StatsCardProps) {
  const isPositive = change !== undefined && change > 0;
  const isNegative = change !== undefined && change < 0;

  return (
    <Card 
      className={cn(
        "relative overflow-hidden border border-slate-200 bg-white shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 group", 
        className
      )}
    >
      {/* Soft brand gradient triangle accent in top right corner */}
     {/* Soft brand gradient triangle accent in top right corner */}
<div 
  className={cn(
    "absolute top-0 right-0 w-10 h-10 bg-gradient-to-br opacity-30 pointer-events-none", 
    gradient
  )}
  style={{
    background: `linear-gradient(to bottom right, var(--tw-gradient-stops))`,
    clipPath: "polygon(0 0, 100% 0, 100% 100%)"
  }}
/>
      
      {/* Large background icon - beautifully clipped inside the card boundaries */}
      <div className="absolute -bottom-6 -right-6 opacity-[0.06] transition-all duration-300 group-hover:opacity-[0.10] group-hover:scale-105 pointer-events-none">
        <Icon className="h-32 w-32 text-slate-900" />
      </div>

      <CardContent className="p-5 relative z-10">
        <div className="flex items-start justify-between">
          <div className="space-y-2 flex-1">
            {/* Slightly increased label size */}
            <p className="text-xs font-semibold text-slate-500 tracking-wider uppercase">{title}</p>
            
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-bold text-slate-900 tracking-tight">{value}</span>
              {subtitle && <span className="text-xs text-slate-400 font-medium">{subtitle}</span>}
            </div>

            {change !== undefined && (
              <div className="flex items-center gap-2 pt-1">
                <div
                  className={cn(
                    "flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold",
                    isPositive && "bg-emerald-50 text-emerald-600",
                    isNegative && "bg-red-50 text-red-600",
                    !isPositive && !isNegative && "bg-slate-50 text-slate-500"
                  )}
                >
                  {isPositive ? <TrendingUp className="h-3 w-3" /> : isNegative ? <TrendingDown className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                  {isPositive && "+"}{change}%
                </div>
                {/* Slightly increased change label size */}
                {changeLabel && <span className="text-[11px] text-slate-400 font-medium">{changeLabel}</span>}
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
});