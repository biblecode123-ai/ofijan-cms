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
import {
  ArrowLeft,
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
    if (level === "topic" && !selectedTopicId) newErrors.topic_id = "Topic is required for topic-level notes";
    if (level === "sub_topic" && !selectedSubTopicId) newErrors.sub_topic_id = "Sub topic is required for sub-topic-level notes";
    
    // Check if at least one asset has a file or URL
    const hasValidAsset = assets.some(a => a.file || a.url);
    if (assets.length === 0 || !hasValidAsset) {
      newErrors.assets = "At least one asset with a file or URL is required";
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
      
      const baseFields: Array<[string, string]> = [
        ["title", title.trim()],
        ["description", description],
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

      let created = 0;
      for (const asset of assets) {
        if (!asset.file && !asset.url) continue; 
        const formData = new FormData();
        baseFields.forEach(([k, v]) => formData.append(k, v));
        const assetTitle = asset.title.trim() || (assets.length === 1 ? title.trim() : `${title.trim()} (${asset.language_code})`);
        formData.append("material_type", asset.type);
        formData.append("is_active", "1");
        if (asset.file) formData.append("file", asset.file);
        if (asset.url) formData.append("material_url", asset.url);
        if (assetTitle !== title.trim()) formData.append("title", assetTitle);

        await shortNoteApi.create(formData);
        created++;
      }

      if (created === 0) {
        throw new Error("No valid assets added.");
      }
      toast.success(created > 1 ? `${created} short notes created successfully!` : "Short note created successfully!");
      router.push("/admin/short-notes");
    } catch (err: any) {
      toast.error(err.message || "Failed to create short note");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (pageLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    );
  }

  const deptName = departments.find(d => d.id.toString() === selectedDeptId)?.name;
  const courseName = courses.find(c => c.id.toString() === selectedCourseId)?.name;
  const chapterName = chapters.find(c => c.id.toString() === selectedChapterId)?.name;
  const topicName = topics.find(t => t.id.toString() === selectedTopicId)?.topic_name || topics.find(t => t.id.toString() === selectedTopicId)?.name;
  const subtopicName = subTopics.find(s => s.id.toString() === selectedSubTopicId)?.name;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <Button variant="ghost" onClick={() => router.push("/admin/short-notes")}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Notes
        </Button>
        <h1 className="text-2xl font-bold">Create New Short Note</h1>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
            <Card>
                <CardHeader>
                    <CardTitle>Note Information</CardTitle>
                    <CardDescription>Enter details about the short note.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="grid gap-2">
                        <Label htmlFor="title">Title <span className="text-destructive">*</span></Label>
                        <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} required />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="desc">Description</Label>
                        <Textarea id="desc" value={description} onChange={(e) => setDescription(e.target.value)} />
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Curriculum Location</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    {/* ... (Similar structure to before, simplified) ... */}
                </CardContent>
            </Card>
        </div>
        
        <div className="lg:col-span-1">
            <CurriculumTree
                department={deptName}
                course={courseName}
                chapter={chapterName}
                topic={topicName}
                subtopic={subtopicName}
                level={level}
            />
        </div>
      </form>
    </div>
  );
}
