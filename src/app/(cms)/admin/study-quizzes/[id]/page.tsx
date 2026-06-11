"use client";

import React, { useEffect, useState } from "react";
import { studyAdminApi } from "@/lib/api";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";

interface Answer {
  question_text: string;
  is_correct: boolean;
  selectedOption?: { option_text: string };
  question?: {
    options?: Array<{ option_text: string; is_correct: boolean }>;
  };
}

interface QuizDetail {
  id: number;
  score: number;
  size: number;
  student?: { name: string };
  task?: { title: string };
  answers?: Answer[];
}

export default function AdminStudyQuizDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [quiz, setQuiz] = useState<QuizDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const id = params?.id;
    if (!id) return;

    const fetchDetail = async () => {
      try {
        setLoading(true);
        const response: any = await studyAdminApi.getQuizDetail(Number(id));
        setQuiz(response?.data ?? response ?? null);
      } catch (err: any) {
        console.error("[StudyQuizDetail] Fetch error:", err);
        toast.error("Failed to load quiz details");
        setQuiz(null);
      } finally {
        setLoading(false);
      }
    };

    fetchDetail();
  }, [params?.id]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-8 w-64" />
        </div>
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-40" />
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <Skeleton className="h-20" />
              <Skeleton className="h-20" />
              <Skeleton className="h-20" />
              <Skeleton className="h-20" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-48" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!quiz) {
    return (
      <div className="space-y-6">
        <Button variant="outline" size="sm" onClick={() => router.push("/admin/study-quizzes")}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Quizzes
        </Button>
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-lg border border-dashed border-slate-200">
          <p className="font-bold text-slate-800 tracking-tight text-lg">Quiz not found</p>
          <p className="text-sm text-slate-400 mt-1">The requested quiz could not be loaded.</p>
        </div>
      </div>
    );
  }

  const percentage = quiz.size > 0 ? ((quiz.score / quiz.size) * 100).toFixed(1) : "0.0";

  const findCorrectOption = (answer: Answer): string => {
    const options = answer.question?.options;
    if (!options) return "N/A";
    const correct = options.find((o) => o.is_correct);
    return correct?.option_text ?? "N/A";
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="sm" onClick={() => router.push("/admin/study-quizzes")}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Quizzes
        </Button>
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Quiz Result {quiz.student?.name ? `- ${quiz.student.name}` : `#${quiz.id}`}
          </h2>
          {quiz.task?.title && (
            <p className="text-sm text-slate-500 mt-1">{quiz.task.title}</p>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Quiz Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-slate-50 rounded-lg p-4 text-center">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Score</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{quiz.score}</p>
            </div>
            <div className="bg-slate-50 rounded-lg p-4 text-center">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Correct</p>
              <p className="text-2xl font-bold text-green-600 mt-1">{quiz.score}</p>
            </div>
            <div className="bg-slate-50 rounded-lg p-4 text-center">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Wrong</p>
              <p className="text-2xl font-bold text-red-600 mt-1">{quiz.size - quiz.score}</p>
            </div>
            <div className="bg-slate-50 rounded-lg p-4 text-center">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Percentage</p>
              <p className="text-2xl font-bold text-[#594fb6] mt-1">{percentage}%</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Question Breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          {!quiz.answers || quiz.answers.length === 0 ? (
            <p className="text-slate-500 text-center py-8">No answers recorded for this quiz.</p>
          ) : (
            <div className="space-y-4">
              {quiz.answers.map((answer, index) => (
                <div
                  key={index}
                  className="flex items-start gap-4 p-4 rounded-lg border border-slate-200 bg-white"
                >
                  <div className="mt-0.5 shrink-0">
                    {answer.is_correct ? (
                      <CheckCircle2 className="h-5 w-5 text-green-500" />
                    ) : (
                      <XCircle className="h-5 w-5 text-red-500" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900">
                      {answer.question_text}
                    </p>
                    <div className="mt-2 space-y-1 text-sm">
                      <p>
                        <span className="text-slate-500">Selected: </span>
                        <span className={answer.is_correct ? "text-green-600 font-medium" : "text-red-600 font-medium"}>
                          {answer.selectedOption?.option_text ?? "N/A"}
                        </span>
                      </p>
                      {!answer.is_correct && (
                        <p>
                          <span className="text-slate-500">Correct: </span>
                          <span className="text-green-600 font-medium">
                            {findCorrectOption(answer)}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
