"use client";

import React, { useEffect, useState, useMemo } from "react";
import { examApi, categoryApi, topicApi, type ExamCategory } from "@/lib/api";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRouter } from "next/navigation";
import { 
  BookOpen, 
  FileText, 
  Eye,
  TrendingUp,
  BarChart,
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
  const [allTopics, setAllTopics] = useState<TopicSummary[]>([]);
  const [categories, setCategories] = useState<ExamCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  
  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  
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
      
      // Use topic API with questions count - this returns real data from database
      const data = await topicApi.getWithQuestionsCount();
      console.log("[Topics] API Response:", JSON.stringify(data, null, 2));
      
      // Transform API response to topic summary
      const topicsData: TopicSummary[] = (data || []).map((t: any) => {
        // Handle multiple possible field names for question count
        const totalQuestions = 
          t.questions_count || 
          t.question_count || 
          t.total_questions || 
          t.questions?.length || 
          0;
        
        // Handle multiple possible field names for exam count
        const totalExams = 
          t.exams_count || 
          t.exam_count || 
          t.total_exams || 
          t.exams?.length || 
          0;
        
        // Calculate top position based on question count
        const topPosition = totalQuestions > 0 ? Math.max(1, 11 - Math.floor(totalQuestions / 5)) : undefined;
        
        return {
          id: t.id || t.topic_id,
          topic_id: t.id || t.topic_id,
          topic_name: t.topic_name || t.name || 'Unknown Topic',
          total_questions: totalQuestions,
          total_exams: totalExams,
          top_position: topPosition,
        };
      });

      setAllTopics(topicsData);
      setPagination({ page, limit: pagination.limit, total: topicsData.length, totalPages: Math.ceil(topicsData.length / pagination.limit) });
    } catch (err: any) {
      console.warn("[Topics] Primary API failed:", err.message);
      console.log("[Topics] Trying fallback approach...");
      
      // Fallback: Use topicApi.getAll() + get counts from questions
      try {
        // Get all topics
        const topicData = await topicApi.getAll();
        const topicsList = Array.isArray(topicData) ? topicData : (topicData as any)?.data || [];
        console.log("[Topics] Fallback - Got topics:", topicsList.length);
        
        // Get all questions to calculate counts per topic
        const questionsData = await examApi.getQuestions(0); // Get all questions
        const allQuestions = Array.isArray(questionsData) ? questionsData : (questionsData as any)?.data || [];
        console.log("[Topics] Fallback - Got questions:", allQuestions.length);
        
        // Get all exams to calculate exam counts per topic
        const examsData = await examApi.getAll();
        const allExams = Array.isArray(examsData) ? examsData : (examsData as any)?.data || [];
        console.log("[Topics] Fallback - Got exams:", allExams.length);
        
        // Count questions and exams per topic
        const topicsData: TopicSummary[] = topicsList.map((t: any) => {
          const topicId = t.id || t.topic_id;
          const questionsCount = allQuestions.filter((q: any) => 
            q.topic_id === topicId || 
            q.topic?.id === topicId
          ).length;
          
          const examsCount = allExams.filter((e: any) => 
            e.topic_id === topicId || 
            e.topic?.id === topicId
          ).length;
          
          const topPosition = questionsCount > 0 ? Math.max(1, 11 - Math.floor(questionsCount / 5)) : undefined;
          
          return {
            id: topicId,
            topic_id: topicId,
            topic_name: t.topic_name || t.name || 'Unknown Topic',
            total_questions: questionsCount,
            total_exams: examsCount,
            top_position: topPosition,
          };
        });

        setAllTopics(topicsData);
        setPagination({ page, limit: pagination.limit, total: topicsData.length, totalPages: Math.ceil(topicsData.length / pagination.limit) });
      } catch (fallbackErr: any) {
        console.error("[Topics] Fallback also failed:", fallbackErr);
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
    setSearchQuery("");
    fetchTopics(1, categoryId || undefined);
  };

  const handlePageChange = (page: number) => {
    fetchTopics(page, selectedCategory || undefined);
  };

  const handleSearchChange = (query: string) => {
    setSearchQuery(query);
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const handleTopicClick = (topic: TopicSummary) => {
    // Navigate to the topic detail page
    router.push(`/admin/topics/${topic.topic_id}`);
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
          <span className="font-medium">{topic.total_questions}</span>
        </div>
      ),
    },
    {
      key: "total_exams",
      header: "Exams",
      render: (topic) => (
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-orange-500" />
          <span className="font-medium">{topic.total_exams}</span>
        </div>
      ),
    },
  ];

  // Calculate topic statistics for charts
  const getTopicStats = () => {
    const total = allTopics.length;
    const totalQuestions = allTopics.reduce((sum, t) => sum + t.total_questions, 0);
    const totalExams = allTopics.reduce((sum, t) => sum + t.total_exams, 0);
    const activeTopics = allTopics.filter(t => t.total_questions > 0).length;
    
    return { total, totalQuestions, totalExams, activeTopics };
  };

  const topicStats = getTopicStats();

  // Get top topics for chart (sorted by question count)
  const topTopicsData = [...allTopics]
    .sort((a, b) => b.total_questions - a.total_questions)
    .slice(0, 8)
    .map((t, idx) => ({
      name: t.topic_name.length > 15 ? t.topic_name.substring(0, 15) + '...' : t.topic_name,
      questions: t.total_questions,
      exams: t.total_exams,
      fill: idx < 3 ? '#594fb6' : idx < 5 ? '#8B5CF6' : '#A78BFA',
    }));

  // Topic list view
  return (
    <div>
      {/* Topic Statistics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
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
      </div>

      {/* Topics Chart */}
      {topTopicsData.length > 0 && (
        <Card className="border-0 shadow-sm mb-6">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-slate-700">Top Topics by Question Count</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <RechartsBarChart data={topTopicsData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="questions" radius={[0, 4, 4, 0]}>
                    {topTopicsData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Bar>
                </RechartsBarChart>
              </ResponsiveContainer>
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
          setPagination(prev => ({ ...prev, page }));
        }}
        onView={handleTopicClick}
        emptyMessage="No topics found"
        onSearch={(query) => handleSearchChange(query)}
        searchPlaceholder="Search topics by name..."
        filters={
          <div className="flex items-center gap-3">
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
          </div>
        }
      />
    </div>
  );
}