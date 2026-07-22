"use client";

<<<<<<< HEAD
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Button } from "@/components/ui/button";
=======
import React, { useState, useEffect, useCallback } from "react";
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
<<<<<<< HEAD
=======
import { Button } from "@/components/ui/button";
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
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
<<<<<<< HEAD
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { BrainCircuit, Layers, Eye } from "lucide-react";
import { blueprintApi, departmentApi, type Blueprint } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";

interface Department {
  id: number;
  name: string;
}

export default function AdminBlueprintsPage() {
  const router = useRouter();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<number | null>(null);
  const [blueprints, setBlueprints] = useState<Blueprint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const [selectedBlueprint, setSelectedBlueprint] = useState<Blueprint | null>(null);

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    is_active: true,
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
      setDepartments(extractArray(res));
    } catch (err) {
      console.error("Failed to load departments:", err);
    }
  };

  const loadBlueprints = async (departmentId: number, query = "") => {
    try {
      setLoading(true);
      setError(null);
      const res = await blueprintApi.getByDepartment(departmentId);
      const extractArray = (res: any) => {
        if (!res) return [];
        if (Array.isArray(res)) return res;
        if (res.data && Array.isArray(res.data)) return res.data;
        if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
        return [];
      };
      let list = extractArray(res);

      if (query) {
        const q = query.toLowerCase();
        list = list.filter((b: Blueprint) =>
          (b.name || "").toLowerCase().includes(q)
        );
      }

      setBlueprints(list);
      setPagination({ page: 1, limit: PAGE_SIZE, total: list.length, totalPages: Math.ceil(list.length / PAGE_SIZE) });
    } catch (err: any) {
      console.error("Failed to load blueprints:", err);
      setError("Failed to load blueprints. Please check your connection or try again.");
      toast.error("Failed to load blueprints.");
    } finally {
      setLoading(false);
    }
  };

  const handleDepartmentChange = (deptId: string) => {
    const id = parseInt(deptId);
    setSelectedDepartmentId(id);
    setSearchQuery("");
    loadBlueprints(id);
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    if (selectedDepartmentId) loadBlueprints(selectedDepartmentId, query);
  };

  const handlePageChange = (newPage: number) => {
    setPagination((prev) => ({ ...prev, page: newPage }));
  };

  const paginatedBlueprints = blueprints.slice(
    (pagination.page - 1) * pagination.limit,
    pagination.page * pagination.limit
  );

  const handleCreate = async () => {
    if (!formData.name.trim()) {
      toast.error("Blueprint name is required");
      return;
    }
    if (!selectedDepartmentId) {
      toast.error("Please select a department");
      return;
    }
    try {
      setIsSubmitting(true);
      await blueprintApi.create({
        department_id: selectedDepartmentId,
        name: formData.name,
        description: formData.description || undefined,
        is_active: formData.is_active,
      });
      toast.success("Blueprint created successfully");
      setIsCreateOpen(false);
      resetForm();
      loadBlueprints(selectedDepartmentId);
    } catch (error: any) {
      if (error.status === 405) {
        toast.error("Create failed: The API endpoint doesn't support POST requests.");
      } else if (error.status === 403) {
        toast.error("Create failed: You don't have permission to create blueprints.");
      } else {
        toast.error(error.message || "Failed to create blueprint");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = async () => {
    if (!selectedBlueprint) return;
    if (!formData.name.trim()) {
      toast.error("Blueprint name is required");
      return;
    }
    try {
      setIsSubmitting(true);
      await blueprintApi.update(selectedBlueprint.id, {
        name: formData.name,
        description: formData.description || undefined,
        is_active: formData.is_active,
      });
      toast.success("Blueprint updated successfully");
      setIsEditOpen(false);
      resetForm();
      if (selectedDepartmentId) loadBlueprints(selectedDepartmentId);
    } catch (error: any) {
      if (error.status === 405) {
        toast.error("Update failed: The API endpoint doesn't support PUT requests.");
      } else if (error.status === 403) {
        toast.error("Update failed: You don't have permission to update blueprints.");
      } else {
        toast.error(error.message || "Failed to update blueprint");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedBlueprint) return;
    try {
      setIsSubmitting(true);
      await blueprintApi.delete(selectedBlueprint.id);
      toast.success("Blueprint deleted successfully");
      setIsDeleteOpen(false);
      if (selectedDepartmentId) loadBlueprints(selectedDepartmentId);
    } catch (error: any) {
      if (error.status === 405) {
        toast.error("Delete failed: The API endpoint doesn't support DELETE requests.");
      } else if (error.status === 403) {
        toast.error("Delete failed: You don't have permission to delete blueprints.");
      } else if (error.status === 409) {
        toast.error("Delete failed: This blueprint has linked questions and cannot be deleted.");
      } else {
        toast.error(error.message || "Failed to delete blueprint");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({ name: "", description: "", is_active: true });
    setSelectedBlueprint(null);
  };

  const openCreateDialog = () => {
    resetForm();
    setIsCreateOpen(true);
  };

  const openEditDialog = (blueprint: Blueprint) => {
    setSelectedBlueprint(blueprint);
    setFormData({
      name: blueprint.name || "",
      description: blueprint.description || "",
      is_active: blueprint.is_active,
    });
    setIsEditOpen(true);
  };

  const openDeleteDialog = (blueprint: Blueprint) => {
    setSelectedBlueprint(blueprint);
    setIsDeleteOpen(true);
  };

  const columns: Column<Blueprint>[] = [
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
          <BrainCircuit className="h-4 w-4 text-purple-500 shrink-0" />
          <span className="font-medium text-slate-900">{safeRender(item.name)}</span>
        </div>
      ),
    },
    {
      key: "areas_count",
      header: "Areas",
      render: (item) => (
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-orange-500" />
          <span className="font-semibold text-slate-900">{item.areas?.length ?? 0}</span>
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
        title="Blueprints"
        description="Manage exam blueprint frameworks by department."
        data={paginatedBlueprints}
        columns={columns}
        loading={loading}
        error={!selectedDepartmentId ? null : error}
        pagination={pagination}
        onPageChange={handlePageChange}
        onRetry={() => selectedDepartmentId && loadBlueprints(selectedDepartmentId)}
        onSearch={handleSearch}
        onView={(item) => router.push(`/admin/blueprints/${item.id}`)}
        onAdd={selectedDepartmentId ? openCreateDialog : undefined}
        addLabel="Create Blueprint"
        emptyMessage={
          selectedDepartmentId
            ? "No blueprints found for this department. Create one to get started."
            : "Select a department above to view its blueprints."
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
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Create Blueprint</DialogTitle>
            <DialogDescription>
              Add a new exam blueprint for the selected department.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="create-name">Name <span className="text-destructive">*</span></Label>
              <Input
                id="create-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Computer Science Comprehensive Exam"
              />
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
            <div className="flex items-center gap-3">
              <Switch
                id="create-active"
                checked={formData.is_active}
                onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
              />
              <Label htmlFor="create-active">Active</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={isSubmitting}>
              {isSubmitting ? "Creating..." : "Create Blueprint"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Edit Blueprint</DialogTitle>
            <DialogDescription>
              Update the details of the selected blueprint.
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
            <div className="flex items-center gap-3">
              <Switch
                id="edit-active"
                checked={formData.is_active}
                onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
              />
              <Label htmlFor="edit-active">Active</Label>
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
            <DialogTitle className="text-destructive">Delete Blueprint</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete the blueprint <strong>{safeRender(selectedBlueprint?.name)}</strong>?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isSubmitting}>
              {isSubmitting ? "Deleting..." : "Delete Blueprint"}
            </Button>
          </DialogFooter>
=======
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import {
  Layers,
  Plus,
  Pencil,
  Trash2,
  ChevronRight,
  ChevronDown,
  BarChart3,
  BookOpen,
  Target,
  ArrowLeft,
  FileText,
} from "lucide-react";
import {
  blueprintApi,
  departmentApi,
  courseApi,
  type Blueprint,
  type BlueprintTheme,
  type BlueprintCourse,
  type BlueprintCoverage,
} from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";

interface Department { id: number; name: string; }

export default function AdminBlueprintsPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedDeptId, setSelectedDeptId] = useState<number | null>(null);
  const [blueprints, setBlueprints] = useState<Blueprint[]>([]);
  const [loading, setLoading] = useState(false);
  const [expandedBlueprint, setExpandedBlueprint] = useState<number | null>(null);
  const [expandedTheme, setExpandedTheme] = useState<number | null>(null);

  const [isCreateBpOpen, setIsCreateBpOpen] = useState(false);
  const [isEditBpOpen, setIsEditBpOpen] = useState(false);
  const [isDeleteBpOpen, setIsDeleteBpOpen] = useState(false);
  const [selectedBp, setSelectedBp] = useState<Blueprint | null>(null);

  const [isCreateThemeOpen, setIsCreateThemeOpen] = useState(false);
  const [isEditThemeOpen, setIsEditThemeOpen] = useState(false);
  const [isDeleteThemeOpen, setIsDeleteThemeOpen] = useState(false);
  const [selectedTheme, setSelectedTheme] = useState<BlueprintTheme | null>(null);

  const [isCreateCourseOpen, setIsCreateCourseOpen] = useState(false);
  const [isEditCourseOpen, setIsEditCourseOpen] = useState(false);
  const [isDeleteCourseOpen, setIsDeleteCourseOpen] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<BlueprintCourse | null>(null);

  const [isDistOpen, setIsDistOpen] = useState(false);
  const [isObjectivesOpen, setIsObjectivesOpen] = useState(false);

  const [bpForm, setBpForm] = useState({ academic_year_ec: "", published_date: "", compiled_by: "" });
  const [themeForm, setThemeForm] = useState({ name: "", theme_share_percentage: "" });
  const [courseForm, setCourseForm] = useState({ course_id: "", weight_percentage: "", credit_hours: "3" });
  const [distForm, setDistForm] = useState({ cognitive_items: "", attitude_items: "", psychomotor_items: "" });
  const [objectivesForm, setObjectivesForm] = useState({ general_objective: "", specific_objectives: "" });
  const [structuredObjectives, setStructuredObjectives] = useState<{content: string; outcome: string; share: number}[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [courses, setCourses] = useState<{ id: number; name: string; code?: string }[]>([]);

  useEffect(() => {
    departmentApi.getAll().then((res: any) => {
      const data = (res as any).data ?? res;
      setDepartments(Array.isArray(data) ? data : []);
    }).catch(() => toast.error("Failed to load departments"));
  }, []);

  const loadBlueprints = useCallback(() => {
    if (!selectedDeptId) return;
    setLoading(true);
    blueprintApi.tree(selectedDeptId).then((res) => {
      const data = (res as any).data ?? res;
      setBlueprints(Array.isArray(data) ? data : []);
    }).catch(() => toast.error("Failed to load blueprints"))
      .finally(() => setLoading(false));
  }, [selectedDeptId]);

  useEffect(() => { loadBlueprints(); }, [loadBlueprints]);

  useEffect(() => {
    if (selectedDeptId) {
      courseApi.getByDepartment(selectedDeptId).then((res: any) => {
        const data = res?.data ?? res;
        setCourses(Array.isArray(data) ? data : []);
      }).catch(() => {});
    }
  }, [selectedDeptId]);

  // Blueprint CRUD
  const handleCreateBp = async () => {
    if (!selectedDeptId || !bpForm.academic_year_ec) return;
    setSubmitting(true);
    try {
      await blueprintApi.create({ department_id: selectedDeptId, ...bpForm });
      toast.success("Blueprint created");
      setIsCreateBpOpen(false);
      setBpForm({ academic_year_ec: "", published_date: "", compiled_by: "" });
      loadBlueprints();
    } catch { toast.error("Failed to create blueprint"); }
    setSubmitting(false);
  };

  const handleEditBp = async () => {
    if (!selectedBp) return;
    setSubmitting(true);
    try {
      await blueprintApi.update(selectedBp.id, bpForm);
      toast.success("Blueprint updated");
      setIsEditBpOpen(false);
      loadBlueprints();
    } catch { toast.error("Failed to update blueprint"); }
    setSubmitting(false);
  };

  const handleDeleteBp = async () => {
    if (!selectedBp) return;
    setSubmitting(true);
    try {
      await blueprintApi.delete(selectedBp.id);
      toast.success("Blueprint deleted");
      setIsDeleteBpOpen(false);
      setExpandedBlueprint(null);
      loadBlueprints();
    } catch { toast.error("Failed to delete blueprint"); }
    setSubmitting(false);
  };

  // Theme CRUD
  const handleCreateTheme = async () => {
    if (!selectedBp || !themeForm.name || !themeForm.theme_share_percentage) return;
    setSubmitting(true);
    try {
      await blueprintApi.createTheme({ blueprint_id: selectedBp.id, name: themeForm.name, theme_share_percentage: Number(themeForm.theme_share_percentage) });
      toast.success("Theme created");
      setIsCreateThemeOpen(false);
      setThemeForm({ name: "", theme_share_percentage: "" });
      loadBlueprints();
    } catch { toast.error("Failed to create theme"); }
    setSubmitting(false);
  };

  const handleEditTheme = async () => {
    if (!selectedTheme) return;
    setSubmitting(true);
    try {
      await blueprintApi.updateTheme(selectedTheme.id, { name: themeForm.name, theme_share_percentage: Number(themeForm.theme_share_percentage) });
      toast.success("Theme updated");
      setIsEditThemeOpen(false);
      loadBlueprints();
    } catch { toast.error("Failed to update theme"); }
    setSubmitting(false);
  };

  const handleDeleteTheme = async () => {
    if (!selectedTheme) return;
    setSubmitting(true);
    try {
      await blueprintApi.deleteTheme(selectedTheme.id);
      toast.success("Theme deleted");
      setIsDeleteThemeOpen(false);
      setExpandedTheme(null);
      loadBlueprints();
    } catch { toast.error("Failed to delete theme"); }
    setSubmitting(false);
  };

  // Course CRUD
  const handleCreateCourse = async () => {
    if (!selectedTheme || !courseForm.course_id || !courseForm.weight_percentage) return;
    setSubmitting(true);
    try {
      await blueprintApi.createCourse({
        blueprint_theme_id: selectedTheme.id,
        course_id: Number(courseForm.course_id),
        weight_percentage: Number(courseForm.weight_percentage),
        credit_hours: Number(courseForm.credit_hours) || 3,
      });
      toast.success("Course added");
      setIsCreateCourseOpen(false);
      setCourseForm({ course_id: "", weight_percentage: "", credit_hours: "3" });
      loadBlueprints();
    } catch { toast.error("Failed to add course"); }
    setSubmitting(false);
  };

  const handleEditCourse = async () => {
    if (!selectedCourse) return;
    setSubmitting(true);
    try {
      await blueprintApi.updateCourse(selectedCourse.id, {
        course_id: Number(courseForm.course_id),
        weight_percentage: Number(courseForm.weight_percentage),
        credit_hours: Number(courseForm.credit_hours) || 3,
      });
      toast.success("Course updated");
      setIsEditCourseOpen(false);
      loadBlueprints();
    } catch { toast.error("Failed to update course"); }
    setSubmitting(false);
  };

  const handleDeleteCourse = async () => {
    if (!selectedCourse) return;
    setSubmitting(true);
    try {
      await blueprintApi.deleteCourse(selectedCourse.id);
      toast.success("Course removed");
      setIsDeleteCourseOpen(false);
      loadBlueprints();
    } catch { toast.error("Failed to remove course"); }
    setSubmitting(false);
  };

  // Item Distribution
  const handleSaveDist = async () => {
    if (!selectedCourse) return;
    const cog = Number(distForm.cognitive_items) || 0;
    const att = Number(distForm.attitude_items) || 0;
    const psy = Number(distForm.psychomotor_items) || 0;
    setSubmitting(true);
    try {
      await blueprintApi.upsertItemDistribution(selectedCourse.id, {
        cognitive_items: cog, attitude_items: att, psychomotor_items: psy, total_items: cog + att + psy,
      });
      toast.success("Item distribution saved");
      setIsDistOpen(false);
      loadBlueprints();
    } catch { toast.error("Failed to save distribution"); }
    setSubmitting(false);
  };

  // Objectives
  const handleSaveObjectives = async () => {
    if (!selectedCourse) return;
    setSubmitting(true);
    try {
      const specificArr = objectivesForm.specific_objectives
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      await blueprintApi.updateCourse(selectedCourse.id, {
        general_objective: objectivesForm.general_objective,
        specific_objectives: specificArr,
      } as any);
      toast.success("Objectives saved");
      setIsObjectivesOpen(false);
      loadBlueprints();
    } catch { toast.error("Failed to save objectives"); }
    setSubmitting(false);
  };

  // Helpers
  const themeTotal = (bp: Blueprint) =>
    bp.themes?.reduce((sum, t) => sum + (Number(t.theme_share_percentage) || 0), 0) ?? 0;

  const themeCredits = (theme: BlueprintTheme) =>
    theme.courses?.reduce((sum, c) => sum + (c.credit_hours || 3), 0) ?? 0;

  const themeItems = (theme: BlueprintTheme) =>
    theme.courses?.reduce((sum, c) => sum + (c.item_distribution?.total_items || 0), 0) ?? 0;

  const themeCog = (theme: BlueprintTheme) =>
    theme.courses?.reduce((sum, c) => sum + (c.item_distribution?.cognitive_items || 0), 0) ?? 0;

  const themeAtt = (theme: BlueprintTheme) =>
    theme.courses?.reduce((sum, c) => sum + (c.item_distribution?.attitude_items || 0), 0) ?? 0;

  const themePsy = (theme: BlueprintTheme) =>
    theme.courses?.reduce((sum, c) => sum + (c.item_distribution?.psychomotor_items || 0), 0) ?? 0;

  const grandTotalItems = (bp: Blueprint) =>
    bp.themes?.reduce((sum, t) => sum + themeItems(t), 0) ?? 0;

  const grandTotalCog = (bp: Blueprint) =>
    bp.themes?.reduce((sum, t) => sum + themeCog(t), 0) ?? 0;

  const grandTotalAtt = (bp: Blueprint) =>
    bp.themes?.reduce((sum, t) => sum + themeAtt(t), 0) ?? 0;

  const grandTotalPsy = (bp: Blueprint) =>
    bp.themes?.reduce((sum, t) => sum + themePsy(t), 0) ?? 0;

  if (!selectedDeptId) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Exam Blueprints</h1>
          <p className="text-slate-500 mt-1">Select a department to manage its exam blueprints.</p>
        </div>
        <Card>
          <CardContent className="p-6">
            <Label>Department</Label>
            <Select onValueChange={(v) => setSelectedDeptId(Number(v))}>
              <SelectTrigger className="mt-1"><SelectValue placeholder="Select department" /></SelectTrigger>
              <SelectContent>
                {departments.map((d) => (<SelectItem key={d.id} value={String(d.id)}>{safeRender(d.name)}</SelectItem>))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      </div>
    );
  }

  const deptName = departments.find((d) => d.id === selectedDeptId)?.name ?? "";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => { setSelectedDeptId(null); setBlueprints([]); }}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Exam Blueprints</h1>
            <p className="text-slate-500 mt-1">{deptName}</p>
          </div>
        </div>
        <Button onClick={() => { setBpForm({ academic_year_ec: "", published_date: "", compiled_by: "" }); setIsCreateBpOpen(true); }}>
          <Plus className="h-4 w-4 mr-2" /> New Blueprint
        </Button>
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-500">Loading...</div>
      ) : blueprints.length === 0 ? (
        <Card><CardContent className="p-12 text-center text-slate-500">No blueprints yet.</CardContent></Card>
      ) : (
        blueprints.map((bp) => {
          const isExpanded = expandedBlueprint === bp.id;
          const tTotal = themeTotal(bp);
          return (
            <Card key={bp.id}>
              <div className="flex items-center justify-between px-6 py-4 cursor-pointer hover:bg-slate-50" onClick={() => setExpandedBlueprint(isExpanded ? null : bp.id)}>
                <div className="flex items-center gap-3">
                  {isExpanded ? <ChevronDown className="h-5 w-5 text-slate-400" /> : <ChevronRight className="h-5 w-5 text-slate-400" />}
                  <Layers className="h-5 w-5 text-blue-600" />
                  <div>
                    <span className="font-semibold text-slate-900">{safeRender(bp.academic_year_ec)}</span>
                    {bp.published_date && <span className="text-slate-400 ml-2 text-sm">— {bp.published_date}</span>}
                    {bp.compiled_by && <span className="text-slate-400 ml-2 text-xs">by {bp.compiled_by}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={Math.abs(tTotal - 100) < 0.5 ? "default" : "destructive"} className="text-xs">{tTotal.toFixed(0)}%</Badge>
                  <Badge variant="outline" className="text-xs">{grandTotalItems(bp)} items</Badge>
                  <button onClick={(e) => { e.stopPropagation(); setBpForm({ academic_year_ec: bp.academic_year_ec, published_date: bp.published_date || "", compiled_by: bp.compiled_by || "" }); setSelectedBp(bp); setIsEditBpOpen(true); }} className="p-1 hover:bg-slate-100 rounded"><Pencil className="h-4 w-4 text-slate-500" /></button>
                  <button onClick={(e) => { e.stopPropagation(); setSelectedBp(bp); setIsDeleteBpOpen(true); }} className="p-1 hover:bg-red-50 rounded"><Trash2 className="h-4 w-4 text-red-500" /></button>
                </div>
              </div>

              {isExpanded && (
                <div className="border-t">
                  <div className="px-6 py-3 flex items-center justify-between bg-slate-50">
                    <span className="font-medium text-slate-700">Themes</span>
                    <Button size="sm" variant="outline" onClick={() => { setThemeForm({ name: "", theme_share_percentage: "" }); setSelectedBp(bp); setIsCreateThemeOpen(true); }}>
                      <Plus className="h-3 w-3 mr-1" /> Add Theme
                    </Button>
                  </div>

                  {(bp.themes ?? []).length === 0 ? (
                    <p className="px-6 py-4 text-sm text-slate-400">No themes yet.</p>
                  ) : (
                    <div className="divide-y">
                      {(bp.themes ?? []).map((theme) => {
                        const isThemeExpanded = expandedTheme === theme.id;
                        const tCred = themeCredits(theme);
                        return (
                          <div key={theme.id}>
                            <div className="flex items-center justify-between px-6 py-3 cursor-pointer hover:bg-slate-50/50" onClick={() => setExpandedTheme(isThemeExpanded ? null : theme.id)}>
                              <div className="flex items-center gap-2">
                                {isThemeExpanded ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronRight className="h-4 w-4 text-slate-400" />}
                                <Target className="h-4 w-4 text-green-600" />
                                <span className="font-medium text-slate-800">{safeRender(theme.name)}</span>
                                <Badge variant="secondary" className="text-xs">{Number(theme.theme_share_percentage)}% share</Badge>
                                <Badge variant="outline" className="text-xs">{tCred} credits</Badge>
                                <Badge variant="outline" className="text-xs">{themeItems(theme)} items</Badge>
                              </div>
                              <div className="flex items-center gap-1">
                                <button onClick={(e) => { e.stopPropagation(); setSelectedTheme(theme); setThemeForm({ name: theme.name, theme_share_percentage: String(theme.theme_share_percentage) }); setIsEditThemeOpen(true); }} className="p-1 hover:bg-slate-100 rounded"><Pencil className="h-3 w-3 text-slate-500" /></button>
                                <button onClick={(e) => { e.stopPropagation(); setSelectedTheme(theme); setIsDeleteThemeOpen(true); }} className="p-1 hover:bg-red-50 rounded"><Trash2 className="h-3 w-3 text-red-500" /></button>
                              </div>
                            </div>

                            {isThemeExpanded && (
                              <div className="px-6 pb-4">
                                <div className="flex items-center justify-between mb-2">
                                  <span className="text-sm font-medium text-slate-600">Courses</span>
                                  <Button size="sm" variant="ghost" onClick={() => { setCourseForm({ course_id: "", weight_percentage: "", credit_hours: "3" }); setSelectedTheme(theme); setIsCreateCourseOpen(true); }}>
                                    <Plus className="h-3 w-3 mr-1" /> Add Course
                                  </Button>
                                </div>

                                {(theme.courses ?? []).length === 0 ? (
                                  <p className="text-xs text-slate-400">No courses.</p>
                                ) : (
                                  <div className="border rounded-lg overflow-hidden">
                                    <table className="w-full text-sm">
                                      <thead className="bg-slate-100 text-slate-600">
                                        <tr>
                                          <th className="text-left px-3 py-2 font-medium">Course Name</th>
                                          <th className="text-center px-2 py-2 font-medium w-16">Cr.Hr</th>
                                          <th className="text-center px-2 py-2 font-medium w-20">Prop.</th>
                                          <th className="text-center px-2 py-2 font-medium w-16">Total</th>
                                          <th className="text-center px-2 py-2 font-medium w-16">Cog.</th>
                                          <th className="text-center px-2 py-2 font-medium w-16">Att.</th>
                                          <th className="text-center px-2 py-2 font-medium w-16">Psy.</th>
                                          <th className="text-center px-2 py-2 font-medium w-24">Actions</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y">
                                        {(theme.courses ?? []).map((bc) => {
                                          const dist = bc.item_distribution;
                                          const proportion = tCred > 0 ? ((bc.credit_hours || 3) / tCred) : 0;
                                          return (
                                            <tr key={bc.id} className="hover:bg-slate-50">
                                              <td className="px-3 py-2">
                                                <div className="flex items-center gap-1.5">
                                                  <BookOpen className="h-3 w-3 text-purple-500 shrink-0" />
                                                  <span>{safeRender(bc.course?.name ?? `Course #${bc.course_id}`)}</span>
                                                </div>
                                                {bc.general_objective && (
                                                  <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">{bc.general_objective}</p>
                                                )}
                                              </td>
                                              <td className="text-center px-2 py-2">{bc.credit_hours || 3}</td>
                                              <td className="text-center px-2 py-2 text-slate-500">{proportion.toFixed(2)}</td>
                                              <td className="text-center px-2 py-2 font-medium">{dist?.total_items ?? 0}</td>
                                              <td className="text-center px-2 py-2">{dist?.cognitive_items ?? 0}</td>
                                              <td className="text-center px-2 py-2">{dist?.attitude_items ?? 0}</td>
                                              <td className="text-center px-2 py-2">{dist?.psychomotor_items ?? 0}</td>
                                              <td className="text-center px-2 py-2">
                                                <div className="flex items-center justify-center gap-1">
                                                  <button onClick={() => { setSelectedCourse(bc); setDistForm({ cognitive_items: String(dist?.cognitive_items ?? ""), attitude_items: String(dist?.attitude_items ?? ""), psychomotor_items: String(dist?.psychomotor_items ?? "") }); setIsDistOpen(true); }} className="p-1 hover:bg-blue-50 rounded" title="Item Distribution">
                                                    <BarChart3 className="h-3 w-3 text-blue-500" />
                                                  </button>
                                                  <button onClick={() => { setSelectedCourse(bc); const so = bc.specific_objectives || []; const hasStructured = so.length > 0 && typeof so[0] === 'object'; setStructuredObjectives(hasStructured ? so as any : []); setObjectivesForm({ general_objective: bc.general_objective || "", specific_objectives: hasStructured ? (so as any[]).map((s: any) => s.content + ' | ' + s.outcome + ' | ' + s.share + '%').join("\n") : so.join("\n") }); setIsObjectivesOpen(true); }} className="p-1 hover:bg-green-50 rounded" title="Objectives">
                                                    <FileText className="h-3 w-3 text-green-500" />
                                                  </button>
                                                  <button onClick={() => { setSelectedCourse(bc); setCourseForm({ course_id: String(bc.course_id), weight_percentage: String(bc.weight_percentage), credit_hours: String(bc.credit_hours || 3) }); setSelectedTheme(theme); setIsEditCourseOpen(true); }} className="p-1 hover:bg-slate-100 rounded"><Pencil className="h-3 w-3 text-slate-500" /></button>
                                                  <button onClick={() => { setSelectedCourse(bc); setIsDeleteCourseOpen(true); }} className="p-1 hover:bg-red-50 rounded"><Trash2 className="h-3 w-3 text-red-500" /></button>
                                                </div>
                                              </td>
                                            </tr>
                                          );
                                        })}
                                      </tbody>
                                      <tfoot className="bg-slate-100 font-medium">
                                        <tr>
                                          <td className="px-3 py-2">Theme Total</td>
                                          <td className="text-center px-2 py-2">{tCred}</td>
                                          <td className="text-center px-2 py-2">{Number(theme.theme_share_percentage)}%</td>
                                          <td className="text-center px-2 py-2">{themeItems(theme)}</td>
                                          <td className="text-center px-2 py-2">{themeCog(theme)}</td>
                                          <td className="text-center px-2 py-2">{themeAtt(theme)}</td>
                                          <td className="text-center px-2 py-2">{themePsy(theme)}</td>
                                          <td></td>
                                        </tr>
                                      </tfoot>
                                    </table>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {/* Grand total row */}
                      <div className="px-6 py-3 bg-blue-50">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-semibold text-blue-800">Blueprint Total</span>
                          <div className="flex items-center gap-4 text-blue-700">
                            <span>{tTotal.toFixed(0)}% theme weight</span>
                            <span className="font-semibold">{grandTotalItems(bp)} items</span>
                            <span>Cog: {grandTotalCog(bp)}</span>
                            <span>Att: {grandTotalAtt(bp)}</span>
                            <span>Psy: {grandTotalPsy(bp)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </Card>
          );
        })
      )}

      {/* Create Blueprint */}
      <Dialog open={isCreateBpOpen} onOpenChange={setIsCreateBpOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Create Blueprint</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Academic Year (E.C.) *</Label><Input value={bpForm.academic_year_ec} onChange={(e) => setBpForm({ ...bpForm, academic_year_ec: e.target.value })} placeholder="e.g. 2018 E.C." /></div>
            <div><Label>Published Date</Label><Input value={bpForm.published_date} onChange={(e) => setBpForm({ ...bpForm, published_date: e.target.value })} placeholder="e.g. January, 2026" /></div>
            <div><Label>Compiled By</Label><Input value={bpForm.compiled_by} onChange={(e) => setBpForm({ ...bpForm, compiled_by: e.target.value })} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setIsCreateBpOpen(false)}>Cancel</Button><Button onClick={handleCreateBp} disabled={submitting}>{submitting ? "Creating..." : "Create"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Blueprint */}
      <Dialog open={isEditBpOpen} onOpenChange={setIsEditBpOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Blueprint</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Academic Year (E.C.)</Label><Input value={bpForm.academic_year_ec} onChange={(e) => setBpForm({ ...bpForm, academic_year_ec: e.target.value })} /></div>
            <div><Label>Published Date</Label><Input value={bpForm.published_date} onChange={(e) => setBpForm({ ...bpForm, published_date: e.target.value })} /></div>
            <div><Label>Compiled By</Label><Input value={bpForm.compiled_by} onChange={(e) => setBpForm({ ...bpForm, compiled_by: e.target.value })} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setIsEditBpOpen(false)}>Cancel</Button><Button onClick={handleEditBp} disabled={submitting}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Blueprint */}
      <Dialog open={isDeleteBpOpen} onOpenChange={setIsDeleteBpOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete Blueprint</DialogTitle><DialogDescription>This will delete all themes, courses, and data under this blueprint.</DialogDescription></DialogHeader>
          <DialogFooter><Button variant="outline" onClick={() => setIsDeleteBpOpen(false)}>Cancel</Button><Button variant="destructive" onClick={handleDeleteBp} disabled={submitting}>Delete</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Theme */}
      <Dialog open={isCreateThemeOpen} onOpenChange={setIsCreateThemeOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Theme</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Name *</Label><Input value={themeForm.name} onChange={(e) => setThemeForm({ ...themeForm, name: e.target.value })} placeholder="e.g. Analysis" /></div>
            <div><Label>Share % *</Label><Input type="number" min="0" max="100" value={themeForm.theme_share_percentage} onChange={(e) => setThemeForm({ ...themeForm, theme_share_percentage: e.target.value })} placeholder="e.g. 37" /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setIsCreateThemeOpen(false)}>Cancel</Button><Button onClick={handleCreateTheme} disabled={submitting}>Create</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Theme */}
      <Dialog open={isEditThemeOpen} onOpenChange={setIsEditThemeOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Theme</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Name</Label><Input value={themeForm.name} onChange={(e) => setThemeForm({ ...themeForm, name: e.target.value })} /></div>
            <div><Label>Share %</Label><Input type="number" min="0" max="100" value={themeForm.theme_share_percentage} onChange={(e) => setThemeForm({ ...themeForm, theme_share_percentage: e.target.value })} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setIsEditThemeOpen(false)}>Cancel</Button><Button onClick={handleEditTheme} disabled={submitting}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Theme */}
      <Dialog open={isDeleteThemeOpen} onOpenChange={setIsDeleteThemeOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete Theme</DialogTitle></DialogHeader>
          <DialogFooter><Button variant="outline" onClick={() => setIsDeleteThemeOpen(false)}>Cancel</Button><Button variant="destructive" onClick={handleDeleteTheme} disabled={submitting}>Delete</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Course */}
      <Dialog open={isCreateCourseOpen} onOpenChange={setIsCreateCourseOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Course to Theme</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Course *</Label>
              <Select value={courseForm.course_id} onValueChange={(v) => setCourseForm({ ...courseForm, course_id: v })}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Select course" /></SelectTrigger>
                <SelectContent>
                  {courses.map((c) => (<SelectItem key={c.id} value={String(c.id)}>{safeRender(c.code ? `${c.code} - ${c.name}` : c.name)}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div><Label>Weight % *</Label><Input type="number" min="0" max="100" value={courseForm.weight_percentage} onChange={(e) => setCourseForm({ ...courseForm, weight_percentage: e.target.value })} placeholder="e.g. 9" /></div>
            <div><Label>Credit Hours</Label><Input type="number" min="1" max="10" value={courseForm.credit_hours} onChange={(e) => setCourseForm({ ...courseForm, credit_hours: e.target.value })} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setIsCreateCourseOpen(false)}>Cancel</Button><Button onClick={handleCreateCourse} disabled={submitting}>Add</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Course */}
      <Dialog open={isEditCourseOpen} onOpenChange={setIsEditCourseOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Course</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Course</Label>
              <Select value={courseForm.course_id} onValueChange={(v) => setCourseForm({ ...courseForm, course_id: v })}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {courses.map((c) => (<SelectItem key={c.id} value={String(c.id)}>{safeRender(c.code ? `${c.code} - ${c.name}` : c.name)}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div><Label>Weight %</Label><Input type="number" min="0" max="100" value={courseForm.weight_percentage} onChange={(e) => setCourseForm({ ...courseForm, weight_percentage: e.target.value })} /></div>
            <div><Label>Credit Hours</Label><Input type="number" min="1" max="10" value={courseForm.credit_hours} onChange={(e) => setCourseForm({ ...courseForm, credit_hours: e.target.value })} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setIsEditCourseOpen(false)}>Cancel</Button><Button onClick={handleEditCourse} disabled={submitting}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Course */}
      <Dialog open={isDeleteCourseOpen} onOpenChange={setIsDeleteCourseOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Remove Course</DialogTitle></DialogHeader>
          <DialogFooter><Button variant="outline" onClick={() => setIsDeleteCourseOpen(false)}>Cancel</Button><Button variant="destructive" onClick={handleDeleteCourse} disabled={submitting}>Remove</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Item Distribution */}
      <Dialog open={isDistOpen} onOpenChange={setIsDistOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Item Distribution</DialogTitle><DialogDescription>Set the number of test items per learning domain.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div><Label>Cognitive Items</Label><Input type="number" min="0" value={distForm.cognitive_items} onChange={(e) => setDistForm({ ...distForm, cognitive_items: e.target.value })} placeholder="e.g. 6" /></div>
            <div><Label>Attitude Items</Label><Input type="number" min="0" value={distForm.attitude_items} onChange={(e) => setDistForm({ ...distForm, attitude_items: e.target.value })} placeholder="e.g. 1" /></div>
            <div><Label>Psychomotor Items</Label><Input type="number" min="0" value={distForm.psychomotor_items} onChange={(e) => setDistForm({ ...distForm, psychomotor_items: e.target.value })} placeholder="e.g. 2" /></div>
            <div className="text-sm text-slate-500 font-medium">Total: {(Number(distForm.cognitive_items) || 0) + (Number(distForm.attitude_items) || 0) + (Number(distForm.psychomotor_items) || 0)}</div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setIsDistOpen(false)}>Cancel</Button><Button onClick={handleSaveDist} disabled={submitting}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Objectives */}
      <Dialog open={isObjectivesOpen} onOpenChange={setIsObjectivesOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Course Objectives</DialogTitle><DialogDescription>Define the general objective and specific objectives for this course.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>General Objective</Label>
              <Textarea value={objectivesForm.general_objective} onChange={(e) => setObjectivesForm({ ...objectivesForm, general_objective: e.target.value })} placeholder="e.g. To introduce the basic concepts of limit, continuity, differentiation..." rows={3} />
            </div>
            <div>
              <Label>Specific Objectives (one per line)</Label>
              <Textarea value={objectivesForm.specific_objectives} onChange={(e) => setObjectivesForm({ ...objectivesForm, specific_objectives: e.target.value })} placeholder={"e.g.\nunderstanding the formal definition of limit and continuity\nevaluating limits of functions\ndetermining points of discontinuity"} rows={8} />
            </div>
            {structuredObjectives.length > 0 && (
              <div>
                <Label className="text-slate-600">Structured Specific Objectives (from blueprint)</Label>
                <div className="border rounded-lg overflow-hidden mt-1">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-100 text-slate-600">
                      <tr>
                        <th className="text-left px-3 py-2 font-medium">Content</th>
                        <th className="text-left px-3 py-2 font-medium">Learning Outcome</th>
                        <th className="text-center px-2 py-2 font-medium w-20">Weight</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {structuredObjectives.map((obj, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="px-3 py-2">{obj.content}</td>
                          <td className="px-3 py-2 text-slate-600">{obj.outcome}</td>
                          <td className="text-center px-2 py-2">{obj.share}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setIsObjectivesOpen(false)}>Cancel</Button><Button onClick={handleSaveObjectives} disabled={submitting}>Save</Button></DialogFooter>
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
        </DialogContent>
      </Dialog>
    </div>
  );
}
