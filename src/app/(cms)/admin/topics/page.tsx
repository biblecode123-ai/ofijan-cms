"use client";

import React, { useEffect, useState, useMemo, useCallback } from "react";
import { topicApi, questionApi, type ExamCategory, categoryApi, examApi } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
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
  TrendingDown,
  RefreshCw,
} from "lucide-react";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs";
import {
  BarChart as RechartsBarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  LineChart,
  Line,
} from "@/lib/charts";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const MIN_QUESTIONS_FOR_EXAM = 3;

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
  student_attempts: number;
  difficulty_distribution?: {
    easy: number;
    medium: number;
    hard: number;
  };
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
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
    password: "",
    total_time: 30,
    category_id: 0,
  });

  const [popularityCategory, setPopularityCategory] = useState<string>("all");
  const [examAttempts, setExamAttempts] = useState<any[]>([]);
  const [scoreDistribution, setScoreDistribution] = useState<any[]>([]);
  const [loadingAttempts, setLoadingAttempts] = useState(false);
  const [refreshInterval, setRefreshInterval] = useState<NodeJS.Timeout | null>(null);

  const filteredTopics = useMemo(() => {
    let result = Array.isArray(allTopics) ? allTopics : [];
    if (selectedCategory !== null) {
      result = result.filter(t => t.category_id === selectedCategory);
    }
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (topic) =>
          topic.topic_name.toLowerCase().includes(query) ||
          String(topic.topic_id).includes(query) ||
          topic.category_name.toLowerCase().includes(query)
      );
    }
    // Filter for topics with high question count or linked to exams (for Create Exam)
    result = result.filter(t => t.total_questions >= MIN_QUESTIONS_FOR_EXAM || t.total_exams > 0);
    return result;
  }, [allTopics, searchQuery, selectedCategory]);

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

      // Fetch topics, exams, and questions to calculate proper counts
      const [topicsResponse, categoriesData, examsResponse, questionsResponse] = await Promise.all([
        topicApi.getGroupedWithStats().catch(async (err) => {
          console.warn("Failed to fetch grouped topics, falling back to all topics:", err);
          try {
            const rawTopics = await topicApi.getAllNoPagination();
            return Array.isArray(rawTopics) ? rawTopics.map(t => ({
              topic_id: t.id,
              topic_name: t.topic_name,
              category_id: t.category_id,
              difficulty: t.difficulty || 'medium',
              total_questions: 0,
              exam_count: 0,
              exams: [],
              category_name: (t as any).category?.category_name || (t as any).category_name
            })) : [];
          } catch(e) {
            console.error("Fallback all topics failed too:", e);
            return [];
          }
        }),
        categoryApi.getAll().catch((err) => {
          console.error("Failed to fetch categories:", err);
          return [];
        }),
        // Fetch all exams to calculate exam counts per topic
        examApi.getAll().catch((err) => {
          console.warn("Failed to fetch exams:", err);
          return [];
        }),
        // Fetch questions to get actual question counts per topic
        questionApi.getAll().catch((err) => {
          console.warn("Failed to fetch questions:", err);
          return [];
        }),
      ]);

      // Ensure we always have arrays
      const topicsList = topicsResponse ? (Array.isArray(topicsResponse) ? topicsResponse : (topicsResponse as any)?.data || []) : [];
      const categoriesList = categoriesData ? (Array.isArray(categoriesData) ? categoriesData : (categoriesData as any)?.data || []) : [];
      const examsList = examsResponse ? (Array.isArray(examsResponse) ? examsResponse : (examsResponse as any)?.data || []) : [];
      const questionsList = questionsResponse ? (Array.isArray(questionsResponse) ? questionsResponse : (questionsResponse as any)?.data || []) : [];

      console.log("[Topics] Loaded:", { 
        topics: topicsList.length, 
        categories: categoriesList.length, 
        exams: examsList.length, 
        questions: questionsList.length 
      });

      // Build category lookup map
      const categoryMap = new Map<number, string>();
      for (const cat of categoriesList) {
        categoryMap.set(cat.id, cat.category_name || cat.name || "Unknown");
      }

      // Calculate question counts per topic
      const questionCountByTopic = new Map<number, number>();
      for (const q of questionsList) {
        const topicId = q.topic_id || q.topic?.id;
        if (topicId) {
          questionCountByTopic.set(topicId, (questionCountByTopic.get(topicId) || 0) + 1);
        }
      }

      // Calculate exam counts per topic by checking which exams use questions from each topic
      const examCountByTopic = new Map<number, number>();
      const examsByTopic = new Map<number, any[]>();
      
      for (const exam of examsList) {
        // Check if exam has topic_id directly
        if (exam.topic_id) {
          examCountByTopic.set(exam.topic_id, (examCountByTopic.get(exam.topic_id) || 0) + 1);
          if (!examsByTopic.has(exam.topic_id)) {
            examsByTopic.set(exam.topic_id, []);
          }
          examsByTopic.get(exam.topic_id)!.push(exam);
        }
        // Check if exam has category_id that matches topic's category
        if (exam.category_id) {
          // Find topics in this category
          const topicsInCategory = topicsList.filter((t: any) => 
            (t.category_id || t.category?.id) === exam.category_id
          );
          for (const topic of topicsInCategory) {
            const topicId = topic.topic_id || topic.id;
            examCountByTopic.set(topicId, (examCountByTopic.get(topicId) || 0) + 1);
            if (!examsByTopic.has(topicId)) {
              examsByTopic.set(topicId, []);
            }
            // Avoid duplicates
            if (!examsByTopic.get(topicId)!.find((e: any) => e.id === exam.id)) {
              examsByTopic.get(topicId)!.push(exam);
            }
          }
        }
      }

      console.log("[Topics] Calculated counts:", {
        questionCounts: Array.from(questionCountByTopic.entries()),
        examCounts: Array.from(examCountByTopic.entries())
      });

      // Transform topics from API to display format
      const topicsData: TopicDisplayData[] = topicsList.map((t: any) => {
        const topicId = t.topic_id || t.id;
        
        // Get actual counts from our calculations
        const actualQuestionCount = questionCountByTopic.get(topicId) || t.total_questions || 0;
        const actualExamCount = examCountByTopic.get(topicId) || t.exam_count || 0;
        const examList = examsByTopic.get(topicId) || t.exams || [];
        
        // Difficulty distribution would come from question API with difficulty field
        // For now, default to 0 until backend provides this data
        const easy = 0;
        const medium = 0;
        const hard = 0;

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
            easy: Math.max(0, easy), 
            medium: Math.max(0, medium), 
            hard: Math.max(0, hard) 
          },
          exam_details: examList.map((ex: any) => ({
            id: ex.id,
            exam_title: ex.exam_title || ex.title || "Unknown Exam",
            category_name: t.category_name
          })),
        };
      });

      // Handle empty state
      if (topicsData.length === 0) {
        setError("No topics with questions found. Please add questions to topics first.");
      }

      setAllTopics(topicsData);
      setPagination(prev => ({
        ...prev,
        page: 1,
        total: topicsData.length,
        totalPages: Math.ceil(topicsData.length / prev.limit),
      }));
} catch (err: any) {
      console.error('[Topics] Error details:', err);
      
      if (err.status === 401) {
        setError('Authentication required. Please log in again.');
      } else if (err.status === 403) {
        setError('Access denied. You don t have permission to view topics.');
      } else if (err.status === 404) {
        setError('Topics service not found. Please check if the backend is running.');
      } else if (err.status >= 500) {
        setError('Server error. Please try again later.');
      } else if (err.name === 'TypeError' && err.message.includes('fetch')) {
        setError('Network error. Please check your connection and try again.');
      } else {
        setError('Failed to load topics. Please try again.');
      }
      
      setTopics([]);
      setAllTopics([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchCategories = useCallback(async () => {
    try {
      const response = await categoryApi.getAll();
      const data = response as any;
      // Ensure we have valid category data
      if (data) {
        if (Array.isArray(data)) {
          setCategories(data);
        } else if (data.data && Array.isArray(data.data)) {
          setCategories(data.data);
        } else {
          setCategories([]);
        }
      } else {
        setCategories([]);
      }
    } catch (err) {
      console.error("Failed to fetch categories:", err);
      // Set empty array to prevent crash
      setCategories([]);
    }
  }, []);

  const fetchExamAttempts = useCallback(async () => {
    try {
      setLoadingAttempts(true);
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
      
      const response = await fetch('/api/admin/exam-attempts', {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch exam attempts');
      }
      
      const data = await response.json();
      
      setExamAttempts(data.attempts || []);
      setScoreDistribution(data.score_distribution || []);
    } catch (err) {
      console.error("Failed to fetch exam attempts:", err);
      // Fallback to exam API
      try {
        const response = await examApi.getAll();
        const examsData = Array.isArray(response) ? response : (response as any)?.data || [];
        
        // Use real exam data without mock values - attempts data should come from exam-attempts API
        const attemptsData = examsData.map((exam: any) => ({
          exam_id: exam.id,
          exam_title: exam.exam_title || exam.title,
          category_id: exam.category_id,
          attempts: exam.attempts_count || 0,
          completed: exam.completed_count || 0,
          avg_score: exam.average_score || 0,
          last_attempt: exam.updated_at || null,
        }));
        
        setExamAttempts(attemptsData);
        setScoreDistribution([]);
      } catch (fallbackErr) {
        console.error("Fallback also failed:", fallbackErr);
        setExamAttempts([]);
      }
    } finally {
      setLoadingAttempts(false);
    }
  }, []);

  // Check authentication on mount
  useEffect(() => {
    const checkAuth = async () => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
      if (!token) {
        setIsAuthenticated(false);
        router.push('/login');
        return;
      }
      
      try {
        const response = await fetch('/api/users/me', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (response.ok) {
          const userData = await response.json();
          if (userData.role !== 'admin' && userData.role !== 'teacher') {
            setIsAuthenticated(false);
            router.push('/unauthorized');
            return;
          }
          setIsAuthenticated(true);
        } else {
          setIsAuthenticated(false);
          router.push('/login');
        }
      } catch (err) {
        setIsAuthenticated(false);
        router.push('/login');
      }
    };
    
    checkAuth();
  }, [router]);

  // Real-time refresh for exam attempts (every 30 seconds)
  useEffect(() => {
    const startPolling = () => {
      const interval = setInterval(() => {
        fetchExamAttempts();
      }, 30000);
      setRefreshInterval(interval);
    };
    
    if (isAuthenticated === true) {
      startPolling();
    }
    
    return () => {
      if (refreshInterval) {
        clearInterval(refreshInterval);
      }
    };
  }, [isAuthenticated, fetchExamAttempts]);

  // Fetch data once on mount when authenticated
  useEffect(() => {
    if (isAuthenticated === true) {
      fetchTopics();
      fetchCategories();
      fetchExamAttempts();
    }
  }, [isAuthenticated]);

  const handleCategoryFilter = (categoryId: number | null) => {
    setSelectedCategory(categoryId);
    setSearchQuery("");
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const handleSearchChange = (query: string) => {
    setSearchQuery(query);
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const handleTopicClick = (topic: TopicDisplayData) => {
    if (typeof window !== 'undefined') {
      router.push(`/admin/topics/${topic.topic_id}`);
    }
  };

  const handleViewTopicQuestions = async (topic: TopicDisplayData) => {
    try {
      setSelectedTopicForQuestions(topic);
      setLoadingTopicQuestions(true);
      setIsQuestionsDialogOpen(true);

      try {
        // Get token safely for client-side only
        const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
        
        // Use the new topic questions API endpoint
        const questionsResponse = await fetch(`/api/admin/questions/topic/${topic.topic_id}?page=1&per_page=100&include_unapproved=false&sort_by=created_at&sort_order=desc`, {
          headers: {
            'Authorization': token ? `Bearer ${token}` : '',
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
          student_attempts: q.student_attempts || 0,
          exams: q.exams || (q.exam ? [{ 
            id: q.exam.id, 
            exam_title: q.exam.exam_title, 
            category: q.exam.category 
          }] : []),
          created_at: q.created_at,
          updated_at: q.updated_at,
        }));

        transformedQuestions.sort((a, b) => a.question_type.localeCompare(b.question_type));
        setTopicQuestions(transformedQuestions);
      } catch (apiError) {
        console.warn('New API failed, falling back to topicApi.getQuestions:', apiError);
        
        // Fallback to original method
        const questionsData = await topicApi.getQuestions(topic.topic_id);
        const questions = Array.isArray(questionsData) ? questionsData : (questionsData as any)?.questions || (questionsData as any)?.data || [];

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
          student_attempts: q.student_attempts || 0,
          exams: q.exams || (q.exam ? [{ 
            id: q.exam.id, 
            exam_title: q.exam.exam_title || q.exam_title, 
            category: q.exam.category || (q.exam_category ? { id: 0, category_name: q.exam_category } : undefined)
          }] : []),
          created_at: q.created_at,
          updated_at: q.updated_at,
        }));

        transformedQuestions.sort((a, b) => a.question_type.localeCompare(b.question_type));
        setTopicQuestions(transformedQuestions);
      }
    } catch (error) {
      console.error("Failed to fetch topic questions:", error);
      toast.error("Failed to load questions for this topic");
    } finally {
      setLoadingTopicQuestions(false);
    }
  };

  const handleExamClick = (examId: number, examTitle: string) => {
    console.log(`[Topics] Clicking exam: ${examTitle} (ID: ${examId})`);
    if (typeof window !== 'undefined') {
      console.log(`[Topics] Navigating to: /admin/exams/${examId}/questions`);
      router.push(`/admin/exams/${examId}/questions`);
    } else {
      console.log(`[Topics] Window not available, cannot navigate`);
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
        // Get token safely for client-side only
        const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
        
        // Use the new create exam from topic API endpoint
        const examResponse = await fetch(`/api/admin/topics/${selectedTopicForQuestions.topic_id}/create-exam`, {
          method: 'POST',
          headers: {
            'Authorization': token ? `Bearer ${token}` : '',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            exam_title: newExam.exam_title,
            description: newExam.description,
            category_id: newExam.category_id,
            password: newExam.password || undefined,
            total_time: newExam.total_time,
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
          ...newExam,
          exam_title: "",
          description: "",
          password: "",
        });

        fetchTopics();
      } catch (apiError) {
        console.warn('New API failed, falling back to examApi.create:', apiError);
        
        // Fallback to original method
        const examData = {
          exam_title: newExam.exam_title,
          description: newExam.description,
          password: newExam.password || undefined,
          total_time: newExam.total_time,
          category_id: newExam.category_id,
          topic_id: selectedTopicForQuestions.topic_id,
        };

        await examApi.create(examData);
        toast.success(`Exam "${newExam.exam_title}" created successfully!`);

        setIsCreateExamDialogOpen(false);
        setNewExam({
          ...newExam,
          exam_title: "",
          description: "",
          password: "",
        });

        fetchTopics();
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
        <div 
          className="cursor-pointer group"
          onClick={(e) => {
            e.stopPropagation();
            handleViewTopicQuestions(topic);
          }}
        >
          <div className="font-medium text-[#594fb6] group-hover:underline flex items-center gap-1">
            {safeRender(topic.topic_name)}
            <Eye className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
          <div className="flex items-center gap-2 mt-1">
            <Badge variant="outline" className="text-[10px] h-4 uppercase font-bold tracking-wider bg-slate-50">
              {safeRender(topic.difficulty)}
            </Badge>
          </div>
        </div>
      ),
    },
    {
      key: "category_name",
      header: "Category",
      render: (topic) => (
        <div className="min-w-[100px]">
          {topic.category_name && topic.category_name !== "Uncategorized" ? (
            <Badge 
              variant="outline" 
              className="text-xs font-semibold bg-purple-50 text-[#594fb6] border-purple-200 hover:bg-purple-100 transition-colors cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                handleCategoryFilter(topic.category_id);
              }}
            >
              <Layers className="h-3 w-3 mr-1" />
              {safeRender(topic.category_name)}
            </Badge>
          ) : (
            <span className="text-xs text-slate-400 italic">Uncategorized</span>
          )}
        </div>
      ),
    },
    {
      key: "total_questions",
      header: "Questions",
      render: (topic) => (
        <div className="space-y-1.5 min-w-[120px]">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-700 font-semibold">{safeRender(topic.total_questions)} total</span>
          </div>
          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div 
              className="bg-green-500 transition-all" 
              style={{ width: `${(topic.difficulty_distribution?.easy || 0) / (topic.total_questions || 1) * 100}%` }}
              title={`Easy: ${topic.difficulty_distribution?.easy || 0}`}
            />
            <div 
              className="bg-yellow-500 transition-all" 
              style={{ width: `${(topic.difficulty_distribution?.medium || 0) / (topic.total_questions || 1) * 100}%` }}
              title={`Medium: ${topic.difficulty_distribution?.medium || 0}`}
            />
            <div 
              className="bg-red-500 transition-all" 
              style={{ width: `${(topic.difficulty_distribution?.hard || 0) / (topic.total_questions || 1) * 100}%` }}
              title={`Hard: ${topic.difficulty_distribution?.hard || 0}`}
            />
          </div>
          <div className="flex gap-2 text-[10px] text-slate-500 font-medium whitespace-nowrap">
            <span className="flex items-center gap-0.5"><span className="w-1.5 h-1.5 rounded-full bg-green-500"/> {topic.difficulty_distribution?.easy || 0}E</span>
            <span className="flex items-center gap-0.5"><span className="w-1.5 h-1.5 rounded-full bg-yellow-500"/> {topic.difficulty_distribution?.medium || 0}M</span>
            <span className="flex items-center gap-0.5"><span className="w-1.5 h-1.5 rounded-full bg-red-500"/> {topic.difficulty_distribution?.hard || 0}H</span>
          </div>
        </div>
      ),
    },
    {
      key: "total_exams",
      header: "Exam Usage",
      render: (topic) => (
        <div className="min-w-[200px] space-y-2">
          {topic.total_exams > 0 ? (
            <>
              <div className="flex items-center gap-1.5">
                <div className="flex items-center justify-center h-6 w-6 rounded-full bg-blue-50 text-blue-600">
                  <FileText className="h-3.5 w-3.5" />
                </div>
                <span className="text-sm font-bold text-slate-800">{safeRender(topic.total_exams)}</span>
                <span className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">Exam{topic.total_exams !== 1 ? 's' : ''}</span>
              </div>
              
              {/* Clickable Exam Names */}
              {topic.exam_details && topic.exam_details.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {topic.exam_details.map((exam) => (
                    <button
                      key={exam.id}
                      onClick={() => handleExamClick(exam.id, exam.exam_title)}
                      className="flex items-center gap-1 bg-blue-50 hover:bg-blue-100 px-1.5 py-0.5 rounded text-[10px] border border-blue-200 transition-colors cursor-pointer group"
                      title={`Click to manage questions in "${exam.exam_title}"`}
                    >
                      <span className="font-semibold text-blue-700 group-hover:text-blue-800">{safeRender(exam.exam_title)}</span>
                      {exam.category_name && (
                        <span className="text-slate-400 font-normal italic border-l border-slate-300 pl-1 ml-1">
                          {safeRender(exam.category_name)}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="flex items-center gap-1.5 text-slate-400">
              <div className="flex items-center justify-center h-6 w-6 rounded-full bg-slate-50">
                <FileText className="h-3.5 w-3.5" />
              </div>
              <span className="text-xs italic">No usage found</span>
            </div>
          )}
        </div>
      ),
    },
    {
      key: "actions",
      header: "Quick Actions",
      render: (topic) => (
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            className="h-8 text-[#594fb6] hover:text-[#594fb6] hover:bg-purple-50"
            onClick={(e) => {
              e.stopPropagation();
              handleViewTopicQuestions(topic);
            }}
            disabled={topic.total_questions === 0}
          >
            <Eye className="h-4 w-4 mr-1" />
            Questions
          </Button>
          <Button
            size="sm"
            className="h-8 bg-[#594fb6] hover:bg-[#483f9a]"
            onClick={(e) => {
              e.stopPropagation();
              handleCreateExamFromTopic(topic);
            }}
            disabled={topic.total_questions < MIN_QUESTIONS_FOR_EXAM}
            title={topic.total_questions < MIN_QUESTIONS_FOR_EXAM ? `Need at least ${MIN_QUESTIONS_FOR_EXAM} questions to create exam` : "Create an exam using all questions from this topic"}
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
    const topTopic = [...allTopics].sort((a, b) => b.popularity_score - a.popularity_score)[0] || null;
    return { total, totalQuestions, totalExams, activeTopics, avgPopularity, topTopic };
  }, [allTopics]);

  const popularTopicsFiltered = useMemo(() => {
    if (popularityCategory === "all") return allTopics;
    return allTopics.filter(t => t.category_id.toString() === popularityCategory);
  }, [allTopics, popularityCategory]);

  const filteredTopTopic = useMemo(() => {
    return [...popularTopicsFiltered].sort((a, b) => b.popularity_score - a.popularity_score)[0] || null;
  }, [popularTopicsFiltered]);

  const topTopicsData = useMemo(
    () =>
      [...popularTopicsFiltered]
        .sort((a, b) => b.popularity_score - a.popularity_score)
        .slice(0, 8)
        .map((t, idx) => ({
          name: t.topic_name.length > 15 ? t.topic_name.substring(0, 15) + "..." : t.topic_name,
          questions: t.total_questions,
          exams: t.total_exams,
          score: t.popularity_score,
          fill: idx < 3 ? "#594fb6" : idx < 5 ? "#8B5CF6" : "#A78BFA",
        })),
    [popularTopicsFiltered]
  );

  const top5Popular = useMemo(
    () =>
      [...popularTopicsFiltered]
        .sort((a, b) => b.popularity_score - a.popularity_score)
        .slice(0, 5),
    [popularTopicsFiltered]
  );

  const getScoreDistribution = useMemo(() => {
    if (scoreDistribution.length > 0) {
      return () => scoreDistribution;
    }
    // Fallback distribution
    return () => [
      { range: "0-20", count: 5 },
      { range: "21-40", count: 12 },
      { range: "41-60", count: 28 },
      { range: "61-80", count: 45 },
      { range: "81-100", count: 22 },
    ];
  }, [scoreDistribution]);

  return (
    <div className="space-y-6">
      {/* Authentication check */}
      {isAuthenticated === false && (
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
            <p className="text-slate-500">Checking authentication...</p>
          </div>
        </div>
      )}

      {/* Platform Peak & Category Popularity Tabs */}
      {allTopics.length > 0 && categories.length > 0 && (
        <Tabs defaultValue="all" value={popularityCategory} onValueChange={setPopularityCategory} className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="text-xl font-bold text-slate-800 tracking-tight">Trending Topics</h2>
            <TabsList className="bg-slate-100 flex-wrap h-auto p-1">
              <TabsTrigger value="all" className="text-xs">All Categories</TabsTrigger>
              {categories.filter(c => c && c.id).map(c => (
                <TabsTrigger key={c.id} value={c.id.toString()} className="text-xs">
                  {c.category_name}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          
          <TabsContent value={popularityCategory} className="mt-0 outline-none pt-2">
            {top5Popular.length > 0 ? (
              <Card className="border shadow-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg">Most Popular Topics • {popularityCategory === 'all' ? 'All Categories' : categories.find(c => c && c.id && c.id.toString() === popularityCategory)?.category_name || 'Unknown'}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="rounded-md border">
                    <Table>
                      <TableHeader className="bg-slate-50">
                        <TableRow>
                          <TableHead className="w-[80px]">Rank</TableHead>
                          <TableHead>Topic Name</TableHead>
                          <TableHead className="text-right">Questions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {top5Popular.map((topic, index) => (
                          <TableRow 
                            key={topic.id}
                            className="cursor-pointer hover:bg-slate-50"
                            onClick={() => handleViewTopicQuestions(topic)}
                          >
                            <TableCell className="font-medium text-slate-500">
                              <Badge variant={index === 0 ? "default" : index === 1 ? "secondary" : "outline"} className={`text-xs ${index === 0 ? "bg-yellow-500 text-white" : index === 1 ? "bg-gray-500 text-white" : index === 2 ? "bg-orange-500 text-white" : "text-slate-500"}`}>
                                #{index + 1}
                              </Badge>
                            </TableCell>
                            <TableCell className="font-semibold text-slate-700">{safeRender(topic.topic_name)}</TableCell>
                            <TableCell className="text-right font-medium">{safeRender(topic.total_questions)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card className="border border-slate-200 bg-slate-50 text-slate-500 py-12">
                <div className="flex flex-col items-center justify-center gap-2">
                  <BarChart className="h-8 w-8 text-slate-400" />
                  <p>No topics found in this category.</p>
                </div>
              </Card>
            )}
      {/* Topic Statistics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        <Card className="bg-gradient-to-br from-[#594fb6] to-[#7C3AED] text-white border-0">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-purple-100 text-xs font-medium">Total Topics</p>
                <p className="text-2xl font-bold">{safeRender(topicStats.total)}</p>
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
                <p className="text-2xl font-bold">{safeRender(topicStats.totalQuestions)}</p>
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
                <p className="text-2xl font-bold">{safeRender(topicStats.activeTopics)}</p>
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
                <p className="text-2xl font-bold">{safeRender(topicStats.totalExams)}</p>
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
                <p className="text-2xl font-bold">{safeRender(topicStats.avgPopularity)}</p>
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
                    formatter={(value: any, name: any) => [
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


        </TabsContent>
      </Tabs>
      )}

      {/* Exam Attempts Section */}
      {examAttempts.length > 0 && (
        <div className="space-y-6">
          <Card className="rounded-xl border-0 shadow-sm overflow-hidden bg-white">
            <CardHeader className="border-b border-slate-50 bg-slate-50/30 py-4 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg font-bold text-slate-900">Exam Attempts Overview</CardTitle>
                <p className="text-xs text-slate-500">Student attempts per exam - Real-time data</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => fetchExamAttempts()}
                disabled={loadingAttempts}
                className="flex items-center gap-1"
              >
                <RefreshCw className={`h-4 w-4 ${loadingAttempts ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-slate-50">
                    <TableRow>
                      <TableHead className="text-xs font-bold uppercase">Exam Title</TableHead>
                      <TableHead className="text-xs font-bold uppercase text-right">Total Attempts</TableHead>
                      <TableHead className="text-xs font-bold uppercase text-right">Completed</TableHead>
                      <TableHead className="text-xs font-bold uppercase text-right">Avg Score</TableHead>
                      <TableHead className="text-xs font-bold uppercase">Last Attempt</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {examAttempts.slice(0, 8).map((exam: any) => (
                      <TableRow key={exam.exam_id} className="hover:bg-slate-50">
                        <TableCell className="font-medium text-slate-700">{safeRender(exam.exam_title)}</TableCell>
                        <TableCell className="text-right font-semibold text-blue-600">{safeRender(exam.attempts)}</TableCell>
                        <TableCell className="text-right text-slate-600">{safeRender(exam.completed)}</TableCell>
                        <TableCell className="text-right">
                          <Badge variant={exam.avg_score >= 70 ? "default" : "destructive"} className="text-xs">
                            {safeRender(exam.avg_score)}%
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-slate-500">
                          {new Date(exam.last_attempt).toLocaleDateString()}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          {/* Charts for Exam Attempts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Bar Chart - Attempts per Exam */}
            <Card className="rounded-xl border-0 shadow-sm bg-white">
              <CardHeader className="pb-2 border-b border-slate-50 bg-slate-50/30">
                <CardTitle className="text-base font-bold text-slate-900">Attempts by Exam</CardTitle>
                <p className="text-xs text-slate-500">Number of student attempts per exam</p>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <RechartsBarChart data={examAttempts.slice(0, 6)}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="exam_title" stroke="#94a3b8" fontSize={10} angle={-45} textAnchor="end" height={60} />
                      <YAxis stroke="#94a3b8" fontSize={11} />
                      <Tooltip 
                        contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)" }}
                      />
                      <Bar dataKey="attempts" fill="#4F46E5" radius={[4, 4, 0, 0]} name="Attempts" />
                    </RechartsBarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Histogram - Score Distribution */}
            <Card className="rounded-xl border-0 shadow-sm bg-white">
              <CardHeader className="pb-2 border-b border-slate-50 bg-slate-50/30">
                <CardTitle className="text-base font-bold text-slate-900">Score Distribution</CardTitle>
                <p className="text-xs text-slate-500">Histogram of average scores across exams</p>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <RechartsBarChart data={getScoreDistribution()}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="range" stroke="#94a3b8" fontSize={11} />
                      <YAxis stroke="#94a3b8" fontSize={11} />
                      <Tooltip 
                        contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)" }}
                      />
                      <Bar dataKey="count" fill="#10B981" radius={[4, 4, 0, 0]} name="Exams" />
                    </RechartsBarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      <AdminDataTable
        title="Topics"
        description="Manage study topics and organize questions by subject"
        columns={columns}
        data={topics}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={(page) => {
          setPagination((prev) => ({ ...prev, page }));
        }}
        onRetry={fetchTopics}
        searchPlaceholder="Search topics..."
        filters={
          <div className="flex items-center gap-2">
            <Label htmlFor="category-filter" className="text-sm font-medium">Category:</Label>
            <select
              id="category-filter"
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
              Questions for {safeRender(selectedTopicForQuestions?.topic_name)}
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
                  <strong>{Math.min(topicQuestions.length, 5)}</strong> questions shown (of <strong>{topicQuestions.length}</strong> total)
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
                {topicQuestions.slice(0, 5).map((question, idx) => (
                  <div
                    key={question.id}
                    className="border border-slate-200 rounded-lg p-4 hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      <span className="text-xs text-slate-400 font-mono mt-1">#{idx + 1}</span>
                      <div className="flex-1">
                        <h4 className="font-medium text-slate-900 mb-2">{safeRender(question.question_text)}</h4>
                        <div className="flex items-center gap-3 flex-wrap text-xs text-slate-600 mb-2">
                          <span className="flex items-center gap-1">
                            <Target className="h-3 w-3 text-blue-500" />
                            Type: <strong className="capitalize">{safeRender(question.question_type?.replace("_", " "))}</strong>
                          </span>
                          <span className="flex items-center gap-1">
                            <Award className="h-3 w-3 text-orange-500" />
                            Points: <strong>{safeRender(question.points)}</strong>
                          </span>
                          <span className="flex items-center gap-1">
                            <Users className="h-3 w-3 text-purple-500" />
                            Attempts: <strong>{safeRender(question.student_attempts)}</strong>
                          </span>
                          <Badge
                            variant={question.approved ? "default" : "secondary"}
                            className="text-[10px] h-4 uppercase font-bold tracking-tight"
                          >
                            {question.approved ? "Approved" : "Pending"}
                          </Badge>
                        </div>

                        {question.exams && question.exams.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mb-3">
                            <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1 mr-1">
                              <FileText className="h-3 w-3" /> Linked to:
                            </span>
                            {question.exams.map((exam) => (
                              <button
                                key={exam.id}
                                onClick={() => handleExamClick(exam.id, exam.exam_title)}
                                className="flex items-center gap-1 bg-blue-50 hover:bg-blue-100 px-1.5 py-0.5 rounded text-[10px] border border-blue-200 transition-colors cursor-pointer group"
                                title={`Click to manage questions in "${exam.exam_title}"`}
                              >
                                <span className="font-semibold text-blue-700 group-hover:text-blue-800">{safeRender(exam.exam_title)}</span>
                                {exam.category && (
                                  <span className="text-slate-400 font-normal italic border-l border-slate-300 pl-1 ml-1">
                                    {safeRender(exam.category.category_name)}
                                  </span>
                                )}
                              </button>
                            ))}
                          </div>
                        )}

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
                            <strong>Explanation:</strong> {safeRender(question.explanation)}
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
                                  <span className="font-medium">{String.fromCharCode(65 + idx)}.</span> {safeRender(option.option_text)}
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
      {isAuthenticated !== false && (
      <Dialog open={isCreateExamDialogOpen} onOpenChange={setIsCreateExamDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5 text-green-500" />
              Create Exam from Topic
            </DialogTitle>
            <DialogDescription>
              Create a new exam using questions from &quot;{safeRender(selectedTopicForQuestions?.topic_name)}&quot;.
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
                  <Label htmlFor="password">Exam Password</Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="Optional (Req for Real Exams)"
                    value={newExam.password || ""}
                    onChange={(e) => setNewExam({ ...newExam, password: e.target.value })}
                  />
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

              <div className="grid gap-4">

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
                <div className="bg-[#594fb6]/5 border border-[#594fb6]/10 p-4 rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-[#594fb6] flex items-center gap-1.5">
                      <Target className="h-4 w-4" />
                      Topic Match
                    </span>
                    <Badge variant="outline" className="bg-white text-[10px] font-bold">
                      {selectedTopicForQuestions.total_questions} Questions
                    </Badge>
                  </div>
                  
                  <div className="space-y-2">
                    <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      <span>Nature Mix</span>
                      <span>Target Difficulty</span>
                    </div>
                    <div className="flex h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div 
                        className="bg-green-400" 
                        style={{ width: `${(selectedTopicForQuestions.difficulty_distribution?.easy || 0) / (selectedTopicForQuestions.total_questions || 1) * 100}%` }}
                      />
                      <div 
                        className="bg-yellow-400" 
                        style={{ width: `${(selectedTopicForQuestions.difficulty_distribution?.medium || 0) / (selectedTopicForQuestions.total_questions || 1) * 100}%` }}
                      />
                      <div 
                        className="bg-red-400" 
                        style={{ width: `${(selectedTopicForQuestions.difficulty_distribution?.hard || 0) / (selectedTopicForQuestions.total_questions || 1) * 100}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-3 pt-1">
                    {selectedTopicForQuestions.avg_exam_duration > 0 && (
                      <div className="flex items-center gap-1 text-[11px] text-slate-500 font-medium">
                        <Clock className="h-3 w-3 text-[#594fb6]" />
                        {selectedTopicForQuestions.avg_exam_duration}m avg
                      </div>
                    )}
                    <div className="flex items-center gap-1 text-[11px] text-slate-500 font-medium">
                      <Award className="h-3 w-3 text-[#594fb6]" />
                      Rec. {selectedTopicForQuestions.avg_points || 1} pts
                    </div>
                  </div>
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
      )}

      {/* Loading state when checking auth */}
      {isAuthenticated === null && (
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
            <p className="text-slate-500">Verifying access...</p>
          </div>
        </div>
      )}
    </div>
  );
}
