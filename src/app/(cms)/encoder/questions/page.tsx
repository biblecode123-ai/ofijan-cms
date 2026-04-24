"use client";

import React, { useEffect, useState } from "react";
import { encoderApi, topicApi, examApi, type Question, type Topic } from "@/lib/api";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, ArrowLeft, Settings, FileQuestion } from "lucide-react";
import QuestionEditor from "@/components/questions/QuestionEditor";
import { Exam } from "@/lib/api";

export default function EncoderQuestionsPage() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [examsLoading, setExamsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  // Create question dialog state
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [selectedExamId, setSelectedExamId] = useState<number>(0);

  const fetchQuestions = async (page = 1, search = "") => {
    try {
      setLoading(true);
      setError(null);
      
      const data = await encoderApi.getMyQuestions();
      
      const rawData = (data as any)?.data || data;
      let filteredData = Array.isArray(rawData) ? rawData : [];
      
      if (search) {
        filteredData = filteredData.filter(
          (q: Question) =>
            (q.question_text || "").toLowerCase().includes(search.toLowerCase()) ||
            (q.id || "").toString().includes(search)
        );
      }

      const total = filteredData.length;
      const totalPages = Math.ceil(total / pagination.limit);
      const paginatedData = filteredData.slice(
        (page - 1) * pagination.limit,
        page * pagination.limit
      );

      setQuestions(paginatedData);
      setPagination({ page, limit: pagination.limit, total, totalPages });
    } catch (err: any) {
      console.error("Failed to fetch questions:", err);
      setError(err?.message || "Failed to load questions. Please try again.");
      setQuestions([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchTopics = async () => {
    try {
      const data = await topicApi.getAll();
      const rawData = (data as any)?.data || data;
      setTopics(Array.isArray(rawData) ? rawData : []);
    } catch (err) {
      console.error("Failed to fetch topics:", err);
      setTopics([]);
    }
  };

  const fetchExams = async () => {
    try {
      setExamsLoading(true);
      const data = await examApi.getAll();
      const rawData = (data as any)?.data || data;
      setExams(Array.isArray(rawData) ? rawData : []);
    } catch (err) {
      console.error("Failed to fetch exams:", err);
      setExams([]);
    } finally {
      setExamsLoading(false);
    }
  };

  useEffect(() => {
    fetchQuestions();
    fetchTopics();
    fetchExams();
  }, []);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    fetchQuestions(1, query);
  };

  const handlePageChange = (page: number) => {
    fetchQuestions(page, searchQuery);
  };

  const handleDelete = async (question: Question) => {
    if (!confirm(`Are you sure you want to delete this question?`)) return;
    
    try {
      await encoderApi.deleteQuestion(question.id);
      toast.success("Question deleted");
      fetchQuestions(pagination.page, searchQuery);
    } catch (err) {
      toast.error("Failed to delete question");
    }
  };

  const columns: Column<Question>[] = [
    {
      key: "id",
      header: "ID",
      render: (q) => <span className="text-slate-500">#{q.id}</span>,
    },
    {
      key: "question_text",
      header: "Question",
      render: (q) => (
        <div className="max-w-md truncate font-medium text-slate-900">
          {q.question_text}
        </div>
      ),
    },
    {
      key: "question_type",
      header: "Type",
      render: (q) => (
        <Badge variant="outline" className="capitalize">
          {(q.question_type || "N/A").replace("_", " ")}
        </Badge>
      ),
    },
    {
      key: "difficulty",
      header: "Difficulty",
      render: (q) => {
        const colors: Record<string, string> = {
          easy: "bg-green-100 text-green-700",
          medium: "bg-yellow-100 text-yellow-700",
          hard: "bg-red-100 text-red-700",
        };
        return (
          <Badge className={q.difficulty ? (colors[q.difficulty] || "bg-slate-100") : "bg-slate-100"}>
            {q.difficulty || "N/A"}
          </Badge>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      render: (q) => {
        const colors: Record<string, string> = {
          approved: "bg-green-100 text-green-700",
          pending: "bg-yellow-100 text-yellow-700",
          rejected: "bg-red-100 text-red-700",
        };
        return (
          <Badge className={q.status ? (colors[q.status] || "bg-slate-100") : "bg-slate-100"}>
            {q.status || "N/A"}
          </Badge>
        );
      },
    },
    {
      key: "created_at",
      header: "Created",
      render: (q) => (
        <div className="text-slate-600">
          {q.created_at ? new Date(q.created_at).toLocaleDateString() : "-"}
        </div>
      ),
    },
  ];

  return (
    <>
      <AdminDataTable
        title="My Questions"
        description="Manage questions you've created"
        columns={columns}
        data={questions}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={handlePageChange}
        onSearch={handleSearch}
        searchPlaceholder="Search questions..."
        onAdd={() => setIsCreateDialogOpen(true)}
        addLabel="Add Question"
        onDelete={handleDelete}
        emptyMessage="No questions found"
      />
      
      {/* Create Question Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={(open) => {
        setIsCreateDialogOpen(open);
        if (!open) setSelectedExamId(0);
      }}>
        <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileQuestion className="h-5 w-5 text-indigo-600" />
              Standardized Question Creator
            </DialogTitle>
            <DialogDescription>
              Select an exam first, then fill in the question details.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 pt-4">
            {/* Exam Selection Step */}
            <Card className="border shadow-none bg-slate-50/50">
              <CardContent className="pt-6">
                <div className="max-w-md space-y-2">
                  <Label className="text-slate-700 font-semibold flex items-center gap-2">
                    <Settings className="h-4 w-4" /> 1. Select Target Exam
                  </Label>
                  <select 
                    className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all" 
                    value={selectedExamId} 
                    onChange={e => setSelectedExamId(Number(e.target.value))}
                    disabled={examsLoading}
                  >
                    <option value={0}>-- Choose an exam for this question --</option>
                    {exams.map(e => <option key={e.id} value={e.id}>{e.exam_title}</option>)}
                  </select>
                  {examsLoading && <p className="text-xs text-slate-500 animate-pulse">Loading exams...</p>}
                </div>
              </CardContent>
            </Card>

            {selectedExamId > 0 ? (
              <div className="animate-in slide-in-from-bottom-2 duration-300">
                <QuestionEditor 
                  examId={selectedExamId}
                  onSuccess={() => {
                    toast.success("Question created successfully!");
                    setIsCreateDialogOpen(false);
                    setSelectedExamId(0);
                    fetchQuestions(1, searchQuery);
                  }}
                  onCancel={() => {
                    setIsCreateDialogOpen(false);
                    setSelectedExamId(0);
                  }}
                />
              </div>
            ) : (
              <div className="py-12 text-center border-2 border-dashed rounded-2xl bg-slate-50">
                <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-3">
                  <ArrowLeft className="h-6 w-6 text-slate-400 rotate-90" />
                </div>
                <h3 className="font-semibold text-slate-800">Select an exam to begin</h3>
                <p className="text-sm text-slate-500 max-w-xs mx-auto mt-1">
                  You must associate this question with an exam before you can define its content.
                </p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
