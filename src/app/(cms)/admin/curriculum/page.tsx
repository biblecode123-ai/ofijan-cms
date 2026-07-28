"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import { departmentApi, courseApi, chapterApi, topicApi, subtopicApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import {
  Building2, BookOpen, FileText, Plus, Search,
  Edit3, Trash2, ChevronRight, Layers, BookMarked,
  Globe, ArrowLeft, List, X, Hash, AlignLeft,
  CheckCircle2, AlertCircle, Clock, Shield,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Pagination } from "@/components/ui/pagination";

// ─── Constants ─────────────────────────────────────────────

const GRADES_NEEDING_REGION = ["Grade 6", "Grade 7", "Grade 8"];

const REGIONS = [
  "Addis Ababa", "Afar", "Amhara", "Benishangul-Gumuz",
  "Central Ethiopia", "Dire Dawa", "Gambela", "Harari",
  "Oromia", "Sidama", "South Ethiopia", "South West Ethiopia", "Tigray",
];

type LevelType = "department" | "course" | "chapter" | "topic" | "subtopic";

const LEVEL_META: Record<LevelType, { icon: any; label: string; plural: string; color: string }> = {
  department: { icon: Building2, label: "Department", plural: "Departments", color: "purple" },
  course: { icon: BookOpen, label: "Course", plural: "Courses", color: "blue" },
  chapter: { icon: FileText, label: "Chapter", plural: "Chapters", color: "emerald" },
  topic: { icon: Layers, label: "Topic", plural: "Topics", color: "amber" },
  subtopic: { icon: BookMarked, label: "Subtopic", plural: "Subtopics", color: "rose" },
};

const CHILD_OF: Record<LevelType, LevelType | null> = {
  department: null, course: "department", chapter: "course",
  topic: "chapter", subtopic: "topic",
};

const THEMES: Record<string, { bg: string; text: string; light: string; border: string; ring: string; gradient: string }> = {
  purple: { bg: "bg-purple-500", text: "text-purple-600", light: "bg-purple-50", border: "border-purple-100", ring: "ring-purple-200", gradient: "from-purple-500/10 to-transparent" },
  blue: { bg: "bg-blue-500", text: "text-blue-600", light: "bg-blue-50", border: "border-blue-100", ring: "ring-blue-200", gradient: "from-blue-500/10 to-transparent" },
  emerald: { bg: "bg-emerald-500", text: "text-emerald-600", light: "bg-emerald-50", border: "border-emerald-100", ring: "ring-emerald-200", gradient: "from-emerald-500/10 to-transparent" },
  amber: { bg: "bg-amber-500", text: "text-amber-600", light: "bg-amber-50", border: "border-amber-100", ring: "ring-amber-200", gradient: "from-amber-500/10 to-transparent" },
  rose: { bg: "bg-rose-500", text: "text-rose-600", light: "bg-rose-50", border: "border-rose-100", ring: "ring-rose-200", gradient: "from-rose-500/10 to-transparent" },
};

