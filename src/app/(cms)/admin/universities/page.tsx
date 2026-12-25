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
import { Building2, RefreshCw, Plus, Globe, Star, Upload, X, Image as ImageIcon, Loader2, FileJson, GraduationCap } from "lucide-react";
import { universityApi } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { UniversityJsonImportDialog } from "@/components/admin/university-json-import-dialog";
import { UniversityProgramsDialog } from "@/components/admin/university-programs-dialog";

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
  gallery?: any[];
  history?: string | null;
  mission?: string | null;
  vision?: string | null;
  programs_count?: number;
  campuses_count?: number;
  profile_sources?: Array<{ url?: string }>;
  profile_verified_at?: string | null;
  campuses?: any[];
  programs?: any[];
}

// Keep the CMS status rule aligned with the public directory's indexability
// helper. Length alone is not enough: generated baseline copy must not qualify.
const MIN_SEARCH_OVERVIEW = 80;

function isSubstantiveNarrative(value?: string | null): boolean {
  const normalized = (value ?? "").trim().toLowerCase();
  if (normalized.length < MIN_SEARCH_OVERVIEW) return false;
  const generatedDirectoryCopy = [
    "is listed in the ofijan higher-education directory as a",
    "this page brings together the institution details currently available in the directory",
    "directory completeness note:",
  ];
  return !generatedDirectoryCopy.some((phrase) => normalized.includes(phrase));
}

function isValidGeneration(value: string): boolean {
  if (!value.trim()) return true;
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 4;
}

