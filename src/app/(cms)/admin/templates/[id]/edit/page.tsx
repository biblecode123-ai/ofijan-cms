"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { useAuthStore } from "@/store/auth-store";
import { templateApi, templateCategoryApi, type Template, type TemplateCategory } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Check, Crown, FileText, Image as ImageIcon, X } from "lucide-react";

export default function EditTemplatePage() {
  const router = useRouter();
  const params = useParams();
  const { isAuthenticated, isLoading: authLoading } = useAuthStore();
  const templateId = Number(params.id);

  const [template, setTemplate] = useState<Template | null>(null);
  const [categories, setCategories] = useState<TemplateCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [isPremium, setIsPremium] = useState(true);
  const [newPreviewImages, setNewPreviewImages] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);

  useEffect(() => {
    if (isAuthenticated && templateId) {
      loadData();
    }
  }, [isAuthenticated, templateId]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [templateData, categoriesData] = await Promise.all([
        templateApi.getById(templateId),
        templateCategoryApi.getAll(),
      ]);

      if (!templateData) {
        toast.error("Template not found");
        router.push("/admin/templates");
        return;
      }

      setTemplate(templateData);
      setCategories(categoriesData);

      // Populate form
      setTitle(templateData.title);
      setDescription(templateData.description || "");
      setCategoryId(templateData.category_id?.toString() || "");
      setIsPremium(templateData.is_premium);
      setPreviewUrls(templateData.preview_images || []);
    } catch (error) {
      toast.error((error as Error)?.message || "Failed to load template");
      router.push("/admin/templates");
    } finally {
      setLoading(false);
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      const totalImages = previewUrls.length + newPreviewImages.length + files.length;
      
      if (totalImages > 5) {
        toast.error("Maximum 5 preview images allowed");
        return;
      }

      setNewPreviewImages((prev) => [...prev, ...files]);
      
      const newUrls = files.map((file) => URL.createObjectURL(file));
      setPreviewUrls((prev) => [...prev, ...newUrls]);
    }
  };

  const removeImage = (index: number, isExisting: boolean) => {
    if (isExisting) {
      setPreviewUrls((prev) => prev.filter((_, i) => i !== index));
    } else {
      const existingCount = template?.preview_images?.length || 0;
      const newImageIndex = index - existingCount;
      setNewPreviewImages((prev) => prev.filter((_, i) => i !== newImageIndex));
      setPreviewUrls((prev) => {
        URL.revokeObjectURL(prev[index]);
        return prev.filter((_, i) => i !== index);
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      toast.error("Title is required");
      return;
    }

    try {
      setIsSaving(true);

      const formData = new FormData();
      formData.append("title", title);
      formData.append("description", description);
      formData.append("category_id", categoryId);
      formData.append("is_premium", isPremium.toString());
      
      // Keep existing images as JSON
      const existingImages = previewUrls.slice(0, template?.preview_images?.length || 0);
      formData.append("existing_images", JSON.stringify(existingImages));

      // Add new images
      newPreviewImages.forEach((image, index) => {
        formData.append(`new_images[${index}]`, image);
      });

      await templateApi.update(templateId, formData);

      toast.success("Template updated successfully!");
      router.push("/admin/templates");
    } catch (error) {
      toast.error("Failed to update template");
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // Auth loading
  if (authLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <span className="ml-2 text-slate-500">Checking authentication...</span>
      </div>
    );
  }

  // Not authenticated
  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center h-96">
        <div className="p-4 bg-amber-100 rounded-full mb-4">
          <FileText className="h-8 w-8 text-amber-600" />
        </div>
        <h2 className="text-xl font-semibold text-slate-900">Authentication Required</h2>
        <p className="text-slate-500 mt-2 mb-4">Please log in to edit templates.</p>
        <Button onClick={() => router.push("/login")}>Go to Login</Button>
      </div>
    );
  }

  if (!template) {
    return (
      <div className="flex items-center justify-center h-96">
        <p className="text-slate-500">Template not found</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" onClick={() => router.back()}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Edit Template</h1>
          <p className="text-slate-500 mt-1">Update template details</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Column */}
          <div className="space-y-6">
            {/* Current PPT File */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Current PPT File
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-3 bg-slate-50 p-4 rounded-lg">
                  <div className="p-2 bg-orange-100 rounded-lg">
                    <FileText className="h-6 w-6 text-orange-600" />
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-slate-900">{template.title}.pptx</p>
                    <p className="text-sm text-slate-500">
                      File path: {template.file_path}
                    </p>
                  </div>
                  <Badge variant="outline">Read-only</Badge>
                </div>
                <p className="text-sm text-slate-500 mt-2">
                  To change the PPT file, delete this template and create a new one.
                </p>
              </CardContent>
            </Card>

            {/* Preview Images */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ImageIcon className="h-5 w-5" />
                  Preview Images
                  <Badge variant="secondary">{previewUrls.length}/5</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Image Grid */}
                {previewUrls.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {previewUrls.map((url, index) => (
                      <div
                        key={index}
                        className="relative aspect-video rounded-lg overflow-hidden group"
                      >
                        <img
                          src={url}
                          alt={`Preview ${index + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => removeImage(index, index < (template.preview_images?.length || 0))}
                          className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="h-3 w-3" />
                        </button>
                        <div className="absolute bottom-1 left-1">
                          <Badge className="bg-black/50 text-white text-xs">
                            {index + 1}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Add Images */}
                {previewUrls.length < 5 && (
                  <div className="border-2 border-dashed border-slate-200 rounded-lg p-4 text-center hover:border-slate-300 transition-colors">
                    <label className="cursor-pointer block">
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={handleImageChange}
                      />
                      <div className="flex flex-col items-center gap-2">
                        <ImageIcon className="h-6 w-6 text-slate-400" />
                        <p className="text-sm text-slate-500">Click to add preview images</p>
                      </div>
                    </label>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Column */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Template Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Title */}
                <div className="space-y-2">
                  <Label htmlFor="title">Title *</Label>
                  <Input
                    id="title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>

                {/* Description */}
                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={4}
                  />
                </div>

                {/* Category */}
                <div className="space-y-2">
                  <Label htmlFor="category">Category *</Label>
                  <select
                    id="category"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full px-3 py-2 border rounded-md text-sm"
                    required
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Premium Toggle */}
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${isPremium ? "bg-amber-100" : "bg-slate-100"}`}>
                      <Crown className={`h-5 w-5 ${isPremium ? "text-amber-600" : "text-slate-500"}`} />
                    </div>
                    <div>
                      <p className="font-medium">Premium Template</p>
                      <p className="text-sm text-slate-500">
                        {isPremium
                          ? "Only premium users can download"
                          : "Available to all users"}
                      </p>
                    </div>
                  </div>
                  <Switch checked={isPremium} onCheckedChange={setIsPremium} />
                </div>
              </CardContent>
            </Card>

            {/* Actions */}
            <div className="flex gap-4">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => router.back()}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button type="submit" className="flex-1" disabled={isSaving}>
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4 mr-2" />
                    Save Changes
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
