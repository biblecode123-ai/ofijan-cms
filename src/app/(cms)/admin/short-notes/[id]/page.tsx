"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { shortNoteApi, type ShortNoteAttachment } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import {
  ArrowLeft,
  Loader2,
  Bookmark,
  Edit,
  ExternalLink,
  FileText,
  Video,
  Image,
  Youtube,
  Calendar,
  Users,
  Layers,
  Paperclip,
  BookOpen,
  GraduationCap,
  Hash,
} from "lucide-react";
import { safeRender } from "@/lib/utils/safe-render";
import { CurriculumTree } from "@/components/short-notes/curriculum-tree";
import { SafeHTML } from "@/components/ui/safe-html";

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
  status?: string;
  is_active?: boolean;
  audience?: string;
  created_at: string;
  updated_at: string;
  department?: { name: string } | null;
  course?: { name: string } | null;
  chapter?: { name: string } | null;
  topic?: { name: string; topic_name?: string } | null;
  subTopic?: { name: string } | null;
}

const LEVEL_LABELS: Record<string, string> = {
  course: "Course",
  chapter: "Chapter",
  topic: "Topic",
  sub_topic: "Sub Topic",
};

const LEVEL_COLORS: Record<string, string> = {
  course: "bg-blue-50 text-blue-700 border-blue-200",
  chapter: "bg-purple-50 text-purple-700 border-purple-200",
  topic: "bg-amber-50 text-amber-700 border-amber-200",
  sub_topic: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

const extractArray = (res: any) => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (res.data && Array.isArray(res.data)) return res.data;
  if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
  return [];
};

function MediaIcon({ type, className = "h-5 w-5" }: { type?: string; className?: string }) {
  if (type === "youtube_link") return <Youtube className={`${className} text-red-500`} />;
  if (type === "video") return <Video className={`${className} text-blue-500`} />;
  if (type === "image") return <Image className={`${className} text-green-500`} />;
  return <FileText className={`${className} text-amber-500`} />;
}

