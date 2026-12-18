"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getToken, shortNoteApi, chapterApi, courseApi, topicApi, subtopicApi, departmentApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { CurriculumTree } from "@/components/short-notes/curriculum-tree";
import { BlockEditor } from "@/components/short-notes/editor/BlockEditor";
import { Block } from "@/components/short-notes/editor/types";
import { ArrowLeft, Check, Loader2 } from "lucide-react";

interface Department { id: number; name: string; }
interface Course { id: number; name: string; code?: string; }
interface Chapter { id: number; name: string; order_index?: number; }
interface TopicItem { id: number; name?: string; topic_name?: string; }
interface SubTopicItem { id: number; name?: string; sub_topic_name?: string; }

// Normalise any API response shape into a flat array
const extractArray = (res: any): any[] => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.data?.data)) return res.data.data;
  if (Array.isArray(res?.data)) return res.data;
  return [];
};

const LEVEL_OPTIONS = [
  { value: "course", label: "Course" },
  { value: "chapter", label: "Chapter" },
  { value: "topic", label: "Topic" },
  { value: "sub_topic", label: "Sub Topic" },
];

// ─── Proxy fetch helpers ──────────────────────────────────────────────────────

async function proxyGet(path: string) {
  const token = getToken();
  const res = await fetch(path, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Server error (${res.status})`);
  }
  return res.json();
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function CreateShortNotePage() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [departments, setDepartments] = useState<Department[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [subTopics, setSubTopics] = useState<SubTopicItem[]>([]);
  const [pageLoading, setPageLoading] = useState(true);

  const [selectedDeptId, setSelectedDeptId] = useState("");
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedChapterId, setSelectedChapterId] = useState("");
  const [selectedTopicId, setSelectedTopicId] = useState("");
  const [selectedSubTopicId, setSelectedSubTopicId] = useState("none");
  const [level, setLevel] = useState("course");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    loadDepartments();
  }, []);

  // ── Data loaders via proxy ──────────────────────────────────────────────────

  const loadDepartments = async () => {
    try {
      setPageLoading(true);
      const res = await departmentApi.getAll();
      setDepartments(extractArray(res));
    } catch (err: any) {
      toast.error(err?.message || "Failed to load departments");
    } finally {
      setPageLoading(false);
    }
  };

  const loadCourses = async (deptId: string) => {
    if (!deptId) { setCourses([]); return; }
    try {
      const courses = await courseApi.getByDepartment(Number(deptId));
      setCourses(courses);
    } catch (err) {
      console.error("Failed to load courses:", err);
      setCourses([]);
    }
  };

  const loadChapters = async (courseId: string) => {
    if (!courseId) { setChapters([]); return; }
    try {
      const res = await chapterApi.getByCourse(Number(courseId));
      setChapters(res);
    } catch (err) {
      console.error("Failed to load chapters:", err);
      setChapters([]);
    }
  };

  const loadTopics = async (chapterId: string) => {
    if (!chapterId) { setTopics([]); return; }
    try {
      const res = await topicApi.getByChapter(Number(chapterId));
      setTopics(res);
    } catch (err) {
      console.error("Failed to load topics:", err);
      setTopics([]);
    }
  };

  const loadSubTopics = async (topicId: string) => {
    if (!topicId) { setSubTopics([]); return; }
    try {
      const res = await subtopicApi.getByTopic(Number(topicId));
      setSubTopics(res);
    } catch (err) {
      console.error("Failed to load sub-topics:", err);
      setSubTopics([]);
    }
  };

  // ── Change handlers ─────────────────────────────────────────────────────────

  const handleDepartmentChange = (value: string) => {
    setSelectedDeptId(value);
    setSelectedCourseId("");
    setSelectedChapterId("");
    setSelectedTopicId("");
    setSelectedSubTopicId("");
    setCourses([]);
    setChapters([]);
    setTopics([]);
    setSubTopics([]);
    if (value) loadCourses(value);
    if (errors.department_id) setErrors((prev) => ({ ...prev, department_id: "" }));
  };

  const handleLevelChange = (value: string) => {
    setLevel(value);
    setSelectedChapterId("");
    setSelectedTopicId("");
    setSelectedSubTopicId("");
    setChapters([]);
    setTopics([]);
    setSubTopics([]);
    if (selectedCourseId && (value === "chapter" || value === "topic" || value === "sub_topic")) {
      loadChapters(selectedCourseId);
    }
  };

  const handleCourseChange = (value: string) => {
    setSelectedCourseId(value);
    setSelectedChapterId("");
    setSelectedTopicId("");
    setSelectedSubTopicId("");
    setChapters([]);
    setTopics([]);
    setSubTopics([]);
    if (value) {
      loadChapters(value);
    }
    if (errors.course_id) setErrors((prev) => ({ ...prev, course_id: "" }));
  };

  const handleChapterChange = (value: string) => {
    setSelectedChapterId(value);
    setSelectedTopicId("");
    setSelectedSubTopicId("");
    setTopics([]);
    setSubTopics([]);
    if (value && (level === "topic" || level === "sub_topic")) {
      loadTopics(value);
    }
  };

  const handleTopicChange = (value: string) => {
    setSelectedTopicId(value);
    setSelectedSubTopicId("");
    setSubTopics([]);
    if (value) loadSubTopics(value);
  };

  // ── Validation & submit ─────────────────────────────────────────────────────

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!selectedDeptId) newErrors.department_id = "Department is required";
    if (!selectedCourseId) newErrors.course_id = "Course is required";
    if (!title.trim()) newErrors.title = "Title is required";
    if (["chapter", "topic", "sub_topic"].includes(level) && !selectedChapterId) {
      newErrors.chapter_id = "Chapter is required for this note level";
    }
    if (["topic", "sub_topic"].includes(level) && !selectedTopicId) {
      newErrors.topic_id = "Topic is required for this note level";
    }
    if (level === "sub_topic" && (!selectedSubTopicId || selectedSubTopicId === "none")) {
      newErrors.sub_topic_id = "Sub topic is required for sub-topic-level notes";
    }
    if (blocks.length === 0) {
      newErrors.blocks = "Add at least one content block.";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) {
      toast.error("Please fix the form errors.");
      return;
    }
    try {
      setIsSubmitting(true);
      const formData = new FormData();
      formData.append("title", title.trim());
      formData.append("description", description);
      formData.append("type", "short_note");
      formData.append("department_id", selectedDeptId);
      formData.append("course_id", selectedCourseId);
      formData.append("is_active", "1");
      
      if (selectedChapterId) formData.append("chapter_id", selectedChapterId);
      if (selectedTopicId) formData.append("topic_id", selectedTopicId);
      if (selectedSubTopicId && selectedSubTopicId !== "none") formData.append("sub_topic_id", selectedSubTopicId);

      // Send structured blocks as a JSON string
      formData.append("content", JSON.stringify({ blocks, schema_version: "1.0" }));

      await shortNoteApi.create(formData);

      toast.success("Short note created successfully!");
      router.push("/admin/short-notes");
    } catch (err: any) {
      const message = err?.message || "Failed to create short note";
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const needsChapters = level === "chapter" || level === "topic" || level === "sub_topic";
  const needsTopics = level === "topic" || level === "sub_topic";
  const needsSubTopics = level === "sub_topic";

  // ── Render ──────────────────────────────────────────────────────────────────

  if (pageLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    );
  }

  // Resolve names for the tree
  const deptName = departments.find(d => d.id.toString() === selectedDeptId)?.name;
  const courseName = courses.find(c => c.id.toString() === selectedCourseId)?.name;
  const chapterName = chapters.find(c => c.id.toString() === selectedChapterId)?.name;
  const topicName = topics.find(t => t.id.toString() === selectedTopicId)?.topic_name || topics.find(t => t.id.toString() === selectedTopicId)?.name;
  const subtopicName = subTopics.find(s => s.id.toString() === selectedSubTopicId)?.name;

  return (
    <div className="pb-12">
      <div className="mx-auto max-w-6xl">
        {/* Page Header */}
        <div className="flex items-center gap-3 border-b border-[#E0E1DA] pb-5">
          <button
            type="button"
            onClick={() => router.push("/admin/short-notes")}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D9DBD2] bg-white text-[#4B4A56] transition-colors hover:border-[#1B1A22] hover:text-[#1B1A22]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#D99A1E]">Study management</p>
            <h1 className="mt-1 font-display text-[26px] font-semibold leading-none tracking-[-0.025em] text-[#1B1A22]">Create short note</h1>
            <p className="mt-2 text-sm text-[#6E6D78]">
              Link study material to the curriculum tree.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="sn-form-grid">
            {/* Left: Form */}
            <div className="space-y-6">
              {/* ── Curriculum Location ─────────────────────────────────────── */}
              <div className="cms-panel p-6">
                <div className="flex items-start gap-3 mb-5">
                  <div className="mt-1 h-5 w-[3px] rounded-full bg-[#D99A1E]" />
                  <div>
                    <h2 className="font-display text-[17px] font-semibold tracking-[-0.015em] text-[#1B1A22]">Curriculum location</h2>
                    <p className="mt-0.5 text-sm text-[#6E6D78]">Where this note lives in the hierarchy.</p>
                  </div>
                </div>
                <div className="space-y-4 ml-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Department */}
              <div className="grid gap-2">
                <Label>Department <span className="text-destructive">*</span></Label>
                <Select value={selectedDeptId} onValueChange={handleDepartmentChange}>
                  <SelectTrigger className={errors.department_id ? "border-destructive" : ""}>
                    <SelectValue placeholder="Select department..." />
                  </SelectTrigger>
                  <SelectContent>
                    {departments.length === 0 ? (
                      <div className="px-2 py-4 text-sm text-slate-400 text-center">No departments found</div>
                    ) : departments.map((d) => (
                      <SelectItem key={d.id} value={d.id.toString()}>{d.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.department_id && <p className="text-xs text-destructive">{errors.department_id}</p>}
              </div>

              {/* Level */}
              <div className="grid gap-2">
                <Label>Level <span className="text-destructive">*</span></Label>
                <Select value={level} onValueChange={handleLevelChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select level..." />
                  </SelectTrigger>
                  <SelectContent>
                    {LEVEL_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Course */}
              <div className="grid gap-2">
                <Label>Course <span className="text-destructive">*</span></Label>
                <Select value={selectedCourseId} onValueChange={handleCourseChange} disabled={!selectedDeptId}>
                  <SelectTrigger className={errors.course_id ? "border-destructive" : ""}>
                    <SelectValue placeholder={selectedDeptId ? "Select course..." : "Select department first"} />
                  </SelectTrigger>
                  <SelectContent>
                    {courses.length === 0 ? (
                      <div className="px-2 py-4 text-sm text-slate-400 text-center">
                        {selectedDeptId ? "No courses found for this department" : "Select a department first"}
                      </div>
                    ) : courses.map((c) => (
                      <SelectItem key={c.id} value={c.id.toString()}>
                        {c.code ? `${c.code} - ` : ""}{c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.course_id && <p className="text-xs text-destructive">{errors.course_id}</p>}
              </div>

              {/* Chapter (conditional) */}
              {needsChapters && (
                <div className="grid gap-2">
                  <Label>Chapter {needsTopics && <span className="text-destructive">*</span>}</Label>
                  <Select value={selectedChapterId} onValueChange={handleChapterChange} disabled={!selectedCourseId}>
                    <SelectTrigger>
                      <SelectValue placeholder={selectedCourseId ? "Select chapter..." : "Select course first"} />
                    </SelectTrigger>
                    <SelectContent>
                      {chapters.length === 0 ? (
                        <div className="px-2 py-4 text-sm text-slate-400 text-center">
                          {selectedCourseId ? "No chapters found" : "Select a course first"}
                        </div>
                      ) : chapters.map((c) => (
                        <SelectItem key={c.id} value={c.id.toString()}>
                          {c.order_index ? `${c.order_index}. ` : ""}{c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            {/* Topics / Sub-topics (conditional) */}
            {(needsTopics || needsSubTopics) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {needsTopics && (
                  <div className="grid gap-2">
                    <Label>Topic</Label>
                    <Select value={selectedTopicId} onValueChange={handleTopicChange} disabled={!selectedChapterId}>
                      <SelectTrigger>
                        <SelectValue placeholder={selectedChapterId ? "Select topic..." : "Select chapter first"} />
                      </SelectTrigger>
                      <SelectContent>
                        {topics.length === 0 ? (
                          <div className="px-2 py-4 text-sm text-slate-400 text-center">
                            {selectedChapterId ? "No topics found" : "Select a chapter first"}
                          </div>
                        ) : topics.map((t) => (
                          <SelectItem key={t.id} value={t.id.toString()}>
                            {t.topic_name || t.name || `Topic #${t.id}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {needsSubTopics && (
                  <div className="grid gap-2">
                    <Label>Sub Topic</Label>
                    <Select value={selectedSubTopicId} onValueChange={setSelectedSubTopicId} disabled={!selectedTopicId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select sub topic..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">None</SelectItem>
                        {subTopics.map((st) => (
                          <SelectItem key={st.id} value={st.id.toString()}>
                            {st.sub_topic_name || st.name || `Sub Topic #${st.id}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            )}
                </div>
              </div>

              {/* ── Note Details ────────────────────────────────────────────── */}
              <div className="cms-panel p-6">
                <div className="flex items-start gap-3 mb-5">
                  <div className="mt-1 h-5 w-[3px] rounded-full bg-[#D99A1E]" />
                  <div>
                    <h2 className="font-display text-[17px] font-semibold tracking-[-0.015em] text-[#1B1A22]">Note details</h2>
                    <p className="mt-0.5 text-sm text-[#6E6D78]">Basic information about this note.</p>
                  </div>
                </div>
                <div className="space-y-4 ml-4">
            <div className="grid gap-2">
              <Label htmlFor="title">Title <span className="text-destructive">*</span></Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => { setTitle(e.target.value); if (errors.title) setErrors((prev) => ({ ...prev, title: "" })); }}
                placeholder="e.g. Database Concepts Revision Note"
                className={errors.title ? "border-destructive" : ""}
              />
              {errors.title && <p className="text-xs text-destructive">{errors.title}</p>}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional summary shown in listings."
                rows={3}
              />
            </div>
            <div className="grid gap-2">
              <Label>Lesson Content</Label>
              <BlockEditor
                initialBlocks={blocks}
                onChange={(next) => {
                  setBlocks(next);
                  if (errors.blocks) setErrors((prev) => ({ ...prev, blocks: "" }));
                }}
              />
              {errors.blocks && <p className="text-xs text-destructive">{errors.blocks}</p>}
              <p className="text-xs text-slate-500">Compose your lesson using structured content blocks.</p>
            </div>
                </div>
              </div>

              {/* ── Actions ─────────────────────────────────────────────────── */}
              <div className="flex items-center justify-end gap-3 pt-2">

                <button type="button" className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#D9DBD2] bg-white px-4 text-sm font-medium text-[#1B1A22] transition-colors hover:border-[#1B1A22]" onClick={() => router.push("/admin/short-notes")} disabled={isSubmitting}>
                  Cancel
                </button>
                <button type="submit" className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#594fb6] px-4 text-sm font-medium text-white transition-colors hover:bg-[#4a41a0] disabled:opacity-50" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <><Loader2 className="h-4 w-4 animate-spin" />Creating...</>
                  ) : (
                    <><Check className="h-4 w-4" />Create short note</>
                  )}
                </button>
              </div>
            </div>

            {/* Right: Curriculum Tree */}
            <div className="hidden lg:block sticky top-8">
              <CurriculumTree
                department={deptName}
                course={courseName}
                chapter={chapterName}
                topic={topicName}
                subtopic={subtopicName}
                level={level}
              />
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
