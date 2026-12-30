"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  examImportApi,
  examApi,
  categoryApi,
  departmentApi,
  courseApi,
  type ExamCategory,
  type Department,
  type Course,
  type ExamConfigData,
} from "@/lib/api";
import {
  ArrowLeft,
  ArrowRight,
  Upload,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  FileJson,
  Loader2,
  RefreshCw,
  Clock,
  BookOpen,
  HelpCircle,
  Shield,
  Eye,
  Check,
  Lock,
  Sparkles,
  Layers,
  ChevronDown,
  ChevronUp,
  Search,
  X,
} from "lucide-react";
import { CurriculumMappingPanel, type CurriculumAudit } from "@/components/admin/curriculum-mapping-panel";

interface FormState {
  exam_title: string;
  description: string;
  category_id: string;
  department_id: string;
  course_id: string;
  total_time: number;
  passing_percentage: number;
  is_active: boolean;
  is_premium: boolean;
  audience: "public" | "premium" | "department";
  academic_year: string;
  password: string;
  instructions: string;
}

function createDefaultFormState(): FormState {
  return {
    exam_title: "",
    description: "",
    category_id: "",
    department_id: "",
    course_id: "",
    total_time: 60,
    passing_percentage: 50,
    is_active: false,
    is_premium: false,
    audience: "public",
    academic_year: "",
    password: "",
    instructions: "",
  };
}

