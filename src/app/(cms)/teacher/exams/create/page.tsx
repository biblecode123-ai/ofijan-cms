"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { fetchApi, type ExamCategory, type Department } from "@/lib/api";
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
  Layout,
  ChevronRight,
  AlertCircle,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface ExamFormData {
  exam_title: string;
  description?: string;
  category_id: number;
  department_id: number;
  password?: string;
  total_time: number;
  passing_percentage?: number;
  is_active?: boolean;
}

/**
 * A category counts as "Real Exam" when the backend flags it, when its slug is
 * the real-exam slug, or (last resort) when its display name says so. The flag
 * only exists on newer backends, so every signal is checked.
 */
function isRealExamCategory(cat?: Pick<ExamCategory, "name" | "category_name" | "slug"> & { is_real_exam?: boolean | number } | null): boolean {
  if (!cat) return false;
  if (cat.is_real_exam === true || cat.is_real_exam === 1) return true;
  const slug = (cat.slug || "").toLowerCase().trim().replace(/_/g, "-");
  if (slug === "real-exam" || slug === "realexam") return true;
  const name = (cat.name || cat.category_name || "").toLowerCase().trim();
  return name === "real exam";
}

/** Accepts both the plain array and the Laravel paginator envelope shapes. */
function unwrapCategoryList(payload: any): ExamCategory[] {
  const raw = payload?.categories?.data ?? payload?.categories ?? payload?.data ?? payload ?? [];
  return Array.isArray(raw) ? raw : [];
}

/**
 * Teachers may only create Real Exam category exams, so only those are shown.
 * Primary source is the public catalogue (requested with the teacher context so
 * backends that hide real-exam/quiz from home screens still return it); the
 * teacher-scoped endpoint is the fallback and may be paginated.
 */
async function fetchRealExamCategories(): Promise<ExamCategory[]> {
  try {
    const res = await fetchApi<any>("/exam-categories?source_context=teacher");
    const list = unwrapCategoryList(res);
    const real = list.filter(isRealExamCategory);
    if (real.length > 0) return real;
    if (list.length > 0) return []; // catalogue reachable, but no Real Exam row
  } catch (err) {
    console.warn("[Teacher Create Exam] /exam-categories failed, trying /teacher/categories:", err);
  }

  const first = await fetchApi<any>("/teacher/categories");
  const all = unwrapCategoryList(first);
  const lastPage = Math.min(Number(first?.categories?.last_page ?? 1) || 1, 5);
  for (let page = 2; page <= lastPage; page++) {
    const next = await fetchApi<any>(`/teacher/categories?page=${page}`);
    all.push(...unwrapCategoryList(next));
  }
  return all.filter(isRealExamCategory);
}

