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
<<<<<<< HEAD
import { UniversityForm, UniversityFormData } from "@/components/admin/university-form";
import { toast } from "sonner";
import { Building2, RefreshCw, Plus, MapPin, Globe, GraduationCap } from "lucide-react";
import { universityApi, University } from "@/lib/api";
=======
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Building2, List, RefreshCw, Plus, Globe, Star, Calendar } from "lucide-react";
import { universityApi } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";

interface University {
  id: number;
  name_en: string;
  name_am?: string;
  institution_type?: string;
  generation?: number;
  distance_from_aa_km?: number;
  weather_description?: string;
  cafe_quality_info?: string;
  restroom_condition?: string;
  utilities_status?: string;
  cost_of_living_index?: string;
  official_website?: string;
  general_notes?: string;
  reviews_count?: number;
  reviews_avg_rating?: number;
  created_at?: string;
}
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee

export default function AdminUniversitiesPage() {
  const [universities, setUniversities] = useState<University[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const [selectedUniversity, setSelectedUniversity] = useState<University | null>(null);
<<<<<<< HEAD
=======

  const [formData, setFormData] = useState({
    name_en: "",
    name_am: "",
    institution_type: "Public",
    generation: "",
    distance_from_aa_km: "",
    weather_description: "",
    cafe_quality_info: "",
    restroom_condition: "",
    utilities_status: "",
    cost_of_living_index: "Medium",
    official_website: "",
    general_notes: "",
  });
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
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
<<<<<<< HEAD
      
=======

>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
      const extractArray = (res: any) => {
        if (!res) return [];
        if (Array.isArray(res)) return res;
        if (res.data && Array.isArray(res.data)) return res.data;
        if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
        return [];
      };

      let filtered = extractArray(response);

      if (query) {
<<<<<<< HEAD
        filtered = filtered.filter((u: University) =>
          (u.name_en || "").toLowerCase().includes(query.toLowerCase()) ||
          (u.name_am || "").toLowerCase().includes(query.toLowerCase()) ||
          (u.institution_type || "").toLowerCase().includes(query.toLowerCase())
=======
        const q = query.toLowerCase();
        filtered = filtered.filter((u: University) =>
          (u.name_en || "").toLowerCase().includes(q) ||
          (u.name_am || "").toLowerCase().includes(q) ||
          (u.institution_type || "").toLowerCase().includes(q)
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
        );
      }

      setUniversities(filtered);
      setPagination({ page: 1, limit: PAGE_SIZE, total: filtered.length, totalPages: Math.ceil(filtered.length / PAGE_SIZE) });
    } catch (err: any) {
      console.error("Failed to fetch universities:", err);
<<<<<<< HEAD
      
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
=======
      setError("Failed to load universities.");
      toast.error("Failed to load universities.");
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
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

<<<<<<< HEAD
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
=======
  const handleCreate = async () => {
    try {
      if (!formData.name_en.trim()) {
        toast.error("University name is required");
        return;
      }
      setIsSubmitting(true);
      await universityApi.create({
        ...formData,
        generation: formData.generation ? parseInt(formData.generation) : undefined,
        distance_from_aa_km: formData.distance_from_aa_km ? parseFloat(formData.distance_from_aa_km) : undefined,
      });
      toast.success("University created successfully");
      setIsCreateOpen(false);
      resetForm();
      fetchUniversities();
    } catch (error: any) {
      toast.error(error.message || "Failed to create university");
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
    } finally {
      setIsSubmitting(false);
    }
  };

<<<<<<< HEAD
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
=======
  const handleEdit = async () => {
    if (!selectedUniversity) return;
    try {
      if (!formData.name_en.trim()) {
        toast.error("University name is required");
        return;
      }
      setIsSubmitting(true);
      await universityApi.update(selectedUniversity.id, {
        ...formData,
        generation: formData.generation ? parseInt(formData.generation) : undefined,
        distance_from_aa_km: formData.distance_from_aa_km ? parseFloat(formData.distance_from_aa_km) : undefined,
      });
      toast.success("University updated successfully");
      setIsEditOpen(false);
      resetForm();
      fetchUniversities();
    } catch (error: any) {
      toast.error(error.message || "Failed to update university");
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedUniversity) return;
    try {
      setIsSubmitting(true);
<<<<<<< HEAD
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
=======
      await universityApi.delete(selectedUniversity.id);
      toast.success("University deleted successfully");
      setIsDeleteOpen(false);
      fetchUniversities();
    } catch (error: any) {
      toast.error(error.message || "Failed to delete university");
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
    } finally {
      setIsSubmitting(false);
    }
  };

<<<<<<< HEAD
  const openCreateDialog = () => {
    setSelectedUniversity(null);
=======
  const resetForm = () => {
    setFormData({
      name_en: "",
      name_am: "",
      institution_type: "Public",
      generation: "",
      distance_from_aa_km: "",
      weather_description: "",
      cafe_quality_info: "",
      restroom_condition: "",
      utilities_status: "",
      cost_of_living_index: "Medium",
      official_website: "",
      general_notes: "",
    });
    setSelectedUniversity(null);
  };

  const openCreateDialog = () => {
    resetForm();
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
    setIsCreateOpen(true);
  };

  const openEditDialog = (university: University) => {
    setSelectedUniversity(university);
<<<<<<< HEAD
=======
    setFormData({
      name_en: university.name_en || "",
      name_am: university.name_am || "",
      institution_type: university.institution_type || "Public",
      generation: university.generation?.toString() || "",
      distance_from_aa_km: university.distance_from_aa_km?.toString() || "",
      weather_description: university.weather_description || "",
      cafe_quality_info: university.cafe_quality_info || "",
      restroom_condition: university.restroom_condition || "",
      utilities_status: university.utilities_status || "",
      cost_of_living_index: university.cost_of_living_index || "Medium",
      official_website: university.official_website || "",
      general_notes: university.general_notes || "",
    });
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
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
<<<<<<< HEAD
      key: "name",
      header: "University Name",
      render: (item: University) => (
        <div className="flex flex-col">
          <span className="font-medium text-slate-900">{item.name_en}</span>
          <span className="text-xs text-slate-400">{item.name_am}</span>
=======
      key: "name_en",
      header: "University Name",
      render: (item: University) => (
        <div className="flex flex-col">
          <span className="font-medium text-slate-900">{safeRender(item.name_en)}</span>
          {item.name_am && (
            <span className="text-xs text-slate-400">{safeRender(item.name_am)}</span>
          )}
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
        </div>
      ),
    },
    {
<<<<<<< HEAD
      key: "type",
      header: "Type",
      render: (item: University) => (
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
          item.institution_type === 'Public' 
            ? 'bg-blue-100 text-blue-700' 
            : 'bg-purple-100 text-purple-700'
        }`}>
          {item.institution_type}
=======
      key: "institution_type",
      header: "Type",
      render: (item: University) => (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
          item.institution_type === "Public" ? "bg-blue-50 text-blue-700" : "bg-purple-50 text-purple-700"
        }`}>
          {item.institution_type || "-"}
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
        </span>
      ),
    },
    {
<<<<<<< HEAD
      key: "distance",
      header: "Distance from AA",
      render: (item: University) => (
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-slate-400" />
          <span className="text-slate-600 text-sm">{item.distance_from_aa_km} km</span>
=======
      key: "reviews_count",
      header: "Reviews",
      render: (item: University) => (
        <div className="flex items-center gap-2">
          <Star className={`h-4 w-4 ${item.reviews_avg_rating ? "text-amber-400" : "text-slate-300"}`} />
          <span className="font-semibold text-slate-900">{item.reviews_count ?? 0}</span>
          {item.reviews_avg_rating && (
            <span className="text-xs text-slate-400">({item.reviews_avg_rating.toFixed(1)})</span>
          )}
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
        </div>
      ),
    },
    {
<<<<<<< HEAD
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
=======
      key: "cost_of_living_index",
      header: "Cost",
      render: (item: University) => (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
          item.cost_of_living_index === "Low" ? "bg-green-50 text-green-700" :
          item.cost_of_living_index === "High" ? "bg-red-50 text-red-700" :
          "bg-amber-50 text-amber-700"
        }`}>
          {item.cost_of_living_index || "-"}
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
        </span>
      ),
    },
    {
<<<<<<< HEAD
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
=======
      key: "created_at",
      header: "Created",
      render: (item: University) => (
        <span className="text-slate-500 text-sm">
          {item.created_at ? new Date(item.created_at).toLocaleDateString() : "-"}
        </span>
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
      ),
    },
  ];

<<<<<<< HEAD
  // Calculate stats
  const totalUniversities = universities.length;
  const publicUniversities = universities.filter(u => u.institution_type === 'Public').length;
  const privateUniversities = universities.filter(u => u.institution_type === 'Private').length;
=======
  const totalUniversities = universities.length;
  const publicCount = universities.filter(u => u.institution_type === "Public").length;
  const privateCount = universities.filter(u => u.institution_type === "Private").length;
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee

  const statsCards = [
    {
      title: "Total Universities",
      value: totalUniversities,
      icon: Building2,
      iconColor: "text-blue-600",
      bgColor: "bg-blue-50",
    },
    {
<<<<<<< HEAD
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
=======
      title: "Public",
      value: publicCount,
      icon: Globe,
      iconColor: "text-violet-600",
      bgColor: "bg-violet-50",
    },
    {
      title: "Private",
      value: privateCount,
      icon: Star,
      iconColor: "text-emerald-600",
      bgColor: "bg-emerald-50",
    },
  ];

  const costOptions = ["Low", "Medium", "High"];

  return (
    <div className="space-y-8">
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Building2 className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Universities</h1>
          </div>
<<<<<<< HEAD
          <p className="text-slate-500 mt-1">Manage Ethiopian higher education institutions.</p>
=======
          <p className="text-slate-500 mt-1">Manage universities in the system.</p>
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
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

<<<<<<< HEAD
      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
=======
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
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

<<<<<<< HEAD
      {/* Data Table */}
=======
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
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
<<<<<<< HEAD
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
=======
          emptyMessage="No universities found."
        />
      </div>

      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create University</DialogTitle>
            <DialogDescription>Add a new university to the system.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="create-name_en">Name (English) <span className="text-destructive">*</span></Label>
                <Input id="create-name_en" value={formData.name_en} onChange={(e) => setFormData({ ...formData, name_en: e.target.value })} placeholder="e.g. Addis Ababa University" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="create-name_am">Name (Amharic)</Label>
                <Input id="create-name_am" value={formData.name_am} onChange={(e) => setFormData({ ...formData, name_am: e.target.value })} placeholder="e.g. አዲስ አበባ ዩኒቨርሲቲ" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="create-type">Type</Label>
                <Select value={formData.institution_type} onValueChange={(v) => setFormData({ ...formData, institution_type: v })}>
                  <SelectTrigger id="create-type"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Public">Public</SelectItem>
                    <SelectItem value="Private">Private</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="create-gen">Generation</Label>
                <Input id="create-gen" value={formData.generation} onChange={(e) => setFormData({ ...formData, generation: e.target.value })} placeholder="e.g. 1" type="number" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="create-cost">Cost of Living</Label>
                <Select value={formData.cost_of_living_index} onValueChange={(v) => setFormData({ ...formData, cost_of_living_index: v })}>
                  <SelectTrigger id="create-cost"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {costOptions.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-distance">Distance from Addis Ababa (km)</Label>
              <Input id="create-distance" value={formData.distance_from_aa_km} onChange={(e) => setFormData({ ...formData, distance_from_aa_km: e.target.value })} placeholder="e.g. 0" type="number" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-website">Official Website</Label>
              <Input id="create-website" value={formData.official_website} onChange={(e) => setFormData({ ...formData, official_website: e.target.value })} placeholder="https://..." />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-weather">Weather Description</Label>
              <Textarea id="create-weather" value={formData.weather_description} onChange={(e) => setFormData({ ...formData, weather_description: e.target.value })} className="resize-none h-16" placeholder="Describe the weather..." />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-cafe">Cafe Quality Info</Label>
              <Textarea id="create-cafe" value={formData.cafe_quality_info} onChange={(e) => setFormData({ ...formData, cafe_quality_info: e.target.value })} className="resize-none h-16" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-restroom">Restroom Condition</Label>
              <Textarea id="create-restroom" value={formData.restroom_condition} onChange={(e) => setFormData({ ...formData, restroom_condition: e.target.value })} className="resize-none h-16" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-utilities">Utilities Status</Label>
              <Textarea id="create-utilities" value={formData.utilities_status} onChange={(e) => setFormData({ ...formData, utilities_status: e.target.value })} className="resize-none h-16" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-notes">General Notes</Label>
              <Textarea id="create-notes" value={formData.general_notes} onChange={(e) => setFormData({ ...formData, general_notes: e.target.value })} className="resize-none h-20" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button onClick={handleCreate} disabled={isSubmitting}>{isSubmitting ? "Creating..." : "Create University"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit University</DialogTitle>
            <DialogDescription>Update the details of the selected university.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="edit-name_en">Name (English) <span className="text-destructive">*</span></Label>
                <Input id="edit-name_en" value={formData.name_en} onChange={(e) => setFormData({ ...formData, name_en: e.target.value })} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-name_am">Name (Amharic)</Label>
                <Input id="edit-name_am" value={formData.name_am} onChange={(e) => setFormData({ ...formData, name_am: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="edit-type">Type</Label>
                <Select value={formData.institution_type} onValueChange={(v) => setFormData({ ...formData, institution_type: v })}>
                  <SelectTrigger id="edit-type"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Public">Public</SelectItem>
                    <SelectItem value="Private">Private</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-gen">Generation</Label>
                <Input id="edit-gen" value={formData.generation} onChange={(e) => setFormData({ ...formData, generation: e.target.value })} type="number" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-cost">Cost of Living</Label>
                <Select value={formData.cost_of_living_index} onValueChange={(v) => setFormData({ ...formData, cost_of_living_index: v })}>
                  <SelectTrigger id="edit-cost"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {costOptions.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-distance">Distance from Addis Ababa (km)</Label>
              <Input id="edit-distance" value={formData.distance_from_aa_km} onChange={(e) => setFormData({ ...formData, distance_from_aa_km: e.target.value })} type="number" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-website">Official Website</Label>
              <Input id="edit-website" value={formData.official_website} onChange={(e) => setFormData({ ...formData, official_website: e.target.value })} placeholder="https://..." />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-weather">Weather Description</Label>
              <Textarea id="edit-weather" value={formData.weather_description} onChange={(e) => setFormData({ ...formData, weather_description: e.target.value })} className="resize-none h-16" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-cafe">Cafe Quality Info</Label>
              <Textarea id="edit-cafe" value={formData.cafe_quality_info} onChange={(e) => setFormData({ ...formData, cafe_quality_info: e.target.value })} className="resize-none h-16" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-restroom">Restroom Condition</Label>
              <Textarea id="edit-restroom" value={formData.restroom_condition} onChange={(e) => setFormData({ ...formData, restroom_condition: e.target.value })} className="resize-none h-16" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-utilities">Utilities Status</Label>
              <Textarea id="edit-utilities" value={formData.utilities_status} onChange={(e) => setFormData({ ...formData, utilities_status: e.target.value })} className="resize-none h-16" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-notes">General Notes</Label>
              <Textarea id="edit-notes" value={formData.general_notes} onChange={(e) => setFormData({ ...formData, general_notes: e.target.value })} className="resize-none h-20" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button onClick={handleEdit} disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Save Changes"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-destructive">Delete University</DialogTitle>
            <DialogDescription>
<<<<<<< HEAD
              Are you sure you want to delete the university{" "}
              <strong>{selectedUniversity?.name_en}</strong>?
=======
              Are you sure you want to delete <strong>{safeRender(selectedUniversity?.name_en)}</strong>?
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
<<<<<<< HEAD
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
=======
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}>Cancel</Button>
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
            <Button variant="destructive" onClick={handleDelete} disabled={isSubmitting}>
              {isSubmitting ? "Deleting..." : "Delete University"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
<<<<<<< HEAD
}
=======
}
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