export default function CreateExamJsonPage() {
  const router = useRouter();

  // Wizard Steps: 1: Upload & Inspect, 2: Configure & Audit, 3: Review, 4: Complete
  const [step, setStep] = useState<number>(1);
  const [mode, setMode] = useState<"create" | "update">("create");

  // File & API State
  const [file, setFile] = useState<File | null>(null);
  const [validation, setValidation] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [report, setReport] = useState<any>(null);
  const [submitError, setSubmitError] = useState<{ message: string; errors?: string[]; backendError?: boolean; details?: any } | null>(null);

  // Reference Data from Backend
  const [categories, setCategories] = useState<ExamCategory[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [allExams, setAllExams] = useState<any[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string>("");
  const [examSearchQuery, setExamSearchQuery] = useState<string>("");
  const [showPreviewQuestions, setShowPreviewQuestions] = useState<boolean>(false);

  // Form State
  const [form, setForm] = useState<FormState>(createDefaultFormState());

  // Track field touch/errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Fetch reference categories and departments on mount
  useEffect(() => {
    let mounted = true;

    categoryApi
      .getAll()
      .then((res: any) => {
        if (!mounted) return;
        const list = Array.isArray(res) ? res : res?.data || [];
        setCategories(list);
      })
      .catch((err) => console.warn("Failed to load categories:", err));

        departmentApi
      .getAllSimple()
      .then((res: any) => {
        if (!mounted) return;
        const list = Array.isArray(res) ? res : res?.data || [];
        setDepartments(list);
      })
      .catch((err) => console.warn("Failed to load departments:", err));

    return () => {
      mounted = false;
    };
  }, []);

  // Courses come from the selected department's curriculum only.
  const [coursesLoading, setCoursesLoading] = useState(false);
  useEffect(() => {
    if (!form.department_id) {
      setCourses([]);
      return;
    }
    let mounted = true;
    setCoursesLoading(true);
    courseApi
      .getByDepartment(Number(form.department_id))
      .then((res: any) => {
        if (!mounted) return;
        const list: Course[] = Array.isArray(res) ? res : res?.data || [];
        setCourses(list);
        // Drop a course that is not in this department's curriculum.
        setForm((prev) =>
          prev.course_id && !list.some((c: any) => String(c.id) === String(prev.course_id))
            ? { ...prev, course_id: "" }
            : prev
        );
      })
      .catch((err) => {
        console.warn("Failed to load department courses:", err);
        if (mounted) setCourses([]);
      })
      .finally(() => mounted && setCoursesLoading(false));
    return () => {
      mounted = false;
    };
  }, [form.department_id]);

  // Curriculum mapping check (from the last validate-json call)
  const [checkingMapping, setCheckingMapping] = useState(false);
  const [checkedContext, setCheckedContext] = useState<{ department_id: string; course_id: string } | null>(null);
  const curriculumAudit: CurriculumAudit | null = validation?.curriculum_audit ?? null;
  const validationExams: any[] = Array.isArray(validation?.exams) ? validation.exams : [];
  const isMultiExamFile = validationExams.length > 1;
  const fileHasNoCategory = Boolean(validation) && !isMultiExamFile && !validation?.detected_metadata?.category_id;
  const mappingStale =
    !!checkedContext &&
    (checkedContext.department_id !== form.department_id || checkedContext.course_id !== form.course_id);

  /** Re-run validate-json against the department/course chosen in the form. Returns the report. */
  const recheckMapping = async (): Promise<any | null> => {
    if (!file) return null;
    setCheckingMapping(true);
    try {
      const res = await examImportApi.validateNew(file, {
        department_id: form.department_id ? Number(form.department_id) : null,
        course_id: form.course_id ? Number(form.course_id) : null,
      });
      setValidation(res);
      setCheckedContext({ department_id: form.department_id, course_id: form.course_id });
      return res;
    } catch (err: any) {
      toast.error(err.message || "Failed to check curriculum mapping.");
      return null;
    } finally {
      setCheckingMapping(false);
    }
  };

  // Fetch exams for update mode
  useEffect(() => {
    if (mode === "update") {
      examApi
        .getAll({ limit: 500 })
        .then((res: any) => {
          setAllExams(Array.isArray(res) ? res : res?.data || []);
        })
        .catch((err) => console.warn("Failed to load exams:", err));
    }
  }, [mode]);

  // Handle file selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0];
      // A new file is a new import job: never carry metadata or validation
      // results from the previous file into this one.
      setFile(selected);
      setValidation(null);
      setReport(null);
      setSubmitError(null);
      setCheckedContext(null);
      setErrors({});
      setForm(createDefaultFormState());
      // Preserve the selected operation and target exam in update mode.
      setStep(1);
    }
  };

  // Inspect & Validate JSON
  const handleValidate = async () => {
    if (!file) {
      toast.error("Please select a JSON file to inspect.");
      return;
    }

    setLoading(true);
    setErrors({});

    try {
      const res = await examImportApi.validateNew(file);
      setValidation(res);

      if (res?.valid) {
        toast.success("JSON structure validated successfully!");

        // Pre-fill form from detected metadata (without silently defaulting required fields)
        const detected = res.detected_metadata || {};
        setForm((prev) => ({
          ...prev,
          exam_title: detected.exam_title || prev.exam_title,
          description: detected.description || prev.description,
          category_id: detected.category_id ? String(detected.category_id) : prev.category_id,
          department_id: detected.department_id ? String(detected.department_id) : prev.department_id,
          course_id: detected.course_id ? String(detected.course_id) : prev.course_id,
          total_time: detected.total_time ? Number(detected.total_time) : prev.total_time,
          passing_percentage:
            detected.passing_percentage !== undefined && detected.passing_percentage !== null
              ? Number(detected.passing_percentage)
              : prev.passing_percentage,
          academic_year: detected.academic_year || prev.academic_year,
          is_premium: Boolean(detected.is_premium || detected.audience === "premium"),
          audience: detected.is_premium || detected.audience === "premium" ? "premium" : "public",
          instructions: Array.isArray(detected.instructions)
            ? detected.instructions
                .map((item: any) => (typeof item === "string" ? item : item?.content || ""))
                .filter(Boolean)
                .join("\n")
            : detected.instructions || prev.instructions,
        }));

        setCheckedContext({
          department_id: detected.department_id ? String(detected.department_id) : "",
          course_id: detected.course_id ? String(detected.course_id) : "",
        });
        setStep(2);
      } else {
        toast.error("JSON validation failed with errors. Review the issues below.");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to validate JSON file.");
    } finally {
      setLoading(false);
    }
  };

  // Check if selected category is a "Real Exam" category
  const selectedCategory = useMemo(() => {
    if (!form.category_id) return null;
    return categories.find((c) => String(c.id) === String(form.category_id)) || null;
  }, [form.category_id, categories]);

  const isRealExamCategory = useMemo(() => {
    if (!selectedCategory) return false;
    const name = (selectedCategory.name || selectedCategory.category_name || "").toLowerCase();
    return name.includes("real exam");
  }, [selectedCategory]);

  // Filter departments by selected category if applicable
  const filteredDepartments = useMemo(() => {
    if (!form.category_id) return departments;
    const catId = Number(form.category_id);
    const matched = departments.filter((d: any) => {
      const deptCatId = d.exam_category_id || d.category_id;
      return !deptCatId || Number(deptCatId) === catId;
    });
    return matched.length > 0 ? matched : departments;
  }, [form.category_id, departments]);

  // Selected department object
  const selectedDepartment = useMemo(() => {
    if (!form.department_id) return null;
    return departments.find((d) => String(d.id) === String(form.department_id)) || null;
  }, [form.department_id, departments]);

  const selectedCourse = useMemo(() => {
    if (!form.course_id) return null;
    return (courses as any[]).find((c) => String(c.id) === String(form.course_id)) || null;
  }, [form.course_id, courses]);

  // Question audit metrics
  const audit = validation?.question_audit || {
    total_questions: validation?.total_questions || 0,
    total_marks: validation?.total_marks || 0,
    missing_explanation_count: 0,
    missing_correct_answer_count: 0,
    empty_options_count: 0,
    issues: [],
  };

  // Validate step 2 configuration
  const handleProceedToReview = async () => {
    const newErrors: Record<string, string> = {};

    if (!form.exam_title.trim()) {
      newErrors.exam_title = "Exam title is required and cannot be empty.";
    }

    if (!form.category_id) {
      newErrors.category_id = "Please select an Exam Category. A category must be explicitly chosen.";
    }

    if (!form.total_time || form.total_time < 1) {
      newErrors.total_time = "Duration is required and must be at least 1 minute.";
    }

    if (form.passing_percentage < 0 || form.passing_percentage > 100) {
      newErrors.passing_percentage = "Passing percentage must be between 0 and 100%.";
    }

    if (isRealExamCategory && !form.password.trim()) {
      newErrors.password = "Real Exam categories strictly require an exam password.";
    }

    if (form.course_id && !form.department_id) {
      newErrors.course_id = "Select the department whose curriculum this course belongs to.";
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      toast.error("Please resolve the highlighted form errors before proceeding.");
      return;
    }

    // Always confirm the curriculum mapping against the final department/course.
    const report = await recheckMapping();
    if (!report) return;
    if (!report.valid) {
      toast.error("Curriculum mapping check failed. Fix the listed questions or choose a different course.");
      return;
    }

    setStep(3);
  };

  // Execute Final Creation / Update
  const handleConfirmAndImport = async () => {
    if (!file) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      let res;
      if (mode === "create") {
        if (!isMultiExamFile && !(Number(form.category_id) > 0)) {
          setErrors({ ...errors, category_id: "Please select an Exam Category before importing." });
          setStep(2);
          toast.error("Please select an Exam Category before importing. The file category is not used when you choose one here.");
          return;
        }
        if (isMultiExamFile && validationExams.some((exam: any) => !(Number(exam?.category_id) > 0))) {
          setStep(1);
          toast.error("A multi-exam file must give every exam its own valid category_id. Fix the file and inspect it again.");
          return;
        }
      }
      if (mode === "update") {
        if (!selectedExamId) {
          toast.error("Please select an existing exam to update.");
          setSubmitting(false);
          return;
        }
        res = await examImportApi.applyUpdate(file, Number(selectedExamId));
      } else {
        const configPayload: ExamConfigData = {
          exam_title: form.exam_title.trim(),
          description: form.description.trim(),
          category_id: Number(form.category_id),
          department_id: form.department_id ? Number(form.department_id) : null,
          course_id: form.course_id ? Number(form.course_id) : null,
          total_time: Number(form.total_time),
          passing_percentage: Number(form.passing_percentage),
          is_active: Boolean(form.is_active),
          is_premium: Boolean(form.is_premium),
          audience: form.is_premium ? "premium" : "public",
          academic_year: form.academic_year.trim() || null,
          password: form.password.trim() || null,
          instructions: form.instructions
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
        };

        res = await examImportApi.createNew(file, configPayload);
      }

      setReport(res);
      setStep(4);
      toast.success(res?.message || (mode === "update" ? "Exam updated successfully!" : "Exam created successfully!"));
    } catch (err: any) {
      const msg = err.message || "Failed to create exam from JSON.";
      // Show field names with their messages, so the real cause is readable
      // without opening the browser console.
      const errList: string[] | undefined = Array.isArray(err.errors)
        ? err.errors.map((item: any) => (typeof item === "string" ? item : JSON.stringify(item)))
        : err.errors && typeof err.errors === "object"
          ? Object.entries(err.errors).flatMap(([field, messages]) => {
              const list = Array.isArray(messages) ? messages : [messages];
              return list
                .filter((m: any) => m !== undefined && m !== null && String(m).trim())
                .map((m: any) => (field === "_general" ? String(m) : `${field}: ${m}`));
            })
          : undefined;
      setSubmitError({
        message: msg,
        errors: errList,
        backendError: Boolean(err?.backendError),
        details: err?.details,
      });
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Reset wizard
  const handleReset = () => {
    setFile(null);
    setValidation(null);
    setReport(null);
    setSubmitError(null);
    setCheckedContext(null);
    setSelectedExamId("");
    setMode("create");
    setShowPreviewQuestions(false);
    setLoading(false);
    setSubmitting(false);
    setStep(1);
    setErrors({});
    setForm(createDefaultFormState());
  };

  const createdExamId = report?.exam_id || report?.created_exams?.[0]?.id || report?.id;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      {/* Header & Step Indicator */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push("/admin/exams")}
            className="gap-2"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Exams
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Create New Exam from JSON</h1>
            <p className="text-xs text-muted-foreground">
              Upload JSON question bank, configure exam parameters, and import into database.
            </p>
          </div>
        </div>

        {/* Wizard Progress Pills */}
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground bg-muted/60 p-1.5 rounded-lg border">
          <span
            className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
              step === 1 ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground"
            }`}
          >
            1. Upload & Inspect
          </span>
          <span>&rarr;</span>
          <span
            className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
              step === 2 ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground"
            }`}
          >
            2. Configure & Audit
          </span>
          <span>&rarr;</span>
          <span
            className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
              step === 3 ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground"
            }`}
          >
            3. Review
          </span>
          <span>&rarr;</span>
          <span
            className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
              step === 4 ? "bg-emerald-600 text-white shadow-sm" : "text-muted-foreground"
            }`}
          >
            4. Complete
          </span>
        </div>
      </div>

      {/* Main Container Card */}
      <Card className="shadow-sm border">
        <CardHeader>
          <CardTitle>
            {step === 1 && "Step 1: Upload JSON & Inspect Questions"}
            {step === 2 && "Step 2: Configure Exam Settings & Question Audit"}
            {step === 3 && "Step 3: Review Exam Metadata Before Importing"}
            {step === 4 && (mode === "update" ? "Step 4: Exam Successfully Updated" : "Step 4: Exam Successfully Created")}
          </CardTitle>
          <CardDescription>
            {step === 1 &&
              "Upload an exported JSON bundle. The system will audit the structure and extract detected metadata."}
            {step === 2 &&
              "Select category, department, duration, and publication settings. Verify all question audit items."}
            {step === 3 &&
              "Differentiate detected JSON values from your admin configurations before committing to the database."}
            {step === 4 &&
              (mode === "update"
                ? "The selected exam has been updated with the uploaded question data."
                : "The exam and questions have been safely written to the database with a new unique exam ID.")}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* ================= STEP 1: UPLOAD & INSPECT ================= */}
          {step === 1 && (
            <div className="space-y-6">
              {/* Mode Toggle */}
              <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/40 border">
                <span className="text-sm font-medium">Operation Mode:</span>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={mode === "create" ? "default" : "outline"}
                    onClick={() => setMode("create")}
                    className="gap-1.5"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Create New Exam
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={mode === "update" ? "default" : "outline"}
                    onClick={() => setMode("update")}
                    className="gap-1.5"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    Update Existing Exam
                  </Button>
                </div>
              </div>

              {mode === "update" && (
                <div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-3">
                  <Label htmlFor="target-exam-select" className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                    Select Existing Exam to Update:
                  </Label>
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                    <Input
                      placeholder="Search exams by title or ID..."
                      value={examSearchQuery}
                      onChange={(e) => setExamSearchQuery(e.target.value)}
                      className="pl-8 bg-white dark:bg-slate-900 text-sm"
                    />
                    {examSearchQuery && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 p-0"
                        onClick={() => setExamSearchQuery("")}
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                  <select
                    id="target-exam-select"
                    className="w-full p-2.5 border rounded-md bg-white dark:bg-slate-900 text-sm"
                    value={selectedExamId}
                    onChange={(e) => setSelectedExamId(e.target.value)}
                  >
                    <option value="">-- Choose an exam to overwrite/update --</option>
                    {allExams
                      .filter((e) => {
                        if (!examSearchQuery.trim()) return true;
                        const q = examSearchQuery.toLowerCase().trim();
                        const title = (e.exam_title || "").toLowerCase();
                        const idStr = String(e.id);
                        return title.includes(q) || idStr.includes(q);
                      })
                      .map((e) => (
                        <option key={e.id} value={e.id}>
                          #{e.id} — {e.exam_title || `Exam #${e.id}`} ({e.questions_count ?? 0} questions)
                        </option>
                      ))}
                  </select>
                </div>
              )}

              {/* Drag & Drop File Upload Area */}
              <div
                className={`border-2 border-dashed rounded-xl p-8 text-center space-y-4 transition-colors ${
                  file ? "border-primary/80 bg-primary/5" : "border-muted-foreground/30 hover:border-primary/50"
                }`}
              >
                <div className="mx-auto w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                  <FileJson className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold">Choose a JSON Exam File</p>
                  <p className="text-xs text-muted-foreground">
                    Accepts exam JSON with metadata, questions, options, explanations, and optional curriculum IDs.
                  </p>
                  <a
                    href="/templates/ofijan-exam-import-template.json"
                    download="ofijan-exam-import-template.json"
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary underline underline-offset-4 hover:opacity-80"
                  >
                    <FileJson className="h-3.5 w-3.5" /> Download Ofijan JSON template
                  </a>
                  <p className="text-[11px] text-muted-foreground">
                    The sample file has no exam category. Select one on the next step.
                  </p>
                </div>

                <input
                  type="file"
                  id="json-file-input"
                  accept=".json,application/json"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => document.getElementById("json-file-input")?.click()}
                  className="gap-2"
                >
                  <Upload className="h-4 w-4" /> Browse JSON File
                </Button>

                {file && (
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border border-emerald-200 text-xs font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Selected: <span className="font-semibold">{file.name}</span> ({(file.size / 1024).toFixed(1)} KB)
                  </div>
                )}
              </div>

              {/* Validation Errors Box if any */}
              {validation && !validation.valid && (
                <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 space-y-2">
                  <div className="flex items-center gap-2 font-semibold">
                    <AlertCircle className="h-5 w-5 text-red-600" />
                    JSON Validation Errors:
                  </div>
                  <ul className="list-disc list-inside text-xs space-y-1">
                    {validation?.errors?.map((err: string, i: number) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {Array.isArray(validation?.warnings) && validation.warnings.length > 0 && (
                <div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 space-y-2">
                  <div className="flex items-center gap-2 font-semibold">
                    <AlertTriangle className="h-5 w-5 text-amber-600" />
                    Notes before you continue:
                  </div>
                  <ul className="list-disc list-inside text-xs space-y-1">
                    {validation.warnings.map((warn: string, i: number) => (
                      <li key={i}>{warn}</li>
                    ))}
                  </ul>
                </div>
              )}

              {validation && !validation.valid && curriculumAudit && (
                <CurriculumMappingPanel audit={curriculumAudit} />
              )}

              {/* Per-exam validation results (multi-exam files) */}
              {validation?.exams && validation.exams.length > 0 && (
                <div className="p-4 rounded-lg border bg-muted/40 space-y-2">
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <Layers className="h-4 w-4 text-primary" />
                    Per-Exam Validation Results
                  </div>
                  <div className="space-y-2">
                    {validation.exams.map((exam: any, idx: number) => (
                      <div
                        key={idx}
                        className={`p-3 rounded-md border text-xs ${
                          exam.valid
                            ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 text-emerald-800 dark:text-emerald-200"
                            : "bg-red-50 dark:bg-red-950/40 border-red-200 text-red-800 dark:text-red-200"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold">
                            Exam #{exam.index || idx + 1}: {exam.title || `Exam ${idx + 1}`}
                          </span>
                          <Badge variant={exam.valid ? "outline" : "destructive"} className="text-[10px]">
                            {exam.valid ? "Valid" : "Has errors"}
                          </Badge>
                        </div>
                        {Array.isArray(exam.errors) && exam.errors.length > 0 && (
                          <ul className="list-disc list-inside mt-1 space-y-0.5">
                            {exam.errors.map((err: string, i: number) => (
                              <li key={i}>{err}</li>
                            ))}
                          </ul>
                        )}
                        {Array.isArray(exam.warnings) && exam.warnings.length > 0 && (
                          <ul className="list-disc list-inside mt-1 space-y-0.5 text-amber-700 dark:text-amber-300">
                            {exam.warnings.map((w: string, i: number) => (
                              <li key={i}>{w}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex justify-end gap-3 pt-4 border-t">
                <Button
                  onClick={handleValidate}
                  disabled={!file || loading}
                  className="gap-2"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Inspecting JSON...
                    </>
                  ) : (
                    <>
                      Inspect & Configure <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}

          {/* ================= STEP 2: CONFIGURE & AUDIT ================= */}
          {step === 2 && (
            <div className="space-y-6">
              <CurriculumMappingPanel
                audit={curriculumAudit}
                stale={mappingStale}
                checking={checkingMapping}
                onRecheck={recheckMapping}
              />

              {/* Question Health Audit Card */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3">
                  <div className="flex items-center gap-2">
                    <Shield className="h-5 w-5 text-primary" />
                    <h3 className="font-semibold text-sm">Question Health & Completeness Audit</h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Badge variant="outline" className="bg-white dark:bg-slate-800 font-mono">
                      {audit.total_questions} Questions
                    </Badge>
                    <Badge variant="outline" className="bg-white dark:bg-slate-800 font-mono">
                      {audit.total_marks} Total Marks
                    </Badge>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div
                    className={`p-3 rounded-lg border text-xs flex items-center justify-between ${
                      audit.missing_correct_answer_count > 0
                        ? "bg-red-50 dark:bg-red-950/30 border-red-200 text-red-800 dark:text-red-300"
                        : "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 text-emerald-800 dark:text-emerald-300"
                    }`}
                  >
                    <span>Missing Correct Answer:</span>
                    <span className="font-bold text-sm">{audit.missing_correct_answer_count}</span>
                  </div>

                  <div
                    className={`p-3 rounded-lg border text-xs flex items-center justify-between ${
                      audit.missing_explanation_count > 0
                        ? "bg-amber-50 dark:bg-amber-950/30 border-amber-200 text-amber-800 dark:text-amber-300"
                        : "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 text-emerald-800 dark:text-emerald-300"
                    }`}
                  >
                    <span>Missing Explanation:</span>
                    <span className="font-bold text-sm">{audit.missing_explanation_count}</span>
                  </div>

                  <div
                    className={`p-3 rounded-lg border text-xs flex items-center justify-between ${
                      audit.empty_options_count > 0
                        ? "bg-amber-50 dark:bg-amber-950/30 border-amber-200 text-amber-800 dark:text-amber-300"
                        : "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 text-emerald-800 dark:text-emerald-300"
                    }`}
                  >
                    <span>&lt; 2 Options Available:</span>
                    <span className="font-bold text-sm">{audit.empty_options_count}</span>
                  </div>
                </div>

                {/* Audit Issues Warning List */}
                {audit.issues && audit.issues.length > 0 && (
                  <div className="mt-2 p-3 rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-200 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                    <div className="font-semibold flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                      Noticed issues in questions payload:
                    </div>
                    <ul className="list-disc list-inside space-y-0.5 pl-2">
                      {audit.issues.slice(0, 5).map((issue: string, idx: number) => (
                        <li key={idx}>{issue}</li>
                      ))}
                      {audit.issues.length > 5 && (
                        <li className="italic text-muted-foreground">
                          ...and {audit.issues.length - 5} more questions with minor warnings.
                        </li>
                      )}
                    </ul>
                  </div>
                )}

                {/* Accordion toggle to inspect first 5 questions */}
                {validation?.questions_preview && validation.questions_preview.length > 0 && (
                  <div className="pt-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowPreviewQuestions(!showPreviewQuestions)}
                      className="text-xs gap-1.5 text-primary hover:text-primary"
                    >
                      {showPreviewQuestions ? (
                        <>
                          <ChevronUp className="h-3.5 w-3.5" /> Hide Sample Questions ({validation.questions_preview.length})
                        </>
                      ) : (
                        <>
                          <ChevronDown className="h-3.5 w-3.5" /> Preview First {validation.questions_preview.length} Questions
                        </>
                      )}
                    </Button>

                    {showPreviewQuestions && (
                      <div className="mt-3 space-y-2.5 max-h-72 overflow-y-auto pr-1">
                        {validation.questions_preview.map((q: any, idx: number) => (
                          <div key={idx} className="p-3 rounded-lg border bg-white dark:bg-slate-800 text-xs space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-semibold text-slate-900 dark:text-slate-100">
                                Q{q.index}: {q.question_text}
                              </span>
                              <Badge variant="outline" className="text-[10px] shrink-0 font-mono">
                                {q.points || 1} pt(s)
                              </Badge>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pl-2">
                              {q.options?.map((opt: any, optIdx: number) => (
                                <div
                                  key={optIdx}
                                  className={`p-1.5 rounded flex items-center gap-1.5 border ${
                                    opt.is_correct
                                      ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 text-emerald-800 dark:text-emerald-200 font-medium"
                                      : "bg-slate-50 dark:bg-slate-900 border-slate-200 text-slate-700 dark:text-slate-300"
                                  }`}
                                >
                                  {opt.is_correct && <Check className="h-3 w-3 text-emerald-600 shrink-0" />}
                                  <span>{opt.option_text}</span>
                                </div>
                              ))}
                            </div>
                            {q.explanation && (
                              <p className="text-[11px] text-muted-foreground italic border-t pt-1">
                                Explanation: {q.explanation}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Form Section: Required & Optional Exam Metadata */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-base">Configure Exam Parameters</h3>
                  <span className="text-xs text-muted-foreground">* Required fields must be configured</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Exam Title */}
                  <div className="space-y-1.5 md:col-span-2">
                    <Label htmlFor="exam_title" className="text-sm font-medium">
                      Exam Title <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="exam_title"
                      placeholder="e.g. Exit Exam Mock Test 2026"
                      value={form.exam_title}
                      onChange={(e) => {
                        setForm({ ...form, exam_title: e.target.value });
                        if (errors.exam_title) setErrors({ ...errors, exam_title: "" });
                      }}
                      className={errors.exam_title ? "border-red-500" : ""}
                    />
                    {errors.exam_title && <p className="text-xs text-red-500">{errors.exam_title}</p>}
                  </div>

                  {/* Exam Category (Loaded from DB) */}
                  <div className="space-y-1.5">
                    <Label htmlFor="category_id" className="text-sm font-medium">
                      Exam Category <span className="text-red-500">*</span>
                    </Label>
                    <select
                      id="category_id"
                      value={form.category_id}
                      onChange={(e) => {
                        setForm({ ...form, category_id: e.target.value });
                        if (errors.category_id) setErrors({ ...errors, category_id: "" });
                      }}
                      className={`w-full h-10 px-3 py-2 text-sm rounded-md border bg-white dark:bg-slate-900 ${
                        errors.category_id ? "border-red-500" : "border-input"
                      }`}
                    >
                      <option value="">-- Select Exam Category --</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name || c.category_name}
                        </option>
                      ))}
                    </select>
                    {errors.category_id ? (
                      <p className="text-xs text-red-500">{errors.category_id}</p>
                    ) : isMultiExamFile ? (
                      <p className="text-xs text-amber-700 dark:text-amber-300">
                        This file has several exams. Each exam keeps its own category_id from the file; this field applies only to single-exam files.
                      </p>
                    ) : fileHasNoCategory ? (
                      <p className="text-xs text-amber-700 dark:text-amber-300">
                        This file has no exam category (category_id is missing or 0). The category you select here will be used.
                      </p>
                    ) : (
                      <p className="text-xs text-muted-foreground">Select from existing exam categories in DB.</p>
                    )}
                  </div>

                  {/* Department (Filtered by Category) */}
                  <div className="space-y-1.5">
                    <Label htmlFor="department_id" className="text-sm font-medium">
                      Department (Optional)
                    </Label>
                    <select
                      id="department_id"
                      value={form.department_id}
                      onChange={(e) => setForm({ ...form, department_id: e.target.value, course_id: "" })}
                      className="w-full h-10 px-3 py-2 text-sm rounded-md border border-input bg-white dark:bg-slate-900"
                    >
                      <option value="">-- No Department Specific (All) --</option>
                      {filteredDepartments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                    <p className="text-xs text-muted-foreground">
                      {form.category_id
                        ? `Filtered for category: ${selectedCategory?.name || selectedCategory?.category_name || "All"}`
                        : "Filterable by selected category"}
                    </p>
                  </div>

                  {/* Course (curriculum) */}
                  <div className="space-y-1.5">
                    <Label htmlFor="course_id" className="text-sm font-medium">
                      Assign Exam to Course (Optional)
                    </Label>
                    <select
                      id="course_id"
                      value={form.course_id}
                      onChange={(e) => setForm({ ...form, course_id: e.target.value })}
                      disabled={!form.department_id || coursesLoading}
                      className="w-full h-10 px-3 py-2 text-sm rounded-md border border-input bg-white dark:bg-slate-900 disabled:opacity-60"
                    >
                      <option value="">
                        {!form.department_id
                          ? "-- Select a department first --"
                          : coursesLoading
                            ? "Loading curriculum courses..."
                            : "-- Not tied to one course --"}
                      </option>
                      {courses.map((c: any) => (
                        <option key={c.id} value={c.id}>
                          {c.code ? `${c.code} · ` : ""}{c.name || c.title || `Course #${c.id}`}
                        </option>
                      ))}
                    </select>
                    {errors.course_id ? (
                      <p className="text-xs text-red-500">{errors.course_id}</p>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        From the department&apos;s curriculum. Every question must belong to this course; unmapped
                        questions get this course.
                      </p>
                    )}
                  </div>

                  {/* Duration in Minutes */}
                  <div className="space-y-1.5">
                    <Label htmlFor="total_time" className="text-sm font-medium flex items-center gap-1.5">
                      <Clock className="h-4 w-4 text-muted-foreground" />
                      Duration (in Minutes) <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="total_time"
                      type="number"
                      min="1"
                      placeholder="60"
                      value={form.total_time}
                      onChange={(e) => {
                        setForm({ ...form, total_time: Number(e.target.value) });
                        if (errors.total_time) setErrors({ ...errors, total_time: "" });
                      }}
                      className={errors.total_time ? "border-red-500" : ""}
                    />
                    {errors.total_time ? (
                      <p className="text-xs text-red-500">{errors.total_time}</p>
                    ) : (
                      <p className="text-xs text-muted-foreground">Total time allocated for this exam in minutes.</p>
                    )}
                  </div>

                  {/* Passing Percentage & Calculated Total Marks */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="passing_percentage" className="text-sm font-medium">
                        Passing Percentage (%)
                      </Label>
                      <span className="text-xs text-muted-foreground font-mono">
                        Total Marks: {audit.total_marks}
                      </span>
                    </div>
                    <Input
                      id="passing_percentage"
                      type="number"
                      min="0"
                      max="100"
                      placeholder="50"
                      value={form.passing_percentage}
                      onChange={(e) => setForm({ ...form, passing_percentage: Number(e.target.value) })}
                    />
                    <p className="text-xs text-muted-foreground">
                      Required score to pass ({Math.round(((audit.total_marks || 100) * form.passing_percentage) / 100)} marks).
                    </p>
                  </div>

                  {/* Access Type & Academic Year */}
                  <div className="space-y-1.5">
                    <Label htmlFor="is_premium" className="text-sm font-medium">
                      Access Type
                    </Label>
                    <select
                      id="is_premium"
                      value={form.is_premium ? "premium" : "public"}
                      onChange={(e) => {
                        const isPrem = e.target.value === "premium";
                        setForm({
                          ...form,
                          is_premium: isPrem,
                          audience: isPrem ? "premium" : "public",
                        });
                      }}
                      className="w-full h-10 px-3 py-2 text-sm rounded-md border border-input bg-white dark:bg-slate-900"
                    >
                      <option value="public">Free / Public Access</option>
                      <option value="premium">Premium Subscription Required</option>
                    </select>
                  </div>

                  {/* Academic Year */}
                  <div className="space-y-1.5">
                    <Label htmlFor="academic_year" className="text-sm font-medium">
                      Academic Year (Optional)
                    </Label>
                    <Input
                      id="academic_year"
                      placeholder="e.g. 2025/2026"
                      value={form.academic_year}
                      onChange={(e) => setForm({ ...form, academic_year: e.target.value })}
                    />
                  </div>

                  {/* Publication Status */}
                  <div className="space-y-1.5">
                    <Label htmlFor="is_active" className="text-sm font-medium">
                      Publication Status
                    </Label>
                    <select
                      id="is_active"
                      value={form.is_active ? "published" : "draft"}
                      onChange={(e) => setForm({ ...form, is_active: e.target.value === "published" })}
                      className="w-full h-10 px-3 py-2 text-sm rounded-md border border-input bg-white dark:bg-slate-900"
                    >
                      <option value="draft">Draft (Hidden from students)</option>
                      <option value="published">Published (Active)</option>
                    </select>
                  </div>

                  {/* Password (Strictly required for Real Exam) */}
                  <div className="space-y-1.5">
                    <Label htmlFor="exam_password" className="text-sm font-medium flex items-center gap-1.5">
                      <Lock className="h-4 w-4 text-muted-foreground" />
                      Exam Password {isRealExamCategory && <span className="text-red-500">* (Real Exam)</span>}
                    </Label>
                    <Input
                      id="exam_password"
                      type="password"
                      placeholder={isRealExamCategory ? "Required for Real Exam" : "Optional passkey"}
                      value={form.password}
                      onChange={(e) => {
                        setForm({ ...form, password: e.target.value });
                        if (errors.password) setErrors({ ...errors, password: "" });
                      }}
                      className={errors.password ? "border-red-500" : ""}
                    />
                    {errors.password ? (
                      <p className="text-xs text-red-500">{errors.password}</p>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        {isRealExamCategory
                          ? "Password is mandatory for Real Exam categories."
                          : "Leave blank if no password required."}
                      </p>
                    )}
                  </div>

                  {/* Description */}
                  <div className="space-y-1.5 md:col-span-2">
                    <Label htmlFor="description" className="text-sm font-medium">
                      Description (Optional)
                    </Label>
                    <Textarea
                      id="description"
                      rows={2}
                      placeholder="Brief overview of the exam subject and scope..."
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                    />
                  </div>

                  {/* Instructions */}
                  <div className="space-y-1.5 md:col-span-2">
                    <Label htmlFor="instructions" className="text-sm font-medium">
                      Candidate Instructions (Optional, one per line)
                    </Label>
                    <Textarea
                      id="instructions"
                      rows={3}
                      placeholder="1. Read all questions carefully.&#10;2. Calculators are allowed.&#10;3. Submit before time expires."
                      value={form.instructions}
                      onChange={(e) => setForm({ ...form, instructions: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              {/* Navigation buttons */}
              <div className="flex items-center justify-between pt-4 border-t">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep(1)}
                  className="gap-2"
                >
                  <ArrowLeft className="h-4 w-4" /> Back to Upload
                </Button>
                <Button
                  type="button"
                  onClick={handleProceedToReview}
                  disabled={checkingMapping}
                  className="gap-2"
                >
                  {checkingMapping ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Checking curriculum...
                    </>
                  ) : (
                    <>
                      Review Before Committing <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}

          {/* ================= STEP 3: REVIEW BEFORE COMMITTING ================= */}
          {step === 3 && (
            <div className="space-y-6">
              {submitError && (
                <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive space-y-2">
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <AlertCircle className="h-4 w-4" />
                    <span>
                      {submitError.backendError
                        ? "Backend Server Error — Import Stopped"
                        : "Import Refusal / 422 Error"}
                    </span>
                  </div>
                  <p className="text-xs break-words whitespace-pre-wrap">{submitError.message}</p>
                  {submitError.errors && submitError.errors.length > 0 && (
                    <ul className="list-disc pl-4 text-xs space-y-1 break-words">
                      {submitError.errors.map((errItem, idx) => (
                        <li key={idx}>{String(errItem)}</li>
                      ))}
                    </ul>
                  )}
                  {submitError.details && (
                    <details open className="text-xs">
                      <summary className="cursor-pointer font-semibold">Full backend error response</summary>
                      <pre className="mt-1 p-2 rounded bg-black/5 dark:bg-white/5 overflow-x-auto whitespace-pre-wrap break-words">
                        {typeof submitError.details === "string"
                          ? submitError.details
                          : JSON.stringify(submitError.details, null, 2)}
                      </pre>
                    </details>
                  )}
                </div>
              )}

              {/* Mode Confirmation Alert */}
              <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200 flex items-start gap-3">
                <Sparkles className="h-5 w-5 text-blue-600 mt-0.5 shrink-0" />
                <div className="text-xs space-y-1">
                  <p className="font-semibold text-sm">
                    {mode === "create" ? "Creating a Brand New Exam" : "Updating Existing Exam"}
                  </p>
                  <p>
                    {mode === "create"
                      ? "A new exam will be created with its own auto-generated ID. No existing exams or questions will be overwritten."
                      : `Existing exam #${selectedExamId} and its associated question bank will be updated.`}
                  </p>
                </div>
              </div>

              {/* Differentiating Table: Detected vs Admin Override vs Calculated */}
              <div className="rounded-xl border overflow-hidden">
                <div className="bg-muted px-4 py-3 font-semibold text-xs uppercase tracking-wider text-muted-foreground grid grid-cols-12 gap-2">
                  <span className="col-span-4">Field Attribute</span>
                  <span className="col-span-4">Detected in JSON</span>
                  <span className="col-span-4">Final Configured Value</span>
                </div>

                <div className="divide-y text-xs">
                  {/* Title */}
                  <div className="px-4 py-3 grid grid-cols-12 gap-2 items-center">
                    <span className="col-span-4 font-medium text-slate-700 dark:text-slate-300">Exam Title:</span>
                    <span className="col-span-4 text-muted-foreground truncate">
                      {validation?.detected_metadata?.exam_title || <span className="italic">None</span>}
                    </span>
                    <span className="col-span-4 font-semibold text-primary truncate">{form.exam_title}</span>
                  </div>

                  {/* Category */}
                  <div className="px-4 py-3 grid grid-cols-12 gap-2 items-center">
                    <span className="col-span-4 font-medium text-slate-700 dark:text-slate-300">Category:</span>
                    <span className="col-span-4 text-muted-foreground">
                      {validation?.detected_metadata?.category_id
                        ? `ID: ${validation.detected_metadata.category_id}`
                        : <span className="italic">None detected</span>}
                    </span>
                    <span className="col-span-4 font-semibold text-slate-900 dark:text-slate-100">
                      {selectedCategory?.name || selectedCategory?.category_name || `ID #${form.category_id}`}
                    </span>
                  </div>

                  {/* Department */}
                  <div className="px-4 py-3 grid grid-cols-12 gap-2 items-center">
                    <span className="col-span-4 font-medium text-slate-700 dark:text-slate-300">Department:</span>
                    <span className="col-span-4 text-muted-foreground">
                      {validation?.detected_metadata?.department_id
                        ? `ID: ${validation.detected_metadata.department_id}`
                        : <span className="italic">None</span>}
                    </span>
                    <span className="col-span-4 font-medium">
                      {selectedDepartment?.name || "All / None"}
                    </span>
                  </div>

                  {/* Course */}
                  <div className="px-4 py-3 grid grid-cols-12 gap-2 items-center">
                    <span className="col-span-4 font-medium text-slate-700 dark:text-slate-300">Assigned Course:</span>
                    <span className="col-span-4 text-muted-foreground">
                      {validation?.detected_metadata?.course_id
                        ? `ID: ${validation.detected_metadata.course_id}`
                        : <span className="italic">None</span>}
                    </span>
                    <span className="col-span-4 font-medium">
                      {selectedCourse ? selectedCourse.name : "Not tied to one course"}
                    </span>
                  </div>

                  {/* Curriculum mapping */}
                  {curriculumAudit && (
                    <div className="px-4 py-3 grid grid-cols-12 gap-2 items-center">
                      <span className="col-span-4 font-medium text-slate-700 dark:text-slate-300">Curriculum Mapping:</span>
                      <span className="col-span-4 text-muted-foreground">
                        {curriculumAudit.summary.mapped} mapped · {curriculumAudit.summary.with_topic} to a topic
                      </span>
                      <span className="col-span-4 font-medium">
                        {curriculumAudit.summary.inherited > 0 && `${curriculumAudit.summary.inherited} get the exam course · `}
                        {curriculumAudit.summary.unmapped} unmapped
                      </span>
                    </div>
                  )}

                  {/* Duration */}
                  <div className="px-4 py-3 grid grid-cols-12 gap-2 items-center">
                    <span className="col-span-4 font-medium text-slate-700 dark:text-slate-300">Duration:</span>
                    <span className="col-span-4 text-muted-foreground">
                      {validation?.detected_metadata?.total_time
                        ? `${validation.detected_metadata.total_time} mins`
                        : <span className="italic">None detected</span>}
                    </span>
                    <span className="col-span-4 font-semibold text-slate-900 dark:text-slate-100">
                      {form.total_time} minutes
                    </span>
                  </div>

                  {/* Total Marks & Questions */}
                  <div className="px-4 py-3 grid grid-cols-12 gap-2 items-center">
                    <span className="col-span-4 font-medium text-slate-700 dark:text-slate-300">Total Marks / Questions:</span>
                    <span className="col-span-4 text-muted-foreground">
                      {audit.total_questions} questions
                    </span>
                    <span className="col-span-4 font-semibold text-emerald-600 dark:text-emerald-400">
                      {audit.total_marks} Marks ({audit.total_questions} questions)
                    </span>
                  </div>

                  {/* Passing Criteria */}
                  <div className="px-4 py-3 grid grid-cols-12 gap-2 items-center">
                    <span className="col-span-4 font-medium text-slate-700 dark:text-slate-300">Passing Percentage:</span>
                    <span className="col-span-4 text-muted-foreground">
                      {validation?.detected_metadata?.passing_percentage ?? 50}%
                    </span>
                    <span className="col-span-4 font-semibold">
                      {form.passing_percentage}%
                    </span>
                  </div>

                  {/* Access & Status */}
                  <div className="px-4 py-3 grid grid-cols-12 gap-2 items-center">
                    <span className="col-span-4 font-medium text-slate-700 dark:text-slate-300">Access & Status:</span>
                    <span className="col-span-4 text-muted-foreground">
                      {validation?.detected_metadata?.is_premium ? "Premium" : "Public"}
                    </span>
                    <div className="col-span-4 flex items-center gap-1.5">
                      <Badge variant={form.is_premium ? "default" : "secondary"}>
                        {form.is_premium ? "Premium" : "Free / Public"}
                      </Badge>
                      <Badge variant={form.is_active ? "outline" : "secondary"} className={form.is_active ? "border-emerald-500 text-emerald-600" : ""}>
                        {form.is_active ? "Published" : "Draft"}
                      </Badge>
                    </div>
                  </div>

                  {/* Password if any */}
                  {form.password && (
                    <div className="px-4 py-3 grid grid-cols-12 gap-2 items-center">
                      <span className="col-span-4 font-medium text-slate-700 dark:text-slate-300">Password Protected:</span>
                      <span className="col-span-4 text-muted-foreground">—</span>
                      <span className="col-span-4 font-mono">••••••••</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Navigation and Submission Buttons */}
              <div className="flex items-center justify-between pt-4 border-t">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep(2)}
                  disabled={submitting}
                  className="gap-2"
                >
                  <ArrowLeft className="h-4 w-4" /> Edit Configurations
                </Button>
                <Button
                  type="button"
                  onClick={handleConfirmAndImport}
                  disabled={submitting}
                  className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Creating Exam & Questions...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" /> Confirm & Import to Database
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}

          {/* ================= STEP 4: IMPORT COMPLETED ================= */}
          {step === 4 && (
            <div className="space-y-6 text-center py-4">
              <div className="p-8 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100 space-y-4 max-w-xl mx-auto">
                <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-900/60 flex items-center justify-center mx-auto text-emerald-600 dark:text-emerald-300 shadow-sm">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-xl font-bold">{mode === "update" ? "Exam Successfully Updated!" : "Exam Successfully Created!"}</h3>
                  <p className="text-xs text-emerald-700 dark:text-emerald-300">
                    {report?.message || "Exam metadata and questions have been safely committed to the database."}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border text-slate-800 dark:text-slate-200 grid grid-cols-2 gap-3 text-xs">
                  <div className="text-left space-y-0.5">
                    <span className="text-muted-foreground">New Exam ID:</span>
                    <p className="font-mono font-bold text-base text-primary">#{createdExamId || "Created"}</p>
                  </div>
                  <div className="text-left space-y-0.5">
                    <span className="text-muted-foreground">Questions Attached:</span>
                    <p className="font-mono font-bold text-base text-emerald-600">
                      {report?.total_questions_created || audit.total_questions} Questions
                    </p>
                  </div>
                </div>
              </div>

              {/* Next Navigation Action Buttons */}
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {createdExamId && (
                  <Button
                    onClick={() => router.push(`/admin/exams/${createdExamId}/questions`)}
                    className="gap-2 bg-primary"
                  >
                    <BookOpen className="h-4 w-4" /> Manage Exam Questions
                  </Button>
                )}

                <Button
                  variant="outline"
                  onClick={() => router.push("/admin/exams")}
                  className="gap-2"
                >
                  View All Exams <ArrowRight className="h-4 w-4" />
                </Button>

                <Button
                  variant="ghost"
                  onClick={handleReset}
                  className="gap-2 text-muted-foreground"
                >
                  <RefreshCw className="h-4 w-4" /> Create Another Exam
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
