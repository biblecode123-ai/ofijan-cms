"use client";

import React, { useEffect, useState, useCallback } from "react";
import { departmentApi, courseApi, chapterApi, topicApi, subtopicApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  Building2, BookOpen, FileText, List, Plus, Loader2,
  ChevronRight, ChevronDown, GraduationCap, Layers, BookMarked, Search,
  Edit3, Trash2, Minus, FolderTree
} from "lucide-react";

type LevelType = "department" | "course" | "chapter" | "topic" | "subtopic";

const LEVEL_CONFIG: Record<LevelType, { icon: any; label: string; plural: string }> = {
  department: { icon: Building2, label: "Department", plural: "Departments" },
  course: { icon: BookOpen, label: "Course", plural: "Courses" },
  chapter: { icon: FileText, label: "Chapter", plural: "Chapters" },
  topic: { icon: Layers, label: "Topic", plural: "Topics" },
  subtopic: { icon: BookMarked, label: "Subtopic", plural: "Subtopics" },
};

const CHILD_TYPE: Record<LevelType, LevelType | null> = {
  department: "course",
  course: "chapter",
  chapter: "topic",
  topic: "subtopic",
  subtopic: null,
};

const PARENT_TYPE: Record<LevelType, LevelType | null> = {
  department: null,
  course: "department",
  chapter: "course",
  topic: "chapter",
  subtopic: "topic",
};

interface CrudDialog {
  open: boolean;
  mode: "create" | "edit";
  level: LevelType;
  parentId?: number;
  parentName?: string;
  item?: any;
}

const PER_PAGE = 20;

