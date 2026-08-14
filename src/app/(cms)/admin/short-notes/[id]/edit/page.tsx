"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { shortNoteApi, departmentApi, curriculumApi, type ShortNoteAsset } from "@/lib/api";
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
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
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
  Save,
  Trash2,
} from "lucide-react";

interface Department { id: number; name: string; }
interface Course { id: number; name: string; code?: string; }
interface Chapter { id: number; name: string; order_index?: number; }
interface TopicItem { id: number; name?: string; topic_name?: string; }

interface ShortNoteData {
  id: number;
  title: string;
  description?: string;
  department_id?: number;
  course_id?: number;
  chapter_id?: number;
  topic_id?: number;
  sub_topic_id?: number;
  level: string;
  status: string;
  created_at: string;
  updated_at: string;
  department?: { id: number; name: string };
  course?: { id: number; name: string };
}

const extractArray = (res: any) => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (res.data && Array.isArray(res.data)) return res.data;
  if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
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

interface NewAssetEntry {
  language_code: string;
  type: string;
  title: string;
  file: File | null;
  url: string;
  is_default: boolean;
}

export default function EditShortNotePage() {
  const router = useRouter();
  const params = useParams();
  const id = parseInt(params.id as string);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);

  const [note, setNote] = useState<ShortNoteData | null>(null);

  const [departments, setDepartments] = useState<Department[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [topics, setTopics] = useState<TopicItem[]>([]);

  const [selectedDeptId, setSelectedDeptId] = useState("");
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedChapterId, setSelectedChapterId] = useState("");
  const [selectedTopicId, setSelectedTopicId] = useState("");
  const [selectedSubTopicId, setSelectedSubTopicId] = useState("");
  const [level, setLevel] = useState("course");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("published");
  const [audience, setAudience] = useState("public");
  const [audienceUserIds, setAudienceUserIds] = useState<number[]>([]);

  const [existingAssets, setExistingAssets] = useState<ShortNoteAsset[]>([]);
  const [newAssets, setNewAssets] = useState<NewAssetEntry[]>([]);
  const [assetsToDelete, setAssetsToDelete] = useState<number[]>([]);
  const [assetsLoading, setAssetsLoading] = useState(false);

  useEffect(() => {
    if (id) loadData();
  }, [id]);

  const loadData = async () => {
    try {
      setPageLoading(true);

      const [noteRes, depsRes, assetsRes] = await Promise.all([
        shortNoteApi.getById(id),
        departmentApi.getAllSimple(),
        shortNoteApi.getAssets(id).catch(() => []),
      ]);

      const deps = extractArray(depsRes);
      setDepartments(deps);

      const noteData = (noteRes as any).data || noteRes;
      setNote(noteData);
      setTitle(noteData.title || "");
      setDescription(noteData.description || "");
      setLevel(noteData.level || "course");
      setStatus(noteData.status || "published");
      setAudience(noteData.audience || "public");
      setAudienceUserIds(Array.isArray(noteData.audience_user_ids) ? noteData.audience_user_ids.map(Number) : []);
      setSelectedDeptId(noteData.department_id?.toString() || "");
      setSelectedCourseId(noteData.course_id?.toString() || "");
      setSelectedChapterId(noteData.chapter_id?.toString() || "");
      setSelectedTopicId(noteData.topic_id?.toString() || "");
      setSelectedSubTopicId(noteData.sub_topic_id?.toString() || "");

      const assets = extractArray(assetsRes);
      setExistingAssets(assets);

      if (noteData.course_id) {
        const coursesRes = await curriculumApi.departmentCourses(noteData.department_id);
        setCourses(extractArray(coursesRes));
      }
      if (noteData.course_id && (noteData.level === "chapter" || noteData.level === "topic" || noteData.level === "sub_topic")) {
        const chaptersRes = await curriculumApi.getChapters(noteData.course_id);
        setChapters(extractArray(chaptersRes));
      }
      if (noteData.chapter_id && (noteData.level === "topic" || noteData.level === "sub_topic")) {
        const topicsRes = await curriculumApi.getChapterTopics(noteData.chapter_id);
        setTopics(extractArray(topicsRes));
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load short note");
      router.push("/admin/short-notes");
    } finally {
      setPageLoading(false);
    }
  };

  const loadCourses = async (deptId: string) => {
    if (!deptId) { setCourses([]); return; }
    try {
      const res = await curriculumApi.departmentCourses(parseInt(deptId));
      setCourses(extractArray(res));
    } catch { setCourses([]); }
  };

  const loadChapters = async (courseId: string) => {
    if (!courseId) { setChapters([]); return; }
    try {
      const res = await curriculumApi.getChapters(parseInt(courseId));
      setChapters(extractArray(res));
    } catch { setChapters([]); }
  };

  const loadTopics = async (chapterId: string) => {
    if (!chapterId) { setTopics([]); return; }
    try {
      const res = await curriculumApi.getChapterTopics(parseInt(chapterId));
      setTopics(extractArray(res));
    } catch { setTopics([]); }
  };

  const handleDepartmentChange = (value: string) => {
    setSelectedDeptId(value);
    setSelectedCourseId("");
    setSelectedChapterId("");
    setSelectedTopicId("");
    setSelectedSubTopicId("");
    setCourses([]); setChapters([]); setTopics([]);
    if (value) loadCourses(value);
  };

  const handleLevelChange = (value: string) => {
    setLevel(value);
    setSelectedChapterId("");
    setSelectedTopicId("");
    setSelectedSubTopicId("");
    setChapters([]); setTopics([]);
  };

  const handleCourseChange = (value: string) => {
    setSelectedCourseId(value);
    setSelectedChapterId("");
    setSelectedTopicId("");
    setSelectedSubTopicId("");
    setChapters([]); setTopics([]);
    if (value && (level === "chapter" || level === "topic" || level === "sub_topic")) loadChapters(value);
  };

  const handleChapterChange = (value: string) => {
    setSelectedChapterId(value);
    setSelectedTopicId("");
    setSelectedSubTopicId("");
    setTopics([]);
    if (value && (level === "topic" || level === "sub_topic")) loadTopics(value);
  };

  const addNewAsset = () => {
    setNewAssets((prev) => [
      ...prev,
      { language_code: "en", type: "pdf", title: "", file: null, url: "", is_default: false },
    ]);
  };

  const removeNewAsset = (index: number) => {
    setNewAssets((prev) => prev.filter((_, i) => i !== index));
  };

  const updateNewAsset = (index: number, field: keyof NewAssetEntry, value: any) => {
    setNewAssets((prev) => prev.map((a, i) => (i === index ? { ...a, [field]: value } : a)));
  };

  const removeExistingAsset = (assetId: number) => {
    setAssetsToDelete((prev) => [...prev, assetId]);
    setExistingAssets((prev) => prev.filter((a) => a.id !== assetId));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Title is required");
      return;
    }
    try {
      setIsSubmitting(true);

      const formData = new FormData();
      formData.append("title", title.trim());
      formData.append("description", description);
      formData.append("level", level);
      formData.append("status", status);
      formData.append("audience", audience);
      audienceUserIds.forEach((id) => formData.append("audience_user_ids[]", String(id)));
      formData.append("department_id", selectedDeptId);
      formData.append("course_id", selectedCourseId);
      if (selectedChapterId) formData.append("chapter_id", selectedChapterId);
      if (selectedTopicId) formData.append("topic_id", selectedTopicId);
      if (selectedSubTopicId) formData.append("sub_topic_id", selectedSubTopicId);

      await shortNoteApi.update(id, formData);

      for (const assetId of assetsToDelete) {
        await shortNoteApi.deleteAsset(id, assetId).catch(() => {});
      }

      for (const asset of newAssets) {
        const assetFormData = new FormData();
        assetFormData.append("language_code", asset.language_code);
        assetFormData.append("type", asset.type);
        assetFormData.append("title", asset.title);
        assetFormData.append("is_default", asset.is_default ? "1" : "0");
        if (asset.file) assetFormData.append("file", asset.file);
        if (asset.url) assetFormData.append("url", asset.url);
        await shortNoteApi.addAsset(id, assetFormData).catch(() => {});
      }

      toast.success("Short note updated successfully!");
      router.push("/admin/short-notes");
    } catch (err: any) {
      toast.error(err.message || "Failed to update short note");
    } finally {
      setIsSubmitting(false);
    }
  };

  const needsChapters = level === "chapter" || level === "topic" || level === "sub_topic";
  const needsTopics = level === "topic" || level === "sub_topic";

  if (pageLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    );
  }

  if (!note) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <p className="text-slate-500">Short note not found.</p>
        <Button variant="outline" onClick={() => router.push("/admin/short-notes")}>
          <ArrowLeft className="h-4 w-4 mr-2" />Back to Short Notes
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-12 animate-in fade-in duration-500">
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.push("/admin/short-notes")}
          className="rounded-2xl hover:bg-slate-100 shrink-0"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Bookmark className="h-6 w-6 text-amber-500" />
            Edit Short Note
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Update the short note details, curriculum location, or assets.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        <Card className="border-t-4 border-t-amber-500">
          <CardHeader>
            <CardTitle>Curriculum Location</CardTitle>
            <CardDescription>Update where this short note belongs.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Department <span className="text-destructive">*</span></Label>
                <Select value={selectedDeptId} onValueChange={handleDepartmentChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select department..." />
                  </SelectTrigger>
                  <SelectContent>
                    {departments.map((d) => (
                      <SelectItem key={d.id} value={d.id.toString()}>{d.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Level <span className="text-destructive">*</span></Label>
                <Select value={level} onValueChange={handleLevelChange}>
                  <SelectTrigger>
                    <SelectValue />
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
              <div className="grid gap-2">
                <Label>Course <span className="text-destructive">*</span></Label>
                <Select value={selectedCourseId} onValueChange={handleCourseChange} disabled={!selectedDeptId}>
                  <SelectTrigger>
                    <SelectValue placeholder={selectedDeptId ? "Select course..." : "Select department first"} />
                  </SelectTrigger>
                  <SelectContent>
                    {courses.map((c) => (
                      <SelectItem key={c.id} value={c.id.toString()}>
                        {c.code ? `${c.code} - ` : ""}{c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {needsChapters && (
                <div className="grid gap-2">
                  <Label>Chapter</Label>
                  <Select value={selectedChapterId} onValueChange={handleChapterChange} disabled={!selectedCourseId}>
                    <SelectTrigger>
                      <SelectValue placeholder={selectedCourseId ? "Select chapter..." : "Select course first"} />
                    </SelectTrigger>
                    <SelectContent>
                      {chapters.map((c) => (
                        <SelectItem key={c.id} value={c.id.toString()}>
                          {c.order_index ? `${c.order_index}. ` : ""}{c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            {needsTopics && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label>Topic</Label>
                  <Select value={selectedTopicId} onValueChange={setSelectedTopicId} disabled={!selectedChapterId}>
                    <SelectTrigger>
                      <SelectValue placeholder={selectedChapterId ? "Select topic..." : "Select chapter first"} />
                    </SelectTrigger>
                    <SelectContent>
                      {topics.map((t) => (
                        <SelectItem key={t.id} value={t.id.toString()}>
                          {t.topic_name || t.name || `Topic #${t.id}`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Note Details</CardTitle>
            <CardDescription>Update the basic information.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="title">Title <span className="text-destructive">*</span></Label>
              <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="desc">Description</Label>
              <Textarea id="desc" value={description} onChange={(e) => setDescription(e.target.value)} className="resize-none h-20" />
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
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Assets</CardTitle>
              <CardDescription>Manage files and links attached to this short note.</CardDescription>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={addNewAsset}>
              <Plus className="h-4 w-4 mr-1" />
              Add Asset
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {existingAssets.length > 0 && (
              <div className="space-y-3">
                <p className="text-sm font-medium text-slate-700">Current Assets</p>
                {existingAssets.map((asset) => (
                  <div key={asset.id} className="flex items-center gap-3 p-3 border border-slate-200 rounded-lg bg-white">
                    <div className="shrink-0">
                      {asset.type === "youtube" ? <Youtube className="h-5 w-5 text-red-500" /> :
                       asset.type === "video" ? <Video className="h-5 w-5 text-blue-500" /> :
                       asset.type === "image" ? <Image className="h-5 w-5 text-green-500" /> :
                       <FileText className="h-5 w-5 text-amber-500" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{asset.title || asset.file_path || asset.url || `Asset #${asset.id}`}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <Badge variant="outline" className="text-xs">{asset.language_code?.toUpperCase()}</Badge>
                        <Badge variant="outline" className="text-xs">{asset.type}</Badge>
                        {asset.is_default && <Badge variant="default" className="bg-amber-100 text-amber-700 hover:bg-amber-100 text-xs">Default</Badge>}
                      </div>
                    </div>
                    <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={() => removeExistingAsset(asset.id)}>
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            <Separator />

            {newAssets.length === 0 && existingAssets.length === 0 && (
              <div className="text-center py-6 text-slate-500 border-2 border-dashed border-slate-200 rounded-xl">
                <Upload className="h-8 w-8 mx-auto mb-2 text-slate-300" />
                <p className="text-sm">No assets. Add files or links to this short note.</p>
              </div>
            )}

            {newAssets.map((asset, idx) => (
              <div key={`new-${idx}`} className="p-4 border border-slate-200 rounded-xl bg-slate-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className="bg-white font-mono text-xs">New #{idx + 1}</Badge>
                  <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeNewAsset(idx)}>
                    <X className="h-4 w-4 text-red-500" />
                  </Button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="grid gap-1.5">
                    <Label className="text-xs">Language</Label>
                    <Select value={asset.language_code} onValueChange={(v) => updateNewAsset(idx, "language_code", v)}>
                      <SelectTrigger className="h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {LANGUAGE_OPTIONS.map((l) => (
                          <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-1.5">
                    <Label className="text-xs">Type</Label>
                    <Select value={asset.type} onValueChange={(v) => updateNewAsset(idx, "type", v)}>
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
                    <Input value={asset.title} onChange={(e) => updateNewAsset(idx, "title", e.target.value)} placeholder="Asset title" className="h-9" />
                  </div>
                </div>
                {asset.type === "youtube" ? (
                  <div className="grid gap-1.5">
                    <Label className="text-xs">YouTube URL</Label>
                    <div className="flex items-center gap-2">
                      <Youtube className="h-4 w-4 text-red-500 shrink-0" />
                      <Input value={asset.url} onChange={(e) => updateNewAsset(idx, "url", e.target.value)} placeholder="https://youtube.com/watch?v=..." className="h-9" />
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-1.5">
                    <Label className="text-xs">File</Label>
                    <div className="flex items-center gap-2">
                      <Input type="file" onChange={(e) => { const f = e.target.files?.[0] || null; updateNewAsset(idx, "file", f); }}
                        accept={asset.type === "pdf" ? ".pdf" : asset.type === "docx" ? ".doc,.docx" : asset.type === "image" ? ".jpg,.jpeg,.png,.gif,.webp" : ".mp4,.webm,.avi"}
                        className="h-9 text-sm file:h-8 file:rounded-md file:border-0 file:bg-amber-100 file:text-amber-700 file:text-xs file:font-medium file:mr-2" />
                      <div className="flex items-center gap-1 shrink-0">
                        <LinkIcon className="h-3.5 w-3.5 text-slate-400" />
                        <Input value={asset.url} onChange={(e) => updateNewAsset(idx, "url", e.target.value)} placeholder="Or URL..." className="h-9 w-32 text-xs" />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="flex items-center justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => router.push("/admin/short-notes")} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting} className="bg-amber-500 hover:bg-amber-600 text-white">
            {isSubmitting ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Saving...</>
            ) : (
              <><Save className="h-4 w-4 mr-2" />Save Changes</>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
