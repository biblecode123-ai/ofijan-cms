"use client";

import React, { useState, useEffect } from "react";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Plus, BookOpen, FileQuestion } from "lucide-react";
import { categoryApi, examApi, questionApi, fetchApi } from "@/lib/api";

interface ExamCategory {
  id: number;
  name: string;
  category_name?: string;
  description?: string;
  is_active?: boolean;
  created_at?: string;
}

interface CategoryWithStats extends ExamCategory {
  exam_count: number;
  question_count: number;
  active_exams: number;
  total_questions: number;
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<CategoryWithStats[]>([]);
  const [loading, setLoading] = useState(true);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState<ExamCategory | null>(null);

  const [formData, setFormData] = useState({
    name: "",
    description: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async (page = 1, query = "") => {
    try {
      setLoading(true);

      // Fetch all data using direct fetch to bypass any API wrapper issues
      const [categoriesRes, examsRes, questionsRes] = await Promise.all([
        categoryApi.getAll().catch(() => null),
        examApi.getAll().catch(() => null),
        questionApi.getAll().catch(() => null),
      ]);

      // Handle different response formats for categories
      let filtered: any[] = [];
      if (Array.isArray(categoriesRes)) {
        filtered = categoriesRes;
      } else if (categoriesRes?.data && Array.isArray(categoriesRes.data)) {
        filtered = categoriesRes.data;
      } else if (categoriesRes?.categories && Array.isArray(categoriesRes.categories)) {
        filtered = categoriesRes.categories;
      }

      // Handle different response formats for exams
      let examsArr: any[] = [];
      if (Array.isArray(examsRes)) {
        examsArr = examsRes;
      } else if (examsRes?.data && Array.isArray(examsRes.data)) {
        examsArr = examsRes.data;
      } else if (examsRes?.exams && Array.isArray(examsRes.exams)) {
        examsArr = examsRes.exams;
      }

      // Handle different response formats for questions  
      let questionsArr: any[] = [];
      if (Array.isArray(questionsRes)) {
        questionsArr = questionsRes;
      } else if (questionsRes?.data && Array.isArray(questionsRes.data)) {
        questionsArr = questionsRes.data;
      } else if (questionsRes?.questions && Array.isArray(questionsRes.questions)) {
        questionsArr = questionsRes.questions;
      }

      console.log("Categories:", categoriesRes, "Exams count:", examsArr.length, "Questions count:", questionsArr.length);

      // Prepare arrays for counting
      const examsData = examsArr || [];
      const questionsData = questionsArr || [];

      if (query) {
        filtered = filtered.filter((c: any) =>
          (c.name || c.category_name || "").toLowerCase().includes(query.toLowerCase()) ||
          (c.description || "").toLowerCase().includes(query.toLowerCase())
        );
      }

      const categoriesWithStats: CategoryWithStats[] = filtered.map((category: any) => {
        const categoryId = String(category.id);

        const categoryExams = examsData.filter((e: any) => String(e.category_id) === categoryId);
        const examCount = categoryExams.length;
        const activeExams = categoryExams.filter((e: any) => e.is_active).length;

        const examIds = categoryExams.map((e: any) => String(e.id));
        const questionCount = questionsData.filter((q: any) => {
          const qExamId = String(q.exam_id ?? '');
          const qCategoryId = String(q.category_id ?? '');
          return examIds.includes(qExamId) || qCategoryId === categoryId;
        }).length;

        return {
          ...category,
          exam_count: examCount,
          question_count: questionCount,
          active_exams: activeExams,
          total_questions: questionCount,
        };
      });

      setCategories(categoriesWithStats);
    } catch (error) {
      console.error("Failed to fetch categories:", error);
      toast.error("Failed to load categories.");
    } finally {
      setLoading(false);
    }
  };

  const [searchQuery, setSearchQuery] = useState("");

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    fetchCategories(1, query);
  };

  const handleCreate = async () => {
    try {
      if (!formData.name.trim()) {
        toast.error("Category name is required");
        return;
      }
      setIsSubmitting(true);
      
      // Use direct fetch to avoid API wrapper issues
      const response = await fetch("/api/exam-categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: formData.name, description: formData.description })
      });
      
      if (!response.ok) throw new Error("Failed to create");
      
      toast.success("Category created successfully");
      setIsCreateOpen(false);
      resetForm();
      fetchCategories();
    } catch (error: any) {
      console.error("Failed to create category:", error);
      toast.error(error.message || "Failed to create category");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = async () => {
    if (!selectedCategory) return;
    try {
      if (!formData.name.trim()) {
        toast.error("Category name is required");
        return;
      }
      setIsSubmitting(true);
      
      const response = await fetch(`/api/exam-categories/${selectedCategory.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: formData.name, description: formData.description })
      });
      
      if (!response.ok) throw new Error("Failed to update");
      
      toast.success("Category updated successfully");
      setIsEditOpen(false);
      resetForm();
      fetchCategories();
    } catch (error: any) {
      console.error("Failed to update category:", error);
      toast.error(error.message || "Failed to update category");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedCategory) return;
    try {
      setIsSubmitting(true);
      
      const response = await fetch(`/api/exam-categories/${selectedCategory.id}`, {
        method: "DELETE",
      });
      
      if (!response.ok) throw new Error("Failed to delete");
      
      toast.success("Category deleted successfully");
      setIsDeleteOpen(false);
      fetchCategories();
    } catch (error: any) {
      console.error("Failed to delete category:", error);
      toast.error(error.message || "Failed to delete category. It might be in use.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({ name: "", description: "" });
    setSelectedCategory(null);
  };

  const openCreateDialog = () => {
    resetForm();
    setIsCreateOpen(true);
  };

  const openEditDialog = (category: ExamCategory) => {
    setSelectedCategory(category);
    setFormData({
      name: category.name || category.category_name || "",
      description: category.description || "",
    });
    setIsEditOpen(true);
  };

  const openDeleteDialog = (category: ExamCategory) => {
    setSelectedCategory(category);
    setIsDeleteOpen(true);
  };

  const columns: Column<CategoryWithStats>[] = [
    {
      key: "id",
      header: "ID",
      render: (item) => <span className="text-slate-500 font-mono text-xs">#{item.id}</span>
    },
    {
      key: "name",
      header: "Name",
      render: (item: CategoryWithStats) => (
        <span className="font-medium text-slate-900">{item.category_name || item.name}</span>
      ),
    },
    {
      key: "description",
      header: "Description",
      render: (item: CategoryWithStats) => (
        <span className="text-slate-500 text-sm truncate max-w-[300px] inline-block">
          {item.description || "-"}
        </span>
      ),
    },
    {
      key: "exam_count",
      header: "Exams",
      render: (item: CategoryWithStats) => (
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-blue-500" />
          <div className="flex flex-col">
            <span className="font-semibold text-slate-900">{item.exam_count}</span>
            <span className="text-xs text-slate-500">
              {item.active_exams} active
            </span>
          </div>
        </div>
      ),
    },
    {
      key: "question_count",
      header: "Questions",
      render: (item: CategoryWithStats) => (
        <div className="flex items-center gap-2">
          <FileQuestion className="h-4 w-4 text-green-500" />
          <span className="font-semibold text-slate-900">{item.question_count}</span>
        </div>
      ),
    },
    {
      key: "created_at",
      header: "Created",
      render: (item: CategoryWithStats) => (
        <span className="text-slate-500 text-sm">
          {item.created_at ? new Date(item.created_at).toLocaleDateString() : "-"}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <AdminDataTable
        title="Exam Categories"
        description="Manage categories with real-time exam and question statistics."
        data={categories}
        columns={columns}
        loading={loading}
        onSearch={handleSearch}
        onAdd={openCreateDialog}
        onEdit={openEditDialog}
        onDelete={openDeleteDialog}
        addLabel="Create Category"
        emptyMessage="No categories found. Create one to get started."
      />

      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Create Category</DialogTitle>
            <DialogDescription>
              Add a new top-level category for grouping exams.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="create-name">Name <span className="text-destructive">*</span></Label>
              <Input
                id="create-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Science, Mathematics, Quiz"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-desc">Description</Label>
              <Textarea
                id="create-desc"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Optional description of this category..."
                className="resize-none h-20"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={isSubmitting}>
              {isSubmitting ? "Creating..." : "Create Category"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Edit Category</DialogTitle>
            <DialogDescription>
              Update the details of the selected category.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="edit-name">Name <span className="text-destructive">*</span></Label>
              <Input
                id="edit-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-desc">Description</Label>
              <Textarea
                id="edit-desc"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="resize-none h-20"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleEdit} disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-destructive">Delete Category</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete the category <strong>{selectedCategory?.category_name || selectedCategory?.name}</strong>?
              This action cannot be undone. You will not be able to delete this category if there are exams associated with it.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isSubmitting}>
              {isSubmitting ? "Deleting..." : "Delete Category"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
