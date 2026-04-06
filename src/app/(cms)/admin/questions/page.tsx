"use client";

import React, { useEffect, useState } from "react";
import { questionApi, topicApi, examApi, type Question, type Topic, type Exam } from "@/lib/api";
import { SafeHTML } from "@/components/ui/safe-html";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, Loader2, Sparkles, FileQuestion, CheckCircle, Clock, XCircle, RefreshCw } from "lucide-react";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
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
} from "recharts";

export default function AdminQuestionsPage() {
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

  // Create question dialog state
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newQuestion, setNewQuestion] = useState({
    question_text: "",
    question_type: "multiple_choice" as "multiple_choice" | "essay" | "blank" | "matching",
    exam_id: 0 as number,
    topic_id: 0 as number,
    explanation: "",
    answer: "",
    points: 1,
  });

  const [aiLoading, setAiLoading] = useState({
    question_text: false,
    explanation: false,
  });

  const fetchQuestions = async (page = 1, search = "") => {
    try {
      setLoading(true);
      setError(null);
      
      const data = await questionApi.getAll();
      
      let filteredData = data;
      if (search) {
        filteredData = data.filter(
          (q) =>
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

  const handleCreateQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newQuestion.question_text) {
      toast.error("Please enter question text");
      return;
    }
    
    if (!newQuestion.exam_id) {
      toast.error("Please select an exam");
      return;
    }
    
    try {
      setIsCreating(true);
      await questionApi.create(newQuestion);
      toast.success("Question created successfully!");
      setIsCreateDialogOpen(false);
      setNewQuestion({
        question_text: "",
        question_type: "multiple_choice",
        exam_id: 0,
        topic_id: 0,
        explanation: "",
        answer: "",
        points: 1,
      });
      fetchQuestions(pagination.page, searchQuery);
    } catch (err: any) {
      toast.error(err.message || "Failed to create question");
    } finally {
      setIsCreating(false);
    }
  };

  const handleEnhance = async (field: 'question_text' | 'explanation') => {
    const currentText = newQuestion[field];
    if (!currentText || currentText.trim().length < 5) {
      toast.error(`Please enter some ${field.replace('_', ' ')} first`);
      return;
    }

    try {
      setAiLoading(prev => ({ ...prev, [field]: true }));
      const response = await aiService.enhanceContent(currentText, 'question');
      if (response.success) {
        setNewQuestion(prev => ({ ...prev, [field]: response.content }));
        toast.success(`${field.replace('_', ' ')} enhanced with AI!`);
      } else {
        toast.error(response.error || "AI enhancement failed");
      }
    } catch (error) {
      toast.error("An unexpected error occurred during AI enhancement");
    } finally {
      setAiLoading(prev => ({ ...prev, [field]: false }));
    }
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
      render: (q) => (
        <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200">
          {exams.find(e => e.id === (q.exam_id || q.exam?.id))?.exam_title || q.exam?.exam_title || `ID: ${q.exam_id || "N/A"}`}
        </Badge>
      ),
    },
    {
      key: "question_text",
      header: "Question",
      render: (q) => (
        <div 
          className="max-w-md truncate font-medium text-slate-900"
        >
          <SafeHTML html={q.question_text} />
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
          <Badge className={colors[q.difficulty] || "bg-slate-100"}>
            {q.difficulty}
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
          <Badge className={colors[q.status] || "bg-slate-100"}>
            {q.status}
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
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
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
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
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
        onAdd={() => setIsCreateDialogOpen(true)}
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
      
      {/* Create Question Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogTrigger asChild>
          <Button className="ml-auto">
            <Plus className="mr-2 h-4 w-4" />
            Add Question
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create New Question</DialogTitle>
            <DialogDescription>
              Add a new question to the question bank.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateQuestion}>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <div className="flex justify-between items-center">
                  <Label htmlFor="question_text">Question Text</Label>
                  <Button 
                    type="button" 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => handleEnhance('question_text')}
                    disabled={aiLoading.question_text}
                    className="h-7 text-xs gap-1 text-primary hover:text-primary hover:bg-primary/10"
                  >
                    <Sparkles className={`h-3 w-3 ${aiLoading.question_text ? 'animate-pulse' : ''}`} />
                    {aiLoading.question_text ? "Enhancing..." : "AI Assist"}
                  </Button>
                </div>
                <RichTextEditor
                  value={newQuestion.question_text}
                  onChange={(val) => setNewQuestion({ ...newQuestion, question_text: val })}
                  placeholder="Enter your question here (supports rich text and math formulas)"
                  className="mb-0 h-[200px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="question_type">Question Type</Label>
                  <select
                    id="question_type"
                    className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    value={newQuestion.question_type}
                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setNewQuestion({ ...newQuestion, question_type: e.target.value as any })}
                  >
                    <option value="multiple_choice">Multiple Choice</option>
                    <option value="essay">Essay</option>
                    <option value="blank">Fill in the Blank</option>
                    <option value="matching">Matching</option>
                  </select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="exam">Exam *</Label>
                  <select
                    id="exam"
                    className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                    value={newQuestion.exam_id}
                    onChange={(e) => setNewQuestion({ ...newQuestion, exam_id: Number(e.target.value) })}
                    required
                  >
                    <option value={0}>Select an exam</option>
                    {exams.map((exam) => (
                      <option key={exam.id} value={exam.id}>
                        {exam.exam_title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="topic">Topic (Optional)</Label>
                  <select
                    id="topic"
                    className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                    value={newQuestion.topic_id}
                    onChange={(e) => setNewQuestion({ ...newQuestion, topic_id: Number(e.target.value) })}
                  >
                    <option value={0}>Select a topic</option>
                    {topics.map((topic) => (
                      <option key={topic.id} value={topic.id}>
                        {topic.name || topic.topic_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="answer">Answer</Label>
                <Input
                  id="answer"
                  placeholder="Correct answer"
                  value={newQuestion.answer}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewQuestion({ ...newQuestion, answer: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <div className="flex justify-between items-center">
                  <Label htmlFor="explanation">Explanation (Optional)</Label>
                  <Button 
                    type="button" 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => handleEnhance('explanation')}
                    disabled={aiLoading.explanation}
                    className="h-7 text-xs gap-1 text-primary hover:text-primary hover:bg-primary/10"
                  >
                    <Sparkles className={`h-3 w-3 ${aiLoading.explanation ? 'animate-pulse' : ''}`} />
                    {aiLoading.explanation ? "Enhancing..." : "AI Assist"}
                  </Button>
                </div>
                <RichTextEditor
                  value={newQuestion.explanation}
                  onChange={(val) => setNewQuestion({ ...newQuestion, explanation: val })}
                  placeholder="Explain why this is the correct answer"
                  className="mb-0 h-[150px]"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="points">Points</Label>
                <Input
                  id="points"
                  type="number"
                  min={1}
                  value={newQuestion.points}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewQuestion({ ...newQuestion, points: Number(e.target.value) })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isCreating}>
                {isCreating ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  "Create Question"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
