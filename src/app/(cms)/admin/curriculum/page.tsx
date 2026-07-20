"use client";

import React, { useEffect, useState, useCallback } from "react";
import { departmentApi, courseApi, chapterApi, topicApi, subtopicApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  Building2, BookOpen, FileText, Plus, Loader2, Search,
  Edit3, Trash2, ChevronRight, GraduationCap, Layers, BookMarked, FolderTree, ArrowLeft, List,
  Globe
} from "lucide-react";
import { Pagination } from "@/components/ui/pagination";

const GRADES = [
  { id: 1, label: "Grade 1", needsRegion: false },
  { id: 2, label: "Grade 2", needsRegion: false },
  { id: 3, label: "Grade 3", needsRegion: false },
  { id: 4, label: "Grade 4", needsRegion: false },
  { id: 5, label: "Grade 5", needsRegion: false },
  { id: 6, label: "Grade 6", needsRegion: true },
  { id: 7, label: "Grade 7", needsRegion: true },
  { id: 8, label: "Grade 8", needsRegion: true },
  { id: 9, label: "Grade 9", needsRegion: false },
  { id: 10, label: "Grade 10", needsRegion: false },
  { id: 11, label: "Grade 11", needsRegion: false },
  { id: 12, label: "Grade 12", needsRegion: false },
];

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

const GRADES_REQUIRING_REGION = new Set(GRADES.filter((g) => g.needsRegion).map((g) => g.id));

type LevelType = "department" | "course" | "chapter" | "topic" | "subtopic";

const LEVEL_META: Record<LevelType, { icon: any; label: string; plural: string }> = {
  department: { icon: Building2, label: "Department", plural: "Departments" },
  course: { icon: BookOpen, label: "Course", plural: "Courses" },
  chapter: { icon: FileText, label: "Chapter", plural: "Chapters" },
  topic: { icon: Layers, label: "Topic", plural: "Topics" },
  subtopic: { icon: BookMarked, label: "Subtopic", plural: "Subtopics" },
};

const CHILD_OF: Record<LevelType, LevelType | null> = {
  department: null,
  course: "department",
  chapter: "course",
  topic: "chapter",
  subtopic: "topic",
};

let cachedDepartments: any[] | null = null;

