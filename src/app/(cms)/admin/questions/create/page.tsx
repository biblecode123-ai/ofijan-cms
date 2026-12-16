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
    <div className="flex h-screen items-center justify-center bg-[#f9fafb]">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="h-10 w-10 animate-spin text-[#594fb6]" />
        <p className="text-sm font-medium text-slate-500">Loading...</p>
      </div>
    </div>
  );

  if (editorOpen && selectedExamId > 0) {
    return (
      <div className="min-h-screen bg-[#f9fafb] p-4 sm:p-8">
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
    <div className="min-h-screen bg-[#f9fafb] p-4 sm:p-8">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => router.push("/admin/questions")} className="rounded-full">
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <h1 className="text-xl font-bold">Add to Question Bank</h1>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Select Destination Exam</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <select 
              className="w-full h-10 px-3 border rounded-md"
              value={selectedExamId} 
              onChange={e => setSelectedExamId(Number(e.target.value))}
            >
              <option value={0}>-- Select an exam --</option>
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
    </div>
  );
}
