"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { studyAdminApi } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  ArrowLeft, 
  CheckCircle2, 
  XCircle, 
  HelpCircle, 
  BookOpen, 
  User, 
  Calendar, 
  Trophy
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function QuizDetailPage() {
  const params = useParams();
  const router = useRouter();
  const quizId = parseInt(params.id as string);
  
  const [quiz, setQuiz] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadQuiz = async () => {
      try {
        setLoading(true);
        const data = await studyAdminApi.getQuizDetail(quizId);
        setQuiz(data);
      } catch (err) {
        console.error("[QuizDetail] Error:", err);
        setError("Failed to load quiz details.");
      } finally {
        setLoading(false);
      }
    };
    loadQuiz();
  }, [quizId]);

  if (loading) {
    return (
      <div className="space-y-6 max-w-4xl mx-auto p-4 md:p-8">
        <div className="flex items-center gap-4 mb-8">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-4 w-40" />
          </div>
        </div>
        <Skeleton className="h-32 rounded-3xl" />
        <div className="space-y-4">
          {[1, 2, 3, 4, 5].map(i => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !quiz) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-8 text-center">
        <HelpCircle className="h-12 w-12 text-rose-500 mb-4" />
        <h2 className="text-xl font-bold text-slate-900">{error || "Quiz not found"}</h2>
        <p className="text-slate-500 mb-6">The requested quiz performance data could not be retrieved.</p>
        <Button onClick={() => router.push("/admin/study-quizzes")} variant="outline">
          Return to Performance List
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-4xl mx-auto p-4 md:p-8">
      {/* Navigation */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => router.push("/admin/study-quizzes")} 
            className="rounded-2xl hover:bg-slate-100 shrink-0"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <Trophy className="h-6 w-6 text-amber-500" />
              Quiz Analysis
            </h1>
            <p className="text-sm text-slate-500">Detailed answer breakdown for student performance</p>
          </div>
        </div>
        <Badge className="bg-slate-100 text-slate-700 border-slate-200 font-bold px-3 py-1 rounded-full">
          Score: {quiz.score}%
        </Badge>
      </div>

      {/* Summary Header */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="border-none shadow-md rounded-3xl overflow-hidden bg-white">
          <CardContent className="p-6 flex flex-col items-center text-center space-y-2">
            <User className="h-6 w-6 text-slate-400 mb-1" />
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Student</p>
            <p className="text-lg font-bold text-slate-900">{safeRender(quiz.student?.name)}</p>
          </CardContent>
        </Card>
        <Card className="border-none shadow-md rounded-3xl overflow-hidden bg-white">
          <CardContent className="p-6 flex flex-col items-center text-center space-y-2">
            <BookOpen className="h-6 w-6 text-slate-400 mb-1" />
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Content</p>
            <p className="text-sm font-bold text-slate-900">{safeRender(quiz.task?.title || "General Topic")}</p>
          </CardContent>
        </Card>
        <Card className="border-none shadow-md rounded-3xl overflow-hidden bg-white">
          <CardContent className="p-6 flex flex-col items-center text-center space-y-2">
            <Calendar className="h-6 w-6 text-slate-400 mb-1" />
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Date</p>
            <p className="text-sm font-bold text-slate-900">{quiz.created_at ? new Date(quiz.created_at).toLocaleDateString() : "N/A"}</p>
          </CardContent>
        </Card>
      </div>

      {/* Answer Breakdown */}
      <Card className="border-none shadow-xl rounded-3xl overflow-hidden">
        <CardHeader className="bg-slate-50/50 border-b border-slate-100">
          <CardTitle className="text-lg">Question Breakdown</CardTitle>
          <CardDescription>Review each question, the student's response, and the correct answer.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-slate-100">
            {quiz.answers && quiz.answers.length > 0 ? (
              quiz.answers.map((ans: any, idx: number) => {
                const isCorrect = ans.is_correct;
                return (
                  <div key={idx} className="p-6 hover:bg-slate-50/50 transition-colors">
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <span className="flex items-center justify-center h-6 w-6 rounded-full bg-slate-100 text-slate-500 text-[10px] font-bold">
                          {idx + 1}
                        </span>
                        <h4 className="font-bold text-slate-800 leading-relaxed">
                          {safeRender(ans.question?.question_text)}
                        </h4>
                      </div>
                      {isCorrect ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                      ) : (
                        <XCircle className="h-5 w-5 text-rose-500" />
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Student Answer</p>
                        <div className={cn(
                          "p-3 rounded-xl text-sm font-medium border",
                          isCorrect ? "bg-emerald-50 text-emerald-700 border-emerald-100" : "bg-rose-50 text-rose-700 border-rose-100"
                        )}>
                          {safeRender(ans.selectedOption?.option_text || "No answer provided")}
                        </div>
                      </div>
                      <div className="space-y-2">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Correct Answer</p>
                        <div className="p-3 rounded-xl text-sm font-medium border bg-slate-50 text-slate-700 border-slate-100">
                          {safeRender(ans.question?.options?.find((o: any) => o.is_correct)?.option_text || "N/A")}
                        </div>
                      </div>
                    </div>
                    
                    {ans.question?.explanation && (
                      <div className="mt-4 p-3 rounded-xl bg-blue-50/50 border border-blue-100 text-xs text-blue-700 leading-relaxed">
                        <span className="font-bold mr-1">Explanation:</span> {safeRender(ans.question.explanation)}
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="py-20 text-center space-y-3">
                <div className="mx-auto w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                  <HelpCircle className="h-8 w-8" />
                </div>
                <p className="text-slate-500 font-medium">No answer data available for this quiz.</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
