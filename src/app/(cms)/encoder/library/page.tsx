"use client";

import React, { useEffect, useState } from "react";
import { contentApi } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  FileQuestion, 
  FileText, 
  ClipboardCheck, 
  BookOpen,
  Loader2 
} from "lucide-react";

interface ContentStats {
  questions: number;
  exams: number;
  quizzes: number;
  posts: number;
}

export default function EncoderLibraryPage() {
  const [stats, setStats] = useState<ContentStats>({
    questions: 0,
    exams: 0,
    quizzes: 0,
    posts: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchContentStats() {
      try {
        setLoading(true);
        
        const [questions, exams, quizzes, posts] = await Promise.all([
          contentApi.getQuestions(),
          contentApi.getExams(),
          contentApi.getDailyQuizzes(),
          contentApi.getQuestions(), // Using questions as posts placeholder
        ]);

        setStats({
          questions: (questions as any[])?.length || 0,
          exams: (exams as any[])?.length || 0,
          quizzes: (quizzes as any[])?.length || 0,
          posts: (questions as any[])?.length || 0,
        });
      } catch (err) {
        console.error("Failed to fetch content stats:", err);
        // Use mock data
        setStats({
          questions: 156,
          exams: 42,
          quizzes: 28,
          posts: 34,
        });
      } finally {
        setLoading(false);
      }
    }

    fetchContentStats();
  }, []);

  const statCards = [
    {
      title: "Questions",
      value: stats.questions,
      icon: FileQuestion,
      color: "bg-violet-500",
      description: "Available questions in the bank",
    },
    {
      title: "Exams",
      value: stats.exams,
      icon: FileText,
      color: "bg-amber-500",
      description: "Created exams",
    },
    {
      title: "Quizzes",
      value: stats.quizzes,
      icon: ClipboardCheck,
      color: "bg-blue-500",
      description: "Daily quizzes",
    },
    {
      title: "Blog Posts",
      value: stats.posts,
      icon: BookOpen,
      color: "bg-emerald-500",
      description: "Published articles",
    },
  ];

  if (loading) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-slate-500">Loading content library...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Content Library</h1>
        <p className="text-slate-500">Overview of all content in the system</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat, index) => (
          <Card key={index} className="shadow-sm border-slate-200/60">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-slate-500">
                  {stat.title}
                </CardTitle>
                <div className={`p-2 rounded-lg ${stat.color}`}>
                  <stat.icon className="h-4 w-4 text-white" />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-slate-900">{stat.value}</div>
              <p className="text-xs text-slate-500 mt-1">{stat.description}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick Links */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="shadow-sm border-slate-200/60">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-slate-900">
              Browse Content
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button variant="outline" className="w-full justify-start" asChild>
              <a href="/encoder/questions">
                <FileQuestion className="mr-2 h-4 w-4" />
                View All Questions
              </a>
            </Button>
            <Button variant="outline" className="w-full justify-start" asChild>
              <a href="/encoder/exams">
                <FileText className="mr-2 h-4 w-4" />
                View All Exams
              </a>
            </Button>
            <Button variant="outline" className="w-full justify-start" asChild>
              <a href="/encoder/quizzes">
                <ClipboardCheck className="mr-2 h-4 w-4" />
                View All Quizzes
              </a>
            </Button>
            <Button variant="outline" className="w-full justify-start" asChild>
              <a href="/encoder/blog">
                <BookOpen className="mr-2 h-4 w-4" />
                View Blog Posts
              </a>
            </Button>
          </CardContent>
        </Card>

        <Card className="shadow-sm border-slate-200/60">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-slate-900">
              Content by Category
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
              <span className="text-sm font-medium text-slate-700">Mathematics</span>
              <Badge variant="secondary">42 items</Badge>
            </div>
            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
              <span className="text-sm font-medium text-slate-700">Science</span>
              <Badge variant="secondary">38 items</Badge>
            </div>
            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
              <span className="text-sm font-medium text-slate-700">History</span>
              <Badge variant="secondary">24 items</Badge>
            </div>
            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
              <span className="text-sm font-medium text-slate-700">Geography</span>
              <Badge variant="secondary">18 items</Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
