"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { studyPlanApi, type StudyPlan } from "@/lib/api";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Search } from "lucide-react";

export default function EncoderStudyPlansPage() {
  const router = useRouter();
  const [plans, setPlans] = useState<StudyPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [pagination, setPagination] = useState({
    page: 1, limit: 10, total: 0, totalPages: 0,
  });

  useEffect(() => {
    fetchPlans();
  }, []);

  const fetchPlans = async (page = 1, search = "") => {
    try {
      setLoading(true);
      setError(null);
      const params: any = { page, limit: pagination.limit };
      if (search) params.search = search;
      const result = await studyPlanApi.getAll(params);
      const responseData = result?.data || result || [];
      const items = Array.isArray(responseData) ? responseData : [];
      const total = result?.total || result?.meta?.total || items.length;
      const totalPages = result?.last_page || result?.meta?.last_page || Math.ceil(total / pagination.limit);
      setPlans(items.slice(0, pagination.limit));
      setPagination({ page, limit: pagination.limit, total, totalPages });
    } catch (err: any) {
      setError(err?.message || "Failed to load study plans.");
      setPlans([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (query: string) => fetchPlans(1, query);
  const handlePageChange = (page: number) => fetchPlans(page);

  const columns: Column<StudyPlan>[] = [
    { key: "id", header: "Plan ID", render: (p) => <span className="font-mono text-sm text-slate-500">#{p.id}</span> },
    { key: "student_name", header: "Student", render: (p) => <span className="font-medium text-slate-900">{p.student_name}</span> },
    { key: "department", header: "Department", render: (p) => <Badge variant="outline" className="bg-slate-50">{(typeof p.department === 'object' ? p.department?.name : p.department) || '-'}</Badge> },
    { key: "exam_type", header: "Exam Type", render: (p) => <Badge variant="secondary">{p.exam_type}</Badge> },
    {
      key: "current_progress", header: "Progress",
      render: (p) => (
        <div className="flex items-center gap-2 min-w-[100px]">
          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
            <div className={`h-full rounded-full ${(p.current_progress ?? 0) >= 80 ? "bg-emerald-500" : (p.current_progress ?? 0) >= 50 ? "bg-blue-500" : "bg-amber-500"}`}
              style={{ width: `${p.current_progress ?? 0}%` }} />
          </div>
          <span className="text-xs font-medium text-slate-600 w-10 text-right">{p.current_progress}%</span>
        </div>
      ),
    },
    {
      key: "status", header: "Status",
      render: (p) => {
        const colors: Record<string, string> = { active: "bg-emerald-100 text-emerald-700", completed: "bg-blue-100 text-blue-700", paused: "bg-amber-100 text-amber-700", expired: "bg-red-100 text-red-700" };
        return <Badge className={`capitalize ${colors[p.status] || "bg-slate-100"}`}>{p.status}</Badge>;
      },
    },
  ];

  return (
    <div className="space-y-6">
      <AdminDataTable
        title="Study Plans"
        description="View student study plans"
        columns={columns}
        data={plans}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={handlePageChange}
        onSearch={handleSearch}
        searchPlaceholder="Search by student name or plan ID..."
        onView={(plan) => router.push(`/encoder/study-plans/${plan.id}`)}
        emptyMessage="No study plans found"
      />
    </div>
  );
}
