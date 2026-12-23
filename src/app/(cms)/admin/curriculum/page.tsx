"use client";

import React, { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { departmentApi, courseApi, chapterApi, topicApi, subtopicApi, categoryApi, curriculumApi } from "@/lib/api";
import type { ExamCategory, CurriculumValidationReport, CurriculumImportStrategy } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { buildCourseImportDocument } from "@/lib/curriculum-course-import";
import {
  Building2,
  BookOpen,
  FileText,
  Plus,
  Loader2,
  Search,
  Edit3,
  Trash2,
  ChevronRight,
  ChevronLeft,
  Layers,
  BookMarked,
  ArrowLeft,
  Hash,
  Clock,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Check,
  Sparkles,
  Tag,
  X,
  Upload,
  Download,
  FileJson,
} from "lucide-react";

// ─── Constants ──────────────────────────────────────────

type LevelType = "department" | "course" | "chapter" | "topic" | "subtopic";

// Ordered hierarchy — index 0 is the root. Used for the level rail and for
// computing which level a given breadcrumb path points at.
const LEVEL_ORDER: LevelType[] = ["department", "course", "chapter", "topic", "subtopic"];

const LEVEL_META: Record<LevelType, { icon: any; label: string; plural: string; description: string }> = {
  department: { icon: Building2, label: "Department", plural: "Departments", description: "Academic departments organizing the curriculum" },
  course: { icon: BookOpen, label: "Course", plural: "Courses", description: "Courses within the selected department" },
  chapter: { icon: FileText, label: "Chapter", plural: "Chapters", description: "Chapters organizing the course content" },
  topic: { icon: Layers, label: "Topic", plural: "Topics", description: "Topics covered within each chapter" },
  subtopic: { icon: BookMarked, label: "Subtopic", plural: "Subtopics", description: "Detailed subtopics under each topic" },
};

// The level shown when a path node of this level is the last one selected.
const NEXT_LEVEL: Record<LevelType, LevelType> = {
  department: "course",
  course: "chapter",
  chapter: "topic",
  topic: "subtopic",
  subtopic: "subtopic",
};

// Accent styles per level (icon tiles, badges, hover hints).
const LEVEL_ACCENTS: Record<LevelType, string> = {
  department: "bg-violet-100 text-violet-600",
  course: "bg-blue-100 text-blue-600",
  chapter: "bg-amber-100 text-amber-600",
  topic: "bg-emerald-100 text-emerald-600",
  subtopic: "bg-cyan-100 text-cyan-600",
};

// ─── Caching & API ─────────────────────────────────────

let cachedDepartments: any[] | null = null;
let cachedExamCategories: ExamCategory[] | null = null;

const ROUTE_FETCHERS: Record<
  string,
  (parentId: number, page: number) => Promise<{ items: any[]; total: number }>
> = {
  department: async () => {
    if (cachedDepartments) return { items: cachedDepartments, total: cachedDepartments.length };
    const res = await departmentApi.getAll();
    const items = Array.isArray(res) ? res : [];
    cachedDepartments = items;
    return { items, total: items.length };
  },
  course: async (parentId, page) => {
    const res = parentId
      ? await courseApi.getByDepartment(parentId)
      : await courseApi.getAll({ per_page: 20 });
    const data = res?.data || res || [];
    const items = Array.isArray(data) ? data : [];
    return {
      items,
      total: res?.meta?.pagination?.total || res?.meta?.total || res?.total || items.length,
    };
  },
  chapter: async (parentId, page) => {
    const res = parentId
      ? await chapterApi.getByCourse(parentId)
      : await chapterApi.getAll({ per_page: 20 });
    const data = res?.data || res || [];
    const items = Array.isArray(data) ? data : [];
    return {
      items,
      total: res?.meta?.pagination?.total || res?.meta?.total || res?.total || items.length,
    };
  },
  topic: async (parentId, page) => {
    const res = parentId
      ? await topicApi.getByChapter(parentId)
      : await topicApi.getAll({ per_page: 20 });
    const data = res?.data || res || [];
    const items = Array.isArray(data) ? data : [];
    return {
      items,
      total: res?.meta?.pagination?.total || res?.meta?.total || res?.total || items.length,
    };
  },
  subtopic: async (parentId, page) => {
    const res = parentId
      ? await subtopicApi.getByTopic(parentId)
      : await subtopicApi.getAll({ per_page: 20 });
    const data = res?.data || res || [];
    const items = Array.isArray(data) ? data : [];
    return {
      items,
      total: res?.meta?.pagination?.total || res?.meta?.total || res?.total || items.length,
    };
  },
};

// ─── Types ──────────────────────────────────────────────

interface CrudDialog {
  open: boolean;
  mode: "create" | "edit";
  level: LevelType;
  parentId?: number;
  parentName?: string;
  item?: any;
}

interface PathNode {
  level: LevelType;
  id: number;
  name: string;
}

// ─── Helpers ────────────────────────────────────────────

// The level a given breadcrumb path points at: the child of the last node.
const levelForPath = (p: PathNode[]): LevelType => {
  if (p.length === 0) return "department";
  return NEXT_LEVEL[p[p.length - 1].level] || "department";
};

const COURSE_STATUS_STYLES: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  inactive: "bg-rose-50 text-rose-700 border-rose-200",
  draft: "bg-stone-100/60 text-[#57534E] border-stone-200",
};


