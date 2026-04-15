"use client";

import React, { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth-store";
import { templateApi, templateCategoryApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import {
  Upload,
  X,
  FileText,
  Image as ImageIcon,
  ArrowLeft,
  Loader2,
  Check,
  Crown,
} from "lucide-react";

export default function UploadTemplatePage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuthStore();
  const [isLoading, setIsLoading] = useState(false);
  const [categories, setCategories] = useState<any[]>([]);
  
  // Form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [isPremium, setIsPremium] = useState(true);
  const [pptFile, setPptFile] = useState<File | null>(null);
  const [previewImages, setPreviewImages] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);

  // Load categories on mount (only if authenticated)
  useEffect(() => {
    if (isAuthenticated) {
      loadCategories();
    }
  }, [isAuthenticated]);

  const loadCategories = async () => {
    try {
      const data = await templateCategoryApi.getAll();
      setCategories(data);
      if (data.length > 0) {
        setCategoryId(data[0].id.toString());
      }
    } catch (error) {
      toast.error("Failed to load categories");
    }
  };

  // Handle PPT file drop
  const handlePptDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      const file = files[0];
      if (file.type === "application/vnd.openxmlformats-officedocument.presentationml.presentation" ||
          file.type === "application/vnd.ms-powerpoint" ||
          file.name.endsWith(".pptx") ||
          file.name.endsWith(".ppt")) {
        setPptFile(file);
      } else {
        toast.error("Please upload a PowerPoint file (.pptx or .ppt)");
      }
    }
  }, []);

  // Handle image drop
  const handleImageDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files).filter(
      (file) => file.type.startsWith("image/")
    );
    if (files.length > 0) {
      const newImages = [...previewImages, ...files].slice(0, 5);
      setPreviewImages(newImages);
      
      const newUrls = files.map((file) => URL.createObjectURL(file));
      setPreviewUrls((prev) => [...prev, ...newUrls].slice(0, 5));
    }
  }, [previewImages]);

  // Handle file input change
  const handlePptFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setPptFile(e.target.files[0]);
    }
  };

  // Handle image input change
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files).slice(0, 5 - previewImages.length);
      const newImages = [...previewImages, ...files];
      setPreviewImages(newImages);
      
      const newUrls = files.map((file) => URL.createObjectURL(file));
      setPreviewUrls((prev) => [...prev, ...newUrls]);
    }
  };

  // Remove preview image
  const removePreviewImage = (index: number) => {
    setPreviewImages((prev) => prev.filter((_, i) => i !== index));
    setPreviewUrls((prev) => {
      URL.revokeObjectURL(prev[index]);
      return prev.filter((_, i) => i !== index);
    });
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!title.trim()) {
      toast.error("Please enter a title");
      return;
    }
    
    if (!categoryId) {
      toast.error("Please select a category");
      return;
    }
    
    if (!pptFile) {
      toast.error("Please upload a PPT file");
      return;
    }

    try {
      setIsLoading(true);
      
      const formData = new FormData();
      formData.append("title", title);
      formData.append("description", description);
      formData.append("category_id", categoryId);
      formData.append("is_premium", isPremium.toString());
      formData.append("file", pptFile);
      
      previewImages.forEach((image, index) => {
        formData.append(`preview_images[${index}]`, image);
      });

      await templateApi.create(formData);
      
      toast.success("Template uploaded successfully!");
      router.push("/admin/templates");
    } catch (error) {
      toast.error("Failed to upload template");
    } finally {
      setIsLoading(false);
    }
  };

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
        <p className="text-slate-500 mt-2 mb-4">Please log in to upload templates.</p>
        <Button onClick={() => router.push("/login")}>Go to Login</Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button
          variant="outline"
          size="icon"
          onClick={() => router.back()}
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Upload Template</h1>
          <p className="text-slate-500 mt-1">Upload a new PPT template with preview images</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Column - File Uploads */}
          <div className="space-y-6">
            {/* PPT File Upload */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  PPT File
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handlePptDrop}
                  className="border-2 border-dashed border-slate-200 rounded-lg p-8 text-center hover:border-slate-300 transition-colors"
                >
                  {pptFile ? (
                    <div className="flex items-center justify-between bg-slate-50 p-4 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-orange-100 rounded-lg">
                          <FileText className="h-6 w-6 text-orange-600" />
                        </div>
                        <div className="text-left">
                          <p className="font-medium text-slate-900">{pptFile.name}</p>
                          <p className="text-sm text-slate-500">
                            {(pptFile.size / 1024 / 1024).toFixed(2)} MB
                          </p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setPptFile(null)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <label className="cursor-pointer block">
                      <input
                        type="file"
                        accept=".ppt,.pptx"
                        className="hidden"
                        onChange={handlePptFileChange}
                      />
                      <div className="flex flex-col items-center gap-2">
                        <div className="p-4 bg-slate-100 rounded-full">
                          <Upload className="h-8 w-8 text-slate-500" />
                        </div>
                        <p className="font-medium text-slate-900">
                          Drag & drop your PPT file here
                        </p>
                        <p className="text-sm text-slate-500">
                          or click to browse (.pptx, .ppt)
                        </p>
                      </div>
                    </label>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Preview Images Upload */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ImageIcon className="h-5 w-5" />
                  Preview Images
                  <Badge variant="secondary">{previewImages.length}/5</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleImageDrop}
                  className="border-2 border-dashed border-slate-200 rounded-lg p-6 text-center hover:border-slate-300 transition-colors mb-4"
                >
                  <label className="cursor-pointer block">
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={handleImageChange}
                      disabled={previewImages.length >= 5}
                    />
                    <div className="flex flex-col items-center gap-2">
                      <div className="p-3 bg-slate-100 rounded-full">
                        <ImageIcon className="h-6 w-6 text-slate-500" />
                      </div>
                      <p className="font-medium text-slate-900">
                        Drag & drop preview images
                      </p>
                      <p className="text-sm text-slate-500">
                        or click to browse (max 5 images)
                      </p>
                    </div>
                  </label>
                </div>

                {/* Preview Gallery */}
                {previewUrls.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {previewUrls.map((url, index) => (
                      <div key={index} className="relative aspect-video rounded-lg overflow-hidden group">
                        <img
                          src={url}
                          alt={`Preview ${index + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => removePreviewImage(index)}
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
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Template Info */}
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
                    placeholder="e.g., Business Pitch Deck"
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
                    placeholder="Describe what this template is for..."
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
                    <option value="">Select a category</option>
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
                  <Switch
                    checked={isPremium}
                    onCheckedChange={setIsPremium}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Submit */}
            <div className="flex gap-4">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => router.back()}
                disabled={isLoading}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="flex-1"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4 mr-2" />
                    Upload Template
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
