"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { contentApi, categoryApi } from "@/lib/api";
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
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchContentStats() {
      try {
        setLoading(true);
        
        const [questions, exams, quizzes, posts, categoriesData] = await Promise.all([
          contentApi.getQuestions(),
          contentApi.getExams(),
          contentApi.getDailyQuizzes(),
          contentApi.getQuestions(), // Using questions as posts placeholder
          categoryApi.getAll().catch(() => []),
        ]);

        setStats({
          questions: (questions as any[])?.length || 0,
          exams: (exams as any[])?.length || 0,
          quizzes: (quizzes as any[])?.length || 0,
          posts: (posts as any[])?.length || 0,
        });

        // Calculate category counts from real data
        const questionsList = (questions as any[]) || [];
        const categoryMap = new Map();
        
        questionsList.forEach((q: any) => {
          const catId = q.topic?.category_id || q.category_id;
          if (catId) {
            const existing = categoryMap.get(catId) || 0;
            categoryMap.set(catId, existing + 1);
          }
        });

        // Map categories with counts
        const categoriesWithCounts = (categoriesData || []).map((cat: any) => ({
          ...cat,
          count: categoryMap.get(cat.id) || 0,
        })).sort((a: any, b: any) => b.count - a.count);

        setCategories(categoriesWithCounts);
      } catch (err) {
        console.error("Failed to fetch content stats:", err);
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
              <Link href="/encoder/questions">
                <FileQuestion className="mr-2 h-4 w-4" />
                View All Questions
              </Link>
            </Button>
            <Button variant="outline" className="w-full justify-start" asChild>
              <Link href="/encoder/exams">
                <FileText className="mr-2 h-4 w-4" />
                View All Exams
              </Link>
            </Button>
            <Button variant="outline" className="w-full justify-start" asChild>
              <Link href="/encoder/quizzes">
                <ClipboardCheck className="mr-2 h-4 w-4" />
                View All Quizzes
              </Link>
            </Button>
            <Button variant="outline" className="w-full justify-start" asChild>
              <Link href="/encoder/blog">
                <BookOpen className="mr-2 h-4 w-4" />
                View Blog Posts
              </Link>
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
            {categories.length > 0 ? (
              categories.slice(0, 6).map((cat: any) => (
                <div key={cat.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                  <span className="text-sm font-medium text-slate-700">{cat.name || cat.category_name || 'Unnamed'}</span>
                  <Badge variant="secondary">{cat.count || 0} items</Badge>
                </div>
              ))
            ) : (
              <div className="text-center text-slate-500 py-4">No categories available</div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
