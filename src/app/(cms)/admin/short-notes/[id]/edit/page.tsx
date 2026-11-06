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
import { RichTextEditor } from "@/components/ui/rich-text-editor";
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
  level: string;
  status: string;
  audience?: string;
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
  const [content, setContent] = useState("");
  const [status, setStatus] = useState("published");
  const [audience, setAudience] = useState("public");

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
    if (!noteData.course_id) {
      setAttachments([]);
      return;
    }
    try {
      const res = await shortNoteApi.getAttachments(noteData.course_id);
      const all = extractArray(res) as (ShortNoteAttachment & { type?: string })[];
      // The API returns all short notes for the course. Keep only sibling
      // assets attached to the exact same curriculum node.
      const scoped = all.filter((a) => {
        if (a.id === noteData.id) return false;
        if ((a.chapter_id ?? null) !== (noteData.chapter_id ?? null)) return false;
        if ((a.topic_id ?? null) !== (noteData.topic_id ?? null)) return false;
        if ((a.sub_topic_id ?? null) !== (noteData.sub_topic_id ?? null)) return false;
        return true;
      });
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
      setContent(noteData.content || "");
      setLevel(noteData.level || "course");
      setStatus(noteData.status || "published");
      setAudience(noteData.audience || "public");
      setPayloadType(noteData.material_type || "");
      setPayloadUrl(noteData.material_url || "");
      setSelectedDeptId(noteData.department_id?.toString() || "");
      setSelectedCourseId(noteData.course_id?.toString() || "");
      setSelectedChapterId(noteData.chapter_id?.toString() || "");
      setSelectedTopicId(noteData.topic_id?.toString() || "");
      setSelectedSubTopicId(noteData.sub_topic_id?.toString() || "");

      const needsChapters = ["chapter", "topic", "sub_topic"].includes(noteData.level);
      const needsTopics = ["topic", "sub_topic"].includes(noteData.level);
      const needsSubTopics = noteData.level === "sub_topic";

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
      formData.append("content", content);
      formData.append("level", level);
      formData.append("status", status);
      formData.append("audience", audience);
      if (selectedDeptId) formData.append("department_id", selectedDeptId);
      if (selectedCourseId) formData.append("course_id", selectedCourseId);
      if (selectedChapterId) formData.append("chapter_id", selectedChapterId);
      if (selectedTopicId) formData.append("topic_id", selectedTopicId);
      if (selectedSubTopicId) formData.append("sub_topic_id", selectedSubTopicId);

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
        if (!att.file) continue; // Backend requires a file upload
        const attFormData = new FormData();
        attFormData.append("type", "short_note");
        attFormData.append("title", att.title.trim() || title.trim());
        attFormData.append("level", level);
        attFormData.append("status", status);
        if (selectedDeptId) attFormData.append("department_id", selectedDeptId);
        if (selectedCourseId) attFormData.append("course_id", selectedCourseId);
        if (selectedChapterId) attFormData.append("chapter_id", selectedChapterId);
        if (selectedTopicId) attFormData.append("topic_id", selectedTopicId);
        if (selectedSubTopicId) attFormData.append("sub_topic_id", selectedSubTopicId);
        if (att.type) attFormData.append("material_type", att.type);
        attFormData.append("file", att.file);
        if (att.url.trim()) attFormData.append("material_url", att.url.trim());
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

  const mediaIcon = (type?: string) =>
    type === "youtube_link" ? <Youtube className="h-5 w-5 text-red-500" /> :
    type === "video" ? <Video className="h-5 w-5 text-blue-500" /> :
    type === "image" ? <Image className="h-5 w-5 text-green-500" /> :
    <FileText className="h-5 w-5 text-amber-500" />;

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
            Update the short note details, curriculum location, or attachments.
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
              <p className="text-xs text-slate-500">A short summary shown in note listings.</p>
            </div>
            <div className="grid gap-2">
              <Label>Learning Content</Label>
              <RichTextEditor
                value={content}
                onChange={setContent}
                ariaLabel="Short note learning content"
                minHeight={320}
                placeholder="Edit the actual lesson students will read."
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Status</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="published">Published</SelectItem>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="archived">Archived</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Audience</Label>
                <Select value={audience} onValueChange={setAudience}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="public">Public</SelectItem>
                    <SelectItem value="premium">Premium</SelectItem>
                    <SelectItem value="tutorial">Tutorial</SelectItem>
                    <SelectItem value="specific">Specific Students</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Attached Media</CardTitle>
            <CardDescription>
              The file or link carried by this note. Uploading a new file replaces the existing one.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {note.file_path && !note.file_path.endsWith(".link") && (
              <div className="flex items-center gap-3 p-3 border border-slate-200 rounded-lg bg-amber-50/50">
                {mediaIcon(note.material_type)}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">
                    {note.original_filename || note.file_path}
                  </p>
                  <p className="text-xs text-slate-500">Current file on the server</p>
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
                  className="text-sm file:h-8 file:rounded-md file:border-0 file:bg-amber-100 file:text-amber-700 file:text-xs file:font-medium file:mr-2"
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
                <LinkIcon className="h-3.5 w-3.5 text-slate-400" /> External link (used if no file chosen)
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

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Related Attachments</CardTitle>
              <CardDescription>
                Additional files or links attached to this note&apos;s curriculum location.
              </CardDescription>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={addNewAttachment}>
              <Plus className="h-4 w-4 mr-1" />
              Add Attachment
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {attachments.length > 0 && (
              <div className="space-y-3">
                <p className="text-sm font-medium text-slate-700">Current Attachments</p>
                {attachments.map((att) => (
                  <div key={att.id} className="flex items-center gap-3 p-3 border border-slate-200 rounded-lg bg-white">
                    <div className="shrink-0">{mediaIcon(att.material_type)}</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {att.title || att.original_filename || att.material_url || `Attachment #${att.id}`}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <Badge variant="outline" className="text-xs">{att.material_type || "other"}</Badge>
                        {att.material_url && <span className="text-xs text-slate-400 truncate max-w-[240px]">{att.material_url}</span>}
                      </div>
                    </div>
                    <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={() => removeAttachment(att.id)}>
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            <Separator />

            {newAttachments.length === 0 && attachments.length === 0 && (
              <div className="text-center py-6 text-slate-500 border-2 border-dashed border-slate-200 rounded-xl">
                <Upload className="h-8 w-8 mx-auto mb-2 text-slate-300" />
                <p className="text-sm">No attachments. Add files or links related to this note.</p>
              </div>
            )}

            {newAttachments.map((att, idx) => (
              <div key={`new-${idx}`} className="p-4 border border-slate-200 rounded-xl bg-slate-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className="bg-white font-mono text-xs">New #{idx + 1}</Badge>
                  <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeNewAttachment(idx)}>
                    <X className="h-4 w-4 text-red-500" />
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
                        className="h-9 text-sm file:h-8 file:rounded-md file:border-0 file:bg-amber-100 file:text-amber-700 file:text-xs file:font-medium file:mr-2"
                      />
                      <div className="flex items-center gap-1 shrink-0">
                        <LinkIcon className="h-3.5 w-3.5 text-slate-400" />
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
