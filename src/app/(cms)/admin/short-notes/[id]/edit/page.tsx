"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { useAuthStore } from "@/store/auth-store";
import { studyMaterialApi, departmentApi, type StudyMaterial } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  ArrowLeft,
  Loader2,
  Check,
  FileDown,
  X,
  Save,
  Bookmark,
  ShieldCheck,
  FileText,
  Upload
} from "lucide-react";

export default function EditShortNotePage() {
  const router = useRouter();
  const params = useParams();
  const id = parseInt(params.id as string);
  const { isAuthenticated, isLoading: authLoading } = useAuthStore();
  
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [departments, setDepartments] = useState<any[]>([]);
  const [material, setMaterial] = useState<StudyMaterial | null>(null);
  
  // Form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [departmentId, setDepartmentId] = useState<string>("");
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    if (isAuthenticated) {
      loadData();
    }
  }, [isAuthenticated, id]);

  const loadData = async () => {
    try {
      setIsFetching(true);
      const [matsRes, depsRes] = await Promise.all([
        studyMaterialApi.getById(id),
        departmentApi.getAll(),
      ]);
      
      const mat = (matsRes as any).data || matsRes;
      const deps = Array.isArray(depsRes) ? depsRes : (depsRes as any).data || [];
      
      if (mat.type !== "short_note") {
        toast.error("This material is not a short note");
        router.push("/admin/short-notes");
        return;
      }
      
      setMaterial(mat);
      setDepartments(deps);
      
      setTitle(mat.title || "");
      setDescription(mat.description || "");
      setDepartmentId(mat.department_id?.toString() || "all");
    } catch (error) {
      toast.error("Failed to load short note data");
      router.push("/admin/short-notes");
    } finally {
      setIsFetching(false);
    }
  };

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

    try {
      setIsLoading(true);
      
      const formData = new FormData();
      formData.append("title", title);
      formData.append("description", description);
      formData.append("type", "short_note"); // Preserve short_note type
      if (departmentId && departmentId !== "all") {
        formData.append("department_id", departmentId);
      }
      if (file) {
        formData.append("file", file);
      }

      await studyMaterialApi.update(id, formData);
      
      toast.success("Short note updated successfully!");
      router.push("/admin/short-notes");
    } catch (error: any) {
      toast.error(error.message || "Failed to update short note");
    } finally {
      setIsLoading(false);
    }
  };

  if (authLoading || isFetching) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh]">
        <Loader2 className="h-10 w-10 animate-spin text-amber-500 mb-4" />
        <span className="text-slate-500 font-medium">Loading short note details...</span>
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
          You need to be logged in with administrative privileges to manage short notes.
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
              <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Edit Short Note</h1>
            </div>
            <p className="text-slate-500 text-sm md:text-base mt-1">Update details or replace the attached document.</p>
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
              <CardDescription>Update name, description or department assignment.</CardDescription>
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
                <select
                  id="department"
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  className="flex h-11 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-500"
                >
                  <option value="all">All Departments (General)</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={String(dept.id)}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column - File Upload & Submit */}
        <div className="lg:col-span-4 space-y-6">
          <Card className="border-slate-200 shadow-sm flex flex-col">
            <CardHeader>
              <CardTitle className="text-lg">Document Status</CardTitle>
              <CardDescription>View current document or upload a replacement.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Current File Panel */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-white rounded-lg border border-slate-100 shadow-sm text-amber-600">
                    <FileText className="h-6 w-6" />
                  </div>
                  <div className="text-xs truncate flex-1">
                    <p className="font-bold text-slate-900 truncate">{material?.original_filename || "Document File"}</p>
                    <p className="text-slate-500 font-medium mt-0.5">
                      {(material?.file_size ? material.file_size / 1024 / 1024 : 0).toFixed(2)} MB
                    </p>
                  </div>
                </div>
              </div>

              {/* Replace File Dropzone */}
              <div className="space-y-2">
                <Label className="text-sm font-semibold text-slate-700">Replace Document (Optional)</Label>
                <div className="border border-dashed border-slate-200 rounded-xl p-4 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-300 transition-all text-center">
                  {file ? (
                    <div className="space-y-2">
                      <div className="font-medium text-xs text-slate-900 truncate px-2">{file.name}</div>
                      <div className="text-[10px] text-slate-400 font-bold uppercase">{(file.size / 1024 / 1024).toFixed(2)} MB</div>
                      <Button 
                        variant="link" 
                        size="sm" 
                        className="text-red-500 h-6 text-xs p-0 font-bold" 
                        onClick={() => setFile(null)}
                      >
                        <X className="h-3.5 w-3.5 mr-1 inline" /> Remove Replacement
                      </Button>
                    </div>
                  ) : (
                    <label className="cursor-pointer block py-4">
                      <input type="file" className="hidden" onChange={handleFileChange} accept=".pdf,.doc,.docx,.ppt,.pptx" />
                      <Upload className="h-6 w-6 text-amber-500 mx-auto mb-2" />
                      <span className="text-xs text-amber-600 font-bold hover:text-amber-700">Click to select replacement file</span>
                    </label>
                  )}
                </div>
              </div>

              <div className="space-y-3 pt-4 border-t">
                <Button
                  type="submit"
                  size="lg"
                  className="w-full h-12 text-base font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-md shadow-amber-500/20 hover:translate-y-[-2px] transition-all"
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="h-5 w-5 mr-2" />
                      Save Changes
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
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  );
}
