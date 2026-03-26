"use client";

import React, { useEffect, useState, useMemo } from "react";
import { examApi, categoryApi, topicApi, questionApi, examQuestionApi, type ExamCategory, type Question } from "@/lib/api";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { 
  ArrowLeft, 
  Plus, 
  Loader2, 
  FileText, 
  BookOpen, 
  CheckCircle,
  Target,
  Star,
  Search,
  CheckSquare,
  Square,
  Filter
} from "lucide-react";
import { useRouter } from "next/navigation";

// Types for topic-based data
interface TopicWithQuestions {
  topic_id: number;
  topic_name: string;
  exams: Array<{
    exam_id: number;
    exam_title: string;
    question_count: number;
    questions?: Array<{
      question_id: number;
      question_text: string;
      question_type: string;
      difficulty_level: string;
      points: number;
      order_number: number;
    }>;
  }>;
}

interface TopicSummary {
  id: number;
  topic_id: number;
  topic_name: string;
  total_questions: number;
  total_exams: number;
  top_position?: number;
}

// Exam form data interface
interface ExamFormData {
  exam_title: string;
  description: string;
  category_id: number;
  exam_type: string;
  total_time: number;
  points_per_question: number | null;
  question_ids: number[];
}

export default function AdminTopicsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [topics, setTopics] = useState<TopicSummary[]>([]);
  const [allTopics, setAllTopics] = useState<TopicSummary[]>([]); // Store all topics for search
  const [categories, setCategories] = useState<ExamCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  
  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  
  // Detail view state
  const [selectedTopic, setSelectedTopic] = useState<TopicWithQuestions | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [questions, setQuestions] = useState<any[]>([]);
  
  // Question selection state
  const [selectedQuestions, setSelectedQuestions] = useState<Set<number>>(new Set());
  const [showCreateExam, setShowCreateExam] = useState(false);
  const [creatingExam, setCreatingExam] = useState(false);
  
  // Exam form state
  const [examForm, setExamForm] = useState<ExamFormData>({
    exam_title: "",
    description: "",
    category_id: 0,
    exam_type: "normal",
    total_time: 30,
    points_per_question: 1,
    question_ids: [],
  });
  
  // Pagination
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  // Filter topics based on search query
  const filteredTopics = useMemo(() => {
    if (!searchQuery.trim()) return allTopics;
    const query = searchQuery.toLowerCase();
    return allTopics.filter(topic => 
      topic.topic_name.toLowerCase().includes(query) ||
      String(topic.topic_id).includes(query)
    );
  }, [allTopics, searchQuery]);

  // Paginate filtered topics
  useEffect(() => {
    const filtered = filteredTopics;
    const total = filtered.length;
    const totalPages = Math.ceil(total / pagination.limit);
    const paginatedData = filtered.slice(
      (pagination.page - 1) * pagination.limit,
      pagination.page * pagination.limit
    );
    setTopics(paginatedData);
    setPagination(prev => ({ ...prev, total, totalPages }));
  }, [filteredTopics, pagination.page, pagination.limit]);

  const fetchTopics = async (page = 1, categoryId?: number) => {
    try {
      setLoading(true);
      setError(null);
      
      // Try the topic-based exam API first (new API based on documentation)
      const data = await examApi.getTopicsWithCounts(categoryId || undefined);
      
      // Transform API response to topic summary
      const topicsData: TopicSummary[] = (data?.topics || []).map((t: any) => {
        const totalQuestions = t.exams.reduce((sum: number, e: any) => sum + (e.question_count || 0), 0);
        const totalExams = t.exams.length;
        
        // Calculate top position based on question count (mock logic - can be based on rank)
        const topPosition = totalQuestions > 0 ? Math.max(1, 11 - Math.floor(totalQuestions / 5)) : undefined;
        
        return {
          id: t.topic_id,
          topic_id: t.topic_id,
          topic_name: t.topic_name,
          total_questions: totalQuestions,
          total_exams: totalExams,
          top_position: topPosition,
        };
      });

      setAllTopics(topicsData);
      setPagination({ page, limit: pagination.limit, total: topicsData.length, totalPages: Math.ceil(topicsData.length / pagination.limit) });
    } catch (err: any) {
      console.warn("[Topics] Exam API failed, using fallback:", err.message);
      
      // Fallback: Use topicApi.getAll() if examApi fails
      try {
        const topicData = await topicApi.getAll();
        const topicsList = Array.isArray(topicData) ? topicData : (topicData as any)?.data || [];
        
        const topicsData: TopicSummary[] = topicsList.map((t: any) => ({
          id: t.id || t.topic_id,
          topic_id: t.id || t.topic_id,
          topic_name: t.topic_name || t.name || 'Unknown Topic',
          total_questions: t.questions_count || 0,
          total_exams: 0,
          top_position: undefined,
        }));

        setAllTopics(topicsData);
        setPagination({ page, limit: pagination.limit, total: topicsData.length, totalPages: Math.ceil(topicsData.length / pagination.limit) });
      } catch (fallbackErr: any) {
        console.error("Failed to fetch topics (fallback also failed):", fallbackErr);
        setError(fallbackErr.message || "Failed to load topics. Please ensure the API endpoints are configured.");
        setTopics([]);
        setAllTopics([]);
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const data = await categoryApi.getAll();
      setCategories(data);
    } catch (err) {
      console.error("Failed to fetch categories:", err);
    }
  };

  useEffect(() => {
    fetchTopics();
    fetchCategories();
  }, []);

  const handleCategoryFilter = (categoryId: number | null) => {
    setSelectedCategory(categoryId);
    setSearchQuery(""); // Reset search when category changes
    fetchTopics(1, categoryId || undefined);
  };

  const handlePageChange = (page: number) => {
    fetchTopics(page, selectedCategory || undefined);
  };

  const handleSearchChange = (query: string) => {
    setSearchQuery(query);
    setPagination(prev => ({ ...prev, page: 1 })); // Reset to first page on search
  };

  const handleTopicClick = async (topic: TopicSummary) => {
    try {
      setDetailLoading(true);
      setSelectedQuestions(new Set()); // Reset selection
      setShowCreateExam(false);
      
      // Try to fetch questions for this topic using the new API
      try {
        const data = await examApi.getExamQuestionsByTopic(topic.topic_id, selectedCategory || undefined);
        
        // Find the topic data
        const topicData = data?.topics?.find((t: any) => t.topic_id === topic.topic_id);
        
        if (topicData) {
          setSelectedTopic(topicData);
          
          // Collect all questions from all exams
          const allQuestions: any[] = [];
          topicData.exams.forEach((exam: any) => {
            if (exam.questions && exam.questions.length > 0) {
              allQuestions.push(...exam.questions);
            }
          });
          setQuestions(allQuestions);
          // Select all questions by default
          setSelectedQuestions(new Set(allQuestions.map((q: any) => q.question_id)));
        } else {
          setQuestions([]);
        }
      } catch (apiError: any) {
        console.warn("[Topics] getExamQuestionsByTopic failed, trying fallback:", apiError.message);
        
        // Fallback: Get questions by topic using questionApi
        try {
          const questionsData = await questionApi.getByTopic(topic.topic_id);
          const questionsList = Array.isArray(questionsData) ? questionsData : (questionsData as any)?.data || [];
          setQuestions(questionsList);
          // Select all questions by default
          setSelectedQuestions(new Set(questionsList.map((q: any) => q.question_id)));
        } catch (fallbackError: any) {
          console.error("Fallback also failed:", fallbackError);
          setQuestions([]);
        }
      }
    } catch (err: any) {
      console.error("Failed to fetch topic details:", err);
      toast.error("Failed to load topic details");
    } finally {
      setDetailLoading(false);
    }
  };

  // Toggle question selection
  const toggleQuestionSelection = (questionId: number) => {
    setSelectedQuestions(prev => {
      const newSet = new Set(prev);
      if (newSet.has(questionId)) {
        newSet.delete(questionId);
      } else {
        newSet.add(questionId);
      }
      return newSet;
    });
  };

  // Select all questions
  const selectAllQuestions = () => {
    setSelectedQuestions(new Set(questions.map((q: any) => q.question_id)));
  };

  // Deselect all questions
  const deselectAllQuestions = () => {
    setSelectedQuestions(new Set());
  };

  // Open create exam modal
  const openCreateExamModal = () => {
    if (selectedQuestions.size === 0) {
      toast.error("Please select at least one question");
      return;
    }
    setExamForm({
      exam_title: `${selectedTopic?.topic_name || "Topic"} Exam`,
      description: `Exam created from topic: ${selectedTopic?.topic_name}`,
      category_id: selectedCategory || categories[0]?.id || 1,
      exam_type: "normal",
      total_time: 30,
      points_per_question: 1,
      question_ids: Array.from(selectedQuestions),
    });
    setShowCreateExam(true);
  };

  // Handle exam form change
  const handleExamFormChange = (field: keyof ExamFormData, value: any) => {
    setExamForm(prev => ({ ...prev, [field]: value }));
  };

  // Create exam with selected questions
  const handleCreateExam = async () => {
    if (!examForm.exam_title.trim()) {
      toast.error("Please enter an exam title");
      return;
    }

    if (!examForm.category_id) {
      toast.error("Please select a category");
      return;
    }

    if (examForm.question_ids.length === 0) {
      toast.error("Please select at least one question");
      return;
    }

    try {
      setCreatingExam(true);
      
      // First create the exam
      const examData = {
        exam_title: examForm.exam_title,
        description: examForm.description,
        category_id: examForm.category_id,
        exam_type: examForm.exam_type as "normal" | "gaming" | "daily_quiz",
        is_daily_quiz: examForm.exam_type === "daily_quiz",
        total_time: examForm.total_time,
        points_per_question: examForm.points_per_question || undefined,
      };

      const createdExam = await examApi.create(examData);
      
      // Then add questions to the exam
      if (createdExam?.id) {
        await examQuestionApi.batchAddQuestions(createdExam.id, examForm.question_ids);
      }

      toast.success(`Exam created successfully with ${examForm.question_ids.length} questions!`);
      
      // Navigate to the created exam
      if (createdExam?.id) {
        router.push(`/admin/exams/${createdExam.id}`);
      } else {
        // Go back to topics list
        setSelectedTopic(null);
        setQuestions([]);
        setSelectedQuestions(new Set());
        setShowCreateExam(false);
        fetchTopics();
      }
    } catch (err: any) {
      console.error("Failed to create exam:", err);
      toast.error(err.message || "Failed to create exam");
    } finally {
      setCreatingExam(false);
    }
  };

  // Columns for topic list
  const columns: Column<TopicSummary>[] = [
    {
      key: "topic_name",
      header: "Topic Name",
      render: (topic) => (
        <div className="font-medium text-slate-900">{topic.topic_name}</div>
      ),
    },
    {
      key: "total_questions",
      header: "Questions",
      render: (topic) => (
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-blue-500" />
          <span>{topic.total_questions}</span>
        </div>
      ),
    },
    {
      key: "total_exams",
      header: "Exams",
      render: (topic) => (
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-orange-500" />
          <span>{topic.total_exams}</span>
        </div>
      ),
    },
    {
      key: "top_position",
      header: "Top Position",
      render: (topic) => (
        topic.top_position ? (
          <div className="flex items-center gap-2">
            <Star className="h-4 w-4 text-yellow-500" />
            <Badge variant="outline" className="text-yellow-700 bg-yellow-50">
              #{topic.top_position}
            </Badge>
          </div>
        ) : (
          <span className="text-slate-400">—</span>
        )
      ),
    },
  ];

  // Columns for questions in detail view
  const questionColumns: Column<any>[] = [
    {
      key: "question_id",
      header: "ID",
      render: (q) => <span className="text-slate-500">#{q.question_id}</span>,
    },
    {
      key: "question_text",
      header: "Question",
      render: (q) => (
        <div className="font-medium text-slate-900 max-w-md truncate">
          {q.question_text}
        </div>
      ),
    },
    {
      key: "question_type",
      header: "Type",
      render: (q) => (
        <Badge variant="outline" className="capitalize">
          {q.question_type?.replace('_', ' ') || 'multiple_choice'}
        </Badge>
      ),
    },
    {
      key: "difficulty_level",
      header: "Difficulty",
      render: (q) => {
        const difficulty = q.difficulty_level || 'medium';
        const colors = {
          easy: 'bg-green-100 text-green-700',
          medium: 'bg-yellow-100 text-yellow-700',
          hard: 'bg-red-100 text-red-700',
        };
        return (
          <Badge className={colors[difficulty as keyof typeof colors] || colors.medium}>
            {difficulty}
          </Badge>
        );
      },
    },
    {
      key: "points",
      header: "Points",
      render: (q) => <span className="text-slate-600">{q.points || 1}</span>,
    },
    {
      key: "exam_title",
      header: "Source Exam",
      render: (q) => (
        <span className="text-slate-500 text-sm">{q.exam_title || '—'}</span>
      ),
    },
  ];

  // If viewing topic details
  if (selectedTopic) {
    return (
      <div className="space-y-6">
        {/* Back button and header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button 
              variant="outline" 
              onClick={() => {
                setSelectedTopic(null);
                setQuestions([]);
                setSelectedQuestions(new Set());
                setShowCreateExam(false);
              }}
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Topics
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{selectedTopic.topic_name}</h1>
              <p className="text-slate-500">
                {questions.length} questions across {selectedTopic.exams.length} exams
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="bg-blue-50 text-blue-700">
              {selectedQuestions.size} / {questions.length} selected
            </Badge>
            <Button 
              onClick={openCreateExamModal}
              disabled={questions.length === 0 || detailLoading || selectedQuestions.size === 0}
              className="bg-[#594fb6] hover:bg-[#594fb6]/90"
            >
              {detailLoading ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Plus className="h-4 w-4 mr-2" />
              )}
              Create Exam ({selectedQuestions.size})
            </Button>
          </div>
        </div>

        {/* Selection controls */}
        <div className="flex items-center gap-4 bg-slate-50 p-3 rounded-lg">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={selectAllQuestions}>
              Select All
            </Button>
            <Button variant="outline" size="sm" onClick={deselectAllQuestions}>
              Deselect All
            </Button>
          </div>
          <div className="text-sm text-slate-500">
            Click on questions to select/deselect them for your exam
          </div>
        </div>

        {/* Exam breakdown */}
        {selectedTopic.exams && selectedTopic.exams.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {selectedTopic.exams.map((exam) => (
              <Card key={exam.exam_id} className="border-0 shadow-sm">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="font-medium text-slate-900 truncate max-w-[200px]">
                      {exam.exam_title}
                    </div>
                    <Badge variant="outline">{exam.question_count} questions</Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Questions table with selection */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="bg-white border-b border-slate-50">
            <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-blue-500" />
              Questions
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {detailLoading ? (
              <div className="flex items-center justify-center h-48">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : questions.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50/50">
                    <tr>
                      <th className="text-left p-3 font-medium w-10">Select</th>
                      <th className="text-left p-3 font-medium">ID</th>
                      <th className="text-left p-3 font-medium">Question</th>
                      <th className="text-left p-3 font-medium">Type</th>
                      <th className="text-left p-3 font-medium">Difficulty</th>
                      <th className="text-right p-3 font-medium">Points</th>
                      <th className="text-left p-3 font-medium">Source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {questions.map((q, idx) => (
                      <tr 
                        key={idx} 
                        className={`hover:bg-slate-50/50 cursor-pointer ${
                          selectedQuestions.has(q.question_id) ? 'bg-blue-50/50' : ''
                        }`}
                        onClick={() => toggleQuestionSelection(q.question_id)}
                      >
                        <td className="p-3">
                          {selectedQuestions.has(q.question_id) ? (
                            <CheckSquare className="h-5 w-5 text-[#594fb6]" />
                          ) : (
                            <Square className="h-5 w-5 text-slate-400" />
                          )}
                        </td>
                        <td className="p-3 text-slate-500">#{q.question_id}</td>
                        <td className="p-3 font-medium text-slate-900 max-w-md truncate">
                          {q.question_text}
                        </td>
                        <td className="p-3">
                          <Badge variant="outline" className="capitalize">
                            {q.question_type?.replace('_', ' ') || 'multiple_choice'}
                          </Badge>
                        </td>
                        <td className="p-3">
                          {(() => {
                            const diff = q.difficulty_level || 'medium';
                            const colors: Record<string, string> = {
                              easy: 'bg-green-100 text-green-700',
                              medium: 'bg-yellow-100 text-yellow-700',
                              hard: 'bg-red-100 text-red-700',
                            };
                            return (
                              <Badge className={colors[diff] || colors.medium}>
                                {diff}
                              </Badge>
                            );
                          })()}
                        </td>
                        <td className="p-3 text-right text-slate-600">{q.points || 1}</td>
                        <td className="p-3 text-slate-500 text-sm">{q.exam_title || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-48 text-slate-400">
                <BookOpen className="h-8 w-8 mb-2" />
                <p>No questions found for this topic</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Create Exam Modal */}
        {showCreateExam && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b border-slate-200">
                <h2 className="text-xl font-bold text-slate-900">Create Exam</h2>
                <p className="text-slate-500">Add {examForm.question_ids.length} selected questions to a new exam</p>
              </div>
              <div className="p-6 space-y-4">
                {/* Exam Title */}
                <div className="grid gap-2">
                  <Label htmlFor="exam_title">Exam Title <span className="text-red-500">*</span></Label>
                  <Input
                    id="exam_title"
                    placeholder="e.g., Mathematics Topic Exam"
                    value={examForm.exam_title}
                    onChange={(e) => handleExamFormChange("exam_title", e.target.value)}
                  />
                </div>

                {/* Description */}
                <div className="grid gap-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    placeholder="Enter exam description..."
                    value={examForm.description}
                    onChange={(e) => handleExamFormChange("description", e.target.value)}
                    rows={2}
                  />
                </div>

                {/* Category and Type */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="category">Category <span className="text-red-500">*</span></Label>
                    <select
                      id="category"
                      className="flex h-10 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                      value={examForm.category_id}
                      onChange={(e) => handleExamFormChange("category_id", Number(e.target.value))}
                    >
                      <option value={0}>Select a category</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name || cat.category_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="exam_type">Exam Type</Label>
                    <select
                      id="exam_type"
                      className="flex h-10 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                      value={examForm.exam_type}
                      onChange={(e) => handleExamFormChange("exam_type", e.target.value)}
                    >
                      <option value="normal">Normal</option>
                      <option value="gaming">Gaming</option>
                      <option value="daily_quiz">Daily Quiz</option>
                    </select>
                  </div>
                </div>

                {/* Time and Points */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="total_time">Total Time (minutes)</Label>
                    <Input
                      id="total_time"
                      type="number"
                      min={1}
                      max={180}
                      value={examForm.total_time}
                      onChange={(e) => handleExamFormChange("total_time", Number(e.target.value))}
                    />
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="points_per_question">Points per Question</Label>
                    <Input
                      id="points_per_question"
                      type="number"
                      min={1}
                      max={10}
                      value={examForm.points_per_question || ""}
                      onChange={(e) => handleExamFormChange("points_per_question", e.target.value ? Number(e.target.value) : null)}
                    />
                  </div>
                </div>

                {/* Summary */}
                <div className="bg-slate-50 p-4 rounded-lg">
                  <h4 className="font-medium text-slate-900 mb-2">Summary</h4>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <span className="text-slate-500">Selected Questions:</span>
                    <span className="font-medium">{examForm.question_ids.length}</span>
                    <span className="text-slate-500">Total Points:</span>
                    <span className="font-medium">{examForm.question_ids.length * (examForm.points_per_question || 1)}</span>
                  </div>
                </div>
              </div>
              <div className="p-6 border-t border-slate-200 flex justify-end gap-3">
                <Button 
                  variant="outline" 
                  onClick={() => setShowCreateExam(false)}
                  disabled={creatingExam}
                >
                  Cancel
                </Button>
                <Button 
                  onClick={handleCreateExam}
                  disabled={creatingExam}
                  className="bg-[#594fb6] hover:bg-[#594fb6]/90"
                >
                  {creatingExam ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="h-4 w-4 mr-2" />
                      Create Exam
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Topic list view
  return (
    <div>
      <AdminDataTable
        title="Topics"
        description="Browse topics and their question distribution across exams"
        columns={columns}
        data={topics}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={handlePageChange}
        onView={handleTopicClick}
        emptyMessage="No topics found"
        filters={
          <div className="flex items-center gap-3">
            {/* Search Input */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search topics..."
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="pl-9 w-64"
              />
            </div>
            {/* Category Filter */}
            <select
              className="flex h-10 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              value={selectedCategory || ""}
              onChange={(e) => handleCategoryFilter(e.target.value ? Number(e.target.value) : null)}
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.category_name || cat.name}
                </option>
              ))}
            </select>
            {searchQuery && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleSearchChange("")}
                className="text-slate-500"
              >
                Clear search
              </Button>
            )}
          </div>
        }
        searchPlaceholder="Search topics by name..."
      />
    </div>
  );
}