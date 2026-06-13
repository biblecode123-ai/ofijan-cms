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
  ArrowLeft,
  Loader2,
  Check,
  Bookmark,
  Info,
  ShieldCheck,
  AlertCircle,
  FileText
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function CreateShortNotePage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuthStore();
  const [isLoading, setIsLoading] = useState(false);
  const [departments, setDepartments] = useState<any[]>([]);
  
  // Form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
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
      setDepartments(Array.isArray(response) ? response : (response as any).data || []);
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
      formData.append("type", "short_note"); // Automatically set type as short_note
      if (departmentId && departmentId !== "all") {
        formData.append("department_id", departmentId);
      }
      formData.append("file", file);

      await studyMaterialApi.create(formData);
      
      toast.success("Short note uploaded successfully!");
      router.push("/admin/short-notes");
      router.refresh();
    } catch (error: any) {
      toast.error(error.message || "Failed to upload short note");
    } finally {
      setIsLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh]">
        <Loader2 className="h-10 w-10 animate-spin text-amber-500 mb-4" />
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
          You need to be logged in with administrative privileges to upload short notes.
        </p>
        <Button size="lg" className="w-full bg-amber-500 hover:bg-amber-600 text-white" onClick={() => router.push("/login")}>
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
            <div className="flex items-center gap-2">
              <Bookmark className="h-6 w-6 text-amber-500" />
              <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">New Short Note</h1>
            </div>
            <p className="text-slate-500 text-sm md:text-base mt-1">Upload a quick-reference study document for students.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="px-3 py-1 bg-amber-50 text-amber-700 border-amber-200">
            Admin Workspace
          </Badge>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column - Form Content */}
        <div className="lg:col-span-8 space-y-8">
          <Card className="border-slate-200 shadow-sm overflow-hidden border-t-4 border-t-amber-500">
            <CardHeader className="bg-slate-50/50">
              <CardTitle>Short Note Details</CardTitle>
              <CardDescription>Provide metadata for this short note to help students search for it.</CardDescription>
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
                  placeholder="e.g. Cardiology Core Concepts"
                  className="h-11 focus-visible:ring-amber-500 transition-all border-slate-200"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description" className="text-sm font-semibold text-slate-700">Description</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief summary of topics covered in this short note..."
                  className="min-h-[120px] resize-none focus-visible:ring-amber-500 transition-all border-slate-200"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="department" className="text-sm font-semibold text-slate-700">Department</Label>
                <Select value={departmentId} onValueChange={setDepartmentId}>
                  <SelectTrigger className="h-11 border-slate-200 focus:ring-amber-500">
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
            </CardContent>
          </Card>

          {/* Guidelines Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex gap-3 p-4 bg-amber-50/50 border border-amber-100 rounded-xl">
              <Info className="h-5 w-5 text-amber-600 shrink-0" />
              <div>
                <h4 className="text-sm font-bold text-amber-950">Quick Reference</h4>
                <p className="text-xs text-amber-800 mt-1 leading-relaxed">
                  Short notes are designed for rapid review. Keep them concise and focused on high-yield exam topics.
                </p>
              </div>
            </div>
            <div className="flex gap-3 p-4 bg-slate-50 border border-slate-200 rounded-xl">
              <ShieldCheck className="h-5 w-5 text-slate-600 shrink-0" />
              <div>
                <h4 className="text-sm font-bold text-slate-900">Immediate Publish</h4>
                <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                  Once uploaded, short notes will be instantly searchable in the student app dashboard under their respective departments.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column - File Upload & Submit */}
        <div className="lg:col-span-4 space-y-6">
          <Card className="border-slate-200 shadow-sm h-full flex flex-col">
            <CardHeader>
              <CardTitle className="text-lg">Document Attachment</CardTitle>
              <CardDescription>Select or drop your PDF/Word resource.</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col gap-6">
              <div
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleFileDrop}
                className={cn(
                  "flex-1 border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center text-center transition-all duration-200 min-h-[220px]",
                  isDragging 
                    ? "border-amber-500 bg-amber-500/5 scale-[1.02] shadow-inner" 
                    : "border-slate-200 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-300",
                  file ? "border-amber-200 bg-amber-50/20" : ""
                )}
              >
                {file ? (
                  <div className="space-y-4 animate-in zoom-in-95 duration-200">
                    <div className="relative mx-auto">
                      <div className="p-4 bg-white rounded-2xl shadow-sm border border-amber-100 ring-4 ring-amber-50">
                        <FileText className="h-10 w-10 text-amber-600" />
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
                      <p className="font-bold text-slate-900 truncate max-w-[200px] mx-auto px-2">
                        {file.name}
                      </p>
                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        {(file.size / 1024 / 1024).toFixed(2)} MB
                      </p>
                    </div>
                    <Badge variant="outline" className="bg-white text-amber-700 border-amber-200 font-semibold px-3">
                      Ready to Publish
                    </Badge>
                  </div>
                ) : (
                  <label className="cursor-pointer w-full group">
                    <input
                      type="file"
                      className="hidden"
                      onChange={handleFileChange}
                      accept=".pdf,.doc,.docx,.ppt,.pptx"
                    />
                    <div className="flex flex-col items-center gap-4">
                      <div className="p-4 bg-white rounded-2xl shadow-sm border border-slate-100 group-hover:scale-110 transition-transform duration-300">
                        <Upload className="h-8 w-8 text-amber-500" />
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
                  className="w-full h-12 text-base font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-md shadow-amber-500/20 hover:translate-y-[-2px] transition-all"
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                      Publishing...
                    </>
                  ) : (
                    <>
                      <Check className="h-5 w-5 mr-2" />
                      Publish Short Note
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
                <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-100 rounded-lg text-amber-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <p className="text-[10px] font-medium leading-tight">
                    Please upload a PDF/Word file to save this short note.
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
