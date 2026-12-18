"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { shortNoteApi, departmentApi, curriculumApi, type ShortNoteAttachment } from "@/lib/api";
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
import { BlockEditor } from "@/components/short-notes/editor/BlockEditor";
import { Block } from "@/components/short-notes/editor/types";
import { htmlToBlocks, parseShortNoteBlocks, serializeBlocks } from "@/components/short-notes/content";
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
interface SubTopicItem { id: number; name?: string; sub_topic_name?: string; }

interface ShortNoteData {
  id: number;
  title: string;
  description?: string;
  content?: string;
  material_type?: string;
  material_url?: string;
  file_path?: string;
  original_filename?: string;
  department_id?: number;
  course_id?: number;
  chapter_id?: number;
  topic_id?: number;
  sub_topic_id?: number;
  level?: string;
  is_active?: boolean;
  parent_material_id?: number | null;
  created_at: string;
  updated_at: string;
  department?: { id: number; name: string } | null;
  course?: { id: number; name: string } | null;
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

const MEDIA_TYPE_OPTIONS = [
  { value: "pdf", label: "PDF", icon: FileText },
  { value: "docx", label: "DOCX", icon: FileText },
  { value: "image", label: "Image", icon: Image },
  { value: "video", label: "Video", icon: Video },
  { value: "youtube_link", label: "YouTube Link", icon: Youtube },
  { value: "other", label: "Other", icon: FileText },
];

interface NewAttachmentEntry {
  title: string;
  type: string;
  file: File | null;
  url: string;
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
  const [subTopics, setSubTopics] = useState<SubTopicItem[]>([]);

  const [selectedDeptId, setSelectedDeptId] = useState("");
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedChapterId, setSelectedChapterId] = useState("");
  const [selectedTopicId, setSelectedTopicId] = useState("");
  const [selectedSubTopicId, setSelectedSubTopicId] = useState("");
  const [level, setLevel] = useState("course");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [isActive, setIsActive] = useState(true);

  // The note's own payload (file or link). Backend: PUT /study-materials/{id}
  const [payloadType, setPayloadType] = useState("");
  const [payloadFile, setPayloadFile] = useState<File | null>(null);
  const [payloadUrl, setPayloadUrl] = useState("");

  // Attachments are separate short_note materials sharing this note's target.
  const [attachments, setAttachments] = useState<ShortNoteAttachment[]>([]);
  const [newAttachments, setNewAttachments] = useState<NewAttachmentEntry[]>([]);
  const [attachmentsToDelete, setAttachmentsToDelete] = useState<number[]>([]);

  useEffect(() => {
    if (id) loadData();
  }, [id]);

  const loadAttachments = async (noteData: ShortNoteData) => {
    try {
      const res = await shortNoteApi.getAttachments(noteData.id);
      const all = extractArray(res) as (ShortNoteAttachment & { type?: string })[];
      // The backend returns only resources explicitly attached to this note.
      const scoped = all.filter((a) => a.id !== noteData.id);
      setAttachments(
        scoped.map((a) => ({
          ...a,
          material_type: a.material_type || a.type,
        }))
      );
    } catch {
      setAttachments([]);
    }
  };

