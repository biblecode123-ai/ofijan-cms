"use client";

import React, { useState, useEffect, useCallback } from "react";
import { curriculumApi, departmentApi } from "@/lib/api";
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
import { BookOpen, GraduationCap, Layers, Plus, Edit, Trash2, Eye } from "lucide-react";
import { safeRender } from "@/lib/utils/safe-render";

interface Department {
  id: number;
  name: string;
}

interface Course {
  id: number;
  curriculum_id: number;
  department_id?: number;
  name: string;
  course_code?: string;
  description?: string;
  chapters_count?: number;
  created_at: string;
  updated_at: string;
  department?: Department;
}

export default function CoursesPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<number | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);

  const [formData, setFormData] = useState({
    department_id: "",
    name: "",
    course_code: "",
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

  const loadCourses = async (departmentId: number | null, query = "") => {
    try {
      setLoading(true);
      setError(null);
      let list: Course[] = [];
      
      if (departmentId) {
        const res = await curriculumApi.departmentCourses(departmentId);
        const extractArray = (res: any) => {
          if (!res) return [];
          if (Array.isArray(res)) return res;
          if (res.data && Array.isArray(res.data)) return res.data;
          if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
          return [];
        };
        list = extractArray(res);
      } else {
        // Load all courses across all departments
        const allDepts = departments;
        for (const dept of allDepts) {
          try {
            const res = await curriculumApi.departmentCourses(dept.id);
            const extractArray = (res: any) => {
              if (!res) return [];
              if (Array.isArray(res)) return res;
              if (res.data && Array.isArray(res.data)) return res.data;
              if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
              return [];
            };
            const deptCourses = extractArray(res);
            list = [...list, ...deptCourses];
          } catch (e) {
            console.error(`Failed to load courses for department ${dept.id}:`, e);
          }
        }
      }

      if (query) {
        list = list.filter((c: Course) =>
          (c.name || "").toLowerCase().includes(query.toLowerCase()) ||
          (c.course_code || "").toLowerCase().includes(query.toLowerCase())
        );
      }

      setCourses(list);
      setPagination({ page: 1, limit: PAGE_SIZE, total: list.length, totalPages: Math.ceil(list.length / PAGE_SIZE) });
    } catch (err: any) {
      console.error("Failed to load courses:", err);
      setError("Failed to load courses. Please check your connection or try again.");
      toast.error("Failed to load courses.");
    } finally {
      setLoading(false);
    }
  };

  const handleDepartmentChange = (deptId: string) => {
    const id = parseInt(deptId);
    setSelectedDepartmentId(id);
    setSearchQuery("");
    loadCourses(id);
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    loadCourses(selectedDepartmentId, query);
  };

  const handlePageChange = (newPage: number) => {
    setPagination((prev) => ({ ...prev, page: newPage }));
  };

  const paginatedCourses = courses.slice(
    (pagination.page - 1) * pagination.limit,
    pagination.page * pagination.limit
  );

  const handleCreate = async () => {
    if (!formData.name.trim()) {
      toast.error("Course name is required");
      return;
    }
    if (!formData.department_id) {
      toast.error("Department is required");
      return;
    }
    try {
      setIsSubmitting(true);
      const payload = {
        curriculum_id: 0, // Will be set by backend
        department_id: parseInt(formData.department_id),
        name: formData.name,
        course_code: formData.course_code || undefined,
        description: formData.description || undefined,
      };
      await curriculumApi.createCourse(payload);
      toast.success("Course created successfully");
      setIsCreateOpen(false);
      resetForm();
      loadCourses(selectedDepartmentId);
    } catch (error: any) {
      toast.error(error.message || "Failed to create course");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = async () => {
    if (!selectedCourse) return;
    if (!formData.name.trim()) {
      toast.error("Course name is required");
      return;
    }
    try {
      setIsSubmitting(true);
      const payload = {
        name: formData.name,
        course_code: formData.course_code || undefined,
        description: formData.description || undefined,
      };
      await curriculumApi.updateCourse(selectedCourse.id, payload);
      toast.success("Course updated successfully");
      setIsEditOpen(false);
      resetForm();
      loadCourses(selectedDepartmentId);
    } catch (error: any) {
      toast.error(error.message || "Failed to update course");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedCourse) return;
    try {
      setIsSubmitting(true);
      await curriculumApi.deleteCourse(selectedCourse.id);
      toast.success("Course deleted successfully");
      setIsDeleteOpen(false);
      setSelectedCourse(null);
      loadCourses(selectedDepartmentId);
    } catch (error: any) {
      toast.error(error.message || "Failed to delete course");
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({ department_id: "", name: "", course_code: "", description: "" });
    setSelectedCourse(null);
  };

  const openCreateDialog = () => {
    resetForm();
    setIsCreateOpen(true);
  };

  const openEditDialog = (course: Course) => {
    setSelectedCourse(course);
    setFormData({
      department_id: course.department_id?.toString() || "",
      name: course.name || "",
      course_code: course.course_code || "",
      description: course.description || "",
    });
    setIsEditOpen(true);
  };

  const openDeleteDialog = (course: Course) => {
    setSelectedCourse(course);
    setIsDeleteOpen(true);
  };

  const handleManageContent = (course: Course) => {
    // Navigate to course content builder
    window.location.href = `/admin/courses/${course.id}/content`;
  };

  const columns: Column<Course>[] = [
    {
      key: "id",
      header: "ID",
      render: (item) => <span className="text-slate-500 font-mono text-xs">#{item.id}</span>
    },
    {
      key: "name",
      header: "Course Name",
      render: (item) => (
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-indigo-500 shrink-0" />
          <span className="font-medium text-slate-900">{safeRender(item.name)}</span>
        </div>
      ),
    },
    {
      key: "course_code",
      header: "Course Code",
      render: (item) => (
        <span className="text-slate-600 text-sm">{item.course_code || "-"}</span>
      ),
    },
    {
      key: "department",
      header: "Department",
      render: (item) => (
        <span className="text-slate-600 text-sm">{safeRender(item.department?.name)}</span>
      ),
    },
    {
      key: "chapters_count",
      header: "Chapters",
      render: (item) => (
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-blue-500" />
          <span className="font-semibold text-slate-900">{item.chapters_count ?? 0}</span>
        </div>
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
    {
      key: "updated_at",
      header: "Updated",
      render: (item) => (
        <span className="text-slate-500 text-sm">
          {item.updated_at ? new Date(item.updated_at).toLocaleDateString() : "-"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (item) => (
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleManageContent(item)}
            className="h-8 w-8 p-0"
            title="Manage Content"
          >
            <Layers className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => openEditDialog(item)}
            className="h-8 w-8 p-0"
            title="Edit"
          >
            <Edit className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => openDeleteDialog(item)}
            className="h-8 w-8 p-0 text-red-600 hover:text-red-700"
            title="Delete"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <AdminDataTable
        title="Courses"
        description="Manage courses under departments."
        data={paginatedCourses}
        columns={columns}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={handlePageChange}
        onRetry={() => loadCourses(selectedDepartmentId)}
        onSearch={handleSearch}
        onAdd={openCreateDialog}
        addLabel="Create Course"
        emptyMessage="No courses found. Create one to get started."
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
                <SelectItem value="">All Departments</SelectItem>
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
            <DialogTitle className="text-xl font-semibold">Create Course</DialogTitle>
            <DialogDescription className="text-base">
              Add a new course to the selected department.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-5 py-4">
            <div className="grid gap-2">
              <Label htmlFor="create-department" className="text-sm font-medium">Department <span className="text-destructive">*</span></Label>
              <Select
                value={formData.department_id}
                onValueChange={(val) => setFormData({ ...formData, department_id: val })}
              >
                <SelectTrigger className="h-11 text-base">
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
            <div className="grid gap-2">
              <Label htmlFor="create-name" className="text-sm font-medium">Course Name <span className="text-destructive">*</span></Label>
              <Input
                id="create-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Database Systems"
                className="h-11 text-base"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-code" className="text-sm font-medium">Course Code</Label>
              <Input
                id="create-code"
                value={formData.course_code}
                onChange={(e) => setFormData({ ...formData, course_code: e.target.value })}
                placeholder="e.g. CS301"
                className="h-11 text-base"
              />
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
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsCreateOpen(false)} disabled={isSubmitting} className="h-10 px-6">
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={isSubmitting} className="h-10 px-6">
              {isSubmitting ? "Creating..." : "Create Course"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[550px]">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold">Edit Course</DialogTitle>
            <DialogDescription className="text-base">
              Update the details of the selected course.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-5 py-4">
            <div className="grid gap-2">
              <Label htmlFor="edit-name" className="text-sm font-medium">Course Name <span className="text-destructive">*</span></Label>
              <Input
                id="edit-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="h-11 text-base"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-code" className="text-sm font-medium">Course Code</Label>
              <Input
                id="edit-code"
                value={formData.course_code}
                onChange={(e) => setFormData({ ...formData, course_code: e.target.value })}
                className="h-11 text-base"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-desc" className="text-sm font-medium">Description</Label>
              <Textarea
                id="edit-desc"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="resize-none h-24 text-base"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsEditOpen(false)} disabled={isSubmitting} className="h-10 px-6">
              Cancel
            </Button>
            <Button onClick={handleEdit} disabled={isSubmitting} className="h-10 px-6">
              {isSubmitting ? "Updating..." : "Update Course"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Delete Course</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{selectedCourse?.name}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleDelete} disabled={isSubmitting} variant="destructive">
              {isSubmitting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
