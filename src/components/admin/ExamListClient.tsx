"use client";

import React, { useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { examApi, type Exam, type ExamCategory } from "@/lib/api";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { safeRender } from "@/lib/utils/safe-render";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface ExamListClientProps {
  initialExams: Exam[];
  initialCategories: ExamCategory[];
  initialDashboard: any;
}

export const ExamListClient = ({ initialExams, initialCategories, initialDashboard }: ExamListClientProps) => {
  const router = useRouter();
  const [exams, setExams] = useState<Exam[]>(initialExams);
  const [categories] = useState<ExamCategory[]>(initialCategories);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<number | "">("");
  const [activeTab, setActiveTab] = useState<string>("all");
  const [pagination, setPagination] = useState({ page: 1, limit: 10 });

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

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    setPagination(p => ({...p, page: 1}));
  };

  const handleCategoryChange = (tabValue: string) => {
    setActiveTab(tabValue);
    setCategoryFilter(tabValue === "all" ? "" : Number(tabValue));
    setPagination(p => ({...p, page: 1}));
    setSearchQuery("");
  };

  const handlePageChange = (page: number) => {
    setPagination(p => ({...p, page}));
  };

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

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-4">
         <div className="bg-white rounded-lg border p-4 shadow-sm">
           <div className="text-sm text-slate-500">Total Exams</div>
           <div className="text-2xl font-bold">{(initialDashboard?.total_exams || 0).toLocaleString()}</div>
         </div>
         {/* ... other stats ... */}
      </div>

      <Tabs value={activeTab} onValueChange={handleCategoryChange}>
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
        onPageChange={handlePageChange}
        onSearch={handleSearch}
        searchValue={searchQuery}
        onDelete={handleDelete}
        onAdd={() => router.push('/admin/exams/create')}
      />
    </div>
  );
};
