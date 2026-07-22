"use client";

<<<<<<< HEAD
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
=======
import React, { useEffect, useState, useCallback } from "react";
import { departmentApi, courseApi, chapterApi, topicApi, subtopicApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  Building2, BookOpen, FileText, Plus, Loader2, Search,
  Edit3, Trash2, ChevronRight, GraduationCap, Layers, BookMarked, FolderTree, ArrowLeft, List,
  Globe
} from "lucide-react";
import { Pagination } from "@/components/ui/pagination";

const GRADES_NEEDING_REGION = ["Grade 6", "Grade 7", "Grade 8"];

const REGIONS = [
  "Addis Ababa",
  "Afar",
  "Amhara",
  "Benishangul-Gumuz",
  "Central Ethiopia",
  "Dire Dawa",
  "Gambela",
  "Harari",
  "Oromia",
  "Sidama",
  "South Ethiopia",
  "South West Ethiopia",
  "Tigray",
];

type LevelType = "department" | "course" | "chapter" | "topic" | "subtopic";

const LEVEL_META: Record<LevelType, { icon: any; label: string; plural: string }> = {
  department: { icon: Building2, label: "Department", plural: "Departments" },
  course: { icon: BookOpen, label: "Course", plural: "Courses" },
  chapter: { icon: FileText, label: "Chapter", plural: "Chapters" },
  topic: { icon: Layers, label: "Topic", plural: "Topics" },
  subtopic: { icon: BookMarked, label: "Subtopic", plural: "Subtopics" },
};

const CHILD_OF: Record<LevelType, LevelType | null> = {
  department: null,
  course: "department",
  chapter: "course",
  topic: "chapter",
  subtopic: "topic",
};

let cachedDepartments: any[] | null = null;

const ROUTE_FETCHERS: Record<string, (parentId: number, page: number, region?: string) => Promise<{ items: any[]; total: number }>> = {
  department: async () => {
    if (cachedDepartments) {
      return { items: cachedDepartments, total: cachedDepartments.length };
    }
    const res = await departmentApi.getAll();
    const items = Array.isArray(res) ? res : [];
    cachedDepartments = items;
    return { items, total: items.length };
  },
  course: async (parentId, page, region) => {
    const res = await courseApi.getAll({ department_id: parentId, per_page: 20, region });
    const data = res?.data || res || [];
    return { items: Array.isArray(data) ? data : [], total: res?.meta?.pagination?.total || res?.meta?.total || res?.total || 0 };
  },
  chapter: async (parentId, page) => {
    const res = await chapterApi.getAll({ course_id: parentId, per_page: 20 });
    const data = res?.data || res || [];
    return { items: Array.isArray(data) ? data : [], total: res?.meta?.pagination?.total || res?.meta?.total || res?.total || 0 };
  },
  topic: async (parentId, page) => {
    const res = await topicApi.getAll({ chapter_id: parentId, per_page: 20 });
    const data = res?.data || res || [];
    return { items: Array.isArray(data) ? data : [], total: res?.meta?.pagination?.total || res?.meta?.total || res?.total || 0 };
  },
  subtopic: async (parentId, page) => {
    const res = await subtopicApi.getAll({ topic_id: parentId, per_page: 20 });
    const data = res?.data || res || [];
    return { items: Array.isArray(data) ? data : [], total: res?.meta?.pagination?.total || res?.meta?.total || res?.total || 0 };
  },
};

interface CrudDialog {
  open: boolean;
  mode: "create" | "edit";
  level: LevelType;
  parentId?: number;
  parentName?: string;
  item?: any;
}

const DIALOG_FIELDS: Record<LevelType, { fields: string[] }> = {
  department: { fields: [] },
  course: { fields: ["name", "code", "credit_hours", "description"] },
  chapter: { fields: ["name", "order_index", "description"] },
  topic: { fields: ["name", "description"] },
  subtopic: { fields: ["title", "content"] },
};

