"use client";

import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { safeRender } from "@/lib/utils/safe-render";
import { CheckCircle, XCircle, Clock, TrendingUp, TrendingDown } from "lucide-react";
import { ErrorBoundary } from "@/components/error-boundary";

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
  AreaChart, Area, PieChart, Pie,
} from "recharts";

export interface ChartData {
  stats: {
    totalUsers: number; paidUsers: number; totalQuestions: number; activeExams: number;
    totalQuizzes: number;
    userGrowth: number; questionGrowth: number; examGrowth: number;
  };
  attemptStats: {
    totalAttempts: number; completedAttempts: number; ongoingAttempts: number;
    abandonedAttempts: number; monthlyAttempts: number;
  };
  userGrowthData: { month: string; users: number }[];
  premiumUserGrowthData: { month: string; premiumUsers: number }[];
  examAttemptsData: { day: string; attempts: number }[];
  examByCategoryData: { category: string; count: number; color: string }[];
  topExamsByAttempts: { exam: string; attempts: number; color: string }[];
  questionsPerCategoryData: { category: string; questions: number; color: string }[];
  quizParticipationData: { scoreRange: string; count: number; color: string }[];
  monthlySubmissionsData: { month: string; submissions: number }[];
  recentActivity: { id: number; user: string; action: string; type: string; time: string; status: string }[];
}

const tooltipStyle = {
  backgroundColor: "#fff",
  border: "1px solid #E2E8F0",
  borderRadius: "8px",
  boxShadow: "0 8px 24px -4px rgb(0 0 0 / 0.12)",
  padding: "10px 14px",
  fontSize: "13px",
};

const DONUT_COLORS = ["#22C55E", "#F59E0B", "#EF4444"];

function getStatusIcon(status: string) {
  switch (status) {
    case "approved": return <CheckCircle className="h-4 w-4 text-emerald-500" />;
    case "rejected": return <XCircle className="h-4 w-4 text-red-500" />;
    default: return <Clock className="h-4 w-4 text-amber-500" />;
  }
}

