"use client";

import React, { useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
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
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { University } from "@/lib/api";
import { toast } from "sonner";
import { Upload, X, Loader2 } from "lucide-react";

// Zod validation schema
const universitySchema = z.object({
  name_am: z.string().min(1, "Amharic name is required"),
  name_en: z.string().min(1, "English name is required"),
  institution_type: z.enum(["Public", "Private"], {
    required_error: "Institution type is required",
  }),
  // Same NaN guard as the profile numerics below: valueAsNumber:true yields
  // NaN for an empty optional field, which would block submission.
  generation: z.preprocess(
    (v) => (v == null || (typeof v === "number" && Number.isNaN(v)) ? undefined : v),
    z.number().optional().nullable()
  ),
  distance_from_aa_km: z
    .number()
    .min(0, "Distance must be positive")
    .or(z.string().regex(/^\d+$/).transform(Number))
    .optional(),
  weather_description: z.string().min(1, "Weather description is required"),
  cafe_quality_info: z.string().min(1, "Cafe quality info is required"),
  restroom_condition: z.string().optional(),
  utilities_status: z.string().min(1, "Utilities status is required"),
  cost_of_living_index: z.enum(["Low", "Medium", "High"], {
    required_error: "Cost of living index is required",
  }),
  official_website: z
    .string()
    .url("Invalid URL format")
    .or(z.literal(""))
    .optional()
    .nullable(),
  general_notes: z.string().optional().nullable(),
  // ── University Profile (backend is source of truth) ──
  short_name: z.string().optional().nullable(),
  slug: z
    .string()
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase letters, numbers, and dashes")
    .or(z.literal(""))
    .optional()
    .nullable(),
  logo: z.string().optional().nullable(),
  cover_image: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  history: z.string().optional().nullable(),
  mission: z.string().optional().nullable(),
  vision: z.string().optional().nullable(),
  email: z.string().email("Invalid email format").or(z.literal("")).optional().nullable(),
  phone: z.string().optional().nullable(),
  phone_alternative: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  region: z.string().optional().nullable(),
  // Optional numeric fields: valueAsNumber:true yields NaN for empty inputs,
  // and NaN bypasses .optional()/.nullable() — preprocess it to undefined so
  // leaving an optional field empty never blocks submission. The optional/
  // nullable wrappers MUST live inside the preprocess schema: zod's outer
  // optional only inspects the raw input, never the preprocessed result.
  latitude: z.preprocess(
    (v) => (v === "" || v == null || (typeof v === "number" && Number.isNaN(v)) ? undefined : v),
    z.number().min(-90).max(90).optional().nullable()
  ),
  longitude: z.preprocess(
    (v) => (v === "" || v == null || (typeof v === "number" && Number.isNaN(v)) ? undefined : v),
    z.number().min(-180).max(180).optional().nullable()
  ),
  established_year: z.preprocess(
    (v) => (v === "" || v == null || (typeof v === "number" && Number.isNaN(v)) ? undefined : v),
    z.number().int().min(1800).max(2100).optional().nullable()
  ),
  is_published: z.boolean().default(false),
});

export type UniversityFormData = z.infer<typeof universitySchema>;

interface UniversityFormProps {
  onSubmit: (data: UniversityFormData & { logo_file?: File | null; cover_image_file?: File | null; gallery_files?: File[]; gallery_remove_ids?: number[] }) => Promise<void>;
  initialData?: Partial<University>;
  isSubmitting?: boolean;
  submitLabel?: string;
}

export function UniversityForm({
  onSubmit,
  initialData,
  isSubmitting = false,
  submitLabel = "Save University",
}: UniversityFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
  } = useForm<UniversityFormData>({
    resolver: zodResolver(universitySchema),
    defaultValues: {
      name_am: initialData?.name_am || "",
      name_en: initialData?.name_en || "",
      institution_type: (initialData?.institution_type as "Public" | "Private") || "Public",
      generation: initialData?.generation || null,
      distance_from_aa_km: initialData?.distance_from_aa_km || 0,
      weather_description: initialData?.weather_description || "",
      cafe_quality_info: initialData?.cafe_quality_info || "",
      restroom_condition: initialData?.restroom_condition || "",
      utilities_status: initialData?.utilities_status || "",
      cost_of_living_index: (initialData?.cost_of_living_index as "Low" | "Medium" | "High") || "Medium",
      official_website: initialData?.official_website || "",
      general_notes: initialData?.general_notes || "",
      short_name: initialData?.short_name || "",
      slug: initialData?.slug || "",
      logo: initialData?.logo || "",
      cover_image: initialData?.cover_image || "",
      description: initialData?.description || "",
      history: initialData?.history || "",
      mission: initialData?.mission || "",
      vision: initialData?.vision || "",
      email: initialData?.email || "",
      phone: initialData?.phone || "",
      phone_alternative: initialData?.phone_alternative || "",
      address: initialData?.address || "",
      city: initialData?.city || "",
      region: initialData?.region || "",
      latitude: initialData?.latitude ?? undefined,
      longitude: initialData?.longitude ?? undefined,
      established_year: initialData?.established_year ?? undefined,
      is_published: initialData?.is_published ?? false,
    },
  });

  const institutionType = watch("institution_type");
  const costOfLivingIndex = watch("cost_of_living_index");
  const isPublished = watch("is_published");

  // File upload state
  const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(initialData?.logo || null);
  const [coverPreview, setCoverPreview] = useState<string | null>(initialData?.cover_image || null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const validateAndSetFile = (
    file: File,
    setter: (f: File | null) => void,
    previewSetter: (p: string | null) => void,
    label: string
  ) => {
    if (file.size > MAX_FILE_SIZE) {
      // toast may not be imported here, so we use window.alert as a fallback
      toast.error(`${label} must be under 5MB. Selected file is ${(file.size / 1024 / 1024).toFixed(1)}MB.`);
      return;
    }
    setter(file);
    previewSetter(URL.createObjectURL(file));
  };

  // Gallery upload state
  const [galleryFiles, setGalleryFiles] = useState<File[]>([]);
  const [galleryPreviews, setGalleryPreviews] = useState<string[]>(
    (initialData?.gallery || []).map((g: any) => typeof g === 'string' ? g : g?.image || g?.url || '')
  );
  const [galleryRemoveIds, setGalleryRemoveIds] = useState<number[]>([]);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const handleGalleryAdd = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const imageFiles = files.filter(f => {
      if (!f.type.startsWith('image/')) return false;
      if (f.size > MAX_FILE_SIZE) {
        toast.error(`${f.name} must be under 5MB. Skipped.`);
        return false;
      }
      return true;
    });
    setGalleryFiles(prev => [...prev, ...imageFiles]);
    const newPreviews = imageFiles.map(f => URL.createObjectURL(f));
    setGalleryPreviews(prev => [...prev, ...newPreviews]);
    // Reset input so re-selecting the same file triggers onChange
    if (galleryInputRef.current) galleryInputRef.current.value = '';
  };

  const handleGalleryRemove = (index: number) => {
    // If removing an existing image (from initialData), track its removal
    const existingCount = (initialData?.gallery || []).length;
    if (index < existingCount) {
      const existingItem = initialData?.gallery?.[index];
      if (existingItem?.id) {
        setGalleryRemoveIds(prev => [...prev, existingItem.id]);
      }
    }
    setGalleryPreviews(prev => prev.filter((_, i) => i !== index));
    // Adjust galleryFiles index (new files start after existing ones)
    const newIndex = index - existingCount;
    if (newIndex >= 0) {
      setGalleryFiles(prev => prev.filter((_, i) => i !== newIndex));
    }
  };

  return (
    <form onSubmit={handleSubmit((formData) => onSubmit({ ...formData, logo_file: logoFile, cover_image_file: coverFile, gallery_files: galleryFiles.length > 0 ? galleryFiles : undefined, gallery_remove_ids: galleryRemoveIds.length > 0 ? galleryRemoveIds : undefined }))} className="space-y-6">
      {/* Multi-language Names */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">University Names</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs defaultValue="english" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="english">English</TabsTrigger>
              <TabsTrigger value="amharic">አማርኛ (Amharic)</TabsTrigger>
            </TabsList>
            <TabsContent value="english" className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name_en">
                  English Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="name_en"
                  placeholder="e.g. Addis Ababa University"
                  {...register("name_en")}
                />
                {errors.name_en && (
                  <p className="text-sm text-destructive">{errors.name_en.message}</p>
                )}
              </div>
            </TabsContent>
            <TabsContent value="amharic" className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name_am">
                  አማርኛ ስም (Amharic Name){" "}
                  <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="name_am"
                  placeholder="e.g. አዲስ አበባ ዩኒቨርሲቲ"
                  {...register("name_am")}
                />
                {errors.name_am && (
                  <p className="text-sm text-destructive">{errors.name_am.message}</p>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Institution Type */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Institution Type</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="institution_type">
              Institution Type <span className="text-destructive">*</span>
            </Label>
            <Select
              value={institutionType}
              onValueChange={(value) =>
                setValue("institution_type", value as "Public" | "Private")
              }
            >
              <SelectTrigger id="institution_type">
                <SelectValue placeholder="Select institution type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Public">Public</SelectItem>
                <SelectItem value="Private">Private</SelectItem>
              </SelectContent>
            </Select>
            {errors.institution_type && (
              <p className="text-sm text-destructive">
                {errors.institution_type.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="generation">Generation (Optional)</Label>
            <Input
              id="generation"
              type="number"
              placeholder="e.g. 1"
              {...register("generation", { valueAsNumber: true })}
            />
            {errors.generation && (
              <p className="text-sm text-destructive">{errors.generation.message}</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Location & Contact */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Location & Contact</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="distance_from_aa_km">
              Distance from Addis Ababa (km){" "}
              <span className="text-destructive">*</span>
            </Label>
            <Input
              id="distance_from_aa_km"
              type="number"
              placeholder="e.g. 500"
              {...register("distance_from_aa_km", { valueAsNumber: true })}
            />
            {errors.distance_from_aa_km && (
              <p className="text-sm text-destructive">
                {errors.distance_from_aa_km.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="official_website">Official Website (Optional)</Label>
            <Input
              id="official_website"
              type="url"
              placeholder="https://example.com"
              {...register("official_website")}
            />
            {errors.official_website && (
              <p className="text-sm text-destructive">
                {errors.official_website.message}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Campus Information */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Campus Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="weather_description">
              Weather Description <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="weather_description"
              placeholder="Describe the typical weather conditions..."
              className="resize-none min-h-[100px]"
              {...register("weather_description")}
            />
            {errors.weather_description && (
              <p className="text-sm text-destructive">
                {errors.weather_description.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="cafe_quality_info">
              Cafe Quality Info <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="cafe_quality_info"
              placeholder="Describe the quality of campus cafes and food options..."
              className="resize-none min-h-[100px]"
              {...register("cafe_quality_info")}
            />
            {errors.cafe_quality_info && (
              <p className="text-sm text-destructive">
                {errors.cafe_quality_info.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="restroom_condition">
              Restroom Condition (Optional)
            </Label>
            <Textarea
              id="restroom_condition"
              placeholder="Describe the condition of restroom facilities..."
              className="resize-none min-h-[80px]"
              {...register("restroom_condition")}
            />
            {errors.restroom_condition && (
              <p className="text-sm text-destructive">
                {errors.restroom_condition.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="utilities_status">
              Utilities Status <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="utilities_status"
              placeholder="Describe electricity, water, internet availability..."
              className="resize-none min-h-[100px]"
              {...register("utilities_status")}
            />
            {errors.utilities_status && (
              <p className="text-sm text-destructive">
                {errors.utilities_status.message}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Cost of Living */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Cost of Living</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="cost_of_living_index">
              Cost of Living Index <span className="text-destructive">*</span>
            </Label>
            <Select
              value={costOfLivingIndex}
              onValueChange={(value) =>
                setValue("cost_of_living_index", value as "Low" | "Medium" | "High")
              }
            >
              <SelectTrigger id="cost_of_living_index">
                <SelectValue placeholder="Select cost of living index" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Low">Low</SelectItem>
                <SelectItem value="Medium">Medium</SelectItem>
                <SelectItem value="High">High</SelectItem>
              </SelectContent>
            </Select>
            {errors.cost_of_living_index && (
              <p className="text-sm text-destructive">
                {errors.cost_of_living_index.message}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Profile Identity (Logo & Slug) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Profile Identity</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="short_name">Short Name / Acronym (Optional)</Label>
              <Input
                id="short_name"
                placeholder="e.g. ASTU"
                {...register("short_name")}
              />
              {errors.short_name && (
                <p className="text-sm text-destructive">{errors.short_name.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="slug">Slug (Optional, auto-generated if empty)</Label>
              <Input
                id="slug"
                placeholder="e.g. adama-science-and-technology-university"
                {...register("slug")}
              />
              {errors.slug && (
                <p className="text-sm text-destructive">{errors.slug.message}</p>
              )}
            </div>
          </div>
          <div className="space-y-2">
            <Label>Logo (Optional)</Label>
            <div className="flex items-center gap-3">
              {(logoPreview || watch("logo")) && (
                <div className="relative w-12 h-12 rounded-lg overflow-hidden border border-slate-200 bg-slate-50 flex-shrink-0">
                  <img src={logoPreview || watch("logo") || ""} alt="Logo" className="w-full h-full object-cover" />
                  <button type="button" onClick={() => { setLogoFile(null); setLogoPreview(null); setValue("logo", ""); }} className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] hover:bg-red-600">
                    <X className="h-2.5 w-2.5" />
                  </button>
                </div>
              )}
              <label htmlFor="uf-logo-file" className="flex items-center gap-2 px-3 py-2 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50 text-sm text-slate-600">
                <Upload className="h-4 w-4" />
                {logoFile ? logoFile.name : "Choose logo image"}
              </label>
              <input ref={logoInputRef} id="uf-logo-file" type="file" accept="image/*" className="hidden" onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) validateAndSetFile(file, setLogoFile, setLogoPreview, "Logo");
              }} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Cover Image (Optional)</Label>
            <div className="flex items-center gap-3">
              {(coverPreview || watch("cover_image")) && (
                <div className="relative w-12 h-12 rounded-lg overflow-hidden border border-slate-200 bg-slate-50 flex-shrink-0">
                  <img src={coverPreview || watch("cover_image") || ""} alt="Cover" className="w-full h-full object-cover" />
                  <button type="button" onClick={() => { setCoverFile(null); setCoverPreview(null); setValue("cover_image", ""); }} className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] hover:bg-red-600">
                    <X className="h-2.5 w-2.5" />
                  </button>
                </div>
              )}
              <label htmlFor="uf-cover-file" className="flex items-center gap-2 px-3 py-2 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50 text-sm text-slate-600">
                <Upload className="h-4 w-4" />
                {coverFile ? coverFile.name : "Choose cover image"}
              </label>
              <input ref={coverInputRef} id="uf-cover-file" type="file" accept="image/*" className="hidden" onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) validateAndSetFile(file, setCoverFile, setCoverPreview, "Cover image");
              }} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Campus Photo Gallery */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Campus Photo Gallery</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Upload campus photos to showcase the university. You can add multiple images.
          </p>
          {/* Gallery Grid */}
          {galleryPreviews.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {galleryPreviews.map((src, idx) => (
                <div key={idx} className="relative aspect-square rounded-lg overflow-hidden border border-slate-200 bg-slate-50 group">
                  <img src={src} alt={`Gallery ${idx + 1}`} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => handleGalleryRemove(idx)}
                    className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px] hover:bg-red-600 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
          {/* Upload Button */}
          <div>
            <label
              htmlFor="uf-gallery-files"
              className="inline-flex items-center gap-2 px-4 py-2 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50 text-sm text-slate-600 transition-colors"
            >
              <Upload className="h-4 w-4" />
              Add Photos
            </label>
            <input
              ref={galleryInputRef}
              id="uf-gallery-files"
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={handleGalleryAdd}
            />
          </div>
        </CardContent>
      </Card>

      {/* About / Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">About & Overview</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="description">Overview / Description (Optional)</Label>
            <Textarea
              id="description"
              placeholder="A short overview of the university..."
              className="resize-none min-h-[100px]"
              {...register("description")}
            />
            {errors.description && (
              <p className="text-sm text-destructive">{errors.description.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="history">History (Optional)</Label>
            <Textarea
              id="history"
              placeholder="How and when the university was founded..."
              className="resize-none min-h-[80px]"
              {...register("history")}
            />
            {errors.history && (
              <p className="text-sm text-destructive">{errors.history.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="mission">Mission (Optional)</Label>
            <Textarea
              id="mission"
              placeholder="The university's mission..."
              className="resize-none min-h-[80px]"
              {...register("mission")}
            />
            {errors.mission && (
              <p className="text-sm text-destructive">{errors.mission.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="vision">Vision (Optional)</Label>
            <Textarea
              id="vision"
              placeholder="The university's vision..."
              className="resize-none min-h-[80px]"
              {...register("vision")}
            />
            {errors.vision && (
              <p className="text-sm text-destructive">{errors.vision.message}</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Contact Details */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Contact Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email (Optional)</Label>
              <Input
                id="email"
                type="email"
                placeholder="info@university.edu.et"
                {...register("email")}
              />
              {errors.email && (
                <p className="text-sm text-destructive">{errors.email.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone (Optional)</Label>
              <Input
                id="phone"
                placeholder="+251 ..."
                {...register("phone")}
              />
              {errors.phone && (
                <p className="text-sm text-destructive">{errors.phone.message}</p>
              )}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone_alternative">Alternative Phone (Optional)</Label>
            <Input
              id="phone_alternative"
              placeholder="+251 ..."
              {...register("phone_alternative")}
            />
            {errors.phone_alternative && (
              <p className="text-sm text-destructive">{errors.phone_alternative.message}</p>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="city">City (Optional)</Label>
              <Input id="city" placeholder="e.g. Adama" {...register("city")} />
              {errors.city && <p className="text-sm text-destructive">{errors.city.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="region">Region (Optional)</Label>
              <Input id="region" placeholder="e.g. Oromia" {...register("region")} />
              {errors.region && <p className="text-sm text-destructive">{errors.region.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="established_year">Established Year (Optional)</Label>
              <Input
                id="established_year"
                type="number"
                placeholder="e.g. 1993"
                {...register("established_year", { valueAsNumber: true })}
              />
              {errors.established_year && (
                <p className="text-sm text-destructive">{errors.established_year.message}</p>
              )}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="address">Physical Address (Optional)</Label>
            <Input
              id="address"
              placeholder="Street, building, PO box..."
              {...register("address")}
            />
            {errors.address && (
              <p className="text-sm text-destructive">{errors.address.message}</p>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="latitude">Latitude (Optional)</Label>
              <Input
                id="latitude"
                type="number"
                step="any"
                placeholder="e.g. 8.55"
                {...register("latitude", { valueAsNumber: true })}
              />
              {errors.latitude && (
                <p className="text-sm text-destructive">{errors.latitude.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="longitude">Longitude (Optional)</Label>
              <Input
                id="longitude"
                type="number"
                step="any"
                placeholder="e.g. 39.27"
                {...register("longitude", { valueAsNumber: true })}
              />
              {errors.longitude && (
                <p className="text-sm text-destructive">{errors.longitude.message}</p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Publishing */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Publishing</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              {/* No htmlFor here: it would point at the switch button and the
                  browser would fire a second synthetic click on it, double-
                  toggling the value when the text is clicked. */}
              <Label
                className="cursor-pointer select-none"
                onClick={() => setValue("is_published", !isPublished)}
              >
                Published
              </Label>
              <p className="text-sm text-muted-foreground mt-0.5">
                Only published universities appear on the public university pages.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isPublished}
              id="is_published"
              onClick={() => setValue("is_published", !isPublished)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                isPublished ? "bg-primary" : "bg-input"
              }`}
            >
              <span
                className={`pointer-events-none block h-5 w-5 rounded-full bg-background shadow-lg ring-0 transition-transform ${
                  isPublished ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>
        </CardContent>
      </Card>

      {/* Additional Notes */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Additional Notes</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="general_notes">General Notes (Optional)</Label>
            <Textarea
              id="general_notes"
              placeholder="Any additional information about the university..."
              className="resize-none min-h-[100px]"
              {...register("general_notes")}
            />
            {errors.general_notes && (
              <p className="text-sm text-destructive">
                {errors.general_notes.message}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isSubmitting ? "Saving..." : submitLabel}
        </Button>
      </div>
    </form>
  );
}
