"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { examApi, categoryApi, examAttemptApi, type Exam, type ExamCategory } from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";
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
  const [exams, setExams] = useState<Exam[]>([]);
  const [categories, setCategories] = useState<ExamCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<number | "">("");
  const [examStats, setExamStats] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<string>("all");
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  const [examAttempts, setExamAttempts] = useState<Record<number, number>>({});
  const [allExamsCount, setAllExamsCount] = useState<number>(0);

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

  const fetchExams = async (page = 1, search = "", categoryId?: number) => {
    try {
      setLoading(true);
      setError(null);
      
      let data: Exam[];
      
      // Use search API if search query exists
      if (search) {
        data = await examApi.search(search);
      } else if (categoryId) {
        data = await examApi.getByCategory(categoryId);
      } else {
        // Use getAllNoPagination to fetch all exams instead of paginated data
        data = await examApi.getAllNoPagination();
      }
      
      let filteredData = Array.isArray(data) ? data : (Array.isArray((data as any)?.data) ? (data as any).data : []);
      if (!Array.isArray(filteredData)) filteredData = [];
      
      // Apply additional client-side filters
      if (categoryId && search) {
        filteredData = filteredData.filter((e: any) => e.category_id === categoryId);
      }

      const total = filteredData.length;
      const totalPages = Math.ceil(total / pagination.limit);
      const paginatedData = filteredData.slice(
        (page - 1) * pagination.limit,
        page * pagination.limit
      );

      setExams(paginatedData);
      setPagination({ page, limit: pagination.limit, total, totalPages });
      
      // Fetch attempts for all exams
      if (data.length > 0) {
        fetchExamAttempts(data);
      }
    } catch (err: any) {
      console.error("Failed to fetch exams:", err);
      setError(err?.message || "Failed to load exams. Please try again.");
      setExams([]);
    } finally {
      setLoading(false);
    }
  };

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
      const count = Array.isArray(allExams) ? allExams.length : (allExams?.data?.length || 0);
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

  const fetchCategories = async () => {
    try {
      const data = await categoryApi.getAll();
      console.log("[AdminExams] Fetched categories:", data);
      // Handle both direct array and paginated responses
      const cats = Array.isArray(data) ? data : Array.isArray((data as any)?.data) ? (data as any).data : [];
      setCategories(cats);
    } catch (err) {
      console.error("[AdminExams] Failed to fetch categories:", err);
      setCategories([]);
    }
  };

  useEffect(() => {
    // First fetch count, then stats (since stats depends on count)
    fetchAllExamsCount().then(() => {
      fetchExamStats();
    });
    fetchExams();
    fetchCategories();
  }, []);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    setCategoryFilter("");
    fetchExams(1, query);
  };

  const handleCategoryChange = (tabValue: string) => {
    setActiveTab(tabValue);
    const categoryId = tabValue === "all" ? "" : Number(tabValue);
    setCategoryFilter(categoryId);
    setSearchQuery("");
    if (categoryId) {
      fetchExams(1, "", categoryId);
    } else {
      fetchExams(1);
    }
  };


  const handleClearFilters = () => {
    setSearchQuery("");
    setCategoryFilter("");
    fetchExams(1);
  };

  const handlePageChange = (page: number) => {
    fetchExams(page, searchQuery, categoryFilter || undefined);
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
      fetchExams(pagination.page, searchQuery, categoryFilter || undefined);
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
      fetchExams(pagination.page, searchQuery, categoryFilter || undefined);
      // Refresh stats after deletion
      fetchExamStats();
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
      fetchExams(pagination.page, searchQuery, categoryFilter || undefined);
      fetchExamStats(); // Refresh stats after creation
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
      render: (e) => (
        <button 
          onClick={() => router.push(`/admin/exams/${e.id}/questions`)}
          className="text-left font-medium text-slate-900 hover:text-[#594fb6] hover:underline underline-offset-4 transition-colors"
        >
          {e.exam_title}
        </button>
      ),
    },
    {
      key: "category_id",
      header: "Category",
      render: (e) => {
        const cat = categories.find(c => c.id === e.category_id);
        const name = cat ? (cat.name || cat.category_name) : "Uncategorized";
        return (
          <Badge variant="outline" className="bg-purple-50 text-purple-600 border-purple-100 font-semibold px-2 py-0.5">
            {name}
          </Badge>
        );
      },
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
      header: "Students Attempted",
      render: (e) => (
        <Badge variant="outline" className="bg-blue-50 text-blue-600 border-blue-100 font-semibold px-2 py-0.5">
          {examAttempts[e.id] || 0}
        </Badge>
      ),
    },
  ];

  return (
    <>
      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 mb-6">
        <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm">
          <div className="text-sm text-slate-500">Total Exams</div>
          <div className="text-2xl font-bold text-slate-900">{examStats?.total || allExamsCount || 0}</div>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm">
          <div className="text-sm text-slate-500">Categories</div>
          <div className="text-2xl font-bold text-blue-600">{categories.length}</div>
        </div>
      </div>

      {/* Category Tabs */}
      <Tabs value={activeTab} onValueChange={handleCategoryChange} className="mb-2">
        <div className="flex items-center justify-between">
          <TabsList className="bg-slate-100 p-1 flex-wrap h-auto">
            <TabsTrigger value="all" className="px-4 py-2">
              All Categories
            </TabsTrigger>
            {Array.isArray(categories) ? categories.map((cat) => (
              <TabsTrigger key={cat.id} value={cat.id.toString()} className="px-4 py-2">
                {cat.name || cat.category_name}
              </TabsTrigger>
            )) : null}
          </TabsList>
        </div>
      </Tabs>

      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold text-slate-800">
          {activeTab === "all" ? "All Exams" : Array.isArray(categories) ? categories.find(c => c.id.toString() === activeTab)?.name || "Exams" : "Exams"}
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
        data={exams}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={handlePageChange}
        onSearch={handleSearch}
        searchPlaceholder="Search exams..."
        onAdd={() => setIsCreateDialogOpen(true)}
        addLabel="Create Exam"
        onEdit={handleEdit}
        onView={(e) => router.push(`/admin/exams/${e.id}/questions`)}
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
                        {cat.name || cat.category_name}
                      </option>
                    )) : null}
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
      
      {/* Create Exam Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogTrigger asChild>
          <Button className="ml-auto">
            <Plus className="mr-2 h-4 w-4" />
            Create Exam
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Exam</DialogTitle>
            <DialogDescription>
              Create a new exam with title, category, and duration.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateExam}>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="exam_title">Exam Title</Label>
                <Input
                  id="exam_title"
                  placeholder="Enter exam title"
                  value={newExam.exam_title}
                  onChange={(e) => setNewExam({ ...newExam, exam_title: e.target.value })}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="description">Description (Optional)</Label>
                <Input
                  id="description"
                  placeholder="Enter exam description"
                  value={newExam.description}
                  onChange={(e) => setNewExam({ ...newExam, description: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="category">Category</Label>
                <select
                  id="category"
                  className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                  value={newExam.category_id}
                  onChange={(e) => setNewExam({ ...newExam, category_id: Number(e.target.value) })}
                  required
                >
                  <option value={0}>Select a category</option>
                  {Array.isArray(categories) ? categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name || cat.category_name}
                    </option>
                  )) : null}
                </select>
              </div>
              {(() => {
                const cat = categories.find((c: ExamCategory) => c.id === newExam.category_id);
                const name = cat ? (cat.name || cat.category_name || '').toLowerCase() : '';
                if (name === "real exam") {
                  return (
                    <div className="grid gap-2">
                      <Label htmlFor="password">
                        Password <span className="text-red-500"> *</span>
                      </Label>
                      <Input
                        id="password"
                        type="password"
                        placeholder="Required for real exams"
                        value={newExam.password}
                        onChange={(e) => setNewExam({ ...newExam, password: e.target.value })}
                        required
                      />
                      <p className="text-xs text-slate-500">
                        Required for Real Exam category.
                      </p>
                    </div>
                  );
                }
                return null;
              })()}


              <div className="grid gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="total_time">Total Time (min)</Label>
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
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isCreating}>
                {isCreating ? (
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
    </>
  );
}
