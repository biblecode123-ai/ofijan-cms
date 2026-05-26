"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { LucideIcon, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { useCounter } from "@/hooks/use-counter";

interface KpiCardProps {
  title: string;
  value: number | string;
  icon: LucideIcon;
  gradient: string;
  change?: number;
  delay?: number;
}

export function KpiCard({ title, value, icon: Icon, gradient, change, delay = 0 }: KpiCardProps) {
  const isPositive = change !== undefined && change > 0;
  const isNegative = change !== undefined && change < 0;
  const numericValue = typeof value === "number" ? value : parseInt(String(value)) || 0;
  const displayValue = typeof value === "string" && isNaN(Number(value)) ? value : useCounter(numericValue, 1200);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: delay * 0.06, duration: 0.4, ease: "easeOut" }}
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
    >
      <div className="relative overflow-hidden rounded-2xl bg-white/70 backdrop-blur-xl border border-white/20 shadow-lg shadow-slate-200/50 hover:shadow-xl hover:shadow-slate-300/40 transition-all duration-300 h-full">
        <div className={cn("absolute top-0 left-0 right-0 h-1 bg-gradient-to-r", gradient)} />
        <div className="p-4">
          <div className="flex items-start justify-between mb-3">
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">{title}</p>
            <motion.div
              className={cn("flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br shadow-sm", gradient)}
              whileHover={{ scale: 1.1, rotate: 3 }}
              transition={{ type: "spring", stiffness: 300 }}
            >
              <Icon className="h-4 w-4 text-white" />
            </motion.div>
          </div>
          <div className="flex items-baseline gap-1.5 mb-2">
            <span className="text-2xl font-extrabold text-slate-900 tracking-tight tabular-nums">
              {displayValue}
            </span>
          </div>
          {change !== undefined && (
            <div
              className={cn(
                "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-semibold",
                isPositive && "bg-emerald-50 text-emerald-600",
                isNegative && "bg-red-50 text-red-500",
                !isPositive && !isNegative && "bg-slate-50 text-slate-400"
              )}
            >
              {isPositive ? <TrendingUp className="h-3 w-3" /> : isNegative ? <TrendingDown className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
              {isPositive && "+"}{change}%
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
