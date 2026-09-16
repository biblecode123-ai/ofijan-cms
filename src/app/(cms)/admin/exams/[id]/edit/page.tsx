"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ExamEditor } from "@/components/admin/exam-editor";
import { examApi, type Exam } from "@/lib/api";
import { Loader2 } from "lucide-react";

export default function EditExamPage() {
  const params = useParams();
  const examId = Number(params.id);

  const [exam, setExam] = useState<Exam | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!Number.isFinite(examId) || examId <= 0) {
      setError("Invalid exam id.");
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    examApi
      .getById(examId)
      .then((data) => {
        if (cancelled) return;
        setExam((data as any)?.data ?? data);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("[EditExamPage] Failed to load exam:", err);
        setError(err?.message || "Failed to load exam.");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [examId]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  if (error || !exam) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-2">
        <p className="text-sm font-semibold text-red-500">{error || "Exam not found."}</p>
      </div>
    );
  }

  return <ExamEditor role="admin" initialData={exam} isEditing />;
}