function SkeletonTable({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="mt-5 rounded-2xl border border-stone-200/70 bg-white shadow-sm overflow-hidden ring-1 ring-stone-100">
      <div className="divide-y divide-stone-200">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-6 px-6 py-4">
            {Array.from({ length: cols }).map((__, j) => (
              <Skeleton key={j} className={cn("h-4", j === 0 ? "w-1/3" : "w-20")} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function StatBadge({ icon: Icon, label, value, color = "slate" }: { icon: any; label: string; value: string | number; color?: string }) {
  const colorMap: Record<string, string> = {
    purple: "bg-purple-50 text-purple-700 border-purple-200",
    blue: "bg-blue-50 text-blue-700 border-blue-200",
    emerald: "bg-emerald-50 text-emerald-700 border-emerald-200",
    amber: "bg-amber-50 text-amber-700 border-amber-200",
    slate: "bg-stone-100/60 text-[#57534E] border-stone-200",
    rose: "bg-rose-50 text-rose-700 border-rose-200",
    cyan: "bg-cyan-50 text-cyan-700 border-cyan-200",
  };
  return (
    <div className={cn("flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold", colorMap[color] || colorMap.slate)}>
      <Icon className="h-3 w-3" />
      <span>{value}</span>
      {label && <span className="font-normal opacity-70">{label}</span>}
    </div>
  );
}

// ─── Main Page ──────────────────────────────────────────

export default function CurriculumPage() {
  const [level, setLevel] = useState<LevelType>("department");
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [clientPage, setClientPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [examCategories, setExamCategories] = useState<ExamCategory[]>([]);
  const [activeCategoryId, setActiveCategoryId] = useState<number | null>(null);

  const exportData = (data: any, filename: string) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadTemplate = (dept: any) => {
    const templateData = {
      type: "ofijan_curriculum",
      schema_version: "1.0",
      exported_at: new Date().toISOString(),
      scope: "department",
      department: {
        id: dept?.id,
        name: dept?.name || "Department",
        code: dept?.abbreviation || dept?.code || "",
        description: dept?.description || "",
      },
      totals: {
        courses: 1,
        chapters: 1,
        topics: 1,
        subtopics: 2,
      },
      curriculum: [
        {
          course: {
            code: "COURSE101",
            name: "Sample Course Name",
            description: "Description of the course.",
            credit_hours: 3,
            year_level: 1,
            semester: 1,
            is_active: true,
          },
          chapters: [
            {
              name: "Chapter 1: Sample Chapter",
              order_index: 1,
              description: "Chapter overview.",
              topics: [
                {
                  name: "Topic 1.1: Sample Topic",
                  order_index: 1,
                  description: "Topic details.",
                  subtopics: [
                    {
                      name: "Subtopic 1.1.1: Sample Subtopic",
                      order_index: 1,
                      description: "Subtopic notes.",
                    },
                    {
                      name: "Subtopic 1.1.2: Second Subtopic",
                      order_index: 2,
                      description: "Additional notes.",
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    const cleanName = (dept?.name || "department")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    exportData(templateData, `ofijan-curriculum-template-${cleanName}-${dept?.id || "dept"}.json`);
    toast.success(`Downloaded curriculum template for ${dept?.name || "Department"}`);
  };

  const [exportingDeptId, setExportingDeptId] = useState<number | null>(null);

  const handleExportDepartment = async (dept: any) => {
    if (!dept?.id || exportingDeptId === dept.id) return;
    try {
      setExportingDeptId(dept.id);
      const data = await curriculumApi.exportDepartment(dept.id);

      if (!data || typeof data !== "object") {
        throw new Error("Invalid response format received from export endpoint.");
      }

      if (data.success === false || data.error) {
        throw new Error(data.message || data.error || "Department export failed.");
      }

      if (data.type !== "ofijan_curriculum") {
        throw new Error("Unexpected export document type.");
      }

      const cleanName = (dept.name || "department")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      const dateStr = new Date().toISOString().slice(0, 10);
      const filename = `ofijan-curriculum-${cleanName}-${dept.id}-${dateStr}.json`;

      exportData(data, filename);

      if (data.totals?.courses === 0 || !data.curriculum || data.curriculum.length === 0) {
        toast.info(`Department "${dept.name}" has no curriculum courses (exported empty template)`);
      } else {
        toast.success(`Department "${dept.name}" exported (${data.totals.courses} courses)`);
      }
    } catch (err: any) {
      toast.error(err?.message || "Export failed");
    } finally {
      setExportingDeptId(null);
    }
  };

  const [exportingCourseId, setExportingCourseId] = useState<number | null>(null);

  const handleExportCourse = async (course: any) => {
    if (!course?.id || exportingCourseId === course.id) return;
    try {
      setExportingCourseId(course.id);
      const data = await curriculumApi.exportCourse(course.id);

      if (!data || typeof data !== "object") {
        throw new Error("Invalid response format received from export endpoint.");
      }

      if (data.success === false || data.error) {
        throw new Error(data.message || data.error || "Course export failed.");
      }

      if (data.type !== "ofijan_curriculum") {
        throw new Error("Unexpected export document type.");
      }

      const cleanName = (course.name || "course")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      const dateStr = new Date().toISOString().slice(0, 10);
      const filename = `ofijan-curriculum-${cleanName}-${course.id}-${dateStr}.json`;

      exportData(data, filename);

      const chapters = data.totals?.chapters || 0;
      if (chapters === 0) {
        toast.info(`Course "${course.name}" has no chapters (exported empty file)`);
      } else {
        toast.success(`Course "${course.name}" exported (${chapters} chapters)`);
      }
    } catch (err: any) {
      toast.error(err?.message || "Export failed");
    } finally {
      setExportingCourseId(null);
    }
  };

  const [importDept, setImportDept] = useState<any | null>(null);
  const [importCourse, setImportCourse] = useState<any | null>(null);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importDoc, setImportDoc] = useState<any | null>(null);
  const [importReport, setImportReport] = useState<CurriculumValidationReport | null>(null);
  const [importResult, setImportResult] = useState<any | null>(null);
  const [importStrategy, setImportStrategy] = useState<CurriculumImportStrategy>("create_only");
  const [importValidating, setImportValidating] = useState(false);
  const [importSubmitting, setImportSubmitting] = useState(false);
  const importFileInputRef = useRef<HTMLInputElement>(null);

  const handleOpenDepartmentImport = (dept: any) => {
    setImportDept(dept);
    setImportCourse(null);
    setImportFile(null);
    setImportDoc(null);
    setImportReport(null);
    setImportResult(null);
    setImportStrategy("create_only");
    setImportValidating(false);
    setImportSubmitting(false);
    setImportDialogOpen(true);
  };

  const handleOpenCourseImport = (course: any) => {
    setImportCourse(course);
    setImportDept(null);
    setImportFile(null);
    setImportDoc(null);
    setImportReport(null);
    setImportResult(null);
    setImportStrategy("create_only");
    setImportValidating(false);
    setImportSubmitting(false);
    setImportDialogOpen(true);
  };

  const targetDepartmentIdFor = (course: any): number | undefined => {
    const deptNode = path.find((p) => p.level === "department");
    const id = deptNode?.id ?? course?.department_id;
    return id != null ? Number(id) : undefined;
  };

  const handleDownloadCourseTemplate = async (course: any) => {
    try {
      if (!course?.id) {
        throw new Error("This course has no id, so it cannot be exported.");
      }
      const data: any = await curriculumApi.exportCourse(course.id);
      if (!data || typeof data !== "object") {
        throw new Error("Invalid response format received from export endpoint.");
      }
      if (data.success === false || data.error) {
        throw new Error(data.message || data.error || "Course export failed.");
      }
      if (data.type !== "ofijan_curriculum") {
        throw new Error("Unexpected export document type.");
      }
      const cleanName = (course?.name || "course")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      exportData(data, `ofijan-course-chapters-template-${cleanName}-${course?.id || "course"}.json`);
      const chapters = Number(data.totals?.chapters ?? data.curriculum?.[0]?.chapters?.length ?? 0);
      toast.success(`Downloaded chapters for ${course?.name || "Course"} (${chapters} chapters)`);
    } catch (err: any) {
      toast.error(err?.message || "Download failed");
    }
  };

  const handleImportFileChange = async (file: File) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".json") && file.type !== "application/json") {
      toast.error("Please upload a valid .json file.");
      return;
    }
    setImportFile(file);
    setImportValidating(true);
    setImportReport(null);
    setImportResult(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      let doc = parsed;
      let targetDeptId: number | undefined = importDept?.id;
      if (importCourse) {
        const deptNode = path.find((p) => p.level === "department");
        targetDeptId = targetDepartmentIdFor(importCourse);
        doc = buildCourseImportDocument(parsed, importCourse, {
          id: targetDeptId,
          name: deptNode?.name || "",
        });
      }
      setImportDoc(doc);
      const rep = await curriculumApi.validateImport(doc, targetDeptId);
      setImportReport(rep);
      if (rep.valid) {
        toast.success(`Validated: ${rep.totals.courses} courses found in file`);
      } else {
        toast.error(`Validation found ${rep.errors.length} issue(s)`);
      }
    } catch (e: any) {
      toast.error(e?.message || "Invalid JSON file");
      setImportDoc(null);
      setImportReport(null);
    } finally {
      setImportValidating(false);
    }
  };

  const handleConfirmDepartmentImport = async () => {
    const targetDeptId = importCourse ? targetDepartmentIdFor(importCourse) : importDept?.id;
    if (!targetDeptId || !importDoc || importSubmitting) return;
    const targetName = importCourse?.name || importDept?.name || "Department";
    setImportSubmitting(true);
    try {
      const res = await curriculumApi.importDepartment(targetDeptId, importDoc, importStrategy);
      if (res && res.success !== false) {
        setImportResult(res);
        if (importStrategy === "preview" || importStrategy === "preview_only") {
          toast.info("Preview completed — zero database changes made.");
        } else {
          const createdCounts = res.created ?? {};
          const updatedCounts = res.updated ?? {};
          const skippedCounts = res.skipped ?? {};
          const sum = (counts: Record<string, number>) =>
            (counts.courses || 0) + (counts.chapters || 0) + (counts.topics || 0) + (counts.subtopics || 0);
          const levelRows = [
            { key: "courses", label: "Course" },
            { key: "chapters", label: "Chapter" },
            { key: "topics", label: "Topic" },
            { key: "subtopics", label: "Sub-topic" },
          ];
          const countAt = (counts: Record<string, number>, key: string) => Number(counts?.[key] || 0);
          toast.success(
            `Imported into ${targetName}: ${sum(createdCounts)} created, ${sum(updatedCounts)} updated, ${sum(skippedCounts)} existing kept`,
            {
              duration: 12000,
              description: (
                <div className="mt-1 space-y-0.5 text-xs">
                  {levelRows.map(({ key, label }) => (
                    <div key={key} className="flex flex-wrap gap-x-2">
                      <span className="font-semibold">{label}:</span>
                      <span>
                        created {countAt(createdCounts, key)} · updated {countAt(updatedCounts, key)} · skipped{" "}
                        {countAt(skippedCounts, key)}
                      </span>
                    </div>
                  ))}
                </div>
              ),
            }
          );
          if (importCourse) {
            fetchItems(level, currentParentId, 1);
          } else {
            fetchItems("department", undefined, page);
          }
          setImportDialogOpen(false);
          setImportFile(null);
          setImportDoc(null);
          setImportReport(null);
          // Keep importCourse while the dialog plays its close animation.
          // Clearing it here made the still-mounted dialog fall back to the
          // Department title and text ("Import Curriculum — Department"), which
          // looked like a Department import dialog opening by itself.
        }
      } else {
        throw new Error(res?.message || "Import failed");
      }
    } catch (e: any) {
      toast.error(e?.message || "Failed to import curriculum");
    } finally {
      setImportSubmitting(false);
    }
  };

  const canBrowse = true;

  const [path, setPath] = useState<PathNode[]>([]);

  const [dialog, setDialog] = useState<CrudDialog>({ open: false, mode: "create", level: "department" });
  const [form, setForm] = useState<Record<string, any>>({});


  // Backfilled course counts for departments whose list payload omits
  // `courses_count`/`total_courses`, so "No courses" labels are accurate.
  const [deptCourseCounts, setDeptCourseCounts] = useState<Record<number, number>>({});
  const deptCountsFetchedRef = useRef<Set<number>>(new Set());
  // Sentinel key: the whole course list is fetched once, not per department.
  const DEPT_COUNTS_LOADED = -1;

  /**
   * Course count for a department row. The backend's `courses_count`
   * (counted from the course_department pivot) wins; the client backfill is
   * only a fallback for older backends that don't send it.
   */
  const courseCountOf = useCallback(
    (d: any): number | undefined => {
      if (typeof d?.courses_count === "number") return d.courses_count;
      const backfilled = deptCourseCounts[d?.id];
      if (typeof backfilled === "number") return backfilled;
      return typeof d?.total_courses === "number" ? d.total_courses : undefined;
    },
    [deptCourseCounts]
  );

  const parentName = path.length > 0 ? path[path.length - 1]?.name : "";
  const currentParentId = path.length > 0 ? path[path.length - 1]?.id : undefined;

  const ITEMS_PER_PAGE = level === "department" ? 12 : level === "course" ? 8 : 10;

  const fetchItems = useCallback(
    async (lvl: LevelType, parentId?: number, pg = 1) => {
      setLoading(true);
      setError(null);
      try {
        const fetcher = ROUTE_FETCHERS[lvl];
        if (!fetcher) return;
        const { items: data, total: t } = parentId
          ? await fetcher(parentId, pg)
          : await fetcher(0, pg);
        setItems(data);
        setTotal(t);
        setPage(pg);
      } catch (err: any) {
        // Surface the real backend error in an error panel (with retry) —
        // never pretend a failed load is an empty database.
        const msg = err?.message || `Failed to load ${LEVEL_META[lvl].plural.toLowerCase()}`;
        console.error(`[Curriculum] Failed to load ${lvl}s:`, err);
        setError(msg);
        setItems([]);
        setTotal(0);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const parentId = path.length > 0 ? path[path.length - 1].id : undefined;
    fetchItems(level, parentId, 1);
  }, [level, path, fetchItems]);

  useEffect(() => {
    setClientPage(1);
  }, [search, level, path, activeCategoryId]);

  // Fetch the exam categories once so the department-level tab bar can
  // filter departments by their exam_category_id.
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        if (!cachedExamCategories) cachedExamCategories = await categoryApi.getAll();
        if (!cancelled) setExamCategories(cachedExamCategories || []);
      } catch (err) {
        console.error("[Curriculum] Failed to load exam categories:", err);
        if (!cancelled) setExamCategories([]);
      }
    };
    void load();
    return () => { cancelled = true; };
  }, []);

  // Backfill course counts for departments at the root level.
  // Always fetch and aggregate course counts so "No courses" and counts are accurate.
  useEffect(() => {
    if (level !== "department" || items.length === 0) return;
    // The backend now sends courses_count; no need to page through every course.
    if (items.every((d: any) => typeof d?.courses_count === "number")) return;
    if (deptCountsFetchedRef.current.has(DEPT_COUNTS_LOADED)) return;
    deptCountsFetchedRef.current.add(DEPT_COUNTS_LOADED);

    let cancelled = false;
    const load = async () => {
      const PER_PAGE = 500;
      const MAX_PAGES = 200;
      const counts: Record<number, number> = {};
      let seen = 0;
      let reportedTotal: number | null = null;
      try {
        for (let page = 1; ; page++) {
          const res: any = await courseApi.getAll({ per_page: PER_PAGE, page });
          const payload = res?.data?.data ?? res?.data ?? res;
          const list = Array.isArray(payload) ? payload : [];
          for (const course of list) {
            // The course list sends `departments: [{id, ...}]`; older shapes
            // used department_ids / department_id.
            const ids: number[] = Array.isArray(course?.departments) && course.departments.length
              ? course.departments.map((d: any) => Number(d?.id))
              : Array.isArray(course?.department_ids) && course.department_ids.length
                ? course.department_ids.map((v: any) => Number(v))
                : course?.department_id != null ? [Number(course.department_id)] : [];
            for (const id of new Set(ids)) {
              if (!Number.isFinite(id)) continue;
              counts[id] = (counts[id] || 0) + 1;
            }
          }
          seen += list.length;

          const reported = Number(
            res?.total ??
            res?.data?.total ??
            res?.meta?.pagination?.total ??
            res?.meta?.total
          );
          if (Number.isFinite(reported)) reportedTotal = reported;
          const lastPage = Number(
            res?.last_page ??
            res?.data?.last_page ??
            res?.meta?.pagination?.last_page ??
            res?.meta?.last_page
          );

          const reachedEnd =
            list.length < PER_PAGE ||
            (Number.isFinite(lastPage) && page >= lastPage) ||
            (reportedTotal != null && seen >= reportedTotal);
          if (reachedEnd) break;
          if (page >= MAX_PAGES) {
            throw new Error(
              `Course pagination stopped after ${MAX_PAGES} pages (${seen} of ${reportedTotal ?? "unknown"} courses)`
            );
          }
        }

        if (reportedTotal != null && seen < reportedTotal) {
          throw new Error(
            `Course list returned ${seen} of ${reportedTotal} courses; refusing to publish partial department counts`
          );
        }
        // A complete scan means every department not seen has zero courses.
        for (const d of items as any[]) {
          if (d?.id != null && counts[d.id] == null) counts[d.id] = 0;
        }
        if (!cancelled) setDeptCourseCounts(counts);
      } catch (err) {
        if (!cancelled) {
          // Never publish partial totals: keep the counts unknown so the table
          // shows "—" instead of a wrong number, and allow a retry.
          deptCountsFetchedRef.current.delete(DEPT_COUNTS_LOADED);
          console.error("[Curriculum] Failed to load course counts:", err);
          toast.error("Could not load department course counts");
        }
      }
    };
    void load();
    return () => { cancelled = true; };
  }, [level, items]);

  const drillDown = (item: any) => {
    const nl = NEXT_LEVEL[level];
    if (!nl) return;

    setPath((prev) => [...prev, { level, id: item.id, name: item.name || item.topic_name || item.title }]);
    setLevel(nl);
    setSearch("");
    setError(null);
  };

  const navigateTo = (targetPath: PathNode[], targetLevel: LevelType) => {
    setPath(targetPath);
    setLevel(targetLevel);
    setSearch("");
    setError(null);
  };

  const goBack = () => {
    if (path.length === 0) return;
    const newPath = [...path];
    newPath.pop();
    setPath(newPath);
    // The level after popping is the CHILD of the last remaining node —
    // not the level of that node itself.
    setLevel(levelForPath(newPath));
    setSearch("");
    setError(null);
  };

  const retry = () => {
    // Invalidate the module-level cache so a retry re-fetches from the backend.
    if (level === "department") cachedDepartments = null;
    fetchItems(level, currentParentId, 1);
  };

  const openCreate = () => {
    if (level === "department") {
      toast.error("Departments can only be created from Academic Structure page");
      return;
    }
    const defaults: Record<string, any> = {};
    if (level === "course" && currentParentId) defaults.department_ids = [currentParentId];
    if (level === "chapter" && currentParentId) defaults.course_id = currentParentId;
    if (level === "topic" && currentParentId) defaults.chapter_id = currentParentId;
    if (level === "subtopic" && currentParentId) defaults.topic_id = currentParentId;
    setForm(defaults);
    setDialog({ open: true, mode: "create", level, parentId: currentParentId, parentName });
  };

  const openEdit = (item: any) => {
    setForm({ ...item });
    setDialog({ open: true, mode: "edit", level, item });
  };

  const handleSave = async () => {
    try {
      const isEdit = dialog.mode === "edit" && dialog.item;
      switch (level) {
        case "course": {
          // Send only validated fields: extra keys from the list row (departments,
          // counts) are not part of the course validation rules.
          const baseCourse = {
            name: form.name,
            ...(form.code != null ? { code: form.code } : {}),
            ...(form.credit_hours != null && form.credit_hours !== "" ? { credit_hours: Number(form.credit_hours) } : {}),
            description: form.description || null,
            is_active: form.is_active !== false,
          };
          if (isEdit) {
            await courseApi.update(dialog.item.id, baseCourse);
            toast.success("Course updated");
          } else {
            await courseApi.create({ ...baseCourse, department_id: Number(currentParentId) });
            toast.success("Course created");
          }
          break;
        }
        case "chapter": {
          const chapterData = {
            name: form.name,
            ...(form.order_index != null && form.order_index !== "" ? { order_index: Number(form.order_index) } : {}),
            description: form.description || null,
            ...(form.is_active != null ? { is_active: form.is_active !== false } : {}),
          };
          if (isEdit) {
            await chapterApi.update(dialog.item.id, chapterData);
            toast.success("Chapter updated");
          } else {
            await chapterApi.create({ ...chapterData, course_id: Number(currentParentId) });
            toast.success("Chapter created");
          }
          break;
        }
        case "topic": {
          // The backend validates `name` (required) and then stores it in the
          // topic_name column. Sending only `topic_name` fails with HTTP 422
          // "The name field is required"; updates also read `name`.
          const topicData = {
            name: form.name || form.topic_name,
            description: form.description || null,
            ...(isEdit ? {} : { chapter_id: Number(currentParentId) }),
          };
          if (isEdit) {
            await topicApi.update(dialog.item.id, topicData);
            toast.success("Topic updated");
          } else {
            await topicApi.create(topicData);
            toast.success("Topic created");
          }
          break;
        }
        case "subtopic": {
          // Same as topics: the backend requires `name` for create and update
          // and stores the text in `description`.
          const subData = {
            name: form.name || form.title,
            description: form.description ?? form.content ?? null,
            ...(isEdit ? {} : { topic_id: Number(currentParentId) }),
          };
          if (isEdit) {
            await subtopicApi.update(dialog.item.id, subData);
            toast.success("Subtopic updated");
          } else {
            await subtopicApi.create(subData);
            toast.success("Subtopic created");
          }
          break;
        }
      }
      setDialog({ open: false, mode: "create", level: "department" });
      fetchItems(level, currentParentId, 1);
    } catch (err: any) {
      toast.error(err?.message || "Failed to save");
    }
  };

  const handleDelete = async (item: any) => {
    if (!confirm(`Delete this ${level}? This cannot be undone.`)) return;
    try {
      switch (level) {
        case "course":
          await courseApi.delete(item.id);
          break;
        case "chapter": {
          // The backend deletes only the chapter row, which leaves its topics
          // and sub-topics active. Remove them first so nothing stays live.
          const topicsRes: any = await topicApi.getByChapter(item.id);
          const chapterTopics: any[] = Array.isArray(topicsRes) ? topicsRes : topicsRes?.data || [];
          for (const topic of chapterTopics) {
            const subsRes: any = await subtopicApi.getByTopic(topic.id);
            const topicSubs: any[] = Array.isArray(subsRes) ? subsRes : subsRes?.data || [];
            for (const sub of topicSubs) {
              await subtopicApi.delete(sub.id);
            }
            await topicApi.delete(topic.id);
          }
          await chapterApi.delete(item.id);
          break;
        }
        case "topic": {
          // The backend deletes only the topic row, so remove its sub-topics
          // first, the same way the chapter delete does.
          const subsRes: any = await subtopicApi.getByTopic(item.id);
          const topicSubs: any[] = Array.isArray(subsRes) ? subsRes : subsRes?.data || [];
          for (const sub of topicSubs) {
            await subtopicApi.delete(sub.id);
          }
          await topicApi.delete(item.id);
          break;
        }
        case "subtopic":
          await subtopicApi.delete(item.id);
          break;
      }
      toast.success(`${LEVEL_META[level].label} deleted`);
      fetchItems(level, currentParentId, 1);
    } catch (err: any) {
      toast.error("Failed to delete");
    }
  };

  const meta = LEVEL_META[level];
  const currentLevelIndex = LEVEL_ORDER.indexOf(level);
  const canAdd = level !== "department";
  const canDrill = level !== "subtopic";

  // ─── Filtering & Pagination ──────────────────────────

  // Departments with courses first (leaning on courses_count / total_courses
  // from the payload or the backfilled deptCourseCounts), then alphabetically.
  const sortedItems = useMemo(() => {
    if (level !== "department") return items;
    const hasCourses = (d: any) => {
      const c = courseCountOf(d);
      return typeof c === "number" && c > 0;
    };
    return [...items].sort((a: any, b: any) => {
      const ac = hasCourses(a) ? 1 : 0;
      const bc = hasCourses(b) ? 1 : 0;
      if (ac !== bc) return bc - ac;
      return String(a.name || "").localeCompare(String(b.name || ""));
    });
  }, [items, level, courseCountOf]);

  const filteredItems = useMemo(() => {
    let list = sortedItems;
    if (level === "department" && activeCategoryId !== null) {
      // The backend links departments to exam categories via exam_category_id
      // (category_id is a deprecated alias some payloads still carry).
      list = sortedItems.filter((d: any) => (d.exam_category_id ?? d.category_id) === activeCategoryId);
    }
    if (!search) return list;
    const s = search.toLowerCase();
    return list.filter((item) => {
      const name = (item.name || item.topic_name || item.title || "").toLowerCase();
      const code = (item.code || "").toLowerCase();
      return name.includes(s) || code.includes(s);
    });
  }, [sortedItems, search, activeCategoryId, level]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / ITEMS_PER_PAGE));
  const safeClientPage = Math.min(clientPage, totalPages);
  const paginatedItems = filteredItems.slice(
    (safeClientPage - 1) * ITEMS_PER_PAGE,
    safeClientPage * ITEMS_PER_PAGE
  );

  // ─── Pagination window ───────────────────────────────

  const pagesToShow = useMemo(() => {
    const maxVisible = 5;
    const start = Math.max(1, Math.min(safeClientPage - 2, totalPages - maxVisible + 1));
    return Array.from({ length: Math.min(maxVisible, totalPages) }, (_, i) => start + i);
  }, [safeClientPage, totalPages]);

  const countLabel = !loading
    ? `${filteredItems.length} ${filteredItems.length === 1 ? "item" : "items"}${total > 0 && !search && total !== filteredItems.length ? ` of ${total}` : ""}`
    : "";

  // ─── Table columns & rows (per level) ─────────────────

  const tableColumns = useMemo(() => {
    switch (level) {
      case "department":
        return [
          { header: "Department", headClassName: "min-w-[240px]" },
          { header: "Description", headClassName: "hidden lg:table-cell min-w-[200px]" },
          { header: "Courses", headClassName: "whitespace-nowrap" },
          { header: "Status", headClassName: "whitespace-nowrap" },
          { header: "Actions", headClassName: "text-right pr-6 whitespace-nowrap" },
        ];
      case "course":
        return [
          { header: "Course", headClassName: "" },
          { header: "Status", headClassName: "" },
          { header: "Credit Hours", headClassName: "hidden md:table-cell" },
          { header: "Chapters", headClassName: "hidden sm:table-cell" },
          { header: "Actions", headClassName: "text-right pr-6" },
        ];
      case "chapter":
        return [
          { header: "#", headClassName: "w-12" },
          { header: "Chapter", headClassName: "" },
          { header: "Order", headClassName: "hidden sm:table-cell" },
          { header: "Description", headClassName: "hidden lg:table-cell" },
          { header: "Actions", headClassName: "text-right pr-6" },
        ];
      case "topic":
        return [
          { header: "#", headClassName: "w-12" },
          { header: "Topic", headClassName: "" },
          { header: "Difficulty", headClassName: "hidden sm:table-cell" },
          { header: "Description", headClassName: "hidden lg:table-cell" },
          { header: "Actions", headClassName: "text-right pr-6" },
        ];
      case "subtopic":
        return [
          { header: "#", headClassName: "w-12" },
          { header: "Subtopic", headClassName: "" },
          { header: "Content", headClassName: "hidden lg:table-cell" },
          { header: "Actions", headClassName: "text-right pr-6" },
        ];
    }
    return [];
  }, [level]);

  const renderRowCells = (item: any, idx: number): React.ReactNode => {
    const rank = (safeClientPage - 1) * ITEMS_PER_PAGE + idx + 1;
    const name = item.name || item.topic_name || item.title || "";
    const description = item.description || item.content || "";

    const nameTile = (
      <div className={cn("h-9 w-9 rounded-lg flex items-center justify-center shrink-0", LEVEL_ACCENTS[level])}>
        <meta.icon className="h-4 w-4" />
      </div>
    );

    const actions = (
      <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => openEdit(item)}
          className="h-8 w-8 rounded-lg text-[#A8A29E] hover:text-amber-600 hover:bg-amber-50"
        >
          <Edit3 className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => handleDelete(item)}
          className="h-8 w-8 rounded-lg text-[#A8A29E] hover:text-red-500 hover:bg-red-50"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>
    );

    switch (level) {
      case "department": {
        const knownCount = courseCountOf(item);
        const hasKnownCount = typeof knownCount === "number";
        const desc = item.description || item.department_description || "Academic department";
        return (
          <>
            <TableCell className="align-top py-4">
              <div className="flex items-start gap-3 min-w-0">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F4F2FC] text-[#594fb6]">
                  <Building2 className="h-4 w-4" />
                </div>
                <p className="text-sm font-semibold leading-snug text-[#1B1A22] break-words [overflow-wrap:anywhere]">{item.name}</p>
              </div>
            </TableCell>
            <TableCell className="hidden lg:table-cell align-top py-4">
              <p className="line-clamp-2 max-w-[320px] text-sm leading-relaxed text-[#6E6D78]">{desc}</p>
            </TableCell>
            <TableCell className="whitespace-nowrap py-4 align-top">
              {hasKnownCount && knownCount > 0 && (
                <StatBadge icon={BookOpen} label="courses" value={knownCount} color="blue" />
              )}
              {hasKnownCount && knownCount === 0 && (
                <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600">
                  <AlertTriangle className="h-3 w-3" />
                  No courses
                </span>
              )}
              {!hasKnownCount && <span className="text-xs text-[#D6D3D1]">—</span>}
            </TableCell>
            <TableCell className="whitespace-nowrap py-4 align-top">
              {item.is_active !== false ? (
                <StatBadge icon={CheckCircle2} label="active" value="" color="emerald" />
              ) : (
                <span className="text-xs text-[#A8A29E]">Inactive</span>
              )}
            </TableCell>
            <TableCell className="py-4 pr-6 text-right align-top">
              <div className="flex flex-nowrap items-center justify-end gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  title={`Download template for ${item.name}`}
                  className="h-8 shrink-0 whitespace-nowrap rounded-lg bg-white px-2.5 text-xs font-medium text-[#4B4A56] hover:border-[#594fb6] hover:bg-[#F4F2FC] hover:text-[#594fb6]"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDownloadTemplate(item);
                  }}
                >
                  <Download className="mr-1.5 h-3.5 w-3.5" />
                  Template
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  title={`Import courses into ${item.name}`}
                  className="h-8 shrink-0 whitespace-nowrap rounded-lg bg-white px-2.5 text-xs font-medium text-[#4B4A56] hover:border-[#594fb6] hover:bg-[#F4F2FC] hover:text-[#594fb6]"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenDepartmentImport(item);
                  }}
                >
                  <Upload className="mr-1.5 h-3.5 w-3.5" />
                  Import
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  title={`Export courses from ${item.name}`}
                  className="h-8 shrink-0 whitespace-nowrap rounded-lg bg-white px-2.5 text-xs font-medium text-[#4B4A56] hover:border-[#594fb6] hover:bg-[#F4F2FC] hover:text-[#594fb6]"
                  disabled={exportingDeptId === item.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleExportDepartment(item);
                  }}
                >
                  {exportingDeptId === item.id ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  {exportingDeptId === item.id ? "Exporting..." : "Export"}
                </Button>
                <ChevronRight className="ml-1 h-4 w-4 shrink-0 text-[#B9BBC6]" />
              </div>
            </TableCell>
          </>
        );
      }
      case "course": {
        const status = item.is_active === false ? "inactive" : "active";
        return (
          <>
            <TableCell>
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                  <BookOpen className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-sm text-census-ink truncate">{item.name}</p>
                  {item.code && (
                    <p className="text-xs font-mono text-[#A8A29E] mt-0.5">{item.code}</p>
                  )}
                </div>
              </div>
            </TableCell>
            <TableCell>
              <span className={cn(
                "rounded-md border px-1.5 py-0.5 text-[10px] font-semibold",
                COURSE_STATUS_STYLES[status] || COURSE_STATUS_STYLES.active
              )}>
                {status === "active" ? "Active" : "Inactive"}
              </span>
            </TableCell>
            <TableCell className="hidden md:table-cell">
              {item.credit_hours != null ? (
                <StatBadge icon={Clock} label="hrs" value={item.credit_hours} color="purple" />
              ) : (
                <span className="text-xs text-[#D6D3D1]">—</span>
              )}
            </TableCell>
            <TableCell className="hidden sm:table-cell">
              {item.chapters_count > 0 ? (
                <StatBadge icon={FileText} label="chapters" value={item.chapters_count} color="blue" />
              ) : (
                <span className="text-xs text-[#D6D3D1]">—</span>
              )}
            </TableCell>
            <TableCell className="text-right pr-6">
              <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                <Button
                  variant="outline"
                  size="sm"
                  title={`Import chapters, topics and subtopics into ${item.name}`}
                  className="h-8 shrink-0 whitespace-nowrap rounded-lg bg-white px-2 text-xs font-medium text-[#4B4A56] hover:border-[#594fb6] hover:bg-[#F4F2FC] hover:text-[#594fb6]"
                  onClick={() => handleOpenCourseImport(item)}
                >
                  <Upload className="mr-1 h-3.5 w-3.5" />
                  Import
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  title={`Export full JSON for ${item.name}`}
                  disabled={exportingCourseId === item.id}
                  className="h-8 shrink-0 whitespace-nowrap rounded-lg bg-white px-2 text-xs font-medium text-[#4B4A56] hover:border-[#594fb6] hover:bg-[#F4F2FC] hover:text-[#594fb6]"
                  onClick={() => handleExportCourse(item)}
                >
                  {exportingCourseId === item.id ? (
                    <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="mr-1 h-3.5 w-3.5" />
                  )}
                  {exportingCourseId === item.id ? "Exporting..." : "Export"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  title={`Download chapters template for ${item.name}`}
                  className="h-8 shrink-0 whitespace-nowrap rounded-lg bg-white px-2 text-xs font-medium text-[#4B4A56] hover:border-[#594fb6] hover:bg-[#F4F2FC] hover:text-[#594fb6]"
                  onClick={() => handleDownloadCourseTemplate(item)}
                >
                  <Download className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => openEdit(item)}
                  className="h-8 w-8 rounded-lg text-[#A8A29E] hover:text-amber-600 hover:bg-amber-50"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDelete(item)}
                  className="h-8 w-8 rounded-lg text-[#A8A29E] hover:text-red-500 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </TableCell>
          </>
        );
      }
      case "chapter": {
        return (
          <>
            <TableCell className="w-12">
              <span className="text-xs font-bold text-[#A8A29E] tabular-nums">{rank}</span>
            </TableCell>
            <TableCell>
              <div className="flex items-center gap-3 min-w-0">
                {nameTile}
                <span className="font-bold text-sm text-census-ink truncate">{name}</span>
              </div>
            </TableCell>
            <TableCell className="hidden sm:table-cell">
              {item.order_index != null ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-stone-200/60 px-1.5 py-0.5 text-[10px] font-bold text-[#57534E]">
                  <Hash className="h-2.5 w-2.5" />
                  Order {item.order_index}
                </span>
              ) : (
                <span className="text-xs text-[#D6D3D1]">—</span>
              )}
            </TableCell>
            <TableCell className="hidden lg:table-cell max-w-[320px]">
              {description ? (
                <p className="text-sm text-[#78716C] truncate">{description}</p>
              ) : (
                <span className="text-xs text-[#D6D3D1]">—</span>
              )}
            </TableCell>
            <TableCell className="text-right pr-6">{actions}</TableCell>
          </>
        );
      }
      case "topic": {
        const difficulty = item.difficulty || item.difficulty_level;
        return (
          <>
            <TableCell className="w-12">
              <span className="text-xs font-bold text-[#A8A29E] tabular-nums">{rank}</span>
            </TableCell>
            <TableCell>
              <div className="flex items-center gap-3 min-w-0">
                {nameTile}
                <span className="font-bold text-sm text-census-ink truncate">{name}</span>
              </div>
            </TableCell>
            <TableCell className="hidden sm:table-cell">
              {difficulty ? (
                <span className={cn(
                  "rounded-md px-1.5 py-0.5 text-[10px] font-semibold",
                  difficulty === "easy" || difficulty === "beginner"
                    ? "bg-emerald-50 text-emerald-700"
                    : difficulty === "medium" || difficulty === "intermediate"
                    ? "bg-amber-50 text-amber-700"
                    : "bg-rose-50 text-rose-700"
                )}>
                  {difficulty}
                </span>
              ) : (
                <span className="text-xs text-[#D6D3D1]">—</span>
              )}
            </TableCell>
            <TableCell className="hidden lg:table-cell max-w-[320px]">
              {description ? (
                <p className="text-sm text-[#78716C] truncate">{description}</p>
              ) : (
                <span className="text-xs text-[#D6D3D1]">—</span>
              )}
            </TableCell>
            <TableCell className="text-right pr-6">{actions}</TableCell>
          </>
        );
      }
      case "subtopic": {
        return (
          <>
            <TableCell className="w-12">
              <span className="text-xs font-bold text-[#A8A29E] tabular-nums">{rank}</span>
            </TableCell>
            <TableCell>
              <div className="flex items-center gap-3 min-w-0">
                {nameTile}
                <span className="font-bold text-sm text-census-ink truncate">{name}</span>
              </div>
            </TableCell>
            <TableCell className="hidden lg:table-cell max-w-[360px]">
              {description ? (
                <p className="text-sm text-[#78716C] truncate">{description}</p>
              ) : (
                <span className="text-xs text-[#D6D3D1]">—</span>
              )}
            </TableCell>
            <TableCell className="text-right pr-6">{actions}</TableCell>
          </>
        );
      }
      default:
        return null;
    }
  };

  // ─── Render ───────────────────────────────────────────

  return (
    <div className="pb-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* ─── Main Curriculum Browser ─────────────────── */}
        {canBrowse && (
          <>

            {/* ── Back button (deeper than root) ───────── */}
            {path.length > 0 && (
              <div className="mt-6">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={goBack}
                  className="h-8 px-2.5 rounded-lg text-xs font-bold text-[#78716C] hover:text-census-ink hover:bg-stone-200/60"
                >
                  <ArrowLeft className="h-3.5 w-3.5 mr-1" />
                  Back to {LEVEL_META[levelForPath(path.slice(0, path.length - 1))].plural}
                </Button>
              </div>
            )}

            {/* ── Hero header ──────────────────────────── */}
            <div className="cms-hero mt-4 p-6 sm:p-8">

              <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10">
                    <meta.icon className="h-6 w-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h1 className="font-display text-[28px] sm:text-[32px] font-semibold leading-none tracking-[-0.03em] text-[#F7F6F1]">{meta.plural}</h1>
                      {countLabel && (
                        <span className="rounded-md bg-[#D99A1E] px-2 py-1 font-mono text-[11px] font-medium text-[#14122B] tabular-nums whitespace-nowrap">
                          {countLabel}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 truncate text-sm text-white/55">
                      {path.length > 0 ? `Showing ${meta.plural.toLowerCase()} under "${parentName}"` : meta.description}
                    </p>
                  </div>
                </div>

              <div className="flex items-center gap-3 flex-wrap">

                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/50 pointer-events-none" />
                    <Input
                      placeholder={`Search ${meta.plural.toLowerCase()}...`}
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="pl-9 h-10 w-56 lg:w-64 rounded-lg bg-white/[0.07] border-white/15 text-white placeholder:text-white/40 focus-visible:ring-white/25 focus-visible:border-white/30"
                    />
                    {search && (
                      <button
                        onClick={() => setSearch("")}
                        className="absolute right-2 top-1/2 -translate-y-1/2 h-6 w-6 rounded-md hover:bg-white/15 flex items-center justify-center text-white/60"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  {canAdd && (
                    <Button
                      onClick={openCreate}
                      className="h-10 rounded-lg bg-[#D99A1E] text-[#14122B] hover:bg-[#C48A18] font-semibold text-sm border-0"
                    >
                      <Plus className="mr-1.5 h-4 w-4" />
                      Add {meta.label}
                    </Button>
                  )}
                </div>
              </div>
            </div>


            {/* ── Hierarchy rail (Department → … → Subtopic) ── */}
            <div className="cms-panel mt-4 overflow-x-auto px-4 py-3">
              <div className="flex items-center gap-1 min-w-max">
                {LEVEL_ORDER.map((lvl, i) => {
                  const reached = i <= currentLevelIndex;
                  const isCurrent = i === currentLevelIndex;
                  const LevelIcon = LEVEL_META[lvl].icon;
                  return (
                    <React.Fragment key={lvl}>
                      {i > 0 && <ChevronRight className="h-4 w-4 text-[#D6D3D1] shrink-0 mx-0.5" />}
                      <button
                        disabled={!reached}
                        onClick={() => reached && !isCurrent && navigateTo(path.slice(0, i), lvl)}
                        title={reached && !isCurrent ? `Jump to ${LEVEL_META[lvl].plural}` : LEVEL_META[lvl].plural}
                        className={cn(
                          "flex items-center gap-2 px-3 py-1.5 rounded-xl text-sm font-semibold transition-all whitespace-nowrap",
                          isCurrent
                            ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                            : reached
                            ? "text-[#57534E] hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
                            : "text-[#D6D3D1] cursor-not-allowed"
                        )}
                      >
                        <LevelIcon className="h-4 w-4" />
                        {LEVEL_META[lvl].plural}
                        {reached && !isCurrent && (
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        )}
                      </button>
                    </React.Fragment>
                  );
                })}
              </div>
            </div>



            {/* ── Quick stats (department level) ── */}
            {level === "department" && !loading && !error && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
                {[
                  { label: "Departments", value: filteredItems.length, icon: Building2, color: "text-violet-600", bg: "bg-violet-50" },
                  { label: "With courses", value: filteredItems.filter((d: any) => (courseCountOf(d) ?? 0) > 0).length, icon: BookOpen, color: "text-blue-600", bg: "bg-blue-50" },
                  { label: "Total courses", value: filteredItems.reduce((acc: number, d: any) => acc + (courseCountOf(d) ?? 0), 0), icon: Layers, color: "text-emerald-600", bg: "bg-emerald-50" },
                  { label: "Exam categories", value: examCategories.length, icon: Tag, color: "text-amber-600", bg: "bg-amber-50" },
                ].map((s) => (
                  <div key={s.label} className="cms-kpi p-4 flex items-center gap-3">
                    <div className={cn("h-9 w-9 rounded-lg flex items-center justify-center shrink-0", s.bg)}>
                      <s.icon className={cn("h-4 w-4", s.color)} />
                    </div>
                    <div>
                      <p className="font-display text-xl font-semibold text-[#1B1A22] tabular-nums leading-none">{s.value}</p>
                      <p className="text-[11px] font-medium text-[#6E6D78] mt-1">{s.label}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* ── Exam Category tabs (department level) ── */}
            {level === "department" && examCategories.length > 0 && (
              <div className="mt-4 px-4 py-3 bg-white/80 backdrop-blur rounded-2xl border border-stone-200/70 shadow-sm flex items-center gap-2 overflow-x-auto ring-1 ring-stone-100">
                <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#A8A29E] pr-1 shrink-0">
                  <Tag className="h-3.5 w-3.5" />
                  Exam Category
                </span>
                <button
                  onClick={() => setActiveCategoryId(null)}
                  className={cn(
                    "shrink-0 rounded-xl px-3.5 py-1.5 text-sm font-semibold transition-all whitespace-nowrap",
                    activeCategoryId === null
                      ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/25"
                      : "bg-white border border-stone-200 text-[#57534E] hover:border-indigo-300 hover:text-indigo-700"
                  )}
                >
                  All Departments
                </button>
                {examCategories.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setActiveCategoryId(c.id)}
                    className={cn(
                      "shrink-0 rounded-xl px-3.5 py-1.5 text-sm font-semibold transition-all whitespace-nowrap",
                      activeCategoryId === c.id
                        ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/25"
                        : "bg-white border border-stone-200 text-[#57534E] hover:border-indigo-300 hover:text-indigo-700"
                    )}
                  >
                    {c.name || c.category_name || `Category #${c.id}`}
                  </button>
                ))}
              </div>
            )}

            {/* ── Error panel ───────────────────────────── */}
            {error && !loading && (
              <div className="mt-5 rounded-2xl border border-red-200 bg-red-50/70 p-6 ring-1 ring-red-100">
                <div className="flex items-start gap-4">
                  <div className="h-11 w-11 rounded-xl bg-red-100 flex items-center justify-center shrink-0">
                    <AlertTriangle className="h-5 w-5 text-red-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-red-800">Couldn't load {meta.plural.toLowerCase()}</h3>
                    <p className="text-sm text-red-600/90 mt-1 break-words">{error}</p>
                    <Button
                      onClick={retry}
                      className="mt-4 h-9 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
                    >
                      <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                      Try again
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* ── Content ──────────────────────────────── */}

            {!error && (loading ? (
              <SkeletonTable rows={6} />
            ) : filteredItems.length === 0 ? (
              /* ── Empty State ────────────────────────── */
              <div className="flex flex-col items-center justify-center py-24 bg-white rounded-3xl border border-stone-200/70 shadow-md mt-5 ring-1 ring-stone-100">
                <div className="h-20 w-20 rounded-2xl bg-stone-100/60 flex items-center justify-center mb-5">
                  <meta.icon className="h-10 w-10 text-[#D6D3D1]" />
                </div>
                <h3 className="text-lg font-bold text-[#44403C] mb-1">
                  {search ? "No results found" : `No ${meta.plural.toLowerCase()} yet`}
                </h3>
                <p className="text-sm text-[#A8A29E] mb-6 max-w-sm text-center">
                  {search
                    ? `No ${meta.plural.toLowerCase()} match "${search}". Try a different search term.`
                    : level === "department"
                    ? "Departments are managed from the Academic Structure page, so there's nothing to create here. Browse or edit the courses they contain."
                    : canAdd
                    ? `Get started by creating the first ${meta.label.toLowerCase()} for this section.`
                    : `No ${meta.plural.toLowerCase()} are available in this section.`}
                </p>
                {!search && canAdd && (
                  <Button onClick={openCreate} className="rounded-xl bg-indigo-600 hover:bg-indigo-700 font-bold shadow-lg shadow-indigo-200/50">
                    <Plus className="mr-1.5 h-4 w-4" />
                    Create First {meta.label}
                  </Button>
                )}
                {search && (
                  <Button variant="outline" onClick={() => setSearch("")} className="rounded-xl font-bold">
                    <X className="mr-1.5 h-4 w-4" />
                    Clear Search
                  </Button>
                )}
              </div>
            ) : (
              /* ══════ TABULAR VIEW (all levels) ══════ */
              <div className="cms-panel mt-5 overflow-x-auto">
                <Table className={cn(level === "department" && "min-w-[980px]")}>
                  <TableHeader className="bg-[#FAFAF8]">
                    <TableRow className="border-b border-[#E0E1DA] hover:bg-transparent">
                      {tableColumns.map((col, i) => (
                        <TableHead
                          key={i}
                          className={cn(
                            "py-3 px-4 font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#6E6D78]",
                            col.headClassName
                          )}
                        >
                          {col.header}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedItems.map((item: any, idx: number) => (
                      <TableRow
                        key={item.id}
                        onClick={() => canDrill && drillDown(item)}
                        className={cn("border-b border-[#ECEDE7] transition-colors last:border-b-0", canDrill && "cursor-pointer hover:bg-[#FAFAF8]")}
                      >
                        {renderRowCells(item, idx)}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ))}

            {/* ── Pagination ───────────────────────────── */}
            {!error && filteredItems.length > ITEMS_PER_PAGE && (
              <div className="flex items-center justify-between mt-5 px-1">
                <p className="text-xs text-[#A8A29E] font-medium">
                  Showing {(safeClientPage - 1) * ITEMS_PER_PAGE + 1}–{Math.min(safeClientPage * ITEMS_PER_PAGE, filteredItems.length)} of{" "}
                  <span className="font-semibold text-[#78716C]">{filteredItems.length}</span>{" "}
                  {filteredItems.length === 1 ? meta.label.toLowerCase() : meta.plural.toLowerCase()}
                </p>

                <div className="flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setClientPage(Math.max(1, safeClientPage - 1))}
                    disabled={safeClientPage <= 1}
                    className="h-8 rounded-lg text-xs font-semibold border-stone-200"
                  >
                    <ChevronLeft className="h-3.5 w-3.5 mr-1" />
                    Previous
                  </Button>

                  {pagesToShow[0] > 1 && (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setClientPage(1)}
                        className="h-8 w-8 rounded-lg text-xs font-semibold border-stone-200 p-0"
                      >
                        1
                      </Button>
                      {pagesToShow[0] > 2 && (
                        <span className="text-xs text-[#D6D3D1] px-1">…</span>
                      )}
                    </>
                  )}

                  {pagesToShow.map((p) => (
                    <Button
                      key={p}
                      variant={p === safeClientPage ? "default" : "outline"}
                      size="sm"
                      onClick={() => setClientPage(p)}
                      className={cn(
                        "h-8 w-8 rounded-lg text-xs font-bold p-0",
                        p === safeClientPage
                          ? "bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-200"
                          : "border-stone-200 text-[#57534E] hover:bg-stone-100/60"
                      )}
                    >
                      {p}
                    </Button>
                  ))}

                  {pagesToShow[pagesToShow.length - 1] < totalPages && (
                    <>
                      {pagesToShow[pagesToShow.length - 1] < totalPages - 1 && (
                        <span className="text-xs text-[#D6D3D1] px-1">…</span>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setClientPage(totalPages)}
                        className="h-8 w-8 rounded-lg text-xs font-semibold border-stone-200 p-0"
                      >
                        {totalPages}
                      </Button>
                    </>
                  )}

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setClientPage(Math.min(totalPages, safeClientPage + 1))}
                    disabled={safeClientPage >= totalPages}
                    className="h-8 rounded-lg text-xs font-semibold border-stone-200"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5 ml-1" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <Dialog
        open={dialog.open}
        onOpenChange={(open) => !open && setDialog({ open: false, mode: "create", level: "department" })}
      >
        <DialogContent className="sm:max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-black flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-indigo-50 flex items-center justify-center">
                <meta.icon className="h-4 w-4 text-indigo-600" />
              </div>
              {dialog.mode === "create" ? `Create ${LEVEL_META[level].label}` : `Edit ${LEVEL_META[level].label}`}
            </DialogTitle>
            {parentName && (
              <p className="text-sm text-[#A8A29E] font-medium flex items-center gap-1.5">
                Under: <span className="font-bold text-[#57534E]">{parentName}</span>
              </p>
            )}
            <DialogDescription className="sr-only">
              {dialog.mode === "create" ? "Fill in the details to create a new item" : "Update the details of this item"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-2">
            {level === "course" && (
              <>
                <div className="space-y-1.5">
                  <Label className="font-bold text-xs text-[#44403C] uppercase tracking-wide">Course Name *</Label>
                  <Input
                    value={form.name || ""}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="h-11 rounded-xl border-stone-200 focus-visible:ring-indigo-400"
                    placeholder="e.g. Introduction to Computer Science"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="font-bold text-xs text-[#44403C] uppercase tracking-wide">Code</Label>
                    <Input
                      value={form.code || ""}
                      onChange={(e) => setForm({ ...form, code: e.target.value })}
                      className="h-11 rounded-xl border-stone-200 focus-visible:ring-indigo-400"
                      placeholder="e.g. CS101"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="font-bold text-xs text-[#44403C] uppercase tracking-wide">Credit Hours</Label>
                    <Input
                      type="number"
                      value={form.credit_hours || ""}
                      onChange={(e) => setForm({ ...form, credit_hours: Number(e.target.value) })}
                      className="h-11 rounded-xl border-stone-200 focus-visible:ring-indigo-400"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="font-bold text-xs text-[#44403C] uppercase tracking-wide">Description</Label>
                  <Textarea
                    value={form.description || ""}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="rounded-xl border-stone-200 resize-none focus-visible:ring-indigo-400"
                    rows={3}
                  />
                </div>
              </>
            )}
            {level === "chapter" && (
              <>
                <div className="space-y-1.5">
                  <Label className="font-bold text-xs text-[#44403C] uppercase tracking-wide">Chapter Name *</Label>
                  <Input
                    value={form.name || ""}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="h-11 rounded-xl border-stone-200 focus-visible:ring-indigo-400"
                    placeholder="e.g. Data Types & Variables"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="font-bold text-xs text-[#44403C] uppercase tracking-wide">Order Index</Label>
                  <Input
                    type="number"
                    value={form.order_index ?? ""}
                    onChange={(e) => setForm({ ...form, order_index: Number(e.target.value) })}
                    className="h-11 rounded-xl border-stone-200 focus-visible:ring-indigo-400"
                    placeholder="0"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="font-bold text-xs text-[#44403C] uppercase tracking-wide">Description</Label>
                  <Textarea
                    value={form.description || ""}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="rounded-xl border-stone-200 resize-none focus-visible:ring-indigo-400"
                    rows={3}
                  />
                </div>
              </>
            )}
            {level === "topic" && (
              <>
                <div className="space-y-1.5">
                  <Label className="font-bold text-xs text-[#44403C] uppercase tracking-wide">Topic Name *</Label>
                  <Input
                    value={form.name || form.topic_name || ""}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="h-11 rounded-xl border-stone-200 focus-visible:ring-indigo-400"
                    placeholder="e.g. Primitive Data Types"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="font-bold text-xs text-[#44403C] uppercase tracking-wide">Description</Label>
                  <Textarea
                    value={form.description || ""}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="rounded-xl border-stone-200 resize-none focus-visible:ring-indigo-400"
                    rows={3}
                  />
                </div>
              </>
            )}
            {level === "subtopic" && (
              <>
                <div className="space-y-1.5">
                  <Label className="font-bold text-xs text-[#44403C] uppercase tracking-wide">Subtopic Title *</Label>
                  <Input
                    value={form.title || form.name || ""}
                    onChange={(e) => setForm({ ...form, name: e.target.value, title: e.target.value })}
                    className="h-11 rounded-xl border-stone-200 focus-visible:ring-indigo-400"
                    placeholder="e.g. Integer Types in Java"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="font-bold text-xs text-[#44403C] uppercase tracking-wide">Content</Label>
                  <Textarea
                    value={form.content ?? form.description ?? ""}
                    onChange={(e) => setForm({ ...form, content: e.target.value, description: e.target.value })}
                    className="rounded-xl border-stone-200 resize-none focus-visible:ring-indigo-400"
                    rows={4}
                  />
                </div>
              </>
            )}
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setDialog({ open: false, mode: "create", level: "department" })}
              className="rounded-xl font-bold border-stone-200"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-700 font-bold shadow-lg shadow-indigo-200/50"
            >
              <Sparkles className="mr-1.5 h-4 w-4" />
              {dialog.mode === "create" ? "Create" : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Department Import Dialog ────────────────────────── */}
      <Dialog open={importDialogOpen} onOpenChange={setImportDialogOpen}>
        <DialogContent className="w-[95vw] sm:max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle className="text-lg sm:text-xl font-black flex items-start sm:items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-indigo-50 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                <Upload className="h-4 w-4 text-indigo-600" />
              </div>
              <span className="min-w-0 flex-1 break-words">
                {importCourse
                  ? `Import Chapters — ${importCourse.name || "Course"}`
                  : `Import Curriculum — ${importDept?.name || "Department"}`}
              </span>
            </DialogTitle>
            <DialogDescription className="text-xs sm:text-sm text-stone-500 break-words mt-1">
              {importCourse
                ? `Upload a JSON file with chapters, topics and subtopics to add to ${importCourse.name || "this course"}. Existing chapters are kept.`
                : `Upload a JSON curriculum file to import courses, chapters, and topics directly into ${importDept?.name || "this department"}.`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-medium text-stone-500">
                {importCourse ? "Need a chapters template for this course?" : `Need a template for ${importDept?.name || "this department"}?`}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs font-bold gap-1 text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50"
                onClick={() => (importCourse ? handleDownloadCourseTemplate(importCourse) : handleDownloadTemplate(importDept))}
              >
                <Download className="h-3 w-3" />
                Download Template JSON
              </Button>
            </div>

            {/* File drop area */}
            <div
              onClick={() => importFileInputRef.current?.click()}
              className="cursor-pointer rounded-2xl border-2 border-dashed border-stone-200 bg-stone-50/60 p-4 sm:p-6 text-center hover:border-indigo-400 hover:bg-indigo-50/30 transition"
            >
              <input
                ref={importFileInputRef}
                type="file"
                accept=".json,application/json"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImportFileChange(f);
                }}
              />
              <div className="flex flex-col items-center gap-2">
                <div className="h-10 w-10 rounded-xl bg-white border border-stone-200 flex items-center justify-center shadow-sm shrink-0">
                  {importValidating ? (
                    <Loader2 className="h-5 w-5 text-indigo-600 animate-spin" />
                  ) : (
                    <FileJson className="h-5 w-5 text-indigo-600" />
                  )}
                </div>
                <p className="text-xs sm:text-sm font-bold text-census-ink break-all max-w-full px-2">
                  {importFile ? importFile.name : "Click to select a JSON curriculum file"}
                </p>
                <p className="text-xs text-[#A8A29E]">
                  {importCourse
                    ? "Accepts a chapters list, a course entry, or an exported ofijan-curriculum-*.json file"
                    : "Accepts exported ofijan-curriculum-*.json files"}
                </p>
              </div>
            </div>

            {/* Validation Preview */}
            {importReport && (
              <div className="rounded-xl border border-stone-200 bg-white p-3 sm:p-4 space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  <div className="rounded-lg bg-indigo-50/60 p-2">
                    <p className="text-[10px] font-bold text-[#A8A29E] uppercase">Courses</p>
                    <p className="text-lg font-black text-indigo-700">{importReport.totals.courses}</p>
                  </div>
                  <div className="rounded-lg bg-blue-50/60 p-2">
                    <p className="text-[10px] font-bold text-[#A8A29E] uppercase">Chapters</p>
                    <p className="text-lg font-black text-blue-700">{importReport.totals.chapters}</p>
                  </div>
                  <div className="rounded-lg bg-emerald-50/60 p-2">
                    <p className="text-[10px] font-bold text-[#A8A29E] uppercase">Topics</p>
                    <p className="text-lg font-black text-emerald-700">{importReport.totals.topics}</p>
                  </div>
                  <div className="rounded-lg bg-amber-50/60 p-2">
                    <p className="text-[10px] font-bold text-[#A8A29E] uppercase">Subtopics</p>
                    <p className="text-lg font-black text-amber-700">{importReport.totals.subtopics}</p>
                  </div>
                </div>

                {importReport.errors.length > 0 && (
                  <div className="rounded-lg bg-rose-50 p-2.5 text-xs text-rose-700 font-medium break-words">
                    ⚠️ {importReport.errors.length} validation error(s) found.
                  </div>
                )}

                {/* Strategy selector */}
                <div className="space-y-1.5 pt-1">
                  <Label className="text-xs font-bold text-[#57534E]">Import Strategy</Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(
                      [
                        { id: "create_only", title: "Create Missing Only" },
                        { id: "update", title: "Update Existing" },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setImportStrategy(st.id)}
                        className={cn(
                          "rounded-lg border px-2.5 py-2 text-xs font-bold text-center transition break-words",
                          importStrategy === st.id
                            ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                            : "border-stone-200 bg-white text-[#78716C] hover:border-stone-300"
                        )}
                      >
                        {st.title}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="flex-col-reverse sm:flex-row gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setImportDialogOpen(false)}
              className="rounded-xl font-bold border-stone-200 w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              onClick={handleConfirmDepartmentImport}
              disabled={!importDoc || importValidating || importSubmitting}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-700 font-bold shadow-lg shadow-indigo-200/50 w-full sm:w-auto"
            >
              {importSubmitting ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Upload className="mr-1.5 h-4 w-4" />
              )}
              {importSubmitting ? "Importing..." : `Import into ${importCourse?.name || importDept?.name || "Department"}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
