"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { LucideIcon, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { useCounter } from "@/hooks/use-counter";
import { Sparkline } from "./sparkline";

interface AnalyticsCardProps {
  title: string;
  value: number | string;
  subtitle?: string;
  change?: number;
  icon: LucideIcon;
  gradient: string;
  sparklineData?: number[];
  color?: string;
  delay?: number;
}

export function AnalyticsCard({
  title,
  value,
  subtitle,
  change,
  icon: Icon,
  gradient,
  sparklineData,
  color = "#6366f1",
  delay = 0,
}: AnalyticsCardProps) {
  const isPositive = change !== undefined && change > 0;
  const isNegative = change !== undefined && change < 0;
  const numericValue = typeof value === "number" ? value : parseInt(String(value)) || 0;
  const displayValue = typeof value === "string" && isNaN(Number(value)) ? value : useCounter(numericValue, 1200);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: delay * 0.06, duration: 0.5, ease: "easeOut" }}
      whileHover={{ y: -3, transition: { duration: 0.2 } }}
    >
      <Card className="relative overflow-hidden border-0 bg-white/80 backdrop-blur-sm shadow-lg shadow-slate-200/50 group h-full">
        <div className={cn("absolute top-0 left-0 right-0 h-1 bg-gradient-to-r", gradient)} />
        <CardContent className="p-5">
          <div className="flex items-start justify-between mb-2">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">{title}</p>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-extrabold text-slate-900 tracking-tight tabular-nums">
                  {displayValue}
                  {typeof value === "string" && isNaN(Number(value)) ? "" : ""}
                </span>
                {subtitle && <span className="text-[11px] text-slate-400 font-medium">{subtitle}</span>}
              </div>
            </div>
            <motion.div
              className={cn("flex h-10 w-10 items-center justify-center rounded-xl shadow-sm bg-gradient-to-br", gradient)}
              whileHover={{ scale: 1.1, rotate: 3 }}
              transition={{ type: "spring", stiffness: 300 }}
            >
              <Icon className="h-5 w-5 text-white" />
            </motion.div>
          </div>

          <div className="flex items-center gap-3">
            {change !== undefined && (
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
            )}
            {sparklineData && sparklineData.length > 0 && (
              <div className="flex-1 min-w-0">
                <Sparkline data={sparklineData} color={color} height={32} />
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
