"use client";

import React, { memo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  TrendingUp, TrendingDown, Minus, Users, Eye, ThumbsUp, MessageSquare,
  Share2, Star, ShoppingCart,
} from "lucide-react";

const METRIC_ICONS: Record<string, React.ElementType> = {
  followers: Users,
  views: Eye,
  likes: ThumbsUp,
  comments: MessageSquare,
  shares: Share2,
  rating: Star,
  products: ShoppingCart,
  engagement: TrendingUp,
};

const METRIC_COLORS: Record<string, string> = {
  followers: "text-blue-600 bg-blue-50",
  views: "text-purple-600 bg-purple-50",
  likes: "text-pink-600 bg-pink-50",
  comments: "text-cyan-600 bg-cyan-50",
  shares: "text-emerald-600 bg-emerald-50",
  rating: "text-amber-600 bg-amber-50",
  products: "text-violet-600 bg-violet-50",
  engagement: "text-orange-600 bg-orange-50",
};

export interface GrowthMetricItem {
  id: number;
  competitor_id: number;
  metric_type: string;
  source: string;
  current_value: number;
  previous_value: number;
  growth_percentage: number | null;
  absolute_change: number | null;
  period: string;
  period_start: string;
  period_end: string;
  competitor?: { id: number; name: string; slug: string; logo?: string };
}

interface GrowthChartProps {
  metrics: GrowthMetricItem[];
  competitors?: Record<number, string>;
  isLoading?: boolean;
  title?: string;
}

function fmtNum(n: number | null | undefined): string {
  if (n == null) return "—";
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return n.toLocaleString();
}

function fmtPct(n: number | null | undefined): string {
  if (n == null) return "—";
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(1)}%`;
}

export const GrowthChart = memo(function GrowthChart({
  metrics,
  competitors,
  isLoading,
  title = "Growth Metrics",
}: GrowthChartProps) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader><Skeleton className="h-5 w-40" /><Skeleton className="h-3 w-60" /></CardHeader>
        <CardContent className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}
        </CardContent>
      </Card>
    );
  }

  if (!metrics?.length) {
    return (
      <Card>
        <CardHeader><CardTitle className="text-base font-bold">{title}</CardTitle></CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-40 text-slate-400 text-sm">
            No growth data yet. Run the intelligence automation to collect metrics.
          </div>
        </CardContent>
      </Card>
    );
  }

  const sorted = [...metrics].sort((a, b) => {
    const aGrowth = a.growth_percentage ?? 0;
    const bGrowth = b.growth_percentage ?? 0;
    return Math.abs(bGrowth) - Math.abs(aGrowth);
  });

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base font-bold">
          <TrendingUp className="h-4 w-4 text-[#594fb6]" />
          {title}
        </CardTitle>
        <CardDescription>Growth rates by competitor and metric</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2 max-h-[500px] overflow-y-auto">
        {sorted.map((metric) => {
          const Icon = METRIC_ICONS[metric.metric_type] || TrendingUp;
          const colorClass = METRIC_COLORS[metric.metric_type] || "text-slate-600 bg-slate-50";
          const isPositive = (metric.growth_percentage ?? 0) > 0;
          const isNegative = (metric.growth_percentage ?? 0) < 0;
          const competitorName = metric.competitor?.name ||
            (competitors?.[metric.competitor_id]) ||
            `Competitor #${metric.competitor_id}`;

          return (
            <div key={metric.id} className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 hover:bg-slate-100 transition-colors">
              <div className={cn("p-2 rounded-lg shrink-0", colorClass)}>
                <Icon className="h-4 w-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900 truncate">
                    {competitorName}
                  </span>
                  <Badge variant="outline" className="text-[9px] uppercase px-1.5 py-0">
                    {metric.metric_type}
                  </Badge>
                  <span className="text-[9px] text-slate-400">{metric.source}</span>
                </div>
                <div className="flex items-center gap-3 mt-0.5 text-xs text-slate-500">
                  <span>Current: <strong>{fmtNum(metric.current_value)}</strong></span>
                  {metric.absolute_change != null && (
                    <span className={isPositive ? "text-emerald-600" : isNegative ? "text-red-600" : ""}>
                      {isPositive ? "+" : ""}{fmtNum(metric.absolute_change)}
                    </span>
                  )}
                  <span className="text-[9px] text-slate-400">{metric.period}</span>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className={cn(
                  "flex items-center gap-1 text-sm font-bold",
                  isPositive ? "text-emerald-600" : isNegative ? "text-red-600" : "text-slate-500"
                )}>
                  {isPositive ? <TrendingUp className="h-3.5 w-3.5" /> :
                   isNegative ? <TrendingDown className="h-3.5 w-3.5" /> :
                   <Minus className="h-3.5 w-3.5" />}
                  {fmtPct(metric.growth_percentage)}
                </div>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
});

// ─── Growth Summary Card ─────────────────────────────

export function GrowthSummary({ summary }: { summary: {
  total_metrics: number;
  average_growth: number;
  positive_growth_count: number;
  negative_growth_count: number;
} | null }) {
  if (!summary) return null;
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <div className="p-3 rounded-lg bg-slate-50 text-center">
        <p className="text-lg font-extrabold text-slate-900">{summary.total_metrics}</p>
        <p className="text-[10px] text-slate-500 uppercase tracking-wider">Metrics Tracked</p>
      </div>
      <div className="p-3 rounded-lg bg-emerald-50 text-center">
        <p className={cn("text-lg font-extrabold", summary.average_growth >= 0 ? "text-emerald-600" : "text-red-600")}>
          {summary.average_growth >= 0 ? "+" : ""}{summary.average_growth.toFixed(1)}%
        </p>
        <p className="text-[10px] text-slate-500 uppercase tracking-wider">Avg Growth</p>
      </div>
      <div className="p-3 rounded-lg bg-emerald-50 text-center">
        <p className="text-lg font-extrabold text-emerald-600">{summary.positive_growth_count}</p>
        <p className="text-[10px] text-slate-500 uppercase tracking-wider">Growing</p>
      </div>
      <div className="p-3 rounded-lg bg-red-50 text-center">
        <p className="text-lg font-extrabold text-red-600">{summary.negative_growth_count}</p>
        <p className="text-[10px] text-slate-500 uppercase tracking-wider">Declining</p>
      </div>
    </div>
  );
}
