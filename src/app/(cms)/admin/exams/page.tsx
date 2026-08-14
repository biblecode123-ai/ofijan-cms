"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { examApi, categoryApi, examAttemptApi, questionApi, departmentApi, type Exam, type ExamCategory, type Department } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { useAuthStore } from "@/store/auth-store";
import { useAdminExamsPage } from "@/lib/contexts/admin-data-context";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { toast } from "sonner";
import { Plus, Loader2, Edit, Trash2, Search, Filter, Eye } from "lucide-react";

// Extended exam interface with statistics
export interface ExamWithStats extends Exam {
  total_questions?: number;
  total_attempts?: number;
  average_score?: number;
}

export default function AdminExamsPage() {
  const router = useRouter();
  const { user } = useAuthStore();
  // Use centralized admin data context for consistent data
  const { exams, categories, stats, loading, error, refetch, dashboard } = useAdminExamsPage();
  const [allExamsCount, setAllExamsCount] = useState(0);
  const [allQuestionsCount, setAllQuestionsCount] = useState(0);
const [examStats, setExamStats] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<number | "">("");
  const [activeTab, setActiveTab] = useState<string>("all");
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  const [examAttempts, setExamAttempts] = useState<Record<number, number>>({});

  // Create exam dialog state
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newExam, setNewExam] = useState({
    exam_title: "",
    description: "",
    category_id: 0 as number,
    password: "",
    total_time: 60,
  });

  // Edit exam dialog state
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [departments, setDepartments] = useState<Department[]>([]);

  // Sync data with local state - apply filters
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

  // Fetch departments for edit dialog
  useEffect(() => {
    const fetchDepartments = async () => {
      try {
        const data: any = await departmentApi.getAllSimple();
        const list = Array.isArray(data) ? data : (data?.data && Array.isArray(data.data) ? data.data : []);
        setDepartments(list);
      } catch {
        try {
          const fallback = await departmentApi.getAll();
          setDepartments(Array.isArray(fallback) ? fallback : []);
        } catch (fbErr) {
          console.warn("Failed to fetch departments for edit dialog", fbErr);
        }
      }
    };
    fetchDepartments();
  }, []);

  // Update pagination when filtered results change
  useEffect(() => {
    const total = filteredExams.length;
    const totalPages = Math.ceil(total / pagination.limit) || 1;
    // Reset to page 1 if current page exceeds total pages
    const newPage = pagination.page > totalPages && totalPages > 0 ? 1 : pagination.page;
    setPagination(prev => ({ ...prev, total, totalPages, page: newPage }));
  }, [filteredExams.length, pagination.limit]);

  // Get paginated exams for display
  const paginatedExams = useMemo(() => {
    const start = (pagination.page - 1) * pagination.limit;
    return filteredExams.slice(start, start + pagination.limit);
  }, [filteredExams, pagination.page, pagination.limit]);

  // Fetch exam attempts for displayed exams.
  // Depend on the stable list of IDs rather than the `paginatedExams` array
  // reference, which is recreated on every render by the slice above and
  // caused the effect (and its state updates) to fire repeatedly, blocking
  // the main thread and triggering the INP warning.
  const paginatedIds = paginatedExams.map(e => e.id).join(',');
  useEffect(() => {
    if (paginatedExams.length > 0) {
      fetchExamAttempts(paginatedExams);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paginatedIds]);

  // Keep the fetchExamAttempts function but use it with context data
  const fetchExamStats = async () => {
    try {
      // Try the stats endpoint first
      let stats = await examApi.getStatistics();

      // If stats endpoint returns empty or wrong structure, calculate from all exams
      if (!stats || (stats.total === undefined && allExamsCount > 0)) {
        stats = { total: allExamsCount, active: 0 };
      }

      setExamStats(stats);
    } catch (err) {
      console.error("Failed to fetch exam stats:", err);
      // Fallback: use the count from getAllNoPagination
      setExamStats({ total: allExamsCount, active: 0 });
    }
  };

  const fetchAllExamsCount = async () => {
    try {
      const allExams = await examApi.getAllNoPagination();
      const count = Array.isArray(allExams) ? allExams.length : ((allExams as any)?.data?.length || 0);
      setAllExamsCount(count);
    } catch (err) {
      console.error("Failed to fetch all exams count:", err);
      // Try fetchApi directly as fallback
      try {
        const { fetchApi } = await import("@/lib/api");
        const directData = await fetchApi<any[]>("/exams");
        setAllExamsCount(Array.isArray(directData) ? directData.length : 0);
      } catch (fallbackErr) {
        setAllExamsCount(0);
      }
    }
  };

  const fetchAllQuestionsCount = async () => {
    try {
      const allQuestions = await questionApi.getAll();
      const count = Array.isArray(allQuestions) ? allQuestions.length : ((allQuestions as any)?.data?.length || 0);
      setAllQuestionsCount(count);
    } catch (err) {
      console.error("Failed to fetch all questions count:", err);
      setAllQuestionsCount(0);
    }
  };

  const fetchExamAttempts = async (examList: Exam[]) => {
    try {
      const attemptsMap: Record<number, number> = {};

      // Fetch attempts for each exam in parallel
      const attemptsPromises = examList.map(async (exam) => {
        try {
          const attempts = await examAttemptApi.getByExam(exam.id);
          return { examId: exam.id, count: Array.isArray(attempts) ? attempts.length : 0 };
        } catch (err) {
          console.error(`Failed to fetch attempts for exam ${exam.id}:`, err);
          return { examId: exam.id, count: 0 };
        }
      });

      const results = await Promise.all(attemptsPromises);

      results.forEach(({ examId, count }) => {
        attemptsMap[examId] = count;
      });

      setExamAttempts(attemptsMap);
    } catch (err) {
      console.error("Failed to fetch exam attempts:", err);
    }
  };

  useEffect(() => {
    // First fetch counts, then stats (since stats depends on count)
    Promise.all([fetchAllExamsCount(), fetchAllQuestionsCount()]).then(() => {
      fetchExamStats();
    });
    // Data comes from context via useAdminExamsPage()
    refetch();
  }, []);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    setCategoryFilter("");
  };

  const handleCategoryChange = (tabValue: string) => {
    setActiveTab(tabValue);
    const categoryId = tabValue === "all" ? "" : Number(tabValue);
    setCategoryFilter(categoryId);
    setSearchQuery("");
  };

  const handleClearFilters = () => {
    setSearchQuery("");
    setCategoryFilter("");
  };

  const handlePageChange = (page: number) => {
    setPagination(prev => ({ ...prev, page }));
  };

  const handleEdit = (exam: Exam) => {
    setEditingExam(exam);
    setIsEditDialogOpen(true);
  };

  const handleUpdateExam = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!editingExam) return;

    if (!editingExam.exam_title) {
      toast.error("Please enter an exam title");
      return;
    }

    if (!editingExam.category_id) {
      toast.error("Please select a category");
      return;
    }

    if (!editingExam.department_id || editingExam.department_id === 0) {
      toast.error("Please select a department");
      return;
    }

    const checkIsRealExam = (categoryId: number) => {
      const cat = categories.find((c: ExamCategory) => c.id === categoryId);
      if (!cat) return false;
      const name = cat.name || cat.category_name || '';
      return name.toLowerCase() === 'real exam';
    };

    if (checkIsRealExam(editingExam.category_id) && !editingExam.password?.trim()) {
      toast.error("Password is required for Real Exam category.");
      return;
    }

    try {
      setIsUpdating(true);
      await examApi.update(editingExam.id, editingExam);
      toast.success("Exam updated successfully!");
      setIsEditDialogOpen(false);
      setEditingExam(null);
      refetch(); // Refresh context data after update
    } catch (err: any) {
      toast.error(err.message || "Failed to update exam");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDelete = async (exam: Exam) => {
    if (!confirm(`Are you sure you want to delete "${exam.exam_title}"?`)) return;

    try {
      await examApi.delete(exam.id);
      toast.success("Exam deleted successfully");
      refetch(); // Refresh context data after deletion
    } catch (err) {
      toast.error("Failed to delete exam");
    }
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!newExam.exam_title) {
      toast.error("Please enter an exam title");
      return;
    }

    if (!newExam.category_id) {
      toast.error("Please select a category");
      return;
    }

    if (newExam.total_time < 1) {
      toast.error("Total time must be at least 1 minute");
      return;
    }

    const checkIsRealExam = (categoryId: number) => {
      const cat = categories.find((c: ExamCategory) => c.id === categoryId);
      if (!cat) return false;
      const name = cat.name || cat.category_name || '';
      return name.toLowerCase() === 'real exam';
    };

    if (checkIsRealExam(newExam.category_id) && !newExam.password?.trim()) {
      toast.error("Password is required for Real Exam category.");
      return;
    }

    try {
      setIsCreating(true);

      // Ensure created_by is set (backend now handles it too, but better to be explicit)
      const examData = {
        ...newExam,
        created_by: user?.id ? Number(user.id) : undefined
      };

      console.log("[AdminExams] Creating exam with data:", examData);

      await examApi.create(examData as any);
      toast.success("Exam created successfully!");
      setIsCreateDialogOpen(false);
      setNewExam({
        exam_title: "",
        description: "",
        category_id: 0,
        password: "",
        total_time: 60,
      });
      refetch(); // Refresh context data after creation
      fetchExamStats(); // Refresh local stats
      fetchAllQuestionsCount(); // Refresh questions count
    } catch (err: any) {
      toast.error(err.message || "Failed to create exam");
    } finally {
      setIsCreating(false);
    }
  };

  const columns: Column<Exam>[] = [
    {
      key: "id",
      header: "ID",
      render: (e) => <span className="text-slate-500">#{e.id}</span>,
    },
    {
      key: "exam_title",
      header: "Title",
      render: (e) => {
        const goToExam = () => {
          // Defer the navigation one frame so the click response can paint
          // before the (heavy) destination route starts rendering, which
          // keeps the Interaction to Next Paint (INP) low.
          const id = e.id;
          requestAnimationFrame(() => router.push(`/admin/exams/${id}/questions`));
        };
        return (
        <button
          onClick={goToExam}
          className="text-left font-medium text-slate-900 hover:text-[#594fb6] hover:underline underline-offset-4 transition-colors"
        >
          {safeRender(e.exam_title)}
        </button>
        );
      },
    },
    {
      key: "category_id",
      header: "Category",
      render: (e) => {
        const cat = categories.find(c => c.id === e.category_id);
        const name = cat ? (cat.name || cat.category_name) : "Uncategorized";
        return (
          <Badge variant="outline" className="bg-purple-50 text-purple-600 border-purple-100 font-semibold px-2 py-0.5">
            {safeRender(name)}
          </Badge>
        );
      },
    },
    {
      key: "audience",
      header: "Audience",
      render: (e) => {
        const aud = e.audience || (e.is_premium ? 'premium' : 'public');
        if (aud === 'tutorial') return <Badge variant="outline" className="bg-purple-100 text-purple-700 border-purple-200">Tutorial</Badge>;
        if (aud === 'premium') return <Badge variant="outline" className="bg-amber-100 text-amber-700 border-amber-200">Premium</Badge>;
        return <Badge variant="outline" className="bg-emerald-100 text-emerald-700 border-emerald-200">Public</Badge>;
      }
    },
    {
      key: "total_time",
      header: "Duration",
      render: (e) => (
        <div className="flex items-center gap-1.5 text-slate-600 text-sm">
          {e.total_time} min
        </div>
      ),
    },
    {
      key: "is_active",
      header: "Status",
      render: (e) => (
        <Badge variant={e.is_active ? "default" : "secondary"} className={e.is_active ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-500"}>
          {e.is_active ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      key: "attempts",
      header: "Attempts",
      render: (e) => (
        <Badge variant="outline" className="bg-purple-50 text-[#594fb6] border-purple-100 font-semibold px-2 py-0.5">
          {examAttempts[e.id] ?? 0}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6 min-w-0 max-w-full">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <div className="bg-white rounded-lg border border-slate-200 p-3 sm:p-4 shadow-sm min-w-0">
          <div className="text-xs sm:text-sm text-slate-500 truncate">Total Exams</div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 truncate">
            {(dashboard?.total_exams || 0).toLocaleString()}
          </div>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-3 sm:p-4 shadow-sm min-w-0">
          <div className="text-xs sm:text-sm text-slate-500 truncate">Total Questions</div>
          <div className="text-xl sm:text-2xl font-bold text-violet-600 truncate">
            {(dashboard?.total_questions || 0).toLocaleString()}
          </div>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-3 sm:p-4 shadow-sm min-w-0">
          <div className="text-xs sm:text-sm text-slate-500 truncate">Active Exams</div>
          <div className="text-xl sm:text-2xl font-bold text-emerald-600 truncate">
            {(dashboard?.active_exams || 0).toLocaleString()}
          </div>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-3 sm:p-4 shadow-sm min-w-0">
          <div className="text-xs sm:text-sm text-slate-500 truncate">Categories</div>
          <div className="text-xl sm:text-2xl font-bold text-[#594fb6] truncate">
            {(dashboard?.total_categories || 0).toLocaleString()}
          </div>
        </div>
      </div>

      {/* Category Tabs */}
      <Tabs value={activeTab} onValueChange={handleCategoryChange} className="mb-2">
        <div className="w-full overflow-x-auto pb-1 -mx-3 sm:mx-0 px-3 sm:px-0">
          <TabsList className="inline-flex w-max min-w-full sm:min-w-0 bg-slate-100 p-1 h-auto">
            <TabsTrigger value="all" className="px-3 sm:px-4 py-2 text-xs sm:text-sm whitespace-nowrap">
              All Categories
            </TabsTrigger>
            {Array.isArray(categories) ? categories.map((cat) => (
              <TabsTrigger key={cat.id} value={cat.id.toString()} className="px-3 sm:px-4 py-2 text-xs sm:text-sm whitespace-nowrap">
                {safeRender(cat.name || cat.category_name)}
              </TabsTrigger>
            )) : null}
          </TabsList>
        </div>
      </Tabs>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
        <h2 className="text-lg font-semibold text-slate-800">
          {activeTab === "all" ? "All Exams" : Array.isArray(categories) ? safeRender(categories.find(c => c.id.toString() === activeTab)?.name || "Exams") : "Exams"}
        </h2>
        {(searchQuery || categoryFilter) && (
          <Button variant="ghost" size="sm" onClick={handleClearFilters} className="text-slate-500">
            Clear Filters
          </Button>
        )}
      </div>

      <AdminDataTable
        title={activeTab === "all" ? "Exams Management" : Array.isArray(categories) ? categories.find(c => c.id.toString() === activeTab)?.category_name || "Exams" : "Exams"}
        description="Manage your exams and their questions"
        columns={columns}
        data={paginatedExams}
        loading={typeof loading === 'object' && loading !== null ? (loading as any).isLoading : !!loading}
        error={error.hasError ? error.message : null}
        pagination={pagination}
        onPageChange={handlePageChange}
        onSearch={handleSearch}
        searchPlaceholder="Search exams..."
        searchValue={searchQuery}
        onAdd={() => requestAnimationFrame(() => router.push('/admin/exams/create'))}
        addLabel="Create Exam"
        onEdit={handleEdit}
        onView={(e) => requestAnimationFrame(() => router.push(`/admin/exams/${e.id}/questions`))}
        onDelete={handleDelete}
        emptyMessage="No exams found matching your filters"
      />

      {/* Edit Exam Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Exam</DialogTitle>
            <DialogDescription>
              Update exam details.
            </DialogDescription>
          </DialogHeader>
          {editingExam && (
            <form onSubmit={handleUpdateExam}>
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label htmlFor="edit_exam_title">Exam Title</Label>
                  <Input
                    id="edit_exam_title"
                    placeholder="Enter exam title"
                    value={editingExam.exam_title}
                    onChange={(e) => setEditingExam({ ...editingExam, exam_title: e.target.value })}
                    required
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit_description">Description (Optional)</Label>
                  <Input
                    id="edit_description"
                    placeholder="Enter exam description"
                    value={editingExam.description || ""}
                    onChange={(e) => setEditingExam({ ...editingExam, description: e.target.value })}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit_category">Category</Label>
                  <select
                    id="edit_category"
                    className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                    value={editingExam.category_id}
                    onChange={(e) => setEditingExam({ ...editingExam, category_id: Number(e.target.value) })}
                    required
                  >
                    <option value={0}>Select a category</option>
                    {Array.isArray(categories) ? categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {safeRender(cat.name || cat.category_name)}
                      </option>
                    )) : null}
                  </select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit_department">Department</Label>
                  <select
                    id="edit_department"
                    className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                    value={editingExam.department_id || 0}
                    onChange={(e) => setEditingExam({ ...editingExam, department_id: Number(e.target.value) })}
                    required
                  >
                    <option value={0}>Select a department</option>
                    {departments.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                </div>
                {(() => {
                  const cat = categories.find((c: ExamCategory) => c.id === editingExam.category_id);
                  const name = cat ? (cat.name || cat.category_name || '').toLowerCase() : '';
                  if (name === "real exam") {
                    return (
                      <div className="grid gap-2">
                        <Label htmlFor="edit_password">
                          Password <span className="text-red-500"> *</span>
                        </Label>
                        <Input
                          id="edit_password"
                          type="password"
                          placeholder="Required for real exams"
                          value={editingExam.password || ""}
                          onChange={(e) => setEditingExam({ ...editingExam, password: e.target.value })}
                          required
                        />
                        <p className="text-xs text-slate-500">
                          Required for Real Exams.
                        </p>
                      </div>
                    );
                  }
                  return null;
                })()}


                <div className="grid gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="edit_total_time">Total Time (min)</Label>
                    <Input
                      id="edit_total_time"
                      type="number"
                      min={1}
                      value={editingExam.total_time}
                      onChange={(e) => setEditingExam({ ...editingExam, total_time: Number(e.target.value) })}
                      required
                    />
                  </div>

                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="edit_is_active"
                    checked={editingExam.is_active}
                    onChange={(e) => setEditingExam({ ...editingExam, is_active: e.target.checked })}
                    className="h-4 w-4"
                  />
                  <Label htmlFor="edit_is_active" className="text-sm font-normal">Active</Label>
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isUpdating}>
                  {isUpdating ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Updating...
                    </>
                  ) : (
                    "Update Exam"
                  )}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
