"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { studyAdminApi } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { 
  ChevronLeft, 
  TrendingUp, 
  TrendingDown, 
  AlertCircle, 
  Target,
  CheckCircle2,
  Trophy,
  XCircle,
  User,
  GraduationCap,
  BookOpen,
  Award,
  BrainCircuit
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function StudentPerformancePage() {
  const params = useParams();
  const router = useRouter();
  const studentId = params.id as string;

  const [performance, setPerformance] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchPerformance = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await studyAdminApi.getStudentInsights(Number(studentId));
      setPerformance(data);
    } catch (err) {
      console.error("[StudentPerformance] Fetch error:", err);
      setError((err as Error)?.message || "Failed to load performance data.");
    } finally {
      setIsLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    fetchPerformance();
  }, [fetchPerformance]);

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-10 w-48" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-96 rounded-xl" />
          <Skeleton className="h-96 rounded-xl" />
        </div>
      </div>
    );
  }

  if (error || !performance) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center">
        <AlertCircle className="h-12 w-12 text-rose-500 mb-4" />
        <h3 className="text-lg font-semibold text-slate-900">Performance Data Not Found</h3>
        <p className="text-slate-500 mb-6">{error || "The performance profile for this student could not be found."}</p>
        <Button onClick={() => router.push("/admin/users")}>
          <ChevronLeft className="mr-2 h-4 w-4" /> Back to Users
        </Button>
      </div>
    );
  }

  const { student, summary, strengths, weaknesses, blueprint_readiness } = performance;

  return (
    <div className="p-1 space-y-6 max-w-[1600px] mx-auto">
      <div className="flex items-center gap-4">
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={() => router.push("/admin/users")}
          className="text-slate-500 hover:text-slate-900 p-2"
        >
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Student Performance Profile</h1>
          <p className="text-slate-500 text-sm">Deep dive into student learning patterns and blueprint readiness</p>
        </div>
      </div>

      {/* Student & Overview Header */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <Card className="lg:col-span-1 shadow-sm border-slate-200">
          <CardContent className="pt-6 space-y-6">
            <div className="flex flex-col items-center text-center space-y-3">
              <div className="h-20 w-20 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 border-4 border-white shadow-sm">
                <User className="h-10 w-10" />
              </div>
              <div>
                <p className="font-bold text-slate-900 text-lg leading-none">{safeRender(student?.name)}</p>
                <p className="text-xs text-slate-500 mt-1">{safeRender(student?.email)}</p>
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-slate-100">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500 flex items-center gap-2">
                  <GraduationCap className="h-4 w-4" /> Department
                </span>
                <span className="font-medium text-slate-900">{safeRender(student?.department?.name || "N/A")}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500 flex items-center gap-2">
                  <BookOpen className="h-4 w-4" /> Study Plan
                </span>
                <span className="font-medium text-slate-900">
                  {student?.active_study_plan ? "Active" : "None"}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="lg:col-span-3 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Avg. Score", value: `\${summary?.average_score || 0}%`, icon: Award, color: "text-amber-600", bg: "bg-amber-50" },
            { label: "Blueprint Readiness", value: `\${summary?.blueprint_readiness || 0}%`, icon: Target, color: "text-emerald-600", bg: "bg-emerald-50" },
            { label: "Tasks Completed", value: (summary?.completed_tasks || 0).toString(), icon: CheckCircle2, color: "text-blue-600", bg: "bg-blue-50" },
            { label: "Current Rank", value: `#\${summary?.rank || "N/A"}`, icon: Trophy, color: "text-purple-600", bg: "bg-purple-50" },
          ].map((stat, i) => (
            <Card key={i} className="shadow-sm border-slate-200 overflow-hidden">
              <CardContent className="p-4 flex items-center gap-4">
                <div className={cn("p-2 rounded-lg shrink-0", stat.bg)}>
                  <stat.icon className={cn("h-5 w-5", stat.color)} />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{stat.label}</p>
                  <p className="text-xl font-bold text-slate-900 leading-tight">{stat.value}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Strengths & Weaknesses */}
        <div className="space-y-6">
          <Card className="shadow-sm border-slate-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-500" /> Knowledge Strengths
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {strengths && strengths.length > 0 ? (
                  strengths.map((s: any, i: number) => (
                    <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-emerald-50/50 border border-emerald-100">
                      <span className="text-sm font-medium text-slate-700">{safeRender(s.topic)}</span>
                      <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 hover:bg-emerald-100 font-bold">
                        {s.score}%
                      </Badge>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-400 text-center py-4">No significant strengths identified yet.</p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-sm border-slate-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                <TrendingDown className="h-4 w-4 text-rose-500" /> Knowledge Gaps
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {weaknesses && weaknesses.length > 0 ? (
                  weaknesses.map((w: any, i: number) => (
                    <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-rose-50/50 border border-rose-100">
                      <span className="text-sm font-medium text-slate-700">{safeRender(w.topic)}</span>
                      <Badge className="bg-rose-100 text-rose-700 border-rose-200 hover:bg-rose-100 font-bold">
                        {w.score}%
                      </Badge>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-400 text-center py-4">No significant gaps identified yet.</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Blueprint Readiness */}
        <Card className="shadow-sm border-slate-200 h-full">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <BrainCircuit className="h-4 w-4 text-indigo-500" /> Blueprint Readiness
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              <div className="flex items-center justify-center py-6">
                <div className="relative h-40 w-40 flex items-center justify-center">
                  <svg className="h-full w-full transform -rotate-90">
                    <circle
                      cx="80"
                      cy="80"
                      r="70"
                      stroke="currentColor"
                      strokeWidth="12"
                      fill="transparent"
                      className="text-slate-100"
                    />
                    <circle
                      cx="80"
                      cy="80"
                      r="70"
                      stroke="currentColor"
                      strokeWidth="12"
                      fill="transparent"
                      strokeDasharray={2 * Math.PI * 70}
                      strokeDashoffset={2 * Math.PI * 70 * (1 - (summary?.blueprint_readiness || 0) / 100)}
                      strokeLinecap="round"
                      className="text-indigo-600 transition-all duration-1000 ease-out"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-3xl font-black text-slate-900">{summary?.blueprint_readiness || 0}%</span>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Ready</span>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                {blueprint_readiness && blueprint_readiness.map((area: any, i: number) => (
                  <div key={i} className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-700">{safeRender(area.area_name)}</span>
                      <span className="font-bold text-slate-900">{area.readiness}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div 
                        className={cn(
                          "h-full transition-all duration-500",
                          area.readiness >= 80 ? "bg-emerald-500" : 
                          area.readiness >= 50 ? "bg-amber-500" : 
                          "bg-rose-500"
                        )} 
                        style={{ width: `\${area.readiness}%` }} 
                      />
                    </div>
                  </div>
                ))}
                {(!blueprint_readiness || blueprint_readiness.length === 0) && (
                  <p className="text-sm text-slate-400 text-center py-4">No blueprint data available.</p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
