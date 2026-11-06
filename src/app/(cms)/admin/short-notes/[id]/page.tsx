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

// Brand Color: #594fb6

interface ShortNoteData {
  id: number;
  title: string;
  description?: string;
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

const extractArray = (res: any) => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (res.data && Array.isArray(res.data)) return res.data;
  if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
  return [];
};

function MediaIcon({ type, className = "h-5 w-5" }: { type?: string; className?: string }) {
  if (type === "youtube_link") return <Youtube className={`${className} text-[#594fb6]`} />;
  if (type === "video") return <Video className={`${className} text-[#594fb6]`} />;
  if (type === "image") return <Image className={`${className} text-[#594fb6]`} />;
  return <FileText className={`${className} text-[#594fb6]`} />;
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
        const noteData: ShortNoteData = res.data || res;
        setNote(noteData);

        if (noteData.course_id) {
          try {
            const attRes = await shortNoteApi.getAttachments(noteData.course_id);
            const all = extractArray(attRes) as (ShortNoteAttachment & { type?: string })[];
            const scoped = all
              .filter((a) => a.id !== noteData.id)
              .filter((a) => {
                if (noteData.level === "course") return true;
                if (noteData.chapter_id && a.chapter_id) return a.chapter_id === noteData.chapter_id;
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
        <Loader2 className="h-8 w-8 animate-spin text-[#594fb6]" />
      </div>
    );
  }

  if (!note) return null;

  const topicName = note.topic?.topic_name || note.topic?.name;

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-8 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" onClick={() => router.push("/admin/short-notes")}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Notes
        </Button>
        <Button
          onClick={() => router.push(`/admin/short-notes/${id}/edit`)}
          className="bg-[#594fb6] hover:bg-[#4a4099] text-white"
        >
          <Edit className="h-4 w-4 mr-2" />
          Edit Note
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">{safeRender(note.title)}</h1>
            <Badge className="mt-2 bg-[#594fb6]">{note.status}</Badge>
            {note.description && (
              <p className="text-slate-600 mt-4 text-lg">{safeRender(note.description)}</p>
            )}
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Attached Media</CardTitle>
            </CardHeader>
            <CardContent>
              {note.file_path || note.material_url ? (
                <div className="flex items-center gap-4 p-4 border rounded-lg bg-slate-50">
                  <MediaIcon type={note.material_type} className="h-8 w-8" />
                  <div className="flex-1">
                    <p className="font-medium">{note.original_filename || note.material_url}</p>
                    <p className="text-sm text-slate-500">{note.material_type}</p>
                  </div>
                  {note.material_url && (
                    <Button variant="outline" asChild>
                      <a href={note.material_url} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-4 w-4 mr-2" />
                        Open
                      </a>
                    </Button>
                  )}
                </div>
              ) : <p className="text-slate-500">No media attached.</p>}
            </CardContent>
          </Card>
        </div>

        {/* Info Sidebar */}
        <div className="space-y-6">
          <CurriculumTree
            department={note.department?.name}
            course={note.course?.name}
            chapter={note.chapter?.name}
            topic={topicName}
            subtopic={note.subTopic?.name}
            level={note.level}
          />
        </div>
      </div>
    </div>
  );
}
