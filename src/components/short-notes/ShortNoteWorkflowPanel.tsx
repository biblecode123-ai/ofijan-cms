"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  curriculumApi,
  shortNoteWorkflowApi,
  type ShortNotePlace,
  type ShortNoteRevisionDetail,
  type ShortNoteStatus,
  type ShortNoteWorkflowDetail,
} from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Archive, CheckCircle2, History, Loader2, MapPin, Plus, Send, Star, Trash2, Undo2 } from "lucide-react";

type Option = { id: number; label: string };

function asList(value: unknown): any[] {
  if (Array.isArray(value)) return value;
  const inner = (value as any)?.data;
  if (Array.isArray(inner)) return inner;
  if (Array.isArray(inner?.data)) return inner.data;
  return [];
}

function toOptions(value: unknown): Option[] {
  return asList(value)
    .map((row: any) => ({ id: Number(row?.id), label: String(row?.name ?? row?.topic_name ?? row?.title ?? row?.code ?? `#${row?.id}`) }))
    .filter((o) => Number.isFinite(o.id) && o.id > 0);
}

export const NOTE_STATUS_LABELS: Record<ShortNoteStatus, string> = {
  draft: "Draft",
  in_review: "In review",
  published: "Published",
  archived: "Archived",
};

export function noteStatusClass(status: string | null | undefined): string {
  switch (status ?? "published") {
    case "draft":
      return "bg-slate-100 text-slate-700 border-slate-200";
    case "in_review":
      return "bg-amber-100 text-amber-800 border-amber-200";
    case "archived":
      return "bg-zinc-200 text-zinc-700 border-zinc-300";
    default:
      return "bg-emerald-100 text-emerald-800 border-emerald-200";
  }
}

const REVISION_STATUS: Record<string, string> = {
  applied: "Saved",
  proposed: "Waiting for an admin",
  accepted: "Applied",
  rejected: "Turned down",
};

function placeText(p: ShortNotePlace): string {
  return p.label || [p.course_name, p.chapter_name, p.topic_name, p.sub_topic_name].filter(Boolean).join(" › ") || `Course ${p.course_id}`;
}

function when(value: string | null | undefined): string {
  if (!value) return "";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString();
}

/**
 * Review state, curriculum places and history of one short note. Shown on the
 * note's page. Buttons an admin alone may use are hidden for other staff; the
 * server checks again either way.
 */
