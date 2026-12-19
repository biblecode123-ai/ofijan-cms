"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useParams } from "next/navigation";
import { shortNoteApi, studyMaterialApi, type ShortNoteAttachment } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  ArrowLeft,
  Loader2,
  Bookmark,
  Edit,
  ExternalLink,
  FileText,
  Video,
  Image as ImageIcon,
  Youtube,
  Calendar,
  Layers,
  Paperclip,
  BookOpen,
  GraduationCap,
  Hash,
  Download,
  Eye,
  Clock,
  Users,
  ChevronRight,
} from "lucide-react";
import { safeRender } from "@/lib/utils/safe-render";
import { CurriculumTree } from "@/components/short-notes/curriculum-tree";
import { ShortNoteContent } from "@/components/short-notes/view/BlockRenderer";

interface ShortNoteData {
  id: number;
  title: string;
  description?: string | null;
  content?: string | null;
  material_type?: string;
  material_url?: string | null;
  file_path?: string | null;
  original_filename?: string | null;
  file_extension?: string | null;
  file_size?: number | null;
  department_id?: number;
  course_id?: number;
  chapter_id?: number;
  topic_id?: number;
  sub_topic_id?: number;
  level?: string;
  status?: string | null;
  is_active?: boolean | number;
  audience?: string | null;
  view_count?: number | null;
  download_count?: number | null;
  parent_material_id?: number | null;
  created_at: string;
  updated_at: string;
  creator?: { name?: string | null } | null;
  department?: { name: string } | null;
  course?: { name: string; code?: string | null } | null;
  chapter?: { name: string } | null;
  topic?: { name?: string; topic_name?: string } | null;
  sub_topic?: { name?: string } | null;
  subTopic?: { name?: string } | null;
}

type RelatedNote = ShortNoteAttachment & {
  course_id?: number | null;
  chapter_id?: number | null;
  material_type?: string;
  parent_material_id?: number | null;
  is_active?: boolean | number | null;
};

const LEVEL_LABELS: Record<string, string> = {
  department: "Department",
  course: "Course",
  chapter: "Chapter",
  topic: "Topic",
  sub_topic: "Sub topic",
};

const LEVEL_COLORS: Record<string, string> = {
  department: "bg-indigo-50 text-indigo-700 border-indigo-200",
  course: "bg-blue-50 text-blue-700 border-blue-200",
  chapter: "bg-violet-50 text-violet-700 border-violet-200",
  topic: "bg-amber-50 text-amber-700 border-amber-200",
  sub_topic: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

const extractArray = (res: any): any[] => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (res.data && Array.isArray(res.data)) return res.data;
  if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
  return [];
};

function formatBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function MediaIcon({ type, className = "h-5 w-5" }: { type?: string | null; className?: string }) {
  const t = (type || "").toLowerCase();
  if (t === "youtube_link" || t === "youtube") return <Youtube className={`${className} text-red-500`} />;
  if (t === "video") return <Video className={`${className} text-blue-500`} />;
  if (t === "image") return <ImageIcon className={`${className} text-emerald-500`} />;
  return <FileText className={`${className} text-[#D99A1E]`} />;
}

