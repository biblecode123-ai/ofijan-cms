"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { examApi, categoryApi, examModeApi, type ExamCategory, type ExamMode } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner"; 
import { 
  ArrowLeft, 
  Save, 
  Loader2, 
  Clock,
  Settings,
  FileText
} from "lucide-react";

interface ExamFormData {
  exam_title: string;
  description?: string;
  category_id: number;
  password?: string;
  exam_mode_id: number;
  total_time: number;
  points_per_question: number | null;
}

export default function CreateExamPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<ExamFormData>({
    exam_title: "",
    description: "",
    category_id: 0,
    password: "",
    exam_mode_id: 0,
    total_time: 60,
    points_per_question: 1,
  });

  const [examModes, setExamModes] = useState<ExamMode[]>([]);
  const [categories, setCategories] = useState<ExamCategory[]>([]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      // Fetch categories and modes
      const [categoriesData, modesData] = await Promise.all([
        categoryApi.getAll(),
        examModeApi.getAll()
      ]);
      setCategories(categoriesData || []);
      setExamModes(modesData || []);
    } catch (err) {
      console.error("Failed to fetch data:", err);
      toast.error("Failed to load data");
    }
  };

  const handleInputChange = (field: keyof ExamFormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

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

    if (formData.total_time < 1) {
      toast.error("Total time must be at least 1 minute");
      return;
    }

    // If daily-quiz category, require quiz_date
    const selectedCategory = categories.find((c: ExamCategory) => c.id === formData.category_id);
    if (selectedCategory?.slug === "daily-quiz") {
      toast.error("Please select a quiz date for daily quiz exams.");
      return;
    }

    // If Real Exam category, require password
    if (selectedCategory?.name === "Real Exam" && !formData.password?.trim()) {
      toast.error("Password is required for Real Exam category.");
      return;
    }

    try {
      setLoading(true);

      // Create the exam - matching the new migration structure
      const examData = {
        exam_title: formData.exam_title,
        description: formData.description,
        category_id: formData.category_id,
        password: formData.password || undefined,
        exam_mode_id: formData.exam_mode_id || undefined,
        total_time: formData.total_time,
        points_per_question: formData.points_per_question || undefined,
      };

      await examApi.create(examData);
      toast.success("Exam created successfully!");

      // Navigate back to exams list
      router.push("/admin/exams");
    } catch (err: any) {
      console.error("Failed to create exam:", err);
      toast.error(err.message || "Failed to create exam");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button 
          variant="ghost" 
          size="icon"
          onClick={() => router.push("/admin/exams")}
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Create New Exam</h1>
          <p className="text-slate-500">Fill in the details to create a new exam</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Exam Details */}
          <div className="lg:col-span-2 space-y-6">
            {/* Basic Info Card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="h-5 w-5" />
                  Basic Information
                </CardTitle>
                <CardDescription>
                  Enter the basic details for your exam
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Exam Title */}
                <div className="grid gap-2">
                  <Label htmlFor="exam_title">Exam Title <span className="text-red-500">*</span></Label>
                  <Input
                    id="exam_title"
                    placeholder="e.g., Mathematics Final Exam"
                    value={formData.exam_title}
                    onChange={(e) => handleInputChange("exam_title", e.target.value)}
                    required
                  />
                </div>

                {/* Description */}
                <div className="grid gap-2">
                  <Label htmlFor="description">Description (Optional)</Label>
                  <Textarea
                    id="description"
                    placeholder="Enter exam description..."
                    value={formData.description}
                    onChange={(e) => handleInputChange("description", e.target.value)}
                    rows={3}
                  />
                </div>

                {/* Category and Type */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="category">Category <span className="text-red-500">*</span></Label>
                    <select
                      id="category"
                      className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                      value={formData.category_id}
                      onChange={(e) => handleInputChange("category_id", Number(e.target.value))}
                      required
                    >
                      <option value={0}>Select a category</option>
                      {categories.map((cat: ExamCategory) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name || cat.category_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="exam_mode">Exam Mode</Label>
                    <select
                      id="exam_mode"
                      className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                      value={formData.exam_mode_id}
                      onChange={(e) => handleInputChange("exam_mode_id", Number(e.target.value))}
                    >
                      <option value={0}>Standard Mode</option>
                      {examModes.map((mode) => (
                        <option key={mode.id} value={mode.id}>
                          {mode.name.replace('_', ' ')}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="password">
                    Exam Password 
                    {categories.find((c: ExamCategory) => c.id === formData.category_id)?.name === "Real Exam" && (
                      <span className="text-red-500">*</span>
                    )}
                  </Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder={categories.find((c: ExamCategory) => c.id === formData.category_id)?.name === "Real Exam" ? "Required for real exams" : "Optional password"}
                    value={formData.password}
                    onChange={(e) => handleInputChange("password", e.target.value)}
                    required={categories.find((c: ExamCategory) => c.id === formData.category_id)?.name === "Real Exam"}
                  />
                  <p className="text-xs text-slate-500">
                    Set a password to restrict access to this exam. Required for Real Exam category.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Exam Settings Card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-5 w-5" />
                  Exam Settings
                </CardTitle>
                <CardDescription>
                  Configure time limits and points
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Total Time */}
                  <div className="grid gap-2">
                    <Label htmlFor="total_time">Total Time (minutes) <span className="text-red-500">*</span></Label>
                    <Input
                      id="total_time"
                      type="number"
                      min={1}
                      max={180}
                      value={formData.total_time}
                      onChange={(e) => handleInputChange("total_time", Number(e.target.value))}
                      required
                    />
                    <p className="text-xs text-slate-500">Duration in minutes</p>
                  </div>

                  {/* Points per Question */}
                  <div className="grid gap-2">
                    <Label htmlFor="points_per_question">Points per Question</Label>
                    <Input
                      id="points_per_question"
                      type="number"
                      min={1}
                      max={10}
                      value={formData.points_per_question || ""}
                      onChange={(e) => handleInputChange("points_per_question", e.target.value ? Number(e.target.value) : null)}
                      placeholder="Optional"
                    />
                    <p className="text-xs text-slate-500">Leave empty for default (1 point)</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Summary & Actions */}
          <div className="space-y-6">
            {/* Summary Card */}
            <Card>
              <CardHeader>
                <CardTitle>Exam Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-slate-600">Title</span>
                  <span className="font-medium text-slate-900 truncate max-w-[150px]">
                    {formData.exam_title || "Not set"}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-600">Category</span>
                  <span className="font-medium text-slate-900 text-sm">
                    {categories.find((c: ExamCategory) => c.id === formData.category_id)?.category_name || "Not selected"}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-600">Password</span>
                  <span className="text-sm font-medium text-slate-900">
                    {formData.password ? "Yes (Hidden)" : "No"}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-600">Exam Mode</span>
                  <span className="font-medium text-slate-900 text-sm capitalize">
                    {examModes.find(m => m.id === formData.exam_mode_id)?.name.replace('_', ' ') || "Standard"}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-600">Duration</span>
                  <span className="font-medium text-slate-900">{formData.total_time} min</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-600">Points/Question</span>
                  <span className="font-medium text-slate-900">
                    {formData.points_per_question || "Default (1)"}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Action Buttons */}
            <div className="flex flex-col gap-2">
              <Button type="submit" disabled={loading} className="w-full">
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Save className="mr-2 h-4 w-4" />
                    Create Exam
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push("/admin/exams")}
                className="w-full"
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
