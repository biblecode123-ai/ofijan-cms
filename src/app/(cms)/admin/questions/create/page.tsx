"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { 
  ArrowLeft, 
  FileQuestion, 
  Settings,
  Plus
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import RapidQuestionEditor from "@/components/questions/RapidQuestionEditor";
import { examApi } from "@/lib/api";
import { type Exam } from "@/lib/api";

export default function AdminCreateQuestionPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [exams, setExams] = useState<Exam[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<number>(0);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const examsData = await examApi.getAll();
        setExams(examsData || []);
      } catch (err: any) {
        toast.error("Failed to load exams");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) return (
    <div className="flex h-[400px] items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="h-14 w-14 rounded-full border-4 border-purple-100 border-t-purple-600 animate-spin" />
        <p className="text-sm text-slate-500">Loading editor…</p>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.push("/admin/questions")} className="rounded-xl border border-slate-200">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center">
              <FileQuestion className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Create Question</h1>
              <p className="text-slate-500 text-sm">Add a new question to the question bank</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6">
        <Card className="border-0 shadow-sm rounded-2xl">
          <CardHeader className="pb-3 border-b border-slate-50">
            <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-800">
              <Settings className="h-4 w-4 text-indigo-500" />
              1. Select Exam
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="max-w-md space-y-2">
              <Label className="text-slate-700 font-medium">Target Exam <span className="text-red-500">*</span></Label>
              <select 
                className="flex h-11 w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-medium" 
                value={selectedExamId} 
                onChange={e => setSelectedExamId(Number(e.target.value))}
              >
                <option value={0}>-- Choose an exam --</option>
                {exams.map(e => <option key={e.id} value={e.id}>{e.exam_title}</option>)}
              </select>
              <p className="text-xs text-slate-400">Questions must be associated with an exam.</p>
            </div>
          </CardContent>
        </Card>

        {selectedExamId > 0 ? (
          <div className="animate-in slide-in-from-bottom-4 duration-500">
            <RapidQuestionEditor 
              examId={selectedExamId}
              onSuccess={() => {
                toast.success("Question created successfully!");
                router.push("/admin/questions");
              }}
              onCancel={() => router.push("/admin/questions")}
            />
          </div>
        ) : (
          <Card className="border-0 shadow-sm rounded-2xl bg-indigo-50/30 border-dashed border-2 border-indigo-100">
            <CardContent className="py-12 text-center text-slate-500">
              <div className="w-16 h-16 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center mx-auto mb-4">
                <Plus className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Start by Selecting an Exam</h3>
              <p className="max-w-xs mx-auto mt-2">
                Choose an exam from the dropdown above to enable the question creator.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
