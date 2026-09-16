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
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  BrainCircuit,
  Trophy,
  Clock,
  User,
  Target
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function StudyQuizDetailPage() {
  const params = useParams();
  const router = useRouter();
  const quizId = params.id as string;

  const [quiz, setQuiz] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchQuizDetails = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await studyAdminApi.getQuizDetail(Number(quizId));
      setQuiz(data);
    } catch (err) {
      console.error("[StudyQuizDetail] Fetch error:", err);
      setError((err as Error)?.message || "Failed to load quiz details.");
    } finally {
      setIsLoading(false);
    }
  }, [quizId]);

  useEffect(() => {
    fetchQuizDetails();
  }, [fetchQuizDetails]);

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-10 w-48" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
        </div>
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  if (error || !quiz) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center">
        <AlertCircle className="h-12 w-12 text-rose-500 mb-4" />
        <h3 className="text-lg font-semibold text-slate-900">Quiz Analysis Not Found</h3>
        <p className="text-slate-500 mb-6">{error || "The requested quiz details could not be found."}</p>
        <Button onClick={() => router.push("/admin/study-quizzes")}>
          <ChevronLeft className="mr-2 h-4 w-4" /> Back to Quizzes
        </Button>
      </div>
    );
  }

  const score = quiz.score || 0;
  const correct = quiz.correct_answers || 0;
  const total = quiz.total_questions || 0;

  return (
    <div className="p-1 space-y-6 max-w-[1600px] mx-auto">
      <div className="flex items-center gap-4">
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={() => router.push("/admin/study-quizzes")}
          className="text-slate-500 hover:text-slate-900 p-2"
        >
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Quiz Detailed Analysis</h1>
          <p className="text-slate-500 text-sm">Comprehensive review of student answers and performance</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Score Summary */}
        <Card className="lg:col-span-1 shadow-sm border-slate-200">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold text-slate-400 uppercase tracking-widest">Performance Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
                <User className="h-6 w-6 text-slate-600" />
              </div>
              <div className="min-w-0">
                <p className="font-bold text-slate-900 truncate">{safeRender(quiz.student?.name || "Unknown Student")}</p>
                <p className="text-xs text-slate-500 truncate">{safeRender(quiz.student?.email || "")}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 text-center">
                <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Final Score</p>
                <p className={cn(
                  "text-2xl font-bold",
                  score >= 80 ? "text-emerald-600" : 
                  score >= 50 ? "text-amber-600" : 
                  "text-rose-600"
                )}>{score}%</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 text-center">
                <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Accuracy</p>
                <p className="text-2xl font-bold text-slate-900">{correct} / {total}</p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500 flex items-center gap-2">
                  <Target className="h-4 w-4" /> Quiz Name
                </span>
                <span className="font-medium text-slate-900">{safeRender(quiz.quiz_name || "N/A")}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500 flex items-center gap-2">
                  <BrainCircuit className="h-4 w-4" /> Difficulty
                </span>
                <Badge variant="outline" className="text-slate-600 border-slate-200">
                  {safeRender(quiz.difficulty || "Normal")}
                </Badge>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500 flex items-center gap-2">
                  <Clock className="h-4 w-4" /> Completed At
                </span>
                <span className="font-medium text-slate-900">{quiz.completed_at ? new Date(quiz.completed_at).toLocaleDateString() : "N/A"}</span>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-bold text-slate-700">Score Visualization</span>
                <span className="text-sm font-bold text-[#594fb6]">{score}%</span>
              </div>
              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div 
                  className={cn(
                    "h-full transition-all duration-500",
                    score >= 80 ? "bg-emerald-500" : 
                    score >= 50 ? "bg-amber-500" : 
                    "bg-rose-500"
                  )} 
                  style={{ width: `\${score}%` }} 
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Answer Analysis */}
        <Card className="lg:col-span-2 shadow-sm border-slate-200">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold text-slate-400 uppercase tracking-widest">Answer Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50/50">
                  <TableRow className="hover:bg-transparent border-b-slate-100">
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Question</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Student Answer</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Correct Answer</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Result</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {quiz.answers && quiz.answers.length > 0 ? (
                    quiz.answers.map((ans: any, i: number) => (
                      <TableRow key={i} className="group hover:bg-slate-50/50 transition-colors">
                        <TableCell className="py-3 px-4">
                          <div className="text-sm text-slate-900 font-medium max-w-md line-clamp-3">
                            {safeRender(ans.question_text)}
                          </div>
                        </TableCell>
                        <TableCell className="py-3 px-4">
                          <span className={cn(
                            "text-xs font-medium",
                            ans.is_correct ? "text-emerald-600" : "text-rose-600"
                          )}>
                            {safeRender(ans.student_answer || "Skipped")}
                          </span>
                        </TableCell>
                        <TableCell className="py-3 px-4">
                          <span className="text-xs font-medium text-slate-600">
                            {safeRender(ans.correct_answer)}
                          </span>
                        </TableCell>
                        <TableCell className="py-3 px-4">
                          {ans.is_correct ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                          ) : (
                            <XCircle className="h-4 w-4 text-rose-500" />
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={4} className="h-32 text-center text-slate-400 text-sm">
                        No answer data available for this quiz.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
