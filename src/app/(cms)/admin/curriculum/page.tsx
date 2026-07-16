"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { departmentApi, courseApi, chapterApi, topicApi, subtopicApi, type Department, type Course, type Chapter } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  Building2, BookOpen, FileText, List, Plus, Loader2, ArrowLeft, Edit3, Trash2,
  ChevronRight, GraduationCap, Layers, BookMarked, Search
} from "lucide-react";

type Level = "departments" | "courses" | "chapters" | "topics" | "subtopics";

interface CrudDialog {
  open: boolean;
  mode: "create" | "edit";
  item?: any;
}

export default function CurriculumPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const departmentId = searchParams.get("departmentId");
  const courseId = searchParams.get("courseId");
  const chapterId = searchParams.get("chapterId");
  const topicId = searchParams.get("topicId");

  const [level, setLevel] = useState<Level>("departments");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any[]>([]);
  const [search, setSearch] = useState("");

  const [department, setDepartment] = useState<Department | null>(null);
  const [course, setCourse] = useState<Course | null>(null);
  const [chapter, setChapter] = useState<any | null>(null);
  const [topic, setTopic] = useState<any | null>(null);

  const [dialog, setDialog] = useState<CrudDialog>({ open: false, mode: "create" });
  const [form, setForm] = useState<Record<string, any>>({});

  useEffect(() => {
    if (departmentId) setLevel("courses");
    else if (courseId) setLevel("chapters");
    else if (chapterId) setLevel("topics");
    else if (topicId) setLevel("subtopics");
    else setLevel("departments");
  }, [departmentId, courseId, chapterId, topicId]);

  const navigateTo = useCallback((params: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    if (params.departmentId) sp.set("departmentId", params.departmentId);
    if (params.courseId) sp.set("courseId", params.courseId);
    if (params.chapterId) sp.set("chapterId", params.chapterId);
    if (params.topicId) sp.set("topicId", params.topicId);
    const qs = sp.toString();
    router.push(`/admin/curriculum${qs ? `?${qs}` : ""}`);
  }, [router]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      switch (level) {
        case "departments": {
          const depts = await departmentApi.getAllSimple();
          setData(Array.isArray(depts) ? depts : []);
          break;
        }
        case "courses": {
          if (departmentId) {
            const [dept, courses] = await Promise.all([
              departmentApi.getById(Number(departmentId)),
              courseApi.getByDepartment(Number(departmentId)),
            ]);
            setDepartment(dept || null);
            setData(Array.isArray(courses) ? courses : []);
          }
          break;
        }
        case "chapters": {
          if (courseId) {
            const [crs, chapters] = await Promise.all([
              courseApi.getById(Number(courseId)),
              chapterApi.getByCourse(Number(courseId)),
            ]);
            setCourse(crs || null);
            setData(Array.isArray(chapters) ? chapters : []);
          }
          break;
        }
        case "topics": {
          if (chapterId) {
            const [ch, topicsRes] = await Promise.all([
              chapterApi.getById(Number(chapterId)),
              topicApi.getByChapter(Number(chapterId)),
            ]);
            setChapter(ch || null);
            const topicList = Array.isArray(topicsRes) ? topicsRes : topicsRes?.data || [];
            setData(topicList);
          }
          break;
        }
        case "subtopics": {
          if (topicId) {
            const [tp, subtopics] = await Promise.all([
              topicApi.getById(Number(topicId)),
              subtopicApi.getByTopic(Number(topicId)),
            ]);
            setTopic(tp || null);
            setData(Array.isArray(subtopics) ? subtopics : []);
          }
          break;
        }
      }
    } catch (err: any) {
      toast.error("Failed to load data");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [level, departmentId, courseId, chapterId, topicId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const filteredData = data.filter((item: any) => {
    if (!search) return true;
    const name = (item.name || item.topic_name || item.title || "").toLowerCase();
    return name.includes(search.toLowerCase());
  });

  const openCreate = () => {
    const defaults: Record<string, any> = {};
    switch (level) {
      case "courses": defaults.department_ids = departmentId ? [Number(departmentId)] : []; break;
      case "chapters": defaults.course_id = courseId ? Number(courseId) : 0; break;
      case "topics": defaults.chapter_id = chapterId ? Number(chapterId) : 0; break;
      case "subtopics": defaults.topic_id = topicId ? Number(topicId) : 0; break;
    }
    setForm(defaults);
    setDialog({ open: true, mode: "create" });
  };

  const openEdit = (item: any) => {
    setForm({ ...item });
    setDialog({ open: true, mode: "edit", item });
  };

  const handleSave = async () => {
    try {
      const isEdit = dialog.mode === "edit" && dialog.item;
      switch (level) {
        case "courses": {
          if (isEdit) {
            await courseApi.update(dialog.item.id, form);
            toast.success("Course updated");
          } else {
            await courseApi.create({ ...form, department_id: Number(departmentId) });
            toast.success("Course created");
          }
          break;
        }
        case "chapters": {
          if (isEdit) {
            await chapterApi.update(dialog.item.id, form);
            toast.success("Chapter updated");
          } else {
            await chapterApi.create({ ...form, course_id: Number(courseId) });
            toast.success("Chapter created");
          }
          break;
        }
        case "topics": {
          const topicData = isEdit
            ? { name: form.topic_name || form.name, description: form.description }
            : { name: form.name || form.topic_name, chapter_id: Number(chapterId), description: form.description };
          if (isEdit) {
            await topicApi.update(dialog.item.id, topicData);
            toast.success("Topic updated");
          } else {
            await topicApi.create(topicData);
            toast.success("Topic created");
          }
          break;
        }
        case "subtopics": {
          const subData = isEdit
            ? { title: form.title || form.name, content: form.content }
            : { title: form.name || form.title, topic_id: Number(topicId), content: form.content };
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
      setDialog({ open: false, mode: "create" });
      fetchData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save");
    }
  };

  const handleDelete = async (item: any) => {
    if (!confirm(`Delete this ${level.slice(0, -1)}? This cannot be undone.`)) return;
    try {
      switch (level) {
        case "courses": await courseApi.delete(item.id); break;
        case "chapters": await chapterApi.delete(item.id); break;
        case "topics": await topicApi.delete(item.id); break;
        case "subtopics": await subtopicApi.delete(item.id); break;
      }
      toast.success(`${level.slice(0, -1)} deleted`);
      fetchData();
    } catch (err: any) {
      toast.error("Failed to delete");
    }
  };

  const drillDown = (item: any) => {
    switch (level) {
      case "departments":
        navigateTo({ departmentId: String(item.id) });
        break;
      case "courses":
        navigateTo({ departmentId: departmentId!, courseId: String(item.id) });
        break;
      case "chapters":
        navigateTo({ departmentId: departmentId!, courseId: courseId!, chapterId: String(item.id) });
        break;
      case "topics":
        navigateTo({ departmentId: departmentId!, courseId: courseId!, chapterId: chapterId!, topicId: String(item.id) });
        break;
    }
  };

  const goBack = () => {
    switch (level) {
      case "courses": navigateTo({}); break;
      case "chapters": navigateTo({ departmentId: departmentId! }); break;
      case "topics": navigateTo({ departmentId: departmentId!, courseId: courseId! }); break;
      case "subtopics": navigateTo({ departmentId: departmentId!, courseId: courseId!, chapterId: chapterId! }); break;
    }
  };

  const levelMeta = {
    departments: { title: "Departments", icon: Building2, label: "Department" },
    courses: { title: "Courses", icon: BookOpen, label: "Course" },
    chapters: { title: "Chapters", icon: FileText, label: "Chapter" },
    topics: { title: "Topics", icon: Layers, label: "Topic" },
    subtopics: { title: "Subtopics", icon: BookMarked, label: "Subtopic" },
  };

  const meta = levelMeta[level];
  const parentName = department?.name || course?.name || chapter?.name || topic?.topic_name || topic?.name || "";

  const breadcrumbs = [
    { label: "Departments", onClick: () => navigateTo({}), active: level === "departments" },
  ];
  if (departmentId && department) breadcrumbs.push({ label: department.name, onClick: () => navigateTo({ departmentId }), active: level === "courses" });
  if (courseId && course) breadcrumbs.push({ label: course.name, onClick: () => navigateTo({ departmentId: departmentId!, courseId }), active: level === "chapters" });
  if (chapterId && chapter) breadcrumbs.push({ label: chapter.name, onClick: () => navigateTo({ departmentId: departmentId!, courseId: courseId!, chapterId }), active: level === "topics" });
  if (topicId && topic) breadcrumbs.push({ label: topic.topic_name || topic.name, onClick: () => navigateTo({ departmentId: departmentId!, courseId: courseId!, chapterId: chapterId!, topicId }), active: level === "subtopics" });

  const tableColumns = {
    departments: ["#", "Department", "College"],
    courses: ["#", "Code", "Course Name", "Credits", "Status"],
    chapters: ["#", "Order", "Chapter Name", "Description"],
    topics: ["#", "Topic Name", "Difficulty", "Description"],
    subtopics: ["#", "Title", "Content Preview"],
  };

  return (
    <div className="min-h-screen bg-[#f9fafb] pb-20">
      <div className="max-w-6xl mx-auto">
        {/* Breadcrumbs */}
        {breadcrumbs.length > 1 && (
          <nav className="flex items-center gap-1.5 text-sm font-medium text-slate-400 mb-4">
            {breadcrumbs.map((crumb, i) => (
              <React.Fragment key={i}>
                {i > 0 && <ChevronRight className="h-3.5 w-3.5" />}
                <button
                  onClick={crumb.onClick}
                  className={`hover:text-[#594fb6] transition-colors ${crumb.active ? "text-slate-800 font-bold" : ""}`}
                >
                  {crumb.label}
                </button>
              </React.Fragment>
            ))}
          </nav>
        )}

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            {level !== "departments" && (
              <Button variant="ghost" size="icon" onClick={goBack} className="h-9 w-9 rounded-xl">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            )}
            <div className="h-10 w-10 rounded-xl bg-purple-50 flex items-center justify-center">
              <meta.icon className="h-5 w-5 text-[#594fb6]" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">{meta.title}</h1>
              {parentName && (
                <p className="text-xs text-slate-400 font-medium">{parentName}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder={`Search ${meta.title.toLowerCase()}...`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 h-10 w-64 rounded-xl border-slate-200 bg-white text-sm"
              />
            </div>
            <Button onClick={openCreate} className="h-10 rounded-xl bg-[#594fb6] hover:bg-[#483f9a] font-bold shadow-lg shadow-purple-200 text-sm">
              <Plus className="mr-1.5 h-4 w-4" />
              Add {meta.label}
            </Button>
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-[#594fb6]" />
          </div>
        ) : filteredData.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400 bg-white rounded-2xl border border-slate-100">
            <List className="h-12 w-12 mb-3 text-slate-200" />
            <p className="text-base font-bold">{search ? "No results match your search" : `No ${meta.title.toLowerCase()} found`}</p>
            {!search && (
              <Button onClick={openCreate} variant="outline" className="mt-4 rounded-xl font-bold text-sm">
                <Plus className="mr-1.5 h-4 w-4" />
                Add First {meta.label}
              </Button>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50">
                  {tableColumns[level].map((col) => (
                    <th key={col} className="text-left text-xs font-bold text-slate-500 uppercase tracking-wider px-5 py-3">
                      {col}
                    </th>
                  ))}
                  <th className="text-right text-xs font-bold text-slate-500 uppercase tracking-wider px-5 py-3 w-40">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filteredData.map((item: any, idx) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/50 transition-colors group"
                  >
                    {/* Row Number */}
                    <td className="px-5 py-3.5 text-sm text-slate-400 font-medium tabular-nums">
                      {idx + 1}
                    </td>

                    {/* Level-specific columns */}
                    {level === "departments" && (
                      <>
                        <td className="px-5 py-3.5">
                          <button
                            onClick={() => drillDown(item)}
                            className="font-bold text-slate-800 hover:text-[#594fb6] transition-colors text-sm"
                          >
                            {item.name}
                          </button>
                        </td>
                        <td className="px-5 py-3.5 text-sm text-slate-500">
                          {item.college?.name || <span className="text-slate-300">-</span>}
                        </td>
                      </>
                    )}

                    {level === "courses" && (
                      <>
                        <td className="px-5 py-3.5">
                          {item.code ? (
                            <Badge variant="secondary" className="rounded-lg px-2 py-0.5 text-xs font-bold">{item.code}</Badge>
                          ) : (
                            <span className="text-slate-300 text-sm">-</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          <button
                            onClick={() => drillDown(item)}
                            className="font-bold text-slate-800 hover:text-[#594fb6] transition-colors text-sm"
                          >
                            {item.name}
                          </button>
                        </td>
                        <td className="px-5 py-3.5 text-sm text-slate-500 tabular-nums">
                          {item.credit_hours != null ? `${item.credit_hours}h` : <span className="text-slate-300">-</span>}
                        </td>
                        <td className="px-5 py-3.5">
                          {item.is_active === false ? (
                            <Badge variant="outline" className="text-[10px] px-2 py-0.5 text-red-500 border-red-200">Inactive</Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px] px-2 py-0.5 text-emerald-600 border-emerald-200">Active</Badge>
                          )}
                        </td>
                      </>
                    )}

                    {level === "chapters" && (
                      <>
                        <td className="px-5 py-3.5 text-sm text-slate-500 tabular-nums font-medium">
                          {item.order_index != null ? item.order_index : <span className="text-slate-300">-</span>}
                        </td>
                        <td className="px-5 py-3.5">
                          <button
                            onClick={() => drillDown(item)}
                            className="font-bold text-slate-800 hover:text-[#594fb6] transition-colors text-sm"
                          >
                            {item.name}
                          </button>
                        </td>
                        <td className="px-5 py-3.5 text-sm text-slate-500 max-w-xs truncate">
                          {item.description || <span className="text-slate-300">-</span>}
                        </td>
                      </>
                    )}

                    {level === "topics" && (
                      <>
                        <td className="px-5 py-3.5">
                          <button
                            onClick={() => drillDown(item)}
                            className="font-bold text-slate-800 hover:text-[#594fb6] transition-colors text-sm"
                          >
                            {item.topic_name || item.name}
                          </button>
                        </td>
                        <td className="px-5 py-3.5">
                          {item.difficulty || item.difficulty_level ? (
                            <Badge
                              variant="secondary"
                              className={`rounded-lg px-2 py-0.5 text-xs font-bold ${
                                (item.difficulty || item.difficulty_level) === "easy" || (item.difficulty || item.difficulty_level) === "beginner"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : (item.difficulty || item.difficulty_level) === "medium" || (item.difficulty || item.difficulty_level) === "intermediate"
                                  ? "bg-amber-50 text-amber-700"
                                  : "bg-red-50 text-red-700"
                              }`}
                            >
                              {item.difficulty || item.difficulty_level}
                            </Badge>
                          ) : (
                            <span className="text-slate-300 text-sm">-</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-sm text-slate-500 max-w-xs truncate">
                          {item.description || <span className="text-slate-300">-</span>}
                        </td>
                      </>
                    )}

                    {level === "subtopics" && (
                      <>
                        <td className="px-5 py-3.5 font-bold text-slate-800 text-sm">
                          {item.title || item.name}
                        </td>
                        <td className="px-5 py-3.5 text-sm text-slate-500 max-w-sm truncate">
                          {item.content || <span className="text-slate-300">-</span>}
                        </td>
                      </>
                    )}

                    {/* Actions */}
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        {level !== "departments" && level !== "subtopics" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => drillDown(item)}
                            className="h-8 rounded-lg text-xs font-bold text-[#594fb6] hover:bg-purple-50"
                          >
                            View
                            <ChevronRight className="ml-1 h-3.5 w-3.5" />
                          </Button>
                        )}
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

            {/* Footer */}
            <div className="border-t border-slate-100 bg-slate-50/30 px-5 py-2.5">
              <p className="text-xs font-medium text-slate-400">
                {filteredData.length} {filteredData.length === 1 ? "item" : "items"}
                {search && data.length !== filteredData.length && ` of ${data.length} total`}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Create/Edit Dialog */}
      <Dialog open={dialog.open} onOpenChange={(open) => !open && setDialog({ open: false, mode: "create" })}>
        <DialogContent className="sm:max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-black">
              {dialog.mode === "create" ? `Create ${meta.label}` : `Edit ${meta.label}`}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {level === "courses" && (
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

            {level === "chapters" && (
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

            {level === "topics" && (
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

            {level === "subtopics" && (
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
            <Button variant="outline" onClick={() => setDialog({ open: false, mode: "create" })} className="rounded-xl font-bold">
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