export default function TeacherCreateExamPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<ExamFormData>({
    exam_title: "",
    description: "",
    category_id: 0,
    department_id: 0,
    password: "",
    total_time: 60,
    passing_percentage: 50,
    is_active: true,
  });

  const [categories, setCategories] = useState<ExamCategory[]>([]);
  const [allDepartments, setAllDepartments] = useState<Department[]>([]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [realExamCategories, departmentsRes] = await Promise.all([
        fetchRealExamCategories(),
        fetchApi<any>("/departments?per_page=1000"),
      ]);

      const departmentsData = departmentsRes?.data ?? departmentsRes ?? [];
      const departmentsList: Department[] = Array.isArray(departmentsData) ? departmentsData : [];

      setCategories(realExamCategories);
      setAllDepartments(departmentsList);

      if (realExamCategories.length === 0) {
        toast.error("No Real Exam category is available. Ask an administrator to enable it.");
      }
    } catch (err) {
      console.error("[Teacher Create Exam] Failed to fetch data:", err);
      toast.error("Failed to load necessary data");
    }
  };

  const handleInputChange = (field: keyof ExamFormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const filteredDepartments = useMemo(() => {
    if (!formData.category_id) return [];
    return allDepartments.filter((d: Department) =>
      d.exam_category_id && Number(d.exam_category_id) === Number(formData.category_id)
    );
  }, [allDepartments, formData.category_id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.exam_title.trim()) { toast.error("Please enter an exam title"); return; }
    if (!formData.category_id) { toast.error("Please select a category"); return; }

    const selectedCategory = categories.find((c) => c.id === Number(formData.category_id));
    if (!isRealExamCategory(selectedCategory)) {
      toast.error("Teachers can only create Real Exam category exams");
      return;
    }

    if (!formData.password?.trim()) { toast.error("Password is required for Real Exam"); return; }
    if (formData.total_time < 1) { toast.error("Duration must be at least 1 minute"); return; }

    try {
      setLoading(true);
      const examData = {
        exam_title: formData.exam_title,
        description: formData.description,
        category_id: Number(formData.category_id),
        // 0 = "All departments" — the exam stays open to every department.
        ...(formData.department_id > 0 ? { department_id: Number(formData.department_id) } : {}),
        password: formData.password || undefined,
        total_time: formData.total_time,
        passing_percentage: formData.passing_percentage,
        is_active: formData.is_active,
        questions: [],
      };

      const res = await fetchApi<any>("/teacher/exams", {
        method: "POST",
        body: JSON.stringify(examData),
      });
      toast.success("Exam created successfully!");

      const newExamId = res?.id ?? res?.exam?.id;
      if (newExamId) {
        router.push(`/teacher/exams/${newExamId}/questions`);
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
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/30">
      <div className="max-w-4xl mx-auto space-y-8 p-4 md:p-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white/40 backdrop-blur-md p-6 rounded-3xl border border-white/20 shadow-xl shadow-indigo-500/5">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => router.push("/teacher/exams")} className="rounded-2xl">
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-indigo-500 uppercase tracking-widest mb-1">
                <Layout className="h-3 w-3" /> Academic Portal <ChevronRight className="h-3 w-3" /> Create Exam
              </div>
              <h1 className="text-3xl font-extrabold text-slate-900">Configure New Exam</h1>
            </div>
          </div>
          <Button onClick={handleSubmit} disabled={loading} className="rounded-2xl bg-indigo-600 hover:bg-indigo-700 px-8 font-bold">
            {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
            Create Exam
          </Button>
        </div>

        <div className="flex items-start gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 text-sm text-indigo-800">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <p>
            Teachers create <strong>Real Exam</strong> category exams only. The exam is
            password-protected and appears in the Online Examination System catalogue for
            your students once it is created.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <Card className="border-none shadow-xl shadow-slate-200/50 bg-white/60 backdrop-blur-xl rounded-[2.5rem] p-8">
            <CardHeader className="p-0 pb-6 mb-6 border-b border-slate-100">
              <CardTitle className="text-2xl font-bold">Exam Details</CardTitle>
              <CardDescription>Title, classification and department scope.</CardDescription>
            </CardHeader>
            <CardContent className="p-0 space-y-6">
              <div className="space-y-2">
                <Label htmlFor="exam_title">Title</Label>
                <Input id="exam_title" placeholder="e.g. Final Exam" value={formData.exam_title} onChange={(e) => handleInputChange("exam_title", e.target.value)} className="rounded-2xl h-14" required />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label>Category (Real Exam only)</Label>
                  <Select value={String(formData.category_id)} onValueChange={(v) => handleInputChange("category_id", Number(v))}>
                    <SelectTrigger className="h-14 rounded-2xl"><SelectValue placeholder="Select Category..." /></SelectTrigger>
                    <SelectContent className="rounded-2xl">
                      {categories.length === 0 ? (
                        <SelectItem value="0" disabled>No Real Exam category available</SelectItem>
                      ) : (
                        categories.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.name || c.category_name}</SelectItem>)
                      )}
                    </SelectContent>
                  </Select>
                  {categories.length === 0 && (
                    <p className="text-xs text-rose-500">No Real Exam category found — ask an administrator to enable it.</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Department (optional)</Label>
                  <Select value={String(formData.department_id)} onValueChange={(v) => handleInputChange("department_id", Number(v))} disabled={!formData.category_id}>
                    <SelectTrigger className="h-14 rounded-2xl"><SelectValue placeholder={!formData.category_id ? "Select category first" : "Select Department..."} /></SelectTrigger>
                    <SelectContent className="rounded-2xl">
                      <SelectItem value="0">All departments</SelectItem>
                      {filteredDepartments.map((d) => <SelectItem key={d.id} value={String(d.id)}>{d.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-slate-400">
                    {filteredDepartments.length === 0
                      ? "No department is linked to this category — the exam stays open to all departments."
                      : "Restrict the exam to one department, or leave it open to all."}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea value={formData.description} onChange={(e) => handleInputChange("description", e.target.value)} className="rounded-2xl" rows={3} />
              </div>
            </CardContent>
          </Card>

          <Card className="border-none shadow-xl shadow-slate-200/50 bg-white/60 backdrop-blur-xl rounded-[2.5rem] p-8">
            <CardHeader className="p-0 pb-6 mb-6 border-b border-slate-100">
              <CardTitle className="text-2xl font-bold">Logistics</CardTitle>
              <CardDescription>Duration, passing score and the exam password students must enter.</CardDescription>
            </CardHeader>
            <CardContent className="p-0 grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <Label>Duration (Min)</Label>
                <Input type="number" min={1} value={formData.total_time} onChange={(e) => handleInputChange("total_time", Number(e.target.value))} className="rounded-2xl h-14" />
              </div>
              <div className="space-y-2">
                <Label>Passing %</Label>
                <Input type="number" min={0} max={100} value={formData.passing_percentage} onChange={(e) => handleInputChange("passing_percentage", Number(e.target.value))} className="rounded-2xl h-14" />
              </div>
              <div className="space-y-2">
                <Label>Password</Label>
                <Input type="password" value={formData.password} onChange={(e) => handleInputChange("password", e.target.value)} className="rounded-2xl h-14" required />
              </div>
            </CardContent>
          </Card>
        </form>
      </div>
    </div>
  );
}