export default function CurriculumPage() {
  const [selectedDepartment, setSelectedDepartment] = useState<any>(null);
  const [selectedRegion, setSelectedRegion] = useState<string | null>(null);
  const [showRegionGate, setShowRegionGate] = useState(false);

  const [level, setLevel] = useState<LevelType>("department");
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const needsRegion = selectedDepartment && GRADES_NEEDING_REGION.includes(selectedDepartment.name);
  const canBrowse = !showRegionGate;

  const resetSelection = () => {
    setSelectedDepartment(null);
    setSelectedRegion(null);
    setShowRegionGate(false);
    setPath([]);
    setLevel("department");
    setSearch("");
  };

  // Breadcrumb path
  const [path, setPath] = useState<{ level: LevelType; id: number; name: string }[]>([]);

  const [dialog, setDialog] = useState<CrudDialog>({ open: false, mode: "create", level: "department" });
  const [form, setForm] = useState<Record<string, any>>({});
  const [clientPage, setClientPage] = useState(1);

  // Store parent names for dialog context
  const parentName = path.length > 0 ? path[path.length - 1]?.name : "";

  const currentParentId = path.length > 0 ? path[path.length - 1]?.id : undefined;

  const fetchItems = useCallback(async (lvl: LevelType, parentId?: number, pg = 1, region?: string) => {
    setLoading(true);
    try {
      const fetcher = ROUTE_FETCHERS[lvl];
      if (!fetcher) return;
      const { items: data, total: t } = parentId ? await fetcher(parentId, pg, region) : await fetcher(0, pg, region);
      setItems(data);
      setTotal(t);
      setPage(pg);
    } catch (err: any) {
      toast.error(`Failed to load ${LEVEL_META[lvl].plural.toLowerCase()}`);
      console.error(err);
      setItems([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load or when navigating
  useEffect(() => {
    if (showRegionGate) return;
    const parentId = path.length > 0 ? path[path.length - 1].id : undefined;
    fetchItems(level, parentId, 1, selectedRegion || undefined);
  }, [level, path, fetchItems, showRegionGate, selectedRegion]);

  const drillDown = (item: any) => {
    const nextLevel: Record<string, LevelType> = {
      department: "course",
      course: "chapter",
      chapter: "topic",
      topic: "subtopic",
    };
    const nl = nextLevel[level];
    if (!nl) return;

    // If clicking a department that needs region, show region gate
    if (level === "department" && GRADES_NEEDING_REGION.includes(item.name)) {
      setSelectedDepartment(item);
      setShowRegionGate(true);
      return;
    }

    setPath((prev) => [...prev, { level, id: item.id, name: item.name || item.topic_name || item.title }]);
    setLevel(nl);
    setSearch("");
  };

  const goBack = () => {
    if (path.length === 0) return;
    const newPath = [...path];
    const prev = newPath.pop()!;
    setPath(newPath);
    setLevel(prev.level);
    setSearch("");
  };

  const openCreate = () => {
    if (level === "department") {
      toast.error("Departments can only be created from Academic Structure page");
      return;
    }
    const defaults: Record<string, any> = {};
    if (level === "course" && currentParentId) defaults.department_ids = [currentParentId];
    if (level === "chapter" && currentParentId) defaults.course_id = currentParentId;
    if (level === "topic" && currentParentId) defaults.chapter_id = currentParentId;
    if (level === "subtopic" && currentParentId) defaults.topic_id = currentParentId;
    setForm(defaults);
    setDialog({ open: true, mode: "create", level, parentId: currentParentId, parentName });
  };

  const openEdit = (item: any) => {
    setForm({ ...item });
    setDialog({ open: true, mode: "edit", level, item });
  };

  const handleSave = async () => {
    try {
      const isEdit = dialog.mode === "edit" && dialog.item;
      switch (level) {
        case "course": {
          if (isEdit) {
            await courseApi.update(dialog.item.id, form);
            toast.success("Course updated");
          } else {
            await courseApi.create({ ...form, department_id: Number(currentParentId) });
            toast.success("Course created");
          }
          break;
        }
        case "chapter": {
          if (isEdit) {
            await chapterApi.update(dialog.item.id, form);
            toast.success("Chapter updated");
          } else {
            await chapterApi.create({ ...form, course_id: Number(currentParentId) });
            toast.success("Chapter created");
          }
          break;
        }
        case "topic": {
          const topicData = isEdit
            ? { name: form.topic_name || form.name, description: form.description }
            : { name: form.name || form.topic_name, chapter_id: Number(currentParentId), description: form.description };
          if (isEdit) {
            await topicApi.update(dialog.item.id, topicData);
            toast.success("Topic updated");
          } else {
            await topicApi.create(topicData);
            toast.success("Topic created");
          }
          break;
        }
        case "subtopic": {
          const subData = isEdit
            ? { title: form.title || form.name, content: form.content }
            : { title: form.name || form.title, topic_id: Number(currentParentId), content: form.content };
          if (isEdit) {
            await subtopicApi.update(dialog.item.id, subData);
            toast.success("Subtopic updated");
          } else {
            await subtopicApi.create(subData);
            toast.success("Subtopic created");
          }
          break;
        }
      }
      setDialog({ open: false, mode: "create", level: "department" });
      fetchItems(level, currentParentId, 1, selectedRegion || undefined);
    } catch (err: any) {
      toast.error(err?.message || "Failed to save");
    }
  };

  const handleDelete = async (item: any) => {
    if (!confirm(`Delete this ${level}? This cannot be undone.`)) return;
    try {
      switch (level) {
        case "course": await courseApi.delete(item.id); break;
        case "chapter": await chapterApi.delete(item.id); break;
        case "topic": await topicApi.delete(item.id); break;
        case "subtopic": await subtopicApi.delete(item.id); break;
      }
      toast.success(`${LEVEL_META[level].label} deleted`);
      fetchItems(level, currentParentId, 1, selectedRegion || undefined);
    } catch (err: any) {
      toast.error("Failed to delete");
    }
  };

  const meta = LEVEL_META[level];
  const canAdd = level !== "department";
  const canDrill = level !== "subtopic";

  const filteredItems = items.filter((item) => {
    if (!search) return true;
    const s = search.toLowerCase();
    const name = (item.name || item.topic_name || item.title || "").toLowerCase();
    return name.includes(s);
  });

  const ITEMS_PER_PAGE = 10;
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / ITEMS_PER_PAGE));
  const safeClientPage = Math.min(clientPage, totalPages);
  const paginatedItems = filteredItems.slice((safeClientPage - 1) * ITEMS_PER_PAGE, safeClientPage * ITEMS_PER_PAGE);

  // Reset to page 1 when search, level, or path changes
  useEffect(() => {
    setClientPage(1);
  }, [search, level, path]);

  return (
    <div className="min-h-screen bg-[#f9fafb] pb-20">
      <div className="max-w-6xl mx-auto">

        {/* Region Selection Gate for Grade 6/7/8 Departments */}
        {showRegionGate && selectedDepartment && (
          <div className="py-12">
            <div className="flex items-center gap-3 mb-2">
              <Button variant="ghost" size="icon" onClick={() => { setShowRegionGate(false); setSelectedDepartment(null); }} className="h-8 w-8 rounded-xl">
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-purple-50 flex items-center justify-center">
                  <Globe className="h-5 w-5 text-[#594fb6]" />
                </div>
                <div>
                  <h1 className="text-2xl font-black text-slate-900 tracking-tight">Select Region</h1>
                  <p className="text-xs text-slate-400 font-medium">Choose a region for {selectedDepartment.name} curriculum</p>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-8">
              {REGIONS.map((region) => (
                <button
                  key={region}
                  onClick={() => {
                    setSelectedRegion(region);
                    setShowRegionGate(false);
                    setPath([{ level: "department", id: selectedDepartment.id, name: selectedDepartment.name }]);
                    setLevel("course");
                  }}
                  className="group flex items-center gap-3 p-5 rounded-2xl border-2 border-slate-100 bg-white hover:border-[#594fb6] hover:shadow-lg hover:shadow-purple-100 transition-all duration-200 text-left"
                >
                  <div className="h-10 w-10 rounded-xl bg-purple-50 group-hover:bg-[#594fb6] flex items-center justify-center flex-shrink-0 transition-colors">
                    <Globe className="h-5 w-5 text-[#594fb6] group-hover:text-white transition-colors" />
                  </div>
                  <span className="font-bold text-sm text-slate-800">{region}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Main Curriculum Browser */}
        {canBrowse && (
          <>
            {/* Selection Banner */}
            {selectedDepartment && (
              <div className="flex items-center gap-3 mt-6 mb-4 p-3 rounded-xl bg-purple-50 border border-purple-100">
                <Building2 className="h-4 w-4 text-[#594fb6]" />
                <span className="text-sm font-bold text-[#594fb6]">
                  {selectedDepartment.name}
                </span>
                {selectedRegion && (
                  <>
                    <span className="text-slate-300">|</span>
                    <Globe className="h-4 w-4 text-[#594fb6]" />
                    <span className="text-sm font-bold text-[#594fb6]">{selectedRegion}</span>
                  </>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={resetSelection}
                  className="ml-auto h-7 rounded-lg text-xs font-bold text-slate-400 hover:text-slate-700"
                >
                  Change
                </Button>
              </div>
            )}

            {/* Breadcrumbs */}
            <div className="flex items-center gap-2 text-sm text-slate-400 mb-4">
              {path.length > 0 && (
                <Button variant="ghost" size="icon" onClick={goBack} className="h-8 w-8 rounded-xl">
                  <ArrowLeft className="h-4 w-4" />
                </Button>
              )}
              <button onClick={() => { setPath([]); setLevel("department"); setSearch(""); }} className="hover:text-[#594fb6] transition-colors font-medium">
                Departments
              </button>
              {path.map((p, i) => (
                <React.Fragment key={i}>
                  <ChevronRight className="h-3.5 w-3.5" />
                  <button
                    onClick={() => {
                      setPath(path.slice(0, i + 1));
                      setLevel(CHILD_OF[p.level] || "department");
                      setSearch("");
                    }}
                    className="hover:text-[#594fb6] transition-colors font-medium"
                  >
                    {p.name}
                  </button>
                </React.Fragment>
              ))}
              <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
              <span className="text-slate-800 font-bold">{meta.plural}</span>
            </div>

            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-purple-50 flex items-center justify-center">
                  <meta.icon className="h-5 w-5 text-[#594fb6]" />
                </div>
                <div>
                  <h1 className="text-2xl font-black text-slate-900 tracking-tight">{meta.plural}</h1>
                  {level === "department" && !selectedDepartment && (
                    <p className="text-xs text-slate-400 font-medium">Select a department to begin</p>
                  )}
                  {parentName && <p className="text-xs text-slate-400 font-medium">Under: {parentName}</p>}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder={`Search ${meta.plural.toLowerCase()}...`}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-9 h-10 w-64 rounded-xl border-slate-200 bg-white text-sm"
                  />
                </div>
                {canAdd && (
                  <Button onClick={openCreate} className="h-10 rounded-xl bg-[#594fb6] hover:bg-[#483f9a] font-bold shadow-lg shadow-purple-200 text-sm">
                    <Plus className="mr-1.5 h-4 w-4" />
                    Add {meta.label}
                  </Button>
                )}
              </div>
            </div>

            {/* Table */}
            {loading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="h-8 w-8 animate-spin text-[#594fb6]" />
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-slate-400 bg-white rounded-2xl border border-slate-100">
                <List className="h-12 w-12 mb-3 text-slate-200" />
                <p className="text-base font-bold">{search ? "No results match your search" : `No ${meta.plural.toLowerCase()} found`}</p>
                {!search && canAdd && (
                  <Button onClick={openCreate} variant="outline" className="mt-4 rounded-xl font-bold text-sm">
                    <Plus className="mr-1.5 h-4 w-4" />
                    Add First {meta.label}
                  </Button>
                )}
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/50">
                        <th className="text-left text-xs font-bold text-slate-500 uppercase tracking-wider px-5 py-3 w-12">#</th>
                        <th className="text-left text-xs font-bold text-slate-500 uppercase tracking-wider px-5 py-3">Name</th>

                        {level === "course" && <th className="text-left text-xs font-bold text-slate-500 uppercase tracking-wider px-5 py-3">Code</th>}
                        {level === "course" && <th className="text-left text-xs font-bold text-slate-500 uppercase tracking-wider px-5 py-3">Credits</th>}
                        {level === "course" && <th className="text-left text-xs font-bold text-slate-500 uppercase tracking-wider px-5 py-3">Status</th>}
                        {level === "chapter" && <th className="text-left text-xs font-bold text-slate-500 uppercase tracking-wider px-5 py-3">Order</th>}
                        {level === "chapter" && <th className="text-left text-xs font-bold text-slate-500 uppercase tracking-wider px-5 py-3">Description</th>}
                        {level === "topic" && <th className="text-left text-xs font-bold text-slate-500 uppercase tracking-wider px-5 py-3">Difficulty</th>}
                        {level === "topic" && <th className="text-left text-xs font-bold text-slate-500 uppercase tracking-wider px-5 py-3">Description</th>}
                        {level === "subtopic" && <th className="text-left text-xs font-bold text-slate-500 uppercase tracking-wider px-5 py-3">Content Preview</th>}

                        <th className="text-right text-xs font-bold text-slate-500 uppercase tracking-wider px-5 py-3 w-40">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {paginatedItems.map((item: any, idx) => (
                        <tr key={item.id} className="hover:bg-slate-50/50 transition-colors group">
                          <td className="px-5 py-3.5 text-sm text-slate-400 font-medium tabular-nums">{(safeClientPage - 1) * ITEMS_PER_PAGE + idx + 1}</td>

                          {/* Name - clickable */}
                          <td className="px-5 py-3.5">
                            {canDrill ? (
                              <button
                                onClick={() => drillDown(item)}
                                className="font-bold text-slate-800 hover:text-[#594fb6] transition-colors text-sm flex items-center gap-1.5"
                              >
                                {item.name || item.topic_name || item.title}
                                <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
                              </button>
                            ) : (
                              <span className="font-bold text-slate-800 text-sm">{item.title || item.name}</span>
                            )}
                          </td>

                          {/* Level-specific columns */}
                          {level === "course" && (
                            <td className="px-5 py-3.5 text-sm">
                              {item.code ? <Badge variant="secondary" className="rounded-lg px-2 py-0.5 text-xs font-bold">{item.code}</Badge> : <span className="text-slate-300">-</span>}
                            </td>
                          )}
                          {level === "course" && (
                            <td className="px-5 py-3.5 text-sm text-slate-500 tabular-nums">{item.credit_hours != null ? `${item.credit_hours}h` : <span className="text-slate-300">-</span>}</td>
                          )}
                          {level === "course" && (
                            <td className="px-5 py-3.5">
                              {item.is_active === false ? (
                                <Badge variant="outline" className="text-[10px] px-2 py-0.5 text-red-500 border-red-200">Inactive</Badge>
                              ) : (
                                <Badge variant="outline" className="text-[10px] px-2 py-0.5 text-emerald-600 border-emerald-200">Active</Badge>
                              )}
                            </td>
                          )}
                          {level === "chapter" && (
                            <td className="px-5 py-3.5 text-sm text-slate-500 tabular-nums font-medium">{item.order_index != null ? item.order_index : <span className="text-slate-300">-</span>}</td>
                          )}
                          {level === "chapter" && (
                            <td className="px-5 py-3.5 text-sm text-slate-500 max-w-xs truncate">{item.description || <span className="text-slate-300">-</span>}</td>
                          )}
                          {level === "topic" && (
                            <td className="px-5 py-3.5">
                              {(item.difficulty || item.difficulty_level) ? (
                                <Badge
                                  variant="secondary"
                                  className={`rounded-lg text-[10px] px-2 py-0.5 font-bold ${
                                    (item.difficulty || item.difficulty_level) === "easy" || (item.difficulty || item.difficulty_level) === "beginner"
                                      ? "bg-emerald-50 text-emerald-700"
                                      : (item.difficulty || item.difficulty_level) === "medium" || (item.difficulty || item.difficulty_level) === "intermediate"
                                      ? "bg-amber-50 text-amber-700"
                                      : "bg-red-50 text-red-700"
                                  }`}
                                >
                                  {item.difficulty || item.difficulty_level}
                                </Badge>
                              ) : <span className="text-slate-300">-</span>}
                            </td>
                          )}
                          {level === "topic" && (
                            <td className="px-5 py-3.5 text-sm text-slate-500 max-w-xs truncate">{item.description || <span className="text-slate-300">-</span>}</td>
                          )}
                          {level === "subtopic" && (
                            <td className="px-5 py-3.5 text-sm text-slate-500 max-w-sm truncate">{item.content || <span className="text-slate-300">-</span>}</td>
                          )}

                          {/* Actions */}
                          <td className="px-5 py-3.5">
                            <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => openEdit(item)}
                                className="h-8 w-8 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDelete(item)}
                                className="h-8 w-8 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Footer */}
                <div className="border-t border-slate-100 bg-slate-50/30 px-5 py-2.5">
                  <p className="text-xs font-medium text-slate-400">
                    {filteredItems.length} {filteredItems.length === 1 ? "item" : "items"}
                    {search && items.length !== filteredItems.length && ` of ${items.length} total`}
                    {total > 0 && !search && ` (${total} total)`}
                  </p>
                </div>

                {/* Pagination */}
                {filteredItems.length > ITEMS_PER_PAGE && (
                  <div className="border-t border-slate-100 px-5 py-3">
                    <Pagination
                      currentPage={safeClientPage}
                      totalPages={totalPages}
                      onPageChange={setClientPage}
                      totalItems={filteredItems.length}
                      pageSize={ITEMS_PER_PAGE}
                    />
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Create/Edit Dialog */}
      <Dialog open={dialog.open} onOpenChange={(open) => !open && setDialog({ open: false, mode: "create", level: "department" })}>
        <DialogContent className="sm:max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-black">
              {dialog.mode === "create" ? `Create ${LEVEL_META[level].label}` : `Edit ${LEVEL_META[level].label}`}
            </DialogTitle>
            <DialogDescription className="sr-only">{dialog.mode === "create" ? "Fill in the details to create a new item" : "Update the details of this item"}</DialogDescription>
            {parentName && <p className="text-sm text-slate-400 font-medium">Under: {parentName}</p>}
          </DialogHeader>

          <div className="space-y-4 py-4">
            {level === "course" && (
              <>
                <div className="space-y-2">
                  <Label className="font-bold text-slate-700">Course Name *</Label>
                  <Input value={form.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-11 rounded-xl border-slate-200" placeholder="e.g. Introduction to Computer Science" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="font-bold text-slate-700">Code</Label>
                    <Input value={form.code || ""} onChange={(e) => setForm({ ...form, code: e.target.value })} className="h-11 rounded-xl border-slate-200" placeholder="e.g. CS101" />
                  </div>
                  <div className="space-y-2">
                    <Label className="font-bold text-slate-700">Credit Hours</Label>
                    <Input type="number" value={form.credit_hours || ""} onChange={(e) => setForm({ ...form, credit_hours: Number(e.target.value) })} className="h-11 rounded-xl border-slate-200" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="font-bold text-slate-700">Description</Label>
                  <Textarea value={form.description || ""} onChange={(e) => setForm({ ...form, description: e.target.value })} className="rounded-xl border-slate-200 resize-none" rows={3} />
                </div>
              </>
            )}
            {level === "chapter" && (
              <>
                <div className="space-y-2">
                  <Label className="font-bold text-slate-700">Chapter Name *</Label>
                  <Input value={form.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-11 rounded-xl border-slate-200" placeholder="e.g. Data Types & Variables" />
                </div>
                <div className="space-y-2">
                  <Label className="font-bold text-slate-700">Order Index</Label>
                  <Input type="number" value={form.order_index ?? ""} onChange={(e) => setForm({ ...form, order_index: Number(e.target.value) })} className="h-11 rounded-xl border-slate-200" placeholder="0" />
                </div>
                <div className="space-y-2">
                  <Label className="font-bold text-slate-700">Description</Label>
                  <Textarea value={form.description || ""} onChange={(e) => setForm({ ...form, description: e.target.value })} className="rounded-xl border-slate-200 resize-none" rows={3} />
                </div>
              </>
            )}
            {level === "topic" && (
              <>
                <div className="space-y-2">
                  <Label className="font-bold text-slate-700">Topic Name *</Label>
                  <Input value={form.name || form.topic_name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-11 rounded-xl border-slate-200" placeholder="e.g. Primitive Data Types" />
                </div>
                <div className="space-y-2">
                  <Label className="font-bold text-slate-700">Description</Label>
                  <Textarea value={form.description || ""} onChange={(e) => setForm({ ...form, description: e.target.value })} className="rounded-xl border-slate-200 resize-none" rows={3} />
                </div>
              </>
            )}
            {level === "subtopic" && (
              <>
                <div className="space-y-2">
                  <Label className="font-bold text-slate-700">Subtopic Title *</Label>
                  <Input value={form.title || form.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value, title: e.target.value })} className="h-11 rounded-xl border-slate-200" placeholder="e.g. Integer Types in Java" />
                </div>
                <div className="space-y-2">
                  <Label className="font-bold text-slate-700">Content</Label>
                  <Textarea value={form.content || ""} onChange={(e) => setForm({ ...form, content: e.target.value })} className="rounded-xl border-slate-200 resize-none" rows={4} />
                </div>
              </>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog({ open: false, mode: "create", level: "department" })} className="rounded-xl font-bold">
              Cancel
            </Button>
            <Button onClick={handleSave} className="rounded-xl bg-[#594fb6] hover:bg-[#483f9a] font-bold shadow-lg shadow-purple-100">
              {dialog.mode === "create" ? "Create" : "Save"}
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
