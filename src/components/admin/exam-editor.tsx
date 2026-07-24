"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { categoryApi, examApi, topicApi, questionApi, adminApi, teacherApi, encoderApi, ExamCategory, collegeApi, departmentApi, College, Department } from "@/lib/api";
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
  Layout,
  BookOpen,
  Plus,
  Search,
  Shuffle,
  Crown,
  GraduationCap,
  Building2,
  Calendar,
  Sparkles,
  Zap,
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

interface ExamFormData {
  exam_title: string;
  description?: string;
  category_id: number;
  department_id?: number;
  password?: string;
  total_time: number;
  shuffle_questions?: boolean;
  question_shuffle_seed?: string | number;
  academic_year?: string;
  passing_percentage?: number;
  points_per_question?: number;
  is_active?: boolean;
  is_premium?: boolean;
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
    department_id: initialData?.department_id || 0,
    password: initialData?.password || "",
    total_time: initialData?.total_time || 60,
    shuffle_questions: initialData?.shuffle_questions || false,
    question_shuffle_seed: initialData?.question_shuffle_seed || "",
    academic_year: initialData?.academic_year || "",
    passing_percentage: initialData?.passing_percentage || 50,
    points_per_question: initialData?.points_per_question || 1,
    is_active: initialData?.is_active ?? true,
    is_premium: initialData?.is_premium ?? false,
  });

  const [categories, setCategories] = useState<ExamCategory[]>([]);
  const [allDepartments, setAllDepartments] = useState<Department[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [loadingDepartments, setLoadingDepartments] = useState(false);

  // Topics for creating exam from topic
  const [topics, setTopics] = useState<any[]>([]);
  const [isTopicDialogOpen, setIsTopicDialogOpen] = useState(false);
  const [topicSearchQuery, setTopicSearchQuery] = useState("");
  const [selectedTopic, setSelectedTopic] = useState<any>(null);
  const [topicQuestions, setTopicQuestions] = useState<any[]>([]);
  const [loadingTopics, setLoadingTopics] = useState(false);

  // Fetch categories on mount
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        setLoadingCategories(true);
        const categoriesData = await categoryApi.getAll();
        let allCategories: ExamCategory[] = [];
        if (Array.isArray(categoriesData)) {
          allCategories = categoriesData;
        } else if (categoriesData && typeof categoriesData === "object") {
          allCategories = (categoriesData as any).categories ?? (categoriesData as any).data ?? [];
        }
        setCategories(allCategories || []);
      } catch (err) {
        console.error("Failed to fetch categories:", err);
        toast.error("Failed to load categories");
      } finally {
        setLoadingCategories(false);
      }
    };
    fetchCategories();
  }, []);

  // Fetch departments when category changes
  useEffect(() => {
    const fetchDepartmentsForCategory = async () => {
      if (!formData.category_id) {
        setAllDepartments([]);
        return;
      }
      try {
        setLoadingDepartments(true);
        let departmentsData: Department[] = [];

        // Try fetching all departments, then filter client-side by category_id
        try {
          const simpleData = await departmentApi.getAllSimple();
          departmentsData = Array.isArray(simpleData) ? simpleData :
                            (simpleData && (simpleData as any).data && Array.isArray((simpleData as any).data) ? (simpleData as any).data : []);
        } catch {
          try {
            const paginatedData = await departmentApi.getAll();
            departmentsData = Array.isArray(paginatedData) ? paginatedData : [];
          } catch (err: any) {
            console.error("[Exam Editor] Department fetch failed:", err.message);
          }
        }

        // Filter departments that belong to the selected category (or have no category)
        const filtered = departmentsData.filter(
          (d: Department) => d.category_id === formData.category_id || !d.category_id
        );
        setAllDepartments(filtered);
      } catch (err: any) {
        console.error("[Exam Editor] Unexpected error fetching departments:", err.message);
        setAllDepartments([]);
      } finally {
        setLoadingDepartments(false);
      }
    };
    fetchDepartmentsForCategory();
  }, [formData.category_id]);

  // Reset department when category changes
  useEffect(() => {
    if (formData.department_id && allDepartments.length > 0) {
      const stillValid = allDepartments.some((d) => d.id === formData.department_id);
      if (!stillValid) {
        setFormData((prev) => ({ ...prev, department_id: 0 }));
      }
    }
  }, [allDepartments]);

  const handleInputChange = (field: keyof ExamFormData, value: any) => {
    setFormData((prev) => {
      const next = { ...prev, [field]: value };
      // Reset department when category changes
      if (field === "category_id") {
        next.department_id = 0;
      }
      return next;
    });
  };

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === formData.category_id),
    [categories, formData.category_id]
  );

  const isRealExamCategory = (categoryId: number) => {
    const cat = categories.find((c: ExamCategory) => c.id === categoryId);
    if (!cat) return false;
    const name = cat.name || cat.category_name || "";
    return name.toLowerCase() === "real exam";
  };

  // Academic year options
  const academicYearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const years: string[] = [];
    for (let y = currentYear - 2; y <= currentYear + 2; y++) {
      years.push(`${y}/${y + 1}`);
    }
    return years;
  }, []);

  // Fetch topics with questions for "Create from Topic" feature
  const fetchTopics = async () => {
    try {
      setLoadingTopics(true);
      const response = await topicApi.getGroupedWithStats();
      const topicsList = Array.isArray(response) ? response : [];
      const eligibleTopics = topicsList.filter((t: any) => (t.total_questions || 0) >= 3);
      setTopics(eligibleTopics);
    } catch (err) {
      console.error("Failed to fetch topics:", err);
      toast.error("Failed to load topics");
    } finally {
      setLoadingTopics(false);
    }
  };

  const handleOpenTopicDialog = () => {
    setIsTopicDialogOpen(true);
    fetchTopics();
  };

  const handleSelectTopic = async (topic: any) => {
    try {
      setSelectedTopic(topic);
      setLoading(true);
      const questions = await topicApi.getQuestions(topic.topic_id || topic.id);
      const questionsList = questions?.questions || questions?.data || questions || [];
      setTopicQuestions(questionsList);

      setFormData((prev) => ({
        ...prev,
        exam_title: `${topic.topic_name || topic.name} Exam`,
        category_id: topic.category_id || prev.category_id,
        description: `Exam created from topic: ${topic.topic_name || topic.name} (${questionsList.length} questions)`,
      }));

      toast.success(`Selected topic with ${questionsList.length} questions`);
      setIsTopicDialogOpen(false);
    } catch (err) {
      console.error("Failed to fetch topic questions:", err);
      toast.error("Failed to load questions for this topic");
    } finally {
      setLoading(false);
    }
  };

  const basePath = `/${role}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.exam_title.trim()) {
      toast.error("Please enter an exam title");
      return;
    }

    if (!formData.category_id) {
      toast.error("Please select an exam category");
      return;
    }

    if (!formData.department_id || formData.department_id === 0) {
      toast.error("Please select a department");
      return;
    }

    if (isRealExamCategory(formData.category_id) && !formData.password?.trim()) {
      toast.error("Password is required for Real Exam category.");
      return;
    }

    try {
      setLoading(true);

      const questions =
        topicQuestions.length > 0
          ? topicQuestions.map((q: any) => ({
              question_text: q.question_text,
              question_type: q.question_type || "multiple_choice",
              points: q.points || 1,
              explanation: q.explanation || "",
              options:
                q.options?.map((opt: any) => ({
                  option_text: opt.option_text,
                  is_correct: opt.is_correct,
                })) || [],
            }))
          : [];

      const examData = {
        exam_title: formData.exam_title,
        description: formData.description,
        category_id: Number(formData.category_id),
        department_id: Number(formData.department_id),
        password: formData.password || undefined,
        total_time: formData.total_time,
        academic_year: formData.academic_year || undefined,
        passing_percentage: formData.passing_percentage,
        points_per_question: formData.points_per_question,
        is_active: formData.is_active,
        is_premium: formData.is_premium,
        questions: questions,
        topic_id: selectedTopic?.topic_id || selectedTopic?.id || undefined,
      };

      let res;
      if (isEditing && initialData?.id) {
        if (role === "teacher") {
          res = await teacherApi.updateExam(initialData.id, examData);
        } else if (role === "encoder") {
          res = await encoderApi.updateExam(initialData.id, examData);
        } else {
          res = await examApi.update(initialData.id, examData);
        }
        toast.success("Exam updated successfully!");
      } else {
        if (role === "teacher") {
          res = await teacherApi.createExam(examData);
        } else if (role === "encoder") {
          res = await encoderApi.createExam(examData);
        } else {
          res = await examApi.create(examData);
        }
        toast.success(`Exam created successfully! ${questions.length > 0 ? `(${questions.length} questions added)` : ""}`);
      }

      const targetExamId = isEditing ? initialData?.id : res?.id;
      if (targetExamId) {
        try {
          await examApi.saveExamSettings(targetExamId, {
            shuffle_questions: formData.shuffle_questions,
            question_shuffle_seed: formData.question_shuffle_seed ? Number(formData.question_shuffle_seed) : null,
          });
        } catch (settingsErr) {
          console.error("Failed to save shuffle settings", settingsErr);
          toast.warning("Exam saved but failed to save shuffle settings.");
        }
      }

      if (res?.id) {
        router.push(`${basePath}/exams/${res.id}/questions`);
      } else {
        router.push(`${basePath}/exams`);
      }
    } catch (err: any) {
      toast.error(err.message || `Failed to ${isEditing ? "update" : "create"} exam`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 p-4 md:p-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Header */}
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
          {!isEditing && (
            <Button
              variant="outline"
              onClick={handleOpenTopicDialog}
              disabled={loadingTopics}
              className="rounded-2xl border-indigo-200 dark:border-indigo-800 text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30"
            >
              {loadingTopics ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <BookOpen className="h-4 w-4 mr-2" />}
              Create from Topic
            </Button>
          )}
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

      {/* Premium/Free Toggle Banner */}
      <div className="grid grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => handleInputChange("is_premium", false)}
          className={cn(
            "relative flex items-center gap-4 p-5 rounded-2xl border-2 transition-all duration-300 text-left",
            !formData.is_premium
              ? "border-emerald-500 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-teal-950/30 shadow-lg shadow-emerald-500/10"
              : "border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-700"
          )}
        >
          <div
            className={cn(
              "p-3 rounded-xl",
              !formData.is_premium ? "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400" : "bg-slate-100 dark:bg-slate-800 text-slate-400"
            )}
          >
            <Zap className="h-6 w-6" />
          </div>
          <div className="flex-1">
            <p className={cn("font-bold text-lg", !formData.is_premium ? "text-emerald-700 dark:text-emerald-300" : "text-slate-500 dark:text-slate-400")}>Free Exam</p>
            <p className={cn("text-sm", !formData.is_premium ? "text-emerald-600/70 dark:text-emerald-400/60" : "text-slate-400")}>Accessible to all students</p>
          </div>
          {!formData.is_premium && (
            <div className="absolute top-3 right-3">
              <div className="h-3 w-3 rounded-full bg-emerald-500 animate-pulse" />
            </div>
          )}
        </button>

        <button
          type="button"
          onClick={() => handleInputChange("is_premium", true)}
          className={cn(
            "relative flex items-center gap-4 p-5 rounded-2xl border-2 transition-all duration-300 text-left",
            formData.is_premium
              ? "border-amber-500 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-orange-950/30 shadow-lg shadow-amber-500/10"
              : "border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-700"
          )}
        >
          <div
            className={cn(
              "p-3 rounded-xl",
              formData.is_premium ? "bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400" : "bg-slate-100 dark:bg-slate-800 text-slate-400"
            )}
          >
            <Crown className="h-6 w-6" />
          </div>
          <div className="flex-1">
            <p className={cn("font-bold text-lg", formData.is_premium ? "text-amber-700 dark:text-amber-300" : "text-slate-500 dark:text-slate-400")}>Premium Exam</p>
            <p className={cn("text-sm", formData.is_premium ? "text-amber-600/70 dark:text-amber-400/60" : "text-slate-400")}>Requires paid subscription</p>
          </div>
          {formData.is_premium && (
            <div className="absolute top-3 right-3">
              <div className="h-3 w-3 rounded-full bg-amber-500 animate-pulse" />
            </div>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Form */}
        <div className="lg:col-span-2 space-y-6">
          {/* Exam Details */}
          <Card className="border-none shadow-2xl shadow-slate-200/50 dark:shadow-none bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl rounded-[2rem] overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-indigo-50/50 to-violet-50/50 dark:from-indigo-950/20 dark:to-violet-950/20 border-b border-indigo-100/20 py-6 px-8">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-xl font-bold text-slate-900 dark:text-slate-50">Exam Details</CardTitle>
                  <CardDescription className="text-slate-500 dark:text-slate-400 text-sm">
                    Basic information and classification
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-8 space-y-6">
              {/* Exam Title */}
              <div className="grid gap-3">
                <Label htmlFor="exam_title" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">
                  Exam Title
                </Label>
                <Input
                  id="exam_title"
                  placeholder="e.g. Higher Education Entrance Math 2024"
                  value={formData.exam_title}
                  onChange={(e) => handleInputChange("exam_title", e.target.value)}
                  className="rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 text-lg focus:ring-indigo-500 transition-all font-medium"
                  required
                />
              </div>

              {/* Category — First */}
              <div className="grid gap-3">
                <Label htmlFor="category" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1 flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-indigo-500" />
                  Exam Category (Level)
                  <span className="text-red-400">*</span>
                </Label>
                <Select
                  value={formData.category_id ? String(formData.category_id) : ""}
                  onValueChange={(val) => handleInputChange("category_id", Number(val))}
                >
                  <SelectTrigger className="rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 focus:ring-indigo-500">
                    <SelectValue placeholder={loadingCategories ? "Loading categories..." : "Select a category"} />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl border-slate-200 dark:border-slate-800 shadow-2xl backdrop-blur-xl bg-white/95 dark:bg-slate-900/95">
                    {categories.map((cat: ExamCategory) => (
                      <SelectItem key={cat.id} value={String(cat.id)} className="rounded-xl my-1 focus:bg-indigo-50 dark:focus:bg-indigo-900/30">
                        {cat.name || cat.category_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedCategory && (
                  <p className="text-xs text-slate-400 ml-1">
                    Selected: <span className="font-medium text-indigo-500">{selectedCategory.name || selectedCategory.category_name}</span>
                  </p>
                )}
              </div>

              {/* Department — Second, filtered by category */}
              <div className="grid gap-3">
                <Label htmlFor="department" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1 flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 text-indigo-500" />
                  Department
                  <span className="text-red-400">*</span>
                </Label>
                <Select
                  value={formData.department_id ? String(formData.department_id) : ""}
                  onValueChange={(val) => handleInputChange("department_id", Number(val))}
                  disabled={!formData.category_id || loadingDepartments}
                >
                  <SelectTrigger className="rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 focus:ring-indigo-500">
                    <SelectValue
                      placeholder={
                        !formData.category_id
                          ? "Select a category first"
                          : loadingDepartments
                            ? "Loading departments..."
                            : "Select a department"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl border-slate-200 dark:border-slate-800 shadow-2xl backdrop-blur-xl bg-white/95 dark:bg-slate-900/95">
                    {allDepartments.length === 0 && !loadingDepartments && formData.category_id ? (
                      <SelectItem value="none" disabled className="rounded-xl my-1 text-slate-400">
                        No departments for this category
                      </SelectItem>
                    ) : (
                      allDepartments.map((dept: Department) => (
                        <SelectItem key={dept.id} value={String(dept.id)} className="rounded-xl my-1 focus:bg-indigo-50 dark:focus:bg-indigo-900/30">
                          {dept.name}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
                {!formData.category_id && (
                  <p className="text-xs text-amber-500 ml-1 flex items-center gap-1">
                    <Sparkles className="h-3 w-3" />
                    Select an exam category to see available departments
                  </p>
                )}
              </div>

              {/* Academic Year */}
              <div className="grid gap-3">
                <Label htmlFor="academic_year" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1 flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-indigo-500" />
                  Academic Year
                </Label>
                <Select
                  value={formData.academic_year || ""}
                  onValueChange={(val) => handleInputChange("academic_year", val)}
                >
                  <SelectTrigger className="rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 focus:ring-indigo-500">
                    <SelectValue placeholder="Select academic year" />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl border-slate-200 dark:border-slate-800 shadow-2xl backdrop-blur-xl bg-white/95 dark:bg-slate-900/95">
                    {academicYearOptions.map((year) => (
                      <SelectItem key={year} value={year} className="rounded-xl my-1 focus:bg-indigo-50 dark:focus:bg-indigo-900/30">
                        {year}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Description */}
              <div className="grid gap-3">
                <Label htmlFor="description" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">
                  Internal Description / Notes
                </Label>
                <Textarea
                  id="description"
                  placeholder="Enter context or internal notes for other staff..."
                  value={formData.description}
                  onChange={(e) => handleInputChange("description", e.target.value)}
                  rows={3}
                  className="rounded-2xl bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 focus:ring-indigo-500 resize-none transition-all"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar Settings */}
        <div className="space-y-6">
          <Card className="border-none shadow-2xl shadow-slate-200/50 dark:shadow-none bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl rounded-[2rem] overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-indigo-50/50 to-violet-50/50 dark:from-indigo-950/20 dark:to-violet-950/20 border-b border-indigo-100/20 py-6 px-8">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
                  <Settings className="h-5 w-5" />
                </div>
                <CardTitle className="text-xl font-bold text-slate-900 dark:text-slate-50">Settings</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="p-8 space-y-6">
              {/* Time Limit */}
              <div className="grid gap-3 pt-2">
                <Label htmlFor="total_time" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1 flex items-center gap-2">
                  <Clock className="h-4 w-4 text-indigo-500" />
                  Time Limit (minutes)
                </Label>
                <Input
                  id="total_time"
                  type="number"
                  min={1}
                  value={formData.total_time}
                  onChange={(e) => handleInputChange("total_time", Number(e.target.value))}
                  className="rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 text-lg focus:ring-indigo-500 transition-all font-medium"
                />
              </div>

              {/* Passing Mark */}
              <div className="grid gap-3">
                <Label htmlFor="passing_percentage" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">
                  Passing Mark (%)
                </Label>
                <Input
                  id="passing_percentage"
                  type="number"
                  min={0}
                  max={100}
                  value={formData.passing_percentage}
                  onChange={(e) => handleInputChange("passing_percentage", Number(e.target.value))}
                  className="rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 text-lg focus:ring-indigo-500 transition-all font-medium"
                />
              </div>

              <div className="h-px bg-slate-100 dark:bg-slate-800" />

              {/* Password — only for Real Exam */}
              {isRealExamCategory(formData.category_id) && (
                <div className="grid gap-3">
                  <Label htmlFor="password" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1 flex items-center justify-between">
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

              <div className="h-px bg-slate-100 dark:bg-slate-800" />

              {/* Toggle switches */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-violet-500" />
                    <Label htmlFor="is_premium" className="text-sm font-bold text-slate-700 dark:text-slate-300">
                      Premium Exam
                    </Label>
                  </div>
                  <Switch
                    id="is_premium"
                    checked={!!formData.is_premium}
                    onCheckedChange={(checked) => handleInputChange("is_premium", checked)}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Shuffle className="h-4 w-4 text-indigo-500" />
                    <Label htmlFor="shuffle_questions" className="text-sm font-bold text-slate-700 dark:text-slate-300">
                      Shuffle Questions
                    </Label>
                  </div>
                  <Switch
                    id="shuffle_questions"
                    checked={!!formData.shuffle_questions}
                    onCheckedChange={(checked) => handleInputChange("shuffle_questions", checked)}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-emerald-500" />
                    <Label htmlFor="is_active" className="text-sm font-bold text-slate-700 dark:text-slate-300">
                      Active Status
                    </Label>
                  </div>
                  <Switch
                    id="is_active"
                    checked={!!formData.is_active}
                    onCheckedChange={(checked) => handleInputChange("is_active", checked)}
                  />
                </div>
              </div>
            </CardContent>
            <CardFooter className="p-8 bg-slate-50/50 dark:bg-slate-800/20 border-t border-slate-100/50 dark:border-slate-800">
              <div className="w-full">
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

      {/* Topic Selection Dialog */}
      <Dialog open={isTopicDialogOpen} onOpenChange={setIsTopicDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-indigo-500" />
              Create Exam from Topic
            </DialogTitle>
            <DialogDescription>
              Select a topic with questions to create an exam. The exam will be pre-filled with all questions from the selected topic.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search topics by name..."
                value={topicSearchQuery}
                onChange={(e) => setTopicSearchQuery(e.target.value)}
                className="pl-10 rounded-xl"
              />
            </div>

            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {loadingTopics ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
                  <span className="ml-2 text-slate-500">Loading topics...</span>
                </div>
              ) : topics.length === 0 ? (
                <div className="text-center py-8 text-slate-500">
                  <BookOpen className="h-12 w-12 mx-auto mb-2 text-slate-300" />
                  <p>No topics found with enough questions.</p>
                  <p className="text-sm text-slate-400">Topics need at least 3 questions to create an exam.</p>
                </div>
              ) : (
                topics
                  .filter((t) =>
                    topicSearchQuery
                      ? (t.topic_name || t.name || "")
                          .toLowerCase()
                          .includes(topicSearchQuery.toLowerCase())
                      : true
                  )
                  .map((topic) => (
                    <div
                      key={topic.topic_id || topic.id}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-700 hover:bg-indigo-50/50 dark:hover:bg-indigo-900/20 transition-all cursor-pointer"
                      onClick={() => handleSelectTopic(topic)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <h4 className="font-semibold text-slate-900 dark:text-slate-100">
                            {topic.topic_name || topic.name}
                          </h4>
                          <div className="flex items-center gap-3 mt-1 text-sm text-slate-500">
                            <span className="flex items-center gap-1">
                              <FileText className="h-3.5 w-3.5" />
                              {topic.total_questions || 0} questions
                            </span>
                            {topic.category_name && (
                              <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-xs">
                                {topic.category_name}
                              </span>
                            )}
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          className="rounded-lg border-indigo-200 text-indigo-600 hover:bg-indigo-50"
                        >
                          <Plus className="h-4 w-4 mr-1" />
                          Select
                        </Button>
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsTopicDialogOpen(false)} className="rounded-xl">
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
