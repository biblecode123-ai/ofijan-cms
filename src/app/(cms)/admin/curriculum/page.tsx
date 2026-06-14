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
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { BookOpen, GraduationCap, Layers } from "lucide-react";
import { curriculumApi, departmentApi, type Curriculum } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";

interface Department {
  id: number;
  name: string;
}

export default function AdminCurriculumPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<number | null>(null);
  const [curricula, setCurricula] = useState<Curriculum[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const [selectedCurriculum, setSelectedCurriculum] = useState<Curriculum | null>(null);

  const [formData, setFormData] = useState({
    name: "",
    version: "",
    academic_year: "",
    description: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
  const [searchQuery, setSearchQuery] = useState("");

  const PAGE_SIZE = 10;

  useEffect(() => {
    loadDepartments();
  }, []);

  const loadDepartments = async () => {
    try {
      const res = await departmentApi.getAllSimple();
      const extractArray = (res: any) => {
        if (!res) return [];
        if (Array.isArray(res)) return res;
        if (res.data && Array.isArray(res.data)) return res.data;
        if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
        return [];
      };
      const deps = extractArray(res);
      setDepartments(deps);
    } catch (err) {
      console.error("Failed to load departments:", err);
    }
  };

  const loadCurricula = async (departmentId: number, query = "") => {
    try {
      setLoading(true);
      setError(null);
      const res = await curriculumApi.getCurricula(departmentId);
      const extractArray = (res: any) => {
        if (!res) return [];
        if (Array.isArray(res)) return res;
        if (res.data && Array.isArray(res.data)) return res.data;
        if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
        return [];
      };
      let list = extractArray(res);

      if (query) {
        list = list.filter((c: Curriculum) =>
          (c.name || "").toLowerCase().includes(query.toLowerCase()) ||
          (c.version || "").toLowerCase().includes(query.toLowerCase())
        );
      }

      setCurricula(list);
      setPagination({ page: 1, limit: PAGE_SIZE, total: list.length, totalPages: Math.ceil(list.length / PAGE_SIZE) });
    } catch (err: any) {
      console.error("Failed to load curricula:", err);
      setError("Failed to load curricula. Please check your connection or try again.");
      toast.error("Failed to load curricula.");
    } finally {
      setLoading(false);
    }
  };

  const handleDepartmentChange = (deptId: string) => {
    const id = parseInt(deptId);
    setSelectedDepartmentId(id);
    setSearchQuery("");
    loadCurricula(id);
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    if (selectedDepartmentId) {
      loadCurricula(selectedDepartmentId, query);
    }
  };

  const handlePageChange = (newPage: number) => {
    setPagination((prev) => ({ ...prev, page: newPage }));
  };

  const paginatedCurricula = curricula.slice(
    (pagination.page - 1) * pagination.limit,
    pagination.page * pagination.limit
  );

  const handleCreate = async () => {
    if (!formData.name.trim()) {
      toast.error("Curriculum name is required");
      return;
    }
    if (!selectedDepartmentId) {
      toast.error("Please select a department");
      return;
    }
    
    // Check for duplicate curriculum name in the same department
    const duplicateExists = curricula.some(
      (c) => c.name?.toLowerCase() === formData.name.toLowerCase()
    );
    if (duplicateExists) {
      toast.error("A curriculum with this name already exists for this department");
      return;
    }
    
    try {
      setIsSubmitting(true);
      const payload = {
        department_id: selectedDepartmentId,
        name: formData.name,
        version: formData.version || undefined,
        academic_year: formData.academic_year || undefined,
        description: formData.description || undefined,
      };
      
      // Optimistically add to local state for instant feedback
      const tempCurriculum: Curriculum = {
        id: Date.now(), // Temporary ID
        name: formData.name,
        version: formData.version || undefined,
        academic_year: formData.academic_year || undefined,
        description: formData.description || undefined,
        department_id: selectedDepartmentId,
        courses_count: 0,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      setCurricula(prev => [tempCurriculum, ...prev]);
      
      const response = await curriculumApi.createCurriculum(payload);
      
      // Replace temporary curriculum with real one from API
      const newCurriculum = (response as any)?.data || response;
      setCurricula(prev => prev.map(c => c.id === tempCurriculum.id ? newCurriculum : c));
      
      toast.success("Curriculum created successfully");
      setIsCreateOpen(false);
      resetForm();
    } catch (error: any) {
      if (error.status === 405) {
        toast.error("Create failed: The API endpoint doesn't support POST requests.");
      } else if (error.status === 403) {
        toast.error("Create failed: You don't have permission to create curricula.");
      } else if (error.status === 409) {
        toast.error("A curriculum with this name already exists for this department");
      } else {
        toast.error(error.message || "Failed to create curriculum");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = async () => {
    if (!selectedCurriculum) return;
    if (!formData.name.trim()) {
      toast.error("Curriculum name is required");
      return;
    }
    try {
      setIsSubmitting(true);
      const payload = {
        name: formData.name,
        version: formData.version || undefined,
        academic_year: formData.academic_year || undefined,
        description: formData.description || undefined,
      };
      await curriculumApi.updateCurriculum(selectedCurriculum.id, payload);
      toast.success("Curriculum updated successfully");
      setIsEditOpen(false);
      resetForm();
      if (selectedDepartmentId) loadCurricula(selectedDepartmentId);
    } catch (error: any) {
      if (error.status === 405) {
        toast.error("Update failed: The API endpoint doesn't support PUT requests.");
      } else if (error.status === 403) {
        toast.error("Update failed: You don't have permission to update curricula.");
      } else {
        toast.error(error.message || "Failed to update curriculum");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedCurriculum) return;
    try {
      setIsSubmitting(true);
      await curriculumApi.deleteCurriculum(selectedCurriculum.id);
      toast.success("Curriculum deleted successfully");
      setIsDeleteOpen(false);
      if (selectedDepartmentId) loadCurricula(selectedDepartmentId);
    } catch (error: any) {
      if (error.status === 405) {
        toast.error("Delete failed: The API endpoint doesn't support DELETE requests.");
      } else if (error.status === 403) {
        toast.error("Delete failed: You don't have permission to delete curricula.");
      } else if (error.status === 409) {
        toast.error("Delete failed: This curriculum has courses and cannot be deleted.");
      } else {
        toast.error(error.message || "Failed to delete curriculum");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({ name: "", version: "", academic_year: "", description: "" });
    setSelectedCurriculum(null);
  };

  const openCreateDialog = () => {
    resetForm();
    setIsCreateOpen(true);
  };

  const openEditDialog = (curriculum: Curriculum) => {
    setSelectedCurriculum(curriculum);
    setFormData({
      name: curriculum.name || "",
      version: curriculum.version || "",
      academic_year: curriculum.academic_year || "",
      description: curriculum.description || "",
    });
    setIsEditOpen(true);
  };

  const openDeleteDialog = (curriculum: Curriculum) => {
    setSelectedCurriculum(curriculum);
    setIsDeleteOpen(true);
  };

  const columns: Column<Curriculum>[] = [
    {
      key: "id",
      header: "ID",
      render: (item) => <span className="text-slate-500 font-mono text-xs">#{item.id}</span>
    },
    {
      key: "name",
      header: "Name",
      render: (item) => (
        <div className="flex items-center gap-2">
          <GraduationCap className="h-4 w-4 text-indigo-500 shrink-0" />
          <span className="font-medium text-slate-900">{safeRender(item.name)}</span>
        </div>
      ),
    },
    {
      key: "version",
      header: "Version",
      render: (item) => (
        <span className="text-slate-600 text-sm">{item.version || "-"}</span>
      ),
    },
    {
      key: "academic_year",
      header: "Academic Year",
      render: (item) => (
        <span className="text-slate-600 text-sm">{item.academic_year || "-"}</span>
      ),
    },
    {
      key: "courses_count",
      header: "Courses",
      render: (item) => (
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-blue-500" />
          <span className="font-semibold text-slate-900">{item.courses_count ?? 0}</span>
        </div>
      ),
    },
    {
      key: "is_active",
      header: "Status",
      render: (item) => (
        item.is_active
          ? <Badge variant="default" className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">Active</Badge>
          : <Badge variant="secondary">Inactive</Badge>
      ),
    },
    {
      key: "created_at",
      header: "Created",
      render: (item) => (
        <span className="text-slate-500 text-sm">
          {item.created_at ? new Date(item.created_at).toLocaleDateString() : "-"}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <AdminDataTable
        title="Curricula"
        description="Manage academic curricula by department."
        data={paginatedCurricula}
        columns={columns}
        loading={loading}
        error={!selectedDepartmentId ? null : error}
        pagination={pagination}
        onPageChange={handlePageChange}
        onRetry={() => selectedDepartmentId && loadCurricula(selectedDepartmentId)}
        onSearch={handleSearch}
        onAdd={selectedDepartmentId ? openCreateDialog : undefined}
        addLabel="Create Curriculum"
        emptyMessage={
          selectedDepartmentId
            ? "No curricula found for this department. Create one to get started."
            : "Select a department above to view its curricula."
        }
        filters={
          <div className="w-full sm:w-64">
            <Select
              value={selectedDepartmentId?.toString() || ""}
              onValueChange={handleDepartmentChange}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a department..." />
              </SelectTrigger>
              <SelectContent>
                {departments.map((dept) => (
                  <SelectItem key={dept.id} value={dept.id.toString()}>
                    {dept.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
      />

      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-[550px]">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold">Create Curriculum</DialogTitle>
            <DialogDescription className="text-base">
              Add a new curriculum for the selected department.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-5 py-4">
            <div className="grid gap-2">
              <Label htmlFor="create-name" className="text-sm font-medium">Name <span className="text-destructive">*</span></Label>
              <Input
                id="create-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Bachelor of Science in Computer Science"
                className="h-11 text-base"
              />
              <p className="text-xs text-slate-500">Enter a unique name for this curriculum</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="create-version" className="text-sm font-medium">Version</Label>
                <Input
                  id="create-version"
                  value={formData.version}
                  onChange={(e) => setFormData({ ...formData, version: e.target.value })}
                  placeholder="e.g. 2024"
                  className="h-11 text-base"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="create-academic-year" className="text-sm font-medium">Academic Year</Label>
                <Input
                  id="create-academic-year"
                  value={formData.academic_year}
                  onChange={(e) => setFormData({ ...formData, academic_year: e.target.value })}
                  placeholder="e.g. 2024/2025"
                  className="h-11 text-base"
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-desc" className="text-sm font-medium">Description</Label>
              <Textarea
                id="create-desc"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Optional description..."
                className="resize-none h-24 text-base"
              />
              <p className="text-xs text-slate-500">Provide additional details about this curriculum (optional)</p>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsCreateOpen(false)} disabled={isSubmitting} className="h-10 px-6">
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={isSubmitting} className="h-10 px-6">
              {isSubmitting ? "Creating..." : "Create Curriculum"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Edit Curriculum</DialogTitle>
            <DialogDescription>
              Update the details of the selected curriculum.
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
              <Label htmlFor="edit-version">Version</Label>
              <Input
                id="edit-version"
                value={formData.version}
                onChange={(e) => setFormData({ ...formData, version: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-academic-year">Academic Year</Label>
              <Input
                id="edit-academic-year"
                value={formData.academic_year}
                onChange={(e) => setFormData({ ...formData, academic_year: e.target.value })}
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
            <DialogTitle className="text-destructive">Delete Curriculum</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete the curriculum <strong>{safeRender(selectedCurriculum?.name)}</strong>?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isSubmitting}>
              {isSubmitting ? "Deleting..." : "Delete Curriculum"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
