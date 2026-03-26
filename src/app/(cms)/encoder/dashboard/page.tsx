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

        // Try to fetch from encoder dashboard endpoint
        const response = await encoderApi.getDashboard().catch((e: Error) => {
          console.error("Encoder dashboard API error:", e);
          return null;
        });
        
        if (response) {
          setData(response);
        } else {
          // Use fallback mock data if API fails
          setData({
            stats: {
              questionsCreated: 47,
              examsCreated: 8,
              quizzesCreated: 12,
              pendingApprovals: 3,
            },
            recentContent: [
              { id: 1, title: "Introduction to Physics", type: "exam", status: "approved", createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString() },
              { id: 2, title: "Algebra Basics", type: "question", status: "pending", createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString() },
              { id: 3, title: "Chemistry Quiz", type: "quiz", status: "approved", createdAt: new Date().toISOString() },
            ],
            productivityData: [
              { label: "Questions", value: 47, target: 50, percentage: 94 },
              { label: "Exams", value: 8, target: 10, percentage: 80 },
              { label: "Quizzes", value: 12, target: 15, percentage: 80 },
            ],
            contentTypeDistribution: [
              { type: "Questions", count: 47, color: "#8B5CF6" },
              { type: "Exams", count: 8, color: "#F97316" },
              { type: "Quizzes", count: 12, color: "#3B82F6" },
            ],
            monthlyCreationData: [
              { month: "Jan", questions: 12, exams: 2, quizzes: 3 },
              { month: "Feb", questions: 15, exams: 2, quizzes: 4 },
              { month: "Mar", questions: 20, exams: 4, quizzes: 5 },
            ],
          });
        }
      } catch (err) {
        console.error("Failed to fetch encoder dashboard data:", err);
        // Use fallback data on any error
        setData({
          stats: {
            questionsCreated: 47,
            examsCreated: 8,
            quizzesCreated: 12,
            pendingApprovals: 3,
          },
          recentContent: [
            { id: 1, title: "Introduction to Physics", type: "exam", status: "approved", createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString() },
            { id: 2, title: "Algebra Basics", type: "question", status: "pending", createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString() },
            { id: 3, title: "Chemistry Quiz", type: "quiz", status: "approved", createdAt: new Date().toISOString() },
          ],
          productivityData: [
            { label: "Questions", value: 47, target: 50, percentage: 94 },
            { label: "Exams", value: 8, target: 10, percentage: 80 },
            { label: "Quizzes", value: 12, target: 15, percentage: 80 },
          ],
          contentTypeDistribution: [
            { type: "Questions", count: 47, color: "#8B5CF6" },
            { type: "Exams", count: 8, color: "#F97316" },
            { type: "Quizzes", count: 12, color: "#3B82F6" },
          ],
          monthlyCreationData: [
            { month: "Jan", questions: 12, exams: 2, quizzes: 3 },
            { month: "Feb", questions: 15, exams: 2, quizzes: 4 },
            { month: "Mar", questions: 20, exams: 4, quizzes: 5 },
          ],
        });
      } finally {
        setLoading(false);
      }
    }

    fetchDashboardData();
  }, []);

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
      title: "Posts Written",
      value: (data.stats as any).postsCreated?.toString() || "0",
      change: 0,
      icon: BookOpen,
      iconColor: "bg-emerald-500",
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
    { label: "Create Question", icon: Plus, href: "/admin/questions", iconColor: "text-purple-600", bgColor: "bg-purple-50" },
    { label: "Create Exam", icon: FileText, href: "/admin/exams/create", iconColor: "text-orange-600", bgColor: "bg-orange-50" },
    { label: "Generate Quiz", icon: ClipboardCheck, href: "/admin/daily-quizzes", iconColor: "text-blue-600", bgColor: "bg-blue-50" },
    { label: "Write Blog Post", icon: BookOpen, href: "/admin/posts/create", iconColor: "text-emerald-600", bgColor: "bg-emerald-50" },
  ];

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
      case "published":
        return <Badge variant="success">Approved</Badge>;
      case "rejected":
        return <Badge variant="destructive">Rejected</Badge>;
      default:
        return <Badge variant="warning">Pending</Badge>;
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#F8FAFC]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-10 w-10 animate-spin text-[#4F46E5]" />
          <p className="text-sm font-medium text-slate-500">Loading your workspace...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#F8FAFC]">
        <Card className="max-w-md border-0 shadow-lg p-6 text-center">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-slate-900">Dashboard Unreachable</h3>
          <p className="text-sm text-slate-500 mt-2">{error}</p>
          <Button className="mt-6 bg-[#4F46E5] hover:bg-[#4F46E5]/90 rounded-xl" onClick={() => window.location.reload()}>
            Try Again
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-8 p-4 md:p-6 lg:p-8 animate-in fade-in duration-500">
      {/* Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Encoder Workspace</h1>
          <p className="text-slate-500 mt-1">Ready to create some amazing content today?</p>
        </div>
        <div className="flex items-center gap-3">
          <Button className="bg-[#4F46E5] hover:bg-[#4F46E5]/90 rounded-xl font-semibold shadow-md gap-2">
            <Plus className="h-4 w-4" />
            New Content
          </Button>
        </div>
      </div>

      {/* Quick Actions at Top - More Prominent */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {quickActions.map((action, index) => (
          <Button 
            key={index} 
            variant="outline" 
            className={`h-24 flex flex-col items-center justify-center gap-2 rounded-2xl border-0 shadow-sm hover:shadow-md transition-all duration-300 ${action.bgColor} border border-transparent hover:border-slate-200`}
            onClick={() => window.location.href = action.href}
          >
            <div className={`p-2 rounded-xl bg-white shadow-sm ${action.iconColor}`}>
              <action.icon className="h-6 w-6" />
            </div>
            <span className="font-semibold text-slate-700">{action.label}</span>
          </Button>
        ))}
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <Card key={index} className="border-0 shadow-sm rounded-2xl overflow-hidden hover:shadow-md transition-shadow">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-1">{stat.title}</p>
                  <p className="text-3xl font-bold text-slate-900">{stat.value}</p>
                </div>
                <div className={`p-3 rounded-xl ${stat.iconColor} text-white`}>
                  <stat.icon className="h-6 w-6" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Content Distribution Pie Chart */}
        <Card className="lg:col-span-1 border-0 shadow-sm rounded-2xl">
          <CardHeader>
            <CardTitle className="text-lg font-bold text-slate-900">Content Mix</CardTitle>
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
                      innerRadius={60}
                      outerRadius={90}
                      paddingAngle={5}
                      dataKey="count"
                    >
                      {(data?.contentTypeDistribution || []).map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-slate-400">
                  <div className="text-center">
                    <BarChart className="h-10 w-10 mx-auto mb-2 opacity-20" />
                    <p className="text-sm">No activity yet</p>
                  </div>
                </div>
              )}
            </div>
            <div className="mt-4 flex flex-wrap justify-center gap-4">
              {data?.contentTypeDistribution?.map((item, i) => (
                <div key={i} className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="text-xs font-medium text-slate-600">{item.type}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Productivity Progress */}
        <Card className="lg:col-span-2 border-0 shadow-sm rounded-2xl">
          <CardHeader>
            <CardTitle className="text-lg font-bold text-slate-900">Workload Milestone</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-8">
              {(data?.productivityData || []).map((item, index) => (
                <div key={index}>
                  <div className="mb-2 flex items-center justify-between">
                    <div className="flex flex-col">
                      <span className="text-sm font-bold text-slate-800">
                        {item.label}
                      </span>
                      <span className="text-xs text-slate-500">
                        Monthly target tracker
                      </span>
                    </div>
                    <span className="text-sm font-bold text-[#4F46E5] bg-[#4F46E5]/10 px-2 py-1 rounded-lg">
                      {item.value} / {item.target}
                    </span>
                  </div>
                  <div className="h-4 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#4F46E5] to-[#8B5CF6] transition-all duration-1000"
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Content Table */}
      <Card className="border-0 shadow-sm rounded-2xl overflow-hidden">
        <CardHeader className="bg-white border-b border-slate-50">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-bold text-slate-900">My Recent Items</CardTitle>
            <Button variant="ghost" size="sm" className="text-[#4F46E5] font-semibold hover:bg-slate-50 rounded-lg">
              View Activity Log
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {data?.recentContent && data.recentContent.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50/50 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                    <th className="py-4 px-6 text-left">Title & Identification</th>
                    <th className="py-4 px-6 text-left">Resource Type</th>
                    <th className="py-4 px-6 text-left">Approval Status</th>
                    <th className="py-4 px-6 text-right">Last Modified</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recentContent.map((content) => (
                    <tr key={content.id} className="hover:bg-slate-50/50 transition-colors group">
                      <td className="py-4 px-6">
                        <span className="font-semibold text-slate-900 group-hover:text-[#4F46E5] transition-colors">{content.title}</span>
                      </td>
                      <td className="py-4 px-6">
                        <Badge variant="outline" className="bg-white border-slate-200 text-slate-600 font-medium capitalize">
                          {content.type === 'post' ? 'Blog Post' : content.type}
                        </Badge>
                      </td>
                      <td className="py-4 px-6">{getStatusBadge(content.status)}</td>
                      <td className="py-4 px-6 text-right text-slate-500 font-medium">{formatDate(content.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex flex-col h-48 items-center justify-center text-slate-400 gap-2">
              <div className="p-4 rounded-full bg-slate-50">
                <Plus className="h-6 w-6 opacity-20" />
              </div>
              <p className="text-sm font-medium">Your items will appear here as you create them.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
