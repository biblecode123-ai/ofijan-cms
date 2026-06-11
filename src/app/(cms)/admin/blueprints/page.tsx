"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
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
        </DialogContent>
      </Dialog>
    </div>
  );
}
