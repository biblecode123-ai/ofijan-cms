"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { examApi, categoryApi, examAttemptApi, type Exam, type ExamCategory } from "@/lib/api";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { safeRender } from "@/lib/utils/safe-render";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2 } from "lucide-react";

export default function AdminExamsPage() {
  const router = useRouter();
  const [exams, setExams] = useState<Exam[]>([]);
  const [categories, setCategories] = useState<ExamCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<number | "">("");
  const [activeTab, setActiveTab] = useState<string>("all");
  const [pagination, setPagination] = useState({ page: 1, limit: 10 });
  const [examAttempts, setExamAttempts] = useState<Record<number, number>>({});

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      // Only fetch the absolute minimum needed for this page
      const [examsData, categoriesData] = await Promise.all([
        examApi.getAll(),
        categoryApi.getAll(),
      ]);
      setExams(Array.isArray(examsData) ? examsData : []);
      setCategories(Array.isArray(categoriesData) ? categoriesData : []);
    } catch (err) {
      toast.error("Failed to load exams");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Fetch attempts only when exams are loaded (optimization)
  useEffect(() => {
    if (exams.length > 0) {
      const fetchAttempts = async () => {
        const attemptsMap: Record<number, number> = {};
        for (const exam of exams) {
           try {
             const attempts = await examAttemptApi.getByExam(exam.id);
             attemptsMap[exam.id] = Array.isArray(attempts) ? attempts.length : 0;
           } catch {}
        }
        setExamAttempts(attemptsMap);
      };
      fetchAttempts();
    }
  }, [exams]);

  const filteredExams = useMemo(() => {
    let result = [...exams];
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter((e) => e.exam_title?.toLowerCase().includes(query));
    }
    if (categoryFilter) {
      result = result.filter((e) => String(e.category_id) === String(categoryFilter));
    }
    return result;
  }, [exams, searchQuery, categoryFilter]);

  const paginatedExams = useMemo(() => {
    const start = (pagination.page - 1) * pagination.limit;
    return filteredExams.slice(start, start + pagination.limit);
  }, [filteredExams, pagination.page, pagination.limit]);

  const handleDelete = async (exam: Exam) => {
    if (!confirm(`Are you sure you want to delete "${exam.exam_title}"?`)) return;
    try {
      await examApi.delete(exam.id);
      toast.success("Exam deleted successfully");
      setExams(prev => prev.filter(e => e.id !== exam.id));
    } catch (err) {
      toast.error("Failed to delete exam");
    }
  };

  const columns: Column<Exam>[] = [
    { key: "id", header: "ID", render: (e) => <span className="text-slate-500">#{e.id}</span> },
    {
      key: "exam_title",
      header: "Title",
      render: (e) => (
        <button
          onClick={() => router.push(`/admin/exams/${e.id}/questions`)}
          className="text-left font-medium text-slate-900 hover:text-[#594fb6] hover:underline"
        >
          {safeRender(e.exam_title)}
        </button>
      ),
    },
    {
      key: "category_id",
      header: "Category",
      render: (e) => {
        const cat = categories.find(c => c.id === e.category_id);
        return <Badge variant="outline">{safeRender(cat?.name || "Uncategorized")}</Badge>;
      },
    },
    { key: "total_time", header: "Duration", render: (e) => <span>{e.total_time} min</span> },
  ];

  if (loading) return <div className="flex justify-center p-10"><Loader2 className="animate-spin" /></div>;

  return (
    <div className="space-y-6">
      <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v); setCategoryFilter(v === "all" ? "" : Number(v)); setPagination(p => ({...p, page: 1})); }}>
        <TabsList>
            <TabsTrigger value="all">All Categories</TabsTrigger>
            {categories.map(c => <TabsTrigger key={c.id} value={c.id.toString()}>{c.name}</TabsTrigger>)}
        </TabsList>
      </Tabs>

      <AdminDataTable
        title="Exams Management"
        columns={columns}
        data={paginatedExams}
        loading={false}
        pagination={{
            page: pagination.page,
            limit: pagination.limit,
            total: filteredExams.length,
            totalPages: Math.ceil(filteredExams.length / pagination.limit)
        }}
        onPageChange={(page) => setPagination(p => ({...p, page}))}
        onSearch={(q) => { setSearchQuery(q); setPagination(p => ({...p, page: 1})); }}
        searchValue={searchQuery}
        onDelete={handleDelete}
        onAdd={() => router.push('/admin/exams/create')}
      />
    </div>
  );
}
