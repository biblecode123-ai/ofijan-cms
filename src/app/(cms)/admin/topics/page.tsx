"use client";

import React, { useEffect, useState, useMemo, useCallback } from "react";
import { topicApi, questionApi, type ExamCategory, categoryApi, examApi, departmentApi, type Department } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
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
  RefreshCw,
  Search,
  MoreVertical,
  Filter,
  CheckCircle,
  XCircle,
  Shuffle,
  ShieldCheck,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { useAuthStore } from "@/store/auth-store";
import { cn } from "@/lib/utils";

const MIN_QUESTIONS_FOR_EXAM = 3;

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
  student_attempts: number;
  exams: Array<{
    id: number;
    exam_title: string;
    category?: {
      id: number;
      category_name: string;
    };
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
  student_attempts: number;
  difficulty_distribution?: {
    easy: number;
    medium: number;
    hard: number;
  };
  exam_details: Array<{
    id: number;
    exam_title: string;
    category_name?: string;
  }>;
}

export default function AdminTopicsPage() {
  const router = useRouter();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [topics, setTopics] = useState<TopicDisplayData[]>([]);
  const [allTopics, setAllTopics] = useState<TopicDisplayData[]>([]);
  const [categories, setCategories] = useState<ExamCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"name" | "popularity" | "questions">("popularity");
  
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
    password: "",
    total_time: 30,
    category_id: 0,
    department_id: 0,
    shuffle_questions: false,
    is_active: true,
  });

  const [departments, setDepartments] = useState<Department[]>([]);
  const [refreshInterval, setRefreshInterval] = useState<NodeJS.Timeout | null>(null);

  const filteredTopics = useMemo(() => {
    let result = Array.isArray(allTopics) ? [...allTopics] : [];
    
    // Search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (topic) =>
          topic.topic_name.toLowerCase().includes(query) ||
          topic.category_name.toLowerCase().includes(query)
      );
    }

    // Category filter
    if (selectedCategory !== null) {
      result = result.filter(t => t.category_id === selectedCategory);
    }

    // Sort logic
    result.sort((a, b) => {
      if (sortBy === "name") return a.topic_name.localeCompare(b.topic_name);
      if (sortBy === "questions") return b.total_questions - a.total_questions;
      return b.popularity_score - a.popularity_score;
    });

    return result;
  }, [allTopics, searchQuery, selectedCategory, sortBy]);

  useEffect(() => {
    const filtered = filteredTopics;
    const total = filtered.length;
    const totalPages = Math.ceil(total / pagination.limit);
    const targetArray = Array.isArray(filtered) ? filtered : [];
    const paginatedData = targetArray.slice(
      (pagination.page - 1) * pagination.limit,
      pagination.page * pagination.limit
    );
    setTopics(paginatedData);
    setPagination((prev) => ({ ...prev, total, totalPages }));
  }, [filteredTopics, pagination.page, pagination.limit]);

  const fetchTopics = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const [topicsResponse, categoriesData, examsResponse, questionsResponse] = await Promise.all([
        topicApi.getAllNoPagination().catch(async (err) => {
          console.warn("Failed to fetch topics, falling back to empty array:", err);
          return [];
        }),
        categoryApi.getAll().catch((err) => {
          console.error("Failed to fetch categories:", err);
          return [];
        }),
        examApi.getAll().catch((err) => {
          console.warn("Failed to fetch exams:", err);
          return [];
        }),
        questionApi.getAll().catch((err) => {
          console.warn("Failed to fetch questions:", err);
          return [];
        }),
      ]);

      const topicsList = topicsResponse ? (Array.isArray(topicsResponse) ? topicsResponse : (topicsResponse as any)?.data || []) : [];
      const categoriesList = categoriesData ? (Array.isArray(categoriesData) ? categoriesData : (categoriesData as any)?.data || []) : [];
      const examsList = examsResponse ? (Array.isArray(examsResponse) ? examsResponse : (examsResponse as any)?.data || []) : [];
      const questionsList = questionsResponse ? (Array.isArray(questionsResponse) ? questionsResponse : (questionsResponse as any)?.data || []) : [];

      const categoryMap = new Map<number, string>();
      for (const cat of categoriesList) {
        categoryMap.set(cat.id, cat.category_name || cat.name || "Unknown");
      }

      const questionCountByTopic = new Map<number, number>();
      for (const q of questionsList) {
        const topicId = q.topic_id || q.topic?.id;
        if (topicId) {
          questionCountByTopic.set(topicId, (questionCountByTopic.get(topicId) || 0) + 1);
        }
      }

      const examCountByTopic = new Map<number, number>();
      const examsByTopic = new Map<number, any[]>();
      
      for (const exam of examsList) {
        if (exam.topic_id) {
          examCountByTopic.set(exam.topic_id, (examCountByTopic.get(exam.topic_id) || 0) + 1);
          if (!examsByTopic.has(exam.topic_id)) {
            examsByTopic.set(exam.topic_id, []);
          }
          examsByTopic.get(exam.topic_id)!.push(exam);
        }
        if (exam.category_id) {
          const topicsInCategory = topicsList.filter((t: any) => 
            (t.category_id || t.category?.id) === exam.category_id
          );
          for (const topic of topicsInCategory) {
            const topicId = topic.topic_id || topic.id;
            examCountByTopic.set(topicId, (examCountByTopic.get(topicId) || 0) + 1);
            if (!examsByTopic.has(topicId)) {
              examsByTopic.set(topicId, []);
            }
            if (!examsByTopic.get(topicId)!.find((e: any) => e.id === exam.id)) {
              examsByTopic.get(topicId)!.push(exam);
            }
          }
        }
      }

      const topicsData: TopicDisplayData[] = topicsList.map((t: any) => {
        const topicId = t.topic_id || t.id;
        const actualQuestionCount = questionCountByTopic.get(topicId) || t.total_questions || 0;
        const actualExamCount = examCountByTopic.get(topicId) || t.exam_count || 0;
        const examList = examsByTopic.get(topicId) || t.exams || [];
        
        return {
          id: topicId,
          topic_id: topicId,
          topic_name: t.topic_name || t.name || "Unknown Topic",
          category_id: t.category_id || 0,
          category_name: t.category_name || categoryMap.get(t.category_id) || "Uncategorized",
          difficulty: t.difficulty || "medium",
          is_active: t.is_active ?? true,
          total_questions: actualQuestionCount,
          approved_questions: Math.floor(actualQuestionCount * 0.8),
          pending_questions: Math.floor(actualQuestionCount * 0.2),
          total_exams: actualExamCount,
          avg_exam_duration: 30,
          avg_points: 1,
          popularity_score: actualQuestionCount * 10 + actualExamCount * 20,
          exam_categories: [t.category_name || categoryMap.get(t.category_id) || "Uncategorized"],
          question_types: ["multiple_choice"],
          tags: [],
          learning_objectives_count: 0,
          recent_activity: 0,
          exam_usage_count: actualExamCount,
          student_attempts: 0,
          difficulty_distribution: { 
            easy: 0, 
            medium: 0, 
            hard: 0 
          },
          exam_details: examList.map((ex: any) => ({
            id: ex.id,
            exam_title: ex.exam_title || ex.title || "Unknown Exam",
            category_name: t.category_name
          })),
        };
      });

      setAllTopics(topicsData);
    } catch (err: any) {
      console.error('[Topics] Error:', err);
      setError(err?.message || 'Failed to load topics. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchCategories = useCallback(async () => {
    try {
      const response = await categoryApi.getAll();
      const data = response as any;
      if (data) {
        if (Array.isArray(data)) setCategories(data);
        else if (data.data && Array.isArray(data.data)) setCategories(data.data);
      }
    } catch (err) {
      console.error("Failed to fetch categories:", err);
    }
  }, []);

  const fetchDepartments = useCallback(async () => {
    try {
      const simpleData = await departmentApi.getAllSimple();
      const departmentsData = Array.isArray(simpleData) ? simpleData : 
                        (simpleData && (simpleData as any).data && Array.isArray((simpleData as any).data) ? (simpleData as any).data : []);
      setDepartments(departmentsData);
    } catch (err) {
      try {
        const fallback = await departmentApi.getAll();
        setDepartments(Array.isArray(fallback) ? fallback : []);
      } catch (fallbackErr) {
        console.error("Failed to fetch departments:", fallbackErr);
      }
    }
  }, []);

  useEffect(() => {
    fetchTopics();
    fetchCategories();
    fetchDepartments();
  }, [fetchTopics, fetchCategories, fetchDepartments]);

  const handleCategoryFilter = (categoryId: number | null) => {
    setSelectedCategory(categoryId);
    setPagination((prev) => ({ ...prev, page: 1 }));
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

      const res = await questionApi.getByTopic(topic.topic_id);
      const questions = Array.isArray(res) ? res : [];

      setTopicQuestions(questions.map((q: any) => ({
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
        student_attempts: q.student_attempts || 0,
        exams: q.exams || [],
        created_at: q.created_at,
        updated_at: q.updated_at,
      })));
    } catch (error) {
      console.error("Failed to fetch questions:", error);
      toast.error((error as Error)?.message || "Failed to load questions");
    } finally {
      setLoadingTopicQuestions(false);
    }
  };

  const handleCreateExamFromTopic = (topic: TopicDisplayData) => {
    setSelectedTopicForQuestions(topic);
    setNewExam({
      exam_title: `${topic.topic_name} Exam`,
      description: `Exam generated from topic: ${topic.topic_name}`,
      password: "",
      total_time: 30,
      category_id: topic.category_id || 0,
      department_id: 0,
      shuffle_questions: false,
      is_active: true,
    });
    setIsCreateExamDialogOpen(true);
  };

  const handleCreateExamSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTopicForQuestions) return;
    try {
      setIsCreatingExam(true);
      const exam = await examApi.create({
        exam_title: newExam.exam_title,
        description: newExam.description,
        category_id: Number(newExam.category_id),
        department_id: Number(newExam.department_id) || undefined,
        password: newExam.password || undefined,
        total_time: newExam.total_time,
        topic_id: selectedTopicForQuestions.topic_id,
        is_active: newExam.is_active,
      });

      // Save shuffle settings
      if (exam?.id) {
        try {
          await examApi.saveExamSettings(exam.id, {
            shuffle_questions: newExam.shuffle_questions,
            question_shuffle_seed: null,
          });
        } catch (settingsErr) {
          console.error("Failed to save shuffle settings", settingsErr);
        }
      }

      toast.success(`Exam created successfully!`);
      setIsCreateExamDialogOpen(false);
      setNewExam({
        exam_title: "",
        description: "",
        password: "",
        total_time: 30,
        category_id: 0,
        department_id: 0,
        shuffle_questions: false,
        is_active: true,
      });
      fetchTopics();
    } catch (error) {
      toast.error("Failed to create exam");
    } finally {
      setIsCreatingExam(false);
    }
  };

  const topicStats = useMemo(() => {
    const total = allTopics.length;
    const totalQuestions = allTopics.reduce((sum, t) => sum + t.total_questions, 0);
    const totalExams = allTopics.reduce((sum, t) => sum + t.total_exams, 0);
    const activeTopics = allTopics.filter((t) => t.total_questions > 0).length;
    return { total, totalQuestions, totalExams, activeTopics };
  }, [allTopics]);

  const top5Popular = useMemo(
    () => [...allTopics].sort((a, b) => b.popularity_score - a.popularity_score).slice(0, 5),
    [allTopics]
  );

  if (isAuthenticated === false) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#594fb6]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f9fafb] pb-20">
      {/* 1. HEADER SECTION */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-census-ink tracking-tight">Topics</h1>
          <p className="text-[#78716C] font-medium">Organize questions by subject and category</p>
        </div>
        <div className="flex items-center gap-3">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={fetchTopics}
            className="h-10 rounded-xl border-stone-200 bg-white font-bold text-[#57534E] hover:bg-stone-100/60"
          >
            <RefreshCw className={cn("mr-2 h-4 w-4", loading && "animate-spin")} />
            Refresh
          </Button>
          <Button 
            size="sm" 
            className="h-10 rounded-xl bg-[#594fb6] hover:bg-[#483f9a] font-bold shadow-lg shadow-purple-200"
            onClick={() => toast.info("Create Topic feature coming soon!")}
          >
            <Plus className="mr-2 h-4 w-4" />
            Create Topic
          </Button>
        </div>
      </div>

      {/* 2. KPI SUMMARY (COMPACT) */}
      <div className="flex flex-wrap items-center gap-4 mb-8">
        {[
          { label: "Total Topics", value: topicStats.total, icon: BookOpen, color: "text-blue-600", bg: "bg-blue-50" },
          { label: "Active Topics", value: topicStats.activeTopics, icon: Target, color: "text-emerald-600", bg: "bg-emerald-50" },
          { label: "Total Questions", value: topicStats.totalQuestions, icon: FileText, color: "text-purple-600", bg: "bg-purple-50" },
          { label: "Exam Usage", value: topicStats.totalExams, icon: Award, color: "text-amber-600", bg: "bg-amber-50" },
        ].map((stat, i) => (
          <div key={i} className="flex items-center gap-3 bg-white px-4 py-2.5 rounded-2xl border border-stone-200/70 shadow-sm">
            <div className={cn("p-2 rounded-xl", stat.bg)}>
              <stat.icon className={cn("h-4 w-4", stat.color)} />
            </div>
            <div>
              <p className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-wider leading-none mb-1">{stat.label}</p>
              <p className="text-lg font-black text-census-ink leading-none">{stat.value.toLocaleString()}</p>
            </div>
          </div>
        ))}
      </div>

      {/* 3. TOPIC INSIGHT (RANKED LIST) */}
      <section className="mb-10">
        <div className="flex items-center gap-4 mb-6">
          <h2 className="text-lg font-black text-census-ink tracking-tight">Top Performance</h2>
          <div className="h-px flex-1 bg-stone-200/60" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {top5Popular.map((topic, i) => (
            <div key={topic.id} className="bg-white p-4 rounded-2xl border border-stone-200/70 shadow-sm hover:shadow-md transition-all cursor-pointer group" onClick={() => handleViewTopicQuestions(topic)}>
              <div className="flex items-center justify-between mb-3">
                <span className={cn(
                  "flex items-center justify-center h-6 w-6 rounded-lg text-[10px] font-black",
                  i === 0 ? "bg-amber-100 text-amber-600" : "bg-stone-200/60 text-[#A8A29E]"
                )}>
                  #{i + 1}
                </span>
                <TrendingUp className="h-3 w-3 text-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
              <h4 className="font-bold text-census-ink truncate text-sm mb-1">{topic.topic_name}</h4>
              <p className="text-[11px] font-bold text-[#A8A29E] uppercase tracking-wider">{topic.total_questions} Questions</p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. FILTER BAR (STICKY) */}
      <div className="sticky top-4 z-30 mb-6">
        <div className="bg-white/80 backdrop-blur-md p-3 rounded-2xl border border-stone-200 shadow-lg flex flex-col gap-3">
          <div className="flex flex-col lg:flex-row items-center gap-3">
            {/* Search */}
            <div className="relative flex-1 w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A8A29E]" />
              <Input
                placeholder="Search topics by name..."
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="pl-10 h-11 bg-stone-100/60 border-none rounded-xl text-sm font-medium focus-visible:ring-[#594fb6]"
              />
            </div>

            <div className="flex items-center gap-3 w-full lg:w-auto">
              {/* Category Dropdown */}
              <Select value={selectedCategory?.toString() || "all"} onValueChange={(val) => handleCategoryFilter(val === "all" ? null : Number(val))}>
                <SelectTrigger className="h-11 w-full lg:w-[180px] rounded-xl border-stone-200 font-bold text-[#57534E] bg-white">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-stone-200">
                  <SelectItem value="all">All Categories</SelectItem>
                  {categories.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id.toString()}>{cat.category_name || cat.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Sort Dropdown */}
              <Select value={sortBy} onValueChange={(val: any) => setSortBy(val)}>
                <SelectTrigger className="h-11 w-full lg:w-[160px] rounded-xl border-stone-200 font-bold text-[#57534E] bg-white">
                  <SelectValue placeholder="Sort By" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-stone-200">
                  <SelectItem value="popularity">Popularity</SelectItem>
                  <SelectItem value="questions">Questions Count</SelectItem>
                  <SelectItem value="name">Alphabetical</SelectItem>
                </SelectContent>
              </Select>

              {/* Page Size */}
              <Select value={pagination.limit.toString()} onValueChange={(val) => setPagination(prev => ({ ...prev, limit: Number(val), page: 1 }))}>
                <SelectTrigger className="h-11 w-[100px] rounded-xl border-stone-200 font-bold text-[#57534E] bg-white">
                  <SelectValue placeholder="Size" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-stone-200">
                  <SelectItem value="10">10 / pg</SelectItem>
                  <SelectItem value="25">25 / pg</SelectItem>
                  <SelectItem value="50">50 / pg</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Category Chips */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <Badge 
              onClick={() => handleCategoryFilter(null)}
              className={cn(
                "cursor-pointer px-4 py-1.5 rounded-full border-none font-bold text-[11px] transition-all",
                selectedCategory === null ? "bg-[#594fb6] text-white" : "bg-stone-200/60 text-[#78716C] hover:bg-stone-200"
              )}
            >
              All Topics
            </Badge>
            {categories.slice(0, 8).map((cat) => (
              <Badge 
                key={cat.id}
                onClick={() => handleCategoryFilter(cat.id)}
                className={cn(
                  "cursor-pointer px-4 py-1.5 rounded-full border-none font-bold text-[11px] whitespace-nowrap transition-all",
                  selectedCategory === cat.id ? "bg-[#594fb6] text-white" : "bg-stone-200/60 text-[#78716C] hover:bg-stone-200"
                )}
              >
                {cat.category_name || cat.name}
              </Badge>
            ))}
          </div>
        </div>
      </div>

      {/* 5. TOPICS TABLE */}
      <div className="bg-white rounded-[2rem] border border-stone-200/70 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-20 flex flex-col items-center gap-4">
            <Loader2 className="h-10 w-10 animate-spin text-[#594fb6]" />
            <p className="text-[#A8A29E] font-bold italic">Gathering intelligence...</p>
          </div>
        ) : (
          <>
            <Table>
              <TableHeader className="bg-stone-100/60">
                <TableRow className="border-none">
                  <TableHead className="py-5 pl-8 font-black text-[#A8A29E] uppercase tracking-widest text-[10px]">Topic Name</TableHead>
                  <TableHead className="py-5 font-black text-[#A8A29E] uppercase tracking-widest text-[10px]">Questions</TableHead>
                  <TableHead className="py-5 pr-8 text-right font-black text-[#A8A29E] uppercase tracking-widest text-[10px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topics.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="py-20 text-center">
                      <Layers className="h-12 w-12 text-stone-200 mx-auto mb-4" />
                      <p className="text-[#A8A29E] font-bold italic">No topics match your current filters</p>
                    </TableCell>
                  </TableRow>
                ) : (
                  topics.map((topic) => (
                    <TableRow key={topic.id} className="border-b border-stone-200/70 hover:bg-stone-100/60 transition-colors group">
                      <TableCell className="py-5 pl-8">
                        <div className="flex flex-col">
                          <span className="font-bold text-census-ink group-hover:text-[#594fb6] transition-colors cursor-pointer" onClick={() => handleViewTopicQuestions(topic)}>
                            {topic.topic_name}
                          </span>
                          <span className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-tighter mt-0.5">ID: {topic.topic_id}</span>
                        </div>
                      </TableCell>
                      <TableCell className="py-5">
                        <div className="flex items-center gap-2">
                          <div className="h-8 w-8 rounded-lg bg-emerald-50 flex items-center justify-center font-black text-emerald-600 text-xs">
                            {topic.total_questions}
                          </div>
                          <div className="flex flex-col gap-1 w-24 text-[10px] font-bold text-[#A8A29E]">
                             Questions
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="py-5 pr-8 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg hover:bg-stone-200/60">
                              <MoreVertical className="h-4 w-4 text-[#A8A29E]" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48 rounded-xl border-stone-200 shadow-xl p-2">
                            <DropdownMenuLabel className="text-[10px] font-black text-[#A8A29E] uppercase tracking-widest px-2 pb-2">Management</DropdownMenuLabel>
                            <DropdownMenuItem onClick={() => handleViewTopicQuestions(topic)} className="rounded-lg font-bold text-sm text-[#57534E] focus:bg-stone-100/60 focus:text-[#594fb6]">
                              <Eye className="mr-2 h-4 w-4" />
                              View Questions
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleCreateExamFromTopic(topic)} className="rounded-lg font-bold text-sm text-[#57534E] focus:bg-stone-100/60 focus:text-[#594fb6]">
                              <Plus className="mr-2 h-4 w-4" />
                              Create Exam
                            </DropdownMenuItem>
                            <DropdownMenuSeparator className="my-2 bg-stone-200/60" />
                            <DropdownMenuItem onClick={() => handleTopicClick(topic)} className="rounded-lg font-bold text-sm text-[#57534E] focus:bg-stone-100/60 focus:text-[#594fb6]">
                              <ChevronRight className="mr-2 h-4 w-4" />
                              Topic Details
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div className="bg-stone-100/60 p-6 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-stone-200/70">
                <p className="text-xs font-bold text-[#A8A29E] uppercase tracking-widest">
                  Page {pagination.page} of {pagination.totalPages} • Total {pagination.total} Topics
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={pagination.page === 1}
                    onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
                    className="rounded-xl font-bold text-[#57534E] hover:bg-white shadow-sm"
                  >
                    Previous
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={pagination.page === pagination.totalPages}
                    onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
                    className="rounded-xl font-bold text-[#57534E] hover:bg-white shadow-sm"
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Topic Questions Dialog */}
      <Dialog open={isQuestionsDialogOpen} onOpenChange={setIsQuestionsDialogOpen}>
        <DialogContent className="sm:max-w-4xl max-h-[80vh] overflow-y-auto rounded-[2rem]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl font-black">
              <BookOpen className="h-5 w-5 text-[#594fb6]" />
              Questions for {selectedTopicForQuestions?.topic_name}
            </DialogTitle>
            <DialogDescription className="font-medium">
              View and manage questions associated with this topic.
            </DialogDescription>
          </DialogHeader>

          {loadingTopicQuestions ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-10 w-10 animate-spin text-[#594fb6]" />
            </div>
          ) : (
            <div className="space-y-4 py-4">
              {topicQuestions.map((question, idx) => (
                <div key={question.id} className="p-5 rounded-2xl border border-stone-200/70 bg-stone-100/60 hover:bg-white transition-all">
                  <div className="flex gap-4">
                    <span className="h-6 w-6 rounded-lg bg-stone-200/60 flex items-center justify-center text-[10px] font-black text-[#A8A29E]">
                      {idx + 1}
                    </span>
                    <div className="flex-1 space-y-3">
                      <p className="font-bold text-census-ink leading-relaxed">{question.question_text}</p>
                      {question.options && question.options.length > 0 && (
                        <div className="space-y-0.5 mt-1">
                          {question.options.map((opt: any, oi: number) => (
                            <div key={oi} className="flex items-center gap-2 text-xs text-[#78716C]">
                              <span className="font-mono font-bold text-[#A8A29E] w-4 shrink-0">{String.fromCharCode(65 + oi)}.</span>
                              <span>{opt.option_text}</span>
                              {opt.is_correct && <CheckCircle className="h-3 w-3 text-green-500 shrink-0" />}
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="flex flex-wrap gap-2 mt-2">
                        <Badge variant="outline" className="bg-white text-[10px] font-black uppercase tracking-widest">{question.question_type}</Badge>
                        <Badge className={cn(
                          "text-[10px] font-black uppercase tracking-widest border-none",
                          question.approved ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"
                        )}>
                          {question.approved ? "Approved" : "Pending"}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsQuestionsDialogOpen(false)} className="rounded-xl font-bold">
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Exam Dialog */}
      <Dialog open={isCreateExamDialogOpen} onOpenChange={setIsCreateExamDialogOpen}>
        <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto rounded-[2rem]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl font-black">
              <Plus className="h-5 w-5 text-[#594fb6]" />
              Create Exam from Topic
            </DialogTitle>
            <DialogDescription className="font-medium">
              Configure your new exam based on &quot;{selectedTopicForQuestions?.topic_name}&quot;.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateExamSubmit} className="space-y-6 py-4">
            <div className="rounded-2xl border border-stone-200 p-6 space-y-5">
              <h3 className="text-sm font-bold text-[#78716C] uppercase tracking-wider">Exam Details</h3>

              <div className="space-y-2">
                <Label className="text-sm font-bold text-[#44403C]">Exam Title</Label>
                <Input
                  value={newExam.exam_title}
                  onChange={(e) => setNewExam({ ...newExam, exam_title: e.target.value })}
                  className="h-11 rounded-xl border-stone-200"
                  required
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm font-bold text-[#44403C]">Category</Label>
                  <Select
                    value={String(newExam.category_id)}
                    onValueChange={(val) => setNewExam({ ...newExam, category_id: Number(val) })}
                  >
                    <SelectTrigger className="h-11 rounded-xl border-stone-200">
                      <SelectValue placeholder="Select a category" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((cat) => (
                        <SelectItem key={cat.id} value={String(cat.id)}>
                          {cat.category_name || cat.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-bold text-[#44403C]">Department</Label>
                  <Select
                    value={String(newExam.department_id)}
                    onValueChange={(val) => setNewExam({ ...newExam, department_id: Number(val) })}
                  >
                    <SelectTrigger className="h-11 rounded-xl border-stone-200">
                      <SelectValue placeholder="Select a department" />
                    </SelectTrigger>
                    <SelectContent>
                      {departments.map((dept) => (
                        <SelectItem key={dept.id} value={String(dept.id)}>
                          {dept.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-bold text-[#44403C]">Description</Label>
                <Textarea
                  placeholder="Internal notes for staff..."
                  value={newExam.description}
                  onChange={(e) => setNewExam({ ...newExam, description: e.target.value })}
                  className="rounded-xl border-stone-200 resize-none"
                  rows={3}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-stone-200 p-6 space-y-5">
              <h3 className="text-sm font-bold text-[#78716C] uppercase tracking-wider">Settings</h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm font-bold text-[#44403C]">Time (Min)</Label>
                  <Input
                    type="number"
                    value={newExam.total_time}
                    onChange={(e) => setNewExam({ ...newExam, total_time: Number(e.target.value) })}
                    className="h-11 rounded-xl border-stone-200"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-bold text-[#44403C]">
                    <div className="flex items-center gap-2">
                      Password
                      <ShieldCheck className="h-4 w-4 text-indigo-500" />
                    </div>
                  </Label>
                  <Input
                    type="password"
                    placeholder="Optional"
                    value={newExam.password}
                    onChange={(e) => setNewExam({ ...newExam, password: e.target.value })}
                    className="h-11 rounded-xl border-stone-200"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <div className="flex items-center gap-2">
                  <Shuffle className="h-4 w-4 text-indigo-500" />
                  <Label className="text-sm font-bold text-[#44403C]">Shuffle Questions</Label>
                </div>
                <Switch
                  checked={newExam.shuffle_questions}
                  onCheckedChange={(checked) => setNewExam({ ...newExam, shuffle_questions: checked })}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-emerald-500" />
                  <Label className="text-sm font-bold text-[#44403C]">Active Status</Label>
                </div>
                <Switch
                  checked={newExam.is_active}
                  onCheckedChange={(checked) => setNewExam({ ...newExam, is_active: checked })}
                />
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setIsCreateExamDialogOpen(false)} className="rounded-xl font-bold">
                Cancel
              </Button>
              <Button type="submit" disabled={isCreatingExam} className="rounded-xl bg-[#594fb6] hover:bg-[#483f9a] font-bold shadow-lg shadow-purple-100 min-w-[120px]">
                {isCreatingExam ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create Exam"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
