"use client";

import React, { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth-store";
import { studyMaterialApi, departmentApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
  ArrowLeft,
  Loader2,
  Check,
  Bookmark,
  Book,
  FileDown,
  Info,
  ShieldCheck,
  AlertCircle
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function UploadStudyMaterialPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuthStore();
  const [isLoading, setIsLoading] = useState(false);
  const [departments, setDepartments] = useState<any[]>([]);
  
  // Form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<string>("short_note");
  const [departmentId, setDepartmentId] = useState<string>("all");
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Load departments on mount
  useEffect(() => {
    if (isAuthenticated) {
      loadDepartments();
    }
  }, [isAuthenticated]);

  const loadDepartments = async () => {
    try {
      const response = await departmentApi.getAll();
      setDepartments(response);
    } catch (error) {
      console.error("Failed to load departments:", error);
      toast.error("Failed to load departments");
    }
  };

  const handleFileDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      const selectedFile = files[0];
      // Basic validation
      if (selectedFile.size > 50 * 1024 * 1024) {
        toast.error("File size exceeds 50MB limit");
        return;
      }
      setFile(selectedFile);
    }
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      if (selectedFile.size > 50 * 1024 * 1024) {
        toast.error("File size exceeds 50MB limit");
        return;
      }
      setFile(selectedFile);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!title.trim()) {
      toast.error("Please enter a title");
      return;
    }
    
    if (!file) {
      toast.error("Please upload a file");
      return;
    }

    try {
      setIsLoading(true);
      
      const formData = new FormData();
      formData.append("title", title);
      formData.append("description", description);
      formData.append("type", type);
      if (departmentId && departmentId !== "all") {
        formData.append("department_id", departmentId);
      }
      formData.append("file", file);

      await studyMaterialApi.create(formData);
      
      toast.success("Study material uploaded successfully!");
      router.push("/admin/study-materials");
      router.refresh();
    } catch (error: any) {
      toast.error(error.message || "Failed to upload study material");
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
          You need to be logged in with administrative privileges to upload study materials.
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
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Upload Material</h1>
            <p className="text-slate-500 text-sm md:text-base">Add new blueprints, notes, or books to the library.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="px-3 py-1 bg-blue-50 text-blue-700 border-blue-200">
            Admin Portal
          </Badge>
          <Badge variant="outline" className="px-3 py-1 bg-slate-50 text-slate-700">
            Version 2.0
          </Badge>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column - Form Content */}
        <div className="lg:col-span-8 space-y-8">
          <Card className="border-slate-200 shadow-sm overflow-hidden border-t-4 border-t-primary">
            <CardHeader className="bg-slate-50/50">
              <CardTitle>Content Details</CardTitle>
              <CardDescription>Provide information about the study material you are uploading.</CardDescription>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              <div className="space-y-2">
                <Label htmlFor="title" className="text-sm font-semibold text-slate-700">
                  Title <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. 2024 Exam Blueprint - Clinical Medicine"
                  className="h-11 focus-visible:ring-primary transition-all"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description" className="text-sm font-semibold text-slate-700">Description</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Provide a brief overview of what this material contains..."
                  className="min-h-[120px] resize-none focus-visible:ring-primary transition-all"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                <div className="space-y-2">
                  <Label htmlFor="type" className="text-sm font-semibold text-slate-700">
                    Material Type <span className="text-red-500">*</span>
                  </Label>
                  <Select value={type} onValueChange={setType}>
                    <SelectTrigger className="h-11">
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="blueprint">Exam Blueprint</SelectItem>
                      <SelectItem value="short_note">Short Note</SelectItem>
                      <SelectItem value="book">Book / PDF</SelectItem>
                      <SelectItem value="other">Other Resources</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="department" className="text-sm font-semibold text-slate-700">Department</Label>
                  <Select value={departmentId} onValueChange={setDepartmentId}>
                    <SelectTrigger className="h-11">
                      <SelectValue placeholder="Select department" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Departments (General)</SelectItem>
                      {departments.map((dept) => (
                        <SelectItem key={dept.id} value={String(dept.id)}>
                          {dept.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Guidelines Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex gap-3 p-4 bg-blue-50 border border-blue-100 rounded-xl">
              <Info className="h-5 w-5 text-blue-600 shrink-0" />
              <div>
                <h4 className="text-sm font-bold text-blue-900">Upload Tips</h4>
                <p className="text-xs text-blue-700 mt-1 leading-relaxed">
                  Use clear, descriptive titles. Students search by title and department first.
                </p>
              </div>
            </div>
            <div className="flex gap-3 p-4 bg-slate-50 border border-slate-200 rounded-xl">
              <ShieldCheck className="h-5 w-5 text-slate-600 shrink-0" />
              <div>
                <h4 className="text-sm font-bold text-slate-900">Visibility</h4>
                <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                  Materials are instantly visible to students once uploaded. Double-check for accuracy.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column - File Upload & Submit */}
        <div className="lg:col-span-4 space-y-6">
          <Card className="border-slate-200 shadow-sm h-full flex flex-col">
            <CardHeader>
              <CardTitle className="text-lg">File Attachment</CardTitle>
              <CardDescription>Upload the document here.</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col gap-6">
              <div
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleFileDrop}
                className={cn(
                  "flex-1 border-2 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center text-center transition-all duration-200 min-h-[250px]",
                  isDragging 
                    ? "border-primary bg-primary/5 scale-[1.02] shadow-inner" 
                    : "border-slate-200 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-300",
                  file ? "border-green-200 bg-green-50/30" : ""
                )}
              >
                {file ? (
                  <div className="space-y-4 animate-in zoom-in-95 duration-200">
                    <div className="relative mx-auto">
                      <div className="p-4 bg-white rounded-2xl shadow-sm border border-green-100 ring-4 ring-green-50">
                        <FileDown className="h-10 w-10 text-green-600" />
                      </div>
                      <button
                        type="button"
                        onClick={() => setFile(null)}
                        className="absolute -top-2 -right-2 p-1 bg-red-100 text-red-600 rounded-full hover:bg-red-200 transition-colors shadow-sm"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="space-y-1">
                      <p className="font-bold text-slate-900 truncate max-w-[220px] mx-auto px-2">
                        {file.name}
                      </p>
                      <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                        {(file.size / 1024 / 1024).toFixed(2)} MB
                      </p>
                    </div>
                    <Badge variant="outline" className="bg-white text-green-700 border-green-200 font-semibold px-3">
                      Ready to Upload
                    </Badge>
                  </div>
                ) : (
                  <label className="cursor-pointer w-full group">
                    <input
                      type="file"
                      className="hidden"
                      onChange={handleFileChange}
                      accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
                    />
                    <div className="flex flex-col items-center gap-4">
                      <div className="p-4 bg-white rounded-2xl shadow-sm border border-slate-100 group-hover:scale-110 transition-transform duration-300">
                        <Upload className="h-8 w-8 text-primary" />
                      </div>
                      <div className="space-y-2">
                        <p className="text-sm font-bold text-slate-900">
                          Click or drag to upload
                        </p>
                        <p className="text-xs text-slate-500 max-w-[180px] mx-auto leading-relaxed">
                          PDF, Word, or PowerPoint files up to 50MB.
                        </p>
                      </div>
                    </div>
                  </label>
                )}
              </div>

              <div className="space-y-3">
                <Button
                  type="submit"
                  size="lg"
                  className="w-full h-12 text-base font-bold shadow-md shadow-primary/20 hover:translate-y-[-2px] transition-all"
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Check className="h-5 w-5 mr-2" />
                      Publish Material
                    </>
                  )}
                </Button>
                
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                  onClick={() => router.back()}
                  disabled={isLoading}
                >
                  Cancel
                </Button>
              </div>
              
              {!file && (
                <div className="flex items-center gap-2 p-3 bg-amber-50 rounded-lg border border-amber-100 text-amber-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <p className="text-[10px] font-medium leading-tight">
                    You must select a file before you can publish this material.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  );
}

