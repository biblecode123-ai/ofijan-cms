"use client";

import React, { useState, useEffect, useMemo } from "react";
import { fromAddisInputValue, toAddisInputValue } from "@/lib/addis-time";
import { useRouter } from "next/navigation";
import { categoryApi, examApi, topicApi, questionApi, adminApi, teacherApi, encoderApi, adminLeagueApi, examStructureApi, ExamCategory, League, collegeApi, departmentApi, College, Department, ApiError, fetchApi } from "@/lib/api";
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
  Info,
  CheckCircle2,
  AlertCircle,
  Eye,
  Type,
  Hash,
  Target,
  Gamepad2,
  AlertTriangle,
  X,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { examModeApi, type ExamMode } from "@/lib/api";
import { cn } from "@/lib/utils";
import ExamStructureBuilder, {
  type NewQuestionDraft,
} from "@/components/exams/exam-structure-builder";
import {
  createEmptyStructure,
  fromStructurePayload,
  toStructurePayload,
  type ExamStructure,
  type MediaReference,
  type StructureQuestion,
} from "@/lib/exam-structure";

interface ExamFormData {
  exam_title: string;
  seo_title?: string;
  seo_description?: string;
  seo_slug?: string;
  description?: string;
  category_id: number;
  department_ids?: number[];
  password?: string;
  total_time: number;
  question_mode?: "text" | "image";
  shuffle_questions?: boolean;
  academic_year?: string;
  passing_percentage?: number;
  points_per_question?: number;
  is_active?: boolean;
  is_premium?: boolean;
  allowed_modes?: string[];
  active_from?: string | null;
  active_until?: string | null;
  league_id?: number | null;
  // Real Exam settings
  watermark_enabled?: boolean;
  watermark_text?: string;
  attempt_limit?: number;
  violation_threshold?: number;
  auto_submit_on_threshold?: boolean;
  randomize_questions?: boolean;
  randomize_options?: boolean;
  fullscreen_required?: boolean;
  tab_switch_detection?: boolean;
  copy_paste_detection?: boolean;
  right_click_detection?: boolean;
  multiple_tab_detection?: boolean;
  network_disconnect_policy?: string;
  result_visibility?: string;
  escalation_warn_at?: number;
  escalation_lock_at?: number;
}

interface ExamEditorProps {
  role: "admin" | "encoder" | "teacher";
  initialData?: any;
  isEditing?: boolean;
}

/**
 * Whether a category is the Exit Exam category.
 */
function isExitExamCategoryMeta(category?: ExamCategory | null): boolean {
  if (!category) return false;

  const name = (category.name || category.category_name || "").toLowerCase().trim();
  const slug = ((category as any).slug || "").toLowerCase().trim();

  return (
    slug === "exit-exam" ||
    slug === "exitexam" ||
    name === "exit exam"
  );
}

/**
 * Whether a category is the Real Exam category. The backend uses the same
 * three signals (flag, slug, name) so the CMS and the API always agree.
 */
function isRealExamCategoryMeta(category?: ExamCategory | null): boolean {
  if (!category) return false;

  const name = (category.name || category.category_name || "").toLowerCase().trim();
  const slug = ((category as any).slug || "").toLowerCase().trim();

  return (
    (category as any).is_real_exam === true ||
    (category as any).is_real_exam === 1 ||
    slug === "real-exam" ||
    slug === "realexam" ||
    name === "real exam"
  );
}

