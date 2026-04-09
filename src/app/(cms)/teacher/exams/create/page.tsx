"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { examApi, teacherApi, type ExamCategory } from "@/lib/api";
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
  Layout,
  ChevronRight,
  ShieldCheck,
  Sparkles,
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
      let categoriesData;
      try {
        categoriesData = await teacherApi.getCategories();
      } catch (apiError: any) {
        console.error('[Teacher Create Exam] API Error:', apiError);
        const mockCategories = [
          { id: 1, name: 'Real Exam', category_name: 'Real Exam', is_active: true, created_at: new Date().toISOString() },
          { id: 2, name: 'Practice Quiz', category_name: 'Practice Quiz', is_active: true, created_at: new Date().toISOString() }
        ];
        setCategories(mockCategories.filter(cat => cat.name?.toLowerCase().includes('exam')));
        toast.warning("Backend unavailable. Using offline categories.");
        return;
      }
      
      let allCategories: ExamCategory[] = [];
      if (Array.isArray(categoriesData)) {
        allCategories = categoriesData;
      } else if (categoriesData && typeof categoriesData === 'object') {
        allCategories = (categoriesData as any).categories ?? (categoriesData as any).data ?? [];
      }
      
      const realExamCategories = allCategories.filter((cat: ExamCategory) => {
        const name = (cat.name || cat.category_name || '').toLowerCase().trim();
        return name.includes('exam');
      });
      
      if (realExamCategories.length === 0) {
        setCategories(allCategories);
      } else {
        setCategories(realExamCategories);
      }
    } catch (err) {
      console.error("[Teacher Create Exam] Failed to fetch data:", err);
    }
  };

  const handleInputChange = (field: keyof ExamFormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const isRealExamCategory = (categoryId: number) => {
    const cat = categories.find((c: ExamCategory) => c.id === categoryId);
    if (!cat) return false;
    const name = (cat.name || cat.category_name || '').toLowerCase().trim();
    return name.includes('exam');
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

    if (!isRealExamCategory(formData.category_id)) {
      toast.error("Teachers can only create Real Exams");
      return;
    }

    if (!formData.password?.trim()) {
      toast.error("Password is required for Real Exam");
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

      const res = await examApi.create(examData);
      toast.success("Exam created successfully!");

      if (res?.id) {
        router.push(`/teacher/exams/${res.id}/questions`);
      } else {
        router.push("/teacher/exams");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to create exam");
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
            onClick={() => router.push("/teacher/exams")}
            className="rounded-2xl hover:bg-white/60 dark:hover:bg-slate-800/60"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-500 uppercase tracking-widest mb-1">
              <Layout className="h-3 w-3" />
              Academic Portal
              <ChevronRight className="h-3 w-3" />
              Exams
            </div>
            <h1 className="text-3xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-violet-600 dark:from-indigo-400 dark:to-violet-400">
              Create New Exam
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-3">
            <Button
                variant="outline"
                onClick={() => router.push("/teacher/exams")}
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
                Create Exam
            </Button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Details */}
        <div className="lg:col-span-2 space-y-8">
          <Card className="border-none shadow-2xl shadow-slate-200/50 dark:shadow-none bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl rounded-[2.5rem] overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-indigo-50/50 to-violet-50/50 dark:from-indigo-950/20 dark:to-violet-950/20 border-b border-indigo-100/20 py-8 px-8">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 rounded-2xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
                    <FileText className="h-6 w-6" />
                </div>
                <CardTitle className="text-2xl font-bold text-slate-900 dark:text-slate-50">Exam Structure</CardTitle>
              </div>
              <CardDescription className="text-slate-500 dark:text-slate-400">Configure the core identity and parameters of your assessment.</CardDescription>
            </CardHeader>
            <CardContent className="p-8 space-y-6">
              <div className="grid gap-3">
                <Label htmlFor="exam_title" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Title</Label>
                <Input
                  id="exam_title"
                  placeholder="e.g. Midterm Physics III"
                  value={formData.exam_title}
                  onChange={(e) => handleInputChange("exam_title", e.target.value)}
                  className="rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 text-lg focus:ring-indigo-500 transition-all font-medium"
                  required
                />
              </div>

              <div className="grid gap-3">
                <Label htmlFor="category" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Classification</Label>
                 <select
                    id="category"
                    className="flex h-14 w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-950/50 px-4 py-2 text-lg font-medium outline-none focus:ring-2 focus:ring-indigo-500"
                    value={formData.category_id}
                    onChange={(e) => handleInputChange("category_id", Number(e.target.value))}
                    required
                  >
                    <option value={0}>Select Category...</option>
                    {categories.map((cat: ExamCategory) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name || cat.category_name}
                      </option>
                    ))}
                  </select>
              </div>

              <div className="grid gap-3 pt-4">
                <Label htmlFor="description" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Description</Label>
                <Textarea
                  id="description"
                  placeholder="Context for students or internal notes..."
                  value={formData.description}
                  onChange={(e) => handleInputChange("description", e.target.value)}
                  rows={4}
                  className="rounded-2xl bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 focus:ring-indigo-500 resize-none transition-all"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar Settings */}
        <div className="space-y-8">
          <Card className="border-none shadow-2xl shadow-slate-200/50 dark:shadow-none bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl rounded-[2.5rem] overflow-hidden sticky top-8">
            <CardHeader className="bg-gradient-to-r from-indigo-50/50 to-violet-50/50 dark:from-indigo-950/20 dark:to-violet-950/20 border-b border-indigo-100/20 py-8 px-8">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 rounded-2xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
                    <Clock className="h-6 w-6" />
                </div>
                <CardTitle className="text-2xl font-bold text-slate-900 dark:text-slate-50">Logistics</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="p-8 space-y-8">
              <div className="grid gap-3">
                <Label htmlFor="total_time" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">Duration (Min)</Label>
                <div className="relative">
                  <Input
                    id="total_time"
                    type="number"
                    min={1}
                    value={formData.total_time}
                    onChange={(e) => handleInputChange("total_time", Number(e.target.value))}
                    className="rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 pl-12 text-lg focus:ring-indigo-500 transition-all font-mono"
                    required
                  />
                  <Clock className="absolute left-4 top-4.5 h-5 w-5 text-slate-400" />
                </div>
              </div>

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

              <div className="p-6 rounded-3xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100/50 dark:border-indigo-900/30">
                <div className="flex items-center gap-3 mb-2">
                    <Sparkles className="h-5 w-5 text-indigo-500" />
                    <span className="font-bold text-slate-800 dark:text-slate-200 uppercase tracking-widest text-[10px]">Next Phase</span>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                    After creating, you will be directed to the question builder for this session.
                </p>
              </div>

              <div className="pt-4">
                <Button 
                    className="w-full h-14 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-xl shadow-indigo-500/25 border-none font-bold text-lg hover:scale-[1.02] transition-transform"
                    onClick={handleSubmit}
                    disabled={loading}
                >
                    {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                    Deploy Exam
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  );
}