function searchReadiness(u: University): "seo-ready" | "draft" | "needs-content" {
  if (u.is_published === false) return "draft";

  const narratives = [u.description, u.history, u.mission, u.vision, u.general_notes]
    .filter(isSubstantiveNarrative).length;
  if (isSubstantiveNarrative(u.description) || narratives >= 2) return "seo-ready";

  const programs = Math.max(
    Number(u.programs_count) || 0,
    Array.isArray(u.programs) ? u.programs.filter((item) => item?.name).length : 0,
  );
  const campuses = Math.max(
    Number(u.campuses_count) || 0,
    Array.isArray(u.campuses) ? u.campuses.filter((item) => item?.name).length : 0,
  );
  const hasVerifiedSources = Boolean(u.profile_verified_at && u.profile_sources?.some((source) => /^https?:\/\//i.test(source.url ?? "")));
  const hasNarrative = narratives >= 1;

  return (hasNarrative || hasVerifiedSources) && (programs >= 2 || campuses >= 2)
    ? "seo-ready"
    : "needs-content";
}

function OverviewHint({ text }: { text: string }) {
  const count = text.trim().length;
  const substantive = isSubstantiveNarrative(text);
  return (
    <p className={`text-xs ${substantive ? "text-green-700" : "text-slate-500"}`}>
      {count} characters. {substantive
        ? "This overview meets the minimum length and is not recognized as generated directory boilerplate. Other profile data may still be needed for SEO readiness."
        : `Write at least ${MIN_SEARCH_OVERVIEW} characters of institution-specific information. Generic directory text does not qualify.`}
    </p>
  );
}

export default function AdminUniversitiesPage() {
  const [universities, setUniversities] = useState<University[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  // JSON import (null university = new import; set = edit that page as JSON)
  const [jsonOpen, setJsonOpen] = useState(false);
  const [jsonUniversity, setJsonUniversity] = useState<University | null>(null);
  const [programsUniversity, setProgramsUniversity] = useState<University | null>(null);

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

  // File upload state
  const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);

  const validateAndSetFile = (
    file: File,
    setter: (f: File | null) => void,
    previewSetter: (p: string | null) => void,
    label: string
  ) => {
    if (file.size > MAX_FILE_SIZE) {
      toast.error(`${label} must be under 5MB. Selected file is ${(file.size / 1024 / 1024).toFixed(1)}MB.`);
      return;
    }
    setter(file);
    previewSetter(URL.createObjectURL(file));
  };

  // Gallery upload state
  const [galleryFiles, setGalleryFiles] = useState<File[]>([]);
  const [galleryPreviews, setGalleryPreviews] = useState<string[]>([]);
  const [galleryRemoveIds, setGalleryRemoveIds] = useState<number[]>([]);

  const handleGalleryAdd = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const validFiles = files.filter(f => {
      if (!f.type.startsWith('image/')) return false;
      if (f.size > MAX_FILE_SIZE) {
        toast.error(`${f.name} must be under 5MB. Skipped.`);
        return false;
      }
      return true;
    });
    setGalleryFiles(prev => [...prev, ...validFiles]);
    const newPreviews = validFiles.map(f => URL.createObjectURL(f));
    setGalleryPreviews(prev => [...prev, ...newPreviews]);
    if (e.target) e.target.value = '';
  };

  const handleGalleryRemove = (index: number) => {
    const existingCount = (selectedUniversity?.gallery || []).length;
    if (index < existingCount) {
      const existingItem = selectedUniversity?.gallery?.[index];
      if (existingItem?.id) {
        setGalleryRemoveIds(prev => [...prev, existingItem.id]);
      }
    }
    setGalleryPreviews(prev => prev.filter((_, i) => i !== index));
    const newIndex = index - existingCount;
    if (newIndex >= 0) {
      setGalleryFiles(prev => prev.filter((_, i) => i !== newIndex));
    }
  };

  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });

  const PAGE_SIZE = 10;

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
    } catch (err: any) {
      // No sample-data fallback: a real backend failure must be shown as an
      // error (with retry), never silently replaced by browser-local rows.
      console.error("Failed to fetch universities:", err);
      setUniversities([]);
      setPagination({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 0 });
      setError(err?.message || "Failed to load universities from the backend.");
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
    if (!isValidGeneration(formData.generation)) {
      toast.error("Generation must be 1, 2, 3 or 4");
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
      await universityApi.create({ ...payload, logo_file: logoFile, cover_image_file: coverFile, gallery_files: galleryFiles.length > 0 ? galleryFiles : undefined });
      toast.success("University created successfully");
      setIsCreateOpen(false);
      resetForm();
      fetchUniversities();
    } catch (error: any) {
      // Never pretend a university was saved when the backend rejected it.
      console.error("Failed to create university:", error);
      toast.error(error?.message || "Failed to create university on the backend.");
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
    if (!isValidGeneration(formData.generation)) {
      toast.error("Generation must be 1, 2, 3 or 4");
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
      await universityApi.update(selectedUniversity.id, { ...payload, logo_file: logoFile, cover_image_file: coverFile, gallery_files: galleryFiles.length > 0 ? galleryFiles : undefined, gallery_remove_ids: galleryRemoveIds.length > 0 ? galleryRemoveIds : undefined } as any);
      toast.success("University updated successfully");
      setIsEditOpen(false);
      resetForm();
      fetchUniversities();
    } catch (error: any) {
      // Never pretend the change persisted when the backend rejected it.
      console.error("Failed to update university:", error);
      toast.error(error?.message || "Failed to update university on the backend.");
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
      // Never pretend the delete persisted when the backend rejected it.
      console.error("Failed to delete university:", error);
      toast.error(error?.message || "Failed to delete university on the backend.");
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
    setLogoFile(null);
    setCoverFile(null);
    setLogoPreview(null);
    setCoverPreview(null);
    setGalleryFiles([]);
    setGalleryPreviews([]);
    setGalleryRemoveIds([]);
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
    // Set previews for existing images
    setLogoFile(null);
    setCoverFile(null);
    setLogoPreview(university.logo || null);
    setCoverPreview(university.cover_image || null);
    setGalleryFiles([]);
    setGalleryRemoveIds([]);
    setGalleryPreviews(
      (university.gallery || []).map((g: any) => typeof g === 'string' ? g : g?.image || g?.url || '')
    );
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
      key: "slug",
      header: "Page data",
      render: (item: University) => (
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={(e) => { e.stopPropagation(); setProgramsUniversity(item); }}
            title="Programs this university teaches"
          >
            <GraduationCap className="mr-1 h-3.5 w-3.5" /> Programs
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={(e) => { e.stopPropagation(); setJsonUniversity(item); setJsonOpen(true); }}
            title="View, export or replace the whole page as JSON"
          >
            <FileJson className="mr-1 h-3.5 w-3.5" /> JSON
          </Button>
        </div>
      ),
    },
    {
      key: "description",
      header: "Google",
      render: (item: University) => {
        const state = searchReadiness(item);
        const styles = {
          "seo-ready": "bg-green-50 text-green-700",
          draft: "bg-slate-100 text-slate-600",
          "needs-content": "bg-amber-50 text-amber-700",
        }[state];
        const label = { "seo-ready": "SEO-ready", draft: "Not published", "needs-content": "Needs content" }[state];
        return (
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${styles}`}
            title={state === "needs-content" ? "Add substantive institution-specific content and/or verified structured programme or campus information before this profile can be indexed." : state === "seo-ready" ? "Meets Ofijan’s content eligibility rule; Google independently decides whether and when to index it." : undefined}
          >
            {label}
          </span>
        );
      },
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
          <Button variant="outline" size="sm" onClick={() => { setJsonUniversity(null); setJsonOpen(true); }}>
            <FileJson className="mr-2 h-4 w-4" />
            Import JSON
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

      <UniversityJsonImportDialog
        open={jsonOpen}
        onOpenChange={setJsonOpen}
        university={jsonUniversity}
        onImported={() => fetchUniversities(1, searchQuery)}
      />
      <UniversityProgramsDialog
        open={!!programsUniversity}
        onOpenChange={(o) => { if (!o) setProgramsUniversity(null); }}
        university={programsUniversity}
      />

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
                <Label htmlFor="create-gen">Generation (1 to 4)</Label>
                <Input id="create-gen" value={formData.generation} onChange={(e) => setFormData({ ...formData, generation: e.target.value })} placeholder="e.g. 1" type="number" min={1} max={4} />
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
              <Label htmlFor="create-logo">Logo</Label>
              <div className="flex items-center gap-3">
                {(logoPreview || formData.logo) && (
                  <div className="relative w-12 h-12 rounded-lg overflow-hidden border border-slate-200 bg-slate-50 flex-shrink-0">
                    <img src={logoPreview || formData.logo || ""} alt="Logo" className="w-full h-full object-cover" />
                    <button type="button" onClick={() => { setLogoFile(null); setLogoPreview(null); setFormData({ ...formData, logo: "" }); }} className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] hover:bg-red-600">
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </div>
                )}
                <label htmlFor="create-logo-file" className="flex items-center gap-2 px-3 py-2 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50 text-sm text-slate-600">
                  <Upload className="h-4 w-4" />
                  {logoFile ? logoFile.name : "Choose logo image"}
                </label>
                <input id="create-logo-file" type="file" accept="image/*" className="hidden" onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) validateAndSetFile(file, setLogoFile, setLogoPreview, "Logo");
                }} />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-cover">Cover Image</Label>
              <div className="flex items-center gap-3">
                {(coverPreview || formData.cover_image) && (
                  <div className="relative w-24 h-16 rounded-lg overflow-hidden border border-slate-200 bg-slate-50 flex-shrink-0">
                    <img src={coverPreview || formData.cover_image || ""} alt="Cover" className="w-full h-full object-cover" />
                    <button type="button" onClick={() => { setCoverFile(null); setCoverPreview(null); setFormData({ ...formData, cover_image: "" }); }} className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] hover:bg-red-600">
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </div>
                )}
                <label htmlFor="create-cover-file" className="flex items-center gap-2 px-3 py-2 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50 text-sm text-slate-600">
                  <Upload className="h-4 w-4" />
                  {coverFile ? coverFile.name : "Choose cover image"}
                </label>
                <input id="create-cover-file" type="file" accept="image/*" className="hidden" onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) validateAndSetFile(file, setCoverFile, setCoverPreview, "Cover image");
                }} />
              </div>
            </div>
            <div className="grid gap-2">
              <Label>Campus Photo Gallery</Label>
              {galleryPreviews.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {galleryPreviews.map((src, idx) => (
                    <div key={idx} className="relative aspect-square rounded-lg overflow-hidden border border-slate-200 bg-slate-50 group">
                      <img src={src} alt={`Gallery ${idx + 1}`} className="w-full h-full object-cover" />
                      <button type="button" onClick={() => handleGalleryRemove(idx)} className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] hover:bg-red-600 opacity-0 group-hover:opacity-100 transition-opacity">
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <label htmlFor="create-gallery-files" className="inline-flex items-center gap-2 px-3 py-2 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50 text-sm text-slate-600 w-fit">
                <ImageIcon className="h-4 w-4" />
                Add Campus Photos
              </label>
              <input id="create-gallery-files" type="file" accept="image/*" multiple className="hidden" onChange={handleGalleryAdd} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-description">Overview / Description</Label>
              <Textarea id="create-description" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="resize-none h-16" placeholder="Short overview of the university..." />
              <OverviewHint text={formData.description || ""} />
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
            <Button onClick={handleCreate} disabled={isSubmitting}>{isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{isSubmitting ? "Creating..." : "Create University"}</Button>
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
                <Label htmlFor="edit-gen">Generation (1 to 4)</Label>
                <Input id="edit-gen" value={formData.generation} onChange={(e) => setFormData({ ...formData, generation: e.target.value })} type="number" min={1} max={4} />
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
              <Label htmlFor="edit-logo">Logo</Label>
              <div className="flex items-center gap-3">
                {(logoPreview || formData.logo) && (
                  <div className="relative w-12 h-12 rounded-lg overflow-hidden border border-slate-200 bg-slate-50 flex-shrink-0">
                    <img src={logoPreview || formData.logo || ""} alt="Logo" className="w-full h-full object-cover" />
                    <button type="button" onClick={() => { setLogoFile(null); setLogoPreview(null); setFormData({ ...formData, logo: "" }); }} className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] hover:bg-red-600">
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </div>
                )}
                <label htmlFor="edit-logo-file" className="flex items-center gap-2 px-3 py-2 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50 text-sm text-slate-600">
                  <Upload className="h-4 w-4" />
                  {logoFile ? logoFile.name : "Choose logo image"}
                </label>
                <input id="edit-logo-file" type="file" accept="image/*" className="hidden" onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) validateAndSetFile(file, setLogoFile, setLogoPreview, "Logo");
                }} />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-cover">Cover Image</Label>
              <div className="flex items-center gap-3">
                {(coverPreview || formData.cover_image) && (
                  <div className="relative w-24 h-16 rounded-lg overflow-hidden border border-slate-200 bg-slate-50 flex-shrink-0">
                    <img src={coverPreview || formData.cover_image || ""} alt="Cover" className="w-full h-full object-cover" />
                    <button type="button" onClick={() => { setCoverFile(null); setCoverPreview(null); setFormData({ ...formData, cover_image: "" }); }} className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] hover:bg-red-600">
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </div>
                )}
                <label htmlFor="edit-cover-file" className="flex items-center gap-2 px-3 py-2 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50 text-sm text-slate-600">
                  <Upload className="h-4 w-4" />
                  {coverFile ? coverFile.name : "Choose cover image"}
                </label>
                <input id="edit-cover-file" type="file" accept="image/*" className="hidden" onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) validateAndSetFile(file, setCoverFile, setCoverPreview, "Cover image");
                }} />
              </div>
            </div>
            <div className="grid gap-2">
              <Label>Campus Photo Gallery</Label>
              {galleryPreviews.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {galleryPreviews.map((src, idx) => (
                    <div key={idx} className="relative aspect-square rounded-lg overflow-hidden border border-slate-200 bg-slate-50 group">
                      <img src={src} alt={`Gallery ${idx + 1}`} className="w-full h-full object-cover" />
                      <button type="button" onClick={() => handleGalleryRemove(idx)} className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] hover:bg-red-600 opacity-0 group-hover:opacity-100 transition-opacity">
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <label htmlFor="edit-gallery-files" className="inline-flex items-center gap-2 px-3 py-2 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50 text-sm text-slate-600 w-fit">
                <ImageIcon className="h-4 w-4" />
                Add Campus Photos
              </label>
              <input id="edit-gallery-files" type="file" accept="image/*" multiple className="hidden" onChange={handleGalleryAdd} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-description">Overview / Description</Label>
              <Textarea id="edit-description" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="resize-none h-16" placeholder="Short overview of the university..." />
              <OverviewHint text={formData.description || ""} />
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
            <Button onClick={handleEdit} disabled={isSubmitting}>{isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{isSubmitting ? "Saving..." : "Save Changes"}</Button>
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