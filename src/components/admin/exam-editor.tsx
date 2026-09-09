"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { categoryApi, examApi, topicApi, questionApi, adminApi, teacherApi, encoderApi, adminLeagueApi, courseApi, ExamCategory, League, collegeApi, departmentApi, College, Department, ApiError } from "@/lib/api";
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
  AlertTriangle,
  X,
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
  course_id?: number;
  password?: string;
  total_time: number;
  shuffle_questions?: boolean;
  academic_year?: string;
  passing_percentage?: number;
  points_per_question?: number;
  is_active?: boolean;
  audience?: 'public' | 'premium' | 'tutorial';
  // Quiz-specific fields (only shown when the selected category is Quiz)
  active_from?: string | null;
  active_until?: string | null;
  league_id?: number | null;
}

interface ExamEditorProps {
  role: "admin" | "encoder" | "teacher";
  initialData?: any;
  isEditing?: boolean;
}

export function ExamEditor({ role, initialData, isEditing = false }: ExamEditorProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  // Structured backend error for inline display (e.g. CATEGORY_CONVERSION_BLOCKED)
  const [submitError, setSubmitError] = useState<{ title: string; message: string; fields?: string[] } | null>(null);
  const [formData, setFormData] = useState<ExamFormData>({
    exam_title: initialData?.exam_title || "",
    description: initialData?.description || "",
    category_id: initialData?.category_id || 0,
    department_id: initialData?.department_id || 0,
    course_id: initialData?.course_id || 0,
    password: initialData?.password || "",
    total_time: initialData?.total_time || 60,
    shuffle_questions: initialData?.shuffle_questions || false,
    academic_year: initialData?.academic_year || "",
    passing_percentage: initialData?.passing_percentage || 50,
    points_per_question: initialData?.points_per_question || 1,
    is_active: initialData?.is_active ?? true,
    audience: initialData?.audience || (initialData?.is_premium ? 'premium' : 'public'),
    active_from: initialData?.active_from || null,
    active_until: initialData?.active_until || null,
    league_id: initialData?.league_id || null,
  });

  const [categories, setCategories] = useState<ExamCategory[]>([]);
  const [allDepartments, setAllDepartments] = useState<Department[]>([]);
  const [allCourses, setAllCourses] = useState<any[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [loadingDepartments, setLoadingDepartments] = useState(false);
  const [loadingCourses, setLoadingCourses] = useState(false);

  // Leagues for Quiz availability (only fetched when a Quiz category is picked)
  const [leagues, setLeagues] = useState<League[]>([]);
  const [loadingLeagues, setLoadingLeagues] = useState(false);

  useEffect(() => {
    if (!isQuizCategory(formData.category_id)) return;
    let cancelled = false;
    setLoadingLeagues(true);
    adminLeagueApi
      .getLeagues()
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res) ? res : (res as any)?.data || [];
        setLeagues(list);
      })
      .catch((err) => {
        console.error("[ExamEditor] Failed to load leagues:", err);
      })
      .finally(() => !cancelled && setLoadingLeagues(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.category_id, categories]);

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

        try {
          const simpleData = await departmentApi.getAllSimple();
          if (Array.isArray(simpleData)) {
            departmentsData = simpleData;
          } else if (simpleData && (simpleData as any).data && Array.isArray((simpleData as any).data)) {
            departmentsData = (simpleData as any).data;
          }
        } catch {}

        if (departmentsData.length === 0) {
          try {
            const paginatedData = await departmentApi.getAll();
            if (Array.isArray(paginatedData)) {
              departmentsData = paginatedData;
            } else if (paginatedData && (paginatedData as any).data && Array.isArray((paginatedData as any).data)) {
              departmentsData = (paginatedData as any).data;
            }
          } catch (err: any) {
            console.error("[Exam Editor] Department fetch failed:", err.message);
          }
        }

        // Filter departments matching the selected exam category. The backend
        // exposes this as exam_category_id (category_id is never returned), so
        // checking both keeps older cached payloads working.
        const filtered = departmentsData.filter((d: Department) => {
          const deptCatId = d.exam_category_id ?? d.category_id;
          return deptCatId && Number(deptCatId) === Number(formData.category_id);
        });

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
    if (formData.department_id && allDepartments.length > 0 && formData.category_id) {
      const stillValid = allDepartments.some((d) => d.id === formData.department_id);
      if (!stillValid) {
        setFormData((prev) => ({ ...prev, department_id: 0, course_id: 0 }));
      }
    }
  }, [allDepartments, formData.category_id]);

  // Load courses when department changes
  useEffect(() => {
    const fetchCourses = async () => {
      if (!formData.department_id) {
        setAllCourses([]);
        return;
      }
      try {
        setLoadingCourses(true);
        const res: any = await courseApi.getByDepartment(Number(formData.department_id));
        const list = Array.isArray(res) ? res : (res as any)?.data || [];
        setAllCourses(list);
      } catch (err) {
        console.error("Failed to load courses:", err);
        setAllCourses([]);
      } finally {
        setLoadingCourses(false);
      }
    };
    fetchCourses();
  }, [formData.department_id]);

  const handleInputChange = (field: keyof ExamFormData, value: any) => {
    // A change to any field the backend complained about clears the inline error.
    if (submitError?.fields?.includes(field)) {
      setSubmitError(null);
    }
    setFormData((prev) => {
      const next = { ...prev, [field]: value };
      // Reset department when category changes
      if (field === "category_id") {
        next.department_id = 0;
        next.course_id = 0;
      }
      // Reset course when department changes
      if (field === "department_id") {
        next.course_id = 0;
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

  // A category is a Quiz when its slug is 'quiz' (or its name contains 'quiz').
  const isQuizCategory = (categoryId: number) => {
    const cat = categories.find((c: ExamCategory) => c.id === categoryId);
    if (!cat) return false;
    const name = cat.name || cat.category_name || "";
    const slug = cat.slug || "";
    return slug.toLowerCase() === "quiz" || name.toLowerCase().includes("quiz");
  };

  // Convert datetime-local input to backend ISO-8601 (or null when cleared).
  const toIsoOrNull = (value: string) => {
    if (!value) return null;
    const d = new Date(value);
    return isNaN(d.getTime()) ? null : d.toISOString();
  };

  // Convert backend ISO-8601 to datetime-local input value (or "" when empty).
  const toLocalInputValue = (value?: string | null) => {
    if (!value) return "";
    const d = new Date(value);
    if (isNaN(d.getTime())) return "";
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  // Datepicker state for Academic Year (stored as "YYYY/YYYY+1")
  const [academicYearDate, setAcademicYearDate] = useState<string>(() => {
    const ay = initialData?.academic_year;
    if (ay && typeof ay === "string") {
      const startYear = ay.split("/")[0];
      return startYear ? `${startYear}-09-01` : "";
    }
    return "";
  });

  const handleAcademicYearDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setAcademicYearDate(value);
    if (value) {
      const year = new Date(value).getFullYear();
      setFormData((prev) => ({ ...prev, academic_year: `${year}/${year + 1}` }));
    } else {
      setFormData((prev) => ({ ...prev, academic_year: "" }));
    }
  };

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

  // Map a structured backend rejection to a human title + detail + fields.
  // error_code values come from the backend (ExamCategoryRules etc.);
  // field names come from Laravel's 422 errors map.
  const describeSubmitError = (err: any): { title: string; message: string; fields?: string[] } => {
    const status = err instanceof ApiError ? err.status : undefined;
    const code = err instanceof ApiError ? err.errorCode : undefined;
    const fieldErrors = err instanceof ApiError ? err.errors : undefined;
    const fields = fieldErrors ? Object.keys(fieldErrors) : undefined;

    if (code === "CATEGORY_CONVERSION_BLOCKED") {
      return {
        title: "Category change not allowed",
        message: err.message,
        fields: ["category_id"],
      };
    }

    // Category mode rules (quiz = gaming only, real exam = real exam mode only)
    if (status === 422 && fields?.includes("allowed_modes")) {
      return { title: "Invalid mode for this category", message: err.message, fields };
    }

    if (status === 422 && fields && fields.length > 0) {
      return { title: "Please fix the highlighted fields", message: err.message, fields };
    }

    return { title: `Failed to ${isEditing ? "update" : "create"} exam`, message: err.message || "Something went wrong." };
  };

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



    const timeLimit = Number(formData.total_time);
    if (!timeLimit || timeLimit < 1) {
      toast.error("Time limit must be at least 1 minute");
      return;
    }

    const passingMark = Number(formData.passing_percentage);
    if (passingMark < 0 || passingMark > 100) {
      toast.error("Passing mark must be between 0 and 100");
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
        department_id: formData.department_id ? Number(formData.department_id) : null,
        course_id: formData.course_id ? Number(formData.course_id) : null,
        password: formData.password || undefined,
        total_time: formData.total_time,
        academic_year: formData.academic_year || undefined,
        passing_percentage: formData.passing_percentage,
        points_per_question: formData.points_per_question,
        is_active: formData.is_active,
        audience: formData.audience,
        // Quiz-specific fields are sent regardless of category; the backend only
        // interprets them for the 'quiz' category, so non-quiz exams are unaffected.
        active_from: isQuizCategory(formData.category_id) ? toIsoOrNull(formData.active_from || "") : null,
        active_until: isQuizCategory(formData.category_id) ? toIsoOrNull(formData.active_until || "") : null,
        league_id: isQuizCategory(formData.category_id) ? (formData.league_id || null) : null,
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
      if (targetExamId && (role === "admin" || role === "encoder")) {
        try {
          await examApi.saveExamSettings(targetExamId, {
            shuffle_questions: !!formData.shuffle_questions,
          });
        } catch (settingsErr) {
          console.error("Failed to save shuffle settings", settingsErr);
          toast.warning("Exam saved but failed to save shuffle settings.");
        }
      }

      if (res?.id) {
        if (role === "encoder") {
          router.push(`${basePath}/exams`);
        } else {
          router.push(`${basePath}/exams/${res.id}/questions`);
        }
      } else {
        router.push(`${basePath}/exams`);
      }
    } catch (err: any) {
      const described = describeSubmitError(err);
      setSubmitError(described);
      toast.error(`${described.title}: ${described.message}`);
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
            type="submit"
            form="exam-editor-form"
            disabled={loading}
            className="rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white shadow-lg shadow-indigo-500/25 border-none px-8 font-bold"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
            {isEditing ? "Save Changes" : "Create Exam"}
          </Button>
        </div>
      </div>

      {/* Audience Dropdown */}
      <div className="bg-white/40 dark:bg-slate-900/40 backdrop-blur-md p-5 rounded-2xl border border-white/20 shadow-xl shadow-indigo-500/5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div
            className={cn(
              "p-3 rounded-xl transition-colors",
              formData.audience === 'tutorial'
                ? "bg-purple-100 dark:bg-purple-900/40 text-purple-600 dark:text-purple-400"
                : formData.audience === 'premium'
                ? "bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400"
                : "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400"
            )}
          >
            {formData.audience === 'tutorial' ? <GraduationCap className="h-6 w-6" /> : formData.audience === 'premium' ? <Crown className="h-6 w-6" /> : <Zap className="h-6 w-6" />}
          </div>
          <div>
            <p className={cn("font-bold text-lg", formData.audience === 'tutorial' ? "text-purple-700 dark:text-purple-300" : formData.audience === 'premium' ? "text-amber-700 dark:text-amber-300" : "text-emerald-700 dark:text-emerald-300")}>
              {formData.audience === 'tutorial' ? "Tutorial Exam" : formData.audience === 'premium' ? "Premium Exam" : "Public Exam"}
            </p>
            <p className={cn("text-sm", formData.audience === 'tutorial' ? "text-purple-600/70 dark:text-purple-400/60" : formData.audience === 'premium' ? "text-amber-600/70 dark:text-amber-400/60" : "text-emerald-600/70 dark:text-emerald-400/60")}>
              {formData.audience === 'tutorial' ? "Exclusive to Tutorial students" : formData.audience === 'premium' ? "Requires Premium or Tutorial subscription" : "Accessible to all students"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 w-48">
          <Select
            value={formData.audience}
            onValueChange={(val) => handleInputChange("audience", val)}
          >
            <SelectTrigger className="rounded-xl h-12 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 focus:ring-indigo-500">
              <SelectValue placeholder="Select Audience" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="public">Public</SelectItem>
              <SelectItem value="premium">Premium</SelectItem>
              <SelectItem value="tutorial">Tutorial</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <form
        id="exam-editor-form"
        onSubmit={handleSubmit}
        className="grid grid-cols-1 lg:grid-cols-3 gap-8"
      >
        {/* Main Form */}
        <div className="lg:col-span-2 space-y-6">
          {/* Structured backend rejection (e.g. blocked category conversion) */}
          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 backdrop-blur-xl p-5"
            >
              <div className="p-2 rounded-xl bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400 shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-red-800 dark:text-red-200">{submitError.title}</p>
                <p className="text-sm text-red-700 dark:text-red-300 mt-0.5 break-words">{submitError.message}</p>
                {submitError.fields && submitError.fields.length > 0 && (
                  <p className="text-xs text-red-600/80 dark:text-red-400/80 mt-2">
                    Affected: {submitError.fields.map((f) => f.replace(/_/g, " ")).join(", ")}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSubmitError(null)}
                className="p-1 rounded-lg text-red-500 hover:bg-red-100 dark:hover:bg-red-900/40 shrink-0"
                aria-label="Dismiss error"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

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
                  <SelectTrigger
                    className={`rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 focus:ring-indigo-500 ${
                      submitError?.fields?.includes("category_id") ? "border-red-400 dark:border-red-700 ring-1 ring-red-300" : ""
                    }`}
                  >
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
                </Label>
                <Select
                  value={formData.department_id ? String(formData.department_id) : formData.category_id ? "none" : ""}
                  onValueChange={(val) => handleInputChange("department_id", val === "none" ? 0 : Number(val))}
                  disabled={!formData.category_id}
                >
                  <SelectTrigger className="rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 focus:ring-indigo-500">
                    <SelectValue
                      placeholder={
                        !formData.category_id
                          ? "Select a category first"
                          : "Optional — pick a department or leave as None"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl border-slate-200 dark:border-slate-800 shadow-2xl backdrop-blur-xl bg-white/95 dark:bg-slate-900/95">
                    <SelectItem value="none" className="rounded-xl my-1 text-slate-400">
                      None (no department)
                    </SelectItem>
                    {allDepartments.map((dept: Department) => (
                      <SelectItem key={dept.id} value={String(dept.id)} className="rounded-xl my-1 focus:bg-indigo-50 dark:focus:bg-indigo-900/30">
                        {dept.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {!formData.category_id && (
                  <p className="text-xs text-amber-500 ml-1 flex items-center gap-1">
                    <Sparkles className="h-3 w-3" />
                    Select an exam category to see available departments
                  </p>
                )}
                {formData.category_id && allDepartments.length === 0 && !loadingDepartments && (
                  <p className="text-xs text-slate-400 ml-1">
                    No departments linked to this category — that's fine, department is optional.
                  </p>
                )}
              </div>

              {/* Course — Third, filtered by department */}
              <div className="grid gap-3">
                <Label htmlFor="course" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1 flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-indigo-500" />
                  Course
                </Label>
                <Select
                  value={formData.course_id ? String(formData.course_id) : formData.department_id ? "none" : ""}
                  onValueChange={(val) => handleInputChange("course_id", val === "none" ? 0 : Number(val))}
                  disabled={!formData.department_id}
                >
                  <SelectTrigger className="rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 focus:ring-indigo-500">
                    <SelectValue
                      placeholder={
                        !formData.department_id
                          ? "Select a department first"
                          : loadingCourses
                          ? "Loading courses..."
                          : "Optional — pick a course"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl border-slate-200 dark:border-slate-800 shadow-2xl backdrop-blur-xl bg-white/95 dark:bg-slate-900/95">
                    <SelectItem value="none" className="rounded-xl my-1 text-slate-400">
                      None (no course)
                    </SelectItem>
                    {allCourses.map((course: any) => (
                      <SelectItem key={course.id} value={String(course.id)} className="rounded-xl my-1 focus:bg-indigo-50 dark:focus:bg-indigo-900/30">
                        {course.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {!formData.department_id && (
                  <p className="text-xs text-amber-500 ml-1 flex items-center gap-1">
                    <Sparkles className="h-3 w-3" />
                    Select a department to see available courses
                  </p>
                )}
                {formData.department_id && allCourses.length === 0 && !loadingCourses && (
                  <p className="text-xs text-slate-400 ml-1">
                    No courses for this department — that's fine, course is optional.
                  </p>
                )}
              </div>

              {/* Academic Year */}
              <div className="grid gap-3">
                <Label htmlFor="academic_year" className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1 flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-indigo-500" />
                  Academic Year
                </Label>
                <Input
                  id="academic_year"
                  type="date"
                  value={academicYearDate}
                  onChange={handleAcademicYearDateChange}
                  className="rounded-2xl h-14 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 focus:ring-indigo-500 transition-all font-medium"
                />
                {formData.academic_year && (
                  <p className="text-xs text-slate-400 ml-1 flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    Academic Year: <span className="font-medium text-indigo-500">{formData.academic_year}</span>
                  </p>
                )}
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

              {/* ── Quiz Availability (only for Quiz category) ── */}
              {isQuizCategory(formData.category_id) && (
                <div className="space-y-4 pt-1">
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-xl bg-amber-100/80 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400">
                      <Calendar className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-200">Quiz Availability</p>
                      <p className="text-xs text-slate-400">Students can only start within this window (server time)</p>
                    </div>
                  </div>

                  <div className="grid gap-3">
                    <Label htmlFor="active_from" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Active From
                    </Label>
                    <Input
                      id="active_from"
                      type="datetime-local"
                      value={toLocalInputValue(formData.active_from)}
                      onChange={(e) => handleInputChange("active_from", e.target.value || null)}
                      className="rounded-2xl h-12 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 focus:ring-indigo-500"
                    />
                  </div>

                  <div className="grid gap-3">
                    <Label htmlFor="active_until" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Active Until
                    </Label>
                    <Input
                      id="active_until"
                      type="datetime-local"
                      value={toLocalInputValue(formData.active_until)}
                      onChange={(e) => handleInputChange("active_until", e.target.value || null)}
                      className="rounded-2xl h-12 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 focus:ring-indigo-500"
                    />
                  </div>

                  <div className="grid gap-3">
                    <Label htmlFor="league_id" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      League <span className="font-normal text-slate-400">(optional)</span>
                    </Label>
                    <Select
                      value={formData.league_id ? String(formData.league_id) : "none"}
                      onValueChange={(val) => handleInputChange("league_id", val === "none" ? null : Number(val))}
                      disabled={loadingLeagues}
                    >
                      <SelectTrigger className="rounded-2xl h-12 bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 focus:ring-indigo-500">
                        <SelectValue placeholder={loadingLeagues ? "Loading leagues..." : "No league"} />
                      </SelectTrigger>
                      <SelectContent className="rounded-2xl border-slate-200 dark:border-slate-800 shadow-2xl backdrop-blur-xl bg-white/95 dark:bg-slate-900/95">
                        <SelectItem value="none" className="rounded-xl my-1 text-slate-400">
                          No league
                        </SelectItem>
                        {leagues.map((lg) => (
                          <SelectItem key={lg.id} value={String(lg.id)} className="rounded-xl my-1 focus:bg-indigo-50 dark:focus:bg-indigo-900/30">
                            {lg.icon ? `${lg.icon} ` : ""}{lg.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-slate-400">
                      Correct answers earn points in this league's leaderboard (students must be members).
                    </p>
                  </div>

                  <div className="h-px bg-slate-100 dark:bg-slate-800" />
                </div>
              )}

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
      </form>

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
