"use client";

import React, { useEffect, useState } from "react";
import { examApi, categoryApi, topicApi, questionApi, type ExamCategory, type Question } from "@/lib/api";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { 
  ArrowLeft, 
  Plus, 
  Loader2, 
  FileText, 
  BookOpen, 
  CheckCircle,
  Target,
  Star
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

export default function AdminTopicsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [topics, setTopics] = useState<TopicSummary[]>([]);
  const [categories, setCategories] = useState<ExamCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  
  // Detail view state
  const [selectedTopic, setSelectedTopic] = useState<TopicWithQuestions | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [questions, setQuestions] = useState<any[]>([]);
  
  // Pagination
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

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

      // Paginate
      const total = topicsData.length;
      const totalPages = Math.ceil(total / pagination.limit);
      const paginatedData = topicsData.slice(
        (page - 1) * pagination.limit,
        page * pagination.limit
      );

      setTopics(paginatedData);
      setPagination({ page, limit: pagination.limit, total, totalPages });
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

        // Paginate
        const total = topicsData.length;
        const totalPages = Math.ceil(total / pagination.limit);
        const paginatedData = topicsData.slice(
          (page - 1) * pagination.limit,
          page * pagination.limit
        );

        setTopics(paginatedData);
        setPagination({ page, limit: pagination.limit, total, totalPages });
      } catch (fallbackErr: any) {
        console.error("Failed to fetch topics (fallback also failed):", fallbackErr);
        setError(fallbackErr.message || "Failed to load topics. Please ensure the API endpoints are configured.");
        setTopics([]);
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
    fetchTopics(1, categoryId || undefined);
  };

  const handlePageChange = (page: number) => {
    fetchTopics(page, selectedCategory || undefined);
  };

  const handleTopicClick = async (topic: TopicSummary) => {
    try {
      setDetailLoading(true);
      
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

  const handleCreateExam = async () => {
    if (!selectedTopic || questions.length === 0) {
      toast.error("No questions available to create exam");
      return;
    }

    // Get first question's category or use selected category
    const categoryId = selectedCategory || categories[0]?.id || 1;
    const questionIds = questions.map((q: any) => q.question_id);

    try {
      const result = await examApi.createExamFromQuestions({
        question_ids: questionIds,
        category_id: categoryId,
        exam_title: `${selectedTopic.topic_name} Exam`,
        exam_type: "normal",
        total_time: 30,
        points_per_question: 1,
        is_active: true,
      });

      toast.success(`Exam created successfully with ${questionIds.length} questions!`);
      
      // Navigate to the created exam
      if (result.exam?.id) {
        router.push(`/admin/exams/${result.exam.id}`);
      } else {
        // Go back to topics list
        setSelectedTopic(null);
        setQuestions([]);
      }
    } catch (err: any) {
      console.error("Failed to create exam:", err);
      toast.error(err.message || "Failed to create exam");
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
          <Button 
            onClick={handleCreateExam}
            disabled={questions.length === 0 || detailLoading}
            className="bg-[#594fb6] hover:bg-[#594fb6]/90"
          >
            {detailLoading ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Plus className="h-4 w-4 mr-2" />
            )}
            Create Exam ({questions.length} questions)
          </Button>
        </div>

        {/* Exam breakdown */}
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

        {/* Questions table */}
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
                      <tr key={idx} className="hover:bg-slate-50/50">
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
        }
      />
    </div>
  );
}