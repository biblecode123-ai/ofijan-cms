"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { questionApi, topicApi, examApi, questionQualityApi, type Question, type Topic, type Exam, type QuestionQualityStatistics, type QuestionQualityListItem, type QuestionQualityLabel } from "@/lib/api";
import { SafeHTML } from "@/components/ui/safe-html";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Plus, Sparkles, FileQuestion, CheckCircle, Clock, XCircle, RefreshCw, Loader2, AlertTriangle, BookOpen, HelpCircle } from "lucide-react";
import { aiService } from "@/lib/ai-service";

// AI Question Actions Component
type QuestionActionsTarget = {
  question_text: string | null;
  difficulty?: string | null;
};

function AIQuestionActions({ question }: { question: QuestionActionsTarget }) {
  const [isImproving, setIsImproving] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const handleImproveQuestion = async () => {
    setIsImproving(true);
    try {
      const response = await aiService.enhanceContent(
        (question.question_text ?? "").replace(/<[^>]*>/g, ''),
        'question',
        {
          type: 'question',
          userRole: 'admin',
          subject: 'general',
          difficulty: question.difficulty ?? undefined
        }
      );
      
      if (response.success) {
        toast.success("Question improvement suggestion ready!");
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
        (question.question_text ?? "").replace(/<[^>]*>/g, ''),
        3,
        {
          type: 'question',
          userRole: 'admin',
          subject: 'general',
          difficulty: question.difficulty ?? undefined
        }
      );
      
      if (response.success) {
        toast.success("Similar questions generated!");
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
import dynamic from "next/dynamic";

// recharts (~500KB) lives in a separate chunk — it only loads when the charts render.
const QuestionsCharts = dynamic(
  () => import("./charts").then((m) => m.QuestionsCharts),
  {
    ssr: false,
    loading: () => (
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-6">
        <div className="h-48 rounded-xl bg-slate-100 animate-pulse" />
        <div className="h-48 rounded-xl bg-slate-100 animate-pulse" />
      </div>
    ),
  }
);

/**
 * A row rendered in the questions table. The quality list endpoint this page
 * loads returns id, question text, topic name and labels only, so the fields it
 * does not send stay optional instead of being invented.
 */
interface AdminQuestionRow {
  id: number;
  question_text: string | null;
  question_type: string | null;
  exam_id?: number;
  exam_title?: string | null;
  topic_id?: number;
  topic_name?: string | null;
  difficulty?: string | null;
  status?: string | null;
  created_at?: string | null;
  labels: string[];
}

function normalizeQualityLabel(label: string | QuestionQualityLabel): string {
  return typeof label === "string" ? label : label.label;
}

function QualityBadge({ label }: { label: string }) {
  const isComplete = label === "Complete";
  return (
    <Badge className={isComplete ? "bg-emerald-100 text-emerald-700 border-emerald-200" : "bg-red-100 text-red-700 border-red-200"}>
      {label}
    </Badge>
  );
}

export default function AdminQuestionsPage() {
  const router = useRouter();
  const [questions, setQuestions] = useState<AdminQuestionRow[]>([]);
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

  // Quality state
  const [qualityFilters, setQualityFilters] = useState<string[]>([]);
  const [questionsPartial, setQuestionsPartial] = useState(false);
  const [questionsProgress, setQuestionsProgress] = useState<{ loaded: number; total: number } | null>(null);

  // React Query for quality stats - cached and deduplicated
  const { data: qualityStats } = useQuery({
    queryKey: ['quality-stats'],
    queryFn: () => questionQualityApi.getStatistics(),
    staleTime: 5 * 60 * 1000, // 5 minutes
    // Keep refreshing while the quality snapshot is still being built.
    refetchInterval: (query: any) => (query.state.data?.partial ? 4000 : false),
  });

  // React Query for quality data - cached and only fetches once
  const { data: qualityData } = useQuery({
    queryKey: ['quality-data'],
    queryFn: async () => {
      const result = await questionQualityApi.getAll({ page: 1, limit: 100 });
      const items: QuestionQualityListItem[] = Array.isArray(result?.data) ? result.data : [];
      const map: Record<number, string[]> = {};
      for (const item of items) {
        if (item.id && Array.isArray(item.labels)) {
          map[item.id] = item.labels.map(normalizeQualityLabel);
        }
      }
      return map;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  const qualityMap = qualityData || {};

  // React Query for questions - cached with proper pagination
  const { data: questionsData, isLoading: questionsLoading, error: questionsError } = useQuery({
    queryKey: ['questions', pagination.page, searchQuery, qualityFilters],
    queryFn: async (): Promise<{ questions: AdminQuestionRow[]; total: number; totalPages: number; partial: boolean; progress: { loaded: number; total: number } | null }> => {
      try {
        const result = await questionQualityApi.getAll({
          search: searchQuery,
          quality: qualityFilters.length > 0 ? qualityFilters : undefined,
          page: pagination.page,
          limit: pagination.limit,
        });
        const items: QuestionQualityListItem[] = Array.isArray(result?.data)
          ? result.data
          : Array.isArray(result)
            ? result
            : [];
        const rows: AdminQuestionRow[] = items.map((item) => ({
          id: item.id,
          question_text: item.question ?? null,
          // The quality list does not report the question type.
          question_type: null,
          topic_name: item.topic ?? null,
          labels: (item.labels ?? []).map(normalizeQualityLabel),
        }));
        // The endpoint paginates server-side, so trust its total, not the page length.
        const reportedTotal = Number(Array.isArray(result) ? undefined : result?.meta?.total);
        const total = Number.isFinite(reportedTotal) ? reportedTotal : rows.length;
        return {
          questions: rows,
          total,
          totalPages: Math.max(1, Math.ceil(total / pagination.limit)),
          partial: Boolean((result as any)?.partial),
          progress: (result as any)?.progress ?? null,
        };
      } catch {
        // Fall back to the plain question list when the quality endpoint fails.
        const data = await questionApi.getAll();
        const all: Question[] = Array.isArray(data) ? data : [];
        const filtered = searchQuery
          ? all.filter(
              (q) =>
                (q.question_text ?? "").toLowerCase().includes(searchQuery.toLowerCase()) ||
                String(q.id).includes(searchQuery)
            )
          : all;
        return {
          questions: filtered
            .slice((pagination.page - 1) * pagination.limit, pagination.page * pagination.limit)
            .map((q) => ({
              id: q.id,
              question_text: q.question_text ?? null,
              question_type: q.question_type ?? null,
              exam_id: q.exam_id ?? undefined,
              exam_title: q.exam?.exam_title ?? null,
              topic_id: q.topic_id ?? undefined,
              topic_name: q.topic?.name ?? null,
              difficulty: q.difficulty ?? null,
              status: q.status ?? null,
              created_at: q.created_at ?? null,
              labels: [],
            })),
          total: filtered.length,
          totalPages: Math.max(1, Math.ceil(filtered.length / pagination.limit)),
          partial: false,
          progress: null,
        };
      }
    },
    staleTime: 2 * 60 * 1000, // 2 minutes
    // Keep refreshing while quality-filtered results come from a partial snapshot.
    refetchInterval: (query: any) => (query.state.data?.partial ? 4000 : false),
  });

  // Sync React Query data with state
  useEffect(() => {
    if (questionsData) {
      setQuestions(questionsData.questions);
      setPagination(prev => ({ ...prev, total: questionsData.total, totalPages: questionsData.totalPages }));
      setQuestionsPartial(Boolean(questionsData.partial));
      setQuestionsProgress(questionsData.progress ?? null);
      setError(questionsError?.message || null);
    }
  }, [questionsData, questionsError]);

  // React Query for exams - cached
  const { data: examsData } = useQuery({
    queryKey: ['exams'],
    queryFn: () => examApi.getAll(),
    staleTime: 10 * 60 * 1000, // Extended cache for exams
  });

  // React Query for topics - cached
  const { data: topicsData } = useQuery({
    queryKey: ['topics'],
    queryFn: () => topicApi.getAll(),
    staleTime: 10 * 60 * 1000, // Extended cache for topics
  });

  // Sync React Query data with state
  useEffect(() => {
    if (examsData) setExams(Array.isArray(examsData) ? examsData : []);
    if (topicsData) setTopics(Array.isArray(topicsData) ? topicsData : []);
  }, [examsData, topicsData]);

  // Removed manual fetch calls - React Query handles caching and refetching
  // useEffect(() => { ... }, []) is no longer needed

  const handleSearch = useCallback((query: string) => {
    setSearchQuery(query);
    setPagination(prev => ({ ...prev, page: 1 })); // Reset to page 1 on search
  }, []);

  const handlePageChange = useCallback((page: number) => {
    setPagination(prev => ({ ...prev, page }));
  }, []);

  const queryClient = useQueryClient();

  const handleApprove = async (question: { id: number }) => {
    try {
      await questionApi.approve(question.id);
      toast.success("Question approved");
      queryClient.invalidateQueries({ queryKey: ['questions'] });
    } catch (err) {
      toast.error("Failed to approve question");
    }
  };

  const handleReject = async (question: { id: number }) => {
    try {
      await questionApi.reject(question.id);
      toast.success("Question rejected");
      queryClient.invalidateQueries({ queryKey: ['questions'] });
    } catch (err) {
      toast.error("Failed to reject question");
    }
  };

  const handleDelete = async (question: { id: number }) => {
    if (!confirm(`Are you sure you want to delete this question?`)) return;
    
    try {
      await questionApi.delete(question.id);
      toast.success("Question deleted");
      queryClient.invalidateQueries({ queryKey: ['questions'] });
    } catch (err) {
      toast.error("Failed to delete question");
    }
  };

  const toggleQualityFilter = (value: string) => {
    setQualityFilters(prev =>
      prev.includes(value)
        ? prev.filter(v => v !== value)
        : [...prev, value]
    );
  };

  const handleFilterByQuality = (type: string) => {
    setQualityFilters(prev =>
      prev.includes(type)
        ? prev.filter(v => v !== type)
        : [type]
    );
  };

  const getQualityLabels = (question: AdminQuestionRow): string[] => {
    return question.labels.length > 0 ? question.labels : qualityMap[question.id] ?? [];
  };

  const columns: Column<AdminQuestionRow>[] = [
    {
      key: "id",
      header: "ID",
      render: (q) => {
        const labels = getQualityLabels(q);
        const hasIssues = labels.length > 0 && !labels.includes("Complete");
        return (
          <span className={hasIssues ? "text-red-500" : "text-slate-500"}>#{q.id}</span>
        );
      },
    },
    {
      key: "exam_id",
      header: "Exam",
      render: (q) => {
        const examTitle =
          (q.exam_id ? exams.find(e => e.id === q.exam_id)?.exam_title : undefined) || q.exam_title;
        if (!examTitle) return <span className="text-slate-400 text-xs">—</span>;
        return (
          <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200 max-w-[150px] truncate">
            {examTitle}
          </Badge>
        );
      },
    },
    {
      key: "topic_id",
      header: "Topic",
      render: (q) => {
        const topicName =
          (q.topic_id ? topics.find(t => t.id === q.topic_id)?.name : undefined) || q.topic_name;
        if (!topicName) return <span className="text-slate-400 text-xs">—</span>;
        return (
          <Badge variant="secondary" className="bg-slate-100 text-slate-700">
            {topicName}
          </Badge>
        );
      },
    },
    {
      key: "question_text",
      header: "Question",
      render: (q) => {
        const labels = getQualityLabels(q);
        const hasIssues = labels.length > 0 && !labels.includes("Complete");
        return (
          <div className={`max-w-md ${hasIssues ? "border-l-2 border-red-300 pl-2" : ""}`}>
            <div className="truncate font-medium text-slate-900">
              {q.question_text ? <SafeHTML html={q.question_text} /> : <span className="text-slate-400">—</span>}
            </div>
          </div>
        );
      },
    },
    {
      key: "question_type",
      header: "Type",
      render: (q) => (
        <Badge variant="outline" className="capitalize">
          {q.question_type ? q.question_type.replace(/_/g, " ") : "—"}
        </Badge>
      ),
    },
    {
      key: "quality",
      header: "Quality",
      render: (q) => {
        const labels = getQualityLabels(q);
        if (labels.length === 0) return <span className="text-slate-400 text-xs">--</span>;
        const isComplete = labels.includes("Complete") && labels.length === 1;
        if (isComplete) {
          return <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200">Complete</Badge>;
        }
        const filtered = labels.filter(l => l !== "Complete");
        return (
          <div className="flex flex-wrap gap-1">
            {filtered.map((label, i) => (
              <Badge key={i} className="bg-red-100 text-red-700 border-red-200 text-[10px]">
                {label}
              </Badge>
            ))}
          </div>
        );
      },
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

  // Memoized stats calculation to avoid recalculation on every render
  const questionStats = useMemo(() => {
    const total = questions.length;
    const approved = questions.filter(q => q.status === 'approved').length;
    const pending = questions.filter(q => q.status === 'pending').length;
    const rejected = questions.filter(q => q.status === 'rejected').length;
    const easy = questions.filter(q => q.difficulty === 'easy').length;
    const medium = questions.filter(q => q.difficulty === 'medium').length;
    const hard = questions.filter(q => q.difficulty === 'hard').length;

    return { total, approved, pending, rejected, easy, medium, hard };
  }, [questions]);

  // Memoized chart data to avoid recalculation
  const statusPieData = useMemo(() => [
    { name: 'Approved', value: questionStats.approved, color: '#10B981' },
    { name: 'Pending', value: questionStats.pending, color: '#F59E0B' },
    { name: 'Rejected', value: questionStats.rejected, color: '#EF4444' },
  ].filter(d => d.value > 0), [questionStats]);

  const difficultyBarData = useMemo(() => [
    { name: 'Easy', value: questionStats.easy, fill: '#10B981' },
    { name: 'Medium', value: questionStats.medium, fill: '#F59E0B' },
    { name: 'Hard', value: questionStats.hard, fill: '#EF4444' },
  ], [questionStats]);

  const qualityFilterOptions = [
    { value: "missing_correct_answer", label: "Missing Correct Answer" },
    { value: "missing_explanation", label: "Missing Explanation" },
    { value: "missing_topic", label: "Missing Topic" },
    { value: "complete", label: "Complete" },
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

      {/* Partial quality snapshot note */}
      {(qualityStats?.partial || questionsPartial) && (() => {
        const progress = qualityStats?.partial ? qualityStats.progress : questionsProgress;
        const loaded = progress?.loaded ?? 0;
        const total = progress?.total ?? 0;
        return (
          <div role="status" className="mb-6 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800">
            <Loader2 className="h-4 w-4 mt-0.5 shrink-0 animate-spin" />
            <div>
              <p className="text-sm font-medium">Partial question quality data</p>
              <p className="text-xs">
                {total > 0
                  ? `${loaded.toLocaleString()} of ${total.toLocaleString()} questions checked. `
                  : "Loading the question list. "}
                These quality numbers are not final. They update automatically when the count finishes.
              </p>
            </div>
          </div>
        );
      })()}

      {/* Quality Statistics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
        <Card
          className="border border-emerald-200 cursor-pointer hover:shadow-md transition-shadow"
          onClick={() => handleFilterByQuality("complete")}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-emerald-600 text-xs font-medium">Complete</p>
                <p className="text-2xl font-bold text-emerald-700">
                  {qualityFilters.includes("complete") ? (
                    <span className="inline-flex items-center gap-1">
                      {qualityStats?.complete ?? "-"}
                      <CheckCircle className="h-4 w-4" />
                    </span>
                  ) : qualityStats?.complete ?? "-"}
                </p>
              </div>
              <CheckCircle className={`h-8 w-8 ${qualityFilters.includes("complete") ? "text-emerald-400" : "text-emerald-200"}`} />
            </div>
          </CardContent>
        </Card>
        <Card
          className="border border-red-200 cursor-pointer hover:shadow-md transition-shadow"
          onClick={() => handleFilterByQuality("incomplete")}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-red-600 text-xs font-medium">Incomplete</p>
                <p className="text-2xl font-bold text-red-700">
                  {qualityFilters.includes("incomplete") ? (
                    <span className="inline-flex items-center gap-1">
                      {qualityStats ? (qualityStats.incomplete) : "-"}
                      <XCircle className="h-4 w-4" />
                    </span>
                  ) : qualityStats?.incomplete ?? "-"}
                </p>
              </div>
              <AlertTriangle className={`h-8 w-8 ${qualityFilters.includes("incomplete") ? "text-red-400" : "text-red-200"}`} />
            </div>
          </CardContent>
        </Card>
        <Card
          className="border border-orange-200 cursor-pointer hover:shadow-md transition-shadow"
          onClick={() => handleFilterByQuality("missing_correct_answer")}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-orange-600 text-xs font-medium">Missing Answer</p>
                <p className="text-2xl font-bold text-orange-700">
                  {qualityFilters.includes("missing_correct_answer") ? (
                    <span className="inline-flex items-center gap-1">
                      {qualityStats?.missing_correct_answer ?? "-"}
                      <XCircle className="h-4 w-4" />
                    </span>
                  ) : qualityStats?.missing_correct_answer ?? "-"}
                </p>
              </div>
              <HelpCircle className={`h-8 w-8 ${qualityFilters.includes("missing_correct_answer") ? "text-orange-400" : "text-orange-200"}`} />
            </div>
          </CardContent>
        </Card>
        <Card
          className="border border-purple-200 cursor-pointer hover:shadow-md transition-shadow"
          onClick={() => handleFilterByQuality("missing_explanation")}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-purple-600 text-xs font-medium">Missing Explanation</p>
                <p className="text-2xl font-bold text-purple-700">
                  {qualityFilters.includes("missing_explanation") ? (
                    <span className="inline-flex items-center gap-1">
                      {qualityStats?.missing_explanation ?? "-"}
                      <XCircle className="h-4 w-4" />
                    </span>
                  ) : qualityStats?.missing_explanation ?? "-"}
                </p>
              </div>
              <BookOpen className={`h-8 w-8 ${qualityFilters.includes("missing_explanation") ? "text-purple-400" : "text-purple-200"}`} />
            </div>
          </CardContent>
        </Card>
        <Card
          className="border border-sky-200 cursor-pointer hover:shadow-md transition-shadow"
          onClick={() => handleFilterByQuality("missing_topic")}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sky-600 text-xs font-medium">Missing Topic</p>
                <p className="text-2xl font-bold text-sky-700">
                  {qualityFilters.includes("missing_topic") ? (
                    <span className="inline-flex items-center gap-1">
                      {qualityStats?.missing_topic ?? "-"}
                      <XCircle className="h-4 w-4" />
                    </span>
                  ) : qualityStats?.missing_topic ?? "-"}
                </p>
              </div>
              <FileQuestion className={`h-8 w-8 ${qualityFilters.includes("missing_topic") ? "text-sky-400" : "text-sky-200"}`} />
            </div>
          </CardContent>
        </Card>
      </div>

      <QuestionsCharts statusPieData={statusPieData} difficultyBarData={difficultyBarData} />

      <AdminDataTable
        title="Questions"
        description="Manage question bank and approval"
        columns={columns}
        data={questions}
        loading={questionsLoading}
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
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Quality:</span>
            {qualityFilterOptions.map((opt) => (
              <button
                key={opt.value}
                onClick={() => toggleQualityFilter(opt.value)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                  qualityFilters.includes(opt.value)
                    ? "bg-[#594fb6] text-white border-[#594fb6]"
                    : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                }`}
              >
                {opt.label}
              </button>
            ))}
            {qualityFilters.length > 0 && (
              <button
                onClick={() => setQualityFilters([])}
                className="px-2 py-1 rounded-full text-xs font-medium text-slate-400 hover:text-slate-600 border border-transparent hover:border-slate-200"
              >
                Clear
              </button>
            )}
          </div>
        }
        emptyMessage="No questions found"
      />
    </>
  );
}
