"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { examApi, categoryApi, type Exam, type ExamCategory } from "@/lib/api";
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
import { Plus, Loader2, Edit, Trash2, Search, Filter, Eye, ListFilter } from "lucide-react";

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
  const [typeFilter, setTypeFilter] = useState<string>("");
  const [examStats, setExamStats] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<string>("all");
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  // Create exam dialog state
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newExam, setNewExam] = useState({
    exam_title: "",
    description: "",
    category_id: 0 as number,
    exam_type: "normal" as "normal" | "gaming" | "daily_quiz",
    is_daily_quiz: false,
    quiz_date: "",
    total_time: 60,
    points_per_question: 1,
  });

  // Edit exam dialog state
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  const fetchExams = async (page = 1, search = "", categoryId?: number, examType?: string) => {
    try {
      setLoading(true);
      setError(null);
      
      let data: Exam[];
      
      // Use search API if search query exists
      if (search) {
        data = await examApi.search(search);
      } else if (categoryId) {
        data = await examApi.getByCategory(categoryId);
      } else if (examType) {
        data = await examApi.getByType(examType);
      } else {
        data = await examApi.getAll();
      }
      
      let filteredData = data;
      
      // Apply additional client-side filters
      if (categoryId && search) {
        filteredData = data.filter((e) => e.category_id === categoryId);
      }
      if (examType && filteredData.length > 0) {
        filteredData = filteredData.filter((e) => e.exam_type === examType);
      }

      const total = filteredData.length;
      const totalPages = Math.ceil(total / pagination.limit);
      const paginatedData = filteredData.slice(
        (page - 1) * pagination.limit,
        page * pagination.limit
      );

      setExams(paginatedData);
      setPagination({ page, limit: pagination.limit, total, totalPages });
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
      const stats = await examApi.getStatistics();
      setExamStats(stats);
    } catch (err) {
      console.error("Failed to fetch exam stats:", err);
    }
  };

  const fetchCategories = async () => {
    try {
      const data = await categoryApi.getAll();
      console.log("[AdminExams] Fetched categories:", data);
      setCategories(data);
    } catch (err) {
      console.error("[AdminExams] Failed to fetch categories:", err);
    }
  };

  useEffect(() => {
    fetchExams();
    fetchCategories();
    fetchExamStats();
  }, []);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    setCategoryFilter("");
    setTypeFilter("");
    fetchExams(1, query);
  };

  const handleCategoryChange = (tabValue: string) => {
    setActiveTab(tabValue);
    const categoryId = tabValue === "all" ? "" : Number(tabValue);
    setCategoryFilter(categoryId);
    setSearchQuery("");
    setTypeFilter("");
    if (categoryId) {
      fetchExams(1, "", categoryId);
    } else {
      fetchExams(1);
    }
  };

  const handleTypeFilter = (examType: string) => {
    setTypeFilter(examType);
    setSearchQuery("");
    setCategoryFilter("");
    if (examType) {
      fetchExams(1, "", undefined, examType);
    } else {
      fetchExams(1);
    }
  };

  const handleClearFilters = () => {
    setSearchQuery("");
    setCategoryFilter("");
    setTypeFilter("");
    fetchExams(1);
  };

  const handlePageChange = (page: number) => {
    fetchExams(page, searchQuery, categoryFilter || undefined, typeFilter || undefined);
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
    
    try {
      setIsUpdating(true);
      await examApi.update(editingExam.id, editingExam);
      toast.success("Exam updated successfully!");
      setIsEditDialogOpen(false);
      setEditingExam(null);
      fetchExams(pagination.page, searchQuery, categoryFilter || undefined, typeFilter || undefined);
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
      fetchExams(pagination.page, searchQuery, categoryFilter || undefined, typeFilter || undefined);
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
        exam_type: "normal",
        is_daily_quiz: false,
        quiz_date: "",
        total_time: 60,
        points_per_question: 1,
      });
      fetchExams(pagination.page, searchQuery, categoryFilter || undefined, typeFilter || undefined);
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
          className="text-left font-medium text-slate-900 hover:text-primary hover:underline underline-offset-4 transition-colors"
        >
          {e.exam_title}
        </button>
      ),
    },
    {
      key: "category_id",
      header: "Category",
      render: (e) => (
        <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
          {e.category?.name || e.category?.category_name || `ID: ${e.category_id}`}
        </Badge>
      ),
    },
    {
      key: "exam_type",
      header: "Type",
      render: (e) => (
        <Badge variant="outline" className="capitalize">
          {e.exam_type}
        </Badge>
      ),
    },
    {
      key: "total_time",
      header: "Duration",
      render: (e) => (
        <span className="text-slate-600">{e.total_time} min</span>
      ),
    },
    {
      key: "points_per_question",
      header: "Points",
      render: (e) => (
        <span className="text-slate-600">{e.points_per_question || 1}</span>
      ),
    },
    {
      key: "is_active",
      header: "Status",
      render: (e) => (
        <Badge className={e.is_active ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-700"}>
          {e.is_active ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (e) => (
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push(`/admin/exams/${e.id}/questions`)}
            className="h-8 w-8 p-0 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
            title="View Questions"
          >
            <Eye className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleEdit(e)}
            className="h-8 w-8 p-0"
          >
            <Edit className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleDelete(e)}
            className="h-8 w-8 p-0 text-red-500 hover:text-red-600"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 mb-6">
        <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm">
          <div className="text-sm text-slate-500">Total Exams</div>
          <div className="text-2xl font-bold text-slate-900">{examStats?.total || exams.length || 0}</div>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm">
          <div className="text-sm text-slate-500">Active Exams</div>
          <div className="text-2xl font-bold text-green-600">{examStats?.active || 0}</div>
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
            {categories.map((cat) => (
              <TabsTrigger key={cat.id} value={cat.id.toString()} className="px-4 py-2">
                {cat.name || cat.category_name}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
      </Tabs>

      {/* Exam Type Tabs */}
      <Tabs 
        value={typeFilter || "all"} 
        onValueChange={(val) => handleTypeFilter(val === "all" ? "" : val)} 
        className="mb-6"
      >
        <div className="flex items-center justify-between">
          <TabsList className="bg-slate-100 p-1">
            <TabsTrigger value="all" className="px-4 py-2 flex items-center gap-2">
              <ListFilter className="h-4 w-4" />
              All Types
            </TabsTrigger>
            <TabsTrigger value="normal" className="px-4 py-2">Normal</TabsTrigger>
            <TabsTrigger value="gaming" className="px-4 py-2">Gaming</TabsTrigger>
            <TabsTrigger value="daily_quiz" className="px-4 py-2">Daily Quiz</TabsTrigger>
          </TabsList>
          {(searchQuery || categoryFilter || typeFilter) && (
            <Button variant="ghost" size="sm" onClick={handleClearFilters} className="text-slate-500">
              Clear Filters
            </Button>
          )}
        </div>

        <TabsContent value={typeFilter || "all"} className="mt-4">
          <AdminDataTable
            title={activeTab === "all" ? "Exams Management" : categories.find(c => c.id.toString() === activeTab)?.name || "Exams"}
            description={`Showing ${typeFilter || 'all'} exams`}
            columns={columns.filter(col => col.key !== 'points_per_question' && col.key !== 'actions')}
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
        </TabsContent>
      </Tabs>
      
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
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name || cat.category_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit_exam_type">Exam Type</Label>
                  <select
                    id="edit_exam_type"
                    className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                    value={editingExam.exam_type}
                    onChange={(e) => setEditingExam({ ...editingExam, exam_type: e.target.value as any, is_daily_quiz: e.target.value === "daily_quiz" })}
                  >
                    <option value="normal">Normal</option>
                    <option value="gaming">Gaming</option>
                    <option value="daily_quiz">Daily Quiz</option>
                  </select>
                </div>

                {editingExam.exam_type === "daily_quiz" && (
                  <div className="grid gap-2">
                    <Label htmlFor="edit_quiz_date">Quiz Date</Label>
                    <Input
                      id="edit_quiz_date"
                      type="date"
                      value={editingExam.quiz_date || ""}
                      onChange={(e) => setEditingExam({ ...editingExam, quiz_date: e.target.value })}
                    />
                  </div>
                )}
                <div className="grid grid-cols-2 gap-4">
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
                  <div className="grid gap-2">
                    <Label htmlFor="edit_points">Points per Question</Label>
                    <Input
                      id="edit_points"
                      type="number"
                      min={1}
                      value={editingExam.points_per_question || 1}
                      onChange={(e) => setEditingExam({ ...editingExam, points_per_question: Number(e.target.value) })}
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
              Create a new exam with title, type, duration and points.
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
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name || cat.category_name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="exam_type">Exam Type</Label>
                <select
                  id="exam_type"
                  className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                  value={newExam.exam_type}
                  onChange={(e) => setNewExam({ ...newExam, exam_type: e.target.value as any, is_daily_quiz: e.target.value === "daily_quiz" })}
                >
                  <option value="normal">Normal</option>
                  <option value="gaming">Gaming</option>
                  <option value="daily_quiz">Daily Quiz</option>
                </select>
              </div>

              {newExam.exam_type === "daily_quiz" && (
                <div className="grid gap-2">
                  <Label htmlFor="quiz_date">Quiz Date</Label>
                  <Input
                    id="quiz_date"
                    type="date"
                    value={newExam.quiz_date || ""}
                    onChange={(e) => setNewExam({ ...newExam, quiz_date: e.target.value })}
                  />
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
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
