"use client";

import React, { useEffect, useState, useMemo } from "react";
import { examApi, categoryApi, topicApi, type ExamCategory } from "@/lib/api";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRouter } from "next/navigation";
import { 
  BookOpen, 
  FileText, 
  Star,
  Search,
  Eye
} from "lucide-react";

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
      
      // Try the topic-based exam API first (new API based on documentation)
      const data = await examApi.getTopicsWithCounts(categoryId || undefined);
      
      // Transform API response to topic summary
      const topicsData: TopicSummary[] = (data?.topics || []).map((t: any) => {
        const totalQuestions = t.exams.reduce((sum: number, e: any) => sum + (e.question_count || 0), 0);
        const totalExams = t.exams.length;
        
        // Calculate top position based on question count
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