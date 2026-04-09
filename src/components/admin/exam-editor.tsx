"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { categoryApi, examApi, ExamCategory } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { toast } from "sonner";
import { 
  ArrowLeft, 
  Save, 
  Loader2, 
  Clock,
  Settings,
  FileText,
  ChevronRight,
  ShieldCheck,
  Layout
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

interface ExamFormData {
  exam_title: string;
  description?: string;
  category_id: number;
  password?: string;
  total_time: number;
}

interface ExamEditorProps {
  role: "admin" | "encoder" | "teacher";
  initialData?: any;
  isEditing?: boolean;
}

export function ExamEditor({ role, initialData, isEditing = false }: ExamEditorProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<ExamFormData>({
    exam_title: initialData?.exam_title || "",
    description: initialData?.description || "",
    category_id: initialData?.category_id || 0,
    password: initialData?.password || "",
    total_time: initialData?.total_time || 60,
  });

  const [categories, setCategories] = useState<ExamCategory[]>([]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const categoriesData = await categoryApi.getAll();
      let allCategories: ExamCategory[] = [];
      if (Array.isArray(categoriesData)) {
        allCategories = categoriesData;
      } else if (categoriesData && typeof categoriesData === 'object') {
        allCategories = (categoriesData as any).categories ?? (categoriesData as any).data ?? [];
      }
      setCategories(allCategories || []);
    } catch (err) {
      console.error("Failed to fetch categories:", err);
      toast.error("Failed to load categories");
    }
  };

  const handleInputChange = (field: keyof ExamFormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const isRealExamCategory = (categoryId: number) => {
    const cat = categories.find((c: ExamCategory) => c.id === categoryId);
    if (!cat) return false;
    const name = cat.name || cat.category_name || '';
    return name.toLowerCase() === 'real exam';
  };

  const basePath = `/${role}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.exam_title.trim()) {
      toast.error("Please enter an exam title");
      return;
    }

    if (!formData.category_id) {
      toast.error("Please select a category");
      return;
    }

    if (isRealExamCategory(formData.category_id) && !formData.password?.trim()) {
      toast.error("Password is required for Real Exam category.");
      return;
    }

    try {
      setLoading(true);
      const examData = {
        exam_title: formData.exam_title,
        description: formData.description,
        category_id: formData.category_id,
        password: formData.password || undefined,
        total_time: formData.total_time,
        questions: [],
      };

      let res;
      if (isEditing && initialData?.id) {
        res = await examApi.update(initialData.id, examData);
        toast.success("Exam updated successfully!");
      } else {
        res = await examApi.create(examData);
        toast.success("Exam created successfully!");
      }

      if (res?.id) {
        router.push(`${basePath}/exams/${res.id}/questions`);
      } else {
        router.push(`${basePath}/exams`);
      }
    } catch (err: any) {
      toast.error(err.message || `Failed to ${isEditing ? 'update' : 'create'} exam`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 p-4 md:p-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Premium Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white/40 dark:bg-slate-900/40 backdrop-blur-md p-6 rounded-3xl border border-white/20 shadow-xl shadow-indigo-500/5">
        <div className="flex items-center gap-4">
          <Button 
            variant="ghost" 
            size="icon"
            onClick={() => router.push(`${basePath}/exams`)}
            className="rounded-2xl hover:bg-white/60 dark:hover:bg-slate-800/60"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-500 uppercase tracking-widest mb-1">
              <Layout className="h-3 w-3" />
              Content Management
              <ChevronRight className="h-3 w-3" />
              Exams
            </div>
            <h1 className="text-3xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-violet-600 dark:from-indigo-400 dark:to-violet-400">
              {isEditing ? "Edit Exam" : "Create New Exam"}
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-3">
            <Button
                variant="outline"
                onClick={() => router.push(`${basePath}/exams`)}
                className="rounded-2xl border-slate-200 dark:border-slate-800"
            >
                Cancel
            </Button>
            <Button 
                onClick={handleSubmit}
                disabled={loading}
                className="rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white shadow-lg shadow-indigo-500/25 border-none px-8 font-bold"
            >
                {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                {isEditing ? "Save Changes" : "Create Exam"}
            </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Details Card */}
        <div className="lg:col-span-2 space-y-8">
          <Card className="border-none shadow-2xl shadow-slate-200/50 dark:shadow-none bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl rounded-[2.5rem] overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-indigo-50/50 to-violet-50/50 dark:from-indigo-950/20 dark:to-violet-950/20 border-b border-indigo-100/20 py-8 px-8">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 rounded-2xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
                    <FileText className="h-6 w-6" />
                </div>
                <CardTitle className="text-2xl font-bold text-slate-900 dark:text-slate-50">Exam Details</CardTitle>
              </div>
              <CardDescription className="text-slate-500 dark:text-slate-400">Provide the basic identifying information for your exam.</CardDescription>
            </CardHeader>
            <CardContent className="p-8 space-y-8">
              {/* Exam Title */}
              <div className="grid gap-3">
                <Label htmlFor="exam_title" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Exam Title</Label>
                <Input
                  id="exam_title"
                  placeholder="e.g. Higher Education Entrance Math 2024"
                  value={formData.exam_title}
                  onChange={(e) => handleInputChange("exam_title", e.target.value)}
                  className="rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 text-lg focus:ring-indigo-500 transition-all font-medium"
                  required
                />
              </div>

              {/* Category */}
              <div className="grid gap-3">
                <Label htmlFor="category" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Category</Label>
                <Select
                  value={String(formData.category_id)}
                  onValueChange={(val) => handleInputChange("category_id", Number(val))}
                >
                  <SelectTrigger className="rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 focus:ring-indigo-500">
                    <SelectValue placeholder="Select a category" />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl border-slate-200 dark:border-slate-800 shadow-2xl backdrop-blur-xl bg-white/95 dark:bg-slate-900/95">
                    {categories.map((cat: ExamCategory) => (
                      <SelectItem key={cat.id} value={String(cat.id)} className="rounded-xl my-1 focus:bg-indigo-50 dark:focus:bg-indigo-900/30">
                        {cat.name || cat.category_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Description */}
              <div className="grid gap-3">
                <Label htmlFor="description" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Internal Description</Label>
                <Textarea
                  id="description"
                  placeholder="Enter context or internal notes for this exam..."
                  value={formData.description}
                  onChange={(e) => handleInputChange("description", e.target.value)}
                  rows={4}
                  className="rounded-2xl bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 focus:ring-indigo-500 resize-none transition-all"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar Settings Card */}
        <div className="space-y-8">
          <Card className="border-none shadow-2xl shadow-slate-200/50 dark:shadow-none bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl rounded-[2.5rem] overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-indigo-50/50 to-violet-50/50 dark:from-indigo-950/20 dark:to-violet-950/20 border-b border-indigo-100/20 py-8 px-8">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 rounded-2xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
                    <Clock className="h-6 w-6" />
                </div>
                <CardTitle className="text-2xl font-bold text-slate-900 dark:text-slate-50">Settings</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="p-8 space-y-8">
              {/* Duration */}
              <div className="grid gap-3">
                <Label htmlFor="total_time" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Duration (Minutes)</Label>
                <div className="relative">
                  <Input
                    id="total_time"
                    type="number"
                    min={1}
                    max={300}
                    value={formData.total_time}
                    onChange={(e) => handleInputChange("total_time", Number(e.target.value))}
                    className="rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 pl-12 text-lg focus:ring-indigo-500 transition-all font-mono"
                    required
                  />
                  <Clock className="absolute left-4 top-4.5 h-5 w-5 text-slate-400" />
                </div>
              </div>

              {/* Password */}
              {isRealExamCategory(formData.category_id) && (
                <div className="grid gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <Label htmlFor="password" title="Required for Real Exam" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1 flex items-center justify-between">
                        Exam Password
                        <ShieldCheck className="h-4 w-4 text-indigo-500" />
                    </Label>
                    <Input
                        id="password"
                        type="password"
                        placeholder="Secure password..."
                        value={formData.password}
                        onChange={(e) => handleInputChange("password", e.target.value)}
                        className="rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 focus:ring-indigo-500"
                        required
                    />
                </div>
              )}
            </CardContent>
            <CardFooter className="p-8 bg-slate-50/50 dark:bg-slate-800/20 border-t border-slate-100/50 dark:border-slate-800">
                <div className="w-full space-y-4">
                    <div className="flex justify-between text-xs font-bold text-slate-500 uppercase tracking-widest">
                        <span>Status</span>
                        <span className="text-emerald-500 flex items-center gap-1">
                            <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Ready
                        </span>
                    </div>
                </div>
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
}
