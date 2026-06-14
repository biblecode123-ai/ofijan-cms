"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { questionApi, topicApi, examApi, type Question, type Topic, type Exam, type Course, type Chapter, type SubTopic } from "@/lib/api";
import { SafeHTML } from "@/components/ui/safe-html";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, Sparkles, FileQuestion, CheckCircle, Clock, XCircle, RefreshCw, Loader2, BookOpen, Layers, Filter } from "lucide-react";
import { aiService } from "@/lib/ai-service";
import { debounce } from "@/lib/cache";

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
  const [subTopics, setSubTopics] = useState<SubTopic[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  
  // New filters
  const [filters, setFilters] = useState({
    course_id: undefined as number | undefined,
    chapter_id: undefined as number | undefined,
    topic_id: undefined as number | undefined,
    sub_topic_id: undefined as number | undefined,
    domain: undefined as string | undefined,
    difficulty: undefined as string | undefined,
    question_type: undefined as string | undefined,
  });

  const fetchQuestions = useCallback(async (page = 1, currentSearch = "", currentFilters = filters) => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await questionApi.getAll({
        page,
        limit: pagination.limit,
        search: currentSearch,
        ...currentFilters,
      });
      
      setQuestions(response.data || []);
      setPagination({
        page: response.current_page || 1,
        limit: response.per_page || 20,
        total: response.total || 0,
        totalPages: response.last_page || 1,
      });
    } catch (err: any) {
      console.error("Failed to fetch questions:", err);
      setError(err?.message || "Failed to load questions. Please check your connection.");
      setQuestions([]);
    } finally {
      setLoading(false);
    }
  }, [pagination.limit, filters]);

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

  const fetchSubTopics = async () => {
    try {
      // TODO: Implement when backend API is ready
      // const data = await curriculumApi.getSubTopics();
      // setSubTopics(data);
      setSubTopics([]);
    } catch (err) {
      console.error("Failed to fetch subtopics:", err);
    }
  };

  const fetchCourses = async () => {
    try {
      // TODO: Implement when backend API is ready
      // const data = await curriculumApi.getCourses();
      // setCourses(data);
      setCourses([]);
    } catch (err) {
      console.error("Failed to fetch courses:", err);
    }
  };

  const fetchChapters = async () => {
    try {
      // TODO: Implement when backend API is ready
      // const data = await curriculumApi.getChapters();
      // setChapters(data);
      setChapters([]);
    } catch (err) {
      console.error("Failed to fetch chapters:", err);
    }
  };

  useEffect(() => {
    fetchQuestions();
    fetchTopics();
    fetchSubTopics();
    fetchCourses();
    fetchChapters();
    fetchExams();
  }, []);

  // Debounced search handler
  const debouncedSearch = useCallback(
    debounce((query: string) => {
      fetchQuestions(1, query, filters);
    }, 500),
    [fetchQuestions, filters]
  );

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    debouncedSearch(query);
  };

  const handlePageChange = (page: number) => {
    fetchQuestions(page, searchQuery, filters);
  };

  const handleFilterChange = (key: string, value: any) => {
    const newFilters = { ...filters, [key]: value };
    
    // Reset dependent filters when parent filter changes
    if (key === 'course_id') {
      newFilters.chapter_id = undefined;
      newFilters.topic_id = undefined;
      newFilters.sub_topic_id = undefined;
    } else if (key === 'chapter_id') {
      newFilters.topic_id = undefined;
      newFilters.sub_topic_id = undefined;
    } else if (key === 'topic_id') {
      newFilters.sub_topic_id = undefined;
    }
    
    setFilters(newFilters);
    fetchQuestions(1, searchQuery, newFilters);
  };

  const handleApprove = async (question: Question) => {
    try {
      await questionApi.approve(question.id);
      toast.success("Question approved");
      fetchQuestions(pagination.page, searchQuery, filters);
    } catch (err) {
      toast.error("Failed to approve question");
    }
  };

  const handleReject = async (question: Question) => {
    try {
      await questionApi.reject(question.id);
      toast.success("Question rejected");
      fetchQuestions(pagination.page, searchQuery, filters);
    } catch (err) {
      toast.error("Failed to reject question");
    }
  };

  const handleDelete = async (question: Question) => {
    if (!confirm(`Are you sure you want to delete this question?`)) return;
    
    try {
      await questionApi.delete(question.id);
      toast.success("Question deleted");
      fetchQuestions(pagination.page, searchQuery, filters);
    } catch (err) {
      toast.error("Failed to delete question");
    }
  };

  // Filter options based on selections
  const filteredChapters = filters.course_id 
    ? chapters.filter(c => c.course_id === filters.course_id)
    : chapters;
  
  const filteredTopics = filters.chapter_id
    ? topics.filter((t: any) => t.chapter_id === filters.chapter_id)
    : topics;
  
  const filteredSubTopics = filters.topic_id
    ? subTopics.filter(st => st.topic_id === filters.topic_id)
    : subTopics;

  const columns: Column<Question>[] = [
    {
      key: "id",
      header: "ID",
      render: (q) => <span className="text-slate-500">#{q.id}</span>,
    },
    {
      key: "curriculum",
      header: "Curriculum",
      render: (q) => (
        <div className="space-y-1">
          {q.course && (
            <div className="flex items-center gap-1">
              <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 text-[10px]">
                <BookOpen className="h-3 w-3 mr-1" />
                {q.course.name}
              </Badge>
            </div>
          )}
          {q.chapter && (
            <div className="flex items-center gap-1">
              <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 text-[10px]">
                <Layers className="h-3 w-3 mr-1" />
                {q.chapter.name}
              </Badge>
            </div>
          )}
          {q.topic && (
            <div className="flex items-center gap-1">
              <Badge variant="secondary" className="bg-slate-100 text-slate-700 text-[10px]">
                {q.topic.name || q.topic.topic_name}
              </Badge>
            </div>
          )}
          {q.sub_topic && (
            <div className="flex items-center gap-1">
              <Badge variant="secondary" className="bg-green-50 text-green-700 border-green-200 text-[10px]">
                {q.sub_topic.name}
              </Badge>
            </div>
          )}
        </div>
      ),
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
      key: "question_text",
      header: "Question",
      render: (q) => (
        <div className="max-w-md">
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
      key: "domain",
      header: "Domain",
      render: (q) => q.domain ? (
        <Badge variant="outline" className="capitalize">
          {q.domain}
        </Badge>
      ) : <span className="text-slate-400 text-sm">N/A</span>,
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

      {/* Filter Section */}
      <Card className="border-0 shadow-sm mb-6">
        <CardContent className="p-4">
          <div className="flex items-center gap-2 mb-4">
            <Filter className="h-4 w-4 text-slate-500" />
            <h3 className="text-sm font-semibold text-slate-700">Filters</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-4">
            {/* Course Filter */}
            <div>
              <label className="text-xs text-slate-600 mb-1 block">Course</label>
              <Select
                value={filters.course_id?.toString() || "all"}
                onValueChange={(value) => handleFilterChange('course_id', value === "all" ? undefined : parseInt(value))}
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="All Courses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Courses</SelectItem>
                  {courses.map((course) => (
                    <SelectItem key={course.id} value={course.id.toString()}>
                      {course.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Chapter Filter */}
            <div>
              <label className="text-xs text-slate-600 mb-1 block">Chapter</label>
              <Select
                value={filters.chapter_id?.toString() || "all"}
                onValueChange={(value) => handleFilterChange('chapter_id', value === "all" ? undefined : parseInt(value))}
                disabled={!filters.course_id}
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="All Chapters" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Chapters</SelectItem>
                  {filteredChapters.map((chapter) => (
                    <SelectItem key={chapter.id} value={chapter.id.toString()}>
                      {chapter.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Topic Filter */}
            <div>
              <label className="text-xs text-slate-600 mb-1 block">Topic</label>
              <Select
                value={filters.topic_id?.toString() || "all"}
                onValueChange={(value) => handleFilterChange('topic_id', value === "all" ? undefined : parseInt(value))}
                disabled={!filters.chapter_id}
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="All Topics" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Topics</SelectItem>
                  {filteredTopics.map((topic) => (
                    <SelectItem key={topic.id} value={topic.id.toString()}>
                      {topic.name || topic.topic_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* SubTopic Filter */}
            <div>
              <label className="text-xs text-slate-600 mb-1 block">SubTopic</label>
              <Select
                value={filters.sub_topic_id?.toString() || "all"}
                onValueChange={(value) => handleFilterChange('sub_topic_id', value === "all" ? undefined : parseInt(value))}
                disabled={!filters.topic_id}
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="All SubTopics" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All SubTopics</SelectItem>
                  {filteredSubTopics.map((subTopic) => (
                    <SelectItem key={subTopic.id} value={subTopic.id.toString()}>
                      {subTopic.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Domain Filter */}
            <div>
              <label className="text-xs text-slate-600 mb-1 block">Domain</label>
              <Select
                value={filters.domain || "all"}
                onValueChange={(value) => handleFilterChange('domain', value === "all" ? undefined : value)}
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="All Domains" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Domains</SelectItem>
                  <SelectItem value="cognitive">Cognitive</SelectItem>
                  <SelectItem value="affective">Affective</SelectItem>
                  <SelectItem value="psychomotor">Psychomotor</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Difficulty Filter */}
            <div>
              <label className="text-xs text-slate-600 mb-1 block">Difficulty</label>
              <Select
                value={filters.difficulty || "all"}
                onValueChange={(value) => handleFilterChange('difficulty', value === "all" ? undefined : value)}
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="All Difficulties" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Difficulties</SelectItem>
                  <SelectItem value="easy">Easy</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="hard">Hard</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Question Type Filter */}
            <div>
              <label className="text-xs text-slate-600 mb-1 block">Question Type</label>
              <Select
                value={filters.question_type || "all"}
                onValueChange={(value) => handleFilterChange('question_type', value === "all" ? undefined : value)}
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="All Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="mcq">MCQ</SelectItem>
                  <SelectItem value="true_false">True/False</SelectItem>
                  <SelectItem value="short_answer">Short Answer</SelectItem>
                  <SelectItem value="essay">Essay</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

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