export default function CurriculumPage() {
  const [departments, setDepartments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Tree expansion & children state
  // key = "department-5" | "course-12" etc.
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [children, setChildren] = useState<Record<string, { items: any[]; page: number; total: number; loading: boolean; loaded: boolean }>>({});

  const [dialog, setDialog] = useState<CrudDialog>({ open: false, mode: "create", level: "department" });
  const [form, setForm] = useState<Record<string, any>>({});

  const toggleExpand = useCallback((type: LevelType, id: number) => {
    const key = `${type}-${id}`;
    setExpanded((prev) => {
      const next = { ...prev };
      if (next[key]) {
        delete next[key];
      } else {
        next[key] = true;
      }
      return next;
    });
  }, []);

  const loadChildren = useCallback(async (type: LevelType, id: number, page = 1) => {
    const key = `${type}-${id}`;
    const childType = CHILD_TYPE[type];
    if (!childType) return;

    setChildren((prev) => ({
      ...prev,
      [key]: { ...prev[key], items: page === 1 ? [] : prev[key]?.items || [], loading: true, loaded: false, page, total: prev[key]?.total || 0 },
    }));

    try {
      let result: any[];
      let total = 0;

      switch (childType) {
        case "course": {
          const res = await courseApi.getAll({ department_id: id, per_page: PER_PAGE });
          const data = res?.data || res || [];
          result = Array.isArray(data) ? data : [];
          total = res?.meta?.total || res?.total || result.length;
          break;
        }
        case "chapter": {
          const res = await chapterApi.getAll({ course_id: id, per_page: PER_PAGE });
          const data = res?.data || res || [];
          result = Array.isArray(data) ? data : [];
          total = res?.meta?.total || res?.total || result.length;
          break;
        }
        case "topic": {
          const res = await topicApi.getAll({ chapter_id: id, per_page: PER_PAGE });
          const data = res?.data || res || [];
          result = Array.isArray(data) ? data : [];
          total = res?.meta?.total || res?.total || result.length;
          break;
        }
        case "subtopic": {
          const res = await subtopicApi.getAll({ topic_id: id, per_page: PER_PAGE });
          const data = res?.data || res || [];
          result = Array.isArray(data) ? data : [];
          total = res?.meta?.total || res?.total || result.length;
          break;
        }
        default:
          result = [];
      }

      setChildren((prev) => ({
        ...prev,
        [key]: {
          items: page === 1 ? result : [...(prev[key]?.items || []), ...result],
          page,
          total,
          loading: false,
          loaded: true,
        },
      }));
    } catch (err: any) {
      toast.error(`Failed to load ${CHILD_TYPE[type]}s`);
      console.error(err);
      setChildren((prev) => ({
        ...prev,
        [key]: { items: [], page, total: 0, loading: false, loaded: true },
      }));
    }
  }, []);

  const handleLoadMore = useCallback((type: LevelType, id: number) => {
    const key = `${type}-${id}`;
    const state = children[key];
    if (!state) return;
    loadChildren(type, id, state.page + 1);
  }, [children, loadChildren]);

  // When a node is expanded, load children if not yet loaded
  useEffect(() => {
    const loadMissing = async () => {
      for (const key of Object.keys(expanded)) {
        const state = children[key];
        if (!state || (!state.loaded && !state.loading)) {
          const [type, idStr] = key.split("-");
          loadChildren(type as LevelType, Number(idStr));
        }
      }
    };
    loadMissing();
  }, [expanded, children, loadChildren]);

  // Fetch all departments on mount
  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const depts = await departmentApi.getAllSimple();
        setDepartments(Array.isArray(depts) ? depts : []);
      } catch (err: any) {
        toast.error("Failed to load departments");
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filteredDepartments = departments.filter((d) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      (d.name || "").toLowerCase().includes(s) ||
      (d.college?.name || "").toLowerCase().includes(s)
    );
  });

  const openCreate = (level: LevelType, parentId?: number, parentName?: string) => {
    const defaults: Record<string, any> = {};
    if (level === "course" && parentId) defaults.department_ids = [parentId];
    if (level === "chapter" && parentId) defaults.course_id = parentId;
    if (level === "topic" && parentId) defaults.chapter_id = parentId;
    if (level === "subtopic" && parentId) defaults.topic_id = parentId;
    setForm(defaults);
    setDialog({ open: true, mode: "create", level, parentId, parentName });
  };

  const openEdit = (level: LevelType, item: any) => {
    setForm({ ...item });
    setDialog({ open: true, mode: "edit", level, item });
  };

  const refreshParent = (level: LevelType, parentId?: number) => {
    if (!parentId) {
      // Refresh departments root
      departmentApi.getAllSimple().then((depts) => {
        setDepartments(Array.isArray(depts) ? depts : []);
      });
      return;
    }
    const parentType = PARENT_TYPE[level];
    if (parentType) {
      // Clear so it reloads
      const key = `${parentType}-${parentId}`;
      setChildren((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      // Re-expand triggers reload
      setExpanded((prev) => {
        const next = { ...prev };
        next[key] = true;
        return next;
      });
    }
  };

  const handleSave = async () => {
    try {
      const isEdit = dialog.mode === "edit" && dialog.item;
      switch (dialog.level) {
        case "course": {
          if (isEdit) {
            await courseApi.update(dialog.item.id, form);
            toast.success("Course updated");
          } else {
            await courseApi.create({ ...form, department_id: Number(dialog.parentId) });
            toast.success("Course created");
          }
          refreshParent("course", dialog.parentId);
          break;
        }
        case "chapter": {
          if (isEdit) {
            await chapterApi.update(dialog.item.id, form);
            toast.success("Chapter updated");
          } else {
            await chapterApi.create({ ...form, course_id: Number(dialog.parentId) });
            toast.success("Chapter created");
          }
          refreshParent("chapter", dialog.parentId);
          break;
        }
        case "topic": {
          const topicData = isEdit
            ? { name: form.topic_name || form.name, description: form.description }
            : { name: form.name || form.topic_name, chapter_id: Number(dialog.parentId), description: form.description };
          if (isEdit) {
            await topicApi.update(dialog.item.id, topicData);
            toast.success("Topic updated");
          } else {
            await topicApi.create(topicData);
            toast.success("Topic created");
          }
          refreshParent("topic", dialog.parentId);
          break;
        }
        case "subtopic": {
          const subData = isEdit
            ? { title: form.title || form.name, content: form.content }
            : { title: form.name || form.title, topic_id: Number(dialog.parentId), content: form.content };
          if (isEdit) {
            await subtopicApi.update(dialog.item.id, subData);
            toast.success("Subtopic updated");
          } else {
            await subtopicApi.create(subData);
            toast.success("Subtopic created");
          }
          refreshParent("subtopic", dialog.parentId);
          break;
        }
      }
      setDialog({ open: false, mode: "create", level: "department" });
    } catch (err: any) {
      toast.error(err?.message || "Failed to save");
    }
  };

  const handleDelete = async (level: LevelType, item: any) => {
    if (!confirm(`Delete this ${level}? This cannot be undone.`)) return;
    try {
      switch (level) {
        case "course": await courseApi.delete(item.id); break;
        case "chapter": await chapterApi.delete(item.id); break;
        case "topic": await topicApi.delete(item.id); break;
        case "subtopic": await subtopicApi.delete(item.id); break;
      }
      toast.success(`${level} deleted`);
      // Find parent from the item
      const parentId = item.department_id || item.course_id || item.chapter_id || item.topic_id;
      refreshParent(level, parentId);
    } catch (err: any) {
      toast.error("Failed to delete");
    }
  };

  const renderChildren = (parentType: LevelType, parentId: number, depth: number) => {
    const key = `${parentType}-${parentId}`;
    if (!expanded[key]) return null;

    const state = children[key];
    const childType = CHILD_TYPE[parentType];
    if (!childType) return null;

    if (!state || state.loading) {
      return (
        <div className="flex items-center gap-2 py-2" style={{ paddingLeft: `${depth * 24 + 48}px` }}>
          <Loader2 className="h-4 w-4 animate-spin text-[#594fb6]" />
          <span className="text-sm text-slate-400">Loading {LEVEL_CONFIG[childType].plural.toLowerCase()}...</span>
        </div>
      );
    }

    if (state.items.length === 0) {
      return (
        <div className="flex items-center justify-between py-2" style={{ paddingLeft: `${depth * 24 + 48}px` }}>
          <span className="text-sm text-slate-400">No {LEVEL_CONFIG[childType].plural.toLowerCase()} found</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => openCreate(childType, parentId)}
            className="h-7 rounded-lg text-xs font-bold text-[#594fb6] hover:bg-purple-50"
          >
            <Plus className="mr-1 h-3 w-3" />
            Add {LEVEL_CONFIG[childType].label}
          </Button>
        </div>
      );
    }

    return (
      <>
        {state.items.map((child: any) => (
          <React.Fragment key={`${childType}-${child.id}`}>
            <TreeRow
              item={child}
              type={childType}
              depth={depth + 1}
              expanded={expanded}
              childrenState={children}
              onToggle={toggleExpand}
              onLoadChildren={loadChildren}
              onEdit={(item) => openEdit(childType, item)}
              onDelete={(item) => handleDelete(childType, item)}
              onCreateChild={(parentId) => {
                const ct = CHILD_TYPE[childType];
                if (ct) openCreate(ct, parentId, child.name || child.topic_name || child.title);
              }}
              onLoadMore={handleLoadMore}
            />
            {renderChildren(childType, child.id, depth + 1)}
          </React.Fragment>
        ))}
        {state.total > state.items.length && (
          <div style={{ paddingLeft: `${(depth + 1) * 24 + 48}px` }} className="py-1.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleLoadMore(parentType, parentId)}
              className="h-7 rounded-lg text-xs font-bold text-[#594fb6] hover:bg-purple-50"
            >
              <Plus className="mr-1 h-3 w-3" />
              Show {Math.min(PER_PAGE, state.total - state.items.length)} more ({state.items.length} of {state.total})
            </Button>
          </div>
        )}
      </>
    );
  };

  return (
    <div className="min-h-screen bg-[#f9fafb] pb-20">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-purple-50 flex items-center justify-center">
              <FolderTree className="h-5 w-5 text-[#594fb6]" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">Curriculum</h1>
              <p className="text-xs text-slate-400 font-medium">Departments &gt; Courses &gt; Chapters &gt; Topics &gt; Subtopics</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search departments..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 h-10 w-64 rounded-xl border-slate-200 bg-white text-sm"
              />
            </div>
          </div>
        </div>

        {/* Tree */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-[#594fb6]" />
          </div>
        ) : filteredDepartments.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400 bg-white rounded-2xl border border-slate-100">
            <List className="h-12 w-12 mb-3 text-slate-200" />
            <p className="text-base font-bold">{search ? "No departments match your search" : "No departments found"}</p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="divide-y divide-slate-50">
              {filteredDepartments.map((dept) => (
                <div key={dept.id}>
                  <TreeRow
                    item={dept}
                    type="department"
                    depth={0}
                    expanded={expanded}
                    childrenState={children}
                    onToggle={toggleExpand}
                    onLoadChildren={loadChildren}
                    onEdit={(item) => openEdit("course", item)}
                    onDelete={(item) => handleDelete("course", item)}
                    onCreateChild={(parentId) => openCreate("course", parentId, dept.name)}
                    onLoadMore={handleLoadMore}
                  />
                  {renderChildren("department", dept.id, 0)}
                </div>
              ))}
            </div>

            <div className="border-t border-slate-100 bg-slate-50/30 px-5 py-2.5">
              <p className="text-xs font-medium text-slate-400">
                {filteredDepartments.length} {filteredDepartments.length === 1 ? "department" : "departments"}
                {search && departments.length !== filteredDepartments.length && ` of ${departments.length} total`}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Create/Edit Dialog */}
      <Dialog open={dialog.open} onOpenChange={(open) => !open && setDialog({ open: false, mode: "create", level: "department" })}>
        <DialogContent className="sm:max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-black">
              {dialog.mode === "create" ? `Create ${LEVEL_CONFIG[dialog.level].label}` : `Edit ${LEVEL_CONFIG[dialog.level].label}`}
            </DialogTitle>
            {dialog.parentName && (
              <p className="text-sm text-slate-400 font-medium">in {dialog.parentName}</p>
            )}
          </DialogHeader>

          <div className="space-y-4 py-4">
            {dialog.level === "course" && (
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

            {dialog.level === "chapter" && (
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

            {dialog.level === "topic" && (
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

            {dialog.level === "subtopic" && (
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

// ─── Tree Row Component ──────────────────────────────────────────────────────────

interface TreeRowProps {
  item: any;
  type: LevelType;
  depth: number;
  expanded: Record<string, boolean>;
  childrenState: Record<string, { items: any[]; page: number; total: number; loading: boolean; loaded: boolean }>;
  onToggle: (type: LevelType, id: number) => void;
  onLoadChildren: (type: LevelType, id: number) => void;
  onEdit: (item: any) => void;
  onDelete: (item: any) => void;
  onCreateChild: (parentId: number) => void;
  onLoadMore: (type: LevelType, id: number) => void;
}

function TreeRow({
  item, type, depth, expanded, childrenState,
  onToggle, onLoadChildren, onEdit, onDelete, onCreateChild, onLoadMore,
}: TreeRowProps) {
  const key = `${type}-${item.id}`;
  const isExpanded = !!expanded[key];
  const state = childrenState[key];
  const childType = CHILD_TYPE[type];
  const hasExpand = childType !== null;
  const config = LEVEL_CONFIG[type];

  const handleClick = () => {
    if (!hasExpand) return;
    onToggle(type, item.id);
    if (!state || (!state.loaded && !state.loading)) {
      onLoadChildren(type, item.id);
    }
  };

  const indent = depth * 24;

  const name = item.name || item.topic_name || item.title || "";
  const subtitle = (() => {
    switch (type) {
      case "department": return item.college?.name || "";
      case "course": return item.code || "";
      case "chapter": return item.description || "";
      case "topic": return item.difficulty || item.difficulty_level || "";
      case "subtopic": return item.content ? item.content.substring(0, 60) + (item.content.length > 60 ? "..." : "") : "";
    }
  })();

  return (
    <div
      className="flex items-center gap-2 px-4 py-2.5 hover:bg-slate-50/50 transition-colors group cursor-pointer"
      style={{ paddingLeft: `${indent + 16}px` }}
      onClick={handleClick}
    >
      {/* Expand chevron */}
      <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
        {hasExpand ? (
          isExpanded ? (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronRight className="h-4 w-4 text-slate-400" />
          )
        ) : (
          <Minus className="h-3.5 w-3.5 text-slate-300" />
        )}
      </div>

      {/* Icon */}
      <div className="h-7 w-7 rounded-lg bg-purple-50 flex items-center justify-center flex-shrink-0">
        <config.icon className="h-3.5 w-3.5 text-[#594fb6]" />
      </div>

      {/* Name */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-bold text-sm text-slate-800 truncate">{name}</span>
          {(type === "course" || type === "chapter") && item.is_active === false && (
            <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-red-500 border-red-200">Inactive</Badge>
          )}
        </div>
        {subtitle && (
          <p className="text-xs text-slate-400 truncate">{subtitle}</p>
        )}
      </div>

      {/* Metadata badges */}
      <div className="hidden md:flex items-center gap-2 flex-shrink-0">
        {type === "course" && item.credit_hours != null && (
          <Badge variant="secondary" className="rounded-lg text-[10px] px-2 py-0.5 font-bold">{item.credit_hours}h</Badge>
        )}
        {type === "chapter" && item.order_index != null && (
          <Badge variant="secondary" className="rounded-lg text-[10px] px-2 py-0.5 font-bold">#{item.order_index}</Badge>
        )}
        {type === "topic" && (item.difficulty || item.difficulty_level) && (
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
        )}
        {type === "chapter" && state && (
          <span className="text-xs text-slate-400 font-medium tabular-nums">{state.items.length} topics</span>
        )}
        {type === "course" && state && (
          <span className="text-xs text-slate-400 font-medium tabular-nums">{state.items.length} chapters</span>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-0.5 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
        {childType && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onCreateChild(item.id)}
            className="h-7 w-7 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50"
            title={`Add ${childType}`}
          >
            <Plus className="h-3.5 w-3.5" />
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => onEdit(item)}
          className="h-7 w-7 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50"
        >
          <Edit3 className="h-3.5 w-3.5" />
        </Button>
        {type !== "department" && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onDelete(item)}
            className="h-7 w-7 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>
    </div>
  );
}
