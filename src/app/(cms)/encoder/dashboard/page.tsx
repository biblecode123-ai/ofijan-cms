"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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
  Loader2,
} from "lucide-react";
import { encoderApi } from "@/lib/api";

// Types for encoder's own content
interface MyContent {
  questions: any[];
  exams: any[];
  quizzes: any[];
}

export default function EncoderDashboard() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState<MyContent>({
    questions: [],
    exams: [],
    quizzes: [],
  });

  useEffect(() => {
    async function fetchMyContent() {
      try {
        setLoading(true);

        // Fetch the encoder's own content from separate endpoints
        const [questionsRes, examsRes, quizzesRes] = await Promise.allSettled([
          encoderApi.getMyQuestions(),
          encoderApi.getMyExams(),
          encoderApi.getMyQuizzes(),
        ]);

        // Extract data from responses
        const questions = questionsRes.status === "fulfilled" 
          ? Array.isArray(questionsRes.value) ? questionsRes.value : (questionsRes.value as any)?.data || []
          : [];
        
        const exams = examsRes.status === "fulfilled" 
          ? Array.isArray(examsRes.value) ? examsRes.value : (examsRes.value as any)?.data || []
          : [];
        
        const quizzes = quizzesRes.status === "fulfilled" 
          ? Array.isArray(quizzesRes.value) ? quizzesRes.value : (quizzesRes.value as any)?.data || []
          : [];

        setContent({ questions, exams, quizzes });
      } catch (err) {
        console.error("Failed to fetch encoder content:", err);
        setContent({ questions: [], exams: [], quizzes: [] });
      } finally {
        setLoading(false);
      }
    }

    fetchMyContent();
  }, []);

  // Filter exams by type: daily_quiz is considered as quiz
  const quizExams = content.exams.filter((e: any) => e.category?.slug === 'daily-quiz');
  const regularExams = content.exams.filter((e: any) => e.category?.slug !== 'daily-quiz');

  // Calculate stats from encoder's own content
  const stats = [
    {
      title: "My Questions",
      value: content.questions.length.toString(),
      icon: FileQuestion,
      iconColor: "bg-purple-500",
    },
    {
      title: "My Exams",
      value: regularExams.length.toString(),
      icon: FileText,
      iconColor: "bg-orange-500",
    },
    {
      title: "My Quizzes",
      value: (content.quizzes.length + quizExams.length).toString(),
      icon: ClipboardCheck,
      iconColor: "bg-blue-500",
    },
    {
      title: "Pending Approval",
      value: content.questions.filter((q: any) => q.status === "pending").length.toString(),
      icon: Clock,
      iconColor: "bg-yellow-500",
    },
  ];

  const quickActions = [
    { label: "Create Question", icon: Plus, href: "/encoder/questions", iconColor: "text-purple-600", bgColor: "bg-purple-50" },
    { label: "Create Exam", icon: FileText, href: "/encoder/exams", iconColor: "text-orange-600", bgColor: "bg-orange-50" },
    { label: "Generate Quiz", icon: ClipboardCheck, href: "/encoder/quizzes", iconColor: "text-blue-600", bgColor: "bg-blue-50" },
    { label: "Write Blog Post", icon: BookOpen, href: "/encoder/blog/create", iconColor: "text-emerald-600", bgColor: "bg-emerald-50" },
  ];

  const formatDate = (dateString?: string) => {
    if (!dateString) return "Recently";
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString();
    } catch {
      return "Recently";
    }
  };

  const getStatusBadge = (status?: string) => {
    if (!status) return <Badge variant="outline">Unknown</Badge>;
    switch (status.toLowerCase()) {
      case "approved":
      case "published":
      case "active":
        return <Badge variant="success">Approved</Badge>;
      case "rejected":
        return <Badge variant="destructive">Rejected</Badge>;
      case "pending":
        return <Badge variant="warning">Pending</Badge>;
      default:
        return <Badge variant="outline" className="capitalize">{status}</Badge>;
    }
  };

  const getTypeBadge = (type: string) => {
    switch (type) {
      case "question":
        return <Badge className="bg-purple-100 text-purple-700">Question</Badge>;
      case "exam":
        return <Badge className="bg-orange-100 text-orange-700">Exam</Badge>;
      case "quiz":
      case "daily-quiz":
        return <Badge className="bg-blue-100 text-blue-700">Quiz</Badge>;
      default:
        return <Badge variant="outline" className="capitalize">{type}</Badge>;
    }
  };

  // Combine all content for recent items
  const recentItems = [
    ...content.questions.map((q: any) => ({
      id: q.id,
      title: q.question_text?.substring(0, 50) + "..." || q.title || "Untitled Question",
      type: "question",
      status: q.status || q.approval_status || "pending",
      createdAt: q.created_at || q.createdAt,
    })),
    ...regularExams.map((e: any) => ({
      id: e.id,
      title: e.exam_title || e.title || "Untitled Exam",
      type: "exam",
      status: e.status || e.is_active ? "active" : "pending",
      createdAt: e.created_at || e.createdAt,
    })),
    ...quizExams.map((e: any) => ({
      id: e.id,
      title: e.exam_title || "Untitled Quiz",
      type: "quiz",
      status: e.status || e.is_active ? "active" : "pending",
      createdAt: e.created_at || e.createdAt,
    })),
    ...content.quizzes.map((q: any) => ({
      id: q.id,
      title: q.title || "Untitled Quiz",
      type: "quiz",
      status: q.status || "active",
      createdAt: q.created_at || q.createdAt,
    })),
  ]
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
    .slice(0, 10);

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

  const hasContent = content.questions.length > 0 || content.exams.length > 0 || content.quizzes.length > 0;

  return (
    <div className="space-y-8 p-4 md:p-6 lg:p-8 animate-in fade-in duration-500">
      {/* Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">My Workspace</h1>
          <p className="text-slate-500 mt-1">Track your created content</p>
        </div>
        <div className="flex items-center gap-3">
          <Button className="bg-[#594fb6] hover:bg-[#594fb6]/90 rounded-xl font-semibold shadow-md gap-2">
            <Plus className="h-4 w-4" />
            New Content
          </Button>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {quickActions.map((action, index) => (
          <Button 
            key={index} 
            variant="outline" 
            className={`h-24 flex flex-col items-center justify-center gap-2 rounded-2xl border-0 shadow-sm hover:shadow-md transition-all duration-300 ${action.bgColor} border border-transparent hover:border-slate-200`}
            onClick={() => router.push(action.href)}
          >
            <div className={`p-2 rounded-xl bg-white shadow-sm ${action.iconColor}`}>
              <action.icon className="h-6 w-6" />
            </div>
            <span className="font-semibold text-slate-700">{action.label}</span>
          </Button>
        ))}
      </div>

      {/* Stats Cards - Showing Encoder's Own Data */}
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

      {/* Recent Content Table - Only showing encoder's own content */}
      <Card className="border-0 shadow-sm rounded-2xl overflow-hidden">
        <CardHeader className="bg-white border-b border-slate-50">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-bold text-slate-900">My Recent Content</CardTitle>
            <span className="text-sm text-slate-500">
              {recentItems.length} item{recentItems.length !== 1 ? 's' : ''}
            </span>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {!hasContent ? (
            <div className="flex flex-col h-48 items-center justify-center text-slate-400 gap-2">
              <div className="p-4 rounded-full bg-slate-50">
                <Plus className="h-6 w-6 opacity-20" />
              </div>
              <p className="text-sm font-medium">You haven't created any content yet.</p>
              <p className="text-xs">Start by creating questions, exams, or quizzes!</p>
            </div>
          ) : recentItems.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50/50 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                    <th className="py-4 px-6 text-left">Title</th>
                    <th className="py-4 px-6 text-left">Type</th>
                    <th className="py-4 px-6 text-left">Status</th>
                    <th className="py-4 px-6 text-right">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentItems.map((item) => (
                    <tr key={`${item.type}-${item.id}`} className="hover:bg-slate-50/50 transition-colors group">
                      <td className="py-4 px-6">
                        <span className="font-semibold text-slate-900 group-hover:text-[#594fb6] transition-colors">{item.title}</span>
                      </td>
                      <td className="py-4 px-6">
                        {getTypeBadge(item.type)}
                      </td>
                      <td className="py-4 px-6">{getStatusBadge(item.status)}</td>
                      <td className="py-4 px-6 text-right text-slate-500 font-medium">{formatDate(item.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex flex-col h-48 items-center justify-center text-slate-400 gap-2">
              <p className="text-sm font-medium">No recent content</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
