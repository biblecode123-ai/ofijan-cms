"use client";

import React, { useState, useEffect } from "react";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { BookOpen, School, Tag } from "lucide-react";
import { departmentApi, collegeApi, categoryApi } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";

interface College {
  id: number;
  name: string;
}

interface ExamCategory {
  id: number;
  name?: string;
  category_name?: string;
}

interface Department {
  id: number;
  name: string;
  college_id: number;
  college?: College;
  category_id?: number;
  category?: ExamCategory;
  description?: string;
  exams_count?: number;
  created_at?: string;
}

export default function AdminDepartmentsPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [colleges, setColleges] = useState<College[]>([]);
  const [examCategories, setExamCategories] = useState<ExamCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const [selectedDepartment, setSelectedDepartment] = useState<Department | null>(null);

  const [formData, setFormData] = useState({
    name: "",
    college_id: "",
    category_id: "",
    description: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });

  const PAGE_SIZE = 10;

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      setError(null);

      const [depsRes, collegesRes, categoriesRes] = await Promise.all([
        departmentApi.getAll(),
        collegeApi.getAll(),
        categoryApi.getAll()
      ]);
      
      const extractArray = (res: any) => {
        if (!res) return [];
        if (Array.isArray(res)) return res;
        if (res.data && Array.isArray(res.data)) return res.data;
        if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
        return [];
      };

      const deps = extractArray(depsRes);
      setDepartments(deps);
      setPagination({ page: 1, limit: PAGE_SIZE, total: deps.length, totalPages: Math.ceil(deps.length / PAGE_SIZE) });
      setColleges(extractArray(collegesRes));
      setExamCategories(extractArray(categoriesRes));
    } catch (err: any) {
      console.error("Failed to fetch data:", err);
      setError("Failed to load departments. Please check your connection or try again.");
      toast.error("Failed to load data.");
    } finally {
      setLoading(false);
    }
  };

  const fetchDepartments = async (page = 1, query = "") => {
    try {
      setLoading(true);
      const response = await departmentApi.getAll();
      const extractArray = (res: any) => {
        if (!res) return [];
        if (Array.isArray(res)) return res;
        if (res.data && Array.isArray(res.data)) return res.data;
        if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
        return [];
      };

      let filtered = extractArray(response);

      if (query) {
        filtered = filtered.filter((d: Department) =>
          (d.name || "").toLowerCase().includes(query.toLowerCase()) ||
          (d.college?.name || "").toLowerCase().includes(query.toLowerCase())
        );
      }

      setDepartments(filtered);
      setPagination({ page: 1, limit: PAGE_SIZE, total: filtered.length, totalPages: Math.ceil(filtered.length / PAGE_SIZE) });
    } catch (err: any) {
      console.error("Failed to fetch departments:", err);
      toast.error("Failed to load departments.");
    } finally {
      setLoading(false);
    }
  };

  const [searchQuery, setSearchQuery] = useState("");

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    fetchDepartments(1, query);
  };

  const handlePageChange = (newPage: number) => {
    setPagination((prev) => ({ ...prev, page: newPage }));
  };

  const paginatedDepartments = departments.slice(
    (pagination.page - 1) * pagination.limit,
    pagination.page * pagination.limit
  );

  const handleCreate = async () => {
    try {
      if (!formData.name.trim()) {
        toast.error("Department name is required");
        return;
      }
      if (!formData.college_id) {
        toast.error("Please select a college");
        return;
      }
      setIsSubmitting(true);

      const payload: any = {
        name: formData.name,
        college_id: parseInt(formData.college_id),
        description: formData.description
      };
      if (formData.category_id) {
        payload.category_id = parseInt(formData.category_id);
      }
      console.log("[Departments] Creating department with data:", payload);
      await departmentApi.create(payload);

      toast.success("Department created successfully");
      setIsCreateOpen(false);
      resetForm();
      fetchDepartments();
    } catch (error: any) {
      console.error("[Departments] Failed to create department:", error);
      console.error("[Departments] Error status:", error.status);
      
      if (error.status === 405) {
        toast.error("Create failed: The API endpoint doesn't support POST requests. Please contact the administrator.");
      } else if (error.status === 403) {
        toast.error("Create failed: You don't have permission to create departments.");
      } else if (error.status === 404) {
        toast.error("Create failed: The departments API endpoint was not found.");
      } else {
        toast.error(error.message || "Failed to create department");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = async () => {
    if (!selectedDepartment) return;
    try {
      if (!formData.name.trim()) {
        toast.error("Department name is required");
        return;
      }
      if (!formData.college_id) {
        toast.error("Please select a college");
        return;
      }
      setIsSubmitting(true);

      const payload: any = {
        name: formData.name,
        college_id: parseInt(formData.college_id),
        description: formData.description
      };
      if (formData.category_id) {
        payload.category_id = parseInt(formData.category_id);
      }
      console.log("[Departments] Updating department ID:", selectedDepartment.id, "with data:", payload);
      await departmentApi.update(selectedDepartment.id, payload);

      toast.success("Department updated successfully");
      setIsEditOpen(false);
      resetForm();
      fetchDepartments();
    } catch (error: any) {
      console.error("[Departments] Failed to update department:", error);
      console.error("[Departments] Error status:", error.status);
      
      if (error.status === 405) {
        toast.error("Update failed: The API endpoint doesn't support PUT requests. Please contact the administrator.");
      } else if (error.status === 403) {
        toast.error("Update failed: You don't have permission to update departments.");
      } else {
        toast.error(error.message || "Failed to update department");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedDepartment) return;
    try {
      setIsSubmitting(true);

      console.log("[Departments] Deleting department ID:", selectedDepartment.id);
      await departmentApi.delete(selectedDepartment.id);

      toast.success("Department deleted successfully");
      setIsDeleteOpen(false);
      fetchDepartments();
    } catch (error: any) {
      console.error("[Departments] Failed to delete department:", error);
      console.error("[Departments] Error status:", error.status);
      
      if (error.status === 405) {
        toast.error("Delete failed: The API endpoint doesn't support DELETE requests. Please contact the administrator.");
      } else if (error.status === 403) {
        toast.error("Delete failed: You don't have permission to delete departments.");
      } else if (error.status === 409) {
        toast.error("Delete failed: This department is in use by exams.");
      } else {
        toast.error(error.message || "Failed to delete department. It might be in use.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({ name: "", college_id: "", category_id: "", description: "" });
    setSelectedDepartment(null);
  };

  const openCreateDialog = () => {
    resetForm();
    setIsCreateOpen(true);
  };

  const openEditDialog = (dept: Department) => {
    setSelectedDepartment(dept);
    setFormData({
      name: dept.name || "",
      college_id: dept.college_id?.toString() || "",
      category_id: dept.category_id?.toString() || "",
      description: dept.description || "",
    });
    setIsEditOpen(true);
  };

  const openDeleteDialog = (dept: Department) => {
    setSelectedDepartment(dept);
    setIsDeleteOpen(true);
  };

  const columns: Column<Department>[] = [
    {
      key: "id",
      header: "ID",
      render: (item) => <span className="text-slate-500 font-mono text-xs">#{item.id}</span>
    },
    {
      key: "name",
      header: "Department Name",
      render: (item: Department) => (
        <span className="font-medium text-slate-900">{safeRender(item.name)}</span>
      ),
    },
    {
      key: "college",
      header: "College",
      render: (item: Department) => (
        <div className="flex items-center gap-2">
          <School className="h-4 w-4 text-slate-400" />
          <span className="text-slate-600 text-sm">{safeRender(item.college?.name || "Unknown")}</span>
        </div>
      ),
    },
    {
      key: "category",
      header: "Exam Category",
      render: (item: Department) => (
        <div className="flex items-center gap-2">
          <Tag className="h-4 w-4 text-purple-500" />
          <span className="text-slate-600 text-sm">{safeRender(item.category?.name || item.category?.category_name || "-")}</span>
        </div>
      ),
    },
    {
      key: "exams_count",
      header: "Exams",
      render: (item: Department) => (
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-blue-500" />
          <span className="font-semibold text-slate-900">{item.exams_count ?? 0}</span>
        </div>
      ),
    },
    {
      key: "created_at",
      header: "Created",
      render: (item: Department) => (
        <span className="text-slate-500 text-sm">
          {item.created_at ? new Date(item.created_at).toLocaleDateString() : "-"}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <AdminDataTable
        title="Departments"
        description="Manage departments within colleges."
        data={paginatedDepartments}
        columns={columns}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={handlePageChange}
        onRetry={() => fetchInitialData()}
        onSearch={handleSearch}
        onAdd={openCreateDialog}
        onEdit={openEditDialog}
        onDelete={openDeleteDialog}
        addLabel="Create Department"
        emptyMessage="No departments found. Create one to get started."
      />

      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Create Department</DialogTitle>
            <DialogDescription>
              Add a new department to a college.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="create-name">Name <span className="text-destructive">*</span></Label>
              <Input
                id="create-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Civil Engineering"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-college">College <span className="text-destructive">*</span></Label>
              <Select 
                value={formData.college_id} 
                onValueChange={(value) => setFormData({ ...formData, college_id: value })}
              >
                <SelectTrigger id="create-college">
                  <SelectValue placeholder="Select a college" />
                </SelectTrigger>
                <SelectContent>
                  {colleges.map((college) => (
                    <SelectItem key={college.id} value={college.id.toString()}>
                      {college.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-category">Exam Category</Label>
              <Select 
                value={formData.category_id} 
                onValueChange={(value) => setFormData({ ...formData, category_id: value })}
              >
                <SelectTrigger id="create-category">
                  <SelectValue placeholder="Select an exam category (optional)" />
                </SelectTrigger>
                <SelectContent>
                  {examCategories.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id.toString()}>
                      {cat.name || cat.category_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-desc">Description</Label>
              <Textarea
                id="create-desc"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Optional description..."
                className="resize-none h-20"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={isSubmitting}>
              {isSubmitting ? "Creating..." : "Create Department"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Edit Department</DialogTitle>
            <DialogDescription>
              Update the details of the selected department.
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
              <Label htmlFor="edit-college">College <span className="text-destructive">*</span></Label>
              <Select 
                value={formData.college_id} 
                onValueChange={(value) => setFormData({ ...formData, college_id: value })}
              >
                <SelectTrigger id="edit-college">
                  <SelectValue placeholder="Select a college" />
                </SelectTrigger>
                <SelectContent>
                  {colleges.map((college) => (
                    <SelectItem key={college.id} value={college.id.toString()}>
                      {college.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-category">Exam Category</Label>
              <Select 
                value={formData.category_id} 
                onValueChange={(value) => setFormData({ ...formData, category_id: value })}
              >
                <SelectTrigger id="edit-category">
                  <SelectValue placeholder="Select an exam category (optional)" />
                </SelectTrigger>
                <SelectContent>
                  {examCategories.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id.toString()}>
                      {cat.name || cat.category_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
            <DialogTitle className="text-destructive">Delete Department</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete the department <strong>{safeRender(selectedDepartment?.name)}</strong>?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isSubmitting}>
              {isSubmitting ? "Deleting..." : "Delete Department"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
