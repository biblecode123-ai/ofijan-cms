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
  Layers,
  Paperclip,
  BookOpen,
  GraduationCap,
  Hash,
} from "lucide-react";
import { safeRender } from "@/lib/utils/safe-render";
import { CurriculumTree } from "@/components/short-notes/curriculum-tree";
import { ShortNoteContent } from "@/components/short-notes/view/BlockRenderer";
import { ShortNoteWorkflowPanel } from "@/components/short-notes/ShortNoteWorkflowPanel";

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
  is_active?: boolean;
  parent_material_id?: number | null;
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

        // Load only resources explicitly attached to this note.
        try {
            const attRes = await shortNoteApi.getAttachments(noteData.id);
            const all = extractArray(attRes) as (ShortNoteAttachment & { type?: string })[];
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
        <Loader2 className="h-6 w-6 animate-spin text-[#594fb6]" />
      </div>
    );
  }

  if (!note) return null;

  const topicName = note.topic?.topic_name || note.topic?.name;

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-12">
      {/* Header */}
      <div className="flex items-start gap-3 border-b border-[#E0E1DA] pb-5">
        <Button
          variant="outline"
          size="icon"
          onClick={() => router.push("/admin/short-notes")}
          className="mt-0.5 shrink-0 bg-white"
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#D99A1E]">Short note</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="flex items-center gap-2 font-display text-[26px] font-semibold leading-tight tracking-[-0.025em] text-[#1B1A22]">
              <Bookmark className="h-5 w-5 shrink-0 text-[#D99A1E]" />
              {safeRender(note.title)}
            </h1>
            <Badge
              variant={note.is_active === false ? "secondary" : "default"}
              className={note.is_active === false ? "" : "bg-[#1F6F54] text-white hover:bg-[#1F6F54]"}
            >
              {note.is_active === false ? "Inactive" : "Active"}
            </Badge>
          </div>
          {note.description && (
            <p className="mt-2 line-clamp-2 text-sm text-[#6E6D78]">{safeRender(note.description)}</p>
          )}
        </div>
        <Button
          onClick={() => router.push(`/admin/short-notes/${id}/edit`)}
          className="shrink-0"
        >
          <Edit className="h-4 w-4 mr-2" />
          Edit
        </Button>
      </div>

      {note.content && (
        <Card className="cms-panel">
          <CardHeader className="border-b border-[#ECEDE7] pb-4">
            <CardTitle className="font-display text-lg font-semibold text-[#1B1A22]">Learning content</CardTitle>
            <CardDescription>The lesson content for this short note.</CardDescription>
          </CardHeader>
          <CardContent className="pt-5">
            <ShortNoteContent content={note.content} />
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column — main info */}
        <div className="lg:col-span-2 space-y-6">
          {/* Review state, curriculum places and version history */}
          <ShortNoteWorkflowPanel noteId={Number(note.id)} departmentId={note.department_id ?? null} />
          {/* Details card */}
          <Card className="cms-panel">
            <CardHeader className="border-b border-[#ECEDE7] pb-4">
              <CardTitle className="font-display text-lg font-semibold text-[#1B1A22]">Note details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-5">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 shrink-0 text-[#9A99A3]" />
                  <span className="text-[#6E6D78]">Level</span>
                  <Badge
                    variant="outline"
                    className={LEVEL_COLORS[note.level] || ""}
                  >
                    {LEVEL_LABELS[note.level] || note.level}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 shrink-0 text-[#9A99A3]" />
                  <span className="text-[#6E6D78]">Created</span>
                  <span className="font-medium text-[#1B1A22]">
                    {new Date(note.created_at).toLocaleDateString(undefined, {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 shrink-0 text-[#9A99A3]" />
                  <span className="text-[#6E6D78]">Updated</span>
                  <span className="font-medium text-[#1B1A22]">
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
          <Card className="cms-panel">
            <CardHeader className="border-b border-[#ECEDE7] pb-4">
              <CardTitle className="font-display text-lg font-semibold text-[#1B1A22]">Attached media</CardTitle>
              <CardDescription>The primary file or link carried by this note.</CardDescription>
            </CardHeader>
            <CardContent className="pt-5">
              {note.file_path || note.material_url ? (
                <div className="space-y-3">
                  {note.file_path && !note.file_path.endsWith(".link") && (
                    <div className="flex items-center gap-3 rounded-lg border border-[#E0E1DA] bg-[#FAFAF8] p-3">
                      <MediaIcon type={note.material_type} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-[#1B1A22]">
                          {note.original_filename || note.file_path}
                        </p>
                        <p className="text-xs capitalize text-[#6E6D78]">{note.material_type || "File"}</p>
                      </div>
                      <Badge variant="outline" className="shrink-0 text-xs">
                        uploaded
                      </Badge>
                    </div>
                  )}
                  {note.material_url && (
                    <Button variant="outline" asChild className="w-full">
                      <a href={note.material_url} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-4 w-4 mr-2" />
                        Open material
                      </a>
                    </Button>
                  )}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-[#D9DBD2] py-8 text-center text-[#6E6D78]">
                  <FileText className="mx-auto mb-2 h-7 w-7 text-[#C9CBC1]" />
                  <p className="text-sm">No media attached</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Related Attachments card */}
          <Card className="cms-panel">
            <CardHeader className="border-b border-[#ECEDE7] pb-4">
              <CardTitle className="flex items-center gap-2 font-display text-lg font-semibold text-[#1B1A22]">
                <Paperclip className="h-4 w-4 text-[#594fb6]" />
                Other resources at this location
              </CardTitle>
              <CardDescription>
                Other files or links at this curriculum location.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-5">
              {attachments.length > 0 ? (
                <div className="space-y-3">
                  {attachments.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center gap-3 rounded-lg border border-[#E0E1DA] bg-white p-3 transition-colors hover:bg-[#FAFAF8]"
                    >
                      <div className="shrink-0">
                        <MediaIcon type={att.material_type} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="truncate text-sm font-medium text-[#1B1A22]">
                          {att.title || att.original_filename || att.material_url || `Attachment #${att.id}`}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <Badge variant="outline" className="text-xs">
                            {att.material_type || "other"}
                          </Badge>
                          {att.material_url && (
                            <span className="max-w-[240px] truncate text-xs text-[#9A99A3]">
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
                          className="shrink-0 text-[#9A99A3] transition-colors hover:text-[#594fb6]"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-[#D9DBD2] py-8 text-center text-[#6E6D78]">
                  <Paperclip className="mx-auto mb-2 h-7 w-7 text-[#C9CBC1]" />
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
          <Card className="cms-panel">
            <CardHeader className="border-b border-[#ECEDE7] pb-4">
              <CardTitle className="font-display text-base font-semibold text-[#1B1A22]">Curriculum info</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 pt-5 text-sm">
              {note.department && (
                <div className="flex items-start gap-2">
                  <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-[#9A99A3]" />
                  <div>
                    <p className="text-xs text-[#9A99A3]">Department</p>
                    <p className="font-medium text-[#1B1A22]">{note.department.name}</p>
                  </div>
                </div>
              )}
              {note.course && (
                <div className="flex items-start gap-2">
                  <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-[#9A99A3]" />
                  <div>
                    <p className="text-xs text-[#9A99A3]">Course</p>
                    <p className="font-medium text-[#1B1A22]">{note.course.name}</p>
                  </div>
                </div>
              )}
              {note.chapter && (
                <div className="flex items-start gap-2">
                  <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#9A99A3]" />
                  <div>
                    <p className="text-xs text-[#9A99A3]">Chapter</p>
                    <p className="font-medium text-[#1B1A22]">{note.chapter.name}</p>
                  </div>
                </div>
              )}
              {note.topic && (
                <div className="flex items-start gap-2">
                  <Layers className="mt-0.5 h-4 w-4 shrink-0 text-[#9A99A3]" />
                  <div>
                    <p className="text-xs text-[#9A99A3]">Topic</p>
                    <p className="font-medium text-[#1B1A22]">{topicName}</p>
                  </div>
                </div>
              )}
              {note.subTopic && (
                <div className="flex items-start gap-2">
                  <Hash className="mt-0.5 h-4 w-4 shrink-0 text-[#9A99A3]" />
                  <div>
                    <p className="text-xs text-[#9A99A3]">Sub topic</p>
                    <p className="font-medium text-[#1B1A22]">{note.subTopic.name}</p>
                  </div>
                </div>
              )}
              {!note.department && !note.course && (
                <p className="text-xs italic text-[#9A99A3]">No curriculum location assigned.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Bottom action bar */}
      <Separator />
      <div className="flex items-center justify-between">
        <Button variant="outline" onClick={() => router.push("/admin/short-notes")} className="bg-white">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to short notes
        </Button>
        <Button onClick={() => router.push(`/admin/short-notes/${id}/edit`)}>
          <Edit className="h-4 w-4 mr-2" />
          Edit note
        </Button>
      </div>
    </div>
  );
}