const ROUTE_FETCHERS: Record<string, (parentId: number, page: number) => Promise<{ items: any[]; total: number }>> = {
  department: async () => {
    if (cachedDepartments) {
      return { items: cachedDepartments, total: cachedDepartments.length };
    }
    const res = await departmentApi.getAll();
    const items = Array.isArray(res) ? res : [];
    cachedDepartments = items;
    return { items, total: items.length };
  },
  course: async (parentId, page) => {
    const res = await courseApi.getAll({ department_id: parentId, per_page: 20 });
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
  open: boolean;
  mode: "create" | "edit";
  level: LevelType;
  parentId?: number;
  parentName?: string;
  item?: any;
}

const DIALOG_FIELDS: Record<LevelType, { fields: string[] }> = {
  department: { fields: [] },
  course: { fields: ["name", "code", "credit_hours", "description"] },
  chapter: { fields: ["name", "order_index", "description"] },
  topic: { fields: ["name", "description"] },
  subtopic: { fields: ["title", "content"] },
};

export default function CurriculumPage() {
  const [selectedGrade, setSelectedGrade] = useState<number | null>(null);
  const [selectedRegion, setSelectedRegion] = useState<string | null>(null);

  const [level, setLevel] = useState<LevelType>("department");
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const needsRegion = selectedGrade !== null && GRADES_REQUIRING_REGION.has(selectedGrade);
  const showRegionGate = needsRegion && selectedRegion === null;
  const canBrowse = selectedGrade !== null && !showRegionGate;

  const resetSelection = () => {
    setSelectedGrade(null);
    setSelectedRegion(null);
    setPath([]);
    setLevel("department");
    setSearch("");
  };

  // Breadcrumb path
  const [path, setPath] = useState<{ level: LevelType; id: number; name: string }[]>([]);

  const [dialog, setDialog] = useState<CrudDialog>({ open: false, mode: "create", level: "department" });
  const [form, setForm] = useState<Record<string, any>>({});
  const [clientPage, setClientPage] = useState(1);

  // Store parent names for dialog context
  const parentName = path.length > 0 ? path[path.length - 1]?.name : "";

  const currentParentId = path.length > 0 ? path[path.length - 1]?.id : undefined;

  const fetchItems = useCallback(async (lvl: LevelType, parentId?: number, pg = 1) => {
    setLoading(true);
    try {
      const fetcher = ROUTE_FETCHERS[lvl];
      if (!fetcher) return;
      const { items: data, total: t } = parentId ? await fetcher(parentId, pg) : await fetcher(0, pg);
      setItems(data);
      setTotal(t);
      setPage(pg);
    } catch (err: any) {
      toast.error(`Failed to load ${LEVEL_META[lvl].plural.toLowerCase()}`);
      console.error(err);
      setItems([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load or when navigating
  useEffect(() => {
    if (!canBrowse) return;
    const parentId = path.length > 0 ? path[path.length - 1].id : undefined;
    fetchItems(level, parentId);
  }, [level, path, fetchItems, canBrowse]);

  const drillDown = (item: any) => {
    const nextLevel: Record<string, LevelType> = {
      department: "course",
      course: "chapter",
      chapter: "topic",
      topic: "subtopic",
    };
    const nl = nextLevel[level];
    if (!nl) return;
    setPath((prev) => [...prev, { level, id: item.id, name: item.name || item.topic_name || item.title }]);
    setLevel(nl);
    setSearch("");
  };

  const goBack = () => {
    if (path.length === 0) return;
    const newPath = [...path];
    const prev = newPath.pop()!;
    setPath(newPath);
    setLevel(prev.level);
    setSearch("");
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
          const topicData = isEdit
            ? { name: form.topic_name || form.name, description: form.description }
            : { name: form.name || form.topic_name, chapter_id: Number(currentParentId), description: form.description };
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
      fetchItems(level, currentParentId);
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
      fetchItems(level, currentParentId);
    } catch (err: any) {
      toast.error("Failed to delete");
    }
  };

  const meta = LEVEL_META[level];
  const canAdd = level !== "department";
  const canDrill = level !== "subtopic";

  const filteredItems = items.filter((item) => {
    if (!search) return true;
    const s = search.toLowerCase();
    const name = (item.name || item.topic_name || item.title || "").toLowerCase();
    return name.includes(s);
  });

  const ITEMS_PER_PAGE = 10;
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / ITEMS_PER_PAGE));
  const safeClientPage = Math.min(clientPage, totalPages);
  const paginatedItems = filteredItems.slice((safeClientPage - 1) * ITEMS_PER_PAGE, safeClientPage * ITEMS_PER_PAGE);

  // Reset to page 1 when search, level, or path changes
  useEffect(() => {
    setClientPage(1);
  }, [search, level, path]);

  return (
    <div className="min-h-screen bg-[#f9fafb] pb-20">
      <div className="max-w-6xl mx-auto">

        {/* Grade Selection Screen */}
        {selectedGrade === null && (
          <div className="py-12">
            <div className="flex items-center gap-3 mb-8">
              <div className="h-10 w-10 rounded-xl bg-purple-50 flex items-center justify-center">
                <GraduationCap className="h-5 w-5 text-[#594fb6]" />
              </div>
              <div>
                <h1 className="text-2xl font-black text-slate-900 tracking-tight">Curriculum</h1>
                <p className="text-xs text-slate-400 font-medium">Select a grade to begin</p>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {GRADES.map((grade) => (
                <button
                  key={grade.id}
                  onClick={() => setSelectedGrade(grade.id)}
                  className="group flex flex-col items-center justify-center gap-3 p-8 rounded-2xl border-2 border-slate-100 bg-white hover:border-[#594fb6] hover:shadow-lg hover:shadow-purple-100 transition-all duration-200"
                >
                  <div className="h-14 w-14 rounded-2xl bg-purple-50 group-hover:bg-[#594fb6] flex items-center justify-center transition-colors">
                    <GraduationCap className="h-7 w-7 text-[#594fb6] group-hover:text-white transition-colors" />
                  </div>
                  <span className="text-lg font-black text-slate-800">{grade.label}</span>
                  {grade.needsRegion && (
                    <Badge variant="secondary" className="rounded-lg text-[10px] px-2 py-0.5 font-bold bg-amber-50 text-amber-700">
                      Region required
                    </Badge>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Region Selection Gate */}
        {showRegionGate && (
          <div className="py-12">
            <div className="flex items-center gap-3 mb-2">
              <Button variant="ghost" size="icon" onClick={() => setSelectedGrade(null)} className="h-8 w-8 rounded-xl">
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-purple-50 flex items-center justify-center">
                  <Globe className="h-5 w-5 text-[#594fb6]" />
                </div>
                <div>
                  <h1 className="text-2xl font-black text-slate-900 tracking-tight">Select Region</h1>
                  <p className="text-xs text-slate-400 font-medium">Choose a region for Grade {selectedGrade} curriculum</p>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-8">
              {REGIONS.map((region) => (
                <button
                  key={region}
                  onClick={() => setSelectedRegion(region)}
                  className="group flex items-center gap-3 p-5 rounded-2xl border-2 border-slate-100 bg-white hover:border-[#594fb6] hover:shadow-lg hover:shadow-purple-100 transition-all duration-200 text-left"
                >
                  <div className="h-10 w-10 rounded-xl bg-purple-50 group-hover:bg-[#594fb6] flex items-center justify-center flex-shrink-0 transition-colors">
                    <Globe className="h-5 w-5 text-[#594fb6] group-hover:text-white transition-colors" />
                  </div>
                  <span className="font-bold text-sm text-slate-800">{region}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Main Curriculum Browser */}
        {canBrowse && (
          <>
            {/* Selection Banner */}
            <div className="flex items-center gap-3 mt-6 mb-4 p-3 rounded-xl bg-purple-50 border border-purple-100">
              <GraduationCap className="h-4 w-4 text-[#594fb6]" />
              <span className="text-sm font-bold text-[#594fb6]">
                {GRADES.find((g) => g.id === selectedGrade)?.label}
              </span>
              {selectedRegion && (
                <>
                  <span className="text-slate-300">|</span>
                  <Globe className="h-4 w-4 text-[#594fb6]" />
                  <span className="text-sm font-bold text-[#594fb6]">{selectedRegion}</span>
                </>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={resetSelection}
                className="ml-auto h-7 rounded-lg text-xs font-bold text-slate-400 hover:text-slate-700"
              >
                Change
              </Button>
            </div>

            {/* Breadcrumbs */}
            <div className="flex items-center gap-2 text-sm text-slate-400 mb-4">
              {path.length > 0 && (
                <Button variant="ghost" size="icon" onClick={goBack} className="h-8 w-8 rounded-xl">
                  <ArrowLeft className="h-4 w-4" />
                </Button>
              )}
              <button onClick={() => { setPath([]); setLevel("department"); setSearch(""); }} className="hover:text-[#594fb6] transition-colors font-medium">
                Departments
              </button>
              {path.map((p, i) => (
                <React.Fragment key={i}>
                  <ChevronRight className="h-3.5 w-3.5" />
                  <button
                    onClick={() => {
                      setPath(path.slice(0, i + 1));
                      setLevel(CHILD_OF[p.level] || "department");
                      setSearch("");
                    }}
                    className="hover:text-[#594fb6] transition-colors font-medium"
                  >
                    {p.name}
                  </button>
                </React.Fragment>
              ))}
              <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
              <span className="text-slate-800 font-bold">{meta.plural}</span>
            </div>

            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-purple-50 flex items-center justify-center">
                  <meta.icon className="h-5 w-5 text-[#594fb6]" />
                </div>
                <div>
                  <h1 className="text-2xl font-black text-slate-900 tracking-tight">{meta.plural}</h1>
                  {parentName && <p className="text-xs text-slate-400 font-medium">Under: {parentName}</p>}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder={`Search ${meta.plural.toLowerCase()}...`}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-9 h-10 w-64 rounded-xl border-slate-200 bg-white text-sm"
                  />
                </div>
                {canAdd && (
                  <Button onClick={openCreate} className="h-10 rounded-xl bg-[#594fb6] hover:bg-[#483f9a] font-bold shadow-lg shadow-purple-200 text-sm">
                    <Plus className="mr-1.5 h-4 w-4" />
                    Add {meta.label}
                  </Button>
                )}
              </div>
            </div>

            {/* Table */}
            {loading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="h-8 w-8 animate-spin text-[#594fb6]" />
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-slate-400 bg-white rounded-2xl border border-slate-100">
                <List className="h-12 w-12 mb-3 text-slate-200" />
                <p className="text-base font-bold">{search ? "No results match your search" : `No ${meta.plural.toLowerCase()} found`}</p>
                {!search && canAdd && (
                  <Button onClick={openCreate} variant="outline" className="mt-4 rounded-xl font-bold text-sm">
                    <Plus className="mr-1.5 h-4 w-4" />
                    Add First {meta.label}
                  </Button>
                )}
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/50">
                        <th className="text-left text-xs font-bold text-slate-500 uppercase tracking-wider px-5 py-3 w-12">#</th>
                        <th className="text-left text-xs font-bold text-slate-500 uppercase tracking-wider px-5 py-3">Name</th>

                        {level === "course" && <th className="text-left text-xs font-bold text-slate-500 uppercase tracking-wider px-5 py-3">Code</th>}
                        {level === "course" && <th className="text-left text-xs font-bold text-slate-500 uppercase tracking-wider px-5 py-3">Credits</th>}
                        {level === "course" && <th className="text-left text-xs font-bold text-slate-500 uppercase tracking-wider px-5 py-3">Status</th>}
                        {level === "chapter" && <th className="text-left text-xs font-bold text-slate-500 uppercase tracking-wider px-5 py-3">Order</th>}
                        {level === "chapter" && <th className="text-left text-xs font-bold text-slate-500 uppercase tracking-wider px-5 py-3">Description</th>}
                        {level === "topic" && <th className="text-left text-xs font-bold text-slate-500 uppercase tracking-wider px-5 py-3">Difficulty</th>}
                        {level === "topic" && <th className="text-left text-xs font-bold text-slate-500 uppercase tracking-wider px-5 py-3">Description</th>}
                        {level === "subtopic" && <th className="text-left text-xs font-bold text-slate-500 uppercase tracking-wider px-5 py-3">Content Preview</th>}

                        <th className="text-right text-xs font-bold text-slate-500 uppercase tracking-wider px-5 py-3 w-40">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {paginatedItems.map((item: any, idx) => (
                        <tr key={item.id} className="hover:bg-slate-50/50 transition-colors group">
                          <td className="px-5 py-3.5 text-sm text-slate-400 font-medium tabular-nums">{(safeClientPage - 1) * ITEMS_PER_PAGE + idx + 1}</td>

                          {/* Name - clickable */}
                          <td className="px-5 py-3.5">
                            {canDrill ? (
                              <button
                                onClick={() => drillDown(item)}
                                className="font-bold text-slate-800 hover:text-[#594fb6] transition-colors text-sm flex items-center gap-1.5"
                              >
                                {item.name || item.topic_name || item.title}
                                <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
                              </button>
                            ) : (
                              <span className="font-bold text-slate-800 text-sm">{item.title || item.name}</span>
                            )}
                          </td>

                          {/* Level-specific columns */}
                          {level === "course" && (
                            <td className="px-5 py-3.5 text-sm">
                              {item.code ? <Badge variant="secondary" className="rounded-lg px-2 py-0.5 text-xs font-bold">{item.code}</Badge> : <span className="text-slate-300">-</span>}
                            </td>
                          )}
                          {level === "course" && (
                            <td className="px-5 py-3.5 text-sm text-slate-500 tabular-nums">{item.credit_hours != null ? `${item.credit_hours}h` : <span className="text-slate-300">-</span>}</td>
                          )}
                          {level === "course" && (
                            <td className="px-5 py-3.5">
                              {item.is_active === false ? (
                                <Badge variant="outline" className="text-[10px] px-2 py-0.5 text-red-500 border-red-200">Inactive</Badge>
                              ) : (
                                <Badge variant="outline" className="text-[10px] px-2 py-0.5 text-emerald-600 border-emerald-200">Active</Badge>
                              )}
                            </td>
                          )}
                          {level === "chapter" && (
                            <td className="px-5 py-3.5 text-sm text-slate-500 tabular-nums font-medium">{item.order_index != null ? item.order_index : <span className="text-slate-300">-</span>}</td>
                          )}
                          {level === "chapter" && (
                            <td className="px-5 py-3.5 text-sm text-slate-500 max-w-xs truncate">{item.description || <span className="text-slate-300">-</span>}</td>
                          )}
                          {level === "topic" && (
                            <td className="px-5 py-3.5">
                              {(item.difficulty || item.difficulty_level) ? (
                                <Badge
                                  variant="secondary"
                                  className={`rounded-lg text-[10px] px-2 py-0.5 font-bold ${
                                    (item.difficulty || item.difficulty_level) === "easy" || (item.difficulty || item.difficulty_level) === "beginner"
                                      ? "bg-emerald-50 text-emerald-700"
                                      : (item.difficulty || item.difficulty_level) === "medium" || (item.difficulty || item.difficulty_level) === "intermediate"
                                      ? "bg-amber-50 text-amber-700"
                                      : "bg-red-50 text-red-700"
                                  }`}
                                >
                                  {item.difficulty || item.difficulty_level}
                                </Badge>
                              ) : <span className="text-slate-300">-</span>}
                            </td>
                          )}
                          {level === "topic" && (
                            <td className="px-5 py-3.5 text-sm text-slate-500 max-w-xs truncate">{item.description || <span className="text-slate-300">-</span>}</td>
                          )}
                          {level === "subtopic" && (
                            <td className="px-5 py-3.5 text-sm text-slate-500 max-w-sm truncate">{item.content || <span className="text-slate-300">-</span>}</td>
                          )}

                          {/* Actions */}
                          <td className="px-5 py-3.5">
                            <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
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
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Footer */}
                <div className="border-t border-slate-100 bg-slate-50/30 px-5 py-2.5">
                  <p className="text-xs font-medium text-slate-400">
                    {filteredItems.length} {filteredItems.length === 1 ? "item" : "items"}
                    {search && items.length !== filteredItems.length && ` of ${items.length} total`}
                    {total > 0 && !search && ` (${total} total)`}
                  </p>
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

      {/* Create/Edit Dialog */}
      <Dialog open={dialog.open} onOpenChange={(open) => !open && setDialog({ open: false, mode: "create", level: "department" })}>
        <DialogContent className="sm:max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-black">
              {dialog.mode === "create" ? `Create ${LEVEL_META[level].label}` : `Edit ${LEVEL_META[level].label}`}
            </DialogTitle>
            <DialogDescription className="sr-only">{dialog.mode === "create" ? "Fill in the details to create a new item" : "Update the details of this item"}</DialogDescription>
            {parentName && <p className="text-sm text-slate-400 font-medium">Under: {parentName}</p>}
          </DialogHeader>

          <div className="space-y-4 py-4">
            {level === "course" && (
              <>
                <div className="space-y-2">
                  <Label className="font-bold text-slate-700">Course Name *</Label>
                  <Input value={form.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-11 rounded-xl border-slate-200" placeholder="e.g. Introduction to Computer Science" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="font-bold text-slate-700">Code</Label>
                    <Input value={form.code || ""} onChange={(e) => setForm({ ...form, code: e.target.value })} className="h-11 rounded-xl border-slate-200" placeholder="e.g. CS101" />
                  </div>
                  <div className="space-y-2">
                    <Label className="font-bold text-slate-700">Credit Hours</Label>
                    <Input type="number" value={form.credit_hours || ""} onChange={(e) => setForm({ ...form, credit_hours: Number(e.target.value) })} className="h-11 rounded-xl border-slate-200" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="font-bold text-slate-700">Description</Label>
                  <Textarea value={form.description || ""} onChange={(e) => setForm({ ...form, description: e.target.value })} className="rounded-xl border-slate-200 resize-none" rows={3} />
                </div>
              </>
            )}
            {level === "chapter" && (
              <>
                <div className="space-y-2">
                  <Label className="font-bold text-slate-700">Chapter Name *</Label>
                  <Input value={form.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-11 rounded-xl border-slate-200" placeholder="e.g. Data Types & Variables" />
                </div>
                <div className="space-y-2">
                  <Label className="font-bold text-slate-700">Order Index</Label>
                  <Input type="number" value={form.order_index ?? ""} onChange={(e) => setForm({ ...form, order_index: Number(e.target.value) })} className="h-11 rounded-xl border-slate-200" placeholder="0" />
                </div>
                <div className="space-y-2">
                  <Label className="font-bold text-slate-700">Description</Label>
                  <Textarea value={form.description || ""} onChange={(e) => setForm({ ...form, description: e.target.value })} className="rounded-xl border-slate-200 resize-none" rows={3} />
                </div>
              </>
            )}
            {level === "topic" && (
              <>
                <div className="space-y-2">
                  <Label className="font-bold text-slate-700">Topic Name *</Label>
                  <Input value={form.name || form.topic_name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-11 rounded-xl border-slate-200" placeholder="e.g. Primitive Data Types" />
                </div>
                <div className="space-y-2">
                  <Label className="font-bold text-slate-700">Description</Label>
                  <Textarea value={form.description || ""} onChange={(e) => setForm({ ...form, description: e.target.value })} className="rounded-xl border-slate-200 resize-none" rows={3} />
                </div>
              </>
            )}
            {level === "subtopic" && (
              <>
                <div className="space-y-2">
                  <Label className="font-bold text-slate-700">Subtopic Title *</Label>
                  <Input value={form.title || form.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value, title: e.target.value })} className="h-11 rounded-xl border-slate-200" placeholder="e.g. Integer Types in Java" />
                </div>
                <div className="space-y-2">
                  <Label className="font-bold text-slate-700">Content</Label>
                  <Textarea value={form.content || ""} onChange={(e) => setForm({ ...form, content: e.target.value })} className="rounded-xl border-slate-200 resize-none" rows={4} />
                </div>
              </>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog({ open: false, mode: "create", level: "department" })} className="rounded-xl font-bold">
              Cancel
            </Button>
            <Button onClick={handleSave} className="rounded-xl bg-[#594fb6] hover:bg-[#483f9a] font-bold shadow-lg shadow-purple-100">
              {dialog.mode === "create" ? "Create" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
