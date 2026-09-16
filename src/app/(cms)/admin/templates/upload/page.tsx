"use client";

import React, { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth-store";
import { templateApi, templateCategoryApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Upload,
  X,
  FileText,
  Image as ImageIcon,
  ArrowLeft,
  Loader2,
  Check,
  Crown,
  Plus,
  Info,
  ShieldCheck,
  AlertCircle
} from "lucide-react";
import { cn } from "@/lib/utils";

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
  
  const [isDraggingPpt, setIsDraggingPpt] = useState(false);
  const [isDraggingImages, setIsDraggingImages] = useState(false);

  // Load categories on mount
  useEffect(() => {
    if (isAuthenticated) {
      loadCategories();
    }
  }, [isAuthenticated]);

  const loadCategories = async () => {
    try {
      const data = await templateCategoryApi.getAll();
      setCategories(data);
      if (data && data.length > 0) {
        setCategoryId(data[0].id.toString());
      }
    } catch (error) {
      console.error("Failed to load categories:", error);
      toast.error((error as Error)?.message || "Failed to load categories");
    }
  };

  // Handle PPT file drop
  const handlePptDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingPpt(false);
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      const file = files[0];
      if (file.name.endsWith(".pptx") || file.name.endsWith(".ppt")) {
        setPptFile(file);
      } else {
        toast.error("Please upload a PowerPoint file (.pptx or .ppt)");
      }
    }
  }, []);

  // Handle image drop
  const handleImageDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingImages(false);
    const files = Array.from(e.dataTransfer.files).filter(
      (file) => file.type.startsWith("image/")
    );
    if (files.length > 0) {
      if (previewImages.length + files.length > 5) {
        toast.error("Maximum 5 preview images allowed");
        return;
      }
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
      const files = Array.from(e.target.files);
      if (previewImages.length + files.length > 5) {
        toast.error("Maximum 5 preview images allowed");
        return;
      }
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
      formData.append("is_premium", isPremium ? "1" : "0");
      formData.append("file", pptFile);
      
      previewImages.forEach((image, index) => {
        formData.append(`preview_images[${index}]`, image);
      });

      await templateApi.create(formData);
      
      toast.success("Template uploaded successfully!");
      router.push("/admin/templates");
      router.refresh();
    } catch (error: any) {
      toast.error(error.message || "Failed to upload template");
    } finally {
      setIsLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh]">
        <Loader2 className="h-10 w-10 animate-spin text-primary mb-4" />
        <span className="text-slate-500 font-medium">Checking authentication...</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] max-w-md mx-auto text-center px-6">
        <div className="p-4 bg-amber-50 rounded-full mb-6 ring-8 ring-amber-50/50">
          <ShieldCheck className="h-10 w-10 text-amber-600" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900">Authentication Required</h2>
        <p className="text-slate-500 mt-2 mb-8">
          Please log in with an administrator account to upload presentation templates.
        </p>
        <Button size="lg" className="w-full" onClick={() => router.push("/login")}>
          Return to Login
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-12 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-6">
        <div className="flex items-center gap-4">
          <Button
            variant="outline"
            size="icon"
            className="rounded-full hover:bg-slate-100 transition-colors"
            onClick={() => router.back()}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">New Template</h1>
            <p className="text-slate-500 text-sm md:text-base">Upload high-quality presentation templates for users.</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 mr-2">
            <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
              <Crown className="h-3 w-3 mr-1" /> Premium Creator
            </Badge>
          </div>
          <Button variant="ghost" onClick={() => router.back()} disabled={isLoading}>
            Discard
          </Button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column - Main Details */}
        <div className="lg:col-span-7 space-y-8">
          <Card className="border-slate-200 shadow-sm overflow-hidden">
            <CardHeader className="bg-slate-50/50 border-b">
              <CardTitle>Template Information</CardTitle>
              <CardDescription>Enter the basic details of your presentation template.</CardDescription>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              <div className="space-y-2">
                <Label htmlFor="title" className="text-sm font-semibold text-slate-700">
                  Template Title <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Modern Business Strategy Deck"
                  className="h-11 focus-visible:ring-primary"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description" className="text-sm font-semibold text-slate-700">Description</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the style, target audience, and contents of this template..."
                  className="min-h-[120px] resize-none focus-visible:ring-primary"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                <div className="space-y-2">
                  <Label htmlFor="category" className="text-sm font-semibold text-slate-700">
                    Category <span className="text-red-500">*</span>
                  </Label>
                  <Select value={categoryId} onValueChange={setCategoryId}>
                    <SelectTrigger className="h-11">
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((cat) => (
                        <SelectItem key={cat.id} value={String(cat.id)}>
                          {cat.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "p-2 rounded-lg transition-colors",
                      isPremium ? "bg-amber-100" : "bg-slate-200"
                    )}>
                      <Crown className={cn(
                        "h-5 w-5",
                        isPremium ? "text-amber-600" : "text-slate-600"
                      )} />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">Premium</p>
                      <p className="text-[10px] text-slate-500 uppercase font-semibold">Exclusivity</p>
                    </div>
                  </div>
                  <Switch
                    checked={isPremium}
                    onCheckedChange={setIsPremium}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Guidelines */}
          <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-6">
            <h3 className="text-indigo-900 font-bold flex items-center gap-2 mb-3">
              <Info className="h-5 w-5" /> Quality Guidelines
            </h3>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 text-indigo-700 text-sm">
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 shrink-0" /> Minimum 10 unique slides
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 shrink-0" /> High-resolution preview images
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 shrink-0" /> Editable charts and diagrams
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 shrink-0" /> Proper font licensing
              </li>
            </ul>
          </div>
        </div>

        {/* Right Column - File Assets */}
        <div className="lg:col-span-5 space-y-8">
          {/* PPT File Upload */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">PowerPoint Source</CardTitle>
              <CardDescription>Upload the .pptx or .ppt file.</CardDescription>
            </CardHeader>
            <CardContent>
              <div
                onDragOver={(e) => { e.preventDefault(); setIsDraggingPpt(true); }}
                onDragLeave={() => setIsDraggingPpt(false)}
                onDrop={handlePptDrop}
                className={cn(
                  "border-2 border-dashed rounded-2xl p-6 text-center transition-all duration-200",
                  isDraggingPpt 
                    ? "border-primary bg-primary/5 scale-[1.02]" 
                    : "border-slate-200 bg-slate-50/50 hover:bg-slate-50",
                  pptFile ? "border-orange-200 bg-orange-50/30" : ""
                )}
              >
                {pptFile ? (
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 text-left">
                      <div className="p-3 bg-orange-100 rounded-xl">
                        <FileText className="h-6 w-6 text-orange-600" />
                      </div>
                      <div className="max-w-[180px]">
                        <p className="text-sm font-bold text-slate-900 truncate">{pptFile.name}</p>
                        <p className="text-xs text-slate-500 font-medium uppercase">
                          {(pptFile.size / 1024 / 1024).toFixed(2)} MB
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="text-slate-400 hover:text-red-500"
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
                    <div className="flex flex-col items-center gap-3">
                      <div className="p-3 bg-white rounded-xl shadow-sm border border-slate-100">
                        <Upload className="h-6 w-6 text-primary" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-slate-900">Upload Presentation</p>
                        <p className="text-[11px] text-slate-500">PPTX or PPT files supported</p>
                      </div>
                    </div>
                  </label>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Preview Images */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="pb-3 flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg">Preview Images</CardTitle>
                <CardDescription>Showcase your template design.</CardDescription>
              </div>
              <Badge className="bg-slate-100 text-slate-600 border-slate-200">
                {previewImages.length}/5
              </Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <div
                onDragOver={(e) => { e.preventDefault(); setIsDraggingImages(true); }}
                onDragLeave={() => setIsDraggingImages(false)}
                onDrop={handleImageDrop}
                className={cn(
                  "border-2 border-dashed rounded-2xl p-6 text-center transition-all duration-200",
                  isDraggingImages 
                    ? "border-primary bg-primary/5" 
                    : "border-slate-200 bg-slate-50/50 hover:bg-slate-50",
                  previewImages.length >= 5 ? "opacity-50 cursor-not-allowed" : ""
                )}
              >
                <label className={cn(
                  "block",
                  previewImages.length >= 5 ? "cursor-not-allowed" : "cursor-pointer"
                )}>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleImageChange}
                    disabled={previewImages.length >= 5}
                  />
                  <div className="flex flex-col items-center gap-3">
                    <div className="p-3 bg-white rounded-xl shadow-sm border border-slate-100">
                      <ImageIcon className="h-6 w-6 text-primary" />
                    </div>
                    <p className="text-sm font-bold text-slate-900">Add Preview Slides</p>
                  </div>
                </label>
              </div>

              {/* Image Grid */}
              {previewUrls.length > 0 && (
                <div className="grid grid-cols-3 gap-3">
                  {previewUrls.map((url, index) => (
                    <div key={index} className="relative aspect-[4/3] rounded-xl overflow-hidden group border border-slate-200 shadow-sm">
                      <img
                        src={url}
                        alt={`Slide ${index + 1}`}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <button
                          type="button"
                          onClick={() => removePreviewImage(index)}
                          className="p-1.5 bg-red-500 text-white rounded-full hover:bg-red-600"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <Badge className="absolute bottom-1.5 left-1.5 bg-black/60 text-white text-[10px] h-5 min-w-5 flex items-center justify-center">
                        {index + 1}
                      </Badge>
                    </div>
                  ))}
                  {previewUrls.length < 5 && (
                    <button
                      type="button"
                      onClick={() => document.getElementById("image-input")?.click()}
                      className="aspect-[4/3] border-2 border-dashed border-slate-200 rounded-xl flex flex-col items-center justify-center text-slate-400 hover:border-slate-300 hover:text-slate-500 transition-all bg-slate-50/50"
                    >
                      <Plus className="h-6 w-6 mb-1" />
                      <span className="text-[10px] font-bold uppercase tracking-wider">Add More</span>
                      <input id="image-input" type="file" accept="image/*" className="hidden" onChange={handleImageChange} multiple />
                    </button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Submit Action */}
          <div className="pt-2">
            {!pptFile || !categoryId || !title ? (
              <div className="flex gap-2 p-3 bg-amber-50 rounded-xl border border-amber-100 text-amber-700 mb-4 animate-in slide-in-from-bottom-2">
                <AlertCircle className="h-5 w-5 shrink-0" />
                <p className="text-[11px] font-medium leading-tight">
                  Complete the required fields (*) and upload your presentation to publish this template.
                </p>
              </div>
            ) : null}
            
            <Button
              type="submit"
              size="lg"
              className="w-full h-14 text-lg font-extrabold shadow-xl shadow-primary/20 hover:translate-y-[-2px] transition-all"
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-5 w-5 mr-3 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <Check className="h-5 w-5 mr-2" />
                  Publish Template
                </>
              )}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

