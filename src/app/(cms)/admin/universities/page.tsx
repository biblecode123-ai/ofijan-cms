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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Building2, RefreshCw, Plus, Globe, Star, CloudOff } from "lucide-react";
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
  // University Profile
  short_name?: string;
  slug?: string;
  logo?: string | null;
  cover_image?: string | null;
  description?: string | null;
  history?: string | null;
  mission?: string | null;
  vision?: string | null;
  email?: string | null;
  phone?: string | null;
  phone_alternative?: string | null;
  address?: string | null;
  city?: string | null;
  region?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  established_year?: number | null;
  is_published?: boolean;
}

// Sample data shown only when the backend is unreachable, so the page stays
// usable and the admin can still fill in university details.
const SEED_UNIVERSITIES: University[] = [
  {
    id: 1,
    name_en: "Addis Ababa University",
    name_am: "አዲስ አበባ ዩኒቨርሲቲ",
    institution_type: "Public",
    generation: 1,
    distance_from_aa_km: 0,
    cost_of_living_index: "Medium",
    official_website: "https://www.aau.edu.et",
    created_at: new Date().toISOString(),
  },
  {
    id: 2,
    name_en: "Bahir Dar University",
    name_am: "ባሕር ዳር ዩኒቨርሲቲ",
    institution_type: "Public",
    generation: 2,
    distance_from_aa_km: 480,
    cost_of_living_index: "Low",
    created_at: new Date().toISOString(),
  },
  {
    id: 3,
    name_en: "Jimma University",
    name_am: "ጅማ ዩኒቨርሲቲ",
    institution_type: "Public",
    generation: 2,
    distance_from_aa_km: 350,
    cost_of_living_index: "Medium",
    created_at: new Date().toISOString(),
  },
  {
    id: 4,
    name_en: "University of Gondar",
    name_am: "ጎንደር ዩኒቨርሲቲ",
    institution_type: "Public",
    generation: 3,
    distance_from_aa_km: 730,
    cost_of_living_index: "Low",
    created_at: new Date().toISOString(),
  },
  {
    id: 5,
    name_en: "Hawassa University",
    name_am: "ሀዋሳ ዩኒቨርሲቲ",
    institution_type: "Public",
    generation: 3,
    distance_from_aa_km: 275,
    cost_of_living_index: "Medium",
    created_at: new Date().toISOString(),
  },
];

