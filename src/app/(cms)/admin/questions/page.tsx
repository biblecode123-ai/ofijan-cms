"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { questionApi, topicApi, examApi, type Question, type Topic, type Exam } from "@/lib/api";
import { SafeHTML } from "@/components/ui/safe-html";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Plus, Sparkles, FileQuestion, CheckCircle, Clock, XCircle, RefreshCw, Loader2 } from "lucide-react";
import { aiService } from "@/lib/ai-service";

// AI Question Actions Component
function AIQuestionActions({ question }: { question: Question }) {
  const [isImproving, setIsImproving] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const handleImproveQuestion = async () => {
    setIsImproving(true);
    try {
      const response = await aiService.enhanceContent(
        question.question_text.replace(/<[^>]*>/g, ''), // Remove HTML tags
        'question',
        {
          type: 'question',
          userRole: 'admin',
          subject: 'general',
          difficulty: question.difficulty
        }
      );
      
      if (response.success) {
        toast.success("Question improvement suggestion ready!");
        console.log("AI Improvement:", response.content);
      } else {
        toast.error(response.error || "Failed to improve question");
      }
    } catch (error) {
      toast.error("AI enhancement failed");
    } finally {
      setIsImproving(false);
    }
  };

  const handleGenerateSimilar = async () => {
    setIsGenerating(true);
    try {
      const response = await aiService.generateSimilarQuestions(
        question.question_text.replace(/<[^>]*>/g, ''),
        3,
        {
          type: 'question',
          userRole: 'admin',
          subject: 'general',
          difficulty: question.difficulty
        }
      );
      
      if (response.success) {
        toast.success("Similar questions generated!");
        console.log("Generated Questions:", response.data);
      } else {
        toast.error(response.error || "Failed to generate similar questions");
      }
    } catch (error) {
      toast.error("Question generation failed");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="flex gap-1">
      <Button
        variant="outline"
        size="sm"
        onClick={handleImproveQuestion}
        disabled={isImproving || isGenerating}
        className="h-8 px-2"
        title="Improve question with AI"
      >
        {isImproving ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : (
          <Sparkles className="h-3 w-3" />
        )}
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={handleGenerateSimilar}
        disabled={isImproving || isGenerating}
        className="h-8 px-2"
        title="Generate similar questions"
      >
        {isGenerating ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : (
          <RefreshCw className="h-3 w-3" />
        )}
      </Button>
    </div>
  );
}
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "@/lib/charts";

export default function AdminQuestionsPage() {
  const router = useRouter();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  const fetchQuestions = async (page = 1, search = "") => {
    try {
      setLoading(true);
      setError(null);
      
      const data = await questionApi.getAll();
      
      let filteredData = Array.isArray(data) ? data : (Array.isArray((data as any)?.data) ? (data as any).data : []);
      if (!Array.isArray(filteredData)) filteredData = [];
      if (search) {
        filteredData = filteredData.filter(
          (q: any) =>
            q.question_text.toLowerCase().includes(search.toLowerCase()) ||
            q.id.toString().includes(search)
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
      setError(err?.message || "Failed to load questions. Please check your connection.");
      setQuestions([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchExams = async () => {
    try {
      const data = await examApi.getAll();
      setExams(data);
    } catch (err) {
      console.error("Failed to fetch exams:", err);
    }
  };

  const fetchTopics = async () => {
    try {
      const data = await topicApi.getAll();
      setTopics(data);
    } catch (err) {
      console.error("Failed to fetch topics:", err);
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

  const handleApprove = async (question: Question) => {
    try {
      await questionApi.approve(question.id);
      toast.success("Question approved");
      fetchQuestions(pagination.page, searchQuery);
    } catch (err) {
      toast.error("Failed to approve question");
    }
  };

  const handleReject = async (question: Question) => {
    try {
      await questionApi.reject(question.id);
      toast.success("Question rejected");
      fetchQuestions(pagination.page, searchQuery);
    } catch (err) {
      toast.error("Failed to reject question");
    }
  };

  const handleDelete = async (question: Question) => {
    if (!confirm(`Are you sure you want to delete this question?`)) return;
    
    try {
      await questionApi.delete(question.id);
      toast.success("Question deleted");
      fetchQuestions(pagination.page, searchQuery);
    } catch (err) {
      toast.error("Failed to delete question");
    }
  };

  // Get instruction text for each question type
  const getQuestionInstruction = (questionType: string): string => {
    const instructions: Record<string, string> = {
      multiple_choice: "Select the correct answer from the options below.",
      true_false: "Determine whether the statement is true or false.",
      fill_in_the_blank: "Fill in the blank with the correct answer.",
      essay: "Write a detailed answer to the question below.",
      short_answer: "Provide a brief answer to the question below.",
      matching: "Match the items in column A with the corresponding items in column B.",
      ordering: "Arrange the items in the correct order.",
    };
    return instructions[questionType] || "";
  };



  const columns: Column<Question>[] = [
    {
      key: "id",
      header: "ID",
      render: (q) => <span className="text-slate-500">#{q.id}</span>,
    },
    {
      key: "exam_id",
      header: "Exam",
      render: (q) => {
        const exam = exams.find(e => e.id === (q.exam_id || q.exam?.id));
        return (
          <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200 max-w-[150px] truncate">
            {exam?.exam_title || q.exam?.exam_title || `ID: ${q.exam_id || "N/A"}`}
          </Badge>
        );
      },
    },
    {
      key: "topic_id",
      header: "Topic",
      render: (q) => {
        const topic = topics.find(t => t.id === q.topic_id);
        return (
          <Badge variant="secondary" className="bg-slate-100 text-slate-700">
            {topic?.name || `Topic ${q.topic_id || "N/A"}`}
          </Badge>
        );
      },
    },
    {
      key: "question_text",
      header: "Question",
      render: (q) => (
        <div className="max-w-md">
          {getQuestionInstruction(q.question_type) && (
            <div className="text-xs text-slate-500 italic mb-1">
              {getQuestionInstruction(q.question_type)}
            </div>
          )}
          <div className="truncate font-medium text-slate-900">
            <SafeHTML html={q.question_text} />
          </div>
        </div>
      ),
    },
    {
      key: "question_type",
      header: "Type",
      render: (q) => (
        <Badge variant="outline" className="capitalize">
          {q.question_type.replace("_", " ")}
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
          <Badge className={q.difficulty ? colors[q.difficulty] || "bg-slate-100" : "bg-slate-100"}>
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
          <Badge className={q.status ? colors[q.status] || "bg-slate-100" : "bg-slate-100"}>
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
    {
      key: "ai_actions",
      header: "AI Actions",
      render: (q) => <AIQuestionActions question={q} />,
    },
  ];

  // Calculate question statistics for charts
  const getQuestionStats = () => {
    const total = questions.length;
    const approved = questions.filter(q => q.status === 'approved').length;
    const pending = questions.filter(q => q.status === 'pending').length;
    const rejected = questions.filter(q => q.status === 'rejected').length;
    const easy = questions.filter(q => q.difficulty === 'easy').length;
    const medium = questions.filter(q => q.difficulty === 'medium').length;
    const hard = questions.filter(q => q.difficulty === 'hard').length;

    return { total, approved, pending, rejected, easy, medium, hard };
  };

  const questionStats = getQuestionStats();

  // Chart data
  const statusPieData = [
    { name: 'Approved', value: questionStats.approved, color: '#10B981' },
    { name: 'Pending', value: questionStats.pending, color: '#F59E0B' },
    { name: 'Rejected', value: questionStats.rejected, color: '#EF4444' },
  ].filter(d => d.value > 0);

  const difficultyBarData = [
    { name: 'Easy', value: questionStats.easy, fill: '#10B981' },
    { name: 'Medium', value: questionStats.medium, fill: '#F59E0B' },
    { name: 'Hard', value: questionStats.hard, fill: '#EF4444' },
  ];

  return (
    <>
      {/* Question Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-4 gap-4 mb-6">
        <Card className="bg-gradient-to-br from-blue-500 to-blue-600 text-white border-0">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-blue-100 text-xs font-medium">Total Questions</p>
                <p className="text-2xl font-bold">{questionStats.total}</p>
              </div>
              <FileQuestion className="h-8 w-8 text-blue-200" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-green-500 to-green-600 text-white border-0">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-green-100 text-xs font-medium">Approved</p>
                <p className="text-2xl font-bold">{questionStats.approved}</p>
              </div>
              <CheckCircle className="h-8 w-8 text-green-200" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-amber-500 to-amber-600 text-white border-0">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-amber-100 text-xs font-medium">Pending</p>
                <p className="text-2xl font-bold">{questionStats.pending}</p>
              </div>
              <Clock className="h-8 w-8 text-amber-200" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-red-500 to-red-600 text-white border-0">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-red-100 text-xs font-medium">Rejected</p>
                <p className="text-2xl font-bold">{questionStats.rejected}</p>
              </div>
              <XCircle className="h-8 w-8 text-red-200" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-6">
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-slate-700">Questions by Status</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                    label={({ name, value }) => `${name}: ${value}`}
                    labelLine={false}
                  >
                    {statusPieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-slate-700">Questions by Difficulty</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={difficultyBarData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {difficultyBarData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <AdminDataTable
        title="Questions"
        description="Manage question bank and approval"
        columns={columns}
        data={questions}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={handlePageChange}
        onSearch={handleSearch}
        searchPlaceholder="Search questions..."
        onAdd={() => router.push("/admin/questions/create")}
        addLabel="Add Question"
        onDelete={handleDelete}
        actions={[
          {
            label: "Approve",
            onClick: handleApprove,
          },
          {
            label: "Reject",
            onClick: handleReject,
          },
        ]}
        emptyMessage="No questions found"
      />
    </>
  );
}
