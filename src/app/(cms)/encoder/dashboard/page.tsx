"use client";

import React, { useEffect, useState } from "react";
import { StatsCard } from "@/components/dashboard/stats-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  FileQuestion,
  FileText,
  ClipboardCheck,
  BookOpen,
  Plus,
  Clock,
  CheckCircle,
  XCircle,
  Loader2,
  AlertCircle,
} from "lucide-react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { encoderApi } from "@/lib/api";

// Types for API response
interface EncoderDashboardData {
  stats: {
    questionsCreated: number;
    examsCreated: number;
    quizzesCreated: number;
    pendingApprovals: number;
  };
  recentContent: { id: number; title: string; type: string; status: string; createdAt: string }[];
  productivityData: { label: string; value: number; target: number; percentage: number }[];
  contentTypeDistribution: { type: string; count: number; color: string }[];
  monthlyCreationData: { month: string; questions: number; exams: number; quizzes: number }[];
}

export default function EncoderDashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<EncoderDashboardData | null>(null);

  useEffect(() => {
    async function fetchDashboardData() {
      try {
        setLoading(true);
        setError(null);

        // Fetch all data from encoder API endpoints
        const [
          myQuestions,
          myExams,
          myQuizzes,
          pendingQuestions,
        ] = await Promise.allSettled([
          encoderApi.getMyQuestions(),
          encoderApi.getMyExams(),
          encoderApi.getMyQuizzes(),
          encoderApi.getPendingQuestions(),
        ]);

        // Process API responses
        const questions = myQuestions.status === 'fulfilled' ? (myQuestions.value as any[]) || [] : [];
        const exams = myExams.status === 'fulfilled' ? (myExams.value as any[]) || [] : [];
        const quizzes = myQuizzes.status === 'fulfilled' ? (myQuizzes.value as any[]) || [] : [];
        const pending = pendingQuestions.status === 'fulfilled' ? (pendingQuestions.value as any[]) || [] : [];

        // Build dashboard data from API responses
        const dashboardData: EncoderDashboardData = {
          stats: {
            questionsCreated: questions.length,
            examsCreated: exams.length,
            quizzesCreated: quizzes.length,
            pendingApprovals: pending.length,
          },
          recentContent: buildRecentContent(questions, exams, quizzes),
          productivityData: buildProductivityData(questions, exams, quizzes, pending),
          contentTypeDistribution: [
            { type: "Questions", count: questions.length, color: "#8B5CF6" },
            { type: "Exams", count: exams.length, color: "#F59E0B" },
            { type: "Quizzes", count: quizzes.length, color: "#3B82F6" },
          ],
          monthlyCreationData: [], // Empty if no historical data available
        };

        setData(dashboardData);
      } catch (err) {
        console.error("Failed to fetch encoder dashboard data:", err);
        setError("Failed to load dashboard data. Please check your connection and try again.");
      } finally {
        setLoading(false);
      }
    }

    fetchDashboardData();
  }, []);

  const buildRecentContent = (
    questions: any[],
    exams: any[],
    quizzes: any[]
  ) => {
    const allContent = [
      ...questions.slice(0, 3).map((q: any) => ({
        id: q.id,
        title: q.question_text?.substring(0, 40) + "..." || "Question",
        type: "question",
        status: q.status || "pending",
        createdAt: formatDate(q.created_at),
      })),
      ...exams.slice(0, 2).map((e: any) => ({
        id: e.id,
        title: e.title || "Exam",
        type: "exam",
        status: e.status || "pending",
        createdAt: formatDate(e.created_at),
      })),
      ...quizzes.slice(0, 2).map((q: any) => ({
        id: q.id,
        title: q.title || "Quiz",
        type: "quiz",
        status: q.status || "pending",
        createdAt: formatDate(q.created_at),
      })),
    ];

    return allContent.length > 0 ? allContent : [];
  };

  const buildProductivityData = (
    questions: any[],
    exams: any[],
    quizzes: any[],
    pending: any[]
  ) => {
    return [
      { label: "Questions Created", value: questions.length, target: 50, percentage: Math.min(100, Math.round((questions.length / 50) * 100)) },
      { label: "Exams Created", value: exams.length, target: 20, percentage: Math.min(100, Math.round((exams.length / 20) * 100)) },
      { label: "Quizzes Published", value: quizzes.length, target: 30, percentage: Math.min(100, Math.round((quizzes.length / 30) * 100)) },
      { label: "Pending Reviews", value: pending.length, target: 10, percentage: pending.length === 0 ? 100 : Math.max(0, 100 - (pending.length * 10)) },
    ];
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return "Recently";
    try {
      const date = new Date(dateString);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      const diffDays = Math.floor(diffHours / 24);

      if (diffHours < 1) return "Just now";
      if (diffHours < 24) return `${diffHours}h ago`;
      if (diffDays < 7) return `${diffDays}d ago`;
      return date.toLocaleDateString();
    } catch {
      return "Recently";
    }
  };

  const stats = data ? [
    {
      title: "Questions Created",
      value: data.stats.questionsCreated.toString(),
      change: 0,
      icon: FileQuestion,
      iconColor: "bg-purple-500",
    },
    {
      title: "Exams Created",
      value: data.stats.examsCreated.toString(),
      change: 0,
      icon: FileText,
      iconColor: "bg-orange-500",
    },
    {
      title: "Quizzes Created",
      value: data.stats.quizzesCreated.toString(),
      change: 0,
      icon: ClipboardCheck,
      iconColor: "bg-blue-500",
    },
    {
      title: "Pending Approvals",
      value: data.stats.pendingApprovals.toString(),
      change: 0,
      icon: Clock,
      iconColor: "bg-yellow-500",
    },
  ] : [];

  const quickActions = [
    { label: "Create Question", icon: Plus, href: "/encoder/questions/new" },
    { label: "Create Exam", icon: FileText, href: "/encoder/exams/new" },
    { label: "Create Quiz", icon: FileText, href: "/encoder/quizzes/new" },
    { label: "Write Blog Post", icon: BookOpen, href: "/encoder/blog/new" },
  ];

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return <Badge variant="success">Approved</Badge>;
      case "rejected":
        return <Badge variant="destructive">Rejected</Badge>;
      default:
        return <Badge variant="warning">Pending</Badge>;
    }
  };

  if (loading) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-slate-500">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <AlertCircle className="h-8 w-8 text-red-500" />
          <p className="text-red-500">{error}</p>
          <Button onClick={() => window.location.reload()}>Retry</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Encoder Dashboard</h1>
          <p className="text-slate-500">Welcome back! Here's your productivity overview.</p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <StatsCard
            key={index}
            title={stat.title}
            value={stat.value}
            change={stat.change}
            icon={stat.icon}
            iconColor={stat.iconColor}
          />
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Content Distribution Pie Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-semibold">Content Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              {data?.contentTypeDistribution?.some(d => d.count > 0) ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data?.contentTypeDistribution || []}
                      cx="50%"
                      cy="50%"
                      outerRadius={100}
                      paddingAngle={5}
                      dataKey="count"
                      label={({ type, count }) => `${type}: ${count}`}
                    >
                      {(data?.contentTypeDistribution || []).map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-slate-400">
                  No content data available
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Productivity Progress */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-semibold">Productivity Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {(data?.productivityData || []).map((item, index) => (
                <div key={index}>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-700">
                      {item.label}
                    </span>
                    <span className="text-sm text-slate-500">
                      {item.value} / {item.target}
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-500"
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {item.percentage}% complete
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Content Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-semibold">Recent Content</CardTitle>
        </CardHeader>
        <CardContent>
          {data?.recentContent && data.recentContent.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="pb-3 text-left font-semibold text-slate-700">Title</th>
                    <th className="pb-3 text-left font-semibold text-slate-700">Type</th>
                    <th className="pb-3 text-left font-semibold text-slate-700">Status</th>
                    <th className="pb-3 text-right font-semibold text-slate-700">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentContent.map((content) => (
                    <tr key={content.id} className="border-b border-slate-100 last:border-0">
                      <td className="py-3 font-medium text-slate-900 truncate max-w-[200px]">{content.title}</td>
                      <td className="py-3">
                        <Badge variant="outline" className="capitalize">
                          {content.type}
                        </Badge>
                      </td>
                      <td className="py-3">{getStatusBadge(content.status)}</td>
                      <td className="py-3 text-right text-slate-500">{content.createdAt}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex h-32 items-center justify-center text-slate-400">
              No recent content. Start creating content to see it here!
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-semibold">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            {quickActions.map((action, index) => (
              <Button key={index} variant="outline" className="gap-2">
                <action.icon className="h-4 w-4" />
                {action.label}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
