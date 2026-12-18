"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { 
  ArrowLeft, 
  AlertCircle,
  Loader2
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import QuestionEditor from "@/components/questions/QuestionEditor";
import { examApi } from "@/lib/api";
import { type Exam } from "@/lib/api";

export default function AdminCreateQuestionPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [exams, setExams] = useState<Exam[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<number>(0);
  // The editor opens only when "Open question editor" is pressed.
  const [editorOpen, setEditorOpen] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const examsData = await examApi.getAll();
        setExams(examsData || []);
      } catch (err: any) {
        toast.error(err?.message || "Failed to load exams");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-[#594fb6]" />
        <p className="text-sm text-[#6E6D78]">Loading exams...</p>
      </div>
    </div>
  );

  if (editorOpen && selectedExamId > 0) {
    return (
      <div>
        <QuestionEditor
          examId={selectedExamId}
          onSuccess={() => {
            router.push("/admin/questions");
          }}
          onCancel={() => setEditorOpen(false)}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 pb-12">
      <div className="flex items-center gap-3 border-b border-[#E0E1DA] pb-5">
        <Button variant="outline" size="icon" onClick={() => router.push("/admin/questions")} className="bg-white">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#D99A1E]">Question bank</p>
          <h1 className="mt-1 font-display text-[26px] font-semibold leading-none tracking-[-0.025em] text-[#1B1A22]">
            Add a question
          </h1>
          <p className="mt-2 text-sm text-[#6E6D78]">
            Pick the exam that should receive this question.
          </p>
        </div>
      </div>

      <Card className="cms-panel">
        <CardHeader className="border-b border-[#E0E1DA] pb-4">
          <CardTitle className="font-display text-lg font-semibold text-[#1B1A22]">Destination exam</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          <select 
            className="h-10 w-full rounded-lg border border-[#D9DBD2] bg-white px-3 text-sm text-[#1B1A22] outline-none focus:border-primary"
            value={selectedExamId} 
            onChange={e => setSelectedExamId(Number(e.target.value))}
          >
            <option value={0}>Select an exam</option>
            {exams.map(e => <option key={e.id} value={e.id}>{e.exam_title}</option>)}
          </select>
          <Button 
            disabled={selectedExamId === 0} 
            onClick={() => setEditorOpen(true)}
            className="w-full"
          >
            Open question editor
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
