"use client";

// Lazy-loaded chart cards for the admin Revenue page. This module is the ONLY
// place recharts is imported on this route — it ships in its own chunk and loads
// only when the charts section renders.

import {
  LineChart,
  Line,
  PieChart as RechartsPieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart3, PieChart } from "lucide-react";

export function RevenueTrendChart({ data }: { data: any[] }) {
  return (
    <Card className="rounded-xl border-0 shadow-sm bg-white">
      <CardHeader className="border-b border-slate-50">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-slate-600" />
          Revenue Trend (Last 6 Months)
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-6">
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" stroke="#64748b" />
              <YAxis stroke="#64748b" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px'
                }}
              />
              <Legend />
              <Line
                type="monotone"
                dataKey="monthly"
                stroke="#22C55E"
                strokeWidth={3}
                name="Monthly Revenue (ETB)"
              />
              <Line
                type="monotone"
                dataKey="yearly"
                stroke="#10B981"
                strokeWidth={3}
                name="Yearly Revenue (ETB)"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

export function RevenueByPlanChart({ data }: { data: { name: string; value: number; color: string }[] }) {
  return (
    <Card className="rounded-xl border-0 shadow-sm bg-white">
      <CardHeader className="border-b border-slate-50">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <PieChart className="h-5 w-5 text-slate-600" />
          Revenue by Plan
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-6">
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <RechartsPieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }: { name: string; percent: number }) => `${name} ${(percent * 100).toFixed(0)}%`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
              >
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
            </RechartsPieChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
