"use client";

import React, { useEffect, useState, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { examApi, categoryApi, examAttemptApi, questionApi, departmentApi, quizEngineAdminApi, examModeApi, type Exam, type ExamCategory, type Department, type ExamMode } from "@/lib/api";
import { buildQuestionCountBuckets, getExamQuestionCount, matchesQuestionTab } from "@/lib/exam-count-buckets";
import { buildQuestionStatsByExam } from "@/lib/exam-department-stats";
import { findDuplicateGroups, countRemovableExams } from "@/lib/exam-duplicates";
import { QUESTION_COUNT_TAB_OPTIONS } from "@/components/charts/question-count-filter";
import { JumpToGapButton } from "@/components/charts/jump-to-gap-button";
import { ExamsByDepartment } from "@/components/admin/exams-by-department";
import { safeRender } from "@/lib/utils/safe-render";
import { useAuthStore } from "@/store/auth-store";
import { useAdminExamsPage } from "@/lib/contexts/admin-data-context";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { BulkSelectionBar, type BulkField } from "@/components/admin/bulk-selection-bar";
import { useBulkSelection } from "@/components/admin/use-bulk-selection";
import {
  normalizeAcademicYearInput,
  academicYearOptionsWithExisting,
  academicYearFilterOptions,
  matchesAcademicYearFilter,
} from "@/lib/academic-year";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { toast } from "sonner";
import { Plus, Loader2, Edit, Trash2, Search, Filter, Eye, AlertTriangle, ArrowRight, Building2, Crown, CalendarDays, Check, X, Download, FileDown } from "lucide-react";

// recharts (~500KB) lives in a separate chunk — it only loads when the chart renders.
const QuestionCountBarChart = dynamic(
  () => import("@/components/charts/question-count-bar-chart").then((m) => m.QuestionCountBarChart),
  {
    ssr: false,
    loading: () => (
      <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-4">
        <div className="h-4 w-48 bg-slate-100 rounded animate-pulse mb-2" />
        <div className="h-[180px] bg-slate-50 rounded animate-pulse" />
      </div>
    ),
  }
);

// Extended exam interface with statistics
export interface ExamWithStats extends Exam {
  total_questions?: number;
  total_attempts?: number;
  average_score?: number;
}

export default function AdminExamsPage() {
  const router = useRouter();
  const { user } = useAuthStore();
  // Use centralized admin data context for consistent data
  const { exams, categories, stats, loading, error, refetch, dashboard } = useAdminExamsPage();
  const [allExamsCount, setAllExamsCount] = useState(0);
  const [allQuestionsCount, setAllQuestionsCount] = useState(0);
const [examStats, setExamStats] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<number | "">("");
  const [activeTab, setActiveTab] = useState<string>("all");
  // Year filter: "" = all, "__none__" = exams with no year, otherwise an
  // exact normalized label match. Drives the bulk year-backfill workflow:
  // filter to a label/group, select-all, bulk-set the canonical year.
  const [yearFilter, setYearFilter] = useState<string>("");
  // Question-count tabs — buckets based on how many questions each exam has
  const [questionTab, setQuestionTab] = useState<string>("all");
  // Department clustering toggle — replaces the flat table with a grouped view.
  const [groupByDepartment, setGroupByDepartment] = useState(false);
  // Full question corpus for per-exam / per-department question-metadata stats.
  const [questions, setQuestions] = useState<any[]>([]);
  const [questionCounts, setQuestionCounts] = useState<Record<number, number | null>>({});
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  const [examAttempts, setExamAttempts] = useState<Record<number, number>>({});

  // Bulk-edit field state (selection + toggling live in the shared
  // useBulkSelection hook). Each field defaults to "keep" (unchanged) so admins
  // can change ONLY the attributes they pick — department, category, active
  // status, and audience can be set independently or together.
  const { selectedIds, toggleSelection, toggleAllPage, clearSelection } = useBulkSelection();
  const [bulkDepartmentId, setBulkDepartmentId] = useState<string>("keep");
  const [bulkCategoryId, setBulkCategoryId] = useState<string>("keep");
  const [bulkActive, setBulkActive] = useState<"keep" | "true" | "false">("keep");
  const [bulkAudience, setBulkAudience] = useState<"keep" | "public" | "premium" | "tutorial">("keep");
  const [bulkTotalTime, setBulkTotalTime] = useState<string>("keep");
  const [bulkDescription, setBulkDescription] = useState<string>("keep");
  const [bulkPassword, setBulkPassword] = useState<string>("keep");
  // Free-text values for the Description/Password "Set…" options; shown only
  // while their select is on the "__set__" sentinel and applied on confirm.
  const [bulkDescriptionText, setBulkDescriptionText] = useState("");
  const [bulkPasswordText, setBulkPasswordText] = useState("");
  // Extended bulk-edit fields: academic year (predefined picker), passing
  // percentage, points per question, and question shuffle order.
  const [bulkAcademicYear, setBulkAcademicYear] = useState<string>("keep");
  const [bulkPassingPct, setBulkPassingPct] = useState<string>("keep");
  const [bulkPointsPerQ, setBulkPointsPerQ] = useState<string>("keep");
  const [bulkShuffle, setBulkShuffle] = useState<"keep" | "true" | "false">("keep");
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);
  // Bulk delete runs off the same selection as the bulk editor, but has its own
  // busy flag so a slow delete can never be mistaken for an in-flight update.
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);

  // Per-row quick actions: audience toggle + Academic Year quick edit.
  const [togglingAudienceId, setTogglingAudienceId] = useState<number | null>(null);
  const [yearEditId, setYearEditId] = useState<number | null>(null);

  // Quiz-section state: leagues for the picker. Backend enforces every rule —
  // the CMS only edits honestly.
  const [leagues, setLeagues] = useState<{ id: number; name: string }[]>([]);
  const [yearDraft, setYearDraft] = useState("");
  // Edit-dialog academic year (date picker that derives "YYYY/YYYY+1").
  const [editAcademicYearDate, setEditAcademicYearDate] = useState("");

  // Replace the year token inside an exam title: "Exit Exam 2026" ->
  // "Exit Exam 2018". Only the LAST plausible 4-digit year (1900-2099) is
  // treated as the year, so question counts ("100 Questions") and part
  // numbering ("Part 2") are never rewritten. No year found -> null.
  const applyYearToTitle = (title: string, year: string): string | null => {
    if (!title || !year.trim()) return null;
    const tokenRe = /'?(\d{4})(?=\s|$|[^\d])/g;
    let last: { index: number; length: number } | null = null;
    for (const m of title.matchAll(tokenRe)) {
      const n = Number(m[1]);
      if (n >= 1900 && n <= 2099) last = { index: m.index ?? 0, length: m[0].length };
    }
    if (!last) return null;
    return title.slice(0, last.index) + year + title.slice(last.index + last.length);
  };
  // Per-row audience toggle (public <-> premium) — optimistic flip with
  // rollback handled by refetch on failure.
  const toggleAudience = async (exam: Exam) => {
    const current: Exam["audience"] = exam.audience || (exam.is_premium ? "premium" : "public");
    if (current === "tutorial") {
      toast.error("Tutorial exams are managed from the full edit dialog");
      return;
    }
    const next: Exam["audience"] = current === "premium" ? "public" : "premium";
    setTogglingAudienceId(exam.id);
    try {
      await examApi.update(exam.id, { audience: next } as any);
      toast.success(`${exam.exam_title || "Exam"} → ${next === "premium" ? "Premium" : "Public"}`);
      refetch();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update audience");
    } finally {
      setTogglingAudienceId(null);
    }
  };

  // Per-row Academic Year quick edit — updates the year and keeps the title's
  // year token in sync ("Exit Exam 2026" -> "Exit Exam 2018").
  const saveQuickYear = async (exam: Exam) => {
    const value = yearDraft.trim();
    if (!value) {
      toast.error("Enter an academic year (e.g. 2017 or 2017/18)");
      return;
    }
    const newTitle = applyYearToTitle(exam.exam_title || "", value);
    try {
      await examApi.update(exam.id, {
        academic_year: value,
        ...(newTitle ? { exam_title: newTitle } : {}),
      } as any);
      toast.success(newTitle ? `Year set to ${value} — title now "${newTitle}"` : `Academic year set to ${value}`);
      setYearEditId(null);
      setYearDraft("");
      refetch();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update academic year");
    }
  };

  // Create exam dialog state
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newExam, setNewExam] = useState({
    exam_title: "",
    description: "",
    category_id: 0 as number,
    password: "",
    total_time: 60,
  });

  // Edit exam dialog state
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  // Whether the exam being edited is quiz-category (drives the quiz section).
  const editingExamIsQuiz =
    editingExam != null &&
    (categories.find((c: ExamCategory) => c.id === editingExam.category_id)?.slug || "").toLowerCase() === "quiz";
  const [isUpdating, setIsUpdating] = useState(false);
  const [examModes, setExamModes] = useState<ExamMode[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);

  // Best-effort question count for an exam: prefer an enriched count, then the
  // fields the list endpoint may already include (total_questions / questions_count
  // / exam_questions_count), then the length of any embedded exam_questions array.
  // Returns null when the count is genuinely unknown (no field, no array, not yet
  // enriched) so it can be kept out of the count buckets instead of masquerading
  // as "No Questions".
  const getQuestionCount = (e: Exam): number | null =>
    questionCounts[e.id] != null ? questionCounts[e.id] : getExamQuestionCount(e);

  // Question-count bucket summary for the bar chart. Mirrors the tab buckets:
  // No Questions, Under 10, 10-19, 20-39, 40-49, 50+. Exams with an unknown
  // count are excluded from the buckets (they belong only under "All Sizes")
  // and tallied separately so the chart caption stays honest. Bucket logic is
  // shared with the teacher/encoder exam lists (lib/exam-count-buckets).
  const { questionBucketData, unknownCountExams } = useMemo(
    () => buildQuestionCountBuckets(exams, getQuestionCount),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [exams, questionCounts]
  );

  // Scroll target for the "Jump to largest gap" action — the exam table below.
  const examsTableRef = useRef<HTMLDivElement>(null);

  // Lightweight client-side duplicate scan over the loaded exam list — drives
  // the warning banner that routes admins to the dedicated cleanup page.
  // Normalization is precomputed inside the helper, so this stays cheap even
  // for the full ~300-exam corpus.
  const duplicateGroups = useMemo(() => findDuplicateGroups(exams), [exams]);
  const duplicateRemovable = useMemo(() => countRemovableExams(duplicateGroups), [duplicateGroups]);

  // Select the bucket the JumpToGapButton flagged and scroll the table into
  // view so the follow-up work (building out thin exams) starts immediately.
  const handleJumpToGap = (tabValue: string) => {
    setQuestionTab(tabValue);
    requestAnimationFrame(() => {
      examsTableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  // Sync data with local state - apply filters
  const filteredExams = useMemo(() => {
    let result = [...exams];

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter((e) => e.exam_title?.toLowerCase().includes(query));
    }

    if (categoryFilter) {
      result = result.filter((e) => String(e.category_id) === String(categoryFilter));
    }

    if (yearFilter) {
      result = result.filter((e) => matchesAcademicYearFilter(e.academic_year, yearFilter));
    }

    if (questionTab !== "all") {
      // Unknown counts only belong under "All Sizes" — never bucket them
      result = result.filter((e) => matchesQuestionTab(getQuestionCount(e), questionTab));
    }

    return result;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exams, searchQuery, categoryFilter, yearFilter, questionTab, questionCounts]);

  // Canonical year picker options: the predefined newest-first list plus any
  // distinct labels already on exams (normalized), so a picker choice always
  // matches one of the groups the year tabs actually key on.
  // Canonical year labels for the bulk picker and edit dialog (no counts),
  // plus the filter dropdown's options with per-group exam counts so admins
  // can size each backfill group at a glance.
  const yearOptions = useMemo(
    () => academicYearOptionsWithExisting(exams.map((e) => e.academic_year)),
    [exams]
  );
  const yearFilterOptions = useMemo(
    () => academicYearFilterOptions(exams.map((e) => e.academic_year)),
    [exams]
  );

  // Fetch leagues once for the edit dialog's quiz-section picker.
  useEffect(() => {
    quizEngineAdminApi.getLeagues()
      .then((res: any) => {
        const list = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []);
        setLeagues(list.map((l: any) => ({ id: l.id, name: l.name })));
      })
      .catch(() => setLeagues([])); // dialog degrades to no-league picker
  }, []);

  // Fetch departments and modes for edit dialog
  useEffect(() => {
    const fetchMetadata = async () => {
      try {
        const [deptData, modeData] = await Promise.all([
          departmentApi.getAllSimple(),
          examModeApi.getAll(),
        ]);
        
        const deptList = Array.isArray(deptData) ? deptData : (deptData?.data && Array.isArray(deptData.data) ? deptData.data : []);
        setDepartments(deptList);
        
        const modeList = Array.isArray(modeData) ? modeData : (modeData?.data && Array.isArray(modeData.data) ? modeData.data : []);
        setExamModes(modeList);
      } catch (err) {
        console.warn("Failed to fetch metadata for edit dialog", err);
      }
    };
    fetchMetadata();
  }, []);

  // Fetch the question corpus once — powers the department-clustered view's
  // per-exam question-metadata breakdown (explanation, answer, topic, …).
  useEffect(() => {
    questionApi
      .getAllNoPagination()
      .then((data) => {
        console.log("[Debug] Fetched questions:", data.length);
        if (data.length > 0) console.log("[Debug] Sample question:", data[0]);
        setQuestions(Array.isArray(data) ? data : []);
      })
      .catch((err) => console.warn("Failed to fetch questions for department clustering", err));
  }, []);

  // Question stats grouped by exam id, recomputed when the corpus changes.
  const questionsByExam = useMemo(() => buildQuestionStatsByExam(questions), [questions]);

  // Update pagination when filtered results change
  useEffect(() => {
    const total = filteredExams.length;
    const totalPages = Math.ceil(total / pagination.limit) || 1;
    // Reset to page 1 if current page exceeds total pages
    const newPage = pagination.page > totalPages && totalPages > 0 ? 1 : pagination.page;
    setPagination(prev => ({ ...prev, total, totalPages, page: newPage }));
  }, [filteredExams.length, pagination.limit]);

  // Get paginated exams for display
  const paginatedExams = useMemo(() => {
    const start = (pagination.page - 1) * pagination.limit;
    return filteredExams.slice(start, start + pagination.limit);
  }, [filteredExams, pagination.page, pagination.limit]);

  // Fetch exam attempts for displayed exams.
  // Depend on the stable list of IDs rather than the `paginatedExams` array
  // reference, which is recreated on every render by the slice above and
  // caused the effect (and its state updates) to fire repeatedly, blocking
  // the main thread and triggering the INP warning.
  const paginatedIds = paginatedExams.map(e => e.id).join(',');
  useEffect(() => {
    if (paginatedExams.length > 0) {
      fetchExamAttempts(paginatedExams);
      fetchQuestionCounts(paginatedExams);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paginatedIds]);

  // Keep the fetchExamAttempts function but use it with context data
  const fetchExamStats = async () => {
    try {
      // Try the stats endpoint first
      let stats = await examApi.getStatistics();

      // If stats endpoint returns empty or wrong structure, calculate from all exams
      if (!stats || (stats.total === undefined && allExamsCount > 0)) {
        stats = { total: allExamsCount, active: 0 };
      }

      setExamStats(stats);
    } catch (err) {
      console.error("Failed to fetch exam stats:", err);
      // Fallback: use the count from getAllNoPagination
      setExamStats({ total: allExamsCount, active: 0 });
    }
  };

  const fetchAllExamsCount = async () => {
    try {
      const allExams = await examApi.getAllNoPagination();
      const count = Array.isArray(allExams) ? allExams.length : ((allExams as any)?.data?.length || 0);
      setAllExamsCount(count);
    } catch (err) {
      console.error("Failed to fetch all exams count:", err);
      // Try fetchApi directly as fallback
      try {
        const { fetchApi } = await import("@/lib/api");
        const directData = await fetchApi<any[]>("/exams");
        setAllExamsCount(Array.isArray(directData) ? directData.length : 0);
      } catch (fallbackErr) {
        setAllExamsCount(0);
      }
    }
  };

  const fetchAllQuestionsCount = async () => {
    try {
      const allQuestions = await questionApi.getAll();
      const count = Array.isArray(allQuestions) ? allQuestions.length : ((allQuestions as any)?.data?.length || 0);
      setAllQuestionsCount(count);
    } catch (err) {
      console.error("Failed to fetch all questions count:", err);
      setAllQuestionsCount(0);
    }
  };

  const fetchExamAttempts = async (examList: Exam[]) => {
    try {
      const attemptsMap: Record<number, number> = {};

      // Fetch attempts for each exam in parallel
      const attemptsPromises = examList.map(async (exam) => {
        try {
          const attempts = await examAttemptApi.getByExam(exam.id);
          return { examId: exam.id, count: Array.isArray(attempts) ? attempts.length : 0 };
        } catch (err) {
          console.error(`Failed to fetch attempts for exam ${exam.id}:`, err);
          return { examId: exam.id, count: 0 };
        }
      });

      const results = await Promise.all(attemptsPromises);

      results.forEach(({ examId, count }) => {
        attemptsMap[examId] = count;
      });

      setExamAttempts(attemptsMap);
    } catch (err) {
      console.error("Failed to fetch exam attempts:", err);
    }
  };

  // Enrich question counts for exams the list response doesn't already include
  // (the /exams list often returns questions_count: null). Only the paginated
  // (visible) exams are enriched to keep the request count bounded.
  const fetchQuestionCounts = async (examList: Exam[]) => {
    const missing = examList.filter((e) => {
      // Skip exams already enriched (stored null = known-unknown) so re-paging
      // doesn't re-fetch the same exams over and over.
      if (questionCounts[e.id] !== undefined) return false;
      const direct =
        (e as any).total_questions ??
        (e as any).questions_count ??
        (e as any).exam_questions_count;
      return direct == null && !Array.isArray((e as any).exam_questions);
    });
    if (missing.length === 0) return;

    const results = await Promise.allSettled(
      missing.map(async (exam) => {
        const detail = await examApi.getById(exam.id);
        const direct =
          (detail as any)?.total_questions ??
          (detail as any)?.questions_count ??
          (detail as any)?.exam_questions_count;
        if (typeof direct === "number" && !Number.isNaN(direct)) return { id: exam.id, count: direct };
        if (Array.isArray((detail as any)?.exam_questions)) return { id: exam.id, count: (detail as any).exam_questions.length };
        // getById succeeded but still no count field — keep it UNKNOWN (null)
        // rather than forcing 0 so it never masquerades as "No Questions".
        return { id: exam.id, count: null };
      })
    );

    setQuestionCounts((prev) => {
      const next = { ...prev };
      results.forEach((r) => {
        if (r.status === "fulfilled") next[r.value.id] = r.value.count;
      });
      return next;
    });
  };

  useEffect(() => {
    // First fetch counts, then stats (since stats depends on count)
    Promise.all([fetchAllExamsCount(), fetchAllQuestionsCount()]).then(() => {
      fetchExamStats();
    });
    // Data comes from context via useAdminExamsPage()
    refetch();
  }, []);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    setCategoryFilter("");
  };

  const handleCategoryChange = (tabValue: string) => {
    setActiveTab(tabValue);
    const categoryId = tabValue === "all" ? "" : Number(tabValue);
    setCategoryFilter(categoryId);
    setSearchQuery("");
  };

  const handleClearFilters = () => {
    setSearchQuery("");
    setCategoryFilter("");
    setYearFilter("");
    setQuestionTab("all");
  };

  const handlePageChange = (page: number) => {
    setPagination(prev => ({ ...prev, page }));
  };

  // Generalized bulk update: only the attributes the admin chose (anything
  // still "keep") are overridden on each selected exam. `values` comes from
  // the shared BulkSelectionBar once the admin confirms.
  const handleBulkUpdate = async (values: Record<string, string>) => {
    if (selectedIds.size === 0) return;

    const departmentId = values.department_id ?? "keep";
    const categoryId = values.category_id ?? "keep";
    const active = values.is_active ?? "keep";
    const audience = values.audience ?? "keep";
    const totalTime = values.total_time ?? "keep";
    // The Description/Password selects use a "__set__" sentinel that resolves
    // to the free-text entered in the input shown below the bar.
    const descriptionRaw = values.description ?? "keep";
    const passwordRaw = values.password ?? "keep";
    const description = descriptionRaw === "__set__" ? bulkDescriptionText : descriptionRaw === "__clear__" ? "" : descriptionRaw;
    const password = passwordRaw === "__set__" ? bulkPasswordText : passwordRaw;
    const academicYearRaw = values.academic_year ?? "keep";
    // The bulk field offers only canonical predefined labels, so nothing to
    // normalize — but keep the guard for a cleared value ("").
    const academicYear = academicYearRaw === "__clear__" ? "" : academicYearRaw;
    const passingPct = values.passing_percentage ?? "keep";
    const pointsPerQ = values.points_per_question ?? "keep";
    const shuffle = values.shuffle_questions ?? "keep";

    const changingYear = academicYearRaw !== "keep";
    if (
      departmentId === "keep" &&
      categoryId === "keep" &&
      active === "keep" &&
      audience === "keep" &&
      totalTime === "keep" &&
      descriptionRaw === "keep" &&
      passwordRaw === "keep" &&
      !changingYear &&
      passingPct === "keep" &&
      pointsPerQ === "keep" &&
      shuffle === "keep"
    ) {
      toast.error("Select at least one field to change");
      return;
    }

    // Validate the numeric/dangerous fields up front so one bad input doesn't
    // produce seven failed API calls.
    const parsedTotalTime = totalTime === "keep" ? null : Number(totalTime);
    if (totalTime !== "keep" && (!Number.isFinite(parsedTotalTime) || (parsedTotalTime as number) < 1)) {
      toast.error("Total time must be a number of at least 1 minute");
      return;
    }
    const parsedPassing = passingPct === "keep" ? null : Number(passingPct);
    if (passingPct !== "keep" && (!Number.isFinite(parsedPassing) || (parsedPassing as number) < 0 || (parsedPassing as number) > 100)) {
      toast.error("Passing percentage must be between 0 and 100");
      return;
    }
    const parsedPoints = pointsPerQ === "keep" ? null : Number(pointsPerQ);
    if (pointsPerQ !== "keep" && (!Number.isFinite(parsedPoints) || (parsedPoints as number) < 0)) {
      toast.error("Points per question must be a non-negative number");
      return;
    }    if (descriptionRaw === "__set__" && bulkDescriptionText.trim() === "") {
      toast.error("Enter the description text to set");
      return;
    }
    if (passwordRaw === "__set__" && bulkPasswordText.trim() === "") {
      toast.error("Enter the password to set");
      return;
    }

    setIsBulkUpdating(true);
    // Drop stale selections (ids no longer in the loaded list — e.g. after a
    // refetch) so they can never produce an empty payload that counts as a
    // silent success.
    const ids = Array.from(selectedIds).filter((id) => exams.some((e) => e.id === id));
    if (ids.length === 0) {
      // Every selected exam is gone (e.g. deleted while selected) — surface it
      // instead of silently resolving allSettled([]) as a fake success.
      toast.error("No selected exams are available");
      setIsBulkUpdating(false);
      resetBulkFields();
      return;
    }
    let successCount = 0;
    let failCount = 0;

    try {
      const results = await Promise.allSettled(
        ids.map((id) => {
          const exam = exams.find((e) => e.id === id);
            const payload: any = {
              ...exam,
              // Spread the whole exam (matching the edit-dialog pattern) and then
              // override exactly the fields the admin selected below. A "keep"
              // branch maps back to the exam's existing value.
              department_id: departmentId === "keep" ? exam?.department_id : departmentId === "none" ? null : Number(departmentId),
              category_id: categoryId === "keep" ? exam?.category_id : Number(categoryId),
              is_active: active === "keep" ? exam?.is_active : active === "true",
              audience: audience === "keep" ? exam?.audience : (audience as Exam["audience"]),
              total_time: totalTime === "keep" ? exam?.total_time : parsedTotalTime,
              description: description === "keep" ? exam?.description : description,
              password: password === "keep" ? exam?.password : password,
              academic_year: academicYear === "keep" ? exam?.academic_year : academicYear,
              passing_percentage: passingPct === "keep" ? exam?.passing_percentage : parsedPassing,
              points_per_question: pointsPerQ === "keep" ? exam?.points_per_question : parsedPoints,
              shuffle_questions: shuffle === "keep" ? (exam as any)?.shuffle_questions : shuffle === "true",
            };
            // Ensure problematic nested objects are not sent to the backend
            payload.exam_mode = null;
            payload.category = null;
            payload.department = null;
            
            return examApi.update(id, payload);

        })
      );

      results.forEach((r) => {
        if (r.status === "fulfilled") successCount++;
        else failCount++;
      });

      if (successCount > 0) {
        toast.success(`Updated ${successCount} exam(s) successfully`);
        refetch(); // Refresh context data after bulk update
      }
      if (failCount > 0) {
        toast.error(`Failed to update ${failCount} exam(s)`);
      }

      resetBulkFields();
    } catch {
      toast.error("Bulk update failed");
    } finally {
      setIsBulkUpdating(false);
    }
  };

  // Clear the selection and reset every bulk field back to "keep" (unchanged).
  // Used after a successful apply, when all selections went stale, and by the
  // bar's Clear button.
  const resetBulkFields = () => {
    clearSelection();
    setBulkDepartmentId("keep");
    setBulkCategoryId("keep");
    setBulkActive("keep");
    setBulkAudience("keep");
    setBulkTotalTime("keep");
    setBulkDescription("keep");
    setBulkPassword("keep");
    setBulkDescriptionText("");
    setBulkPasswordText("");
    setBulkAcademicYear("keep");
    setBulkPassingPct("keep");
    setBulkPointsPerQ("keep");
    setBulkShuffle("keep");
  };

  // Bulk delete — same lifecycle as the bulk editor: stale selections are
  // dropped first (they'd otherwise resolve as fake successes), each delete is
  // settled independently so one locked exam can't hide the rest, and the
  // selection is only cleared once the refetch is on its way.
  const handleBulkDelete = async () => {
    if (selectedIds.size === 0 || isBulkDeleting) return;

    const ids = Array.from(selectedIds).filter((id) => exams.some((e) => e.id === id));
    if (ids.length === 0) {
      toast.error("No selected exams are available");
      resetBulkFields();
      return;
    }

    setIsBulkDeleting(true);
    try {
      const results = await Promise.allSettled(ids.map((id) => examApi.delete(id)));

      let successCount = 0;
      let failCount = 0;
      results.forEach((r) => {
        if (r.status === "fulfilled") successCount++;
        else failCount++;
      });

      if (successCount > 0) toast.success(`Deleted ${successCount} exam(s)`);
      if (failCount > 0) toast.error(`Failed to delete ${failCount} exam(s)`);

      resetBulkFields();
      if (successCount > 0) refetch(); // Refresh context data after deletion
    } finally {
      setIsBulkDeleting(false);
    }
  };

  // Field config for the shared BulkSelectionBar.
  const bulkFields: BulkField[] = [
    {
      key: "department_id",
      label: "Department",
      options: [
        { value: "none", label: "None (no department)", isClear: true },
        ...departments.map((d) => ({ value: d.id.toString(), label: d.name })),
      ],
    },
    {
      key: "category_id",
      label: "Category",
      options: Array.isArray(categories)
        ? categories.map((c) => ({ value: c.id.toString(), label: c.name || c.category_name || `#${c.id}` }))
        : [],
    },
    {
      key: "is_active",
      label: "Status",
      options: [
        { value: "true", label: "Set Active" },
        { value: "false", label: "Set Inactive" },
      ],
    },
    {
      key: "audience",
      label: "Audience",
      options: [
        { value: "public", label: "Public" },
        { value: "premium", label: "Premium" },
        { value: "tutorial", label: "Tutorial" },
      ],
    },
    {
      key: "total_time",
      label: "Total Time (min)",
      keepValue: "keep",
      keepLabel: "Don't change",
      options: [1, 5, 10, 15, 20, 30, 45, 60, 90, 120, 150, 180].map((m) => ({
        value: String(m),
        label: `${m} minutes`,
      })),
    },
    {
      key: "description",
      label: "Description",
      keepValue: "keep",
      keepLabel: "Don't change",
      options: [
        { value: "__set__", label: "Set description…" },
        { value: "__clear__", label: "Clear description", isClear: true },
      ],
    },
    {
      key: "academic_year",
      label: "Academic Year",
      keepValue: "keep",
      keepLabel: "Don't change",
      options: yearFilterOptions.map((y) => ({ value: y.value, label: y.label })),
    },
    {
      key: "passing_percentage",
      label: "Passing %",
      keepValue: "keep",
      keepLabel: "Don't change",
      options: [40, 50, 60, 70, 75, 80, 90].map((p) => ({ value: String(p), label: `${p}%` })),
    },
    {
      key: "points_per_question",
      label: "Points / Question",
      keepValue: "keep",
      keepLabel: "Don't change",
      options: [0.5, 1, 2, 3, 5].map((p) => ({ value: String(p), label: `${p} pts` })),
    },
    {
      key: "shuffle_questions",
      label: "Question Order",
      keepValue: "keep",
      keepLabel: "Don't change",
      options: [
        { value: "true", label: "Shuffle questions" },
        { value: "false", label: "Fixed order" },
      ],
    },
    {
      key: "password",
      label: "Password",
      keepValue: "keep",
      keepLabel: "Don't change",
      options: [
        { value: "__set__", label: "Set password…" },
      ],
    },
  ];

  const handleEdit = (exam: Exam) => {
    setEditingExam(exam);
    const ay = exam.academic_year ? String(exam.academic_year).split("/")[0] : "";
    setEditAcademicYearDate(ay && /^\d{4}$/.test(ay) ? `${ay}-09-01` : "");
    setIsEditDialogOpen(true);
  };

  const handleUpdateExam = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!editingExam) return;

    if (!editingExam.exam_title) {
      toast.error("Please enter an exam title");
      return;
    }

    if (!editingExam.category_id) {
      toast.error("Please select a category");
      return;
    }

    const checkIsRealExam = (categoryId: number) => {
      const cat = categories.find((c: ExamCategory) => c.id === categoryId);
      if (!cat) return false;
      const name = cat.name || cat.category_name || '';
      return name.toLowerCase() === 'real exam';
    };

    if (checkIsRealExam(editingExam.category_id) && !editingExam.password?.trim()) {
      toast.error("Password is required for Real Exam category.");
      return;
    }

    // Quiz availability window must be chronological (the backend validates
    // this too via after_or_equal — fail fast client-side for UX).
    if (
      editingExam.active_from &&
      editingExam.active_until &&
      new Date(editingExam.active_until).getTime() < new Date(editingExam.active_from).getTime()
    ) {
      toast.error("'Available Until' must be after 'Available From'.");
      return;
    }

      try {
      setIsUpdating(true);
      
      const payload: any = {
        ...editingExam,
        department_id: editingExam.department_id ? Number(editingExam.department_id) : null,
        ...(editingExam.academic_year != null
          ? { academic_year: normalizeAcademicYearInput(editingExam.academic_year) }
          : {}),
      };
      // Ensure problematic nested objects are not sent to the backend
      payload.exam_mode = null;
      payload.category = null;
      payload.department = null;

      await examApi.update(editingExam.id, payload);
      toast.success("Exam updated successfully!");

      setIsEditDialogOpen(false);
      setEditingExam(null);
      refetch(); // Refresh context data after update
    } catch (err: any) {
      toast.error(err.message || "Failed to update exam");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDelete = async (exam: Exam) => {
    if (!confirm(`Are you sure you want to delete "${exam.exam_title}"?`)) return;

    try {
      await examApi.delete(exam.id);
      toast.success("Exam deleted successfully");
      refetch(); // Refresh context data after deletion
    } catch (err) {
      toast.error("Failed to delete exam");
    }
  };

  const handleExportQuestions = async () => {
    try {
      const params: { exam_ids?: number[] } = {};
      if (selectedIds.size > 0) {
        params.exam_ids = Array.from(selectedIds);
      }
      
      const countLabel = selectedIds.size > 0 ? `${selectedIds.size} selected exam(s)` : "all exams";
      toast.loading(`Exporting ${countLabel} in JSON format...`, { id: "export-exams" });
      const data = await examApi.export(params);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ofijan_exams_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Exams exported in JSON format successfully", { id: "export-exams" });
    } catch (err) {
      toast.error("Failed to export exams in JSON format", { id: "export-exams" });
    }
  };

  const handleExportSingleExam = async (exam: Exam) => {
    try {
      toast.loading(`Exporting "${exam.exam_title}" in JSON format...`, { id: `export-${exam.id}` });
      const data = await examApi.export({ exam_ids: [exam.id] });
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const cleanTitle = (exam.exam_title || `exam_${exam.id}`).replace(/[^a-zA-Z0-9_-]/g, '_');
      a.download = `${cleanTitle}_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported "${exam.exam_title}" in JSON format`, { id: `export-${exam.id}` });
    } catch (err) {
      toast.error(`Failed to export "${exam.exam_title}"`, { id: `export-${exam.id}` });
    }
  };

  const handleImportUpdate = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    try {
      await examApi.applyUpdate(file);
      toast.success("Exams updated successfully");
      refetch();
    } catch (err) {
      toast.error("Failed to update exams");
    }
    e.target.value = '';
  };

  const handleImport = () => { console.warn("handleImport called"); };

  const handleCreateFromJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    try {
      await examApi.createNew(file);
      toast.success("Exam created successfully");
      refetch();
    } catch (err) {
      toast.error("Failed to create exam");
    }
    e.target.value = '';
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!newExam.exam_title) {
      toast.error("Please enter an exam title");
      return;
    }

    if (!newExam.category_id) {
      toast.error("Please select a category");
      return;
    }

    if (newExam.total_time < 1) {
      toast.error("Total time must be at least 1 minute");
      return;
    }

    const checkIsRealExam = (categoryId: number) => {
      const cat = categories.find((c: ExamCategory) => c.id === categoryId);
      if (!cat) return false;
      const name = cat.name || cat.category_name || '';
      return name.toLowerCase() === 'real exam';
    };

    if (checkIsRealExam(newExam.category_id) && !newExam.password?.trim()) {
      toast.error("Password is required for Real Exam category.");
      return;
    }

    try {
      setIsCreating(true);

      // Ensure created_by is set (backend now handles it too, but better to be explicit)
      // and department_id is sent explicitly as null so the backend's nullable
      // validation accepts exams without a department.
      const examData = {
        ...newExam,
        department_id: null as number | null,
        created_by: user?.id ? Number(user.id) : undefined
      };

      console.log("[AdminExams] Creating exam with data:", examData);

      await examApi.create(examData as any);
      toast.success("Exam created successfully!");
      setIsCreateDialogOpen(false);
      setNewExam({
        exam_title: "",
        description: "",
        category_id: 0,
        password: "",
        total_time: 60,
      });
      refetch(); // Refresh context data after creation
      fetchExamStats(); // Refresh local stats
      fetchAllQuestionsCount(); // Refresh questions count
    } catch (err: any) {
      toast.error(err.message || "Failed to create exam");
    } finally {
      setIsCreating(false);
    }
  };

  const handleUploadUpdate = async (exam: Exam, file: File) => {
    toast.loading(`Updating "${exam.exam_title}"...`, { id: `update-${exam.id}` });
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        // Basic validation: ensure the uploaded file has an ID that matches the exam.
        // Assuming the exported JSON structure has an 'id' field at the top level
        // or inside an 'exam' wrapper. Based on the export code, it seems the backend
        // returns the full exam data structure.
        const examId = data.id || data.exam?.id;
        if (examId !== exam.id) {
          toast.error("The uploaded file does not correspond to this exam.", { id: `update-${exam.id}` });
          return;
        }

        // Proceed with update
        await examApi.applyUpdate(file);
        toast.success(`Exam "${exam.exam_title}" updated successfully`, { id: `update-${exam.id}` });
        refetch();
      } catch (e) {
        toast.error("Invalid JSON file or update failed", { id: `update-${exam.id}` });
      }
    };
    reader.readAsText(file);
  };

  const columns: Column<Exam>[] = [
    {
      key: "actions",
      header: "Actions",
      render: (e) => (
        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleExportSingleExam(e)}
            title="Export Exam (JSON)"
          >
            <Download className="h-4 w-4" />
          </Button>
          <input
            type="file"
            id={`upload-${e.id}`}
            className="hidden"
            accept=".json"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) handleUploadUpdate(e, file);
            }}
          />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => document.getElementById(`upload-${e.id}`)?.click()}
            title="Upload & Update Exam (JSON)"
          >
            <FileDown className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
    {
      key: "select",
      header: (
        <input
          type="checkbox"
          aria-label="Select all exams on this page"
          className="h-4 w-4 rounded border-slate-300"
          checked={paginatedExams.length > 0 && paginatedExams.every((e) => selectedIds.has(e.id))}
          onChange={() => toggleAllPage(paginatedExams.map((e) => e.id))}
        />
      ),
      render: (e) => (
        <input
          type="checkbox"
          aria-label={`Select exam ${e.id}`}
          className="h-4 w-4 rounded border-slate-300"
          checked={selectedIds.has(e.id)}
          onChange={() => toggleSelection(e.id)}
        />
      ),
    },
    {
      key: "id",
      header: "ID",
      render: (e) => <span className="text-slate-500">#{e.id}</span>,
    },
    {
      key: "exam_title",
      header: "Title",
      render: (e) => {
        const goToExam = () => {
          // Defer the navigation one frame so the click response can paint
          // before the (heavy) destination route starts rendering, which
          // keeps the Interaction to Next Paint (INP) low.
          const id = e.id;
          requestAnimationFrame(() => router.push(`/admin/exams/${id}/questions`));
        };
        const stats = questionsByExam[e.id];
        const needsRedMark = stats && stats.total > 0 && (stats.withExplanation === 0 || stats.withAnswer === 0);

        return (
        <button
          onClick={goToExam}
          className="text-left font-medium text-slate-900 hover:text-[#594fb6] hover:underline underline-offset-4 transition-colors flex items-center"
        >
          {safeRender(e.exam_title)}
          {needsRedMark && <span className="ml-2 text-red-500" title="Missing explanation or correct answer">●</span>}
        </button>
        );
      },
    },
    {
      key: "category_id",
      header: "Category",
      render: (e) => {
        const cat = categories.find(c => c.id === e.category_id);
        const name = cat ? (cat.name || cat.category_name) : "Uncategorized";
        return (
          <Badge variant="outline" className="bg-purple-50 text-purple-600 border-purple-100 font-semibold px-2 py-0.5">
            {safeRender(name)}
          </Badge>
        );
      },
    },
    {
      key: "audience",
      header: "Audience",
      render: (e) => {
        const aud = e.audience || (e.is_premium ? 'premium' : 'public');
        const busy = togglingAudienceId === e.id;
        if (aud === 'tutorial') {
          return (
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="bg-purple-100 text-purple-700 border-purple-200">Tutorial</Badge>
              <span className="text-[11px] text-slate-400">(edit)</span>
            </div>
          );
        }
        const isPremium = aud === 'premium';
        return (
          <div className="flex items-center gap-2">
            <Switch
              checked={isPremium}
              disabled={busy}
              onCheckedChange={() => toggleAudience(e)}
              aria-label={`Toggle ${isPremium ? "premium" : "public"} for exam ${e.id}`}
            />
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />
            ) : isPremium ? (
              <Badge variant="outline" className="gap-1 bg-amber-100 text-amber-700 border-amber-200">
                <Crown className="h-3 w-3" /> Premium
              </Badge>
            ) : (
              <Badge variant="outline" className="bg-emerald-100 text-emerald-700 border-emerald-200">Public</Badge>
            )}
          </div>
        );
      }
    },
    {
      key: "academic_year",
      header: "Academic Year",
      render: (e) => {
        if (yearEditId === e.id) {
          return (
            <div className="flex items-center gap-1">
              <Input
                autoFocus
                value={yearDraft}
                onChange={(ev) => setYearDraft(ev.target.value)}
                onKeyDown={(ev) => {
                  if (ev.key === "Enter") { ev.preventDefault(); saveQuickYear(e); }
                  if (ev.key === "Escape") { setYearEditId(null); setYearDraft(""); }
                }}
                placeholder="e.g. 2017"
                className="h-7 w-24 text-xs"
              />
              <button
                onClick={() => saveQuickYear(e)}
                aria-label="Save academic year"
                className="rounded p-1 text-emerald-600 hover:bg-emerald-50"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => { setYearEditId(null); setYearDraft(""); }}
                aria-label="Cancel academic year edit"
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        }
        const hasYear = !!(e.academic_year && String(e.academic_year).trim());
        return (
          <button
            onClick={() => { setYearEditId(e.id); setYearDraft(e.academic_year ? String(e.academic_year) : ""); }}
            title="Click to edit academic year"
            className={`group inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-sm ${hasYear ? "text-slate-700" : "text-slate-400"} hover:bg-indigo-50 hover:text-indigo-700 transition-colors`}
          >
            <CalendarDays className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
            {hasYear ? safeRender(e.academic_year) : "— set —"}
          </button>
        );
      }
    },
    {
      key: "total_time",
      header: "Duration",
      render: (e) => (
        <div className="flex items-center gap-1.5 text-slate-600 text-sm">
          {e.total_time} min
        </div>
      ),
    },
    {
      key: "questions",
      header: "Questions",
      render: (e) => {        const count = getQuestionCount(e);
        const color =
          count == null || count === 0
            ? "bg-slate-50 text-slate-400 border-slate-100"
            : count < 10
              ? "bg-red-50 text-red-600 border-red-100"
              : count < 20
                ? "bg-amber-50 text-amber-600 border-amber-100"
                : count < 40
                  ? "bg-sky-50 text-sky-600 border-sky-100"
                  : count < 50
                    ? "bg-violet-50 text-violet-600 border-violet-100"
                    : "bg-emerald-50 text-emerald-600 border-emerald-100";
        return (
          <Badge variant="outline" className={`${color} font-semibold px-2 py-0.5`}>
            {count == null ? "—" : count}
          </Badge>
        );
      },
    },
    {
      key: "is_active",
      header: "Status",
      render: (e) => (
        <Badge variant={e.is_active ? "default" : "secondary"} className={e.is_active ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-500"}>
          {e.is_active ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      key: "attempts",
      header: "Attempts",
      render: (e) => (
        <Badge variant="outline" className="bg-purple-50 text-[#594fb6] border-purple-100 font-semibold px-2 py-0.5">
          {examAttempts[e.id] ?? 0}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6 min-w-0 max-w-full">
      {/* Duplicates warning — only rendered when the scan finds duplicate groups */}
      {duplicateGroups.length > 0 && (
        <button
          type="button"
          onClick={() => requestAnimationFrame(() => router.push("/admin/exams/duplicates"))}
          className="w-full flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-left transition-colors hover:bg-amber-100"
        >
          <div className="flex items-center gap-3 min-w-0">
            <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-amber-900">
                {duplicateGroups.length} duplicate group{duplicateGroups.length === 1 ? "" : "s"} detected —{" "}
                {duplicateRemovable} removable exam{duplicateRemovable === 1 ? "" : "s"}
              </p>
              <p className="text-xs text-amber-700 truncate">
                Example: &ldquo;{safeRender(duplicateGroups[0].exams[0].exam_title)}&rdquo; appears{" "}
                {duplicateGroups[0].exams.length} times. Review and clean them up.
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-amber-600 shrink-0" />
        </button>
      )}

      {/* Question-Count Distribution Chart */}
      <QuestionCountBarChart
        buckets={questionBucketData}
        activeTab={questionTab}
        unknownCount={unknownCountExams}
        onSelectBucket={(tabValue) => setQuestionTab(tabValue)}
        actions={<JumpToGapButton buckets={questionBucketData} onJump={handleJumpToGap} />}
      />

      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <div className="bg-white rounded-lg border border-slate-200 p-3 sm:p-4 shadow-sm min-w-0">
          <div className="text-xs sm:text-sm text-slate-500 truncate">Total Exams</div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 truncate">
            {(dashboard?.total_exams || 0).toLocaleString()}
          </div>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-3 sm:p-4 shadow-sm min-w-0">
          <div className="text-xs sm:text-sm text-slate-500 truncate">Total Questions</div>
          <div className="text-xl sm:text-2xl font-bold text-violet-600 truncate">
            {(dashboard?.total_questions || 0).toLocaleString()}
          </div>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-3 sm:p-4 shadow-sm min-w-0">
          <div className="text-xs sm:text-sm text-slate-500 truncate">Active Exams</div>
          <div className="text-xl sm:text-2xl font-bold text-emerald-600 truncate">
            {(dashboard?.active_exams || 0).toLocaleString()}
          </div>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-3 sm:p-4 shadow-sm min-w-0">
          <div className="text-xs sm:text-sm text-slate-500 truncate">Categories</div>
          <div className="text-xl sm:text-2xl font-bold text-[#594fb6] truncate">
            {(dashboard?.total_categories || 0).toLocaleString()}
          </div>
        </div>
      </div>

      {/* Category Tabs */}
      <Tabs value={activeTab} onValueChange={handleCategoryChange} className="mb-2">
        <div className="w-full overflow-x-auto pb-1 -mx-3 sm:mx-0 px-3 sm:px-0">
          <TabsList className="inline-flex w-max min-w-full sm:min-w-0 bg-slate-100 p-1 h-auto">
            <TabsTrigger value="all" className="px-3 sm:px-4 py-2 text-xs sm:text-sm whitespace-nowrap">
              All Categories
            </TabsTrigger>
            {Array.isArray(categories) ? categories.map((cat) => (
              <TabsTrigger key={cat.id} value={cat.id.toString()} className="px-3 sm:px-4 py-2 text-xs sm:text-sm whitespace-nowrap">
                {safeRender(cat.name || cat.category_name)}
              </TabsTrigger>
            )) : null}
          </TabsList>
        </div>
      </Tabs>

      {/* Question Count Tabs — derived from the shared bucket config so the
          triggers can never drift from the chart bars or the filter buttons. */}
      <Tabs value={questionTab} onValueChange={setQuestionTab} className="mb-2">
        <div className="w-full overflow-x-auto pb-1 -mx-3 sm:mx-0 px-3 sm:px-0">
          <TabsList className="inline-flex w-max min-w-full sm:min-w-0 bg-slate-100 p-1 h-auto">
            {QUESTION_COUNT_TAB_OPTIONS.map((opt) => (
              <TabsTrigger key={opt.value} value={opt.value} className="px-3 sm:px-4 py-2 text-xs sm:text-sm whitespace-nowrap">
                {opt.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
      </Tabs>

      <div className="flex flex-wrap items-center gap-2">
        <Button 
          variant="outline" 
          onClick={handleExportQuestions} 
          disabled={selectedIds.size === 0}
          className="flex items-center gap-1.5 font-medium border-slate-300 hover:bg-slate-50 text-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Download className="h-4 w-4 text-indigo-600" />
          Export JSON
        </Button>
        <Label className={`cursor-pointer bg-slate-900 text-white px-4 py-2 rounded-md text-sm hover:bg-slate-800 ${selectedIds.size === 0 ? 'opacity-50 cursor-not-allowed' : ''}`}>
          Update Existing Exams
          <input type="file" className="hidden" disabled={selectedIds.size === 0} onChange={handleImportUpdate} />
        </Label>
        <Label className="cursor-pointer bg-slate-900 text-white px-4 py-2 rounded-md text-sm hover:bg-slate-800">
          Create New Exam from JSON
          <input type="file" className="hidden" onChange={handleCreateFromJSON} />
        </Label>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Create New Exam
        </Button>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
        <h2 className="text-lg font-semibold text-slate-800">
          {groupByDepartment
            ? "Exams Clustered by Department"
            : activeTab === "all" ? "All Exams" : Array.isArray(categories) ? safeRender(categories.find(c => c.id.toString() === activeTab)?.name || "Exams") : "Exams"}
        </h2>
        {/* Year filter — variant-aware (groups "2017 ec" into "2017 E.C."),
            with an "unassigned" bucket and per-group exam counts for the
            backfill workflow. */}
        <select
          aria-label="Filter by academic year"
          className="h-9 rounded-md border border-slate-200 bg-white px-2.5 text-sm text-slate-700"
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
        >
          <option value="">All Years ({exams.length})</option>
          {yearFilterOptions.map((y) => (
            <option key={y.value} value={y.value}>{y.label}</option>
          ))}
        </select>
        {(searchQuery || categoryFilter || yearFilter) && (
          <Button variant="ghost" size="sm" onClick={handleClearFilters} className="text-slate-500">
            Clear Filters
          </Button>
        )}
        <Button
          variant={groupByDepartment ? "default" : "outline"}
          size="sm"
          onClick={() => setGroupByDepartment((v) => !v)}
          className="shrink-0"
        >
          <Building2 className="h-4 w-4 mr-2" />
          {groupByDepartment ? "Table View" : "Cluster by Dept"}
        </Button>
      </div>

      {/* Bulk Editor — shared bar: department, category, status, audience,
          total time, description, password, academic year, passing %, points,
          and question order. */}
      <BulkSelectionBar
        selectedCount={selectedIds.size}
        noun="exam"
        fields={bulkFields}
        values={{
          department_id: bulkDepartmentId,
          category_id: bulkCategoryId,
          is_active: bulkActive,
          audience: bulkAudience,
          total_time: bulkTotalTime,
          description: bulkDescription,
          password: bulkPassword,
          academic_year: bulkAcademicYear,
          passing_percentage: bulkPassingPct,
          points_per_question: bulkPointsPerQ,
          shuffle_questions: bulkShuffle,
        }}
        valueDisplay={{
          description: bulkDescription === "__set__" ? (bulkDescriptionText || "…") : undefined,
          password: bulkPassword === "__set__" ? (bulkPasswordText ? "•".repeat(bulkPasswordText.length) : "…") : undefined,
        }}
        onValueChange={(key, value) => {
          if (key === "department_id") setBulkDepartmentId(value);
          else if (key === "category_id") setBulkCategoryId(value);
          else if (key === "is_active") setBulkActive(value as "keep" | "true" | "false");
          else if (key === "audience") setBulkAudience(value as "keep" | "public" | "premium" | "tutorial");
          else if (key === "total_time") setBulkTotalTime(value);
          else if (key === "description") setBulkDescription(value);
          else if (key === "password") setBulkPassword(value);
          else if (key === "academic_year") setBulkAcademicYear(value);
          else if (key === "passing_percentage") setBulkPassingPct(value);
          else if (key === "points_per_question") setBulkPointsPerQ(value);
          else if (key === "shuffle_questions") setBulkShuffle(value as "keep" | "true" | "false");
        }}
        onApply={handleBulkUpdate}
        onClear={resetBulkFields}
        onExport={handleExportQuestions}
        isApplying={isBulkUpdating}
        onDelete={handleBulkDelete}
        isDeleting={isBulkDeleting}
        deleteLabel="Delete selected"
      />

      {/* Free-text inputs for the Description/Password "Set…" options — they
          appear only while the matching select is on "Set…" so the admin can
          type the exact value before confirming. */}
      {selectedIds.size > 0 && bulkDescription === "__set__" && (
        <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 flex flex-col gap-1.5">
          <Label htmlFor="bulk_description_text" className="text-xs font-medium text-indigo-700">
            Description to set
          </Label>
          <Input
            id="bulk_description_text"
            placeholder="Enter description text…"
            value={bulkDescriptionText}
            onChange={(e) => setBulkDescriptionText(e.target.value)}
          />
        </div>
      )}


      {selectedIds.size > 0 && bulkPassword === "__set__" && (
        <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 flex flex-col gap-1.5">
          <Label htmlFor="bulk_password_text" className="text-xs font-medium text-indigo-700">
            Password to set
          </Label>
          <Input
            id="bulk_password_text"
            type="password"
            placeholder="Enter password…"
            value={bulkPasswordText}
            onChange={(e) => setBulkPasswordText(e.target.value)}
          />
        </div>
      )}

      {groupByDepartment ? (
        <ExamsByDepartment
          exams={filteredExams}
          departments={departments}
          categories={Array.isArray(categories) ? categories : []}
          activeCategoryId={activeTab === "all" ? null : Number(activeTab)}
          questionStatsByExam={questionsByExam}
          onOpenExam={(examId) => requestAnimationFrame(() => router.push(`/admin/exams/${examId}/questions`))}
        />
      ) : (
        <div ref={examsTableRef} className="scroll-mt-4">
          <AdminDataTable
            title={activeTab === "all" ? "Exams Management" : Array.isArray(categories) ? categories.find(c => c.id.toString() === activeTab)?.category_name || "Exams" : "Exams"}
            description="Manage your exams and their questions"
            columns={columns}
            data={paginatedExams}
            loading={typeof loading === 'object' && loading !== null ? (loading as any).isLoading : !!loading}
            error={error.hasError ? error.message : null}
            pagination={pagination}
            onPageChange={handlePageChange}
            onSearch={handleSearch}
            searchPlaceholder="Search exams..."
            searchValue={searchQuery}
            onAdd={() => requestAnimationFrame(() => router.push('/admin/exams/create'))}
            addLabel="Create Exam"
            onEdit={handleEdit}
            onView={(e) => requestAnimationFrame(() => router.push(`/admin/exams/${e.id}/questions`))}
            actions={[
              {
                label: "Export JSON",
                icon: Download,
                onClick: (exam) => handleExportSingleExam(exam),
              },
              {
                label: "Full Edit",
                icon: Edit,
                onClick: (exam) => requestAnimationFrame(() => router.push(`/admin/exams/${exam.id}/edit`)),
              },
              {
                label: "Edit Year",
                icon: CalendarDays,
                onClick: (exam) => { setYearEditId(exam.id); setYearDraft(exam.academic_year ? String(exam.academic_year) : ""); },
              },
            ]}
            onDelete={handleDelete}
            emptyMessage="No exams found matching your filters"
          />
        </div>
      )}

      {/* Edit Exam Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Exam</DialogTitle>
            <DialogDescription>
              Update exam details.
            </DialogDescription>
          </DialogHeader>
          {editingExam && (
            <form onSubmit={handleUpdateExam}>
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label htmlFor="edit_exam_title">Exam Title</Label>
                  <Input
                    id="edit_exam_title"
                    placeholder="Enter exam title"
                    value={editingExam.exam_title}
                    onChange={(e) => setEditingExam({ ...editingExam, exam_title: e.target.value })}
                    required
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit_description">Description (Optional)</Label>
                  <Input
                    id="edit_description"
                    placeholder="Enter exam description"
                    value={editingExam.description || ""}
                    onChange={(e) => setEditingExam({ ...editingExam, description: e.target.value })}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit_category">Category</Label>
                  <select
                    id="edit_category"
                    className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                    value={editingExam.category_id}
                    onChange={(e) => {
                      const catId = Number(e.target.value);
                      const cat = categories.find((c) => c.id === catId);
                      const isReal = (cat?.name || cat?.category_name || '').toLowerCase() === 'real exam';
                      
                      const updates: any = { category_id: catId };
                      if (isReal) {
                        const realMode = examModes.find((m) => m.name === 'real_state');
                        if (realMode) updates.exam_mode_id = realMode.id;
                      }
                      
                      setEditingExam({ ...editingExam, ...updates });
                    }}
                    required
                  >
                    <option value={0}>Select a category</option>
                    {Array.isArray(categories) ? categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {safeRender(cat.name || cat.category_name)}
                      </option>
                    )) : null}
                  </select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit_department">Department (Optional)</Label>
                  <select
                    id="edit_department"
                    className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                    value={editingExam.department_id || 0}
                    onChange={(e) => setEditingExam({ ...editingExam, department_id: Number(e.target.value) })}
                  >
                    <option value={0}>None (no department)</option>
                    {departments.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit_academic_year">Academic Year (Optional)</Label>
                  <select
                    id="edit_academic_year"
                    className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                    value={editingExam.academic_year || ""}
                    onChange={(e) => setEditingExam({ ...editingExam, academic_year: e.target.value })}
                  >
                    <option value="">No year</option>
                    {yearOptions.map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
                {(() => {
                  const cat = categories.find((c: ExamCategory) => c.id === editingExam.category_id);
                  const name = cat ? (cat.name || cat.category_name || '').toLowerCase() : '';
                  if (name === "real exam") {
                    return (
                      <div className="grid gap-2">
                        <Label htmlFor="edit_password">
                          Password <span className="text-red-500"> *</span>
                        </Label>
                        <Input
                          id="edit_password"
                          type="password"
                          placeholder="Required for real exams"
                          value={editingExam.password || ""}
                          onChange={(e) => setEditingExam({ ...editingExam, password: e.target.value })}
                          required
                        />
                        <p className="text-xs text-slate-500">
                          Required for Real Exams.
                        </p>
                      </div>
                    );
                  }
                  return null;
                })()}

                {editingExamIsQuiz && (
                  <>
                    <div className="grid gap-2">
                      <Label htmlFor="edit_league_id">League (Optional)</Label>
                      <select
                        id="edit_league_id"
                        className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                        value={editingExam.league_id ?? ""}
                        onChange={(e) =>
                          setEditingExam({
                            ...editingExam,
                            league_id: e.target.value === "" ? null : Number(e.target.value),
                          })
                        }
                      >
                        <option value="">No league</option>
                        {leagues.map((l) => (
                          <option key={l.id} value={l.id}>{l.name}</option>
                        ))}
                      </select>
                      <p className="text-xs text-slate-500">
                        League points are earned only by active members of the attached league.
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="grid gap-2">
                        <Label htmlFor="edit_active_from">Available From</Label>
                        <Input
                          id="edit_active_from"
                          type="datetime-local"
                          value={editingExam.active_from ? editingExam.active_from.slice(0, 16) : ""}
                          onChange={(e) => setEditingExam({ ...editingExam, active_from: e.target.value || null })}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="edit_active_until">Available Until</Label>
                        <Input
                          id="edit_active_until"
                          type="datetime-local"
                          value={editingExam.active_until ? editingExam.active_until.slice(0, 16) : ""}
                          onChange={(e) => setEditingExam({ ...editingExam, active_until: e.target.value || null })}
                        />
                      </div>
                    </div>
                    <p className="text-xs text-slate-500">
                      Leave both empty for an always-available quiz. The backend rejects a window that ends before it starts.
                    </p>
                  </>
                )}


                <div className="grid gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="edit_total_time">Total Time (min)</Label>
                    <Input
                      id="edit_total_time"
                      type="number"
                      min={1}
                      value={editingExam.total_time}
                      onChange={(e) => setEditingExam({ ...editingExam, total_time: Number(e.target.value) })}
                      required
                    />
                  </div>

                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit_academic_year" className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 text-indigo-500" />
                    Academic Year
                  </Label>
                  <Input
                    id="edit_academic_year"
                    type="date"
                    value={editAcademicYearDate}
                    onChange={(e) => {
                      const value = e.target.value;
                      setEditAcademicYearDate(value);
                      if (value) {
                        const year = new Date(value).getFullYear();
                        const ay = `${year}/${year + 1}`;
                        const newTitle = applyYearToTitle(editingExam.exam_title || "", ay.split("/")[0]);
                        setEditingExam((prev) => prev ? {
                          ...prev,
                          academic_year: ay,
                          ...(newTitle ? { exam_title: newTitle } : {}),
                        } : prev);
                      } else {
                        setEditingExam((prev) => prev ? { ...prev, academic_year: undefined } : prev);
                      }
                    }}
                    className="h-10 border-slate-200 focus:border-indigo-400"
                  />
                  {editingExam.academic_year && (
                    <p className="text-xs text-indigo-500 font-medium">
                      {editingExam.academic_year}
                      {applyYearToTitle(editingExam.exam_title || "", String(editingExam.academic_year).split("/")[0]) ? " — title updated to match" : ""}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="edit_is_active"
                    checked={editingExam.is_active}
                    onChange={(e) => setEditingExam({ ...editingExam, is_active: e.target.checked })}
                    className="h-4 w-4"
                  />
                  <Label htmlFor="edit_is_active" className="text-sm font-normal">Active</Label>
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isUpdating}>
                  {isUpdating ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Updating...
                    </>
                  ) : (
                    "Update Exam"
                  )}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
