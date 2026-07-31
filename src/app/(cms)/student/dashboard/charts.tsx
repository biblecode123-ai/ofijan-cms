"use client";

// Lazy-loaded chart card for the Student Dashboard. This module is the ONLY
// place recharts is imported on this route — it ships in its own chunk and loads
// only when the chart renders.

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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface StudentDashboardChartsProps {
  topicChartData: { name: string; accuracy: number }[];
}

export function StudentDashboardCharts({ topicChartData }: StudentDashboardChartsProps) {
  return (
    <Card className="shadow-sm border-slate-200/60">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg font-semibold text-slate-900">Topic Performance</CardTitle>
        <p className="text-sm text-slate-500 mt-1">Accuracy by topic</p>
      </CardHeader>
      <CardContent>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={topicChartData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
              <XAxis type="number" stroke="#64748B" fontSize={12} axisLine={false} tickLine={false} domain={[0, 100]} />
              <YAxis type="category" dataKey="name" stroke="#64748B" fontSize={11} axisLine={false} tickLine={false} width={120} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#fff",
                  border: "1px solid #E2E8F0",
                  borderRadius: "8px",
                  boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                }}
              />
              <Bar dataKey="accuracy" radius={[0, 4, 4, 0]} barSize={20}>
                {topicChartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.accuracy >= 70 ? "#10B981" : entry.accuracy >= 50 ? "#F59E0B" : "#EF4444"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
