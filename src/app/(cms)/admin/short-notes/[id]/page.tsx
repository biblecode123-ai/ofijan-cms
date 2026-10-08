"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { shortNoteApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Bookmark, Edit, ExternalLink } from "lucide-react";
import { safeRender } from "@/lib/utils/safe-render";

interface ShortNoteData {
  id: number;
  title: string;
  description?: string;
  material_type?: string;
  material_url?: string;
  file_path?: string;
  original_filename?: string;
  level: string;
  status: string;
  audience?: string;
  created_at: string;
  updated_at: string;
  department?: { name: string } | null;
  course?: { name: string } | null;
  chapter?: { name: string } | null;
  topic?: { name: string } | null;
  subTopic?: { name: string } | null;
}

export default function ViewShortNotePage() {
  const router = useRouter();
  const params = useParams();
  const id = parseInt(params.id as string);
  const [note, setNote] = useState<ShortNoteData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id) {
        shortNoteApi.getById(id)
        .then((res: any) => {
            setNote(res.data || res);
            setLoading(false);
        })
        .catch((err: any) => {
            toast.error("Failed to load note");
            router.push("/admin/short-notes");
        });
    }
  }, [id, router]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    );
  }

  if (!note) return null;

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
        <div className="flex items-center justify-between">
            <Button variant="ghost" onClick={() => router.push("/admin/short-notes")}>
                <ArrowLeft className="h-4 w-4 mr-2" /> Back
            </Button>
            <div className="flex gap-2">
                <Button onClick={() => router.push(`/admin/short-notes/${id}/edit`)}>
                    <Edit className="h-4 w-4 mr-2" /> Edit
                </Button>
            </div>
        </div>
        
        <Card>
            <CardHeader>
                <div className="flex justify-between items-start">
                    <div>
                        <CardTitle className="text-2xl">{safeRender(note.title)}</CardTitle>
                        <CardDescription className="mt-2">{safeRender(note.description)}</CardDescription>
                    </div>
                    <Badge variant={note.status === "published" ? "default" : "secondary"}>{note.status}</Badge>
                </div>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4 text-sm">
                    <div><strong>Department:</strong> {note.department?.name || "N/A"}</div>
                    <div><strong>Course:</strong> {note.course?.name || "N/A"}</div>
                    <div><strong>Chapter:</strong> {note.chapter?.name || "N/A"}</div>
                    <div><strong>Topic:</strong> {note.topic?.name || "N/A"}</div>
                    <div><strong>Level:</strong> {note.level}</div>
                    <div><strong>Audience:</strong> {note.audience}</div>
                    <div><strong>Created:</strong> {new Date(note.created_at).toLocaleDateString()}</div>
                </div>
                
                {note.material_url && (
                    <div className="pt-4">
                        <Button variant="outline" asChild>
                            <a href={note.material_url} target="_blank" rel="noopener noreferrer">
                                <ExternalLink className="h-4 w-4 mr-2" /> Open Material
                            </a>
                        </Button>
                    </div>
                )}
            </CardContent>
        </Card>
    </div>
  );
}
