"use client";

import React, { useState, useEffect, useMemo } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Plus, BookOpen, FileQuestion, GraduationCap, School, Loader2 } from "lucide-react";
import { categoryApi, departmentApi, type Department } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { BulkSelectionBar, type BulkField } from "@/components/admin/bulk-selection-bar";
import { useBulkSelection } from "@/components/admin/use-bulk-selection";

interface ExamCategory {
  id: number;
  name: string;
  slug?: string;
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
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingDepartments, setLoadingDepartments] = useState(true);
  const [departmentsError, setDepartmentsError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Bulk-edit departments: selection lives in the shared useBulkSelection hook.
  // The Exam Category field defaults to "keep" so admins can set OR clear the
  // category of many departments at once.
  const { selectedIds, toggleSelection, toggleAllPage, clearSelection } = useBulkSelection();
  const [bulkCategoryId, setBulkCategoryId] = useState("keep");
  const [bulkDeptFilter, setBulkDeptFilter] = useState<string>("all");
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);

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
    fetchDepartments();
  }, []);

  // Load departments independently so the bulk editor works even if the
  // categories fetch is slow or fails. The paginated crawl can take a while,
  // so a dedicated loading flag stops the bulk card from flashing a
  // misleading "No departments found" empty state.
  const fetchDepartments = async () => {
    try {
      setLoadingDepartments(true);
      setDepartmentsError(null);
      const response = await departmentApi.getAll();
      const list = Array.isArray(response)
        ? response
        : (response as any)?.data && Array.isArray((response as any).data)
          ? (response as any).data
          : [];
      setDepartments(list || []);
    } catch (err: any) {
      console.error("[Categories] Failed to fetch departments:", err);
      setDepartments([]);
      // Distinguish a failed crawl from a genuinely empty list so the bulk
      // editor doesn't mislead with "No departments found".
      const detail = err?.message || "Failed to load departments";
      setDepartmentsError(detail.startsWith("Failed to fetch") ? detail : `Failed to load departments: ${detail}`);
    } finally {
      setLoadingDepartments(false);
    }
  };

  const fetchCategories = async (page = 1, query = "") => {
    try {
      setLoading(true);
      setError(null);

      const response = await categoryApi.getAll();
      
      const extractArray = (res: any) => {
        if (!res) return [];
        if (Array.isArray(res)) return res;
        if (res.data && Array.isArray(res.data)) return res.data;
        if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
        return [];
      };

      let filtered = extractArray(response);

      if (query) {
        filtered = filtered.filter((c: any) =>
          (c.name || "").toLowerCase().includes(query.toLowerCase()) ||
          (c.slug || "").toLowerCase().includes(query.toLowerCase()) ||
          (c.description || "").toLowerCase().includes(query.toLowerCase())
        );
      }

      const categoriesWithStats: CategoryWithStats[] = filtered.map((category: any) => ({
        ...category,
        name: category.name || category.category_name || "Unnamed",
        description: category.description || "",
        slug: category.slug || "",
        exam_count: category.exam_count ?? 0,
        question_count: category.question_count ?? 0,
        active_exams: category.active_exams ?? 0,
        total_questions: category.question_count ?? 0,
      }));

      setCategories(categoriesWithStats);
    } catch (err: any) {
      console.error("Failed to fetch categories:", err);
      // Surface the real backend error (e.g. "A database error occurred") so the
      // admin knows exactly why the API failed instead of a generic message.
      // fetchAllPages already prefixes "Failed to fetch ..." — don't double-prefix.
      const detail = err?.message || "Please check your connection or try again.";
      const msg = detail.startsWith("Failed to fetch") ? detail : `Failed to load categories: ${detail}`;
      setError(msg);
      toast.error(msg);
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

      await categoryApi.create({ 
        name: formData.name,
        category_name: formData.name,
        description: formData.description 
      });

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

      await categoryApi.update(selectedCategory.id, {
        name: formData.name,
        category_name: formData.name,
        description: formData.description 
      });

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

      await categoryApi.delete(selectedCategory.id);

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

  // Departments grouped by their exam category so each row can show its own.
  // The backend links departments to categories via exam_category_id (category_id
  // is a deprecated alias some legacy payloads still carry).
  const departmentsByCategory = useMemo(() => {
    const map = new Map<number, Department[]>();
    for (const d of departments) {
      const catId = d.exam_category_id ?? d.category_id;
      if (!catId) continue;
      const bucket = map.get(catId) || [];
      bucket.push(d);
      map.set(catId, bucket);
    }
    return map;
  }, [departments]);

  // Departments shown in the bulk editor — optionally narrowed to one category.
  const bulkDepartments = useMemo(() => {
    if (bulkDeptFilter === "all") return departments;
    const catId = Number(bulkDeptFilter);
    return departments.filter((d) => (d.exam_category_id ?? d.category_id) === catId);
  }, [departments, bulkDeptFilter]);

  // Field config for the shared BulkSelectionBar — set OR clear the exam category.
  const bulkFields: BulkField[] = [
    {
      key: "category_id",
      label: "Exam Category",
      options: [
        { value: "none", label: "None (no category)", isClear: true },
        ...categories.map((c) => ({ value: c.id.toString(), label: c.name || c.category_name || `#${c.id}` })),
      ],
    },
  ];

  const handleBulkUpdate = async (values: Record<string, string>) => {
    const categoryId = values.category_id ?? "keep";
    if (categoryId === "keep") {
      toast.error("Please select an exam category");
      return;
    }
    if (selectedIds.size === 0) return;

    setIsBulkUpdating(true);
    const ids = Array.from(selectedIds).filter((id) => departments.some((d) => d.id === id));
    if (ids.length === 0) {
      toast.error("No selected departments are available");
      setIsBulkUpdating(false);
      clearSelection();
      setBulkCategoryId("keep");
      return;
    }

    let successCount = 0;
    let failCount = 0;
    try {
      const results = await Promise.allSettled(
        ids.map((id) => {
          const dept = departments.find((d) => d.id === id);
          const payload: any = {
            name: dept?.name || "",
            college_id: dept?.college_id || 0,
            // "none" clears the nullable category column; otherwise set it.
            exam_category_id: categoryId === "none" ? null : parseInt(categoryId, 10),
          };
          if (dept?.description) payload.description = dept.description;
          return departmentApi.update(id, payload);
        })
      );
      results.forEach((r) => {
        if (r.status === "fulfilled") successCount++;
        else failCount++;
      });
      if (successCount > 0) toast.success(`Updated ${successCount} department(s) successfully`);
      if (failCount > 0) toast.error(`Failed to update ${failCount} department(s)`);
      fetchDepartments();
      clearSelection();
      setBulkCategoryId("keep");
    } catch {
      toast.error("Bulk update failed");
    } finally {
      setIsBulkUpdating(false);
    }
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
        <div className="flex flex-col">
          <span className="font-medium text-slate-900">{safeRender(item.name)}</span>
          <span className="text-xs text-slate-400 font-mono">{safeRender(item.slug || item.category_name || "")}</span>
        </div>
      ),
    },
    {
      key: "description",
      header: "Description",
      render: (item: CategoryWithStats) => (
        <span className="text-slate-500 text-sm truncate max-w-[300px] inline-block">
          {safeRender(item.description || "-")}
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
      key: "departments",
      header: "Departments",
      render: (item: CategoryWithStats) => {
        const depts = departmentsByCategory.get(item.id) || [];
        if (depts.length === 0) {
          return <span className="text-slate-400 text-sm">—</span>;
        }
        return (
          <div className="flex flex-col gap-1 max-w-[260px]">
            <span className="font-semibold text-slate-900 flex items-center gap-1.5">
              <GraduationCap className="h-4 w-4 text-purple-500" />
              {depts.length}
            </span>
            <div className="flex flex-wrap gap-1">
              {depts.slice(0, 3).map((d) => (
                <Badge key={d.id} variant="outline" className="bg-purple-50 text-purple-600 border-purple-100 text-[10px] px-1.5 py-0 font-medium">
                  {safeRender(d.name)}
                </Badge>
              ))}
              {depts.length > 3 && (
                <Badge variant="outline" className="bg-slate-50 text-slate-500 border-slate-200 text-[10px] px-1.5 py-0">
                  +{depts.length - 3} more
                </Badge>
              )}
            </div>
          </div>
        );
      },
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
        error={error}
        onRetry={() => fetchCategories(1, searchQuery)}
        onSearch={handleSearch}
        onAdd={openCreateDialog}
        onEdit={openEditDialog}
        onDelete={openDeleteDialog}
        addLabel="Create Category"
        emptyMessage="No categories found. Create one to get started."
      />

      {/* Bulk Department Editor — assign/clear the exam category of many
          departments at once, filtered by the category they currently belong to. */}
      <Card className="shadow-sm border-slate-200/60">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-slate-900">Bulk Edit Departments by Exam Category</CardTitle>
          <p className="text-sm text-slate-500">
            Select departments below and set or clear their exam category in bulk.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <School className="h-4 w-4 text-slate-400" />
              <span className="text-sm font-medium text-slate-700">{bulkDepartments.length} department(s)</span>
            </div>
            <Select value={bulkDeptFilter} onValueChange={setBulkDeptFilter}>
              <SelectTrigger className="w-full sm:w-64 bg-white">
                <SelectValue placeholder="Filter by category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id.toString()}>
                    {c.name || c.category_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <BulkSelectionBar
            selectedCount={selectedIds.size}
            noun="department"
            tone="purple"
            applyLabel="Apply"
            fields={bulkFields}
            values={{ category_id: bulkCategoryId }}
            onValueChange={(key, value) => {
              if (key === "category_id") setBulkCategoryId(value);
            }}
            onApply={handleBulkUpdate}
            onClear={() => {
              clearSelection();
              setBulkCategoryId("keep");
            }}
            isApplying={isBulkUpdating}
          />

          <div className="border border-slate-200 rounded-lg overflow-x-auto max-h-[420px] overflow-y-auto">
            {loadingDepartments ? (
              <div className="flex h-32 items-center justify-center text-sm text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Loading departments...
              </div>
            ) : departmentsError ? (
              <div className="flex h-32 flex-col items-center justify-center gap-2 text-sm text-red-500">
                <span>{departmentsError}</span>
                <button
                  type="button"
                  onClick={() => fetchDepartments()}
                  className="text-primary underline underline-offset-2"
                >
                  Retry loading departments
                </button>
              </div>
            ) : bulkDepartments.length === 0 ? (
              <div className="flex h-32 items-center justify-center text-sm text-slate-400">
                No departments found.
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-slate-50/50 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                    <th className="py-3 px-4 w-12">
                      <input
                        type="checkbox"
                        aria-label="Select all departments"
                        className="h-4 w-4 rounded border-slate-300"
                        checked={
                          bulkDepartments.length > 0 &&
                          bulkDepartments.every((d) => selectedIds.has(d.id))
                        }
                        onChange={() => toggleAllPage(bulkDepartments.map((d) => d.id))}
                      />
                    </th>
                    <th className="py-3 px-4 text-left">Department</th>
                    <th className="py-3 px-4 text-left">College</th>
                    <th className="py-3 px-4 text-left">Current Category</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bulkDepartments.map((d) => {
                    const catId = d.exam_category_id ?? d.category_id;
                    const cat = catId ? categories.find((c) => c.id === catId) : null;
                    return (
                      <tr key={d.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="py-2.5 px-4">
                          <input
                            type="checkbox"
                            aria-label={`Select ${d.name}`}
                            className="h-4 w-4 rounded border-slate-300"
                            checked={selectedIds.has(d.id)}
                            onChange={() => toggleSelection(d.id)}
                          />
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-900">{safeRender(d.name)}</td>
                        <td className="py-2.5 px-4 text-slate-500">{safeRender(d.college?.name || "—")}</td>
                        <td className="py-2.5 px-4">
                          {cat ? (
                            <Badge variant="outline" className="bg-purple-50 text-purple-600 border-purple-100 font-medium">
                              {safeRender(cat.name || cat.category_name)}
                            </Badge>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </CardContent>
      </Card>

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
              Are you sure you want to delete the category <strong>{safeRender(selectedCategory?.category_name || selectedCategory?.name)}</strong>?
              This action cannot be undone. All exams under this category will also be permanently deleted.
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
