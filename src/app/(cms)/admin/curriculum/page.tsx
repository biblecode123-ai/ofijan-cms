"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { departmentApi, courseApi, chapterApi, topicApi, subtopicApi, type Department, type Course, type Chapter } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  Building2, BookOpen, FileText, List, Plus, Loader2, ArrowLeft, Edit3, Trash2,
  ChevronRight, GraduationCap, Layers, BookMarked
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

  return (
    <div className="min-h-screen bg-[#f9fafb] pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-3 mb-1">
            {level !== "departments" && (
              <Button variant="ghost" size="icon" onClick={goBack} className="h-8 w-8 rounded-xl">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            )}
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">{meta.title}</h1>
            {parentName && (
              <Badge variant="secondary" className="rounded-xl px-3 py-1 text-sm font-bold">
                <GraduationCap className="h-3.5 w-3.5 mr-1" />
                {parentName}
              </Badge>
            )}
          </div>
          <p className="text-slate-500 font-medium ml-11">
            {level === "departments"
              ? "Select a department to manage its curriculum"
              : `Manage ${meta.label.toLowerCase()}s in ${parentName}`}
          </p>
        </div>
        {level !== "departments" && (
          <Button onClick={openCreate} className="h-11 rounded-xl bg-[#594fb6] hover:bg-[#483f9a] font-bold shadow-lg shadow-purple-200">
            <Plus className="mr-2 h-4 w-4" />
            Add {meta.label}
          </Button>
        )}
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-10 w-10 animate-spin text-[#594fb6]" />
        </div>
      ) : data.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-400">
          <List className="h-16 w-16 mb-4 text-slate-200" />
          <p className="text-lg font-bold">No {meta.title.toLowerCase()} found</p>
          {level !== "departments" && (
            <Button onClick={openCreate} variant="outline" className="mt-4 rounded-xl font-bold">
              <Plus className="mr-2 h-4 w-4" />
              Add First {meta.label}
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.map((item: any) => (
            <Card key={item.id} className="group hover:shadow-lg transition-all border-slate-100 rounded-2xl overflow-hidden">
              <CardContent className="p-0">
                <div className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-slate-800 truncate">{item.name || item.topic_name || item.title}</h3>
                      <p className="text-xs text-slate-400 font-medium mt-0.5">
                        {item.code && <span className="mr-2">{item.code}</span>}
                        {item.is_active === false && <Badge variant="outline" className="text-[10px] px-1.5 py-0">Inactive</Badge>}
                      </p>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      {level !== "subtopics" && level !== "departments" && (
                        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg" onClick={() => drillDown(item)}>
                          <ChevronRight className="h-4 w-4 text-slate-400" />
                        </Button>
                      )}
                    </div>
                  </div>
                  {item.description && (
                    <p className="text-sm text-slate-500 line-clamp-2 mb-3">{item.description}</p>
                  )}
                  <div className="flex items-center gap-3 text-xs font-bold text-slate-400">
                    {item.credit_hours != null && <span>{item.credit_hours} cr</span>}
                    {item.topics_count != null && <span>{item.topics_count} topics</span>}
                    {item.questions_count != null && <span>{item.questions_count} Qs</span>}
                  </div>
                </div>
                <div className="flex border-t border-slate-50 bg-slate-50/50">
                  {level !== "subtopics" && level !== "departments" && (
                    <button onClick={() => drillDown(item)} className="flex-1 py-2.5 text-xs font-bold text-[#594fb6] hover:bg-slate-100 transition-colors">
                      View {level === "courses" ? "Chapters" : level === "chapters" ? "Topics" : level === "topics" ? "Subtopics" : ""}
                    </button>
                  )}
                  {level !== "departments" && (
                    <>
                      <div className="w-px bg-slate-200" />
                      <button onClick={() => openEdit(item)} className="flex-1 py-2.5 text-xs font-bold text-amber-600 hover:bg-slate-100 transition-colors">
                        <Edit3 className="h-3 w-3 inline mr-1" />Edit
                      </button>
                      <div className="w-px bg-slate-200" />
                      <button onClick={() => handleDelete(item)} className="flex-1 py-2.5 text-xs font-bold text-red-500 hover:bg-slate-100 transition-colors">
                        <Trash2 className="h-3 w-3 inline mr-1" />Delete
                      </button>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Departments level - simple card grid */}
      {level === "departments" && data.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.map((dept: any) => (
            <Card key={dept.id} className="group hover:shadow-lg transition-all border-slate-100 rounded-2xl cursor-pointer" onClick={() => navigateTo({ departmentId: String(dept.id) })}>
              <CardContent className="p-6">
                <div className="flex items-center gap-4">
                  <div className="h-12 w-12 rounded-2xl bg-purple-50 flex items-center justify-center group-hover:bg-purple-100 transition-colors">
                    <Building2 className="h-6 w-6 text-[#594fb6]" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-lg">{dept.name}</h3>
                    {dept.college?.name && (
                      <p className="text-xs text-slate-400 font-medium">{dept.college.name}</p>
                    )}
                  </div>
                  <ChevronRight className="h-5 w-5 text-slate-300 ml-auto group-hover:text-[#594fb6] transition-colors" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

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
