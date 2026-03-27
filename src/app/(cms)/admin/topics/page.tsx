"use client";

import React, { useEffect, useState, useMemo, useCallback } from "react";
import { examApi, categoryApi, topicApi, questionApi, type ExamCategory } from "@/lib/api";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { 
  BookOpen, 
  FileText, 
  Eye,
  TrendingUp,
  BarChart,
  Plus,
  Loader2,
  Clock,
  Target,
  Users,
  Award,
  Tag,
  Layers,
  ChevronRight,
} from "lucide-react";
import {
  BarChart as RechartsBarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";

interface TopicAnalytics {
  id: number;
  topic_name: string;
  question_count: number;
  popularity_score: number;
  category: {
    id: number;
    category_name: string;
  };
  tags: string[];
  learning_objectives_count: number;
  recent_activity: number;
  exam_usage_count: number;
  created_at: string;
  updated_at: string;
}

interface TopicQuestion {
  id: number;
  question_text: string;
  question_type: string;
  question_image?: string;
  answer: string;
  explanation?: string;
  points: number;
  approved: boolean;
  created_by: {
    id: number;
    name: string;
  };
  topic: {
    id: number;
    topic_name: string;
  };
  options?: Array<{
    id: number;
    option_text: string;
    is_correct: boolean;
  }>;
  created_at: string;
  updated_at: string;
}

interface TopicDisplayData {
  id: number;
  topic_id: number;
  topic_name: string;
  category_id: number;
  category_name: string;
  difficulty: string;
  is_active: boolean;
  total_questions: number;
  approved_questions: number;
  pending_questions: number;
  total_exams: number;
  avg_exam_duration: number;
  avg_points: number;
  popularity_score: number;
  exam_categories: string[];
  question_types: string[];
  tags: string[];
  learning_objectives_count: number;
  recent_activity: number;
  exam_usage_count: number;
}

function computePopularityScore(topic: {
  total_questions: number;
  total_exams: number;
  approved_questions: number;
  avg_exam_duration: number;
  exam_categories: string[];
}): number {
  const questionWeight = topic.total_questions * 3;
  const examWeight = topic.total_exams * 2;
  const approvedWeight = topic.approved_questions * 1.5;
  const durationBonus = topic.avg_exam_duration > 0 ? Math.min(topic.avg_exam_duration / 10, 5) : 0;
  const categoryDiversity = topic.exam_categories.length * 2;
  return Math.round((questionWeight + examWeight + approvedWeight + durationBonus + categoryDiversity) * 10) / 10;
}

export default function AdminTopicsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [topics, setTopics] = useState<TopicDisplayData[]>([]);
  const [allTopics, setAllTopics] = useState<TopicDisplayData[]>([]);
  const [categories, setCategories] = useState<ExamCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);

  const [searchQuery, setSearchQuery] = useState("");

  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  const [selectedTopicForQuestions, setSelectedTopicForQuestions] = useState<TopicDisplayData | null>(null);
  const [topicQuestions, setTopicQuestions] = useState<TopicQuestion[]>([]);
  const [loadingTopicQuestions, setLoadingTopicQuestions] = useState(false);
  const [isQuestionsDialogOpen, setIsQuestionsDialogOpen] = useState(false);

  const [isCreateExamDialogOpen, setIsCreateExamDialogOpen] = useState(false);
  const [isCreatingExam, setIsCreatingExam] = useState(false);
  const [newExam, setNewExam] = useState({
    exam_title: "",
    description: "",
    exam_type: "normal" as "normal" | "gaming",
    total_time: 30,
    points_per_question: 1,
    category_id: 0,
  });

  const filteredTopics = useMemo(() => {
    if (!searchQuery.trim()) return allTopics;
    const query = searchQuery.toLowerCase();
    return allTopics.filter(
      (topic) =>
        topic.topic_name.toLowerCase().includes(query) ||
        String(topic.topic_id).includes(query) ||
        topic.category_name.toLowerCase().includes(query)
    );
  }, [allTopics, searchQuery]);

  useEffect(() => {
    const filtered = filteredTopics;
    const total = filtered.length;
    const totalPages = Math.ceil(total / pagination.limit);
    const paginatedData = filtered.slice(
      (pagination.page - 1) * pagination.limit,
      pagination.page * pagination.limit
    );
    setTopics(paginatedData);
    setPagination((prev) => ({ ...prev, total, totalPages }));
  }, [filteredTopics, pagination.page, pagination.limit]);

  const fetchTopics = useCallback(async (categoryId?: number) => {
    try {
      setLoading(true);
      setError(null);

      let topicsData: TopicDisplayData[] = [];

      try {
        // Use the new analytics API endpoint
        const analyticsResponse = await fetch('/api/admin/questions/by-topic-analytics?limit=50&include_inactive=false', {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'application/json',
          },
        });
        
        if (!analyticsResponse.ok) {
          throw new Error(`Analytics API failed: ${analyticsResponse.status}`);
        }
        
        const analyticsData = await analyticsResponse.json();
        const popularTopics = analyticsData.data?.popular_topics || [];

        topicsData = popularTopics.map((topic: TopicAnalytics) => ({
          id: topic.id,
          topic_id: topic.id,
          topic_name: topic.topic_name,
          category_id: topic.category.id,
          category_name: topic.category.category_name,
          difficulty: "medium", // Default since not provided in analytics
          is_active: true,
          total_questions: topic.question_count,
          approved_questions: topic.question_count, // All questions in analytics are approved
          pending_questions: 0,
          total_exams: topic.exam_usage_count,
          avg_exam_duration: 30, // Default since not provided
          avg_points: 1, // Default since not provided
          popularity_score: topic.popularity_score,
          exam_categories: [topic.category.category_name],
          question_types: [], // Not provided in analytics
          tags: topic.tags,
          learning_objectives_count: topic.learning_objectives_count,
          recent_activity: topic.recent_activity,
          exam_usage_count: topic.exam_usage_count,
        }));
      } catch (analyticsError) {
        console.warn('Analytics API failed, falling back to manual aggregation:', analyticsError);
        
        // Fallback to original method
        const [topicsRaw, questionsData, examsData, categoriesData] = await Promise.all([
          topicApi.getAll(),
          questionApi.getAll(),
          examApi.getAll(),
          categoryApi.getAll(),
        ]);

        const allQuestions = Array.isArray(questionsData) ? questionsData : (questionsData as any)?.data || [];
        const allExams = Array.isArray(examsData) ? examsData : (examsData as any)?.data || [];
        const allCategories = Array.isArray(categoriesData) ? categoriesData : (categoriesData as any)?.data || [];
        const topicsList = Array.isArray(topicsRaw) ? topicsRaw : (topicsRaw as any)?.data || [];

        const topicToQuestionIds = new Map<number, Set<number>>();
        const topicToExamIds = new Map<number, Set<number>>();
        const topicToExamDurations = new Map<number, number[]>();
        const topicToExamCategories = new Map<number, Set<string>>();
        const topicToQuestionTypes = new Map<number, Set<string>>();
        const topicToQuestionStatus = new Map<number, { approved: number; pending: number }>();

        const categoryMap = new Map<number, string>();
        for (const cat of allCategories) {
          categoryMap.set(cat.id, cat.category_name || cat.name || "Unknown");
        }

        for (const q of allQuestions) {
          const qTopicId = q.topic_id ?? q.topic?.id;
          const qExamId = q.exam_id ?? q.exam?.id;
          if (qTopicId != null) {
            if (!topicToQuestionIds.has(qTopicId)) topicToQuestionIds.set(qTopicId, new Set());
            topicToQuestionIds.get(qTopicId)!.add(q.id);

            if (!topicToQuestionStatus.has(qTopicId)) topicToQuestionStatus.set(qTopicId, { approved: 0, pending: 0 });
            const status = topicToQuestionStatus.get(qTopicId)!;
            if (q.status === "approved") status.approved++;
            else if (q.status === "pending") status.pending++;

            if (q.question_type) {
              if (!topicToQuestionTypes.has(qTopicId)) topicToQuestionTypes.set(qTopicId, new Set());
              topicToQuestionTypes.get(qTopicId)!.add(q.question_type);
            }

            if (qExamId != null) {
              if (!topicToExamIds.has(qTopicId)) topicToExamIds.set(qTopicId, new Set());
              topicToExamIds.get(qTopicId)!.add(qExamId);
            }
          }
        }

        for (const exam of allExams) {
          const examDuration = exam.total_time || 0;
          const examCatName = exam.category?.category_name || exam.category?.name || categoryMap.get(exam.category_id) || "";

          if (Array.isArray(exam.exam_questions)) {
            for (const eq of exam.exam_questions) {
              const qTopicId = eq.question?.topic_id ?? eq.question?.topic?.id;
              if (qTopicId != null) {
                if (!topicToExamIds.has(qTopicId)) topicToExamIds.set(qTopicId, new Set());
                topicToExamIds.get(qTopicId)!.add(exam.id);

                if (!topicToExamDurations.has(qTopicId)) topicToExamDurations.set(qTopicId, []);
                topicToExamDurations.get(qTopicId)!.push(examDuration);

                if (examCatName) {
                  if (!topicToExamCategories.has(qTopicId)) topicToExamCategories.set(qTopicId, new Set());
                  topicToExamCategories.get(qTopicId)!.add(examCatName);
                }

                if (!topicToQuestionIds.has(qTopicId)) topicToQuestionIds.set(qTopicId, new Set());
                topicToQuestionIds.get(qTopicId)!.add(eq.question_id);
              }
            }
          }
        }

        topicsData = topicsList.map((t: any) => {
          const topicId = t.id || t.topic_id;
          const totalQuestions = topicToQuestionIds.get(topicId)?.size ?? 0;
          const totalExams = topicToExamIds.get(topicId)?.size ?? 0;
          const statusCounts = topicToQuestionStatus.get(topicId) ?? { approved: 0, pending: 0 };
          const durations = topicToExamDurations.get(topicId) ?? [];
          const avgDuration = durations.length > 0 ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : 0;
          const examCategories = Array.from(topicToExamCategories.get(topicId) ?? []);
          const questionTypes = Array.from(topicToQuestionTypes.get(topicId) ?? []);

          return {
            id: topicId,
            topic_id: topicId,
            topic_name: t.topic_name || t.name || "Unknown Topic",
            category_id: t.category_id ?? 0,
            category_name: categoryMap.get(t.category_id) || "Uncategorized",
            difficulty: t.difficulty || "medium",
            is_active: t.is_active ?? true,
            total_questions: totalQuestions,
            approved_questions: statusCounts.approved,
            pending_questions: statusCounts.pending,
            total_exams: totalExams,
            avg_exam_duration: avgDuration,
            avg_points: 1,
            popularity_score: computePopularityScore({
              total_questions: totalQuestions,
              total_exams: totalExams,
              approved_questions: statusCounts.approved,
              avg_exam_duration: avgDuration,
              exam_categories: examCategories,
            }),
            exam_categories: examCategories,
            question_types: questionTypes,
            tags: [],
            learning_objectives_count: 0,
            recent_activity: 0,
            exam_usage_count: totalExams,
          };
        });
      }

      setAllTopics(topicsData);
      setPagination({
        page: 1,
        limit: pagination.limit,
        total: topicsData.length,
        totalPages: Math.ceil(topicsData.length / pagination.limit),
      });
    } catch (err: any) {
      console.error("[Topics] Error details:", err);
      let errorMessage = "Failed to load topics. Please try again.";
      if (err.status === 502) errorMessage = "Server temporarily unavailable. Please try again shortly.";
      else if (err.status === 401) errorMessage = "Authentication required. Please log in again.";
      else if (err.status === 403) errorMessage = "Permission denied.";
      else if (err.status === 404) errorMessage = "Topics endpoint not found.";
      else if (err.status >= 500) errorMessage = "Server error. Please contact the administrator.";
      setError(errorMessage);
      setTopics([]);
      setAllTopics([]);
    } finally {
      setLoading(false);
    }
  }, [pagination.limit]);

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
    setSearchQuery("");
    fetchTopics(categoryId || undefined);
  };

  const handleSearchChange = (query: string) => {
    setSearchQuery(query);
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const handleTopicClick = (topic: TopicDisplayData) => {
    router.push(`/admin/topics/${topic.topic_id}`);
  };

  const handleViewTopicQuestions = async (topic: TopicDisplayData) => {
    try {
      setSelectedTopicForQuestions(topic);
      setLoadingTopicQuestions(true);
      setIsQuestionsDialogOpen(true);

      try {
        // Use the new topic questions API endpoint
        const questionsResponse = await fetch(`/api/admin/topics/${topic.topic_id}/questions?page=1&per_page=100&include_unapproved=false&sort_by=created_at&sort_order=desc`, {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'application/json',
          },
        });
        
        if (!questionsResponse.ok) {
          throw new Error(`Topic questions API failed: ${questionsResponse.status}`);
        }
        
        const questionsData = await questionsResponse.json();
        const questions = questionsData.data?.questions || [];

        const transformedQuestions: TopicQuestion[] = questions.map((q: any) => ({
          id: q.id,
          question_text: q.question_text,
          question_type: q.question_type,
          question_image: q.question_image,
          answer: q.answer,
          explanation: q.explanation,
          points: q.points || 1,
          approved: q.approved,
          created_by: q.created_by,
          topic: q.topic,
          options: q.options,
          created_at: q.created_at,
          updated_at: q.updated_at,
        }));

        setTopicQuestions(transformedQuestions);
      } catch (apiError) {
        console.warn('New API failed, falling back to topicApi.getQuestions:', apiError);
        
        // Fallback to original method
        const questionsData = await topicApi.getQuestions(topic.topic_id);
        const questions = Array.isArray(questionsData) ? questionsData : (questionsData as any)?.data || [];

        const transformedQuestions: TopicQuestion[] = questions.map((q: any) => ({
          id: q.id,
          question_text: q.question_text,
          question_type: q.question_type,
          question_image: q.question_image,
          answer: q.answer,
          explanation: q.explanation,
          points: q.points || 1,
          approved: q.status === 'approved',
          created_by: q.created_by || { id: 1, name: 'Unknown' },
          topic: q.topic || { id: topic.topic_id, topic_name: topic.topic_name },
          options: q.options,
          created_at: q.created_at,
          updated_at: q.updated_at,
        }));

        setTopicQuestions(transformedQuestions);
      }
    } catch (error) {
      console.error("Failed to fetch topic questions:", error);
      toast.error("Failed to load questions for this topic");
    } finally {
      setLoadingTopicQuestions(false);
    }
  };

  const handleCreateExamFromTopic = (topic: TopicDisplayData) => {
    setSelectedTopicForQuestions(topic);
    setNewExam({
      exam_title: `${topic.topic_name} Exam`,
      description: `Exam covering questions from the "${topic.topic_name}" topic.`,
      exam_type: "normal",
      total_time: topic.avg_exam_duration > 0 ? topic.avg_exam_duration : 30,
      points_per_question: topic.avg_points > 0 ? Math.round(topic.avg_points) : 1,
      category_id: topic.category_id || 0,
    });
    setIsCreateExamDialogOpen(true);
  };

  const handleCreateExamSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTopicForQuestions) return;

    if (newExam.category_id === 0) {
      toast.error("Please select an exam category.");
      return;
    }

    try {
      setIsCreatingExam(true);

      try {
        // Use the new create exam from topic API endpoint
        const examResponse = await fetch(`/api/admin/topics/${selectedTopicForQuestions.topic_id}/create-exam`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            exam_title: newExam.exam_title,
            description: newExam.description,
            category_id: newExam.category_id,
            exam_type: newExam.exam_type,
            total_time: newExam.total_time,
            points_per_question: newExam.points_per_question,
            use_all_questions: true,
            randomize_questions: false,
            is_active: true,
          }),
        });
        
        if (!examResponse.ok) {
          const errorData = await examResponse.json();
          throw new Error(errorData.error || `Exam creation failed: ${examResponse.status}`);
        }
        
        const examData = await examResponse.json();
        toast.success(`Exam "${newExam.exam_title}" created successfully!`);

        setIsCreateExamDialogOpen(false);
        setNewExam({
          exam_title: "",
          description: "",
          exam_type: "normal",
          total_time: 30,
          points_per_question: 1,
          category_id: 0,
        });

        fetchTopics(selectedCategory || undefined);
      } catch (apiError) {
        console.warn('New API failed, falling back to examApi.create:', apiError);
        
        // Fallback to original method
        const examData = {
          exam_title: newExam.exam_title,
          description: newExam.description,
          exam_type: newExam.exam_type,
          total_time: newExam.total_time,
          points_per_question: newExam.points_per_question,
          category_id: newExam.category_id,
          topic_id: selectedTopicForQuestions.topic_id,
        };

        await examApi.create(examData);
        toast.success(`Exam "${newExam.exam_title}" created successfully!`);

        setIsCreateExamDialogOpen(false);
        setNewExam({
          exam_title: "",
          description: "",
          exam_type: "normal",
          total_time: 30,
          points_per_question: 1,
          category_id: 0,
        });

        fetchTopics(selectedCategory || undefined);
      }
    } catch (error) {
      console.error("Failed to create exam:", error);
      toast.error("Failed to create exam. Please try again.");
    } finally {
      setIsCreatingExam(false);
    }
  };

  const columns: Column<TopicDisplayData>[] = [
    {
      key: "topic_name",
      header: "Topic Name",
      render: (topic) => (
        <div>
          <div className="font-medium text-slate-900">{topic.topic_name}</div>
          <div className="flex items-center gap-2 mt-1">
            <Badge variant="outline" className="text-xs capitalize">
              {topic.difficulty}
            </Badge>
            {topic.category_name !== "Uncategorized" && (
              <span className="text-xs text-slate-500">{topic.category_name}</span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: "total_questions",
      header: "Questions",
      render: (topic) => (
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-blue-500" />
            <span className="font-medium">{topic.total_questions}</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="text-green-600">{topic.approved_questions} approved</span>
            {topic.pending_questions > 0 && (
              <span className="text-yellow-600">{topic.pending_questions} pending</span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: "total_exams",
      header: "Exams",
      render: (topic) => (
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-orange-500" />
            <span className="font-medium">{topic.total_exams}</span>
          </div>
          {topic.avg_exam_duration > 0 && (
            <div className="flex items-center gap-1 text-xs text-slate-500">
              <Clock className="h-3 w-3" />
              Avg {topic.avg_exam_duration}min
            </div>
          )}
        </div>
      ),
    },
    {
      key: "popularity_score",
      header: "Popularity",
      render: (topic) => (
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-purple-500" />
          <span className="font-semibold text-purple-600">{topic.popularity_score}</span>
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (topic) => (
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={(e) => {
              e.stopPropagation();
              handleViewTopicQuestions(topic);
            }}
            disabled={topic.total_questions === 0}
          >
            <Eye className="h-4 w-4 mr-1" />
            View Questions
          </Button>
          <Button
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              handleCreateExamFromTopic(topic);
            }}
            disabled={topic.total_questions === 0}
          >
            <Plus className="h-4 w-4 mr-1" />
            Create Exam
          </Button>
        </div>
      ),
    },
  ];

  const topicStats = useMemo(() => {
    const total = allTopics.length;
    const totalQuestions = allTopics.reduce((sum, t) => sum + t.total_questions, 0);
    const totalExams = allTopics.reduce((sum, t) => sum + t.total_exams, 0);
    const activeTopics = allTopics.filter((t) => t.total_questions > 0).length;
    const avgPopularity =
      allTopics.length > 0
        ? Math.round((allTopics.reduce((sum, t) => sum + t.popularity_score, 0) / allTopics.length) * 10) / 10
        : 0;
    return { total, totalQuestions, totalExams, activeTopics, avgPopularity };
  }, [allTopics]);

  const topTopicsData = useMemo(
    () =>
      [...allTopics]
        .sort((a, b) => b.popularity_score - a.popularity_score)
        .slice(0, 8)
        .map((t, idx) => ({
          name: t.topic_name.length > 15 ? t.topic_name.substring(0, 15) + "..." : t.topic_name,
          questions: t.total_questions,
          exams: t.total_exams,
          score: t.popularity_score,
          fill: idx < 3 ? "#594fb6" : idx < 5 ? "#8B5CF6" : "#A78BFA",
        })),
    [allTopics]
  );

  const top5Popular = useMemo(
    () =>
      [...allTopics]
        .sort((a, b) => b.popularity_score - a.popularity_score)
        .slice(0, 5),
    [allTopics]
  );

  return (
    <div>
      {/* Topic Statistics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        <Card className="bg-gradient-to-br from-[#594fb6] to-[#7C3AED] text-white border-0">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-purple-100 text-xs font-medium">Total Topics</p>
                <p className="text-2xl font-bold">{topicStats.total}</p>
              </div>
              <BookOpen className="h-8 w-8 text-purple-200" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-blue-500 to-blue-600 text-white border-0">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-blue-100 text-xs font-medium">Total Questions</p>
                <p className="text-2xl font-bold">{topicStats.totalQuestions}</p>
              </div>
              <FileText className="h-8 w-8 text-blue-200" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-green-500 to-green-600 text-white border-0">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-green-100 text-xs font-medium">Active Topics</p>
                <p className="text-2xl font-bold">{topicStats.activeTopics}</p>
              </div>
              <TrendingUp className="h-8 w-8 text-green-200" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-orange-500 to-orange-600 text-white border-0">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-orange-100 text-xs font-medium">Total Exams</p>
                <p className="text-2xl font-bold">{topicStats.totalExams}</p>
              </div>
              <BarChart className="h-8 w-8 text-orange-200" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-purple-500 to-purple-600 text-white border-0">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-purple-100 text-xs font-medium">Avg Popularity</p>
                <p className="text-2xl font-bold">{topicStats.avgPopularity}</p>
              </div>
              <Award className="h-8 w-8 text-purple-200" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Topics Chart */}
      {topTopicsData.length > 0 && (
        <Card className="border-0 shadow-md mb-6 overflow-hidden">
          <div className="h-1 bg-gradient-to-r from-[#594fb6] via-[#8B5CF6] to-[#A78BFA]" />
          <CardHeader className="pb-2 pt-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold text-slate-700">
                Top Topics by Popularity Score
              </CardTitle>
              <div className="flex items-center gap-4 text-xs text-slate-500">
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-sm bg-[#594fb6]" />
                  Questions
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-sm bg-[#06B6D4]" />
                  Exams
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <RechartsBarChart
                  data={topTopicsData}
                  layout="vertical"
                  barGap={2}
                  margin={{ top: 5, right: 40, left: 10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: "#64748B" }}
                    axisLine={{ stroke: "#CBD5E1" }}
                    tickLine={{ stroke: "#CBD5E1" }}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={130}
                    tick={{ fontSize: 12, fill: "#334155", fontWeight: 500 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#1E293B",
                      border: "none",
                      borderRadius: "8px",
                      boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                      color: "#F8FAFC",
                      fontSize: "12px",
                    }}
                    formatter={(value: number, name: string) => [
                      value,
                      name === "questions" ? "Questions" : name === "exams" ? "Exams" : "Score",
                    ]}
                    labelStyle={{ color: "#F8FAFC", fontWeight: 600, marginBottom: 4 }}
                    cursor={{ fill: "rgba(89, 79, 182, 0.06)" }}
                  />
                  <Bar
                    dataKey="questions"
                    fill="#594fb6"
                    radius={[0, 6, 6, 0]}
                    barSize={14}
                    label={{ position: "right", fill: "#594fb6", fontSize: 11, fontWeight: 600 }}
                  >
                    {topTopicsData.map((entry, index) => (
                      <Cell
                        key={`cell-q-${index}`}
                        fill={index < 3 ? "#594fb6" : index < 5 ? "#8B5CF6" : "#A78BFA"}
                      />
                    ))}
                  </Bar>
                  <Bar
                    dataKey="exams"
                    fill="#06B6D4"
                    radius={[0, 6, 6, 0]}
                    barSize={14}
                    label={{ position: "right", fill: "#06B6D4", fontSize: 11, fontWeight: 600 }}
                  />
                </RechartsBarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Top 5 Popular Topics */}
      {top5Popular.length > 0 && (
        <Card className="border-0 shadow-md mb-6">
          <div className="h-1 bg-gradient-to-r from-[#594fb6] via-[#8B5CF6] to-[#A78BFA]" />
          <CardHeader className="pb-2 pt-4">
            <CardTitle className="text-lg font-semibold text-slate-700 flex items-center gap-2">
              <Award className="h-5 w-5 text-[#594fb6]" />
              Top 5 Popular Topics
            </CardTitle>
            <p className="text-sm text-slate-600">
              Ranked by popularity score — considers question count, exam frequency, approval rate, duration, and category diversity
            </p>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              {top5Popular.map((topic, index) => (
                <div
                  key={topic.id}
                  className="relative bg-gradient-to-br from-slate-50 to-slate-100 rounded-lg p-4 border border-slate-200 hover:shadow-md transition-all cursor-pointer group"
                  onClick={() => handleViewTopicQuestions(topic)}
                >
                  <div className="absolute top-2 right-2">
                    <Badge
                      variant={index === 0 ? "default" : index === 1 ? "secondary" : "outline"}
                      className={`text-xs ${
                        index === 0
                          ? "bg-yellow-500 text-white hover:bg-yellow-600"
                          : index === 1
                          ? "bg-gray-500 text-white hover:bg-gray-600"
                          : index === 2
                          ? "bg-orange-500 text-white hover:bg-orange-600"
                          : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                      }`}
                    >
                      #{index + 1}
                    </Badge>
                  </div>
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1 pr-8">
                      <h3 className="font-semibold text-slate-900 text-sm mb-1 line-clamp-2">
                        {topic.topic_name}
                      </h3>
                      <div className="flex items-center gap-1 flex-wrap">
                        <Badge variant="outline" className="text-xs capitalize">
                          {topic.difficulty}
                        </Badge>
                        {topic.category_name !== "Uncategorized" && (
                          <span className="text-xs text-slate-400">{topic.category_name}</span>
                        )}
                      </div>
                      {topic.tags && topic.tags.length > 0 && (
                        <div className="flex items-center gap-1 flex-wrap mt-1">
                          <Tag className="h-3 w-3 text-slate-400" />
                          {topic.tags.slice(0, 2).map((tag, idx) => (
                            <span key={idx} className="text-xs text-slate-500 bg-slate-100 px-1 py-0.5 rounded">
                              {tag}
                            </span>
                          ))}
                          {topic.tags.length > 2 && (
                            <span className="text-xs text-slate-400">+{topic.tags.length - 2}</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600 flex items-center gap-1">
                        <BookOpen className="h-3 w-3" />
                        Questions
                      </span>
                      <span className="font-semibold text-blue-600">{topic.total_questions}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600 flex items-center gap-1">
                        <FileText className="h-3 w-3" />
                        Exams
                      </span>
                      <span className="font-semibold text-orange-600">{topic.total_exams}</span>
                    </div>
                    {topic.avg_exam_duration > 0 && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-600 flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          Avg Duration
                        </span>
                        <span className="font-semibold text-slate-600">{topic.avg_exam_duration}min</span>
                      </div>
                    )}
                    {topic.learning_objectives_count > 0 && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-600 flex items-center gap-1">
                          <Target className="h-3 w-3" />
                          Learning Objectives
                        </span>
                        <span className="font-semibold text-purple-600">{topic.learning_objectives_count}</span>
                      </div>
                    )}
                    {topic.recent_activity > 0 && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-600 flex items-center gap-1">
                          <TrendingUp className="h-3 w-3" />
                          Recent Activity
                        </span>
                        <span className="font-semibold text-green-600">{topic.recent_activity}</span>
                      </div>
                    )}
                    {topic.exam_categories.length > 0 && (
                      <div className="flex items-center gap-1 text-xs mt-1">
                        <Tag className="h-3 w-3 text-slate-400" />
                        <span className="text-slate-500 truncate">{topic.exam_categories.join(", ")}</span>
                      </div>
                    )}
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200 flex items-center justify-between">
                    {index === 0 ? (
                      <div className="flex items-center gap-1 text-xs text-yellow-700">
                        <TrendingUp className="h-3 w-3" />
                        Most Popular
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 text-xs text-slate-500 group-hover:text-[#594fb6] transition-colors">
                        View Questions
                        <ChevronRight className="h-3 w-3" />
                      </div>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 px-2 text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCreateExamFromTopic(topic);
                      }}
                    >
                      <Plus className="h-3 w-3 mr-1" />
                      Create Exam
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <AdminDataTable
        title="Topics"
        description="Browse topics and their question distribution across exams"
        columns={columns}
        data={topics}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={(page) => {
          setPagination((prev) => ({ ...prev, page }));
        }}
        onView={handleTopicClick}
        emptyMessage="No topics found"
        onSearch={(query) => handleSearchChange(query)}
        searchPlaceholder="Search topics by name, category..."
        filters={
          <div className="flex items-center gap-3">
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
          </div>
        }
      />

      {/* Topic Questions Dialog */}
      <Dialog open={isQuestionsDialogOpen} onOpenChange={setIsQuestionsDialogOpen}>
        <DialogContent className="sm:max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-blue-500" />
              Questions for {selectedTopicForQuestions?.topic_name}
            </DialogTitle>
            <DialogDescription>
              View all questions associated with this topic, including exam details and metadata.
            </DialogDescription>
          </DialogHeader>

          {loadingTopicQuestions ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
              <span className="ml-2 text-slate-600">Loading questions...</span>
            </div>
          ) : topicQuestions.length === 0 ? (
            <div className="text-center py-8">
              <BookOpen className="h-12 w-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500">No questions found for this topic.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-blue-50 p-3 rounded-lg flex items-center justify-between">
                <p className="text-sm text-blue-700">
                  <strong>{topicQuestions.length}</strong> questions found for this topic
                </p>
                <div className="flex items-center gap-3 text-xs text-blue-600">
                  <span>
                    {topicQuestions.filter((q) => q.approved).length} approved
                  </span>
                  <span>
                    {topicQuestions.filter((q) => !q.approved).length} pending
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                {topicQuestions.map((question, idx) => (
                  <div
                    key={question.id}
                    className="border border-slate-200 rounded-lg p-4 hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      <span className="text-xs text-slate-400 font-mono mt-1">#{idx + 1}</span>
                      <div className="flex-1">
                        <h4 className="font-medium text-slate-900 mb-2">{question.question_text}</h4>
                        <div className="flex items-center gap-3 flex-wrap text-xs text-slate-600">
                          <span className="flex items-center gap-1">
                            <Target className="h-3 w-3" />
                            Type: <strong className="capitalize">{question.question_type?.replace("_", " ")}</strong>
                          </span>
                          <span className="flex items-center gap-1">
                            <Award className="h-3 w-3" />
                            Points: <strong>{question.points}</strong>
                          </span>
                          <span className="flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            Created by: <strong>{question.created_by?.name || 'Unknown'}</strong>
                          </span>
                          <Badge
                            variant={question.approved ? "default" : "secondary"}
                            className="text-xs"
                          >
                            {question.approved ? "Approved" : "Pending"}
                          </Badge>
                        </div>

                        {question.question_image && (
                          <div className="mt-3">
                            <img 
                              src={question.question_image} 
                              alt="Question image" 
                              className="max-w-full h-auto rounded border border-slate-200"
                              style={{ maxHeight: '200px' }}
                            />
                          </div>
                        )}

                        {question.explanation && (
                          <div className="mt-3 p-2 bg-slate-50 rounded text-sm text-slate-600 border-l-2 border-slate-300">
                            <strong>Explanation:</strong> {question.explanation}
                          </div>
                        )}

                        {question.options && question.options.length > 0 && (
                          <div className="mt-3 space-y-2">
                            <strong className="text-sm text-slate-700">Options:</strong>
                            <div className="grid grid-cols-1 gap-1">
                              {question.options.map((option, idx) => (
                                <div 
                                  key={option.id} 
                                  className={`text-sm p-2 rounded border ${
                                    option.is_correct 
                                      ? 'bg-green-50 border-green-200 text-green-700' 
                                      : 'bg-slate-50 border-slate-200 text-slate-600'
                                  }`}
                                >
                                  <span className="font-medium">{String.fromCharCode(65 + idx)}.</span> {option.option_text}
                                  {option.is_correct && (
                                    <span className="ml-2 text-xs bg-green-500 text-white px-1 py-0.5 rounded">Correct</span>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsQuestionsDialogOpen(false)}>
              Close
            </Button>
            {selectedTopicForQuestions && topicQuestions.length > 0 && (
              <Button
                onClick={() => {
                  setIsQuestionsDialogOpen(false);
                  handleCreateExamFromTopic(selectedTopicForQuestions);
                }}
              >
                <Plus className="h-4 w-4 mr-1" />
                Create Exam from Topic
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Exam Dialog */}
      <Dialog open={isCreateExamDialogOpen} onOpenChange={setIsCreateExamDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5 text-green-500" />
              Create Exam from Topic
            </DialogTitle>
            <DialogDescription>
              Create a new exam using questions from &quot;{selectedTopicForQuestions?.topic_name}&quot;.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateExamSubmit}>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="exam_title">Exam Title</Label>
                <Input
                  id="exam_title"
                  value={newExam.exam_title}
                  onChange={(e) => setNewExam({ ...newExam, exam_title: e.target.value })}
                  placeholder="Enter exam title"
                  required
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={newExam.description}
                  onChange={(e) => setNewExam({ ...newExam, description: e.target.value })}
                  placeholder="Optional description for this exam"
                  rows={2}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="exam_type">Exam Type</Label>
                  <select
                    id="exam_type"
                    className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                    value={newExam.exam_type}
                    onChange={(e) => setNewExam({ ...newExam, exam_type: e.target.value as any })}
                  >
                    <option value="normal">Normal</option>
                    <option value="gaming">Gaming</option>
                  </select>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="total_time">Duration (minutes)</Label>
                  <Input
                    id="total_time"
                    type="number"
                    min={1}
                    value={newExam.total_time}
                    onChange={(e) => setNewExam({ ...newExam, total_time: Number(e.target.value) })}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="points_per_question">Points per Question</Label>
                  <Input
                    id="points_per_question"
                    type="number"
                    min={1}
                    value={newExam.points_per_question}
                    onChange={(e) => setNewExam({ ...newExam, points_per_question: Number(e.target.value) })}
                    required
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="category_id">Category</Label>
                  <select
                    id="category_id"
                    className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                    value={newExam.category_id}
                    onChange={(e) => setNewExam({ ...newExam, category_id: Number(e.target.value) })}
                    required
                  >
                    <option value={0}>Select a category</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.category_name || cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {selectedTopicForQuestions && (
                <div className="bg-green-50 p-3 rounded-lg space-y-1">
                  <p className="text-sm text-green-700">
                    <strong>{selectedTopicForQuestions.total_questions}</strong> questions from &quot;
                    {selectedTopicForQuestions.topic_name}&quot;
                  </p>
                  {selectedTopicForQuestions.avg_exam_duration > 0 && (
                    <p className="text-xs text-green-600">
                      Avg exam duration for this topic: {selectedTopicForQuestions.avg_exam_duration} minutes
                    </p>
                  )}
                  {selectedTopicForQuestions.exam_categories.length > 0 && (
                    <p className="text-xs text-green-600">
                      Categories: {selectedTopicForQuestions.exam_categories.join(", ")}
                    </p>
                  )}
                </div>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsCreateExamDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isCreatingExam}>
                {isCreatingExam ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  "Create Exam"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