export function ChartContent({ data }: { data: ChartData }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  if (!mounted) return <div className="h-96 bg-slate-50 rounded-xl animate-pulse" />;
  return (
    <>
      {/* Row 1: User Growth + Premium Users Growth */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="border border-slate-200 bg-white shadow-sm hover:shadow-md transition-all duration-300">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <CardTitle className="text-base font-semibold text-slate-900">User Growth</CardTitle>
                <p className="text-xs text-slate-500 font-medium">New registrations per month (last 6 months)</p>
              </div>
              <div className="flex items-center gap-1 text-emerald-600 text-xs font-semibold bg-emerald-50 px-2.5 py-1.5 rounded-md">
                {data.stats.userGrowth >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                {data.stats.userGrowth > 0 ? "+" : ""}{data.stats.userGrowth}%
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.userGrowthData}>
                  <defs>
                    <linearGradient id="colorUsersAnalytics" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.15} />
                      <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" stroke="#94A3B8" fontSize={12} axisLine={false} tickLine={false} />
                  <YAxis stroke="#94A3B8" fontSize={12} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="users" stroke="#3B82F6" strokeWidth={2} fillOpacity={1} fill="url(#colorUsersAnalytics)" dot={{ r: 3, fill: "#3B82F6" }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 bg-white shadow-sm hover:shadow-md transition-all duration-300">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <CardTitle className="text-base font-semibold text-slate-900">Premium Users</CardTitle>
                <p className="text-xs text-slate-500 font-medium">Premium registrations per month (last 6 months)</p>
              </div>
              <div className="flex items-center gap-1 text-amber-600 text-xs font-semibold bg-amber-50 px-2.5 py-1.5 rounded-md">
                <TrendingUp className="h-3.5 w-3.5" />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.premiumUserGrowthData}>
                  <defs>
                    <linearGradient id="colorPremium" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.15} />
                      <stop offset="95%" stopColor="#F59E0B" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" stroke="#94A3B8" fontSize={12} axisLine={false} tickLine={false} />
                  <YAxis stroke="#94A3B8" fontSize={12} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="premiumUsers" stroke="#F59E0B" strokeWidth={2} fillOpacity={1} fill="url(#colorPremium)" dot={{ r: 3, fill: "#F59E0B" }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Row 2: Questions per Category + Quiz Participation + Exam Attempts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="border border-slate-200 bg-white shadow-sm hover:shadow-md transition-all duration-300">
          <CardHeader className="pb-3">
            <div className="space-y-1">
              <CardTitle className="text-base font-semibold text-slate-900">Questions per Category</CardTitle>
              <p className="text-xs text-slate-500 font-medium">Distribution across exam categories</p>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.questionsPerCategoryData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="category" stroke="#94A3B8" fontSize={10} axisLine={false} tickLine={false} tickFormatter={(value) => value.length > 12 ? value.substring(0, 12) + '...' : value} />
                  <YAxis stroke="#94A3B8" fontSize={11} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="questions" radius={[6, 6, 0, 0]} maxBarSize={40}>
                    {data.questionsPerCategoryData.map((entry, index) => (
                      <Cell key={`cq-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 bg-white shadow-sm hover:shadow-md transition-all duration-300">
          <CardHeader className="pb-3">
            <div className="space-y-1">
              <CardTitle className="text-base font-semibold text-slate-900">Quiz Participation</CardTitle>
              <p className="text-xs text-slate-500 font-medium">Quizzes by participant count</p>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.quizParticipationData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="scoreRange" stroke="#94A3B8" fontSize={10} axisLine={false} tickLine={false} />
                  <YAxis stroke="#94A3B8" fontSize={11} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" fill="#F59E0B" radius={[6, 6, 0, 0]} maxBarSize={50}>
                    {data.quizParticipationData.map((entry, index) => (
                      <Cell key={`qp-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 bg-white shadow-sm hover:shadow-md transition-all duration-300">
          <CardHeader className="pb-3">
            <div className="space-y-1">
              <CardTitle className="text-base font-semibold text-slate-900">Exam Attempts</CardTitle>
              <p className="text-xs text-slate-500 font-medium">Distribution by day of week</p>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.examAttemptsData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="day" stroke="#94A3B8" fontSize={11} axisLine={false} tickLine={false} />
                  <YAxis stroke="#94A3B8" fontSize={11} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="attempts" fill="#3B82F6" radius={[6, 6, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Row 3: Top Exams by Attempts + Attempt Status Donut */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2 border border-slate-200 bg-white shadow-sm hover:shadow-md transition-all duration-300">
          <CardHeader className="pb-3">
            <div className="space-y-1">
              <CardTitle className="text-base font-semibold text-slate-900">Top Exams by Attempts</CardTitle>
              <p className="text-xs text-slate-500 font-medium">Exams with the highest engagement</p>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.topExamsByAttempts} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" stroke="#94A3B8" fontSize={11} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="exam" stroke="#94A3B8" fontSize={10} axisLine={false} tickLine={false} width={130} tickFormatter={(value) => value.length > 18 ? value.substring(0, 18) + '...' : value} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="attempts" radius={[0, 6, 6, 0]} maxBarSize={24}>
                    {data.topExamsByAttempts.map((entry, index) => (
                      <Cell key={`tea-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 bg-white shadow-sm hover:shadow-md transition-all duration-300">
          <CardHeader className="pb-3">
            <div className="space-y-1">
              <CardTitle className="text-base font-semibold text-slate-900">Attempt Status</CardTitle>
              <p className="text-xs text-slate-500 font-medium">Breakdown of exam attempts</p>
            </div>
          </CardHeader>
          <CardContent>
            <ErrorBoundary fallback={<div className="h-64 flex items-center justify-center text-sm text-slate-400">Chart unavailable</div>}>
              <div className="h-64 flex items-center justify-center">
                {data.attemptStats.totalAttempts > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={[
                          { name: "Completed", value: Math.max(data.attemptStats.completedAttempts, 0), color: "#22C55E" },
                          { name: "Ongoing", value: Math.max(data.attemptStats.ongoingAttempts, 0), color: "#F59E0B" },
                          { name: "Abandoned", value: Math.max(data.attemptStats.abandonedAttempts, 0), color: "#EF4444" },
                        ]}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={85}
                        paddingAngle={4}
                        dataKey="value"
                      >
                        {DONUT_COLORS.map((color, i) => (
                          <Cell key={`donut-${i}`} fill={color} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={tooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-slate-400">No attempt data available</p>
                )}
              </div>
            </ErrorBoundary>
          </CardContent>
        </Card>
      </div>

      {/* Row 4: Exams by Category + Monthly Submissions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="border border-slate-200 bg-white shadow-sm hover:shadow-md transition-all duration-300">
          <CardHeader className="pb-3">
            <div className="space-y-1">
              <CardTitle className="text-base font-semibold text-slate-900">Exams by Category</CardTitle>
              <p className="text-xs text-slate-500 font-medium">Distribution across all categories</p>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.examByCategoryData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="category" stroke="#94A3B8" fontSize={11} axisLine={false} tickLine={false} interval={0} angle={-35} textAnchor="end" height={70} />
                  <YAxis stroke="#94A3B8" fontSize={11} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={45}>
                    {data.examByCategoryData.map((entry, index) => (
                      <Cell key={`cat-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 bg-white shadow-sm hover:shadow-md transition-all duration-300">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <CardTitle className="text-base font-semibold text-slate-900">Monthly Submissions</CardTitle>
                <p className="text-xs text-slate-500 font-medium">Question submissions per month</p>
              </div>
              <div className="flex items-center gap-1 text-violet-600 text-xs font-semibold bg-violet-50 px-2.5 py-1.5 rounded-md">
                {data.stats.questionGrowth >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                {data.stats.questionGrowth > 0 ? "+" : ""}{data.stats.questionGrowth}%
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.monthlySubmissionsData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" stroke="#94A3B8" fontSize={11} axisLine={false} tickLine={false} />
                  <YAxis stroke="#94A3B8" fontSize={11} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="submissions" fill="#8B5CF6" radius={[6, 6, 0, 0]} maxBarSize={45} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Row 5: Recent Activity */}
      <div className="grid grid-cols-1">
        <Card className="border border-slate-200 bg-white shadow-sm hover:shadow-md transition-all duration-300">
          <CardHeader className="pb-3">
            <div className="space-y-1">
              <CardTitle className="text-base font-semibold text-slate-900">Recent Activity</CardTitle>
              <p className="text-xs text-slate-500 font-medium">Latest platform actions</p>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 max-h-[260px] overflow-y-auto pr-1">
              {data.recentActivity.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-8 col-span-full">No recent activity</p>
              ) : (
                data.recentActivity.map((activity) => (
                  <div key={activity.id} className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-white hover:border-slate-300 transition-all duration-200">
                    <div className="flex-shrink-0">{getStatusIcon(activity.status)}</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        <span className="font-semibold">{safeRender(activity.user)}</span>{" "}
                        <span className="text-slate-600 font-normal">{safeRender(activity.action)}</span>
                      </p>
                      <p className="text-xs text-slate-400">{activity.time}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