export function ShortNoteWorkflowPanel({ noteId, departmentId }: { noteId: number; departmentId?: number | null }) {
  const user = useAuthStore((s) => s.user);
  const role = String((user as any)?.role?.slug ?? (user as any)?.role ?? "").toLowerCase();
  const isAdmin = ["admin", "superadmin", "super_admin", "administrator"].includes(role);

  const [detail, setDetail] = useState<ShortNoteWorkflowDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [reviewNote, setReviewNote] = useState("");

  const [editingPlaces, setEditingPlaces] = useState(false);
  const [draftPlaces, setDraftPlaces] = useState<ShortNotePlace[]>([]);
  const [courses, setCourses] = useState<Option[]>([]);
  const [chapters, setChapters] = useState<Option[]>([]);
  const [topics, setTopics] = useState<Option[]>([]);
  const [subtopics, setSubtopics] = useState<Option[]>([]);
  const [courseId, setCourseId] = useState<number | "">("");
  const [chapterId, setChapterId] = useState<number | "">("");
  const [topicId, setTopicId] = useState<number | "">("");
  const [subTopicId, setSubTopicId] = useState<number | "">("");

  const [openRevision, setOpenRevision] = useState<ShortNoteRevisionDetail | null>(null);
  const [related, setRelated] = useState<Array<{ id: number; question_type: string | null; question_text: string | null }> | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const d = await shortNoteWorkflowApi.detail(noteId);
      setDetail(d);
      setDraftPlaces(d.places);
    } catch (e: any) {
      setError(e?.message || "Could not load the review details.");
    } finally {
      setLoading(false);
    }
  }, [noteId]);

  useEffect(() => {
    load();
  }, [load]);

  const deptId = detail?.note.department_id ?? departmentId ?? null;

  useEffect(() => {
    if (!editingPlaces || !deptId) return;
    curriculumApi.getCourses(deptId).then((r) => setCourses(toOptions(r))).catch(() => setCourses([]));
  }, [editingPlaces, deptId]);
  useEffect(() => {
    setChapters([]);
    setChapterId("");
    if (courseId === "") return;
    curriculumApi.getChapters(courseId).then((r) => setChapters(toOptions(r))).catch(() => setChapters([]));
  }, [courseId]);
  useEffect(() => {
    setTopics([]);
    setTopicId("");
    if (chapterId === "") return;
    curriculumApi.getChapterTopics(chapterId).then((r) => setTopics(toOptions(r))).catch(() => setTopics([]));
  }, [chapterId]);
  useEffect(() => {
    setSubtopics([]);
    setSubTopicId("");
    if (topicId === "") return;
    curriculumApi.getSubTopics(topicId).then((r) => setSubtopics(toOptions(r))).catch(() => setSubtopics([]));
  }, [topicId]);

  const run = async (key: string, action: () => Promise<unknown>, done: string) => {
    setBusy(key);
    try {
      await action();
      toast.success(done);
      setReviewNote("");
      await load();
    } catch (e: any) {
      toast.error(e?.message || "That didn't work.");
    } finally {
      setBusy(null);
    }
  };

  const addDraftPlace = () => {
    if (courseId === "") {
      toast.error("Pick at least a course.");
      return;
    }
    const label = (opts: Option[], id: number | "") => (id === "" ? null : opts.find((o) => o.id === id)?.label ?? null);
    const place: ShortNotePlace = {
      course_id: Number(courseId),
      chapter_id: chapterId === "" ? null : Number(chapterId),
      topic_id: topicId === "" ? null : Number(topicId),
      sub_topic_id: subTopicId === "" ? null : Number(subTopicId),
      role: draftPlaces.length === 0 ? "primary" : "secondary",
      course_name: label(courses, courseId),
      chapter_name: label(chapters, chapterId),
      topic_name: label(topics, topicId),
      sub_topic_name: label(subtopics, subTopicId),
    };
    setDraftPlaces((rows) => [...rows, place]);
    setCourseId("");
  };

  const savePlaces = () =>
    run(
      "places",
      () =>
        shortNoteWorkflowApi.setPlaces(
          noteId,
          draftPlaces.map(({ course_id, chapter_id, topic_id, sub_topic_id, role }) => ({ course_id, chapter_id, topic_id, sub_topic_id, role }))
        ),
      "Curriculum places saved."
    ).then(() => setEditingPlaces(false));

  const openRev = async (id: number) => {
    try {
      setOpenRevision(await shortNoteWorkflowApi.revision(noteId, id));
    } catch (e: any) {
      toast.error(e?.message || "Could not open that revision.");
    }
  };

  const loadRelated = async () => {
    try {
      const r = await shortNoteWorkflowApi.relatedQuestions(noteId);
      setRelated(r.items ?? []);
    } catch (e: any) {
      toast.error(e?.message || "Could not load the related questions.");
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="py-6 flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading review details…
        </CardContent>
      </Card>
    );
  }
  if (error || !detail) {
    return (
      <Card>
        <CardContent className="py-6 text-sm text-slate-600">
          {error || "Review details are not available."}{" "}
          <Button variant="outline" size="sm" className="ml-2" onClick={load}>
            Try again
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { note, places, revisions } = detail;
  const status = note.status;
  const canEditPlaces = status !== "published" || isAdmin;
  const proposals = revisions.filter((r) => r.status === "proposed");

  return (
    <div className="space-y-4">
      <Card className="border-t-4 border-t-indigo-500">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Review
            <Badge variant="outline" className={noteStatusClass(status)}>
              {NOTE_STATUS_LABELS[status] ?? status}
            </Badge>
          </CardTitle>
          <CardDescription>
            Students only see a note once an admin publishes it.
            {status === "published" && " Only an admin can change a published note."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-2 text-slate-600">
            <div>Author: {note.author.name ?? "Unknown"}</div>
            <div>Version: {note.revision_number || "—"}</div>
            {note.submitted_at && (
              <div>
                Sent for review by {note.submitted_by.name ?? "someone"}, {when(note.submitted_at)}
              </div>
            )}
            {note.reviewed_at && (
              <div>
                Last reviewed by {note.reviewer.name ?? "an admin"}, {when(note.reviewed_at)}
              </div>
            )}
          </div>
          {note.review_note && (
            <div className="rounded-md border border-amber-200 bg-amber-50 p-2 text-amber-900">Review note: {note.review_note}</div>
          )}

          <Textarea
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            placeholder={isAdmin ? "Note to the author (needed when sending back)" : "Note for the reviewer (optional)"}
            rows={2}
          />
          <div className="flex flex-wrap gap-2">
            {status === "draft" && (
              <Button size="sm" disabled={!!busy} onClick={() => run("submit", () => shortNoteWorkflowApi.submit(noteId, reviewNote || undefined), "Sent for review.")}>
                {busy === "submit" ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Send className="h-4 w-4 mr-1" />}
                Send for review
              </Button>
            )}
            {isAdmin && status !== "published" && (
              <Button
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700"
                disabled={!!busy}
                onClick={() => run("publish", () => shortNoteWorkflowApi.publish(noteId, reviewNote || undefined), "Published.")}
              >
                {busy === "publish" ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <CheckCircle2 className="h-4 w-4 mr-1" />}
                Publish
              </Button>
            )}
            {isAdmin && status === "in_review" && (
              <Button
                size="sm"
                variant="outline"
                disabled={!!busy || !reviewNote.trim()}
                title={reviewNote.trim() ? undefined : "Write a note to the author first"}
                onClick={() => run("return", () => shortNoteWorkflowApi.returnForChanges(noteId, reviewNote.trim()), "Sent back to the author.")}
              >
                <Undo2 className="h-4 w-4 mr-1" /> Send back
              </Button>
            )}
            {isAdmin && status !== "archived" && (
              <Button
                size="sm"
                variant="outline"
                disabled={!!busy}
                onClick={() => {
                  if (window.confirm("Archive this note? Students stop seeing it straight away.")) {
                    run("archive", () => shortNoteWorkflowApi.archive(noteId, reviewNote || undefined), "Archived.");
                  }
                }}
              >
                <Archive className="h-4 w-4 mr-1" /> Archive
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-4 w-4" /> Curriculum places
          </CardTitle>
          <CardDescription>A note can cover several places in its department. The first is the main place.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {(editingPlaces ? draftPlaces : places).length === 0 && <p className="text-slate-500">No places yet.</p>}
          <ul className="space-y-1">
            {(editingPlaces ? draftPlaces : places).map((p, i) => (
              <li key={`${p.course_id}-${p.chapter_id}-${p.topic_id}-${p.sub_topic_id}`} className="flex items-center gap-2">
                {p.role === "primary" ? <Star className="h-3.5 w-3.5 text-amber-500" /> : <span className="w-3.5" />}
                <span className="flex-1">{placeText(p)}</span>
                {editingPlaces && (
                  <>
                    {p.role !== "primary" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setDraftPlaces((rows) => rows.map((r, j) => ({ ...r, role: j === i ? "primary" : "secondary" })))
                        }
                      >
                        Make main
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => setDraftPlaces((rows) => rows.filter((_, j) => j !== i))}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </>
                )}
              </li>
            ))}
          </ul>

          {editingPlaces ? (
            <div className="space-y-2 rounded-md border p-3">
              {!deptId && <p className="text-amber-700">Set the note's department first, then add places.</p>}
              <div className="grid grid-cols-2 gap-2">
                <select className="border rounded px-2 py-1" value={courseId} onChange={(e) => setCourseId(e.target.value ? Number(e.target.value) : "")}>
                  <option value="">Course…</option>
                  {courses.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <select className="border rounded px-2 py-1" value={chapterId} onChange={(e) => setChapterId(e.target.value ? Number(e.target.value) : "")} disabled={!chapters.length}>
                  <option value="">Chapter (optional)</option>
                  {chapters.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <select className="border rounded px-2 py-1" value={topicId} onChange={(e) => setTopicId(e.target.value ? Number(e.target.value) : "")} disabled={!topics.length}>
                  <option value="">Topic (optional)</option>
                  {topics.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <select className="border rounded px-2 py-1" value={subTopicId} onChange={(e) => setSubTopicId(e.target.value ? Number(e.target.value) : "")} disabled={!subtopics.length}>
                  <option value="">Subtopic (optional)</option>
                  {subtopics.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={addDraftPlace}>
                  <Plus className="h-4 w-4 mr-1" /> Add place
                </Button>
                <Button size="sm" disabled={busy === "places" || draftPlaces.length === 0} onClick={savePlaces}>
                  {busy === "places" && <Loader2 className="h-4 w-4 animate-spin mr-1" />} Save places
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEditingPlaces(false);
                    setDraftPlaces(places);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            canEditPlaces && (
              <Button size="sm" variant="outline" onClick={() => setEditingPlaces(true)}>
                Edit places
              </Button>
            )
          )}

          <div className="pt-2 border-t text-slate-600">
            {detail.related_question_count} question{detail.related_question_count === 1 ? "" : "s"} share a place with this note.{" "}
            {detail.related_question_count > 0 && related === null && (
              <button className="text-indigo-600 underline" onClick={loadRelated}>
                Show them
              </button>
            )}
            {related && (
              <ul className="mt-2 space-y-1">
                {related.map((q) => (
                  <li key={q.id}>
                    <Link className="text-indigo-600 hover:underline" href={`/admin/questions/${q.id}`}>
                      #{q.id}
                    </Link>{" "}
                    {q.question_text}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="h-4 w-4" /> Version history
          </CardTitle>
          <CardDescription>
            {proposals.length > 0
              ? `${proposals.length} imported change${proposals.length === 1 ? "" : "s"} waiting for an admin.`
              : "Every saved change to the text or places."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {revisions.length === 0 && <p className="text-slate-500">No saved versions yet. The first edit saves the current text as version 1.</p>}
          {revisions.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-2 border-b pb-2">
              <span className="font-medium">v{r.revision_number}</span>
              <Badge variant="outline" className={r.status === "proposed" ? "bg-amber-50 text-amber-800" : ""}>
                {REVISION_STATUS[r.status] ?? r.status}
              </Badge>
              <span className="text-slate-500">
                {r.reason || r.source} · {r.created_by_name ?? "system"} · {when(r.created_at)}
              </span>
              <span className="flex-1" />
              <Button size="sm" variant="ghost" onClick={() => openRev(r.id)}>
                View
              </Button>
              {isAdmin && r.status === "proposed" && (
                <>
                  <Button
                    size="sm"
                    disabled={!!busy}
                    onClick={() => {
                      if (window.confirm(status === "published" ? "Apply this change? Students will see it straight away." : "Apply this change to the note?")) {
                        run(`apply-${r.id}`, () => shortNoteWorkflowApi.applyRevision(noteId, r.id), `Version ${r.revision_number} applied.`);
                      }
                    }}
                  >
                    Apply
                  </Button>
                  <Button size="sm" variant="outline" disabled={!!busy} onClick={() => run(`reject-${r.id}`, () => shortNoteWorkflowApi.rejectRevision(noteId, r.id), "Turned down.")}>
                    Turn down
                  </Button>
                </>
              )}
              {isAdmin && r.status === "applied" && r.revision_number !== note.revision_number && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!!busy}
                  onClick={() => {
                    if (window.confirm(`Bring back version ${r.revision_number}? The current text is kept in the history.`)) {
                      run(`restore-${r.id}`, () => shortNoteWorkflowApi.applyRevision(noteId, r.id), `Version ${r.revision_number} restored.`);
                    }
                  }}
                >
                  Restore
                </Button>
              )}
            </div>
          ))}

          {openRevision && (
            <div className="rounded-md border p-3 space-y-2 bg-slate-50">
              <div className="flex items-center justify-between">
                <strong>
                  Version {openRevision.revision_number}: {openRevision.title}
                </strong>
                <Button size="sm" variant="ghost" onClick={() => setOpenRevision(null)}>
                  Close
                </Button>
              </div>
              <div className="grid md:grid-cols-2 gap-3">
                <div>
                  <div className="text-xs font-semibold text-slate-500 mb-1">This version</div>
                  {openRevision.learning_objectives && <p className="text-xs mb-1">Objectives: {openRevision.learning_objectives}</p>}
                  <pre className="whitespace-pre-wrap text-xs max-h-64 overflow-auto bg-white border rounded p-2">{openRevision.content || "(no text)"}</pre>
                  <ul className="text-xs mt-1">
                    {(openRevision.places ?? []).map((p, i) => (
                      <li key={i}>{placeText(p)}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-500 mb-1">Current note</div>
                  {openRevision.current?.learning_objectives && <p className="text-xs mb-1">Objectives: {openRevision.current.learning_objectives}</p>}
                  <pre className="whitespace-pre-wrap text-xs max-h-64 overflow-auto bg-white border rounded p-2">{openRevision.current?.content || "(no text)"}</pre>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