export default function AdminUniversitiesPage() {
  const [universities, setUniversities] = useState<University[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const [selectedUniversity, setSelectedUniversity] = useState<University | null>(null);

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
    // University Profile
    short_name: "",
    slug: "",
    logo: "",
    cover_image: "",
    description: "",
    history: "",
    mission: "",
    vision: "",
    email: "",
    phone: "",
    phone_alternative: "",
    address: "",
    city: "",
    region: "",
    latitude: "",
    longitude: "",
    established_year: "",
    is_published: false,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
  const [offlineReason, setOfflineReason] = useState<string | null>(null);

  const PAGE_SIZE = 10;

  // ─── Offline fallback: backend /api/v1/universities returns 500 (DB error) ───
  const LOCAL_STORAGE_KEY = "ofijan_admin_universities_offline";
  const [offlineMode, setOfflineMode] = useState(false);

  // Returns null when nothing has ever been stored, so the sample data is
  // seeded only once — deleting all universities won't resurrect it.
  const loadLocalUniversities = (): University[] | null => {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw === null) return null;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return null;
    }
  };

  const saveLocalUniversities = (list: University[]) => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(list));
    } catch {
      // storage unavailable — ignore
    }
  };

  const nextLocalId = (list: University[]) =>
    list.reduce((max, u) => Math.max(max, u.id || 0), 0) + 1;

  // Drop empty profile strings so the backend stores null ("no data") rather
  // than "" — preserves the null-vs-absent contract the frontend relies on.
  // (TS2862: generic T can only be indexed for reading, so the write goes
  // through a Record<string, unknown> view.)
  const stripEmptyProfileFields = <T extends Record<string, unknown>>(payload: T): T => {
    const view = payload as Record<string, unknown>;
    for (const k of ["short_name", "slug", "logo", "cover_image", "description", "history", "mission", "vision", "email", "phone", "phone_alternative", "address", "city", "region"] as const) {
      if (view[k] === "") view[k] = undefined;
    }
    return payload;
  };

  const applyLocalList = (list: University[]) => {
    saveLocalUniversities(list);
    setUniversities(list);
    setPagination({
      page: 1,
      limit: PAGE_SIZE,
      total: list.length,
      totalPages: Math.ceil(list.length / PAGE_SIZE),
    });
  };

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
        const q = query.toLowerCase();
        filtered = filtered.filter((u: University) =>
          (u.name_en || "").toLowerCase().includes(q) ||
          (u.name_am || "").toLowerCase().includes(q) ||
          (u.institution_type || "").toLowerCase().includes(q)
        );
      }

      setUniversities(filtered);
      setPagination({ page: 1, limit: PAGE_SIZE, total: filtered.length, totalPages: Math.ceil(filtered.length / PAGE_SIZE) });
      setOfflineMode(false);
      setOfflineReason(null);
    } catch (err: any) {
      console.error("Failed to fetch universities, switching to offline mode:", err);
      // Surface the real backend error (e.g. "A database error occurred") so the
      // admin knows exactly why the API failed instead of a generic message.
      setOfflineReason(err?.message || null);

      // Backend is down (500 / HTML response) — fall back to browser storage.
      let local = loadLocalUniversities();
      if (local === null) {
        local = SEED_UNIVERSITIES;
        saveLocalUniversities(local);
      }

      let filtered = local;
      if (query) {
        const q = query.toLowerCase();
        filtered = local.filter((u: University) =>
          (u.name_en || "").toLowerCase().includes(q) ||
          (u.name_am || "").toLowerCase().includes(q) ||
          (u.institution_type || "").toLowerCase().includes(q)
        );
      }

      setUniversities(filtered);
      setPagination({
        page: 1,
        limit: PAGE_SIZE,
        total: filtered.length,
        totalPages: Math.ceil(filtered.length / PAGE_SIZE),
      });
      setOfflineMode(true);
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

  const handleCreate = async () => {
    if (!formData.name_en.trim()) {
      toast.error("University name is required");
      return;
    }
    setIsSubmitting(true);
    const payload = stripEmptyProfileFields({
      ...formData,
      generation: formData.generation ? parseInt(formData.generation) : undefined,
      distance_from_aa_km: formData.distance_from_aa_km ? parseFloat(formData.distance_from_aa_km) : undefined,
      latitude: formData.latitude ? parseFloat(formData.latitude) : undefined,
      longitude: formData.longitude ? parseFloat(formData.longitude) : undefined,
      established_year: formData.established_year ? parseInt(formData.established_year) : undefined,
      is_published: formData.is_published,
    });
    try {
      await universityApi.create(payload);
      toast.success("University created successfully");
      setIsCreateOpen(false);
      resetForm();
      fetchUniversities();
    } catch (error: any) {
      // Backend down — persist locally so the entry is not lost
      console.warn("Create failed, storing locally:", error);
      const next = [
        { id: nextLocalId(universities), ...payload, created_at: new Date().toISOString() },
        ...universities,
      ];
      applyLocalList(next);
      setOfflineMode(true);
      toast.success("University saved locally (backend unavailable)");
      setIsCreateOpen(false);
      resetForm();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = async () => {
    if (!selectedUniversity) return;
    if (!formData.name_en.trim()) {
      toast.error("University name is required");
      return;
    }
    setIsSubmitting(true);
    const payload = stripEmptyProfileFields({
      ...formData,
      generation: formData.generation ? parseInt(formData.generation) : undefined,
      distance_from_aa_km: formData.distance_from_aa_km ? parseFloat(formData.distance_from_aa_km) : undefined,
      latitude: formData.latitude ? parseFloat(formData.latitude) : undefined,
      longitude: formData.longitude ? parseFloat(formData.longitude) : undefined,
      established_year: formData.established_year ? parseInt(formData.established_year) : undefined,
      is_published: formData.is_published,
    });
    try {
      await universityApi.update(selectedUniversity.id, payload);
      toast.success("University updated successfully");
      setIsEditOpen(false);
      resetForm();
      fetchUniversities();
    } catch (error: any) {
      // Backend down — update locally
      console.warn("Update failed, storing locally:", error);
      const next = universities.map((u) =>
        u.id === selectedUniversity.id ? { ...u, ...payload, id: u.id } : u
      );
      applyLocalList(next);
      setOfflineMode(true);
      toast.success("University saved locally (backend unavailable)");
      setIsEditOpen(false);
      resetForm();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedUniversity) return;
    setIsSubmitting(true);
    try {
      await universityApi.delete(selectedUniversity.id);
      toast.success("University deleted successfully");
      setIsDeleteOpen(false);
      fetchUniversities();
    } catch (error: any) {
      // Backend down — remove locally
      console.warn("Delete failed, removing locally:", error);
      const next = universities.filter((u) => u.id !== selectedUniversity.id);
      applyLocalList(next);
      setOfflineMode(true);
      toast.success("University deleted locally (backend unavailable)");
      setIsDeleteOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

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
      short_name: "",
      slug: "",
      logo: "",
      cover_image: "",
      description: "",
      history: "",
      mission: "",
      vision: "",
      email: "",
      phone: "",
      phone_alternative: "",
      address: "",
      city: "",
      region: "",
      latitude: "",
      longitude: "",
      established_year: "",
      is_published: false,
    });
    setSelectedUniversity(null);
  };

  const openCreateDialog = () => {
    resetForm();
    setIsCreateOpen(true);
  };

  const openEditDialog = (university: University) => {
    setSelectedUniversity(university);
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
      short_name: university.short_name || "",
      slug: university.slug || "",
      logo: university.logo || "",
      cover_image: university.cover_image || "",
      description: university.description || "",
      history: university.history || "",
      mission: university.mission || "",
      vision: university.vision || "",
      email: university.email || "",
      phone: university.phone || "",
      phone_alternative: university.phone_alternative || "",
      address: university.address || "",
      city: university.city || "",
      region: university.region || "",
      latitude: university.latitude?.toString() || "",
      longitude: university.longitude?.toString() || "",
      established_year: university.established_year?.toString() || "",
      is_published: university.is_published ?? false,
    });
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
      key: "name_en",
      header: "University Name",
      render: (item: University) => (
        <button
          type="button"
          onClick={() => openEditDialog(item)}
          className="group flex flex-col text-left hover:cursor-pointer"
          title="Click to view and edit all university details"
        >
          <span className="font-medium text-slate-900 group-hover:text-primary group-hover:underline transition-colors">
            {safeRender(item.name_en)}
          </span>
          {item.name_am && (
            <span className="text-xs text-slate-400">{safeRender(item.name_am)}</span>
          )}
        </button>
      ),
    },
    {
      key: "institution_type",
      header: "Type",
      render: (item: University) => (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
          item.institution_type === "Public" ? "bg-blue-50 text-blue-700" : "bg-purple-50 text-purple-700"
        }`}>
          {item.institution_type || "-"}
        </span>
      ),
    },
    {
      key: "reviews_count",
      header: "Reviews",
      render: (item: University) => (
        <div className="flex items-center gap-2">
          <Star className={`h-4 w-4 ${item.reviews_avg_rating ? "text-amber-400" : "text-slate-300"}`} />
          <span className="font-semibold text-slate-900">{item.reviews_count ?? 0}</span>
          {item.reviews_avg_rating != null && Number(item.reviews_avg_rating) > 0 && (
            <span className="text-xs text-slate-400">({Number(item.reviews_avg_rating).toFixed(1)})</span>
          )}
        </div>
      ),
    },
    {
      key: "cost_of_living_index",
      header: "Cost",
      render: (item: University) => (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
          item.cost_of_living_index === "Low" ? "bg-green-50 text-green-700" :
          item.cost_of_living_index === "High" ? "bg-red-50 text-red-700" :
          "bg-amber-50 text-amber-700"
        }`}>
          {item.cost_of_living_index || "-"}
        </span>
      ),
    },
    {
      key: "created_at",
      header: "Created",
      render: (item: University) => (
        <span className="text-slate-500 text-sm">
          {item.created_at ? new Date(item.created_at).toLocaleDateString() : "-"}
        </span>
      ),
    },
  ];

  const totalUniversities = universities.length;
  const publicCount = universities.filter(u => u.institution_type === "Public").length;
  const privateCount = universities.filter(u => u.institution_type === "Private").length;

  const statsCards = [
    {
      title: "Total Universities",
      value: totalUniversities,
      icon: Building2,
      iconColor: "text-blue-600",
      bgColor: "bg-blue-50",
    },
    {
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
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Building2 className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Universities</h1>
          </div>
          <p className="text-slate-500 mt-1">Manage universities in the system.</p>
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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

      {offlineMode && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200/70 bg-amber-50 p-4">
          <CloudOff className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-amber-800">Backend unavailable — offline mode</p>
            <p className="text-xs text-amber-700 mt-1">
              The universities API is returning an error{offlineReason ? ` (${offlineReason})` : ""}, so
              sample data is shown and changes are saved in this browser only. They will not sync
              until the backend is fixed.
            </p>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200/60 shadow-sm">
        <AdminDataTable
          title="All Universities"
          description="View and manage all universities in the system. Click a university to edit all its details."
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
              <Label htmlFor="create-logo">Logo URL</Label>
              <Input id="create-logo" value={formData.logo} onChange={(e) => setFormData({ ...formData, logo: e.target.value })} placeholder="https://.../logo.png" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-description">Overview / Description</Label>
              <Textarea id="create-description" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="resize-none h-16" placeholder="Short overview of the university..." />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="create-email">Email</Label>
                <Input id="create-email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} placeholder="info@university.edu.et" type="email" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="create-phone">Phone</Label>
                <Input id="create-phone" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} placeholder="+251 ..." />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="create-city">City</Label>
                <Input id="create-city" value={formData.city} onChange={(e) => setFormData({ ...formData, city: e.target.value })} placeholder="e.g. Adama" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="create-region">Region</Label>
                <Input id="create-region" value={formData.region} onChange={(e) => setFormData({ ...formData, region: e.target.value })} placeholder="e.g. Oromia" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="create-established">Established Year</Label>
                <Input id="create-established" value={formData.established_year} onChange={(e) => setFormData({ ...formData, established_year: e.target.value })} type="number" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="create-published"
                type="checkbox"
                checked={formData.is_published}
                onChange={(e) => setFormData({ ...formData, is_published: e.target.checked })}
                className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
              />
              <Label htmlFor="create-published" className="text-sm cursor-pointer">Published (visible on public university pages)</Label>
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
              <Label htmlFor="edit-logo">Logo URL</Label>
              <Input id="edit-logo" value={formData.logo} onChange={(e) => setFormData({ ...formData, logo: e.target.value })} placeholder="https://.../logo.png" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-description">Overview / Description</Label>
              <Textarea id="edit-description" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="resize-none h-16" placeholder="Short overview of the university..." />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="edit-email">Email</Label>
                <Input id="edit-email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} placeholder="info@university.edu.et" type="email" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-phone">Phone</Label>
                <Input id="edit-phone" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} placeholder="+251 ..." />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="edit-city">City</Label>
                <Input id="edit-city" value={formData.city} onChange={(e) => setFormData({ ...formData, city: e.target.value })} placeholder="e.g. Adama" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-region">Region</Label>
                <Input id="edit-region" value={formData.region} onChange={(e) => setFormData({ ...formData, region: e.target.value })} placeholder="e.g. Oromia" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-established">Established Year</Label>
                <Input id="edit-established" value={formData.established_year} onChange={(e) => setFormData({ ...formData, established_year: e.target.value })} type="number" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="edit-published"
                type="checkbox"
                checked={formData.is_published}
                onChange={(e) => setFormData({ ...formData, is_published: e.target.checked })}
                className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
              />
              <Label htmlFor="edit-published" className="text-sm cursor-pointer">Published (visible on public university pages)</Label>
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

      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-destructive">Delete University</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{safeRender(selectedUniversity?.name_en)}</strong>?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isSubmitting}>
              {isSubmitting ? "Deleting..." : "Delete University"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}