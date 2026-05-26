"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "@/lib/charts";
import { cn } from "@/lib/utils";

interface HistogramChartProps {
  title?: string;
  description?: string;
  data: number[];
  bins?: number;
  range?: [number, number];
  color?: string;
  accentColor?: string;
}

export function HistogramChart({
  title = "Score Distribution",
  description = "Frequency of scores across all attempts",
  data,
  bins = 10,
  range = [0, 100],
  color = "#6366f1",
  accentColor = "from-indigo-500 to-violet-500",
}: HistogramChartProps) {
  const histogram = useMemo(() => {
    if (!data || data.length === 0) return [];
    const binWidth = (range[1] - range[0]) / bins;
    const counts = new Array(bins).fill(0);
    data.forEach((v) => {
      if (v < range[0] || v > range[1]) return;
      const idx = Math.min(Math.floor((v - range[0]) / binWidth), bins - 1);
      counts[idx]++;
    });
    return counts.map((count, i) => {
      const low = Math.round(range[0] + i * binWidth);
      const high = Math.round(range[0] + (i + 1) * binWidth);
      return { range: `${low}-${high}%`, count, label: `${low}-${high}` };
    });
  }, [data, bins, range]);

  return (
    <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 overflow-hidden">
      <div className={cn("absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r", accentColor)} />
      <CardHeader className="pb-0 px-6 pt-6">
        <CardTitle className="text-base font-bold text-slate-900">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="px-6 pb-6 pt-4">
        {histogram.length === 0 || data.length === 0 ? (
          <div className="flex h-48 items-center justify-center bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
            <p className="text-sm text-slate-400">No score data available</p>
          </div>
        ) : (
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={histogram} margin={{ top: 5, right: 5, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="label" stroke="#94a3b8" fontSize={9} axisLine={false} tickLine={false} interval={1} />
                <YAxis stroke="#94a3b8" fontSize={11} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px" }}
                  formatter={(value: any, _name: any, props: any) => [`${value} attempts`, props.payload.range]}
                />
                <Bar dataKey="count" radius={[3, 3, 0, 0]}>
                  {histogram.map((_, i) => (
                    <Cell key={i} fill={`hsl(238, ${80 - i * 4}%, ${65 - i * 2}%)`} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
        <div className="flex items-center gap-2 mt-3 text-[10px] text-slate-400">
          <span className="font-semibold">{data.length} total scores</span>
          <span>·</span>
          <span>Mean: {data.length > 0 ? Math.round(data.reduce((a, b) => a + b, 0) / data.length) : 0}%</span>
        </div>
      </CardContent>
    </Card>
  );
}
