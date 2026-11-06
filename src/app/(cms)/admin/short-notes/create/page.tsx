"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getToken, shortNoteApi, chapterApi, courseApi, topicApi, subtopicApi } from "@/lib/api";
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
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { CurriculumTree } from "@/components/short-notes/curriculum-tree";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import {
  ArrowLeft,
  Bookmark,
  Loader2,
  Plus,
  X,
  Upload,
  Link as LinkIcon,
  FileText,
  Video,
  Image,
  Youtube,
  Globe,
  Check,
  AlertCircle,
} from "lucide-react";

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

const LANGUAGE_OPTIONS = [
  { value: "en", label: "English" },
  { value: "om", label: "Afaan Oromo" },
  { value: "am", label: "Amharic" },
];

const ASSET_TYPE_OPTIONS = [
  { value: "pdf", label: "PDF", icon: FileText },
  { value: "docx", label: "DOCX", icon: FileText },
  { value: "image", label: "Image", icon: Image },
  { value: "video", label: "Video", icon: Video },
  { value: "youtube", label: "YouTube Link", icon: Youtube },
];

interface AssetEntry {
  id?: number;
  language_code: string;
  type: string;
  title: string;
  file: File | null;
  url: string;
  is_default: boolean;
}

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
  const [content, setContent] = useState("");
  const [status, setStatus] = useState("published");
  const [audience, setAudience] = useState("public");
  const [audienceUserIds, setAudienceUserIds] = useState<number[]>([]);

  const [assets, setAssets] = useState<AssetEntry[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    loadDepartments();
  }, []);

  // ── Data loaders via proxy ──────────────────────────────────────────────────

  const loadDepartments = async () => {
    try {
      setPageLoading(true);
      const res = await proxyGet("/api/departments");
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

  // ── Asset management ────────────────────────────────────────────────────────

  const addAsset = () => {
    setAssets((prev) => [
      ...prev,
      { language_code: "en", type: "pdf", title: "", file: null, url: "", is_default: prev.length === 0 },
    ]);
  };

  const removeAsset = (index: number) => {
    setAssets((prev) => prev.filter((_, i) => i !== index));
  };

  const updateAsset = (index: number, field: keyof AssetEntry, value: any) => {
    setAssets((prev) =>
      prev.map((a, i) => (i === index ? { ...a, [field]: value } : a))
    );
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
    if (assets.length === 0) {
      newErrors.assets = "At least one asset with a file is required";
    } else {
      const assetsWithoutFile = assets.filter(a => !a.file);
      if (assetsWithoutFile.length > 0) {
        newErrors.assets = "Each asset must have a file uploaded (URL-only assets are not yet supported by the backend)";
      }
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
    let created = 0;
    try {
      setIsSubmitting(true);
      // The backend stores one study_material per uploaded payload (audit:
      // StudyMaterialController + materialService contract). Multiple assets
      // create multiple short_note materials sharing the same curriculum
      // target — never a fabricated multi-asset table.
      const baseFields: Array<[string, string]> = [
        ["title", title.trim()],
        ["description", description],
        ["content", content],
        ["type", "short_note"],
        ["level", level],
        ["status", status],
        ["audience", audience],
        ["department_id", selectedDeptId],
        ["course_id", selectedCourseId],
      ];
      if (selectedChapterId) baseFields.push(["chapter_id", selectedChapterId]);
      if (selectedTopicId) baseFields.push(["topic_id", selectedTopicId]);
      if (selectedSubTopicId && selectedSubTopicId !== "none") baseFields.push(["sub_topic_id", selectedSubTopicId]);
      audienceUserIds.forEach((id) => baseFields.push(["audience_user_ids[]", String(id)]));

      for (const asset of assets) {
        if (!asset.file) continue; // Backend requires a file upload
        const formData = new FormData();
        baseFields.forEach(([k, v]) => formData.append(k, v));
        const assetTitle = asset.title.trim() || (assets.length === 1 ? title.trim() : `${title.trim()} (${asset.language_code})`);
        formData.append("material_type", asset.type);
        formData.append("is_active", "1");
        formData.append("file", asset.file);
        if (asset.url) formData.append("material_url", asset.url);
        if (assetTitle !== title.trim()) formData.append("title", assetTitle);

        await shortNoteApi.create(formData);
        created++;
      }

      if (created === 0) {
        throw new Error("No asset had a file uploaded. Please attach a file for each asset.");
      }
      toast.success(created > 1 ? `${created} short notes created successfully!` : "Short note created successfully!");
      router.push("/admin/short-notes");
    } catch (err: any) {
      const message = err?.message || "Failed to create short note";
      toast.error(
        created > 0
          ? `${created} note record(s) were created before the next upload failed: ${message}. Check the notes list before retrying to avoid duplicates.`
          : message
      );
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
    <div className="sn-surface min-h-screen">
      <div className="max-w-6xl mx-auto px-6 py-8 pb-16">
        {/* Page Header */}
        <div className="sn-page-header">
          <button
            type="button"
            onClick={() => router.push("/admin/short-notes")}
            className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-white/80 transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="sn-page-title">Create Short Note</h1>
            <p className="sn-page-subtitle">
              Link study materials to your curriculum hierarchy.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="sn-form-grid">
            {/* Left: Form */}
            <div className="space-y-6">
              {/* ── Curriculum Location ─────────────────────────────────────── */}
              <div className="sn-card p-6">
                <div className="flex items-start gap-3 mb-5">
                  <div className="sn-accent-bar h-5 mt-0.5" />
                  <div>
                    <h2 className="text-base font-semibold text-slate-800">Curriculum Location</h2>
                    <p className="text-sm text-slate-500 mt-0.5">Where this note lives in the hierarchy.</p>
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
              <div className="sn-card p-6">
                <div className="flex items-start gap-3 mb-5">
                  <div className="sn-accent-bar h-5 mt-0.5" />
                  <div>
                    <h2 className="text-base font-semibold text-slate-800">Note Details</h2>
                    <p className="text-sm text-slate-500 mt-0.5">Basic information about this note.</p>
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
              <Label htmlFor="desc">Description</Label>
              <Textarea
                id="desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief description of the content..."
                className="resize-none h-20"
              />
              <p className="text-xs text-slate-500">A short summary shown in note listings.</p>
            </div>
            <div className="grid gap-2">
              <Label>Learning Content</Label>
              <RichTextEditor
                value={content}
                onChange={setContent}
                ariaLabel="Short note learning content"
                minHeight={320}
                placeholder="Write the actual lesson here: explanations, examples, key concepts and revision points."
              />
              <p className="text-xs text-slate-500">This is the main lesson students will read. You can save a note with uploaded resources as well.</p>
            </div>
            <div className="grid gap-2">
              <Label>Status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="published">Published</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                </SelectContent>
              </Select>
            </div>
                </div>
              </div>

              {/* ── Assets ─────────────────────────────────────────────────── */}
              <div className="sn-card p-6">
                <div className="flex items-start justify-between mb-5">
                  <div className="flex items-start gap-3">
                    <div className="sn-accent-bar h-5 mt-0.5" />
                    <div>
                      <h2 className="text-base font-semibold text-slate-800">Assets</h2>
                      <p className="text-sm text-slate-500 mt-0.5">Attach files in multiple languages. A file upload is required.</p>
                    </div>
                  </div>
                  <button type="button" onClick={addAsset} className="sn-btn-ghost text-sm shrink-0">
                    <Plus className="h-4 w-4 mr-1.5" />
                    Add Asset
                  </button>
                </div>
                <div className="space-y-4 ml-4">
            {errors.assets && (
              <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <p className="text-xs font-medium">{errors.assets}</p>
              </div>
            )}

            {assets.length === 0 && (
              <div className="text-center py-8 text-slate-500 border-2 border-dashed border-slate-200 rounded-xl">
                <Upload className="h-8 w-8 mx-auto mb-2 text-slate-300" />
                <p className="text-sm">No assets added yet. Click "Add Asset" to attach files or links.</p>
              </div>
            )}

            {assets.map((asset, idx) => (
              <div key={idx} className="sn-asset space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="bg-white font-mono">#{idx + 1}</Badge>
                    {asset.is_default && (
                      <Badge variant="default" className="bg-amber-100 text-amber-700 hover:bg-amber-100 text-xs">Default</Badge>
                    )}
                  </div>
                  <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeAsset(idx)}>
                    <X className="h-4 w-4 text-red-500" />
                  </Button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="grid gap-1.5">
                    <Label className="text-xs">Language</Label>
                    <Select value={asset.language_code} onValueChange={(v) => updateAsset(idx, "language_code", v)}>
                      <SelectTrigger className="h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {LANGUAGE_OPTIONS.map((l) => (
                          <SelectItem key={l.value} value={l.value}>
                            <div className="flex items-center gap-2">
                              <Globe className="h-3.5 w-3.5" />
                              {l.label}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-1.5">
                    <Label className="text-xs">Type</Label>
                    <Select value={asset.type} onValueChange={(v) => updateAsset(idx, "type", v)}>
                      <SelectTrigger className="h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ASSET_TYPE_OPTIONS.map((t) => (
                          <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-1.5">
                    <Label className="text-xs">Title</Label>
                    <Input
                      value={asset.title}
                      onChange={(e) => updateAsset(idx, "title", e.target.value)}
                      placeholder="Asset title"
                      className="h-9"
                    />
                  </div>
                </div>

                {asset.type === "youtube" ? (
                  <div className="grid gap-1.5">
                    <Label className="text-xs">YouTube URL</Label>
                    <div className="flex items-center gap-2">
                      <Youtube className="h-4 w-4 text-red-500 shrink-0" />
                      <Input
                        value={asset.url}
                        onChange={(e) => updateAsset(idx, "url", e.target.value)}
                        placeholder="https://youtube.com/watch?v=..."
                        className="h-9"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-1.5">
                    <Label className="text-xs">
                      {asset.type === "video" ? "Video File" : asset.type === "image" ? "Image File" : "File"}
                    </Label>
                    <div className="flex items-center gap-2">
                      <Input
                        type="file"
                        onChange={(e) => {
                          const file = e.target.files?.[0] || null;
                          updateAsset(idx, "file", file);
                        }}
                        accept={
                          asset.type === "pdf" ? ".pdf" :
                          asset.type === "docx" ? ".doc,.docx" :
                          asset.type === "image" ? ".jpg,.jpeg,.png,.gif,.webp" :
                          asset.type === "video" ? ".mp4,.webm,.avi" : undefined
                        }
                        className="h-9 text-sm file:h-8 file:rounded-md file:border-0 file:bg-amber-100 file:text-amber-700 file:text-xs file:font-medium file:mr-2"
                      />
                      <div className="flex items-center gap-1 shrink-0">
                        <LinkIcon className="h-3.5 w-3.5 text-slate-400" />
                        <Input
                          value={asset.url}
                          onChange={(e) => updateAsset(idx, "url", e.target.value)}
                          placeholder="Or URL..."
                          className="h-9 w-32 text-xs"
                        />
                      </div>
                    </div>
                    {asset.file && (
                      <p className="text-xs text-slate-500">{asset.file.name} ({(asset.file.size / 1024 / 1024).toFixed(2)} MB)</p>
                    )}
                  </div>
                )}

                {!asset.is_default && (
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="text-xs h-6 p-0"
                    onClick={() => setAssets((prev) => prev.map((a, i) => ({ ...a, is_default: i === idx })))}
                  >
                    Set as Default
                  </Button>
                )}
              </div>
            ))}
                </div>
              </div>

              {/* ── Actions ─────────────────────────────────────────────────── */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button type="button" className="sn-btn-ghost" onClick={() => router.push("/admin/short-notes")} disabled={isSubmitting}>
                  Cancel
                </button>
                <button type="submit" className="sn-btn-primary" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <><Loader2 className="h-4 w-4 animate-spin" />Creating...</>
                  ) : (
                    <><Check className="h-4 w-4" />Create Short Note</>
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
