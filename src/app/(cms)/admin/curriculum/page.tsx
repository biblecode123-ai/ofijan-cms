"use client";

import React, { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { departmentApi, courseApi, chapterApi, topicApi, subtopicApi, categoryApi } from "@/lib/api";
import type { ExamCategory } from "@/lib/api";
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
import { SectionHeader } from "@/components/admin/section-header";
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
  Globe,
  Library,
  Hash,
  Clock,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Check,
  Sparkles,
  Tag,
  X,
} from "lucide-react";

// ─── Constants ──────────────────────────────────────────

const GRADES_NEEDING_REGION = ["Grade 6", "Grade 7", "Grade 8"];

const REGIONS = [
  "Addis Ababa",
  "Afar",
  "Amhara",
  "Benishangul-Gumuz",
  "Central Ethiopia",
  "Dire Dawa",
  "Gambela",
  "Harari",
  "Oromia",
  "Sidama",
  "South Ethiopia",
  "South West Ethiopia",
  "Tigray",
];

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
  (parentId: number, page: number, region?: string) => Promise<{ items: any[]; total: number }>
> = {
  department: async () => {
    if (cachedDepartments) return { items: cachedDepartments, total: cachedDepartments.length };
    const res = await departmentApi.getAll();
    const items = Array.isArray(res) ? res : [];
    cachedDepartments = items;
    return { items, total: items.length };
  },
  course: async (parentId, page, region) => {
    const res = await courseApi.getAll({ department_id: parentId, per_page: 20, region });
    const data = res?.data || res || [];
    return {
      items: Array.isArray(data) ? data : [],
      total: res?.meta?.pagination?.total || res?.meta?.total || res?.total || 0,
    };
  },
  chapter: async (parentId, page) => {
    const res = await chapterApi.getAll({ course_id: parentId, per_page: 20 });
    const data = res?.data || res || [];
    return {
      items: Array.isArray(data) ? data : [],
      total: res?.meta?.pagination?.total || res?.meta?.total || res?.total || 0,
    };
  },
  topic: async (parentId, page) => {
    const res = await topicApi.getAll({ chapter_id: parentId, per_page: 20 });
    const data = res?.data || res || [];
    return {
      items: Array.isArray(data) ? data : [],
      total: res?.meta?.pagination?.total || res?.meta?.total || res?.total || 0,
    };
  },
  subtopic: async (parentId, page) => {
    const res = await subtopicApi.getAll({ topic_id: parentId, per_page: 20 });
    const data = res?.data || res || [];
    return {
      items: Array.isArray(data) ? data : [],
      total: res?.meta?.pagination?.total || res?.meta?.total || res?.total || 0,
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
  draft: "bg-slate-50 text-slate-600 border-slate-200",
};

// ─── Sub-components ────────────────────────────────────

function SkeletonTable({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="mt-5 rounded-2xl border border-slate-100 bg-white shadow-sm overflow-hidden">
      <div className="divide-y divide-slate-50">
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
    slate: "bg-slate-50 text-slate-600 border-slate-200",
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
  const [selectedDepartment, setSelectedDepartment] = useState<any>(null);
  const [selectedRegion, setSelectedRegion] = useState<string | null>(null);
  const [showRegionGate, setShowRegionGate] = useState(false);

  const [level, setLevel] = useState<LevelType>("department");
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [examCategories, setExamCategories] = useState<ExamCategory[]>([]);
  const [activeCategoryId, setActiveCategoryId] = useState<number | null>(null);

  const canBrowse = !showRegionGate;

  const resetSelection = () => {
    setSelectedDepartment(null);
    setSelectedRegion(null);
    setShowRegionGate(false);
    setPath([]);
    setLevel("department");
    setSearch("");
    setError(null);
    setActiveCategoryId(null);
  };

  const [path, setPath] = useState<PathNode[]>([]);

  const [dialog, setDialog] = useState<CrudDialog>({ open: false, mode: "create", level: "department" });
  const [form, setForm] = useState<Record<string, any>>({});
  const [clientPage, setClientPage] = useState(1);

  // Backfilled course counts for departments whose list payload omits
  // `courses_count`/`total_courses`, so "No courses" labels are accurate.
  const [deptCourseCounts, setDeptCourseCounts] = useState<Record<number, number>>({});
  const deptCountsFetchedRef = useRef<Set<number>>(new Set());

  const parentName = path.length > 0 ? path[path.length - 1]?.name : "";
  const currentParentId = path.length > 0 ? path[path.length - 1]?.id : undefined;

  const ITEMS_PER_PAGE = level === "department" ? 12 : level === "course" ? 8 : 10;

  const fetchItems = useCallback(
    async (lvl: LevelType, parentId?: number, pg = 1, region?: string) => {
      setLoading(true);
      setError(null);
      try {
        const fetcher = ROUTE_FETCHERS[lvl];
        if (!fetcher) return;
        const { items: data, total: t } = parentId
          ? await fetcher(parentId, pg, region)
          : await fetcher(0, pg, region);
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
    if (showRegionGate) return;
    const parentId = path.length > 0 ? path[path.length - 1].id : undefined;
    fetchItems(level, parentId, 1, selectedRegion || undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, path, fetchItems, showRegionGate, selectedRegion]);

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

  // Backfill course counts for departments at the root level when the list
  // response doesn't include a count field.
  useEffect(() => {
    if (level !== "department" || items.length === 0) return;
    let cancelled = false;
    const pendingIds = items
      .map((d: any) => d.id)
      .filter((id: number) => {
        const d = items.find((x: any) => x.id === id);
        if (d.courses_count != null || d.total_courses != null) return false;
        if (deptCountsFetchedRef.current.has(id)) return false;
        deptCountsFetchedRef.current.add(id);
        return true;
      });
    const CONCURRENCY = 4;
    let cursor = 0;
    const worker = async () => {
      while (cursor < pendingIds.length && !cancelled) {
        const id = pendingIds[cursor++];
        try {
          const res: any = await courseApi.getByDepartment(id);
          const data = res?.data ?? res;
          const count = Array.isArray(data) ? data.length : 0;
          if (!cancelled) setDeptCourseCounts((prev) => ({ ...prev, [id]: count }));
        } catch {
          if (!cancelled) setDeptCourseCounts((prev) => ({ ...prev, [id]: 0 }));
        }
        await new Promise((r) => setTimeout(r, 250));
      }
    };
    void Promise.all(Array.from({ length: Math.min(CONCURRENCY, pendingIds.length) }, worker));
    return () => { cancelled = true; };
  }, [level, items]);

  const drillDown = (item: any) => {
    const nl = NEXT_LEVEL[level];
    if (!nl) return;

    if (level === "department" && GRADES_NEEDING_REGION.includes(item.name)) {
      setSelectedDepartment(item);
      setShowRegionGate(true);
      return;
    }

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
    fetchItems(level, currentParentId, 1, selectedRegion || undefined);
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
          if (isEdit) {
            await courseApi.update(dialog.item.id, form);
            toast.success("Course updated");
          } else {
            await courseApi.create({ ...form, department_id: Number(currentParentId) });
            toast.success("Course created");
          }
          break;
        }
        case "chapter": {
          if (isEdit) {
            await chapterApi.update(dialog.item.id, form);
            toast.success("Chapter updated");
          } else {
            await chapterApi.create({ ...form, course_id: Number(currentParentId) });
            toast.success("Chapter created");
          }
          break;
        }
        case "topic": {
          // The backend topic endpoints expect `topic_name` (required) — sending
          // `name` is silently ignored and creates empty-named topics.
          const topicData = isEdit
            ? { topic_name: form.topic_name || form.name, description: form.description }
            : { topic_name: form.name || form.topic_name, chapter_id: Number(currentParentId), description: form.description };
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
          const subData = isEdit
            ? { title: form.title || form.name, content: form.content }
            : { title: form.name || form.title, topic_id: Number(currentParentId), content: form.content };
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
      fetchItems(level, currentParentId, 1, selectedRegion || undefined);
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
        case "chapter":
          await chapterApi.delete(item.id);
          break;
        case "topic":
          await topicApi.delete(item.id);
          break;
        case "subtopic":
          await subtopicApi.delete(item.id);
          break;
      }
      toast.success(`${LEVEL_META[level].label} deleted`);
      fetchItems(level, currentParentId, 1, selectedRegion || undefined);
    } catch (err: any) {
      toast.error("Failed to delete");
    }
  };

  const meta = LEVEL_META[level];
  const currentLevelIndex = LEVEL_ORDER.indexOf(level);
  const canAdd = level !== "department";
  const canDrill = level !== "subtopic";

  // ─── Filtering & Pagination ──────────────────────────

  const filteredItems = useMemo(() => {
    let list = items;
    if (level === "department" && activeCategoryId !== null) {
      // The backend links departments to exam categories via exam_category_id
      // (category_id is a deprecated alias some payloads still carry).
      list = items.filter((d: any) => (d.exam_category_id ?? d.category_id) === activeCategoryId);
    }
    if (!search) return list;
    const s = search.toLowerCase();
    return list.filter((item) => {
      const name = (item.name || item.topic_name || item.title || "").toLowerCase();
      const code = (item.code || "").toLowerCase();
      return name.includes(s) || code.includes(s);
    });
  }, [items, search, activeCategoryId, level]);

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
          { header: "Department", headClassName: "" },
          { header: "Description", headClassName: "hidden lg:table-cell" },
          { header: "Courses", headClassName: "" },
          { header: "Status", headClassName: "" },
          { header: "", headClassName: "text-right pr-6" },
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
          className="h-8 w-8 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50"
        >
          <Edit3 className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => handleDelete(item)}
          className="h-8 w-8 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>
    );

    switch (level) {
      case "department": {
        const knownCount = item.courses_count ?? item.total_courses ?? deptCourseCounts[item.id];
        const hasKnownCount = typeof knownCount === "number";
        const desc = item.description || item.department_description || "Academic department";
        return (
          <>
            <TableCell>
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
                  <Building2 className="h-4 w-4" />
                </div>
                <p className="font-bold text-sm text-slate-800 truncate">{item.name}</p>
              </div>
            </TableCell>
            <TableCell className="hidden lg:table-cell max-w-[280px]">
              <p className="text-sm text-slate-500 truncate">{desc}</p>
            </TableCell>
            <TableCell>
              {hasKnownCount && knownCount > 0 && (
                <StatBadge icon={BookOpen} label="courses" value={knownCount} color="blue" />
              )}
              {hasKnownCount && knownCount === 0 && (
                <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600">
                  <AlertTriangle className="h-3 w-3" />
                  No courses
                </span>
              )}
              {!hasKnownCount && <span className="text-xs text-slate-300">—</span>}
            </TableCell>
            <TableCell>
              {item.is_active !== false ? (
                <StatBadge icon={CheckCircle2} label="active" value="" color="emerald" />
              ) : (
                <span className="text-xs text-slate-400">Inactive</span>
              )}
            </TableCell>
            <TableCell className="text-right pr-6">
              <ChevronRight className="h-4 w-4 text-slate-300 inline" />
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
                  <p className="font-bold text-sm text-slate-800 truncate">{item.name}</p>
                  {item.code && (
                    <p className="text-xs font-mono text-slate-400 mt-0.5">{item.code}</p>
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
                <span className="text-xs text-slate-300">—</span>
              )}
            </TableCell>
            <TableCell className="hidden sm:table-cell">
              {item.chapters_count > 0 ? (
                <StatBadge icon={FileText} label="chapters" value={item.chapters_count} color="blue" />
              ) : (
                <span className="text-xs text-slate-300">—</span>
              )}
            </TableCell>
            <TableCell className="text-right pr-6">{actions}</TableCell>
          </>
        );
      }
      case "chapter": {
        return (
          <>
            <TableCell className="w-12">
              <span className="text-xs font-bold text-slate-400 tabular-nums">{rank}</span>
            </TableCell>
            <TableCell>
              <div className="flex items-center gap-3 min-w-0">
                {nameTile}
                <span className="font-bold text-sm text-slate-800 truncate">{name}</span>
              </div>
            </TableCell>
            <TableCell className="hidden sm:table-cell">
              {item.order_index != null ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                  <Hash className="h-2.5 w-2.5" />
                  Order {item.order_index}
                </span>
              ) : (
                <span className="text-xs text-slate-300">—</span>
              )}
            </TableCell>
            <TableCell className="hidden lg:table-cell max-w-[320px]">
              {description ? (
                <p className="text-sm text-slate-500 truncate">{description}</p>
              ) : (
                <span className="text-xs text-slate-300">—</span>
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
              <span className="text-xs font-bold text-slate-400 tabular-nums">{rank}</span>
            </TableCell>
            <TableCell>
              <div className="flex items-center gap-3 min-w-0">
                {nameTile}
                <span className="font-bold text-sm text-slate-800 truncate">{name}</span>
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
                <span className="text-xs text-slate-300">—</span>
              )}
            </TableCell>
            <TableCell className="hidden lg:table-cell max-w-[320px]">
              {description ? (
                <p className="text-sm text-slate-500 truncate">{description}</p>
              ) : (
                <span className="text-xs text-slate-300">—</span>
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
              <span className="text-xs font-bold text-slate-400 tabular-nums">{rank}</span>
            </TableCell>
            <TableCell>
              <div className="flex items-center gap-3 min-w-0">
                {nameTile}
                <span className="font-bold text-sm text-slate-800 truncate">{name}</span>
              </div>
            </TableCell>
            <TableCell className="hidden lg:table-cell max-w-[360px]">
              {description ? (
                <p className="text-sm text-slate-500 truncate">{description}</p>
              ) : (
                <span className="text-xs text-slate-300">—</span>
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
    <div className="min-h-screen pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* ─── Region Selection Gate ───────────────────── */}
        {showRegionGate && selectedDepartment && (
          <div className="pt-6 pb-4">
            <div className="flex items-center gap-3 mb-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => { setShowRegionGate(false); setSelectedDepartment(null); }}
                className="h-9 w-9 rounded-xl hover:bg-slate-100"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <SectionHeader
                icon={Globe}
                iconClassName="bg-amber-50 text-amber-600"
                title={`Select Region — ${selectedDepartment.name}`}
                description="Choose a regional variant for this grade-level curriculum"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-6">
              {REGIONS.map((region) => (
                <button
                  key={region}
                  onClick={() => {
                    setSelectedRegion(region);
                    setShowRegionGate(false);
                    setPath([{ level: "department", id: selectedDepartment.id, name: selectedDepartment.name }]);
                    setLevel("course");
                  }}
                  className="group relative flex items-center gap-4 p-5 rounded-2xl bg-white border-2 border-slate-100 hover:border-amber-300 hover:shadow-lg hover:shadow-amber-100/50 hover:-translate-y-0.5 transition-all duration-200 text-left overflow-hidden"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-amber-50/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                  <div className="relative h-12 w-12 rounded-xl bg-amber-50 group-hover:bg-amber-100 flex items-center justify-center shrink-0 transition-colors">
                    <Globe className="h-6 w-6 text-amber-600" />
                  </div>
                  <div className="relative">
                    <p className="font-bold text-base text-slate-800">{region}</p>
                    <p className="text-xs text-slate-400 mt-0.5">Click to browse curriculum</p>
                  </div>
                  <ChevronRight className="relative ml-auto h-5 w-5 text-slate-300 group-hover:text-amber-500 group-hover:translate-x-1 transition-all" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ─── Main Curriculum Browser ─────────────────── */}
        {canBrowse && (
          <>
            {/* ── Selection banner ─────────────────────── */}
            {selectedDepartment && (
              <div className="mt-6 mb-4">
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-gradient-to-r from-indigo-50/80 to-purple-50/80 border border-indigo-100/80">
                  <div className="h-9 w-9 rounded-lg bg-indigo-100 flex items-center justify-center shrink-0">
                    <Library className="h-4 w-4 text-indigo-600" />
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-indigo-800">{selectedDepartment.name}</span>
                    {selectedRegion && (
                      <>
                        <span className="text-indigo-300">/</span>
                        <Globe className="h-3.5 w-3.5 text-amber-500" />
                        <span className="text-sm font-semibold text-amber-700">{selectedRegion}</span>
                      </>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={resetSelection}
                    className="ml-auto h-7 px-3 rounded-lg text-xs font-bold text-indigo-400 hover:text-indigo-700 hover:bg-indigo-100/50"
                  >
                    <X className="h-3.5 w-3.5 mr-1" />
                    Change
                  </Button>
                </div>
              </div>
            )}

            {/* ── Back button (deeper than root) ───────── */}
            {path.length > 0 && (
              <div className="mt-6">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={goBack}
                  className="h-8 px-2.5 rounded-lg text-xs font-bold text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                >
                  <ArrowLeft className="h-3.5 w-3.5 mr-1" />
                  Back to {LEVEL_META[levelForPath(path.slice(0, path.length - 1))].plural}
                </Button>
              </div>
            )}

            {/* ── Hero header ──────────────────────────── */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 p-6 sm:p-8 text-white shadow-xl shadow-indigo-900/10 mt-4">
              <div className="absolute -top-24 -right-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
              <div className="absolute -bottom-28 -left-10 h-64 w-64 rounded-full bg-violet-400/20 blur-3xl" />

              <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="h-14 w-14 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center shrink-0 border border-white/20 shadow-inner">
                    <meta.icon className="h-7 w-7" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h1 className="text-2xl sm:text-3xl font-black tracking-tight">{meta.plural}</h1>
                      {countLabel && (
                        <span className="px-2.5 py-1 rounded-full bg-white/15 border border-white/20 text-xs font-semibold tabular-nums whitespace-nowrap">
                          {countLabel}
                        </span>
                      )}
                    </div>
                    <p className="text-indigo-100 text-sm mt-1 truncate">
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
                      className="pl-9 h-10 w-56 lg:w-64 rounded-xl bg-white/10 border-white/20 text-white placeholder:text-white/50 focus-visible:ring-white/40 focus-visible:border-white/30 backdrop-blur"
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
                      className="h-10 rounded-xl bg-white text-indigo-700 hover:bg-indigo-50 font-bold shadow-lg shadow-indigo-900/20 text-sm"
                    >
                      <Plus className="mr-1.5 h-4 w-4" />
                      Add {meta.label}
                    </Button>
                  )}
                </div>
              </div>
            </div>

            {/* ── Hierarchy rail (Department → … → Subtopic) ── */}
            <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm px-4 py-3 mt-4 overflow-x-auto">
              <div className="flex items-center gap-1 min-w-max">
                {LEVEL_ORDER.map((lvl, i) => {
                  const reached = i <= currentLevelIndex;
                  const isCurrent = i === currentLevelIndex;
                  const LevelIcon = LEVEL_META[lvl].icon;
                  return (
                    <React.Fragment key={lvl}>
                      {i > 0 && <ChevronRight className="h-4 w-4 text-slate-300 shrink-0 mx-0.5" />}
                      <button
                        disabled={!reached}
                        onClick={() => reached && !isCurrent && navigateTo(path.slice(0, i), lvl)}
                        title={reached && !isCurrent ? `Jump to ${LEVEL_META[lvl].plural}` : LEVEL_META[lvl].plural}
                        className={cn(
                          "flex items-center gap-2 px-3 py-1.5 rounded-xl text-sm font-semibold transition-all whitespace-nowrap",
                          isCurrent
                            ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                            : reached
                            ? "text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
                            : "text-slate-300 cursor-not-allowed"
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

            {/* ── Exam Category tabs (department level) ── */}
            {level === "department" && examCategories.length > 0 && (
              <div className="mt-4 px-4 py-3 bg-white rounded-2xl border border-slate-200/70 shadow-sm flex items-center gap-2 overflow-x-auto">
                <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-400 pr-1 shrink-0">
                  <Tag className="h-3.5 w-3.5" />
                  Exam Category
                </span>
                <button
                  onClick={() => setActiveCategoryId(null)}
                  className={cn(
                    "shrink-0 rounded-xl px-3.5 py-1.5 text-sm font-semibold transition-all whitespace-nowrap",
                    activeCategoryId === null
                      ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/25"
                      : "bg-white border border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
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
                        : "bg-white border border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
                    )}
                  >
                    {c.name || c.category_name || `Category #${c.id}`}
                  </button>
                ))}
              </div>
            )}

            {/* ── Error panel ───────────────────────────── */}
            {error && !loading && (
              <div className="mt-5 rounded-2xl border border-red-200 bg-red-50/70 p-6">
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
              <div className="flex flex-col items-center justify-center py-24 bg-white rounded-2xl border border-slate-100 shadow-sm mt-5">
                <div className="h-20 w-20 rounded-2xl bg-slate-50 flex items-center justify-center mb-5">
                  <meta.icon className="h-10 w-10 text-slate-300" />
                </div>
                <h3 className="text-lg font-bold text-slate-700 mb-1">
                  {search ? "No results found" : `No ${meta.plural.toLowerCase()} yet`}
                </h3>
                <p className="text-sm text-slate-400 mb-6 max-w-sm text-center">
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
              <div className="mt-5 rounded-2xl border border-slate-100 bg-white shadow-sm overflow-hidden">
                <Table>
                  <TableHeader className="bg-slate-50/60">
                    <TableRow className="hover:bg-transparent">
                      {tableColumns.map((col, i) => (
                        <TableHead
                          key={i}
                          className={cn(
                            "text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4",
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
                        className={cn(canDrill && "cursor-pointer")}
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
                <p className="text-xs text-slate-400 font-medium">
                  Showing {(safeClientPage - 1) * ITEMS_PER_PAGE + 1}–{Math.min(safeClientPage * ITEMS_PER_PAGE, filteredItems.length)} of{" "}
                  <span className="font-semibold text-slate-500">{filteredItems.length}</span>{" "}
                  {filteredItems.length === 1 ? meta.label.toLowerCase() : meta.plural.toLowerCase()}
                </p>

                <div className="flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setClientPage(Math.max(1, safeClientPage - 1))}
                    disabled={safeClientPage <= 1}
                    className="h-8 rounded-lg text-xs font-semibold border-slate-200"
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
                        className="h-8 w-8 rounded-lg text-xs font-semibold border-slate-200 p-0"
                      >
                        1
                      </Button>
                      {pagesToShow[0] > 2 && (
                        <span className="text-xs text-slate-300 px-1">…</span>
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
                          : "border-slate-200 text-slate-600 hover:bg-slate-50"
                      )}
                    >
                      {p}
                    </Button>
                  ))}

                  {pagesToShow[pagesToShow.length - 1] < totalPages && (
                    <>
                      {pagesToShow[pagesToShow.length - 1] < totalPages - 1 && (
                        <span className="text-xs text-slate-300 px-1">…</span>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setClientPage(totalPages)}
                        className="h-8 w-8 rounded-lg text-xs font-semibold border-slate-200 p-0"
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
                    className="h-8 rounded-lg text-xs font-semibold border-slate-200"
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

      {/* ─── Create/Edit Dialog ────────────────────────── */}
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
              <p className="text-sm text-slate-400 font-medium flex items-center gap-1.5">
                Under: <span className="font-bold text-slate-600">{parentName}</span>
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
                  <Label className="font-bold text-xs text-slate-700 uppercase tracking-wide">Course Name *</Label>
                  <Input
                    value={form.name || ""}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="h-11 rounded-xl border-slate-200 focus-visible:ring-indigo-400"
                    placeholder="e.g. Introduction to Computer Science"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="font-bold text-xs text-slate-700 uppercase tracking-wide">Code</Label>
                    <Input
                      value={form.code || ""}
                      onChange={(e) => setForm({ ...form, code: e.target.value })}
                      className="h-11 rounded-xl border-slate-200 focus-visible:ring-indigo-400"
                      placeholder="e.g. CS101"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="font-bold text-xs text-slate-700 uppercase tracking-wide">Credit Hours</Label>
                    <Input
                      type="number"
                      value={form.credit_hours || ""}
                      onChange={(e) => setForm({ ...form, credit_hours: Number(e.target.value) })}
                      className="h-11 rounded-xl border-slate-200 focus-visible:ring-indigo-400"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="font-bold text-xs text-slate-700 uppercase tracking-wide">Description</Label>
                  <Textarea
                    value={form.description || ""}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="rounded-xl border-slate-200 resize-none focus-visible:ring-indigo-400"
                    rows={3}
                  />
                </div>
              </>
            )}
            {level === "chapter" && (
              <>
                <div className="space-y-1.5">
                  <Label className="font-bold text-xs text-slate-700 uppercase tracking-wide">Chapter Name *</Label>
                  <Input
                    value={form.name || ""}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="h-11 rounded-xl border-slate-200 focus-visible:ring-indigo-400"
                    placeholder="e.g. Data Types & Variables"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="font-bold text-xs text-slate-700 uppercase tracking-wide">Order Index</Label>
                  <Input
                    type="number"
                    value={form.order_index ?? ""}
                    onChange={(e) => setForm({ ...form, order_index: Number(e.target.value) })}
                    className="h-11 rounded-xl border-slate-200 focus-visible:ring-indigo-400"
                    placeholder="0"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="font-bold text-xs text-slate-700 uppercase tracking-wide">Description</Label>
                  <Textarea
                    value={form.description || ""}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="rounded-xl border-slate-200 resize-none focus-visible:ring-indigo-400"
                    rows={3}
                  />
                </div>
              </>
            )}
            {level === "topic" && (
              <>
                <div className="space-y-1.5">
                  <Label className="font-bold text-xs text-slate-700 uppercase tracking-wide">Topic Name *</Label>
                  <Input
                    value={form.name || form.topic_name || ""}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="h-11 rounded-xl border-slate-200 focus-visible:ring-indigo-400"
                    placeholder="e.g. Primitive Data Types"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="font-bold text-xs text-slate-700 uppercase tracking-wide">Description</Label>
                  <Textarea
                    value={form.description || ""}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="rounded-xl border-slate-200 resize-none focus-visible:ring-indigo-400"
                    rows={3}
                  />
                </div>
              </>
            )}
            {level === "subtopic" && (
              <>
                <div className="space-y-1.5">
                  <Label className="font-bold text-xs text-slate-700 uppercase tracking-wide">Subtopic Title *</Label>
                  <Input
                    value={form.title || form.name || ""}
                    onChange={(e) => setForm({ ...form, name: e.target.value, title: e.target.value })}
                    className="h-11 rounded-xl border-slate-200 focus-visible:ring-indigo-400"
                    placeholder="e.g. Integer Types in Java"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="font-bold text-xs text-slate-700 uppercase tracking-wide">Content</Label>
                  <Textarea
                    value={form.content || ""}
                    onChange={(e) => setForm({ ...form, content: e.target.value })}
                    className="rounded-xl border-slate-200 resize-none focus-visible:ring-indigo-400"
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
              className="rounded-xl font-bold border-slate-200"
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
    </div>
  );
}
