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
import { toast } from "sonner";
import { School, List, RefreshCw, Plus, Building2, GraduationCap, Calendar } from "lucide-react";
import { collegeApi } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";

interface College {
  id: number;
  name: string;
  abbreviation?: string;
  description?: string;
  departments_count?: number;
  created_at?: string;
}

export default function AdminCollegesPage() {
  const [colleges, setColleges] = useState<College[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const [selectedCollege, setSelectedCollege] = useState<College | null>(null);

  const [formData, setFormData] = useState({
    name: "",
    abbreviation: "",
    description: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });

  const PAGE_SIZE = 10;

  useEffect(() => {
    fetchColleges();
  }, []);

  const fetchColleges = async (page = 1, query = "") => {
    try {
      setLoading(true);
      setError(null);

      const response = await collegeApi.getAll();
      
      const extractArray = (res: any) => {
        if (!res) return [];
        if (Array.isArray(res)) return res;
        if (res.data && Array.isArray(res.data)) return res.data;
        if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
        return [];
      };

      let filtered = extractArray(response);

      if (query) {
        filtered = filtered.filter((c: College) =>
          (c.name || "").toLowerCase().includes(query.toLowerCase()) ||
          (c.abbreviation || "").toLowerCase().includes(query.toLowerCase()) ||
          (c.description || "").toLowerCase().includes(query.toLowerCase())
        );
      }

      setColleges(filtered);
      setPagination({ page: 1, limit: PAGE_SIZE, total: filtered.length, totalPages: Math.ceil(filtered.length / PAGE_SIZE) });
    } catch (err: any) {
      console.error("Failed to fetch colleges:", err);
      // Surface the real backend error (e.g. "A database error occurred") so the
      // admin knows exactly why the API failed instead of a generic message.
      // fetchAllPages already prefixes "Failed to fetch ..." — don't double-prefix.
      const detail = err?.message || "Please check your connection or try again.";
      const msg = detail.startsWith("Failed to fetch") ? detail : `Failed to load colleges: ${detail}`;
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const [searchQuery, setSearchQuery] = useState("");

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    fetchColleges(1, query);
  };

  const handlePageChange = (newPage: number) => {
    setPagination((prev) => ({ ...prev, page: newPage }));
  };

  const paginatedColleges = colleges.slice(
    (pagination.page - 1) * pagination.limit,
    pagination.page * pagination.limit
  );

  const handleCreate = async () => {
    try {
      if (!formData.name.trim()) {
        toast.error("College name is required");
        return;
      }
      setIsSubmitting(true);

      console.log("[Colleges] Creating college with data:", formData);
      await collegeApi.create(formData);

      toast.success("College created successfully");
      setIsCreateOpen(false);
      resetForm();
      fetchColleges();
    } catch (error: any) {
      console.error("[Colleges] Failed to create college:", error);
      console.error("[Colleges] Error status:", error.status);
      console.error("[Colleges] Error response:", error.response);
      
      // Check for specific error types
      if (error.status === 405) {
        toast.error("Create failed: The API endpoint doesn't support POST requests. Please contact the administrator.");
      } else if (error.status === 403) {
        toast.error("Create failed: You don't have permission to create colleges.");
      } else if (error.status === 404) {
        toast.error("Create failed: The colleges API endpoint was not found.");
      } else {
        toast.error(error.message || "Failed to create college");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = async () => {
    if (!selectedCollege) return;
    try {
      if (!formData.name.trim()) {
        toast.error("College name is required");
        return;
      }
      setIsSubmitting(true);

      console.log("[Colleges] Updating college ID:", selectedCollege.id, "with data:", formData);
      await collegeApi.update(selectedCollege.id, formData);

      toast.success("College updated successfully");
      setIsEditOpen(false);
      resetForm();
      fetchColleges();
    } catch (error: any) {
      console.error("[Colleges] Failed to update college:", error);
      console.error("[Colleges] Error status:", error.status);
      
      if (error.status === 405) {
        toast.error("Update failed: The API endpoint doesn't support PUT requests. Please contact the administrator.");
      } else if (error.status === 403) {
        toast.error("Update failed: You don't have permission to update colleges.");
      } else {
        toast.error(error.message || "Failed to update college");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedCollege) return;
    try {
      setIsSubmitting(true);

      console.log("[Colleges] Deleting college ID:", selectedCollege.id);
      await collegeApi.delete(selectedCollege.id);

      toast.success("College deleted successfully");
      setIsDeleteOpen(false);
      fetchColleges();
    } catch (error: any) {
      console.error("[Colleges] Failed to delete college:", error);
      console.error("[Colleges] Error status:", error.status);
      
      if (error.status === 405) {
        toast.error("Delete failed: The API endpoint doesn't support DELETE requests. Please contact the administrator.");
      } else if (error.status === 403) {
        toast.error("Delete failed: You don't have permission to delete colleges.");
      } else if (error.status === 409) {
        toast.error("Delete failed: This college is in use by departments or exams.");
      } else {
        toast.error(error.message || "Failed to delete college. It might be in use.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({ name: "", abbreviation: "", description: "" });
    setSelectedCollege(null);
  };

  const openCreateDialog = () => {
    resetForm();
    setIsCreateOpen(true);
  };

  const openEditDialog = (college: College) => {
    setSelectedCollege(college);
    setFormData({
      name: college.name || "",
      abbreviation: college.abbreviation || "",
      description: college.description || "",
    });
    setIsEditOpen(true);
  };

  const openDeleteDialog = (college: College) => {
    setSelectedCollege(college);
    setIsDeleteOpen(true);
  };

  const columns: Column<College>[] = [
    {
      key: "id",
      header: "ID",
      render: (item) => <span className="text-slate-500 font-mono text-xs">#{item.id}</span>
    },
    {
      key: "name",
      header: "College Name",
      render: (item: College) => (
        <div className="flex flex-col">
          <span className="font-medium text-slate-900">{safeRender(item.name)}</span>
          {item.abbreviation && (
            <span className="text-xs text-slate-400 font-mono">{safeRender(item.abbreviation)}</span>
          )}
        </div>
      ),
    },
    {
      key: "description",
      header: "Description",
      render: (item: College) => (
        <span className="text-slate-500 text-sm truncate max-w-[300px] inline-block">
          {safeRender(item.description || "-")}
        </span>
      ),
    },
    {
      key: "departments_count",
      header: "Departments",
      render: (item: College) => (
        <div className="flex items-center gap-2">
          <List className="h-4 w-4 text-blue-500" />
          <span className="font-semibold text-slate-900">{item.departments_count ?? 0}</span>
        </div>
      ),
    },
    {
      key: "created_at",
      header: "Created",
      render: (item: College) => (
        <span className="text-slate-500 text-sm">
          {item.created_at ? new Date(item.created_at).toLocaleDateString() : "-"}
        </span>
      ),
    },
  ];

  // Calculate stats
  const totalColleges = colleges.length;
  const totalDepartments = colleges.reduce((sum, c) => sum + (c.departments_count || 0), 0);
  const recentColleges = colleges.filter(c => {
    if (!c.created_at) return false;
    const created = new Date(c.created_at);
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    return created >= thirtyDaysAgo;
  }).length;

  const statsCards = [
    {
      title: "Total Colleges",
      value: totalColleges,
      icon: Building2,
      iconColor: "text-blue-600",
      bgColor: "bg-blue-50",
    },
    {
      title: "Total Departments",
      value: totalDepartments,
      icon: GraduationCap,
      iconColor: "text-violet-600",
      bgColor: "bg-violet-50",
    },
    {
      title: "Recent Additions",
      value: recentColleges,
      description: "Last 30 days",
      icon: Calendar,
      iconColor: "text-emerald-600",
      bgColor: "bg-emerald-50",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <School className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Colleges</h1>
          </div>
          <p className="text-slate-500 mt-1">Manage colleges in the academic structure.</p>
        </div>
        <div className="flex items-center gap-3 mt-4 sm:mt-0">
          <Button variant="outline" size="sm" onClick={() => fetchColleges(1, searchQuery)} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button size="sm" onClick={openCreateDialog}>
            <Plus className="mr-2 h-4 w-4" />
            Create College
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {statsCards.map((stat, i) => (
          <div key={i} className="bg-white rounded-xl border border-slate-200/60 shadow-sm p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">{stat.title}</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">{stat.value}</p>
                {stat.description && (
                  <p className="text-xs text-slate-400 mt-1">{stat.description}</p>
                )}
              </div>
              <div className={`${stat.bgColor} p-2.5 rounded-lg`}>
                <stat.icon className={`h-5 w-5 ${stat.iconColor}`} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Data Table */}
      <div className="bg-white rounded-xl border border-slate-200/60 shadow-sm">
        <AdminDataTable
          title="All Colleges"
          description="View and manage all colleges in the system."
          data={paginatedColleges}
          columns={columns}
          loading={loading}
          error={error}
          pagination={pagination}
          onPageChange={handlePageChange}
          onRetry={() => fetchColleges(1, searchQuery)}
          onSearch={handleSearch}
          onAdd={openCreateDialog}
          onEdit={openEditDialog}
          onDelete={openDeleteDialog}
          addLabel="Create College"
          emptyMessage="No colleges found. Create one to get started."
        />
      </div>

      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Create College</DialogTitle>
            <DialogDescription>
              Add a new college to the system.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="create-name">Name <span className="text-destructive">*</span></Label>
              <Input
                id="create-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. College of Engineering"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-abbr">Abbreviation</Label>
              <Input
                id="create-abbr"
                value={formData.abbreviation}
                onChange={(e) => setFormData({ ...formData, abbreviation: e.target.value })}
                placeholder="e.g. COE"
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
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={isSubmitting}>
              {isSubmitting ? "Creating..." : "Create College"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Edit College</DialogTitle>
            <DialogDescription>
              Update the details of the selected college.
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
              <Label htmlFor="edit-abbr">Abbreviation</Label>
              <Input
                id="edit-abbr"
                value={formData.abbreviation}
                onChange={(e) => setFormData({ ...formData, abbreviation: e.target.value })}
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
            <DialogTitle className="text-destructive">Delete College</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete the college <strong>{safeRender(selectedCollege?.name)}</strong>?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isSubmitting}>
              {isSubmitting ? "Deleting..." : "Delete College"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