export function ExamEditor({ role, initialData, isEditing = false }: ExamEditorProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  // Inline, dismissible error panel state (backend validation surfacing)
  const [submitError, setSubmitError] = useState<{ title: string; message: string; fields?: string[] } | null>(null);
  const [formData, setFormData] = useState<ExamFormData>({
    exam_title: initialData?.exam_title || "",
    seo_title: initialData?.seo_title || "",
    seo_description: initialData?.seo_description || "",
    seo_slug: initialData?.seo_slug || "",
    description: initialData?.description || "",
    category_id: initialData?.category_id || 0,
    department_ids: initialData?.department_ids || [],
    password: initialData?.password || "",
    total_time: initialData?.total_time || 60,
    question_mode: initialData?.question_mode || "text",
    shuffle_questions: initialData?.shuffle_questions || false,
    academic_year: initialData?.academic_year || "",
    passing_percentage: initialData?.passing_percentage || 50,
    points_per_question: initialData?.points_per_question || 1,
    is_active: initialData?.is_active ?? true,
    is_premium: initialData?.is_premium ?? false,
    watermark_enabled: initialData?.real_exam_settings?.watermark_enabled ?? true,
    watermark_text: initialData?.real_exam_settings?.watermark_text || "OFIJAN PROTECTED EXAM",
    attempt_limit: initialData?.real_exam_settings?.attempt_limit ?? 1,
    violation_threshold: initialData?.real_exam_settings?.violation_threshold ?? 10,
    auto_submit_on_threshold: initialData?.real_exam_settings?.auto_submit_on_threshold ?? true,
    randomize_questions: initialData?.real_exam_settings?.randomize_questions ?? true,
    randomize_options: initialData?.real_exam_settings?.randomize_options ?? true,
    fullscreen_required: initialData?.real_exam_settings?.fullscreen_required ?? true,
    tab_switch_detection: initialData?.real_exam_settings?.tab_switch_detection ?? true,
    copy_paste_detection: initialData?.real_exam_settings?.copy_paste_detection ?? true,
    right_click_detection: initialData?.real_exam_settings?.right_click_detection ?? true,
    multiple_tab_detection: initialData?.real_exam_settings?.multiple_tab_detection ?? true,
    network_disconnect_policy: initialData?.real_exam_settings?.network_disconnect_policy || "resume",
    result_visibility: initialData?.real_exam_settings?.result_visibility || "score_only",
    escalation_warn_at: initialData?.real_exam_settings?.escalation_warn_at ?? 3,
    escalation_lock_at: initialData?.real_exam_settings?.escalation_lock_at ?? 5,
    // Explicit per-exam allowed attempt modes. Empty array = backend falls
    // back to the category-derived defaults (legacy behavior).
    allowed_modes: initialData?.allowed_modes || [],
    active_from: initialData?.active_from || null,
    active_until: initialData?.active_until || null,
    league_id: initialData?.league_id || null,
  });

  const [examModes, setExamModes] = useState<ExamMode[]>([]);
  const [categories, setCategories] = useState<ExamCategory[]>([]);
  const [allDepartments, setAllDepartments] = useState<Department[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [loadingDepartments, setLoadingDepartments] = useState(false);

  const [topics, setTopics] = useState<any[]>([]);
  const [isTopicDialogOpen, setIsTopicDialogOpen] = useState(false);
  const [topicSearchQuery, setTopicSearchQuery] = useState("");
  const [selectedTopic, setSelectedTopic] = useState<any>(null);
  const [topicQuestions, setTopicQuestions] = useState<any[]>([]);
  const [loadingTopics, setLoadingTopics] = useState(false);

  // Quiz question picker (individual questions, not topics)
  const [quizQuestionDialogOpen, setQuizQuestionDialogOpen] = useState(false);
  const [quizAvailableQuestions, setQuizAvailableQuestions] = useState<any[]>([]);
  const [quizLoadingQuestions, setQuizLoadingQuestions] = useState(false);
  const [quizQuestionSearch, setQuizQuestionSearch] = useState("");
  const [quizPickedQuestions, setQuizPickedQuestions] = useState<any[]>([]);
  const [quizQuestionPage, setQuizQuestionPage] = useState(1);
  const [quizQuestionTotalPages, setQuizQuestionTotalPages] = useState(1);
  const [quizQuestionTotal, setQuizQuestionTotal] = useState(0);

  // Exam structure (general instructions, parts/sections, shared material and
  // the question associations) — teacher exams only.
  const [structure, setStructure] = useState<ExamStructure>(createEmptyStructure());
  const [structureQuestions, setStructureQuestions] = useState<StructureQuestion[]>([]);
  const [structureLoading, setStructureLoading] = useState(false);
  const [structureLocked, setStructureLocked] = useState(false);
  const [structureLockReason, setStructureLockReason] = useState<string | null>(null);

  // Leagues for Quiz availability (only fetched when a Quiz category is picked)
  const [leagues, setLeagues] = useState<League[]>([]);
  const [loadingLeagues, setLoadingLeagues] = useState(false);
  useEffect(() => {
    if (!isQuizCategory(formData.category_id)) return;
    let cancelled = false;
    setLoadingLeagues(true);
    adminLeagueApi
      .getLeagues()
      .then((res: any) => {
        if (cancelled) return;
        const list = Array.isArray(res) ? res : ((res?.data ?? res?.leagues ?? []) as League[]);
        setLeagues(list);
      })
      .catch((err) => console.error("[ExamEditor] Failed to load leagues:", err))
      .finally(() => !cancelled && setLoadingLeagues(false));
    return () => {
      cancelled = true;
    };
  }, [formData.category_id]);

  // Fetch categories
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        setLoadingCategories(true);
        // Load the attempt-mode catalog for the Allowed Attempt Modes section
        examModeApi
          .getAll()
          .then((modes) => setExamModes(Array.isArray(modes) ? modes : ((modes as any)?.data ?? [])))
          .catch(() => setExamModes([]));
        // Teachers read the catalogue from the teacher-scoped endpoint (it is
        // the only one they are allowed to call) and may only create Real
        // Exam category exams.
        const categoriesData =
          role === "teacher" ? await teacherApi.getCategories() : await categoryApi.getAll();
        let allCategories: ExamCategory[] = [];
        if (Array.isArray(categoriesData)) {
          allCategories = categoriesData;
        } else if (categoriesData && typeof categoriesData === "object") {
          allCategories = (categoriesData as any).categories ?? (categoriesData as any).data ?? [];
        }
        setCategories(allCategories || []);

        // A teacher creates Real Exam exams only, so the single Real Exam
        // category is preselected for them.
        if (role === "teacher" && allCategories.length > 0) {
          const real = allCategories.find(isRealExamCategoryMeta);
          if (real) {
            setFormData((prev) => ({ ...prev, category_id: real.id }));
          }
        }      } catch (err) {
        console.error("Failed to fetch categories:", err);
        toast.error("Failed to load categories");
      } finally {
        setLoadingCategories(false);
      }
    };
    fetchCategories();
  }, [role]);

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
        const exitExamCategory = categories.find(isExitExamCategoryMeta);
        const exitExamId = exitExamCategory?.id;

        const filtered = departmentsData.filter((d: Department) => {
          const deptCategoryId = (d as any).exam_category_id ?? (d as any).category_id;
          if (!deptCategoryId) return false;
          const categoryId = Number(deptCategoryId);
          const isMatch = categoryId === Number(formData.category_id);
          
          if (isRealExamCategoryMeta(selectedCategory) && exitExamId) {
             return isMatch || categoryId === Number(exitExamId);
          }
          return isMatch;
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

  useEffect(() => {
    if (formData.department_ids && formData.department_ids.length > 0 && allDepartments.length > 0 && formData.category_id) {
      const validIds = formData.department_ids.filter((id) => allDepartments.some((d) => d.id === id));
      if (validIds.length !== formData.department_ids.length) {
        setFormData((prev) => ({ ...prev, department_ids: validIds }));
      }
    }
  }, [allDepartments, formData.category_id]);

  // Load the saved exam structure (general instructions, parts/sections and
  // their questions) for teacher exams.
  useEffect(() => {
    if (role !== "teacher" || !isEditing || !initialData?.id) return;

    let cancelled = false;

    const loadStructure = async () => {
      try {
        setStructureLoading(true);

        const [structureRes, examRes] = await Promise.all([
          examStructureApi.get(initialData.id),
          teacherApi.getExam(initialData.id).catch(() => null),
        ]);

        if (cancelled) return;

        setStructure(fromStructurePayload(structureRes));
        setStructureLocked(structureRes?.editable === false);
        setStructureLockReason(structureRes?.lock_reason ?? null);

        const exam = examRes?.exam ?? examRes;
        const questions = Array.isArray(exam?.questions) ? exam.questions : [];

        setStructureQuestions(
          questions.map((question: any) => ({
            id: Number(question.id),
            question_text: question.question_text || "",
            question_type: question.question_type,
            points: question.points,
          }))
        );
      } catch (err: any) {
        console.error("[ExamEditor] Failed to load the exam structure:", err);
        toast.error("Could not load the exam structure");
      } finally {
        if (!cancelled) setStructureLoading(false);
      }
    };

    loadStructure();

    return () => {
      cancelled = true;
    };
  }, [role, isEditing, initialData?.id]);

  /** Create a question inside the exam and add it to the question pool. */
  const handleCreateStructureQuestion = async (
    draft: NewQuestionDraft
  ): Promise<StructureQuestion[]> => {
    if (!initialData?.id) return [];

    const created = await teacherApi.addQuestionsToExam(initialData.id, {
      questions: [draft],
    });

    const list = created?.questions ?? created?.data?.questions ?? [];
    const mapped: StructureQuestion[] = (Array.isArray(list) ? list : []).map(
      (question: any) => ({
        id: Number(question.id),
        question_text: question.question_text || "",
        question_type: question.question_type,
        points: question.points,
      })
    );

    setStructureQuestions((current) => [...current, ...mapped]);

    return mapped;
  };

  /** Upload a shared file (diagram, image, chart) for a part or section. */
  const handleUploadStructureMedia = async (file: File): Promise<MediaReference> => {
    if (!initialData?.id) {
      throw new Error("Save the exam before uploading shared files.");
    }

    const res = await examStructureApi.uploadMedia(initialData.id, file);

    return (res?.data ?? res) as MediaReference;
  };

  const handleInputChange = (field: keyof ExamFormData, value: any) => {
    setFormData((prev) => {
      const next = { ...prev, [field]: value };
        if (field === "category_id") {
        next.department_ids = [];
        next.allowed_modes = [];
      }
      return next;
    });
  };

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === formData.category_id),
    [categories, formData.category_id]
  );

  const isRealExamCategory = (categoryId: number) =>
    isRealExamCategoryMeta(categories.find((c: ExamCategory) => c.id === categoryId));

  /**
   * Teachers only ever see the Real Exam category — the same rule the
   * backend enforces on POST/PUT /teacher/exams.
   */
  const visibleCategories = useMemo(
    () =>
      role === "teacher" ? categories.filter(isRealExamCategoryMeta) : categories,
    [role, categories]
  );

  // A controlled Radix select fires onValueChange("") when its items are not
  // mounted yet (the dropdown is closed). That empty value must not clear the
  // selection the form was initialised with.
  const handleCategoryChange = (val: string) => {
    if (!val) return;
    setSubmitError((prev) =>
      prev?.fields?.includes("category_id")
        ? { ...prev, fields: prev.fields.filter((f) => f !== "category_id") }
        : prev
    );
    handleInputChange("category_id", Number(val));
  };

  const handleDepartmentChange = (id: number) => {
    setFormData((prev) => {
      const currentIds = prev.department_ids || [];
      const newIds = currentIds.includes(id)
        ? currentIds.filter((dId) => dId !== id)
        : [...currentIds, id];
      return { ...prev, department_ids: newIds };
    });
  };

  // A category is a Quiz when its slug is 'quiz' (or its name contains 'quiz').
  const isQuizCategory = (categoryId: number) => {
    const cat = categories.find((c: ExamCategory) => c.id === categoryId);
    if (!cat) return false;
    const name = cat.name || cat.category_name || "";
    const slug = (cat as any).slug || "";
    return slug.toLowerCase() === "quiz" || name.toLowerCase().includes("quiz");
  };

  // Convert datetime-local input to backend ISO-8601 (or null when cleared).
  const toIsoOrNull = (value: string) => {
    if (!value) return null;
    const d = new Date(value);
    return isNaN(d.getTime()) ? null : d.toISOString();
  };

  // Quiz windows are typed and shown in Addis Ababa time, whatever zone the
  // admin's computer uses (see lib/addis-time).
  const toLocalInputValue = toAddisInputValue;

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

  const fetchTopics = async () => {
    try {
      setLoadingTopics(true);
      const response = await topicApi.getGroupedWithStats();
      const grouped = response && typeof response === "object" && !Array.isArray(response) ? response : {};
      const topicsList: any[] = Array.isArray(response)
        ? response
        : Object.values(grouped).flatMap((v: any) => (Array.isArray(v) ? v : []));
      // Backend /topics/grouped does not return total_questions, so do not
      // filter by it; instead keep all topics and let handleSelectTopic fetch
      // the actual questions (the dialog warns when fewer than 3 are found).
      setTopics(topicsList);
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

  const loadQuizQuestions = async (page: number) => {
    setQuizLoadingQuestions(true);
    try {
      const res = await questionApi.getWithOptions(page, 10);
      const list = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
      setQuizAvailableQuestions(list);
      const pag = res?.meta?.pagination;
      setQuizQuestionPage(pag?.current_page ?? page);
      setQuizQuestionTotalPages(pag?.total_pages ?? 1);
      setQuizQuestionTotal(pag?.total ?? list.length);
    } catch {
      setQuizAvailableQuestions([]);
    } finally {
      setQuizLoadingQuestions(false);
    }
  };

  const handleOpenQuizQuestionDialog = () => {
    setQuizQuestionDialogOpen(true);
    setQuizQuestionSearch("");
    setQuizQuestionPage(1);
    loadQuizQuestions(1);
  };

  const toggleQuizPickedQuestion = (q: any) => {
    setQuizPickedQuestions((prev) => {
      const exists = prev.some((p) => (p.id ?? p.question_id) === (q.id ?? q.question_id));
      if (exists) return prev.filter((p) => (p.id ?? p.question_id) !== (q.id ?? q.question_id));
      return [...prev, q];
    });
  };

  const handleSelectTopic = async (topic: any) => {
    try {
      setSelectedTopic(topic);
      setLoading(true);
      let questions: any = null;
      try {
        questions = await topicApi.getQuestions(topic.topic_id || topic.id);
      } catch {
        // Fallback: some backends expose topic questions via the topic detail endpoint.
        questions = await fetchApi<any>(`/topics/${topic.topic_id || topic.id}`);
      }
      const questionsList = questions?.questions || questions?.data?.questions || questions?.data || questions || [];
      // Topic detail endpoints often return questions without options; enrich
      // each question with its full record (including options) so the created
      // exam keeps answer choices.
      let enriched = questionsList;
      if (Array.isArray(questionsList) && questionsList.length > 0 && !questionsList[0]?.options) {
        enriched = await Promise.all(
          questionsList.map(async (q: any) => {
            const id = q.id ?? q.question_id;
            if (!id) return q;
            try {
              const full = await fetchApi<any>(`/questions/${id}`);
              return full?.data || full || q;
            } catch {
              return q;
            }
          })
        );
      }
      setTopicQuestions(enriched);
      setFormData((prev) => ({
        ...prev,
        exam_title: `${topic.topic_name || topic.name} Exam`,
        category_id: topic.category_id || prev.category_id,
        description: `Exam created from topic: ${topic.topic_name || topic.name} (${enriched.length} questions)`,
      }));
      toast.success(`Selected topic with ${enriched.length} questions`);
      setIsTopicDialogOpen(false);
    } catch (err) {
      console.error("Failed to fetch topic questions:", err);
      toast.error("Failed to load questions for this topic");
    } finally {
      setLoading(false);
    }
  };

  const basePath = `/${role}`;

  // Form completion progress
  const formProgress = useMemo(() => {
    let filled = 0;
    let total = 3;
    if (formData.exam_title.trim()) filled++;
    if (formData.category_id) filled++;
    if (formData.total_time > 0) filled++;
    return Math.round((filled / total) * 100);
  }, [formData]);

  // Backend rejection → clear, actionable inline message (§ ApiError contract).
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
    if (!formData.exam_title.trim()) { toast.error("Please enter an exam title"); return; }
    if (!formData.category_id) { toast.error("Please select an exam category"); return; }
    const timeLimit = Number(formData.total_time);
    if (!timeLimit || timeLimit < 1) { toast.error("Time limit must be at least 1 minute"); return; }
    const passingMark = Number(formData.passing_percentage);
    if (passingMark < 0 || passingMark > 100) { toast.error("Passing mark must be between 0 and 100"); return; }
    if (isRealExamCategory(formData.category_id) && !formData.password?.trim()) {
      toast.error("Password is required for Real Exam category.");
      return;
    }
    // Teacher exams are always scoped to one department.
    if (role === "teacher" && (!formData.department_ids || formData.department_ids.length === 0)) {
      toast.error("Please select the department this exam belongs to.");
      setSubmitError({
        title: "Department is required",
        message: "Teacher exams are published to a single department. Pick the department this exam belongs to.",
        fields: ["department_ids"],
      });
      return;
    }

    try {
      setLoading(true);
      const seenQuestionKeys = new Set<string>();
      const combinedQuestions = [...topicQuestions, ...quizPickedQuestions].filter((q: any) => {
        const id = q.id ?? q.question_id;
        const key = id != null
          ? `id:${id}`
          : `text:${(q.question_text || "").trim().toLowerCase()}`;
        if (seenQuestionKeys.has(key)) return false;
        seenQuestionKeys.add(key);
        return true;
      });
      const questions = combinedQuestions.length > 0
        ? combinedQuestions.map((q: any) => ({
            question_text: q.question_text,
            question_type: q.question_type || "multiple_choice",
            points: q.points || 1,
            explanation: q.explanation || "",
            options: q.options?.map((opt: any) => ({ option_text: opt.option_text, is_correct: opt.is_correct })) || [],
          }))
        : [];

      const examData: Record<string, any> = {
        exam_title: formData.exam_title,
        ...(role !== "teacher" ? {
          seo_title: formData.seo_title?.trim() || null,
          seo_description: formData.seo_description?.trim() || null,
          seo_slug: formData.seo_slug?.trim() || null,
        } : {}),
        description: formData.description,
        category_id: Number(formData.category_id),
        department_ids: formData.department_ids && formData.department_ids.length > 0 ? formData.department_ids : undefined,
        password: formData.password || undefined,
        total_time: formData.total_time,
        question_mode: formData.question_mode,
        academic_year: formData.academic_year || undefined,
        passing_percentage: formData.passing_percentage,
        points_per_question: formData.points_per_question,
        is_active: formData.is_active,
        is_premium: formData.is_premium,
        allowed_modes: formData.allowed_modes && formData.allowed_modes.length > 0 ? formData.allowed_modes : undefined,
        // Quiz-category availability window + league competition (nulls for
        // non-quiz categories; the backend enforces the rules).
        active_from: isQuizCategory(formData.category_id) ? toIsoOrNull((formData.active_from as any) || "") : null,
        active_until: isQuizCategory(formData.category_id) ? toIsoOrNull((formData.active_until as any) || "") : null,
        league_id: isQuizCategory(formData.category_id) ? (formData.league_id || null) : null,
        questions,
        topic_id: selectedTopic?.topic_id || selectedTopic?.id || undefined,
      };

      // Real Exam protection settings. Admins/encoders save them through the
      // dedicated settings endpoint; a teacher saves them on their own exam
      // through the teacher exam endpoint.
      const realExamSettingsPayload = {
        attempt_limit: Math.max(1, Number(formData.attempt_limit) || 1),
        violation_threshold: Math.max(1, Number(formData.violation_threshold) || 10),
        auto_submit_on_threshold: !!formData.auto_submit_on_threshold,
        randomize_questions: !!formData.randomize_questions,
        randomize_options: !!formData.randomize_options,
        fullscreen_required: !!formData.fullscreen_required,
        tab_switch_detection: !!formData.tab_switch_detection,
        copy_paste_detection: !!formData.copy_paste_detection,
        right_click_detection: !!formData.right_click_detection,
        multiple_tab_detection: !!formData.multiple_tab_detection,
        network_disconnect_policy: formData.network_disconnect_policy || "resume",
        result_visibility: formData.result_visibility || "score_only",
        escalation_warn_at: Math.max(1, Number(formData.escalation_warn_at) || 3),
        escalation_lock_at: Math.max(2, Number(formData.escalation_lock_at) || 5),
        watermark_enabled: !!formData.watermark_enabled,
        watermark_text: (formData.watermark_text || "").trim() || "OFIJAN PROTECTED EXAM",
      };

      if (role === "teacher") {
        examData.real_exam_settings = realExamSettingsPayload;
      }

      let res;
      if (isEditing && initialData?.id) {
        if (role === "teacher") res = await teacherApi.updateExam(initialData.id, examData);
        else if (role === "encoder") res = await encoderApi.updateExam(initialData.id, examData);
        else res = await examApi.update(initialData.id, examData);
        toast.success("Exam updated successfully!");
      } else {
        if (role === "teacher") res = await teacherApi.createExam(examData);
        else if (role === "encoder") res = await encoderApi.createExam(examData);
        else res = await examApi.create(examData);
        // Teacher exams create their questions from `questions`; admin and
        // encoder exams attach bank questions below and report that count.
        toast.success(`Exam created successfully! ${role === "teacher" && questions.length > 0 ? `(${questions.length} questions added)` : ""}`);
      }

      // The teacher endpoints answer with { exam: {...} } — the admin ones
      // return the exam itself.
      const createdId = res?.exam?.id ?? res?.id;
      const targetExamId = isEditing ? initialData?.id : createdId;

      // The admin/encoder exam endpoints ignore `questions`, so the bank
      // questions picked in "Quiz Questions" / by topic are attached here
      // (already-attached ones are skipped by the backend).
      const pickedQuestionIds = combinedQuestions
        .map((q: any) => Number(q.id ?? q.question_id))
        .filter((id: number) => Number.isFinite(id) && id > 0);
      if (targetExamId && (role === "admin" || role === "encoder") && pickedQuestionIds.length > 0) {
        try {
          const attachRes: any = await examApi.batchAddQuestionsToExam(Number(targetExamId), pickedQuestionIds);
          const added = Number(attachRes?.added_count ?? attachRes?.data?.added_count ?? 0);
          if (added > 0) toast.success(`${added} question${added === 1 ? "" : "s"} added to the exam.`);
        } catch (attachErr) {
          console.error("Failed to attach the picked questions", attachErr);
          toast.warning("Exam saved, but the picked questions could not be added. Add them from the exam's questions page.");
        }
      }
      if (targetExamId && (role === "admin" || role === "encoder")) {
        try {
          await examApi.saveExamSettings(targetExamId, {
            shuffle_questions: !!formData.shuffle_questions,
            real_exam_settings: realExamSettingsPayload,
          });
        } catch (settingsErr) {
          console.error("Failed to save exam settings", settingsErr);
          toast.warning("Exam saved but failed to save protection settings.");
        }
      }

      // The exam structure (instructions, parts/sections, shared material and
      // the question order) is saved in one transactional backend call.
      if (role === "teacher" && targetExamId && !structureLocked) {
        try {
          await examStructureApi.save(targetExamId, toStructurePayload(structure));
        } catch (structureErr: any) {
          console.error("Failed to save the exam structure:", structureErr);
          toast.warning("Exam saved, but the structure could not be saved.");
        }
      }

      if (targetExamId) {
        if (role === "encoder") router.push(`${basePath}/exams`);
        else if (role === "teacher" && !isEditing) {
          // Two-stage teacher workflow: the exam exists now, so the teacher
          // assigns their students before adding the questions.
          toast.success("Exam created — assign your students next.");
          router.push(`${basePath}/exams/${targetExamId}/assign`);
        } else router.push(`${basePath}/exams/${targetExamId}/questions`);
      } else {
        router.push(`${basePath}/exams`);
      }    } catch (err: any) {
      const described = describeSubmitError(err);
      setSubmitError(described);
      toast.error(`${described.title}: ${described.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 border-b border-[#E0E1DA] pb-5 md:flex-row md:items-end">
          <div className="flex items-start gap-3">
            <Button
              variant="outline"
              size="icon"
              onClick={() => router.push(`${basePath}/exams`)}
              className="mt-0.5 shrink-0 bg-white"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-[#D99A1E]">
                <Layout className="h-3 w-3" />
                Content
                <ChevronRight className="h-3 w-3" />
                Exams
                <ChevronRight className="h-3 w-3" />
                <span className="text-[#6E6D78]">{isEditing ? "Edit" : "Create"}</span>
              </div>
              <h1 className="mt-1 font-display text-[28px] font-semibold leading-tight tracking-[-0.025em] text-[#1B1A22]">
                {isQuizCategory(formData.category_id)
                  ? (isEditing ? "Edit quiz" : "Create new quiz")
                  : (isEditing ? "Edit exam" : "Create new exam")}
              </h1>
              <p className="mt-1.5 text-sm text-[#6E6D78]">
                {isEditing ? "Update the exam configuration below." : "Set up a new exam with all the required details."}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!isEditing && role !== "teacher" && (
              <Button
                variant="outline"
                onClick={handleOpenTopicDialog}
                disabled={loadingTopics}
                className="bg-white"
              >
                {loadingTopics ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <BookOpen className="h-4 w-4 mr-2" />}
                Create from topic
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => router.push(`${basePath}/exams`)}
              className="bg-white"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="exam-editor-form"
              disabled={loading}
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
              {isEditing ? "Save changes" : "Create exam"}
            </Button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="cms-panel p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-[#4B4A56]">Form completion</span>
            <span className={cn("font-mono text-sm font-semibold", formProgress === 100 ? "text-[#1F6F54]" : "text-[#594fb6]")}>
              {formProgress}%
            </span>
          </div>
          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={cn("h-full rounded-full transition-all duration-500", formProgress === 100 ? "bg-[#1F6F54]" : "bg-[#594fb6]")}
              style={{ width: `${formProgress}%` }}
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-[#6E6D78]">
            <span className={cn("flex items-center gap-1", formData.exam_title && "text-[#1F6F54] font-semibold")}>
              {formData.exam_title ? <CheckCircle2 className="h-3 w-3" /> : <div className="h-3 w-3 rounded-full border-2 border-slate-300" />}
              Title
            </span>
            <span className={cn("flex items-center gap-1", formData.category_id && "text-[#1F6F54] font-semibold")}>
              {formData.category_id ? <CheckCircle2 className="h-3 w-3" /> : <div className="h-3 w-3 rounded-full border-2 border-slate-300" />}
              Category
            </span>
            <span className={cn("flex items-center gap-1", formData.department_ids && formData.department_ids.length > 0 && "text-[#1F6F54] font-semibold")}>
              {formData.department_ids && formData.department_ids.length > 0 ? <CheckCircle2 className="h-3 w-3" /> : <div className="h-3 w-3 rounded-full border-2 border-slate-300" />}
              Department
            </span>
            <span className={cn("flex items-center gap-1", formData.total_time > 0 && "text-[#1F6F54] font-semibold")}>
              {formData.total_time > 0 ? <CheckCircle2 className="h-3 w-3" /> : <div className="h-3 w-3 rounded-full border-2 border-slate-300" />}
              Time
            </span>
          </div>
        </div>

        {/* Premium/Free Toggle */}
        <div className={cn(
          "cms-panel flex items-center justify-between gap-4 p-5",
          role === "teacher"
            ? "bg-[#FAFAF8]"
            : formData.is_premium
              ? "bg-[#FBF6EA]"
              : "bg-[#FAFAF8]"
        )}>
          <div className="flex items-center gap-4">
            <div className={cn(
              "rounded-lg p-3",
              role === "teacher" || !formData.is_premium ? "bg-[#EEF6F2] text-[#1F6F54]" : "bg-[#FBF1DA] text-[#A9781A]"
            )}>
              {role === "teacher" || !formData.is_premium ? <Zap className="h-6 w-6" /> : <Crown className="h-6 w-6" />}
            </div>
            <div>
              <p className={cn("font-display text-lg font-semibold", role === "teacher" || !formData.is_premium ? "text-[#1B1A22]" : "text-[#1B1A22]")}>
                {role === "teacher" ? "Free exam" : formData.is_premium ? "Premium exam" : "Free exam"}
              </p>
              <p className="text-sm text-[#6E6D78]">
                {role === "teacher"
                  ? "Teacher exams are always free — they appear in your students' catalogue"
                  : formData.is_premium
                    ? "Requires paid subscription to access"
                    : "Accessible to all students for free"}
              </p>
            </div>
          </div>
          {role !== "teacher" && (
            <div className="flex items-center gap-3">
              <span className={cn("text-sm font-semibold", !formData.is_premium ? "text-emerald-600" : "text-slate-400")}>Free</span>
              <Switch
                id="is_premium"
                checked={!!formData.is_premium}
                onCheckedChange={(checked) => handleInputChange("is_premium", checked)}
                className="data-[state=checked]:bg-[#1F6F54]"
              />
              <span className={cn("text-sm font-semibold", formData.is_premium ? "text-amber-600" : "text-slate-400")}>Premium</span>
            </div>
          )}
        </div>

        <form id="exam-editor-form" onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-5 gap-8">
          {/* Inline backend-validation error panel (§ ApiError contract) */}
          {submitError && (
            <div
              role="alert"
              className="lg:col-span-5 flex items-start gap-3 rounded-xl border border-[#E6C3BA] bg-[#FBF1EE] p-4 lg:col-span-5"
            >
              <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-red-800 dark:text-red-200">{submitError.title}</p>
                <p className="text-sm text-red-700 dark:text-red-300 mt-0.5">{submitError.message}</p>
                {submitError.fields && submitError.fields.length > 0 && (
                  <p className="text-xs text-red-500 mt-1">Affected fields: {submitError.fields.join(", ")}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSubmitError(null)}
                className="rounded-lg p-1 hover:bg-red-100 dark:hover:bg-red-900/50 text-red-600"
                aria-label="Dismiss error"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
          {/* Main Form — 3 columns */}
          <div className="lg:col-span-3 space-y-6">
            {/* Exam Details */}
            <Card className="cms-panel overflow-hidden">
              <CardHeader className="border-b border-[#ECEDE7] bg-[#FAFAF8] px-6 py-4">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-[#F4F2FC] p-2 text-[#594fb6]">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="font-display text-lg font-semibold text-[#1B1A22]">Exam Details</CardTitle>
                    <CardDescription className="text-sm text-[#6E6D78]">Basic information and classification</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-6 space-y-5">
                {/* Exam Title */}
                <div className="space-y-2">
                  <Label htmlFor="exam_title" className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                    <Type className="h-4 w-4 text-indigo-500" />
                    Exam Title
                    <span className="text-red-400">*</span>
                  </Label>
                  <Input
                    id="exam_title"
                    placeholder="e.g. Higher Education Entrance Math 2024"
                    value={formData.exam_title}
                    onChange={(e) => handleInputChange("exam_title", e.target.value)}
                    className="h-12 bg-white text-base"
                    required
                  />
                </div>

                {/* Optional search metadata. Blank values let the public site generate a safe fallback. */}
                <div className="space-y-4 rounded-xl border border-[#E6E3F5] bg-[#FAF9FF] p-4">
                  <div>
                    <h3 className="text-sm font-semibold text-[#30296F]">Search engine preview (optional)</h3>
                    <p className="mt-1 text-xs text-[#6E6D78]">
                      Keep the original exam title accurate. Add a search title or description only when it improves clarity.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="seo_title" className="text-sm font-medium">SEO title</Label>
                    <Input
                      id="seo_title"
                      value={formData.seo_title || ""}
                      maxLength={255}
                      placeholder="Leave blank to generate from exam details"
                      onChange={(e) => handleInputChange("seo_title", e.target.value)}
                      className="bg-white"
                    />
                    <p className="text-xs text-[#77758A]">Suggested: {[formData.exam_title, formData.academic_year].filter(Boolean).join(" – ") || "Your exam title"}. Ofijan is appended automatically.</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="seo_description" className="text-sm font-medium">SEO description</Label>
                    <Textarea
                      id="seo_description"
                      value={formData.seo_description || ""}
                      maxLength={320}
                      rows={3}
                      placeholder="Leave blank to generate a description from verified exam content"
                      onChange={(e) => handleInputChange("seo_description", e.target.value)}
                      className="bg-white"
                    />
                    <p className="text-right text-xs text-[#77758A]">{(formData.seo_description || "").length}/320</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="seo_slug" className="text-sm font-medium">SEO slug (optional)</Label>
                    <Input
                      id="seo_slug"
                      value={formData.seo_slug || ""}
                      maxLength={255}
                      placeholder="management-exit-exam-2019"
                      onChange={(e) => handleInputChange("seo_slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, ""))}
                      className="bg-white"
                    />
                    <p className="text-xs text-[#77758A]">Stored for future readable exam links. Existing exam URLs remain unchanged.</p>
                  </div>
                  <div className="rounded-lg border border-[#E6E3F5] bg-white p-3">
                    <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#77758A]">Google result preview</p>
                    <p className="text-sm font-medium text-[#1A0DAB]">{formData.seo_title?.trim() || [formData.exam_title, formData.academic_year].filter(Boolean).join(" – ") || "Exam title"} | Ofijan</p>
                    <p className="mt-1 text-xs text-[#287A3E]">ofijan.com/exam/{initialData?.id || "exam-id"}</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#555]">{formData.seo_description?.trim() || "A description will be generated from the exam details and available practice content."}</p>
                  </div>
                </div>

                {/* Question Mode */}
                <div className="space-y-2">
                  <Label className="text-sm font-semibold text-slate-700">Question Mode</Label>
                  <Select
                    value={formData.question_mode || "text"}
                    onValueChange={(val: "text" | "image") => handleInputChange("question_mode", val)}
                  >
                    <SelectTrigger className="h-12 bg-white">
                      <SelectValue placeholder="Select mode" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="text">Text-Based</SelectItem>
                      <SelectItem value="image">Image-Based</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Category + Department in grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* Category */}
                  <div className="space-y-2">
                    <Label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-indigo-500" />
                      Exam Category
                      <span className="text-red-400">*</span>
                    </Label>
                    <Select
                      value={formData.category_id ? String(formData.category_id) : ""}
                      onValueChange={handleCategoryChange}
                    >
                      <SelectTrigger
                        className={cn(
                          "h-12 bg-white",
                          submitError?.fields?.includes("category_id") && "border-red-400 ring-2 ring-red-400/30"
                        )}
                      >
                        <SelectValue placeholder={loadingCategories ? "Loading..." : "Select category"} />
                      </SelectTrigger>
                      <SelectContent>
                        {visibleCategories.map((cat: ExamCategory) => (
                          <SelectItem key={cat.id} value={String(cat.id)}>
                            {cat.name || cat.category_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {selectedCategory && (
                      <p className="text-xs text-indigo-500 font-medium flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" />
                        {selectedCategory.name || selectedCategory.category_name}
                      </p>
                    )}
                  </div>

                  {/* Department */}
                  <div className="space-y-2">
                    <Label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                      <GraduationCap className="h-4 w-4 text-indigo-500" />
                      Department
                      {role === "teacher" ? (
                        <span className="text-red-400">*</span>
                      ) : null}
                    </Label>
                    <div className="relative">
                      <div className="flex flex-wrap gap-2 p-2 border rounded-md min-h-[48px] bg-white border-slate-200">
                        {allDepartments.length === 0 && formData.category_id ? (
                            <span className="text-sm text-slate-500">No departments available</span>
                        ) : (
                          allDepartments.map((dept: Department) => {
                            const isSelected = formData.department_ids?.includes(dept.id);
                            return (
                              <button
                                key={dept.id}
                                type="button"
                                onClick={() => handleDepartmentChange(dept.id)}
                                className={cn(
                                  "px-2 py-1 rounded text-xs font-medium border",
                                  isSelected
                                    ? "border-[#594fb6] bg-[#594fb6] text-white"
                                    : "border-[#D9DBD2] bg-white text-[#4B4A56] hover:border-[#B9BBC6] hover:bg-[#FAFAF8]"
                                )}
                              >
                                {dept.name}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                    {!formData.category_id && (
                      <p className="text-xs text-amber-600 flex items-center gap-1">
                        <AlertCircle className="h-3 w-3" />
                        Select category first
                      </p>
                    )}
                    {role === "teacher" && formData.category_id && allDepartments.length > 0 ? (
                      <p className="text-xs text-slate-400 flex items-center gap-1">
                        <Info className="h-3 w-3" />
                        Select the department(s) this exam belongs to.
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Academic Year + Password */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <Label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-indigo-500" />
                      Academic Year
                    </Label>
                    <Input
                      type="date"
                      value={academicYearDate}
                      onChange={handleAcademicYearDateChange}
                      className="h-12 bg-white"
                    />
                    {formData.academic_year && (
                      <p className="text-xs text-indigo-500 font-medium">{formData.academic_year}</p>
                    )}
                  </div>

                  {isRealExamCategory(formData.category_id) && (
                    <div className="space-y-2">
                      <Label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-amber-500" />
                        Exam Password
                        <span className="text-red-400">*</span>
                      </Label>
                      <Input
                        type="password"
                        placeholder="Required for Real Exam"
                        value={formData.password}
                        onChange={(e) => handleInputChange("password", e.target.value)}
                        className="h-12 bg-white"
                        required
                      />
                    </div>
                  )}
                </div>

                {/* Description */}
                <div className="space-y-2">
                  <Label className="text-sm font-semibold text-slate-700">
                    Internal Description / Notes
                  </Label>
                  <Textarea
                    placeholder="Enter context or internal notes for other staff..."
                    value={formData.description}
                    onChange={(e) => handleInputChange("description", e.target.value)}
                    rows={3}
                    className="resize-none"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Exam structure: general instructions, parts/sections, questions.
                Teacher exams carry the same structure as the create page, so
                both workflows stay in sync. */}
            {role === "teacher" ? (
              <Card className="cms-panel overflow-hidden">
                <CardHeader className="border-b border-[#ECEDE7] bg-[#FAFAF8] px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg bg-[#F4F2FC] p-2 text-[#594fb6]">
                      <BookOpen className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="font-display text-lg font-semibold text-[#1B1A22]">
                        Exam Structure
                      </CardTitle>
                      <CardDescription className="text-sm text-[#6E6D78]">
                        General instructions, parts and sections with their shared material
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-6 space-y-4">
                  {!initialData?.id ? (
                    <p className="text-sm text-slate-500 flex items-start gap-2">
                      <Info className="h-4 w-4 mt-0.5 shrink-0 text-indigo-500" />
                      Write the instructions and the parts now — save the exam to
                      attach questions to them.
                    </p>
                  ) : null}
                  <ExamStructureBuilder
                    value={structure}
                    onChange={setStructure}
                    questions={structureQuestions}
                    onCreateQuestion={initialData?.id ? handleCreateStructureQuestion : undefined}
                    onUploadMedia={initialData?.id ? handleUploadStructureMedia : undefined}
                    disabled={loading || structureLoading || structureLocked}
                  />
                  {structureLocked ? (
                    <p className="text-sm text-amber-600">
                      {structureLockReason ||
                        "This exam already has attempts — its content and structure are locked."}
                    </p>
                  ) : null}
                </CardContent>
              </Card>
            ) : null}

            {/* Live Preview */}
            <Card className="cms-panel overflow-hidden">
              <CardHeader className="border-b border-[#ECEDE7] bg-[#FAFAF8] px-6 py-4">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-[#F4F2FC] p-2 text-[#594fb6]">
                    <Eye className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="font-display text-lg font-semibold text-[#1B1A22]">Live Preview</CardTitle>
                    <CardDescription className="text-sm text-[#6E6D78]">How students will see this exam</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-3 rounded-lg border border-[#E0E1DA] bg-white p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <h3 className="font-display text-lg font-semibold text-[#1B1A22]">
                        {formData.exam_title || "Untitled Exam"}
                      </h3>
                      {formData.description && (
                        <p className="text-sm text-slate-500 mt-1 line-clamp-2">{formData.description}</p>
                      )}
                    </div>
                    <div className={cn(
                      "px-3 py-1 rounded-full text-xs font-bold",
                      formData.is_premium ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"
                    )}>
                      {formData.is_premium ? "Premium" : "Free"}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-sm text-[#6E6D78]">
                    {selectedCategory && (
                      <span className="flex items-center gap-1">
                        <Building2 className="h-3.5 w-3.5" />
                        {selectedCategory.name || selectedCategory.category_name}
                      </span>
                    )}
                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {formData.total_time} min
                    </span>
                    <span className="flex items-center gap-1">
                      <Target className="h-3.5 w-3.5" />
                      Pass: {formData.passing_percentage}%
                    </span>
                    {formData.shuffle_questions && (
                      <span className="flex items-center gap-1">
                        <Shuffle className="h-3.5 w-3.5" />
                        Shuffled
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    <span className={cn(
                      "flex items-center gap-1 text-xs font-semibold",
                      formData.is_active ? "text-emerald-600" : "text-slate-400"
                    )}>
                      <div className={cn("h-2 w-2 rounded-full", formData.is_active ? "bg-emerald-500" : "bg-slate-300")} />
                      {formData.is_active ? "Active" : "Draft"}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar Settings — 2 columns */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="border border-slate-200 shadow-sm overflow-hidden sticky top-24">
              <CardHeader className="border-b border-[#ECEDE7] bg-[#FAFAF8] px-6 py-4">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-[#F4F2FC] p-2 text-[#594fb6]">
                    <Settings className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="font-display text-lg font-semibold text-[#1B1A22]">Settings</CardTitle>
                    <CardDescription className="text-sm text-[#6E6D78]">Exam rules and behavior</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-6 space-y-5">
                {/* Time Limit */}
                <div className="space-y-2">
                  <Label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                    <Clock className="h-4 w-4 text-indigo-500" />
                    Time Limit (minutes)
                  </Label>
                  <div className="relative">
                    <Input
                      type="number"
                      min={1}
                      value={formData.total_time}
                      onChange={(e) => handleInputChange("total_time", Number(e.target.value))}
                      className="h-12 bg-white pr-12 text-lg font-semibold"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-slate-400 font-medium">min</span>
                  </div>
                  <div className="flex gap-2">
                    {[30, 60, 90, 120].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => handleInputChange("total_time", t)}
                        className={cn(
                          "px-3 py-1 rounded-lg text-xs font-semibold border transition",
                          formData.total_time === t
                            ? "bg-indigo-100 border-indigo-300 text-indigo-700"
                            : "bg-white border-slate-200 text-slate-500 hover:border-slate-300"
                        )}
                      >
                        {t}m
                      </button>
                    ))}
                  </div>
                </div>

                {/* Passing Mark */}
                <div className="space-y-2">
                  <Label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                    <Target className="h-4 w-4 text-indigo-500" />
                    Passing Mark (%)
                  </Label>
                  <div className="relative">
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      value={formData.passing_percentage}
                      onChange={(e) => handleInputChange("passing_percentage", Number(e.target.value))}
                      className="h-12 bg-white pr-12 text-lg font-semibold"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-lg text-slate-400 font-bold">%</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        (formData.passing_percentage ?? 0) >= 70 ? "bg-emerald-500" : (formData.passing_percentage ?? 0) >= 50 ? "bg-amber-500" : "bg-red-500"
                      )}
                      style={{ width: `${formData.passing_percentage ?? 0}%` }}
                    />
                  </div>
                </div>

                <div className="h-px bg-slate-100" />

                {/* Allowed Attempt Modes */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Gamepad2 className="h-4 w-4 text-purple-500" />
                    <p className="text-sm font-semibold text-slate-700">Allowed Attempt Modes</p>
                  </div>
                  <p className="text-xs text-slate-400">
                    Students can only start this exam in the selected modes. Leave all unchecked to use the category defaults.
                  </p>
                  {examModes.length > 0 && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      {examModes.map((mode) => {
                        const checked = formData.allowed_modes?.includes(mode.name) ?? false;
                        return (
                          <label
                            key={mode.id}
                            className={cn(
                              "flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition-colors",
                              checked ? "border-blue-300 bg-blue-50" : "border-slate-100 bg-slate-50 hover:border-slate-200"
                            )}
                          >
                            <Checkbox
                              checked={checked}
                              onCheckedChange={(v) => {
                                const next = new Set(formData.allowed_modes ?? []);
                                if (v) next.add(mode.name);
                                else next.delete(mode.name);
                                handleInputChange("allowed_modes", Array.from(next));
                              }}
                            />
                            <span className="text-xs font-medium text-slate-700">{mode.name === "real_state" ? "Real Exam Mode" : `${mode.name.charAt(0).toUpperCase()}${mode.name.slice(1)} Mode`}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="h-px bg-slate-100" />

                {/* Toggles */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="flex items-center gap-3">
                      <Shuffle className="h-4 w-4 text-indigo-500" />
                      <div>
                        <p className="text-sm font-semibold text-slate-700">Shuffle Questions</p>
                        <p className="text-xs text-slate-400">Randomize question order</p>
                      </div>
                    </div>
                    <Switch
                      checked={!!formData.shuffle_questions}
                      onCheckedChange={(checked) => handleInputChange("shuffle_questions", checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="flex items-center gap-3">
                      <ShieldCheck className="h-4 w-4 text-emerald-500" />
                      <div>
                        <p className="text-sm font-semibold text-slate-700">Active Status</p>
                        <p className="text-xs text-slate-400">Make exam visible to students</p>
                      </div>
                    </div>
                    <Switch
                      checked={!!formData.is_active}
                      onCheckedChange={(checked) => handleInputChange("is_active", checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="flex items-center gap-3">
                      <ShieldCheck className="h-4 w-4 text-indigo-500" />
                      <div>
                        <p className="text-sm font-semibold text-slate-700">Watermark Exam Content</p>
                        <p className="text-xs text-slate-400">Identity stamp deters screenshots — copies stay traceable</p>
                      </div>
                    </div>
                    <Switch
                      checked={!!formData.watermark_enabled}
                      onCheckedChange={(checked) => handleInputChange("watermark_enabled", checked)}
                    />
                  </div>

                  {formData.watermark_enabled && (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <label className="text-xs font-medium text-slate-500 mb-1.5 block">Watermark text</label>
                      <Input
                        value={formData.watermark_text || ""}
                        onChange={(e) => handleInputChange("watermark_text", e.target.value)}
                        maxLength={100}
                        placeholder="OFIJAN PROTECTED EXAM"
                      />
                      <p className="text-xs text-slate-400 mt-1.5">
                        Shown on every tile over the exam, alongside the student&apos;s name and attempt ID.
                      </p>
                    </div>
                  )}
                </div>
              </CardContent>
              <CardFooter className="p-6 bg-slate-50 border-t border-slate-100">
                <div className="w-full flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Status</span>
                  <span className={cn(
                    "flex items-center gap-1.5 text-xs font-bold",
                    formData.is_active ? "text-emerald-600" : "text-slate-400"
                  )}>
                    <div className={cn("h-2 w-2 rounded-full", formData.is_active ? "bg-emerald-500 animate-pulse" : "bg-slate-300")} />
                    {formData.is_active ? "Ready to Publish" : "Draft Mode"}
                  </span>
                </div>
              </CardFooter>
            </Card>

            {/* ── Real Exam Security Settings ─────────────────────────────────
                Only shown when the selected category is Real Exam.
                These settings control the anti-cheating and integrity system. */}
            {isRealExamCategory(formData.category_id) && (
              <Card className="border border-red-200 shadow-sm overflow-hidden">
                <CardHeader className="bg-red-50 border-b border-red-100 py-5 px-6">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-red-100 text-red-600">
                      <AlertTriangle className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="font-display text-lg font-semibold text-[#1B1A22]">Real Exam Security</CardTitle>
                      <CardDescription className="text-sm text-[#6E6D78]">
                        Anti-cheating controls — enforced server-side, not just in the browser
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-6 space-y-6">
                  {/* ── Attempt Limits ──────────────────────────────────── */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Attempt Limits</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label className="text-sm font-semibold text-slate-700">Max Attempts</Label>
                        <Input
                          type="number"
                          min={1}
                          max={100}
                          value={formData.attempt_limit ?? 1}
                          onChange={(e) => handleInputChange("attempt_limit", Math.max(1, parseInt(e.target.value) || 1))}
                        />
                        <p className="text-xs text-slate-400">How many times a student can take this exam</p>
                      </div>
                    </div>
                  </div>

                  {/* ── Anti-Cheating Detection ────────────────────────── */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Anti-Cheating Detection</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {[
                        { key: "fullscreen_required", label: "Fullscreen Required", desc: "Exam must be in fullscreen mode" },
                        { key: "tab_switch_detection", label: "Tab Switch Detection", desc: "Record when student switches tabs" },
                        { key: "copy_paste_detection", label: "Copy/Paste Detection", desc: "Record copy, paste, and cut events" },
                        { key: "right_click_detection", label: "Right-Click Detection", desc: "Block context menu during exam" },
                        { key: "multiple_tab_detection", label: "Multiple Tab Detection", desc: "Detect if exam is open in multiple tabs" },
                      ].map(({ key, label, desc }) => (
                        <div key={key} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                          <div>
                            <p className="text-sm font-semibold text-slate-700">{label}</p>
                            <p className="text-xs text-slate-400">{desc}</p>
                          </div>
                          <Switch
                            checked={!!(formData as any)[key]}
                            onCheckedChange={(checked) => handleInputChange(key as any, checked)}
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* ── Violation & Escalation ─────────────────────────── */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Violation & Escalation</h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label className="text-sm font-semibold text-slate-700">Violation Threshold</Label>
                        <Input
                          type="number"
                          min={1}
                          max={1000}
                          value={formData.violation_threshold ?? 10}
                          onChange={(e) => handleInputChange("violation_threshold", Math.max(1, parseInt(e.target.value) || 10))}
                        />
                        <p className="text-xs text-slate-400">Score that triggers auto-submit</p>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-semibold text-slate-700">Warn At</Label>
                        <Input
                          type="number"
                          min={1}
                          max={100}
                          value={formData.escalation_warn_at ?? 3}
                          onChange={(e) => handleInputChange("escalation_warn_at", Math.max(1, parseInt(e.target.value) || 3))}
                        />
                        <p className="text-xs text-slate-400">Violation score to show warning</p>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-semibold text-slate-700">Lock At</Label>
                        <Input
                          type="number"
                          min={2}
                          max={100}
                          value={formData.escalation_lock_at ?? 5}
                          onChange={(e) => handleInputChange("escalation_lock_at", Math.max(2, parseInt(e.target.value) || 5))}
                        />
                        <p className="text-xs text-slate-400">Score that locks attempt (re-auth)</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <div>
                        <p className="text-sm font-semibold text-slate-700">Auto-Submit on Threshold</p>
                        <p className="text-xs text-slate-400">Automatically submit when violation score is reached</p>
                      </div>
                      <Switch
                        checked={!!formData.auto_submit_on_threshold}
                        onCheckedChange={(checked) => handleInputChange("auto_submit_on_threshold", checked)}
                      />
                    </div>
                  </div>

                  {/* ── Question & Result Options ──────────────────────── */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Question & Result Options</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                        <div>
                          <p className="text-sm font-semibold text-slate-700">Randomize Questions</p>
                          <p className="text-xs text-slate-400">Shuffle question order per attempt</p>
                        </div>
                        <Switch
                          checked={!!formData.randomize_questions}
                          onCheckedChange={(checked) => handleInputChange("randomize_questions", checked)}
                        />
                      </div>
                      <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                        <div>
                          <p className="text-sm font-semibold text-slate-700">Randomize Options</p>
                          <p className="text-xs text-slate-400">Shuffle answer option order</p>
                        </div>
                        <Switch
                          checked={!!formData.randomize_options}
                          onCheckedChange={(checked) => handleInputChange("randomize_options", checked)}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label className="text-sm font-semibold text-slate-700">Result Visibility</Label>
                        <select
                          value={formData.result_visibility || "score_only"}
                          onChange={(e) => handleInputChange("result_visibility", e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/30"
                        >
                          <option value="score_only">Score Only</option>
                          <option value="full_review">Full Review (with answers)</option>
                        </select>
                        <p className="text-xs text-slate-400">What students see after submission</p>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-semibold text-slate-700">Network Disconnect</Label>
                        <select
                          value={formData.network_disconnect_policy || "resume"}
                          onChange={(e) => handleInputChange("network_disconnect_policy", e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/30"
                        >
                          <option value="resume">Resume (student can reconnect)</option>
                          <option value="submit">Auto-Submit (finalized on disconnect)</option>
                        </select>
                        <p className="text-xs text-slate-400">What happens when connection is lost</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Quiz Questions — select the questions that make up this quiz.
                Only rendered when the selected category is a Quiz. Questions come
                from a chosen topic (or can be added after creation). */}
            {isQuizCategory(formData.category_id) && (
              <Card className="border border-purple-200 shadow-sm overflow-hidden">
                <CardHeader className="bg-purple-50 border-b border-purple-100 py-5 px-6">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-purple-100 text-purple-600">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="font-display text-lg font-semibold text-[#1B1A22]">Quiz Questions</CardTitle>
                      <CardDescription className="text-sm text-[#6E6D78]">
                        Pick a topic to pre-fill the quiz with its questions, or add them later.
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-6 space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="text-sm text-slate-600">
                      {topicQuestions.length + quizPickedQuestions.length > 0
                        ? `${topicQuestions.length + quizPickedQuestions.length} question${topicQuestions.length + quizPickedQuestions.length === 1 ? "" : "s"} selected`
                        : "No questions selected yet"}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleOpenTopicDialog}
                        disabled={loadingTopics}
                        className="rounded-xl border-purple-200 text-purple-600 hover:bg-purple-50"
                      >
                        {loadingTopics ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <BookOpen className="h-4 w-4 mr-2" />}
                        Pick from Topic
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleOpenQuizQuestionDialog}
                        className="rounded-xl border-purple-200 text-purple-600 hover:bg-purple-50"
                      >
                        <FileText className="h-4 w-4 mr-2" />
                        Pick Questions
                      </Button>
                    </div>
                  </div>
                  {topicQuestions.length > 0 && (
                    <ul className="text-xs text-slate-500 space-y-1 max-h-40 overflow-y-auto">
                      {topicQuestions.slice(0, 8).map((q: any, i: number) => (
                        <li key={q.id ?? i} className="truncate">
                          {i + 1}. {q.question_text || "(no text)"}
                        </li>
                      ))}
                      {topicQuestions.length > 8 && (
                        <li className="text-slate-400">…and {topicQuestions.length - 8} more</li>
                      )}
                    </ul>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Quiz Configuration — availability window + league competition.
                Only rendered when the selected category is a Quiz (slug/name),
                matching the backend's server-side rules. */}
            {isQuizCategory(formData.category_id) && (
              <Card className="border border-purple-200 shadow-sm overflow-hidden">
                <CardHeader className="bg-purple-50 border-b border-purple-100 py-5 px-6">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-purple-100 text-purple-600">
                      <Gamepad2 className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="font-display text-lg font-semibold text-[#1B1A22]">Quiz Configuration</CardTitle>
                      <CardDescription className="text-sm text-[#6E6D78]">
                        Gaming Mode only · 1 attempt · no retry (enforced by the backend)
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-6 space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="space-y-2">
                      <Label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-purple-500" />
                        Available From (Addis Ababa time)
                      </Label>
                      <Input
                        type="datetime-local"
                        value={toLocalInputValue(formData.active_from as any)}
                        onChange={(e) => handleInputChange("active_from", fromAddisInputValue(e.target.value))}
                        className="h-11 border-slate-200 focus:border-purple-400"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-purple-500" />
                        Available Until (Addis Ababa time)
                      </Label>
                      <Input
                        type="datetime-local"
                        value={toLocalInputValue(formData.active_until as any)}
                        onChange={(e) => handleInputChange("active_until", fromAddisInputValue(e.target.value))}
                        className="h-11 border-slate-200 focus:border-purple-400"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-purple-500" />
                      League Competition
                    </Label>
                    <Select
                      value={formData.league_id ? String(formData.league_id) : "none"}
                      onValueChange={(val) => handleInputChange("league_id", val === "none" ? null : Number(val))}
                    >
                      <SelectTrigger className="h-11 border-slate-200 focus:border-purple-400">
                        <SelectValue placeholder={loadingLeagues ? "Loading leagues..." : "Select a league (optional)"} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No league</SelectItem>
                        {leagues.map((league) => (
                          <SelectItem key={league.id} value={String(league.id)}>
                            {league.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-slate-400">
                      The quiz competes in this league&apos;s existing leaderboard and XP system.
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </form>
      </div>

      {/* Topic Selection Dialog */}
      <Dialog open={isTopicDialogOpen} onOpenChange={setIsTopicDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto rounded-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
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
                className="pl-10 rounded-xl h-12"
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
                  <p>No topics found.</p>
                </div>
              ) : (
                topics
                  .filter((t) =>
                    topicSearchQuery
                      ? (t.topic_name || t.name || "").toLowerCase().includes(topicSearchQuery.toLowerCase())
                      : true
                  )
                  .map((topic) => (
                    <div
                      key={topic.topic_id || topic.id}
                      className="p-4 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50 transition-all cursor-pointer"
                      onClick={() => handleSelectTopic(topic)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <h4 className="font-semibold text-slate-900">{topic.topic_name || topic.name}</h4>
                          <div className="flex items-center gap-3 mt-1 text-sm text-slate-500">
                            <span className="flex items-center gap-1">
                                                            <FileText className="h-3.5 w-3.5" />
                              {typeof topic.total_questions === "number" ? `${topic.total_questions} questions` : "—"}
                            </span>
                            {topic.category_name && (
                              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-xs">
                                {topic.category_name}
                              </span>
                            )}
                          </div>
                        </div>
                        <Button size="sm" variant="outline" className="rounded-lg border-indigo-200 text-indigo-600 hover:bg-indigo-50">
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

      {/* Quiz Question Picker Dialog */}
      <Dialog open={quizQuestionDialogOpen} onOpenChange={setQuizQuestionDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto rounded-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <FileText className="h-5 w-5 text-purple-500" />
              Pick Quiz Questions
            </DialogTitle>
            <DialogDescription>
              Select individual questions to include in this quiz.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search questions..."
                value={quizQuestionSearch}
                onChange={(e) => setQuizQuestionSearch(e.target.value)}
                className="pl-10 rounded-xl h-12"
              />
            </div>
            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {quizLoadingQuestions ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-purple-500" />
                  <span className="ml-2 text-slate-500">Loading questions...</span>
                </div>
              ) : quizAvailableQuestions.length === 0 ? (
                <div className="text-center py-8 text-slate-500">
                  <FileText className="h-12 w-12 mx-auto mb-2 text-slate-300" />
                  <p>No questions found.</p>
                </div>
              ) : (
                quizAvailableQuestions
                  .filter((q) =>
                    quizQuestionSearch
                      ? (q.question_text || "").toLowerCase().includes(quizQuestionSearch.toLowerCase())
                      : true
                  )
                  .map((q) => {
                    const picked = quizPickedQuestions.some(
                      (p) => (p.id ?? p.question_id) === (q.id ?? q.question_id)
                    );
                    return (
                      <div
                        key={q.id ?? q.question_id}
                        className={`p-3 rounded-xl border transition-all cursor-pointer ${picked ? "border-purple-400 bg-purple-50" : "border-slate-200 hover:border-purple-300"}`}
                        onClick={() => toggleQuizPickedQuestion(q)}
                      >
                        <div className="flex items-start gap-3">
                          <input type="checkbox" checked={picked} readOnly className="mt-1" />
                          <div className="flex-1">
                            <p className="text-sm text-slate-900 line-clamp-2">{q.question_text}</p>
                            <p className="text-xs text-slate-400 mt-1">{q.options?.length || 0} options</p>
                          </div>
                        </div>
                      </div>
                    );
                  })
              )}
            </div>
            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-slate-500">
                Page {quizQuestionPage} of {quizQuestionTotalPages} ({quizQuestionTotal} total) — {quizPickedQuestions.length} selected
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-xl"
                  disabled={quizQuestionPage <= 1 || quizLoadingQuestions}
                  onClick={() => loadQuizQuestions(quizQuestionPage - 1)}
                >
                  Prev
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-xl"
                  disabled={quizQuestionPage >= quizQuestionTotalPages || quizLoadingQuestions}
                  onClick={() => loadQuizQuestions(quizQuestionPage + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setQuizQuestionDialogOpen(false)} className="rounded-xl">
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
