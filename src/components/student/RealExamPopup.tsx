"use client";

import React, { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Clock, Shield, X, AlertCircle } from "lucide-react";
import { realExamApi, examApi } from "@/lib/api";

interface RealExam {
  id: number;
  exam_title: string;
  category: {
    id: number;
    category_name: string;
    slug: string;
    is_real_exam: boolean;
  };
  total_time: number;
  total_questions: number;
  is_active: boolean;
  active_from?: string;
  active_until?: string;
  description?: string;
  attempts_count?: number;
  user_attempted?: boolean;
}

interface RealExamPopupProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onExamStart: (examId: number) => void;
}

export function RealExamPopup({ open, onOpenChange, onExamStart }: RealExamPopupProps) {
  const [exams, setExams] = useState<RealExam[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dismissedExams, setDismissedExams] = useState<Set<number>>(new Set());

  // Load eligible Real Exams
  useEffect(() => {
    if (!open) return;

    const loadEligibleExams = async () => {
      setLoading(true);
      setError(null);

      try {
        // Fetch all available exams
        const allExams = await examApi.getAvailable();

        // Filter for Real Exams that:
        // 1. Have a Real Exam category (slug = 'real-exam' or is_real_exam = true)
        // 2. Are active
        // 3. Are within the active window
        // 4. Have not been attempted by the student (if attempt limit = 1)
        const now = new Date();
        const eligible = allExams.filter((exam: any) => {
          const isRealExam =
            exam.category?.slug === "real-exam" || exam.category?.is_real_exam === true;

          if (!isRealExam) return false;
          if (!exam.is_active) return false;

          // Check active window
          if (exam.active_from && new Date(exam.active_from) > now) return false;
          if (exam.active_until && new Date(exam.active_until) < now) return false;

          // Check if already attempted (for one-attempt policy)
          if (exam.user_attempted) return false;

          return true;
        });

        setExams(eligible);
      } catch (err: any) {
        console.error("Failed to load eligible Real Exams:", err);
        setError(err?.message || "Failed to load exams.");
      } finally {
        setLoading(false);
      }
    };

    loadEligibleExams();
  }, [open]);

  const handleDismiss = (examId: number) => {
    setDismissedExams((prev) => new Set([...prev, examId]));
  };

  const handleStart = (examId: number) => {
    onExamStart(examId);
    onOpenChange(false);
  };

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  };

  const filteredExams = exams.filter((exam) => !dismissedExams.has(exam.id));

  if (filteredExams.length === 0 && !loading && !error) {
    return null; // Don't show popup if no eligible exams
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Shield className="h-6 w-6 text-primary" />
            <DialogTitle className="text-xl">Real Exams Available</DialogTitle>
          </div>
          <DialogDescription>
            You have eligible Real Exams to attempt. These exams enforce a strict one-attempt policy.
          </DialogDescription>
        </DialogHeader>

        {loading && (
          <div className="flex items-center justify-center py-8">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2" />
              <p className="text-sm text-slate-500">Loading exams...</p>
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 p-4 bg-red-50 border border-red-200 rounded-lg">
            <AlertCircle className="h-5 w-5 text-red-500" />
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        {!loading && !error && filteredExams.length > 0 && (
          <div className="space-y-4 py-4">
            {filteredExams.map((exam) => (
              <div
                key={exam.id}
                className="p-4 border border-slate-200 rounded-lg hover:border-primary/50 transition-colors"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="font-semibold text-slate-900">{exam.exam_title}</h3>
                      <Badge className="bg-purple-100 text-purple-700">Real Exam</Badge>
                    </div>

                    {exam.description && (
                      <p className="text-sm text-slate-600 mb-3">{exam.description}</p>
                    )}

                    <div className="flex flex-wrap gap-4 text-sm text-slate-500">
                      <div className="flex items-center gap-1">
                        <Clock className="h-4 w-4" />
                        <span>{formatDuration(exam.total_time)}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span>{exam.total_questions} questions</span>
                      </div>
                    </div>

                    <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                      <p className="text-xs text-amber-800">
                        <strong>Important:</strong> This is a Real Exam with a one-attempt policy. Once started, you cannot
                        retake it. Make sure you have a stable internet connection and enough time.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <Button
                      onClick={() => handleStart(exam.id)}
                      className="whitespace-nowrap"
                    >
                      Start Exam
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDismiss(exam.id)}
                    >
                      <X className="h-4 w-4 mr-1" />
                      Dismiss
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && !error && filteredExams.length === 0 && (
          <div className="text-center py-8">
            <Shield className="h-12 w-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500">No eligible Real Exams available at this time.</p>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
