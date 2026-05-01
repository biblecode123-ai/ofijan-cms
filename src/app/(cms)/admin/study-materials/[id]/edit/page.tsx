"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { useAuthStore } from "@/store/auth-store";
import { studyMaterialApi, departmentApi, type StudyMaterial } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import {
  ArrowLeft,
  Loader2,
  Check,
  FileDown,
  X,
  Save
} from "lucide-react";

export default function EditStudyMaterialPage() {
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
  const [type, setType] = useState<string>("");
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
      
      setMaterial(mat);
      setDepartments(deps);
      
      setTitle(mat.title || "");
      setDescription(mat.description || "");
      setType(mat.type || "");
      setDepartmentId(mat.department_id?.toString() || "");
    } catch (error) {
      toast.error("Failed to load material data");
      router.push("/admin/study-materials");
    } finally {
      setIsFetching(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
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
      formData.append("type", type);
      if (departmentId) {
        formData.append("department_id", departmentId);
      }
      if (file) {
        formData.append("file", file);
      }

      await studyMaterialApi.update(id, formData);
      
      toast.success("Study material updated successfully!");
      router.push("/admin/study-materials");
    } catch (error: any) {
      toast.error(error.message || "Failed to update study material");
    } finally {
      setIsLoading(false);
    }
  };

  if (authLoading || isFetching) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <span className="ml-2 text-slate-500">Loading material details...</span>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Button
          variant="outline"
          size="icon"
          onClick={() => router.back()}
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Edit Study Material</h1>
          <p className="text-slate-500">Update material information or replace the file.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">Title *</Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="type">Material Type *</Label>
                  <select
                    id="type"
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                    className="w-full px-3 py-2 border rounded-md text-sm"
                    required
                  >
                    <option value="blueprint">Exam Blueprint</option>
                    <option value="short_note">Short Note</option>
                    <option value="book">Book / PDF</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="department">Department (Optional)</Label>
                  <select
                    id="department"
                    value={departmentId}
                    onChange={(e) => setDepartmentId(e.target.value)}
                    className="w-full px-3 py-2 border rounded-md text-sm"
                  >
                    <option value="">All Departments</option>
                    {departments.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Current File</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 mb-4">
                <div className="flex items-center gap-3">
                  <FileDown className="h-5 w-5 text-blue-600" />
                  <div className="text-xs truncate">
                    <p className="font-medium text-slate-900 truncate">{material?.original_filename}</p>
                    <p className="text-slate-500">{(material?.file_size ? material.file_size / 1024 / 1024 : 0).toFixed(2)} MB</p>
                  </div>
                </div>
              </div>

              <Label className="text-xs text-slate-500 mb-2 block">Replace File (Optional)</Label>
              <div className="border border-dashed border-slate-200 rounded-lg p-4 text-center">
                {file ? (
                  <div className="text-xs">
                    <p className="font-medium truncate">{file.name}</p>
                    <Button variant="link" size="sm" className="text-red-500 h-6" onClick={() => setFile(null)}>
                      <X className="h-3 w-3 mr-1" /> Remove
                    </Button>
                  </div>
                ) : (
                  <label className="cursor-pointer">
                    <input type="file" className="hidden" onChange={handleFileChange} />
                    <span className="text-xs text-blue-600 font-medium">Click to select new file</span>
                  </label>
                )}
              </div>

              <Button
                type="submit"
                className="w-full mt-6"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    Save Changes
                  </>
                )}
              </Button>
              
              <Button
                type="button"
                variant="ghost"
                className="w-full mt-2"
                onClick={() => router.back()}
                disabled={isLoading}
              >
                Cancel
              </Button>
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  );
}
