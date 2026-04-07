"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { examApi, categoryApi, type ExamCategory } from "@/lib/api";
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
  total_time: number;
}

export default function TeacherCreateExamPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<ExamFormData>({
    exam_title: "",
    description: "",
    category_id: 0,
    password: "",
    total_time: 60,
  });

  const [categories, setCategories] = useState<ExamCategory[]>([]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      console.log('[Teacher Create Exam] Fetching categories...');
      
      // Try to fetch categories with better error handling
      let categoriesData;
      try {
        categoriesData = await categoryApi.getAll();
        console.log('[Teacher Create Exam] Categories response:', categoriesData);
      } catch (apiError: any) {
        console.error('[Teacher Create Exam] API Error:', apiError);
        
        // Check if it's a 500 error (backend down)
        if (apiError.message?.includes('500') || apiError.status === 500) {
          toast.error("Production backend server is experiencing issues. Please try again in a few minutes.");
        } else {
          toast.error("Cannot connect to production backend. Please check your internet connection.");
        }
        
        // If API fails, try to use mock data as fallback
        const mockCategories = [
          { id: 1, name: 'Real Exam', category_name: 'Real Exam', is_active: true, created_at: new Date().toISOString() },
          { id: 2, name: 'Practice Quiz', category_name: 'Practice Quiz', is_active: true, created_at: new Date().toISOString() },
          { id: 3, name: 'Daily Quiz', category_name: 'Daily Quiz', is_active: true, created_at: new Date().toISOString() }
        ];
        
        console.log('[Teacher Create Exam] Using mock categories as fallback:', mockCategories);
        setCategories(mockCategories.filter(cat => cat.name?.toLowerCase().includes('exam')));
        toast.warning("Using offline categories. Backend may not be available.");
        return;
      }
      
      // Handle different response formats
      let allCategories: ExamCategory[] = [];
      if (Array.isArray(categoriesData)) {
        allCategories = categoriesData;
      } else if (categoriesData && typeof categoriesData === 'object') {
        allCategories = (categoriesData as any).categories ?? (categoriesData as any).data ?? [];
      }
      
      console.log('[Teacher Create Exam] All categories:', allCategories);
      
      // If no categories from API, use mock data
      if (allCategories.length === 0) {
        console.warn('[Teacher Create Exam] No categories from API, using mock data');
        const mockCategories = [
          { id: 1, name: 'Real Exam', category_name: 'Real Exam', is_active: true, created_at: new Date().toISOString() },
          { id: 2, name: 'Practice Quiz', category_name: 'Practice Quiz', is_active: true, created_at: new Date().toISOString() }
        ];
        setCategories(mockCategories.filter(cat => cat.name?.toLowerCase().includes('exam')));
        toast.warning("No categories found from backend. Using offline data.");
        return;
      }
      
      // TEACHER RESTRICTION: Only allow Real Exam category
      // Check for multiple possible real exam category names
      const realExamCategories = allCategories.filter((cat: ExamCategory) => {
        const name = (cat.name || cat.category_name || '').toLowerCase().trim();
        console.log(`[Teacher Create Exam] Checking category "${name}"`);
        // Check for various real exam name variations
        const isRealExam = name === 'real exam' || 
                           name === 'real exams' || 
                           name.includes('real exam') ||
                           name === 'exam' ||
                           name.includes('exam');
        console.log(`[Teacher Create Exam] Category "${name}" isRealExam:`, isRealExam);
        return isRealExam;
      });
      
      console.log('[Teacher Create Exam] Real exam categories available:', realExamCategories);
      
      // If no real exam category found, show all categories as fallback
      if (realExamCategories.length === 0) {
        console.warn('[Teacher Create Exam] No Real Exam category found, showing all categories as fallback');
        setCategories(allCategories);
        toast.warning("No Real Exam category found. Showing all categories. Please select Real Exam if available.");
      } else {
        setCategories(realExamCategories);
      }
    } catch (err) {
      console.error("[Teacher Create Exam] Failed to fetch data:", err);
      
      // Final fallback - use mock data
      const mockCategories = [
        { id: 1, name: 'Real Exam', category_name: 'Real Exam', is_active: true, created_at: new Date().toISOString() }
      ];
      setCategories(mockCategories);
      toast.error("Failed to load categories. Using offline data.");
    }
  };

  const handleInputChange = (field: keyof ExamFormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const isRealExamCategory = (categoryId: number) => {
    const cat = categories.find((c: ExamCategory) => c.id === categoryId);
    if (!cat) return false;
    const name = (cat.name || cat.category_name || '').toLowerCase().trim();
    // Check for various real exam name variations
    return name === 'real exam' || 
           name === 'real exams' || 
           name.includes('real exam') ||
           name === 'exam' ||
           name.includes('exam');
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

    // TEACHER RESTRICTION: Verify this is a Real Exam category (already enforced by UI)
    if (!isRealExamCategory(formData.category_id)) {
      toast.error("Teachers can only create Real Exams");
      return;
    }

    // Password is required for Real Exam category
    if (!formData.password?.trim()) {
      toast.error("Password is required for Real Exam category");
      return;
    }

    try {
      setLoading(true);
      console.log('[Teacher Create Exam] Creating exam:', formData);

      // Create the exam
      const examData = {
        exam_title: formData.exam_title,
        description: formData.description,
        category_id: formData.category_id,
        password: formData.password || undefined,
        total_time: formData.total_time,
        questions: [],
      };

      const res = await examApi.create(examData);
      console.log('[Teacher Create Exam] Exam created successfully:', res);
      toast.success("Exam created successfully!");

      // Navigate to add questions page
      if (res?.id) {
        router.push(`/teacher/exams/${res.id}/questions`);
      } else {
        router.push("/teacher/exams");
      }
    } catch (err: any) {
      console.error("[Teacher Create Exam] Failed to create exam:", err);
      
      // Check if it's a 500 error (backend down)
      if (err.message?.includes('500') || err.status === 500) {
        toast.error("Production backend server is experiencing issues. Please try again in a few minutes.");
      } else if (err.message?.includes("Unauthenticated")) {
        toast.error("You are not logged in. Please login again.");
      } else if (err.message?.includes("Unauthorized")) {
        toast.error("You don't have permission to create exams.");
      } else {
        toast.error("Failed to create exam. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 p-4 md:p-6 lg:p-8 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button 
          variant="ghost" 
          size="icon"
          onClick={() => router.push("/teacher/exams")}
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Create New Exam</h1>
          <p className="text-slate-500 mt-1">Create a new Real Exam for your students</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Exam Details */}
          <div className="lg:col-span-2 space-y-6">
            {/* Basic Info Card */}
            <Card className="border-0 shadow-sm rounded-2xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg font-bold text-slate-900">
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
                    className="rounded-xl"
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
                    className="rounded-xl"
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="category">Category <span className="text-red-500">*</span></Label>
                  <select
                    id="category"
                    className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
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
                  <p className="text-xs text-slate-500">
                    {categories.length === 0 ? "Loading categories..." : 
                     categories.every(c => (c.name || c.category_name || '').toLowerCase().includes('exam')) 
                     ? "Real Exam categories available" 
                     : "Please select Real Exam category if available"}
                  </p>
                </div>

                {/* Password field - Always required for teachers */}
                <div className="grid gap-2">
                  <Label htmlFor="password">
                    Exam Password <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="Required for Real Exam category"
                    value={formData.password}
                    onChange={(e) => handleInputChange("password", e.target.value)}
                    className="rounded-xl"
                    required
                  />
                  <p className="text-xs text-slate-500">
                    Set a password to restrict access to this exam. Required for Real Exam category.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Exam Settings Card */}
            <Card className="border-0 shadow-sm rounded-2xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg font-bold text-slate-900">
                  <Clock className="h-5 w-5" />
                  Exam Settings
                </CardTitle>
                <CardDescription>
                  Configure time limits
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-1 gap-4">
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
                      className="rounded-xl"
                      required
                    />
                    <p className="text-xs text-slate-500">Duration in minutes</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Summary & Actions */}
          <div className="space-y-6">
            {/* Summary Card */}
            <Card className="border-0 shadow-sm rounded-2xl">
              <CardHeader>
                <CardTitle className="text-lg font-bold text-slate-900">Exam Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600">Title</span>
                    <span className="font-medium text-slate-900 truncate max-w-[150px]">
                      {formData.exam_title || "Not set"}
                    </span>
                  </div>
                </div>

                <div className="flex justify-between items-center border-t border-slate-100 pt-3">
                  <span className="text-slate-600">Category</span>
                  <span className="font-medium text-slate-900 text-sm">
                    {(() => {
                      const cat = categories.find((c: ExamCategory) => c.id === formData.category_id);
                      return cat ? (cat.name || cat.category_name) : "Not selected";
                    })()}
                  </span>
                </div>

                <div className="flex justify-between items-center border-t border-slate-100 pt-3">
                  <span className="text-slate-600">Duration</span>
                  <span className="font-medium text-slate-900 text-sm">
                    {formData.total_time} minutes
                  </span>
                </div>

                <div className="flex justify-between items-center border-t border-slate-100 pt-3">
                  <span className="text-slate-600">Password</span>
                  <span className="font-medium text-slate-900 text-sm">
                    {formData.password ? "Set" : "Not set"}
                  </span>
                </div>

                <div className="flex justify-between items-center border-t border-slate-100 pt-3">
                  <span className="text-slate-600">Type</span>
                  <span className="font-medium text-green-600 text-sm">Real Exam</span>
                </div>
              </CardContent>
            </Card>

            {/* Actions Card */}
            <Card className="border-0 shadow-sm rounded-2xl">
              <CardHeader>
                <CardTitle className="text-lg font-bold text-slate-900">Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button 
                  type="submit"
                  className="w-full bg-[#4F46E5] hover:bg-[#4F46E5]/90 rounded-xl font-semibold shadow-md gap-2"
                  disabled={loading}
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Create Exam
                </Button>
                
                <Button 
                  type="button"
                  variant="outline" 
                  className="w-full rounded-xl"
                  onClick={() => router.push("/teacher/exams")}
                >
                  Cancel
                </Button>
              </CardContent>
            </Card>

            {/* Information Card */}
            <Card className="border-0 shadow-sm rounded-2xl bg-blue-50">
              <CardHeader>
                <CardTitle className="text-lg font-bold text-blue-900">Teacher Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-start gap-3">
                  <FileText className="h-5 w-5 text-blue-600 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-blue-900">Real Exam Only</p>
                    <p className="text-xs text-blue-700">
                      As a teacher, you can only create Real Exams with password protection.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Clock className="h-5 w-5 text-blue-600 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-blue-900">Next Steps</p>
                    <p className="text-xs text-blue-700">
                      After creating the exam, you'll be redirected to add questions.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </form>
    </div>
  );
}
