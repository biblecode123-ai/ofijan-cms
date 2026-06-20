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
import { UniversityForm, UniversityFormData } from "@/components/admin/university-form";
import { toast } from "sonner";
import { Building2, RefreshCw, Plus, MapPin, Globe, GraduationCap } from "lucide-react";
import { universityApi, University } from "@/lib/api";

export default function AdminUniversitiesPage() {
  const [universities, setUniversities] = useState<University[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const [selectedUniversity, setSelectedUniversity] = useState<University | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });

  const PAGE_SIZE = 10;

  useEffect(() => {
    fetchUniversities();
  }, []);

  const fetchUniversities = async (page = 1, query = "") => {
    try {
      setLoading(true);
      setError(null);

      const response = await universityApi.getAll();
      
      const extractArray = (res: any) => {
        if (!res) return [];
        if (Array.isArray(res)) return res;
        if (res.data && Array.isArray(res.data)) return res.data;
        if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
        return [];
      };

      let filtered = extractArray(response);

      if (query) {
        filtered = filtered.filter((u: University) =>
          (u.name_en || "").toLowerCase().includes(query.toLowerCase()) ||
          (u.name_am || "").toLowerCase().includes(query.toLowerCase()) ||
          (u.institution_type || "").toLowerCase().includes(query.toLowerCase())
        );
      }

      setUniversities(filtered);
      setPagination({ page: 1, limit: PAGE_SIZE, total: filtered.length, totalPages: Math.ceil(filtered.length / PAGE_SIZE) });
    } catch (err: any) {
      console.error("Failed to fetch universities:", err);
      
      // Provide specific error messages based on error type
      if (err.status === 500) {
        setError("Backend server error. The universities table may not exist in the database. Please run the migration: php artisan migrate");
        toast.error("Backend server error. Universities table may not be configured.");
      } else if (err.status === 404) {
        setError("Universities API endpoint not found. Please check the backend routes.");
        toast.error("Universities endpoint not found.");
      } else if (err.status === 403) {
        setError("Access denied. You don't have permission to view universities.");
        toast.error("Access denied.");
      } else if (err.name === 'TypeError' && err.message.includes('fetch')) {
        setError("Network error. Please check your connection and try again.");
        toast.error("Network error.");
      } else {
        setError("Failed to load universities. Please check your connection or try again.");
        toast.error("Failed to load universities.");
      }
      
      setUniversities([]);
    } finally {
      setLoading(false);
    }
  };

  const [searchQuery, setSearchQuery] = useState("");

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    fetchUniversities(1, query);
  };

  const handlePageChange = (newPage: number) => {
    setPagination((prev) => ({ ...prev, page: newPage }));
  };

  const paginatedUniversities = universities.slice(
    (pagination.page - 1) * pagination.limit,
    pagination.page * pagination.limit
  );

  const handleCreate = async (data: UniversityFormData) => {
    try {
      setIsSubmitting(true);
      console.log("[Universities] Creating university with data:", data);
      await universityApi.create(data);

      toast.success("University created successfully");
      setIsCreateOpen(false);
      fetchUniversities();
    } catch (error: any) {
      console.error("[Universities] Failed to create university:", error);
      console.error("[Universities] Error status:", error.status);
      
      if (error.status === 405) {
        toast.error("Create failed: The API endpoint doesn't support POST requests. Please contact the administrator.");
      } else if (error.status === 403) {
        toast.error("Create failed: You don't have permission to create universities.");
      } else if (error.status === 404) {
        toast.error("Create failed: The universities API endpoint was not found.");
      } else {
        toast.error(error.message || "Failed to create university");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = async (data: UniversityFormData) => {
    if (!selectedUniversity) return;
    try {
      setIsSubmitting(true);
      console.log("[Universities] Updating university ID:", selectedUniversity.id, "with data:", data);
      await universityApi.update(selectedUniversity.id, data);

      toast.success("University updated successfully");
      setIsEditOpen(false);
      setSelectedUniversity(null);
      fetchUniversities();
    } catch (error: any) {
      console.error("[Universities] Failed to update university:", error);
      console.error("[Universities] Error status:", error.status);
      
      if (error.status === 405) {
        toast.error("Update failed: The API endpoint doesn't support PUT requests. Please contact the administrator.");
      } else if (error.status === 403) {
        toast.error("Update failed: You don't have permission to update universities.");
      } else {
        toast.error(error.message || "Failed to update university");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedUniversity) return;
    try {
      setIsSubmitting(true);
      console.log("[Universities] Deleting university ID:", selectedUniversity.id);
      await universityApi.delete(selectedUniversity.id);

      toast.success("University deleted successfully");
      setIsDeleteOpen(false);
      setSelectedUniversity(null);
      fetchUniversities();
    } catch (error: any) {
      console.error("[Universities] Failed to delete university:", error);
      console.error("[Universities] Error status:", error.status);
      
      if (error.status === 405) {
        toast.error("Delete failed: The API endpoint doesn't support DELETE requests. Please contact the administrator.");
      } else if (error.status === 403) {
        toast.error("Delete failed: You don't have permission to delete universities.");
      } else if (error.status === 409) {
        toast.error("Delete failed: This university is in use by other records.");
      } else {
        toast.error(error.message || "Failed to delete university. It might be in use.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const openCreateDialog = () => {
    setSelectedUniversity(null);
    setIsCreateOpen(true);
  };

  const openEditDialog = (university: University) => {
    setSelectedUniversity(university);
    setIsEditOpen(true);
  };

  const openDeleteDialog = (university: University) => {
    setSelectedUniversity(university);
    setIsDeleteOpen(true);
  };

  const columns: Column<University>[] = [
    {
      key: "id",
      header: "ID",
      render: (item) => <span className="text-slate-500 font-mono text-xs">#{item.id}</span>
    },
    {
      key: "name",
      header: "University Name",
      render: (item: University) => (
        <div className="flex flex-col">
          <span className="font-medium text-slate-900">{item.name_en}</span>
          <span className="text-xs text-slate-400">{item.name_am}</span>
        </div>
      ),
    },
    {
      key: "type",
      header: "Type",
      render: (item: University) => (
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
          item.institution_type === 'Public' 
            ? 'bg-blue-100 text-blue-700' 
            : 'bg-purple-100 text-purple-700'
        }`}>
          {item.institution_type}
        </span>
      ),
    },
    {
      key: "distance",
      header: "Distance from AA",
      render: (item: University) => (
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-slate-400" />
          <span className="text-slate-600 text-sm">{item.distance_from_aa_km} km</span>
        </div>
      ),
    },
    {
      key: "cost",
      header: "Cost of Living",
      render: (item: University) => (
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
          item.cost_of_living_index === 'Low' 
            ? 'bg-green-100 text-green-700'
            : item.cost_of_living_index === 'Medium'
            ? 'bg-yellow-100 text-yellow-700'
            : 'bg-red-100 text-red-700'
        }`}>
          {item.cost_of_living_index}
        </span>
      ),
    },
    {
      key: "website",
      header: "Website",
      render: (item: University) => (
        item.official_website ? (
          <a
            href={item.official_website}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-blue-600 hover:text-blue-800 text-sm"
          >
            <Globe className="h-3 w-3" />
            Visit
          </a>
        ) : (
          <span className="text-slate-400 text-sm">-</span>
        )
      ),
    },
  ];

  // Calculate stats
  const totalUniversities = universities.length;
  const publicUniversities = universities.filter(u => u.institution_type === 'Public').length;
  const privateUniversities = universities.filter(u => u.institution_type === 'Private').length;

  const statsCards = [
    {
      title: "Total Universities",
      value: totalUniversities,
      icon: Building2,
      iconColor: "text-blue-600",
      bgColor: "bg-blue-50",
    },
    {
      title: "Public Institutions",
      value: publicUniversities,
      icon: GraduationCap,
      iconColor: "text-emerald-600",
      bgColor: "bg-emerald-50",
    },
    {
      title: "Private Institutions",
      value: privateUniversities,
      icon: Building2,
      iconColor: "text-purple-600",
      bgColor: "bg-purple-50",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Building2 className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Universities</h1>
          </div>
          <p className="text-slate-500 mt-1">Manage Ethiopian higher education institutions.</p>
        </div>
        <div className="flex items-center gap-3 mt-4 sm:mt-0">
          <Button variant="outline" size="sm" onClick={() => fetchUniversities(1, searchQuery)} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button size="sm" onClick={openCreateDialog}>
            <Plus className="mr-2 h-4 w-4" />
            Create University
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
          title="All Universities"
          description="View and manage all universities in the system."
          data={paginatedUniversities}
          columns={columns}
          loading={loading}
          error={error}
          pagination={pagination}
          onPageChange={handlePageChange}
          onRetry={() => fetchUniversities(1, searchQuery)}
          onSearch={handleSearch}
          onAdd={openCreateDialog}
          onEdit={openEditDialog}
          onDelete={openDeleteDialog}
          addLabel="Create University"
          emptyMessage="No universities found. Create one to get started."
        />
      </div>

      {/* Create Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create University</DialogTitle>
            <DialogDescription>
              Add a new university to the system with multi-language support.
            </DialogDescription>
          </DialogHeader>
          <UniversityForm
            onSubmit={handleCreate}
            isSubmitting={isSubmitting}
            submitLabel="Create University"
          />
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit University</DialogTitle>
            <DialogDescription>
              Update the details of the selected university.
            </DialogDescription>
          </DialogHeader>
          {selectedUniversity && (
            <UniversityForm
              onSubmit={handleEdit}
              initialData={selectedUniversity}
              isSubmitting={isSubmitting}
              submitLabel="Save Changes"
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-destructive">Delete University</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete the university{" "}
              <strong>{selectedUniversity?.name_en}</strong>?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isSubmitting}>
              {isSubmitting ? "Deleting..." : "Delete University"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