const DIFFICULTY_STYLES: Record<string, { bg: string; text: string; dot: string }> = {
  easy: { bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-500" },
  beginner: { bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-500" },
  medium: { bg: "bg-amber-50", text: "text-amber-700", dot: "bg-amber-500" },
  intermediate: { bg: "bg-amber-50", text: "text-amber-700", dot: "bg-amber-500" },
  hard: { bg: "bg-red-50", text: "text-red-700", dot: "bg-red-500" },
  advanced: { bg: "bg-red-50", text: "text-red-700", dot: "bg-red-500" },
};

let cachedDepartments: any[] | null = null;

const ROUTE_FETCHERS: Record<string, (parentId: number, page: number, region?: string) => Promise<{ items: any[]; total: number }>> = {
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
    return { items: Array.isArray(data) ? data : [], total: res?.meta?.pagination?.total || res?.meta?.total || res?.total || 0 };
  },
  chapter: async (parentId, page) => {
    const res = await chapterApi.getAll({ course_id: parentId, per_page: 20 });
    const data = res?.data || res || [];
    return { items: Array.isArray(data) ? data : [], total: res?.meta?.pagination?.total || res?.meta?.total || res?.total || 0 };
  },
  topic: async (parentId, page) => {
    const res = await topicApi.getAll({ chapter_id: parentId, per_page: 20 });
    const data = res?.data || res || [];
    return { items: Array.isArray(data) ? data : [], total: res?.meta?.pagination?.total || res?.meta?.total || res?.total || 0 };
  },
  subtopic: async (parentId, page) => {
    const res = await subtopicApi.getAll({ topic_id: parentId, per_page: 20 });
    const data = res?.data || res || [];
    return { items: Array.isArray(data) ? data : [], total: res?.meta?.pagination?.total || res?.meta?.total || res?.total || 0 };
  },
};

interface CrudDialog {
  open: boolean; mode: "create" | "edit"; level: LevelType;
  parentId?: number; parentName?: string; item?: any;
}

// ─── Helpers ───────────────────────────────────────────────

const fmtCount = (n: number): string => {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return n.toLocaleString();
};

// ─── Skeleton ──────────────────────────────────────────────

function LevelSkeleton({ isCard = false }: { isCard?: boolean }) {
  if (isCard) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="rounded-2xl border border-slate-100 bg-white p-5 space-y-3">
            <Skeleton className="h-5 w-5 rounded-lg" />
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
      <div className="p-5 space-y-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4">
            <Skeleton className="h-4 w-8" />
            <Skeleton className="h-5 flex-1" />
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-8 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Empty State ───────────────────────────────────────────

function EmptyState({ icon: Icon, title, description, action, actionLabel }: {
  icon: any; title: string; description?: string; action?: () => void; actionLabel?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-24 bg-white rounded-2xl border border-slate-100 shadow-sm">
      <div className="p-4 rounded-full bg-slate-50 mb-4">
        <Icon className="h-10 w-10 text-slate-300" />
      </div>
      <h3 className="text-lg font-bold text-slate-900">{title}</h3>
      {description && <p className="text-sm text-slate-400 mt-1 max-w-xs text-center">{description}</p>}
      {action && (
        <Button onClick={action} className="mt-5 rounded-xl bg-[#594fb6] hover:bg-[#483f9a] font-semibold shadow-lg shadow-purple-200/50">
          <Plus className="mr-1.5 h-4 w-4" />{actionLabel || "Add"}
        </Button>
      )}
    </div>
  );
}

// ─── Stat Badge ────────────────────────────────────────────

function StatBadge({ icon: Icon, label, count, theme = "slate" }: {
  icon: any; label: string; count: number; theme?: string;
}) {
  const t = THEMES[theme] || THEMES.purple;
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-100">
      <Icon className={cn("h-3.5 w-3.5", t.text)} />
      <span className="text-xs font-semibold text-slate-500">{label}</span>
      <span className="text-xs font-bold text-slate-900 tabular-nums">{fmtCount(count)}</span>
    </div>
  );
}

// ─── Page ──────────────────────────────────────────────────

export default function CurriculumPage() {
  const [selectedDepartment, setSelectedDepartment] = useState<any>(null);
  const [selectedRegion, setSelectedRegion] = useState<string | null>(null);
  const [showRegionGate, setShowRegionGate] = useState(false);

  const [level, setLevel] = useState<LevelType>("department");
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const canBrowse = !showRegionGate;

  const [path, setPath] = useState<{ level: LevelType; id: number; name: string }[]>([]);
  const [dialog, setDialog] = useState<CrudDialog>({ open: false, mode: "create", level: "department" });
  const [form, setForm] = useState<Record<string, any>>({});
  const [clientPage, setClientPage] = useState(1);

  const parentName = path.length > 0 ? path[path.length - 1]?.name : "";
  const currentParentId = path.length > 0 ? path[path.length - 1]?.id : undefined;

  const meta = LEVEL_META[level];
  const MetaIcon = meta.icon;
  const theme = THEMES[meta.color] || THEMES.purple;
  const canAdd = level !== "department";
  const canDrill = level !== "subtopic";

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => { setDebouncedSearch(search); setClientPage(1); }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const fetchItems = useCallback(async (lvl: LevelType, parentId?: number, pg = 1, region?: string) => {
    setLoading(true);
    try {
      const fetcher = ROUTE_FETCHERS[lvl];
      if (!fetcher) return;
      const { items: data, total: t } = parentId ? await fetcher(parentId, pg, region) : await fetcher(0, pg, region);
      setItems(data);
      setTotal(t);
    } catch {
      toast.error(`Failed to load ${LEVEL_META[lvl].plural.toLowerCase()}`);
      setItems([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (showRegionGate) return;
    const parentId = path.length > 0 ? path[path.length - 1].id : undefined;
    fetchItems(level, parentId, 1, selectedRegion || undefined);
  }, [level, path, fetchItems, showRegionGate, selectedRegion]);

  const drillDown = (item: any) => {
    const nextLevel: Record<string, LevelType> = {
      department: "course", course: "chapter", chapter: "topic", topic: "subtopic",
    };
    const nl = nextLevel[level];
    if (!nl) return;
    if (level === "department" && GRADES_NEEDING_REGION.includes(item.name)) {
      setSelectedDepartment(item); setShowRegionGate(true); return;
    }
    setPath((prev) => [...prev, { level, id: item.id, name: item.name || item.topic_name || item.title }]);
    setLevel(nl);
    setSearch("");
    setDebouncedSearch("");
  };

  const goBack = () => {
    if (path.length === 0) return;
    const newPath = [...path];
    const prev = newPath.pop()!;
    setPath(newPath);
    setLevel(prev.level);
    setSearch("");
    setDebouncedSearch("");
  };

  const resetSelection = () => {
    setSelectedDepartment(null); setSelectedRegion(null);
    setShowRegionGate(false); setPath([]); setLevel("department");
    setSearch(""); setDebouncedSearch("");
  };

  const openCreate = () => {
    if (level === "department") { toast.error("Departments created from Academic Structure page"); return; }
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
        case "course":
          if (isEdit) { await courseApi.update(dialog.item.id, form); toast.success("Course updated"); }
          else { await courseApi.create({ ...form, department_id: Number(currentParentId) }); toast.success("Course created"); }
          break;
        case "chapter":
          if (isEdit) { await chapterApi.update(dialog.item.id, form); toast.success("Chapter updated"); }
          else { await chapterApi.create({ ...form, course_id: Number(currentParentId) }); toast.success("Chapter created"); }
          break;
        case "topic": {
          const topicData = isEdit
            ? { name: form.topic_name || form.name, description: form.description }
            : { name: form.name || form.topic_name, chapter_id: Number(currentParentId), description: form.description };
          if (isEdit) { await topicApi.update(dialog.item.id, topicData); toast.success("Topic updated"); }
          else { await topicApi.create(topicData); toast.success("Topic created"); }
          break;
        }
        case "subtopic": {
          const subData = isEdit
            ? { title: form.title || form.name, content: form.content }
            : { title: form.name || form.title, topic_id: Number(currentParentId), content: form.content };
          if (isEdit) { await subtopicApi.update(dialog.item.id, subData); toast.success("Subtopic updated"); }
          else { await subtopicApi.create(subData); toast.success("Subtopic created"); }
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
        case "course": await courseApi.delete(item.id); break;
        case "chapter": await chapterApi.delete(item.id); break;
        case "topic": await topicApi.delete(item.id); break;
        case "subtopic": await subtopicApi.delete(item.id); break;
      }
      toast.success(`${LEVEL_META[level].label} deleted`);
      fetchItems(level, currentParentId, 1, selectedRegion || undefined);
    } catch { toast.error("Failed to delete"); }
  };

  // Filtering + pagination (client-side)
  const filteredItems = useMemo(() => {
    if (!debouncedSearch) return items;
    const s = debouncedSearch.toLowerCase();
    return items.filter((item: any) => {
      const name = (item.name || item.topic_name || item.title || "").toLowerCase();
      return name.includes(s);
    });
  }, [items, debouncedSearch]);

  const ITEMS_PER_PAGE = 10;
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / ITEMS_PER_PAGE));
  const safeClientPage = Math.min(clientPage, totalPages);
  const paginatedItems = filteredItems.slice((safeClientPage - 1) * ITEMS_PER_PAGE, safeClientPage * ITEMS_PER_PAGE);

  // ─── Render ──────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* ═══ REGION GATE ═══ */}
        {showRegionGate && selectedDepartment && (
          <div className="py-12 animate-in fade-in duration-300">
            <div className="flex items-center gap-3 mb-2">
              <Button variant="ghost" size="icon" onClick={() => { setShowRegionGate(false); setSelectedDepartment(null); }}
                className="h-9 w-9 rounded-xl hover:bg-slate-100">
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-purple-200/50">
                  <Globe className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl font-black text-slate-900 tracking-tight">Select Region</h1>
                  <p className="text-sm text-slate-400 font-medium">Choose a region for <span className="font-bold text-slate-700">{selectedDepartment.name}</span></p>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-8">
              {REGIONS.map((region) => (
                <button
                  key={region}
                  onClick={() => {
                    setSelectedRegion(region);
                    setShowRegionGate(false);
                    setPath([{ level: "department", id: selectedDepartment.id, name: selectedDepartment.name }]);
                    setLevel("course");
                  }}
                  className="group relative overflow-hidden flex items-center gap-3 p-5 rounded-2xl border-2 border-slate-100 bg-white hover:border-purple-300 hover:shadow-xl hover:shadow-purple-100/50 transition-all duration-200 text-left"
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-purple-500/0 to-purple-500/0 group-hover:from-purple-500/5 transition-all duration-300" />
                  <div className="h-10 w-10 rounded-xl bg-purple-50 group-hover:bg-purple-500 flex items-center justify-center shrink-0 transition-all duration-200 relative z-10">
                    <Globe className="h-5 w-5 text-purple-500 group-hover:text-white transition-colors duration-200" />
                  </div>
                  <span className="font-bold text-sm text-slate-800 relative z-10">{region}</span>
                  <ChevronRight className="h-4 w-4 text-slate-300 ml-auto group-hover:text-purple-400 transition-colors relative z-10" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ═══ MAIN BROWSER ═══ */}
        {canBrowse && (
          <>
            {/* Department Banner */}
            {selectedDepartment && (
              <div className="mt-6 mb-4 p-4 rounded-2xl bg-gradient-to-r from-purple-500/10 to-transparent border border-purple-200/50 backdrop-blur-sm">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-purple-100 flex items-center justify-center">
                    <Building2 className="h-4 w-4 text-purple-600" />
                  </div>
                  <span className="text-sm font-bold text-purple-700">{selectedDepartment.name}</span>
                  {selectedRegion && (
                    <>
                      <div className="h-4 w-px bg-purple-200" />
                      <Globe className="h-4 w-4 text-purple-500" />
                      <span className="text-sm font-bold text-purple-600">{selectedRegion}</span>
                    </>
                  )}
                  <Button variant="ghost" size="sm" onClick={resetSelection}
                    className="ml-auto h-7 rounded-lg text-xs font-semibold text-slate-400 hover:text-slate-700 hover:bg-slate-100">
                    Change
                  </Button>
                </div>
              </div>
            )}

            {/* Sticky Breadcrumbs */}
            <div className="sticky top-0 z-20 py-3 bg-gradient-to-b from-slate-50 to-slate-50/80 backdrop-blur-md mb-4 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8">
              <div className="flex items-center gap-2 text-sm">
                {path.length > 0 && (
                  <Button variant="ghost" size="icon" onClick={goBack} className="h-8 w-8 rounded-xl hover:bg-slate-200/50 shrink-0">
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                )}
                <button onClick={() => { setPath([]); setLevel("department"); setSearch(""); setDebouncedSearch(""); }}
                  className={cn("font-semibold transition-colors px-2 py-1 rounded-lg",
                    path.length === 0 ? "text-slate-900 bg-slate-200/50" : "text-slate-400 hover:text-slate-700 hover:bg-slate-100")}>
                  <Building2 className="h-3.5 w-3.5 inline mr-1" />Departments
                </button>
                {path.map((p, i) => {
                  const Icon = LEVEL_META[p.level].icon;
                  return (
                    <React.Fragment key={i}>
                      <ChevronRight className="h-3.5 w-3.5 text-slate-300 shrink-0" />
                      <button
                        onClick={() => {
                          setPath(path.slice(0, i + 1));
                          setLevel(CHILD_OF[p.level] || "department");
                          setSearch(""); setDebouncedSearch("");
                        }}
                        className="font-semibold text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors px-2 py-1 rounded-lg truncate max-w-[120px] sm:max-w-[200px]"
                      >
                        {Icon && <Icon className="h-3 w-3 inline mr-1" />}
                        {p.name}
                      </button>
                    </React.Fragment>
                  );
                })}
                <ChevronRight className="h-3.5 w-3.5 text-slate-300 shrink-0" />
                <span className="font-bold text-slate-900 bg-slate-200/50 px-2 py-1 rounded-lg truncate max-w-[160px]">
                  {MetaIcon && <MetaIcon className="h-3 w-3 inline mr-1" />}
                  {meta.plural}
                </span>
              </div>
            </div>

            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div className="flex items-center gap-4">
                <div className={cn("h-12 w-12 rounded-2xl flex items-center justify-center shadow-lg", theme.light)}>
                  <meta.icon className={cn("h-6 w-6", theme.text)} />
                </div>
                <div>
                  <h1 className="text-2xl font-black text-slate-900 tracking-tight">{meta.plural}</h1>
                  <p className="text-sm text-slate-400 font-medium">
                    {level === "department" && !selectedDepartment ? "Select a department to begin" : `Under: ${parentName || "All"}`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder={`Search ${meta.plural.toLowerCase()}...`}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-9 pr-8 h-10 w-56 rounded-xl border-slate-200 bg-white text-sm focus-visible:ring-2 focus-visible:ring-purple-200"
                  />
                  {search && (
                    <button onClick={() => { setSearch(""); setDebouncedSearch(""); }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md hover:bg-slate-100 text-slate-400 hover:text-slate-600">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                {canAdd && (
                  <Button onClick={openCreate} className="h-10 rounded-xl bg-[#594fb6] hover:bg-[#483f9a] font-semibold shadow-lg shadow-purple-200/50 text-sm">
                    <Plus className="mr-1.5 h-4 w-4" />Add {meta.label}
                  </Button>
                )}
              </div>
            </div>

            {/* Stats Bar */}
            {!loading && items.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 mb-4">
                <StatBadge icon={List} label="Total" count={total || filteredItems.length} theme={meta.color} />
                {debouncedSearch && filteredItems.length !== items.length && (
                  <StatBadge icon={Search} label="Filtered" count={filteredItems.length} theme="purple" />
                )}
                {level === "course" && <StatBadge icon={Hash} label="With Code" count={items.filter((i: any) => i.code).length} theme="blue" />}
                {level === "chapter" && <StatBadge icon={AlignLeft} label="Ordered" count={items.filter((i: any) => i.order_index != null).length} theme="emerald" />}
                {level === "topic" && <StatBadge icon={Shield} label="With Difficulty" count={items.filter((i: any) => i.difficulty || i.difficulty_level).length} theme="amber" />}
              </div>
            )}

            {/* Content */}
            {loading ? (
              level === "department" ? <LevelSkeleton isCard /> : <LevelSkeleton />
            ) : filteredItems.length === 0 ? (
              <EmptyState
                icon={List}
                title={debouncedSearch ? "No results match your search" : `No ${meta.plural.toLowerCase()} found`}
                description={debouncedSearch ? `No "${debouncedSearch}" in this section` : undefined}
                action={!debouncedSearch && canAdd ? openCreate : undefined}
                actionLabel={`Add First ${meta.label}`}
              />
            ) : level === "department" ? (
              /* ─── CARD VIEW (Departments) ─── */
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {paginatedItems.map((item: any, idx) => (
                  <button
                    key={item.id}
                    onClick={() => drillDown(item)}
                    className="group relative overflow-hidden text-left p-5 rounded-2xl border-2 border-slate-100 bg-white hover:border-purple-300 hover:shadow-xl hover:shadow-purple-100/30 transition-all duration-200 animate-in fade-in slide-in-from-bottom-2"
                    style={{ animationDelay: `${idx * 50}ms`, animationFillMode: "backwards" }}
                  >
                    <div className="absolute inset-0 bg-gradient-to-br from-purple-500/0 to-purple-500/0 group-hover:from-purple-500/5 transition-all duration-300" />
                    <div className="relative z-10">
                      <div className="h-10 w-10 rounded-xl bg-purple-50 group-hover:bg-purple-500 flex items-center justify-center mb-3 transition-all duration-200">
                        <Building2 className="h-5 w-5 text-purple-500 group-hover:text-white transition-colors duration-200" />
                      </div>
                      <h3 className="font-bold text-slate-900 group-hover:text-purple-700 transition-colors">{item.name}</h3>
                      <p className="text-xs text-slate-400 mt-1">
                        {GRADES_NEEDING_REGION.includes(item.name) ? "Regional curriculum" : "National curriculum"}
                      </p>
                    </div>
                    <ChevronRight className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-200 group-hover:text-purple-400 group-hover:translate-x-1 transition-all duration-200" />
                  </button>
                ))}
              </div>
            ) : (
              /* ─── TABLE VIEW (Courses & below) ─── */
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/80">
                        <th className="text-left text-[10px] font-bold text-slate-400 uppercase tracking-[0.12em] px-5 py-3.5 w-12">#</th>
                        <th className="text-left text-[10px] font-bold text-slate-400 uppercase tracking-[0.12em] px-5 py-3.5 min-w-[160px]">Name</th>
                        {level === "course" && <th className="text-left text-[10px] font-bold text-slate-400 uppercase tracking-[0.12em] px-5 py-3.5 w-20">Code</th>}
                        {level === "course" && <th className="text-left text-[10px] font-bold text-slate-400 uppercase tracking-[0.12em] px-5 py-3.5 w-20">Credits</th>}
                        {level === "course" && <th className="text-left text-[10px] font-bold text-slate-400 uppercase tracking-[0.12em] px-5 py-3.5 w-24">Status</th>}
                        {level === "chapter" && <th className="text-left text-[10px] font-bold text-slate-400 uppercase tracking-[0.12em] px-5 py-3.5 w-16">Order</th>}
                        {level === "chapter" && <th className="text-left text-[10px] font-bold text-slate-400 uppercase tracking-[0.12em] px-5 py-3.5">Description</th>}
                        {level === "topic" && <th className="text-left text-[10px] font-bold text-slate-400 uppercase tracking-[0.12em] px-5 py-3.5 w-24">Difficulty</th>}
                        {level === "topic" && <th className="text-left text-[10px] font-bold text-slate-400 uppercase tracking-[0.12em] px-5 py-3.5">Description</th>}
                        {level === "subtopic" && <th className="text-left text-[10px] font-bold text-slate-400 uppercase tracking-[0.12em] px-5 py-3.5">Content Preview</th>}
                        <th className="text-right text-[10px] font-bold text-slate-400 uppercase tracking-[0.12em] px-5 py-3.5 w-28">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {paginatedItems.map((item: any, idx) => (
                        <tr
                          key={item.id}
                          className="group hover:bg-slate-50/80 transition-colors animate-in fade-in"
                          style={{ animationDelay: `${idx * 30}ms`, animationFillMode: "backwards" }}
                        >
                          <td className="px-5 py-4 text-sm text-slate-400 font-medium tabular-nums">
                            {(safeClientPage - 1) * ITEMS_PER_PAGE + idx + 1}
                          </td>
                          <td className="px-5 py-4">
                            {canDrill ? (
                              <button onClick={() => drillDown(item)}
                                className="font-bold text-slate-800 hover:text-purple-600 transition-colors text-sm flex items-center gap-1.5 group/cell">
                                {item.name || item.topic_name || item.title}
                                <ChevronRight className="h-3.5 w-3.5 text-slate-200 group-hover/cell:text-purple-400 group-hover/cell:translate-x-0.5 transition-all" />
                              </button>
                            ) : (
                              <span className="font-bold text-slate-800 text-sm">{item.title || item.name}</span>
                            )}
                          </td>

                          {level === "course" && (
                            <td className="px-5 py-4">
                              {item.code ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-slate-100 text-xs font-bold text-slate-600 font-mono tracking-wider">
                                  {item.code}
                                </span>
                              ) : <span className="text-slate-300">&mdash;</span>}
                            </td>
                          )}
                          {level === "course" && (
                            <td className="px-5 py-4 text-sm text-slate-500 tabular-nums font-medium">
                              {item.credit_hours != null ? (
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3 w-3 text-slate-400" />
                                  {item.credit_hours}h
                                </span>
                              ) : <span className="text-slate-300">&mdash;</span>}
                            </td>
                          )}
                          {level === "course" && (
                            <td className="px-5 py-4">
                              {item.is_active === false ? (
                                <Badge variant="outline" className="text-[10px] px-2 py-0.5 font-semibold text-red-500 border-red-200 bg-red-50/50 rounded-full">
                                  <AlertCircle className="h-2.5 w-2.5 mr-1" />Inactive
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="text-[10px] px-2 py-0.5 font-semibold text-emerald-600 border-emerald-200 bg-emerald-50/50 rounded-full">
                                  <CheckCircle2 className="h-2.5 w-2.5 mr-1" />Active
                                </Badge>
                              )}
                            </td>
                          )}
                          {level === "chapter" && (
                            <td className="px-5 py-4 text-sm text-slate-500 tabular-nums font-medium">
                              {item.order_index != null ? (
                                <span className="inline-flex items-center justify-center h-6 min-w-[1.5rem] px-1.5 rounded-md bg-slate-100 text-xs font-bold text-slate-600">
                                  {item.order_index}
                                </span>
                              ) : <span className="text-slate-300">&mdash;</span>}
                            </td>
                          )}
                          {level === "chapter" && (
                            <td className="px-5 py-4 text-sm text-slate-500 max-w-xs truncate">
                              {item.description || <span className="text-slate-300 italic">No description</span>}
                            </td>
                          )}
                          {level === "topic" && (
                            <td className="px-5 py-4">
                              {(item.difficulty || item.difficulty_level) ? (
                                (() => {
                                  const d = (item.difficulty || item.difficulty_level).toLowerCase();
                                  const s = DIFFICULTY_STYLES[d] || DIFFICULTY_STYLES.medium;
                                  return (
                                    <span className={cn("inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold", s.bg, s.text)}>
                                      <span className={cn("h-1.5 w-1.5 rounded-full", s.dot)} />
                                      {item.difficulty || item.difficulty_level}
                                    </span>
                                  );
                                })()
                              ) : <span className="text-slate-300">&mdash;</span>}
                            </td>
                          )}
                          {level === "topic" && (
                            <td className="px-5 py-4 text-sm text-slate-500 max-w-xs truncate">
                              {item.description || <span className="text-slate-300 italic">No description</span>}
                            </td>
                          )}
                          {level === "subtopic" && (
                            <td className="px-5 py-4 text-sm text-slate-500 max-w-sm truncate">
                              {item.content || <span className="text-slate-300 italic">No content</span>}
                            </td>
                          )}

                          <td className="px-5 py-4">
                            <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <Button variant="ghost" size="icon" onClick={() => openEdit(item)}
                                className="h-8 w-8 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50">
                                <Edit3 className="h-3.5 w-3.5" />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => handleDelete(item)}
                                className="h-8 w-8 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50">
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Footer */}
                <div className="border-t border-slate-100 bg-slate-50/30 px-5 py-3 flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-400">
                    {filteredItems.length} {filteredItems.length === 1 ? "item" : "items"}
                    {debouncedSearch && ` (filtered from ${items.length})`}
                  </p>
                  {total > 0 && !debouncedSearch && (
                    <span className="text-[10px] text-slate-300">{total} total in system</span>
                  )}
                </div>

                {/* Pagination */}
                {filteredItems.length > ITEMS_PER_PAGE && (
                  <div className="border-t border-slate-100 px-5 py-3">
                    <Pagination
                      currentPage={safeClientPage}
                      totalPages={totalPages}
                      onPageChange={setClientPage}
                      totalItems={filteredItems.length}
                      pageSize={ITEMS_PER_PAGE}
                    />
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* ═══ CRUD DIALOG ═══ */}
      <Dialog open={dialog.open} onOpenChange={(open) => !open && setDialog({ open: false, mode: "create", level: "department" })}>
        <DialogContent className="sm:max-w-lg rounded-2xl shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-black flex items-center gap-2">
              <div className={cn("h-8 w-8 rounded-xl flex items-center justify-center", theme.light)}>
                {dialog.mode === "create" ? <Plus className={cn("h-4 w-4", theme.text)} /> : <Edit3 className={cn("h-4 w-4", theme.text)} />}
              </div>
              {dialog.mode === "create" ? `Create ${LEVEL_META[level].label}` : `Edit ${LEVEL_META[level].label}`}
            </DialogTitle>
            {parentName && (
              <p className="text-sm text-slate-400 font-medium flex items-center gap-1.5 mt-1">
                <ChevronRight className="h-3 w-3 text-slate-300" />
                Under: <span className="font-bold text-slate-600">{parentName}</span>
              </p>
            )}
          </DialogHeader>

          <div className="space-y-5 py-2">
            {level === "course" && (
              <>
                <div className="space-y-2">
                  <Label className="font-bold text-sm text-slate-700">Course Name <span className="text-red-400">*</span></Label>
                  <Input value={form.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="h-11 rounded-xl border-slate-200 focus-visible:ring-2 focus-visible:ring-purple-200"
                    placeholder="e.g. Introduction to Computer Science" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="font-bold text-sm text-slate-700">Code</Label>
                    <Input value={form.code || ""} onChange={(e) => setForm({ ...form, code: e.target.value })}
                      className="h-11 rounded-xl border-slate-200 font-mono tracking-wider"
                      placeholder="e.g. CS101" />
                  </div>
                  <div className="space-y-2">
                    <Label className="font-bold text-sm text-slate-700">Credit Hours</Label>
                    <Input type="number" value={form.credit_hours || ""} onChange={(e) => setForm({ ...form, credit_hours: Number(e.target.value) })}
                      className="h-11 rounded-xl border-slate-200" min={1} max={10} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="font-bold text-sm text-slate-700">Description</Label>
                  <Textarea value={form.description || ""} onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="rounded-xl border-slate-200 resize-none focus-visible:ring-2 focus-visible:ring-purple-200" rows={3} />
                </div>
              </>
            )}
            {level === "chapter" && (
              <>
                <div className="space-y-2">
                  <Label className="font-bold text-sm text-slate-700">Chapter Name <span className="text-red-400">*</span></Label>
                  <Input value={form.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="h-11 rounded-xl border-slate-200 focus-visible:ring-2 focus-visible:ring-purple-200"
                    placeholder="e.g. Data Types & Variables" />
                </div>
                <div className="space-y-2">
                  <Label className="font-bold text-sm text-slate-700">Order Index</Label>
                  <Input type="number" value={form.order_index ?? ""} onChange={(e) => setForm({ ...form, order_index: Number(e.target.value) })}
                    className="h-11 rounded-xl border-slate-200" min={0} />
                </div>
                <div className="space-y-2">
                  <Label className="font-bold text-sm text-slate-700">Description</Label>
                  <Textarea value={form.description || ""} onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="rounded-xl border-slate-200 resize-none focus-visible:ring-2 focus-visible:ring-purple-200" rows={3} />
                </div>
              </>
            )}
            {level === "topic" && (
              <>
                <div className="space-y-2">
                  <Label className="font-bold text-sm text-slate-700">Topic Name <span className="text-red-400">*</span></Label>
                  <Input value={form.name || form.topic_name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="h-11 rounded-xl border-slate-200 focus-visible:ring-2 focus-visible:ring-purple-200"
                    placeholder="e.g. Primitive Data Types" />
                </div>
                <div className="space-y-2">
                  <Label className="font-bold text-sm text-slate-700">Description</Label>
                  <Textarea value={form.description || ""} onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="rounded-xl border-slate-200 resize-none focus-visible:ring-2 focus-visible:ring-purple-200" rows={3} />
                </div>
              </>
            )}
            {level === "subtopic" && (
              <>
                <div className="space-y-2">
                  <Label className="font-bold text-sm text-slate-700">Subtopic Title <span className="text-red-400">*</span></Label>
                  <Input value={form.title || form.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value, title: e.target.value })}
                    className="h-11 rounded-xl border-slate-200 focus-visible:ring-2 focus-visible:ring-purple-200"
                    placeholder="e.g. Integer Types in Java" />
                </div>
                <div className="space-y-2">
                  <Label className="font-bold text-sm text-slate-700">Content</Label>
                  <Textarea value={form.content || ""} onChange={(e) => setForm({ ...form, content: e.target.value })}
                    className="rounded-xl border-slate-200 resize-none focus-visible:ring-2 focus-visible:ring-purple-200" rows={4} />
                </div>
              </>
            )}
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDialog({ open: false, mode: "create", level: "department" })}
              className="rounded-xl font-semibold border-slate-200 h-11 px-6">
              Cancel
            </Button>
            <Button onClick={handleSave}
              className="rounded-xl bg-[#594fb6] hover:bg-[#483f9a] font-semibold shadow-lg shadow-purple-200/50 h-11 px-6">
              {dialog.mode === "create" ? (
                <><Plus className="mr-1.5 h-4 w-4" />Create</>
              ) : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