  const loadData = async () => {
    try {
      setPageLoading(true);

      const [noteRes, depsRes] = await Promise.all([
        shortNoteApi.getById(id),
        departmentApi.getAllSimple(),
      ]);

      const deps = extractArray(depsRes);
      setDepartments(deps);

      const noteData: ShortNoteData = (noteRes as any).data || noteRes;
      setNote(noteData);
      setTitle(noteData.title || "");
      setDescription(noteData.description || "");
      setBlocks(parseShortNoteBlocks(noteData.content) ?? htmlToBlocks(noteData.content));
      const resolvedLevel = noteData.sub_topic_id ? "sub_topic" : noteData.topic_id ? "topic" : noteData.chapter_id ? "chapter" : "course";
      setLevel(resolvedLevel);
      setIsActive(noteData.is_active !== false);
      setPayloadType(noteData.material_type || "");
      setPayloadUrl(noteData.material_url || "");
      setSelectedDeptId(noteData.department_id?.toString() || "");
      setSelectedCourseId(noteData.course_id?.toString() || "");
      setSelectedChapterId(noteData.chapter_id?.toString() || "");
      setSelectedTopicId(noteData.topic_id?.toString() || "");
      setSelectedSubTopicId(noteData.sub_topic_id?.toString() || "");

      const needsChapters = ["chapter", "topic", "sub_topic"].includes(resolvedLevel);
      const needsTopics = ["topic", "sub_topic"].includes(resolvedLevel);
      const needsSubTopics = resolvedLevel === "sub_topic";

      if (noteData.department_id) {
        const coursesRes = await curriculumApi.departmentCourses(noteData.department_id);
        setCourses(extractArray(coursesRes));
      }
      if (noteData.course_id && needsChapters) {
        const chaptersRes = await curriculumApi.getChapters(noteData.course_id);
        setChapters(extractArray(chaptersRes));
      }
      if (noteData.chapter_id && needsTopics) {
        const topicsRes = await curriculumApi.getChapterTopics(noteData.chapter_id);
        setTopics(extractArray(topicsRes));
      }
      if (noteData.topic_id && needsSubTopics) {
        const subRes = await curriculumApi.getSubTopics(noteData.topic_id);
        setSubTopics(extractArray(subRes));
      }

      await loadAttachments(noteData);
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

  const loadSubTopics = async (topicId: string) => {
    if (!topicId) { setSubTopics([]); return; }
    try {
      const res = await curriculumApi.getSubTopics(parseInt(topicId));
      setSubTopics(extractArray(res));
    } catch { setSubTopics([]); }
  };

  const handleDepartmentChange = (value: string) => {
    setSelectedDeptId(value);
    setSelectedCourseId("");
    setSelectedChapterId("");
    setSelectedTopicId("");
    setSelectedSubTopicId("");
    setCourses([]); setChapters([]); setTopics([]); setSubTopics([]);
    if (value) loadCourses(value);
  };

  const handleLevelChange = (value: string) => {
    setLevel(value);
    setSelectedChapterId("");
    setSelectedTopicId("");
    setSelectedSubTopicId("");
    setChapters([]); setTopics([]); setSubTopics([]);
  };

  const handleCourseChange = (value: string) => {
    setSelectedCourseId(value);
    setSelectedChapterId("");
    setSelectedTopicId("");
    setSelectedSubTopicId("");
    setChapters([]); setTopics([]); setSubTopics([]);
    if (value && (level === "chapter" || level === "topic" || level === "sub_topic")) loadChapters(value);
  };

  const handleChapterChange = (value: string) => {
    setSelectedChapterId(value);
    setSelectedTopicId("");
    setSelectedSubTopicId("");
    setTopics([]); setSubTopics([]);
    if (value && (level === "topic" || level === "sub_topic")) loadTopics(value);
  };

  const handleTopicChange = (value: string) => {
    setSelectedTopicId(value);
    setSelectedSubTopicId("");
    setSubTopics([]);
    if (value && level === "sub_topic") loadSubTopics(value);
  };

  const addNewAttachment = () => {
    setNewAttachments((prev) => [
      ...prev,
      { title: "", type: "pdf", file: null, url: "" },
    ]);
  };

  const removeNewAttachment = (index: number) => {
    setNewAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const updateNewAttachment = (index: number, field: keyof NewAttachmentEntry, value: any) => {
    setNewAttachments((prev) => prev.map((a, i) => (i === index ? { ...a, [field]: value } : a)));
  };

  const removeAttachment = (attachmentId: number) => {
    setAttachmentsToDelete((prev) => [...prev, attachmentId]);
    setAttachments((prev) => prev.filter((a) => a.id !== attachmentId));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Title is required");
      return;
    }
    if (level === "course" && !selectedCourseId) {
      toast.error("Course is required");
      return;
    }
    if ((level === "chapter" || level === "topic" || level === "sub_topic") && !selectedChapterId) {
      toast.error("Chapter is required for this level");
      return;
    }
    if ((level === "topic" || level === "sub_topic") && !selectedTopicId) {
      toast.error("Topic is required for this level");
      return;
    }
    if (level === "sub_topic" && !selectedSubTopicId) {
      toast.error("Sub Topic is required for this level");
      return;
    }
    let noteDetailsSaved = false;
    try {
      setIsSubmitting(true);

      const formData = new FormData();
      formData.append("title", title.trim());
      formData.append("description", description);
      formData.append("content", serializeBlocks(blocks));
      formData.append("is_active", isActive ? "1" : "0");
      // Send empty values too so the backend can clear stale curriculum links
      // when a note is moved from a deeper level to a parent level.
      formData.append("department_id", selectedDeptId);
      formData.append("course_id", selectedCourseId);
      formData.append("chapter_id", selectedChapterId);
      formData.append("topic_id", selectedTopicId);
      formData.append("sub_topic_id", selectedSubTopicId);

      // Media replacement on the note itself (file wins over URL)
      if (payloadFile) {
        formData.append("file", payloadFile);
      }
      if (payloadUrl.trim() && payloadUrl.trim() !== (note?.material_url || "")) {
        formData.append("material_url", payloadUrl.trim());
      }
      if (payloadType) formData.append("material_type", payloadType);

      await shortNoteApi.update(id, formData);
      noteDetailsSaved = true;

      for (const attachmentId of attachmentsToDelete) {
        await shortNoteApi.deleteAttachment(attachmentId);
      }

      for (const att of newAttachments) {
        const attFormData = new FormData();
        attFormData.append("type", "short_note");
        attFormData.append("title", att.title.trim() || title.trim());
        attFormData.append("parent_material_id", String(id));
        if (selectedDeptId) attFormData.append("department_id", selectedDeptId);
        if (selectedCourseId) attFormData.append("course_id", selectedCourseId);
        if (selectedChapterId) attFormData.append("chapter_id", selectedChapterId);
        if (selectedTopicId) attFormData.append("topic_id", selectedTopicId);
        if (selectedSubTopicId) attFormData.append("sub_topic_id", selectedSubTopicId);
        if (att.type) attFormData.append("material_type", att.type);
        if (att.file) attFormData.append("file", att.file);
        if (att.url.trim()) attFormData.append("material_url", att.url.trim());
        if (att.type === "youtube_link" && !att.url.trim()) throw new Error("A YouTube URL is required for each YouTube resource.");
        if (att.type !== "youtube_link" && !att.file && !att.url.trim()) throw new Error("Provide a file or URL for each resource.");
        await shortNoteApi.createAttachment(attFormData);
      }

      toast.success("Short note updated successfully!");
      router.push("/admin/short-notes");
    } catch (err: any) {
      const message = err?.message || "An unexpected error occurred";
      toast.error(
        noteDetailsSaved
          ? `Note details were saved, but an attachment change failed: ${message}. Review the attachments and retry.`
          : message
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const needsChapters = level === "chapter" || level === "topic" || level === "sub_topic";
  const needsTopics = level === "topic" || level === "sub_topic";
  const needsSubTopics = level === "sub_topic";

  if (pageLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-6 w-6 animate-spin text-[#594fb6]" />
      </div>
    );
  }

  if (!note) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <p className="text-[#6E6D78]">Short note not found.</p>
        <Button variant="outline" onClick={() => router.push("/admin/short-notes")}>
          <ArrowLeft className="h-4 w-4 mr-2" />Back to short notes
        </Button>
      </div>
    );
  }

  const mediaIcon = (type?: string) =>
    type === "youtube_link" ? <Youtube className="h-5 w-5 text-red-500" /> :
    type === "video" ? <Video className="h-5 w-5 text-blue-500" /> :
    type === "image" ? <Image className="h-5 w-5 text-green-500" /> :
    <FileText className="h-5 w-5 text-amber-500" />;

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-12">
      <div className="flex items-start gap-3 border-b border-[#E0E1DA] pb-5">
        <Button
          variant="outline"
          size="icon"
          onClick={() => router.push("/admin/short-notes")}
          className="mt-0.5 shrink-0 bg-white"
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#D99A1E]">Short note</p>
          <h1 className="mt-1 flex items-center gap-2 font-display text-[26px] font-semibold leading-tight tracking-[-0.025em] text-[#1B1A22]">
            <Bookmark className="h-5 w-5 text-[#D99A1E]" />
            Edit short note
          </h1>
          <p className="mt-2 text-sm text-[#6E6D78]">
            Update the short note details, curriculum location, or attachments.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card className="cms-panel">
          <CardHeader className="border-b border-[#ECEDE7] pb-4">
            <CardTitle className="font-display text-lg font-semibold text-[#1B1A22]">Curriculum location</CardTitle>
            <CardDescription>Update where this short note belongs.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Department</Label>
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
                  <Label>Chapter <span className="text-destructive">*</span></Label>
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
                  <Label>Topic <span className="text-destructive">*</span></Label>
                  <Select value={selectedTopicId} onValueChange={handleTopicChange} disabled={!selectedChapterId}>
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
                {needsSubTopics && (
                  <div className="grid gap-2">
                    <Label>Sub Topic <span className="text-destructive">*</span></Label>
                    <Select value={selectedSubTopicId} onValueChange={setSelectedSubTopicId} disabled={!selectedTopicId}>
                      <SelectTrigger>
                        <SelectValue placeholder={selectedTopicId ? "Select sub topic..." : "Select topic first"} />
                      </SelectTrigger>
                      <SelectContent>
                        {subTopics.map((s) => (
                          <SelectItem key={s.id} value={s.id.toString()}>
                            {s.sub_topic_name || s.name || `Sub Topic #${s.id}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="cms-panel">
          <CardHeader className="border-b border-[#ECEDE7] pb-4">
            <CardTitle className="font-display text-lg font-semibold text-[#1B1A22]">Note details</CardTitle>
            <CardDescription>Update the basic information.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            <div className="grid gap-2">
              <Label htmlFor="title">Title <span className="text-destructive">*</span></Label>
              <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="desc">Description</Label>
              <Textarea id="desc" value={description} onChange={(e) => setDescription(e.target.value)} className="resize-none h-20" />
              <p className="text-xs text-[#6E6D78]">A short summary shown in note listings.</p>
            </div>
            <div className="grid gap-2">
              <Label>Learning content</Label>
              <BlockEditor initialBlocks={blocks} onChange={setBlocks} />
            </div>
            <div className="grid gap-2 max-w-xs">
              <Label>Availability</Label>
              <Select value={isActive ? "active" : "inactive"} onValueChange={(value) => setIsActive(value === "active")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active — visible in the CMS/API</SelectItem>
                  <SelectItem value="inactive">Inactive — hidden from public lists</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card className="cms-panel">
          <CardHeader className="border-b border-[#ECEDE7] pb-4">
            <CardTitle className="font-display text-lg font-semibold text-[#1B1A22]">Attached media</CardTitle>
            <CardDescription>
              The file or link carried by this note. Uploading a new file replaces the existing one.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            {note.file_path && !note.file_path.endsWith(".link") && (
              <div className="flex items-center gap-3 rounded-lg border border-[#E0E1DA] bg-[#FAFAF8] p-3">
                {mediaIcon(note.material_type)}
                <div className="flex-1 min-w-0">
                  <p className="truncate text-sm font-medium text-[#1B1A22]">
                    {note.original_filename || note.file_path}
                  </p>
                  <p className="text-xs text-[#6E6D78]">Current file on the server</p>
                </div>
                <Badge variant="outline" className="text-xs">existing</Badge>
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Replace with file</Label>
                <Input
                  type="file"
                  onChange={(e) => setPayloadFile(e.target.files?.[0] || null)}
                  className="text-sm file:h-8 file:rounded-md file:border-0 file:bg-[#F4F2FC] file:text-[#594fb6] file:text-xs file:font-medium file:mr-2"
                />
              </div>
              <div className="grid gap-2">
                <Label>Media type</Label>
                <Select value={payloadType} onValueChange={setPayloadType}>
                  <SelectTrigger>
                    <SelectValue placeholder="Auto / none" />
                  </SelectTrigger>
                  <SelectContent>
                    {MEDIA_TYPE_OPTIONS.map((t) => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-2">
              <Label className="flex items-center gap-1.5">
                <LinkIcon className="h-3.5 w-3.5 text-[#9A99A3]" /> External link (used if no file chosen)
              </Label>
              <Input
                value={payloadUrl}
                onChange={(e) => setPayloadUrl(e.target.value)}
                placeholder="https://..."
                className="h-9"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="cms-panel">
          <CardHeader className="flex flex-row items-center justify-between border-b border-[#ECEDE7] pb-4">
            <div>
              <CardTitle className="font-display text-lg font-semibold text-[#1B1A22]">Related attachments</CardTitle>
              <CardDescription>
                Additional files or links attached to this note&apos;s curriculum location.
              </CardDescription>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={addNewAttachment} className="bg-white">
              <Plus className="h-4 w-4 mr-1" />
              Add attachment
            </Button>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            {attachments.length > 0 && (
              <div className="space-y-3">
                <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#6E6D78]">Current attachments</p>
                {attachments.map((att) => (
                  <div key={att.id} className="flex items-center gap-3 rounded-lg border border-[#E0E1DA] bg-white p-3">
                    <div className="shrink-0">{mediaIcon(att.material_type)}</div>
                    <div className="flex-1 min-w-0">
                      <p className="truncate text-sm font-medium text-[#1B1A22]">
                        {att.title || att.original_filename || att.material_url || `Attachment #${att.id}`}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <Badge variant="outline" className="text-xs">{att.material_type || "other"}</Badge>
                        {att.material_url && <span className="max-w-[240px] truncate text-xs text-[#9A99A3]">{att.material_url}</span>}
                      </div>
                    </div>
                    <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={() => removeAttachment(att.id)}>
                      <Trash2 className="h-4 w-4 text-[#C2543C]" />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            <Separator />

            {newAttachments.length === 0 && attachments.length === 0 && (
              <div className="rounded-lg border border-dashed border-[#D9DBD2] py-6 text-center text-[#6E6D78]">
                <Upload className="mx-auto mb-2 h-7 w-7 text-[#C9CBC1]" />
                <p className="text-sm">No attachments. Add files or links related to this note.</p>
              </div>
            )}

            {newAttachments.map((att, idx) => (
              <div key={`new-${idx}`} className="space-y-3 rounded-lg border border-[#E0E1DA] bg-[#FAFAF8] p-4">
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className="bg-white font-mono text-xs">New #{idx + 1}</Badge>
                  <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeNewAttachment(idx)}>
                    <X className="h-4 w-4 text-[#C2543C]" />
                  </Button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label className="text-xs">Title</Label>
                    <Input value={att.title} onChange={(e) => updateNewAttachment(idx, "title", e.target.value)} placeholder="Attachment title" className="h-9" />
                  </div>
                  <div className="grid gap-1.5">
                    <Label className="text-xs">Type</Label>
                    <Select value={att.type} onValueChange={(v) => updateNewAttachment(idx, "type", v)}>
                      <SelectTrigger className="h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {MEDIA_TYPE_OPTIONS.map((t) => (
                          <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                {att.type === "youtube_link" ? (
                  <div className="grid gap-1.5">
                    <Label className="text-xs">YouTube URL</Label>
                    <div className="flex items-center gap-2">
                      <Youtube className="h-4 w-4 text-red-500 shrink-0" />
                      <Input value={att.url} onChange={(e) => updateNewAttachment(idx, "url", e.target.value)} placeholder="https://youtube.com/watch?v=..." className="h-9" />
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-1.5">
                    <Label className="text-xs">File</Label>
                    <div className="flex items-center gap-2">
                      <Input
                        type="file"
                        onChange={(e) => { const f = e.target.files?.[0] || null; updateNewAttachment(idx, "file", f); }}
                        accept={att.type === "pdf" ? ".pdf" : att.type === "docx" ? ".doc,.docx" : att.type === "image" ? ".jpg,.jpeg,.png,.gif,.webp" : att.type === "video" ? ".mp4,.webm,.avi" : undefined}
                        className="h-9 text-sm file:h-8 file:rounded-md file:border-0 file:bg-[#F4F2FC] file:text-[#594fb6] file:text-xs file:font-medium file:mr-2"
                      />
                      <div className="flex items-center gap-1 shrink-0">
                        <LinkIcon className="h-3.5 w-3.5 text-[#9A99A3]" />
                        <Input value={att.url} onChange={(e) => updateNewAttachment(idx, "url", e.target.value)} placeholder="Or URL..." className="h-9 w-32 text-xs" />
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
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Saving...</>
            ) : (
              <><Save className="h-4 w-4 mr-2" />Save changes</>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
