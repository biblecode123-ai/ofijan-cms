"use client";

// Lazy-loaded chart grid for the Study Analytics page. This module is the ONLY
// place recharts is imported on this route — keeping it in a separate chunk means
// the ~500KB chart library is not part of the page's initial bundle.

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { BarChart3, TrendingUp } from "lucide-react";

const COLORS = ['#594fb6', '#8b5cf6', '#ec4899', '#f43f5e', '#f59e0b', '#10b981', '#3b82f6', '#6366f1'];

function PieChartIcon(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
      <path d="M22 12A10 10 0 0 0 12 2v10z" />
    </svg>
  );
}

interface StudyAnalyticsChartsProps {
  data: any;
}

export function StudyAnalyticsCharts({ data }: StudyAnalyticsChartsProps) {
  const {
    department_distribution,
    purpose_distribution,
    completion_rates,
    quiz_score_trend,
  } = data || {};

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      {/* Plans by Department */}
      <Card className="border-none shadow-md rounded-3xl overflow-hidden bg-white">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-slate-400" />
            Plans by Department
          </CardTitle>
          <CardDescription>Distribution of study plans across different academic departments</CardDescription>
        </CardHeader>
        <CardContent className="p-6 h-[350px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={department_distribution}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
              <Tooltip
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
              />
              <Bar dataKey="count" fill="#594fb6" radius={[6, 6, 0, 0]} barSize={40} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Plans by Purpose */}
      <Card className="border-none shadow-md rounded-3xl overflow-hidden bg-white">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <PieChartIcon className="h-5 w-5 text-slate-400" />
            Plans by Purpose
          </CardTitle>
          <CardDescription>Breakdown of study goals (Exit Exam, Revision, etc.)</CardDescription>
        </CardHeader>
        <CardContent className="p-6 h-[350px] flex items-center justify-center">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={purpose_distribution}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={100}
                paddingAngle={5}
                dataKey="count"
              >
                {purpose_distribution?.map((entry: any, index: number) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Task Completion Rate */}
      <Card className="border-none shadow-md rounded-3xl overflow-hidden bg-white">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-slate-400" />
            Task Completion Rate
          </CardTitle>
          <CardDescription>Daily trend of completed vs missed study tasks</CardDescription>
        </CardHeader>
        <CardContent className="p-6 h-[350px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={completion_rates}>
              <defs>
                <linearGradient id="colorCompleted" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
              <Tooltip />
              <Area type="monotone" dataKey="completed" stroke="#10b981" fillOpacity={1} fill="url(#colorCompleted)" strokeWidth={3} />
              <Area type="monotone" dataKey="missed" stroke="#f43f5e" fill="transparent" strokeWidth={3} />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Quiz Score Trend */}
      <Card className="border-none shadow-md rounded-3xl overflow-hidden bg-white">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-slate-400" />
            Average Quiz Score Trend
          </CardTitle>
          <CardDescription>Progression of learning effectiveness over time</CardDescription>
        </CardHeader>
        <CardContent className="p-6 h-[350px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={quiz_score_trend}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} domain={[0, 100]} />
              <Tooltip />
              <Line type="monotone" dataKey="score" stroke="#594fb6" strokeWidth={3} dot={{ r: 4, fill: '#594fb6' }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
