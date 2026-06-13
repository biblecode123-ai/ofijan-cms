"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { studyAdminApi, type User } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  ArrowLeft, 
  Trophy, 
  AlertTriangle, 
  TrendingUp, 
  Target, 
  GraduationCap, 
  CheckCircle2,
  BookOpen,
  Zap,
  BarChart3
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function StudentPerformanceProfile() {
  const params = useParams();
  const router = useRouter();
  const studentId = parseInt(params.id as string);
  
  const [insights, setInsights] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadInsights = async () => {
      try {
        setLoading(true);
        const data = await studyAdminApi.getStudentInsights(studentId);
        setInsights(data);
      } catch (err) {
        console.error("[StudentPerformance] Error:", err);
        setError("Failed to load performance profile.");
      } finally {
        setLoading(false);
      }
    };
    loadInsights();
  }, [studentId]);

  if (loading) {
    return (
      <div className="space-y-6 max-w-6xl mx-auto p-4 md:p-8">
        <div className="flex items-center gap-4 mb-8">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-4 w-40" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-32 rounded-3xl" />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-64 rounded-3xl" />
          <Skeleton className="h-64 rounded-3xl" />
        </div>
        <Skeleton className="h-64 rounded-3xl" />
      </div>
    );
  }

  if (error || !insights) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-8 text-center">
        <Trophy className="h-12 w-12 text-rose-500 mb-4" />
        <h2 className="text-xl font-bold text-slate-900">{error || "Profile not found"}</h2>
        <p className="text-slate-500 mb-6">Performance data for this student is not available.</p>
        <Button onClick={() => router.push("/admin/study-plans")} variant="outline">
          Return to Study Plans
        </Button>
      </div>
    );
  }

  const {
    student,
    metrics,
    strengths,
    weaknesses,
    blueprint_readiness,
  } = insights;

  return (
    <div className="space-y-8 max-w-6xl mx-auto p-4 md:p-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => router.push("/admin/study-plans")} 
            className="rounded-2xl hover:bg-slate-100 shrink-0"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <Trophy className="h-6 w-6 text-amber-500" />
              Student Performance Profile
            </h1>
            <p className="text-sm text-slate-500">Comprehensive analysis of learning behavior and readiness</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge className="bg-indigo-100 text-indigo-700 border-indigo-200 font-bold px-3 py-1 rounded-full">
            Student ID: {studentId}
          </Badge>
        </div>
      </div>

      {/* Student Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Active Plans", value: metrics.active_plans, icon: BookOpen, color: "text-blue-600", bg: "bg-blue-50" },
          { label: "Total Quizzes", value: metrics.total_quizzes, icon: Target, color: "text-purple-600", bg: "bg-purple-50" },
          { label: "Average Score", value: \`\${metrics.average_score}%\`, icon: Trophy, color: "text-amber-600", bg: "bg-amber-50" },
          { label: "Completion Rate", value: \`\${metrics.completion_rate}%\`, icon: CheckCircle2, color: "text-emerald-600", bg: "bg-emerald-50" },
        ].map((stat, i) => (
          <Card className="border-none shadow-sm rounded-2xl overflow-hidden bg-white">
            <CardContent className="p-4 flex items-center gap-4">
              <div className={cn("p-2 rounded-lg", stat.bg)}>
                <stat.icon className={cn("h-5 w-5", stat.color)} />
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{stat.label}</p>
                <p className="text-lg font-bold text-slate-900 leading-tight">{stat.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Strength Analysis */}
        <Card className="border-none shadow-md rounded-3xl overflow-hidden bg-white">
          <CardHeader className="bg-emerald-50/50 border-b border-emerald-100">
            <CardTitle className="text-lg flex items-center gap-2 text-emerald-800">
              <TrendingUp className="h-5 w-5 text-emerald-600" />
              Strength Analysis
            </CardTitle>
            <CardDescription className="text-emerald-600/70">Areas where the student excels</CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            {['courses', 'chapters', 'topics'].map((level) => (
              <div key={level} className="space-y-3">
                <p className="text-xs font-black text-slate-400 uppercase tracking-widest">{level}</p>
                <div className="flex flex-wrap gap-2">
                  {strengths[level]?.map((item: any, idx: number) => (
                    <Badge key={idx} className="bg-emerald-100 text-emerald-700 border-emerald-200 font-bold px-3 py-1 rounded-lg">
                      {safeRender(item.name || item)}
                    </Badge>
                  )) || <span className="text-xs text-slate-400 italic">No data available</span>}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Weakness Analysis */}
        <Card className="border-none shadow-md rounded-3xl overflow-hidden bg-white">
          <CardHeader className="bg-rose-50/50 border-b border-rose-100">
            <CardTitle className="text-lg flex items-center gap-2 text-rose-800">
              <AlertTriangle className="h-5 w-5 text-rose-600" />
              Weakness Analysis
            </CardTitle>
            <CardDescription className="text-rose-600/70">Areas requiring immediate attention</CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            {['courses', 'chapters', 'topics'].map((level) => (
              <div key={level} className="space-y-3">
                <p className="text-xs font-black text-slate-400 uppercase tracking-widest">{level}</p>
                <div className="flex flex-wrap gap-2">
                  {weaknesses[level]?.map((item: any, idx: number) => (
                    <Badge key={idx} className="bg-rose-100 text-rose-700 border-rose-200 font-bold px-3 py-1 rounded-lg">
                      {safeRender(item.name || item)}
                    </Badge>
                  )) || <span className="text-xs text-slate-400 italic">No data available</span>}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Blueprint Readiness */}
      <Card className="border-none shadow-xl rounded-3xl overflow-hidden bg-white">
        <CardHeader className="bg-indigo-50/50 border-b border-indigo-100">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg flex items-center gap-2 text-indigo-900">
                <Zap className="h-5 w-5 text-indigo-600" />
                Blueprint Readiness
              </CardTitle>
              <CardDescription className="text-indigo-600/70">Exit Exam preparation tracking</CardDescription>
            </div>
            <div className="text-right">
              <p className="text-3xl font-black text-indigo-600">{blueprint_readiness?.estimated_readiness}%</p>
              <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest">Total Readiness</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-6 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-700">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Covered Chapters
              </div>
              <div className="flex flex-wrap gap-2">
                {blueprint_readiness?.covered_chapters?.map((ch: any, idx: number) => (
                  <Badge key={idx} variant="outline" className="text-slate-600 border-slate-200 text-[10px]">
                    {safeRender(ch.name)}
                  </Badge>
                ))}
              </div>
            </div>
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-700">
                <Clock className="h-4 w-4 text-slate-400" />
                Not Started
              </div>
              <div className="flex flex-wrap gap-2">
                {blueprint_readiness?.not_started_chapters?.map((ch: any, idx: number) => (
                  <Badge key={idx} variant="outline" className="text-slate-400 border-slate-100 text-[10px]">
                    {safeRender(ch.name)}
                  </Badge>
                ))}
              </div>
            </div>
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-700">
                <AlertTriangle className="h-4 w-4 text-rose-500" />
                Weak Blueprint Areas
              </div>
              <div className="flex flex-wrap gap-2">
                {blueprint_readiness?.weak_areas?.map((area: any, idx: number) => (
                  <Badge key={idx} className="bg-rose-100 text-rose-700 border-rose-200 font-bold text-[10px]">
                    {safeRender(area.name)}
                  </Badge>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-bold text-slate-700">Overall Blueprint Coverage</span>
              <span className="text-sm font-black text-indigo-600">{blueprint_readiness?.coverage_percentage}%</span>
            </div>
            <div className="h-4 w-full bg-slate-100 rounded-full overflow-hidden">
              <div 
                className="h-full bg-indigo-600 transition-all duration-1000" 
                style={{ width: \`\${blueprint_readiness?.coverage_percentage}%\` }} 
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
