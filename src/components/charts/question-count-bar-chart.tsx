"use client";

// Lazy-loaded bar chart shared by the admin, teacher, and encoder exam list
// pages. recharts (~500KB) lives in this separate chunk — it only loads when
// the chart actually renders, so it is not part of the page's initial bundle.

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { Card, CardContent } from "@/components/ui/card";
import { BarChart3 } from "lucide-react";
import type { ReactNode } from "react";
import type { QuestionCountBucket } from "@/lib/exam-count-buckets";

interface QuestionCountBarChartProps {
  buckets: QuestionCountBucket[];
  activeTab: string;
  /** Number of exams with an unknown question count (not in any bucket). */
  unknownCount?: number;
  onSelectBucket?: (tabValue: string) => void;
  /** Optional action rendered in the card header (e.g. "Jump to largest gap"). */
  actions?: ReactNode;
}

export function QuestionCountBarChart({
  buckets,
  activeTab,
  unknownCount = 0,
  onSelectBucket,
  actions,
}: QuestionCountBarChartProps) {
  const total = buckets.reduce((sum, b) => sum + b.count, 0);
  const maxCount = Math.max(1, ...buckets.map((b) => b.count));
  // A little headroom above the tallest bar keeps the top label visible.
  const yDomain = [0, Math.ceil(maxCount * 1.15) || 1];

  const data = buckets.map((b) => ({
    ...b,
    // Highlight whichever bucket matches the active tab.
    isActive: b.tabValue === activeTab,
  }));

  return (
    <Card className="bg-white rounded-lg border border-slate-200 shadow-sm">
      <CardContent className="p-3 sm:p-4">
        <div className="flex items-start justify-between gap-3 mb-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
              <BarChart3 className="h-4 w-4 text-[#594fb6]" />
              Exams by Question Count
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {total.toLocaleString()} exams · click a bar to filter
              {unknownCount > 0 && (
                <span className="text-slate-400">
                  {" · "}{unknownCount.toLocaleString()} with unknown count
                </span>
              )}
            </p>
          </div>
          {actions && <div className="shrink-0">{actions}</div>}
        </div>
        <div className="h-[180px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 10, right: 4, bottom: 0, left: -18 }}
              barCategoryGap="25%"
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 10, fill: "#64748b" }}
                tickLine={false}
                axisLine={{ stroke: "#e2e8f0" }}
                interval={0}
              />
              <YAxis
                allowDecimals={false}
                domain={yDomain}
                tick={{ fontSize: 10, fill: "#94a3b8" }}
                tickLine={false}
                axisLine={false}
                width={36}
              />
              <Tooltip
                cursor={{ fill: "rgba(89, 79, 182, 0.05)" }}
                contentStyle={{
                  borderRadius: 12,
                  border: "1px solid #e2e8f0",
                  fontSize: 12,
                  boxShadow: "0 8px 24px rgba(15, 23, 42, 0.08)",
                }}
                formatter={(value: any, _name: any, props: any) => [
                  <span key="count" className="font-semibold text-slate-900">
                    {Number(value).toLocaleString()} exam{Number(value) === 1 ? "" : "s"}
                  </span>,
                  props.payload?.label,
                ]}
              />
              <Bar
                dataKey="count"
                radius={[6, 6, 2, 2]}
                onClick={(entry: any) => {
                  if (onSelectBucket && entry?.tabValue) onSelectBucket(entry.tabValue);
                }}
                className={onSelectBucket ? "cursor-pointer" : undefined}
              >
                {data.map((b) => (
                  <Cell
                    key={b.tabValue}
                    fill={b.isActive ? b.color : `${b.color}66`}
                    stroke={b.isActive ? b.color : "transparent"}
                    strokeWidth={1}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