function MetaTile({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-[#E7E8E2] bg-[#FBFBF9] px-4 py-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#6E6D78] ring-1 ring-[#ECEDE7]">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#9A99A3]">{label}</p>
        <p className="truncate text-sm font-medium text-[#1B1A22]">{value}</p>
      </div>
    </div>
  );
}

export default function ViewShortNotePage() {
  const router = useRouter();
  const params = useParams();
  const id = parseInt(params.id as string);
  const [note, setNote] = useState<ShortNoteData | null>(null);
  const [related, setRelated] = useState<RelatedNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!id) return;
    shortNoteApi
      .getById(id)
      .then(async (res: any) => {
        const rawNote: ShortNoteData = res.data || res;
        const noteData: ShortNoteData = {
          ...rawNote,
          level:
            rawNote.level ||
            (rawNote.sub_topic_id
              ? "sub_topic"
              : rawNote.topic_id
                ? "topic"
                : rawNote.chapter_id
                  ? "chapter"
                  : "course"),
        };
        setNote(noteData);

        // The backend list ignores parent_material_id, so split the rows here:
        // real attachments belong to this note, the rest are course siblings.
        try {
          const all = extractArray(await shortNoteApi.getAttachments(noteData.id)) as RelatedNote[];
          setRelated(
            all
              .filter(
                (a) =>
                  Number(a.id) !== Number(noteData.id) &&
                  noteData.course_id &&
                  Number(a.course_id) === Number(noteData.course_id)
              )
              .sort((a, b) => {
                const sameChapterA = Number(a.chapter_id) === Number(noteData.chapter_id) ? 0 : 1;
                const sameChapterB = Number(b.chapter_id) === Number(noteData.chapter_id) ? 0 : 1;
                if (sameChapterA !== sameChapterB) return sameChapterA - sameChapterB;
                return (a.title || "").localeCompare(b.title || "");
              })
              .slice(0, 6)
          );
        } catch {
          setRelated([]);
        }
      })
      .catch(() => {
        toast.error("Failed to load note");
        router.push("/admin/short-notes");
      })
      .finally(() => setLoading(false));
  }, [id, router]);

  const topicName = note?.topic?.topic_name || note?.topic?.name;
  const subtopicName = note?.sub_topic?.name || note?.subTopic?.name;
  const isActive = note ? note.is_active !== false && note.is_active !== 0 : false;

  const hasFile = !!note?.file_path && !note.file_path.endsWith(".link");
  const hasUrl = !!note?.material_url;
  const hasContent = !!note?.content?.trim();
  const hasMedia = hasFile || hasUrl;

  const fileExt = useMemo(
    () => (note?.file_extension || note?.original_filename?.split(".").pop() || note?.material_type || "").toUpperCase(),
    [note]
  );

  const downloadFile = async () => {
    if (!note || downloading) return;
    try {
      setDownloading(true);
      const blob = await studyMaterialApi.download(note.id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = note.original_filename || `note-${note.id}.${note.file_extension || "file"}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      toast.success("Download started");
    } catch {
      toast.error("Failed to download file");
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-6 w-6 animate-spin text-[#594fb6]" />
      </div>
    );
  }

  if (!note) return null;

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-[#E0E1DA] pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <button
            type="button"
            onClick={() => router.push("/admin/short-notes")}
            aria-label="Back to short notes"
            className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D9DBD2] bg-white text-[#4B4A56] transition-colors hover:border-[#1B1A22] hover:text-[#1B1A22]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#D99A1E]">
              Short note · #{note.id}
            </p>
            <h1 className="mt-1.5 flex items-start gap-2 font-display text-[26px] font-semibold leading-tight tracking-[-0.025em] text-[#1B1A22]">
              <Bookmark className="mt-1 h-5 w-5 shrink-0 text-[#D99A1E]" />
              <span className="break-words">{safeRender(note.title)}</span>
            </h1>
            {note.description && (
              <p className="mt-2 max-w-2xl text-sm text-[#6E6D78]">{safeRender(note.description)}</p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Badge
                variant="outline"
                className={isActive ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-slate-100 text-slate-600"}
              >
                {isActive ? "Active" : "Inactive"}
              </Badge>
              <Badge variant="outline" className={LEVEL_COLORS[note.level || ""] || "border-[#E0E1DA] text-[#6E6D78]"}>
                {LEVEL_LABELS[note.level || ""] || note.level}
              </Badge>
              {note.material_type && (
                <Badge variant="outline" className="border-[#E0E1DA] bg-white text-[#4B4A56]">
                  {note.material_type}
                </Badge>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:pt-1">
          <Button
            variant="outline"
            onClick={() => router.push("/admin/short-notes")}
            className="h-10 border-[#D9DBD2] bg-white"
          >
            All notes
          </Button>
          <Button
            onClick={() => router.push(`/admin/short-notes/${id}/edit`)}
            className="h-10 bg-[#594fb6] text-white hover:bg-[#4a41a0]"
          >
            <Edit className="mr-2 h-4 w-4" />
            Edit
          </Button>
        </div>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetaTile
          icon={<Eye className="h-4 w-4" />}
          label="Views"
          value={note.view_count ?? 0}
        />
        <MetaTile
          icon={<Download className="h-4 w-4" />}
          label="Downloads"
          value={note.download_count ?? 0}
        />
        <MetaTile
          icon={<Calendar className="h-4 w-4" />}
          label="Updated"
          value={formatDate(note.updated_at)}
        />
        <MetaTile
          icon={<Clock className="h-4 w-4" />}
          label="Created"
          value={formatDate(note.created_at)}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Main column */}
        <div className="min-w-0 space-y-6">
          {/* Primary resource file */}
          <section className="cms-panel overflow-hidden">
            <div className="flex items-start gap-3 border-b border-[#ECEDE7] px-6 py-5">
              <div className="mt-1 h-5 w-[3px] rounded-full bg-[#D99A1E]" />
              <div>
                <h2 className="font-display text-[17px] font-semibold tracking-[-0.015em] text-[#1B1A22]">
                  Resource file
                </h2>
                <p className="mt-0.5 text-sm text-[#6E6D78]">
                  The file or link that holds this note&apos;s content.
                </p>
              </div>
            </div>
            <div className="p-6">
              {hasMedia ? (
                <div className="flex flex-col gap-4 rounded-xl border border-[#E7E8E2] bg-[#FBFBF9] p-5 sm:flex-row sm:items-center">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-white ring-1 ring-[#ECEDE7]">
                    <MediaIcon type={note.material_type} className="h-7 w-7" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-semibold text-[#1B1A22]">
                      {note.original_filename || note.material_url || note.file_path}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6E6D78]">
                      {fileExt && <span className="font-mono">{fileExt}</span>}
                      {hasFile && <span>{formatBytes(note.file_size)}</span>}
                      {hasUrl && (
                        <span className="inline-flex items-center gap-1">
                          <ExternalLink className="h-3 w-3" /> External link
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {hasFile && (
                      <Button
                        onClick={downloadFile}
                        disabled={downloading}
                        className="bg-[#594fb6] text-white hover:bg-[#4a41a0]"
                      >
                        {downloading ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <Download className="mr-2 h-4 w-4" />
                        )}
                        Download
                      </Button>
                    )}
                    {hasUrl && (
                      <Button asChild variant="outline" className="border-[#D9DBD2] bg-white">
                        <a href={note.material_url as string} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="mr-2 h-4 w-4" />
                          Open
                        </a>
                      </Button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[#D9DBD2] px-6 py-10 text-center">
                  <FileText className="mx-auto mb-2 h-7 w-7 text-[#C9CBC1]" />
                  <p className="text-sm text-[#6E6D78]">No file or link attached to this note.</p>
                </div>
              )}
            </div>
          </section>

          {/* Lesson content */}
          {hasContent ? (
            <section className="cms-panel overflow-hidden">
              <div className="flex items-start gap-3 border-b border-[#ECEDE7] px-6 py-5">
                <div className="mt-1 h-5 w-[3px] rounded-full bg-[#594fb6]" />
                <div>
                  <h2 className="font-display text-[17px] font-semibold tracking-[-0.015em] text-[#1B1A22]">
                    Lesson content
                  </h2>
                  <p className="mt-0.5 text-sm text-[#6E6D78]">The written lesson for this short note.</p>
                </div>
              </div>
              <div className="px-6 py-6">
                <ShortNoteContent content={note.content} />
              </div>
            </section>
          ) : (
            <section className="cms-panel px-6 py-6">
              <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F4F2FC] text-[#594fb6]">
                    <BookOpen className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#1B1A22]">No lesson text yet</p>
                    <p className="mt-0.5 text-sm text-[#6E6D78]">
                      {hasFile
                        ? "Students read this note from the resource file above."
                        : "Add written content in the editor so this note shows a lesson."}
                    </p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  onClick={() => router.push(`/admin/short-notes/${id}/edit`)}
                  className="border-[#D9DBD2] bg-white"
                >
                  <Edit className="mr-2 h-4 w-4" />
                  Add content
                </Button>
              </div>
            </section>
          )}

          {/* More short notes in the same course */}
          {related.length > 0 && (
            <section className="cms-panel overflow-hidden">
              <div className="flex items-start gap-3 border-b border-[#ECEDE7] px-6 py-5">
                <div className="mt-1 h-5 w-[3px] rounded-full bg-[#1F6F54]" />
                <div>
                  <h2 className="flex items-center gap-2 font-display text-[17px] font-semibold tracking-[-0.015em] text-[#1B1A22]">
                    <Paperclip className="h-4 w-4 text-[#6E6D78]" />
                    More notes in this course
                  </h2>
                  <p className="mt-0.5 text-sm text-[#6E6D78]">
                    Other short notes from {note.course?.name || "the same course"}.
                  </p>
                </div>
              </div>
              <div className="divide-y divide-[#ECEDE7]">
                {related.map((item) => (
                  <Link
                    key={item.id}
                    href={`/admin/short-notes/${item.id}`}
                    className="flex items-center gap-3 px-6 py-3.5 transition-colors hover:bg-[#FBFBF9]"
                  >
                    <div className="shrink-0">
                      <MediaIcon type={item.material_type} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-[#1B1A22]">
                        {item.title || `Short note #${item.id}`}
                      </p>
                      <p className="mt-0.5 text-xs text-[#9A99A3]">
                        {item.chapter_id === note.chapter_id
                          ? `Same chapter · ${note.chapter?.name || "Chapter"}`
                          : item.chapter_id
                            ? "Another chapter in this course"
                            : "Course-level note"}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#C9CBC1]" />
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Sidebar */}
        <aside className="space-y-6 lg:sticky lg:top-20 lg:self-start">
          <CurriculumTree
            department={note.department?.name}
            course={note.course?.name}
            chapter={note.chapter?.name}
            topic={topicName}
            subtopic={subtopicName}
            level={note.level || "course"}
          />

          <section className="cms-panel p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-[16px] font-semibold tracking-[-0.015em] text-[#1B1A22]">
                Note details
              </h2>
              <Badge variant="outline" className="border-[#E0E1DA] text-[#6E6D78]">
                #{note.id}
              </Badge>
            </div>
            <dl className="space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <Layers className="mt-0.5 h-4 w-4 shrink-0 text-[#9A99A3]" />
                <div className="min-w-0 flex-1">
                  <dt className="text-xs text-[#9A99A3]">Level</dt>
                  <dd className="font-medium text-[#1B1A22]">
                    {LEVEL_LABELS[note.level || ""] || note.level}
                  </dd>
                </div>
              </div>
              {note.course && (
                <div className="flex items-start gap-2.5">
                  <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-[#9A99A3]" />
                  <div className="min-w-0 flex-1">
                    <dt className="text-xs text-[#9A99A3]">Course</dt>
                    <dd className="font-medium text-[#1B1A22]">
                      {note.course.code ? (
                        <span className="mr-1.5 font-mono text-xs text-[#6E6D78]">{note.course.code}</span>
                      ) : null}
                      {note.course.name}
                    </dd>
                  </div>
                </div>
              )}
              {note.chapter && (
                <div className="flex items-start gap-2.5">
                  <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#9A99A3]" />
                  <div className="min-w-0 flex-1">
                    <dt className="text-xs text-[#9A99A3]">Chapter</dt>
                    <dd className="font-medium text-[#1B1A22]">{note.chapter.name}</dd>
                  </div>
                </div>
              )}
              {topicName && (
                <div className="flex items-start gap-2.5">
                  <Layers className="mt-0.5 h-4 w-4 shrink-0 text-[#9A99A3]" />
                  <div className="min-w-0 flex-1">
                    <dt className="text-xs text-[#9A99A3]">Topic</dt>
                    <dd className="font-medium text-[#1B1A22]">{topicName}</dd>
                  </div>
                </div>
              )}
              {subtopicName && (
                <div className="flex items-start gap-2.5">
                  <Hash className="mt-0.5 h-4 w-4 shrink-0 text-[#9A99A3]" />
                  <div className="min-w-0 flex-1">
                    <dt className="text-xs text-[#9A99A3]">Sub topic</dt>
                    <dd className="font-medium text-[#1B1A22]">{subtopicName}</dd>
                  </div>
                </div>
              )}
              {note.creator?.name && (
                <div className="flex items-start gap-2.5">
                  <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-[#9A99A3]" />
                  <div className="min-w-0 flex-1">
                    <dt className="text-xs text-[#9A99A3]">Author</dt>
                    <dd className="font-medium text-[#1B1A22]">{note.creator.name}</dd>
                  </div>
                </div>
              )}
              {note.audience && (
                <div className="flex items-start gap-2.5">
                  <Users className="mt-0.5 h-4 w-4 shrink-0 text-[#9A99A3]" />
                  <div className="min-w-0 flex-1">
                    <dt className="text-xs text-[#9A99A3]">Audience</dt>
                    <dd className="font-medium capitalize text-[#1B1A22]">{note.audience}</dd>
                  </div>
                </div>
              )}
              <div className="flex items-start gap-2.5">
                <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#9A99A3]" />
                <div className="min-w-0 flex-1">
                  <dt className="text-xs text-[#9A99A3]">Last updated</dt>
                  <dd className="font-medium text-[#1B1A22]">{formatDate(note.updated_at)}</dd>
                </div>
              </div>
            </dl>
          </section>
        </aside>
      </div>
    </div>
  );
}
