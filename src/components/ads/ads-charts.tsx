"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatNumber } from "@/lib/ads-system/format";

const IMPRESSIONS = "#2563eb";
const CLICKS = "#f59e0b";
const SERVED = "#94a3b8";

export function DailyChart({
  data,
  showServed = false,
  height = 260,
  colors,
}: {
  data: { date: string; served?: number; impressions: number; clicks: number }[];
  showServed?: boolean;
  height?: number;
  /** Line colours; defaults to blue impressions, amber clicks, grey served. */
  colors?: { impressions?: string; clicks?: string; served?: string; grid?: string };
}) {
  if (!data.length) {
    return <p className="py-10 text-center text-sm text-muted-foreground">No delivery in this period.</p>;
  }
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={colors?.grid ?? "#e2e8f0"} />
          <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(d: string) => d.slice(5)} />
          <YAxis yAxisId="left" tick={{ fontSize: 11 }} tickFormatter={(v: number) => formatNumber(v)} width={56} />
          <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} width={40} />
          <Tooltip formatter={(v: number) => formatNumber(v)} />
          <Legend />
          {showServed && (
            <Line yAxisId="left" type="monotone" dataKey="served" name="Served" stroke={colors?.served ?? SERVED} dot={false} strokeWidth={1.5} />
          )}
          <Line yAxisId="left" type="monotone" dataKey="impressions" name="Impressions" stroke={colors?.impressions ?? IMPRESSIONS} dot={false} strokeWidth={2} />
          <Line yAxisId="right" type="monotone" dataKey="clicks" name="Clicks" stroke={colors?.clicks ?? CLICKS} dot={false} strokeWidth={2} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BreakdownChart({
  data,
  labelKey,
  height = 240,
}: {
  data: Record<string, any>[];
  labelKey: string;
  height?: number;
}) {
  if (!data.length) {
    return <p className="py-10 text-center text-sm text-muted-foreground">No data for this period.</p>;
  }
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey={labelKey} tick={{ fontSize: 11 }} interval={0} />
          <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => formatNumber(v)} width={56} />
          <Tooltip formatter={(v: number) => formatNumber(v)} />
          <Legend />
          <Bar dataKey="impressions" name="Impressions" fill={IMPRESSIONS} radius={[3, 3, 0, 0]} />
          <Bar dataKey="clicks" name="Clicks" fill={CLICKS} radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