export default function ViewShortNotePage() {
  const router = useRouter();
  const params = useParams();
  const id = parseInt(params.id as string);
  const [note, setNote] = useState<ShortNoteData | null>(null);
  const [attachments, setAttachments] = useState<ShortNoteAttachment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    shortNoteApi
      .getById(id)
      .then(async (res: any) => {
        const rawNote: ShortNoteData = res.data || res;
        const noteData: ShortNoteData = {
          ...rawNote,
          level: rawNote.sub_topic_id ? "sub_topic" : rawNote.topic_id ? "topic" : rawNote.chapter_id ? "chapter" : "course",
        };
        setNote(noteData);

        // Load related attachments when there's a course
        if (noteData.course_id) {
          try {
            const attRes = await shortNoteApi.getAttachments(noteData.course_id);
            const all = extractArray(attRes) as (ShortNoteAttachment & { type?: string })[];
            // Exclude the note itself and include only assets at the same
            // curriculum node, not unrelated notes from the same course.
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
        }
      })
      .catch(() => {
        toast.error("Failed to load note");
        router.push("/admin/short-notes");
      })
      .finally(() => setLoading(false));
  }, [id, router]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    );
  }

  if (!note) return null;

  const topicName = note.topic?.topic_name || note.topic?.name;

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-12 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.push("/admin/short-notes")}
          className="rounded-2xl hover:bg-slate-100 shrink-0"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <Bookmark className="h-6 w-6 text-amber-500 shrink-0" />
              {safeRender(note.title)}
            </h1>
            <Badge
              variant={note.is_active === false ? "secondary" : "default"}
              className={
                note.is_active === false
                  ? "text-slate-500"
                  : "bg-emerald-100 text-emerald-700 hover:bg-emerald-100"
              }
            >
              {note.is_active === false ? "Inactive" : "Published"}
            </Badge>
          </div>
          {note.description && (
            <p className="text-sm text-slate-500 mt-1 line-clamp-2">{safeRender(note.description)}</p>
          )}
          {note.content && (
            <Card className="mt-6">
              <CardHeader>
                <CardTitle>Learning Content</CardTitle>
                <CardDescription>The lesson content for this Short Note.</CardDescription>
              </CardHeader>
              <CardContent>
                <SafeHTML
                  html={note.content}
                  className="prose prose-sm max-w-none dark:prose-invert"
                />
              </CardContent>
            </Card>
          )}
        </div>
        <Button
          onClick={() => router.push(`/admin/short-notes/${id}/edit`)}
          className="bg-amber-500 hover:bg-amber-600 text-white font-semibold shadow-md shadow-amber-500/10 shrink-0"
        >
          <Edit className="h-4 w-4 mr-2" />
          Edit
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column — main info */}
        <div className="lg:col-span-2 space-y-6">
          {/* Details card */}
          <Card className="border-t-4 border-t-amber-500">
            <CardHeader>
              <CardTitle>Note Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-slate-400 shrink-0" />
                  <span className="text-slate-500">Level</span>
                  <Badge
                    variant="outline"
                    className={LEVEL_COLORS[note.level] || ""}
                  >
                    {LEVEL_LABELS[note.level] || note.level}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-slate-400 shrink-0" />
                  <span className="text-slate-500">Audience</span>
                  <span className="font-medium text-slate-800 capitalize">{note.audience || "—"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                  <span className="text-slate-500">Created</span>
                  <span className="font-medium text-slate-800">
                    {new Date(note.created_at).toLocaleDateString(undefined, {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                  <span className="text-slate-500">Updated</span>
                  <span className="font-medium text-slate-800">
                    {new Date(note.updated_at).toLocaleDateString(undefined, {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Media / File card */}
          <Card>
            <CardHeader>
              <CardTitle>Attached Media</CardTitle>
              <CardDescription>The primary file or link carried by this note.</CardDescription>
            </CardHeader>
            <CardContent>
              {note.file_path || note.material_url ? (
                <div className="space-y-3">
                  {note.file_path && !note.file_path.endsWith(".link") && (
                    <div className="flex items-center gap-3 p-3 border border-slate-200 rounded-lg bg-amber-50/50">
                      <MediaIcon type={note.material_type} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {note.original_filename || note.file_path}
                        </p>
                        <p className="text-xs text-slate-500 capitalize">{note.material_type || "File"}</p>
                      </div>
                      <Badge variant="outline" className="text-xs shrink-0">
                        uploaded
                      </Badge>
                    </div>
                  )}
                  {note.material_url && (
                    <Button variant="outline" asChild className="w-full">
                      <a href={note.material_url} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-4 w-4 mr-2" />
                        Open Material
                      </a>
                    </Button>
                  )}
                </div>
              ) : (
                <div className="text-center py-8 text-slate-400 border-2 border-dashed border-slate-200 rounded-xl">
                  <FileText className="h-8 w-8 mx-auto mb-2 text-slate-300" />
                  <p className="text-sm">No media attached</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Related Attachments card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Paperclip className="h-4 w-4 text-slate-500" />
                Other Resources at This Location
              </CardTitle>
              <CardDescription>
                Other files or links at this curriculum location.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {attachments.length > 0 ? (
                <div className="space-y-3">
                  {attachments.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center gap-3 p-3 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 transition-colors"
                    >
                      <div className="shrink-0">
                        <MediaIcon type={att.material_type} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {att.title || att.original_filename || att.material_url || `Attachment #${att.id}`}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <Badge variant="outline" className="text-xs">
                            {att.material_type || "other"}
                          </Badge>
                          {att.material_url && (
                            <span className="text-xs text-slate-400 truncate max-w-[240px]">
                              {att.material_url}
                            </span>
                          )}
                        </div>
                      </div>
                      {att.material_url && (
                        <a
                          href={att.material_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0 text-slate-400 hover:text-amber-500 transition-colors"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-slate-400 border-2 border-dashed border-slate-200 rounded-xl">
                  <Paperclip className="h-8 w-8 mx-auto mb-2 text-slate-300" />
                  <p className="text-sm">No related attachments</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right column — curriculum tree + summary */}
        <div className="space-y-6">
          {/* Curriculum tree */}
          <CurriculumTree
            department={note.department?.name}
            course={note.course?.name}
            chapter={note.chapter?.name}
            topic={topicName}
            subtopic={note.subTopic?.name}
            level={note.level}
          />

          {/* Quick info card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold text-slate-700">Curriculum Info</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {note.department && (
                <div className="flex items-start gap-2">
                  <GraduationCap className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-400">Department</p>
                    <p className="font-medium text-slate-800">{note.department.name}</p>
                  </div>
                </div>
              )}
              {note.course && (
                <div className="flex items-start gap-2">
                  <BookOpen className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-400">Course</p>
                    <p className="font-medium text-slate-800">{note.course.name}</p>
                  </div>
                </div>
              )}
              {note.chapter && (
                <div className="flex items-start gap-2">
                  <FileText className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-400">Chapter</p>
                    <p className="font-medium text-slate-800">{note.chapter.name}</p>
                  </div>
                </div>
              )}
              {note.topic && (
                <div className="flex items-start gap-2">
                  <Layers className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-400">Topic</p>
                    <p className="font-medium text-slate-800">{topicName}</p>
                  </div>
                </div>
              )}
              {note.subTopic && (
                <div className="flex items-start gap-2">
                  <Hash className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-400">Sub Topic</p>
                    <p className="font-medium text-slate-800">{note.subTopic.name}</p>
                  </div>
                </div>
              )}
              {!note.department && !note.course && (
                <p className="text-slate-400 text-xs italic">No curriculum location assigned.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Bottom action bar */}
      <Separator />
      <div className="flex items-center justify-between">
        <Button variant="ghost" onClick={() => router.push("/admin/short-notes")}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Short Notes
        </Button>
        <Button
          onClick={() => router.push(`/admin/short-notes/${id}/edit`)}
          className="bg-amber-500 hover:bg-amber-600 text-white font-semibold"
        >
          <Edit className="h-4 w-4 mr-2" />
          Edit Note
        </Button>
      </div>
    </div>
  );
}
