"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  curriculumApi,
  departmentApi,
  questionCurriculumApi,
  type Department,
  type QuestionCurriculumMapping,
  type QuestionRevisionComparison,
  type QuestionRevisionSummary,
} from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { GitBranch, GitCompare, History, Loader2, MapPin, Plus, Star, Trash2 } from "lucide-react";

type Option = { id: number; label: string };

/** Accepts a plain list, a {data: [...]} page or anything else. */
function asList(value: unknown): any[] {
  if (Array.isArray(value)) return value;
  const inner = (value as any)?.data;
  if (Array.isArray(inner)) return inner;
  if (Array.isArray(inner?.data)) return inner.data;
  return [];
}

function toOptions(value: unknown): Option[] {
  return asList(value)
    .map((row: any) => ({
      id: Number(row?.id),
      label: String(row?.name ?? row?.topic_name ?? row?.title ?? row?.code ?? `#${row?.id}`),
    }))
    .filter((o) => Number.isFinite(o.id) && o.id > 0);
}

function placeLabel(m: QuestionCurriculumMapping): string {
  return [m.course_name, m.chapter_name, m.topic_name, m.sub_topic_name]
    .filter((part): part is string => Boolean(part))
    .join(" › ") || "No names found for this place";
}

const FIELD_LABELS: Record<string, string> = {
  question_text: "Question text",
  question_type: "Question type",
  question_image: "Image",
  explanation: "Explanation",
  answer: "Answer",
  options: "Options",
  matching_pairs: "Matching pairs",
  matching_data: "Matching data",
  blank_answer: "Blank answer",
  essay_reference: "Essay reference",
  difficulty: "Difficulty",
  domain: "Domain",
  bloom_level: "Bloom level",
  points: "Points",
  passage_id: "Passage",
  group_id: "Group",
};

function displayValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "(empty)";
  if (Array.isArray(value)) {
    return value
      .map((item: any, i) => {
        if (item && typeof item === "object" && "text" in item) {
          return `${item.label ?? String.fromCharCode(65 + i)}. ${item.text ?? ""}${item.is_correct ? "  ✓" : ""}`;
        }
        if (item && typeof item === "object" && "left" in item) return `${item.left ?? ""} → ${item.right ?? ""}`;
        return String(item);
      })
      .join("\n");
  }
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
}

function SelectBox({
  label,
  value,
  options,
  onChange,
  disabled,
  placeholder,
}: {
  label: string;
  value: number | "";
  options: Option[];
  onChange: (v: number | "") => void;
  disabled?: boolean;
  placeholder: string;
}) {
  return (
    <label className="flex flex-col gap-1 text-xs text-slate-500">
      {label}
      <select
        className="h-9 rounded-md border border-slate-200 bg-white px-2 text-sm text-slate-800 disabled:bg-slate-50"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))}
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/**
 * Curriculum places and revision history for one question. Staff only: the
 * backend routes refuse students, and nothing here is shown on the website.
 */
export function QuestionCurriculumPanel({ questionId }: { questionId: number }) {
  const [mappings, setMappings] = useState<QuestionCurriculumMapping[]>([]);
  const [showRemoved, setShowRemoved] = useState(false);
  const [loadingMappings, setLoadingMappings] = useState(true);
  const [mappingError, setMappingError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const [adding, setAdding] = useState(false);
  const [departments, setDepartments] = useState<Option[]>([]);
  const [courses, setCourses] = useState<Option[]>([]);
  const [chapters, setChapters] = useState<Option[]>([]);
  const [topics, setTopics] = useState<Option[]>([]);
  const [subtopics, setSubtopics] = useState<Option[]>([]);
  const [departmentId, setDepartmentId] = useState<number | "">("");
  const [courseId, setCourseId] = useState<number | "">("");
  const [chapterId, setChapterId] = useState<number | "">("");
  const [topicId, setTopicId] = useState<number | "">("");
  const [subTopicId, setSubTopicId] = useState<number | "">("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const [revisions, setRevisions] = useState<QuestionRevisionSummary[]>([]);
  const [loadingRevisions, setLoadingRevisions] = useState(true);
  const [revisionError, setRevisionError] = useState<string | null>(null);
  const [compareFrom, setCompareFrom] = useState<number | "">("");
  const [compareTo, setCompareTo] = useState<number | "current">("current");
  const [comparison, setComparison] = useState<QuestionRevisionComparison | null>(null);
  const [comparing, setComparing] = useState(false);

  const loadMappings = useCallback(async () => {
    setLoadingMappings(true);
    setMappingError(null);
    try {
      setMappings(asList(await questionCurriculumApi.list(questionId, showRemoved)));
    } catch (e: any) {
      setMappingError(e?.message || "Could not load the curriculum places.");
    } finally {
      setLoadingMappings(false);
    }
  }, [questionId, showRemoved]);

  const loadRevisions = useCallback(async () => {
    setLoadingRevisions(true);
    setRevisionError(null);
    try {
      const rows = asList(await questionCurriculumApi.revisions(questionId)) as QuestionRevisionSummary[];
      setRevisions(rows);
      if (rows.length > 0) setCompareFrom((prev) => (prev === "" ? rows[rows.length - 1].id : prev));
    } catch (e: any) {
      setRevisionError(e?.message || "Could not load the revision history.");
    } finally {
      setLoadingRevisions(false);
    }
  }, [questionId]);

  useEffect(() => {
    loadMappings();
  }, [loadMappings]);

  useEffect(() => {
    loadRevisions();
  }, [loadRevisions]);

  // Cascading pickers for a new place.
  useEffect(() => {
    if (!adding || departments.length) return;
    departmentApi
      .getAll()
      .then((rows) => setDepartments((rows as Department[]).map((d) => ({ id: d.id, label: d.name }))))
      .catch(() => toast.error("Could not load departments."));
  }, [adding, departments.length]);

  useEffect(() => {
    setCourses([]);
    setCourseId("");
    if (departmentId === "") return;
    curriculumApi.getCourses(departmentId).then((r) => setCourses(toOptions(r))).catch(() => setCourses([]));
  }, [departmentId]);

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

  const addPlace = async () => {
    if (topicId === "") {
      toast.error("Pick at least a topic.");
      return;
    }
    setSaving(true);
    try {
      await questionCurriculumApi.add(questionId, {
        ...(departmentId !== "" ? { department_id: departmentId } : {}),
        ...(courseId !== "" ? { course_id: courseId } : {}),
        ...(chapterId !== "" ? { chapter_id: chapterId } : {}),
        topic_id: topicId,
        ...(subTopicId !== "" ? { sub_topic_id: subTopicId } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      toast.success("Curriculum place added.");
      setNote("");
      setTopicId("");
      setAdding(false);
      await loadMappings();
    } catch (e: any) {
      toast.error(e?.message || "Could not add that place.");
    } finally {
      setSaving(false);
    }
  };

  const changeMapping = async (m: QuestionCurriculumMapping, change: { role?: "primary"; status?: "removed" | "approved" }) => {
    setBusyId(m.id);
    try {
      await questionCurriculumApi.update(questionId, m.id, change);
      toast.success(change.role === "primary" ? "Primary place changed." : change.status === "removed" ? "Place removed." : "Place restored.");
      await loadMappings();
    } catch (e: any) {
      toast.error(e?.message || "Could not change that place.");
    } finally {
      setBusyId(null);
    }
  };

  const runCompare = async () => {
    if (compareFrom === "") return;
    setComparing(true);
    try {
      setComparison(await questionCurriculumApi.compare(questionId, compareFrom, compareTo));
    } catch (e: any) {
      toast.error(e?.message || "Could not compare those versions.");
    } finally {
      setComparing(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* ── Curriculum places ── */}
      <Card className="border border-slate-100 shadow-sm">
        <CardHeader className="pb-3 border-b border-slate-50 flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-sm font-semibold text-slate-600 flex items-center gap-2">
            <MapPin className="h-4 w-4 text-indigo-500" />
            Curriculum places ({mappings.filter((m) => m.status === "approved").length})
          </CardTitle>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1 text-xs text-slate-500">
              <input type="checkbox" checked={showRemoved} onChange={(e) => setShowRemoved(e.target.checked)} />
              Show removed
            </label>
            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setAdding((v) => !v)}>
              <Plus className="h-3 w-3 mr-1" /> Add place
            </Button>
          </div>
        </CardHeader>
        <CardContent className="pt-4 space-y-3">
          {adding && (
            <div className="rounded-lg border border-indigo-100 bg-indigo-50/40 p-3 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <SelectBox label="Department" value={departmentId} options={departments} onChange={setDepartmentId} placeholder="Pick a department" />
                <SelectBox label="Course" value={courseId} options={courses} onChange={setCourseId} disabled={departmentId === ""} placeholder="Pick a course" />
                <SelectBox label="Chapter" value={chapterId} options={chapters} onChange={setChapterId} disabled={courseId === ""} placeholder="Pick a chapter" />
                <SelectBox label="Topic" value={topicId} options={topics} onChange={setTopicId} disabled={chapterId === ""} placeholder="Pick a topic" />
                <SelectBox label="Subtopic (optional)" value={subTopicId} options={subtopics} onChange={setSubTopicId} disabled={topicId === ""} placeholder="No subtopic" />
                <label className="flex flex-col gap-1 text-xs text-slate-500">
                  Note (optional)
                  <input
                    className="h-9 rounded-md border border-slate-200 bg-white px-2 text-sm text-slate-800"
                    maxLength={500}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>
                  Cancel
                </Button>
                <Button size="sm" onClick={addPlace} disabled={saving || topicId === ""}>
                  {saving && <Loader2 className="h-3 w-3 mr-1 animate-spin" />} Save place
                </Button>
              </div>
            </div>
          )}

          {loadingMappings ? (
            <div className="flex justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
            </div>
          ) : mappingError ? (
            <p className="text-sm text-rose-600">{mappingError}</p>
          ) : mappings.length === 0 ? (
            <p className="text-slate-400 text-sm text-center py-6">This question has no curriculum place yet.</p>
          ) : (
            <div className="divide-y divide-slate-50">
              {mappings.map((m) => (
                <div key={m.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className={`text-sm font-medium ${m.status === "approved" ? "text-slate-800" : "text-slate-400 line-through"}`}>
                      {placeLabel(m)}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      {m.role === "primary" && m.status === "approved" && (
                        <Badge className="bg-indigo-600 text-white text-[10px]">Primary</Badge>
                      )}
                      {m.status !== "approved" && (
                        <Badge variant="outline" className="text-[10px] capitalize">{m.status}</Badge>
                      )}
                      <Badge variant="outline" className="text-[10px] capitalize text-slate-500">{m.source}</Badge>
                      {m.note && <span className="text-xs text-slate-400 truncate">{m.note}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {busyId === m.id ? (
                      <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                    ) : m.status === "approved" ? (
                      m.role !== "primary" && (
                        <>
                          <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => changeMapping(m, { role: "primary" })}>
                            <Star className="h-3 w-3 mr-1" /> Make primary
                          </Button>
                          <Button size="sm" variant="ghost" className="h-7 text-xs text-rose-600" onClick={() => changeMapping(m, { status: "removed" })}>
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </>
                      )
                    ) : (
                      <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => changeMapping(m, { status: "approved" })}>
                        Restore
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          <p className="text-[11px] text-slate-400">
            The primary place is the question&apos;s main course, chapter and topic. Extra places let the same question count
            toward other topics in reports and student reviews.
          </p>
        </CardContent>
      </Card>

      {/* ── Revision history ── */}
      <Card className="border border-slate-100 shadow-sm">
        <CardHeader className="pb-3 border-b border-slate-50">
          <CardTitle className="text-sm font-semibold text-slate-600 flex items-center gap-2">
            <History className="h-4 w-4 text-indigo-500" />
            Revision history ({revisions.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4 space-y-3">
          {loadingRevisions ? (
            <div className="flex justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
            </div>
          ) : revisionError ? (
            <p className="text-sm text-rose-600">{revisionError}</p>
          ) : revisions.length === 0 ? (
            <p className="text-slate-400 text-sm text-center py-6">
              No revisions yet. The first one is saved the next time this question is edited.
            </p>
          ) : (
            <>
              <div className="divide-y divide-slate-50 max-h-64 overflow-y-auto">
                {revisions.map((r) => (
                  <div key={r.id} className="py-2 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm text-slate-800 flex items-center gap-2">
                        <GitBranch className="h-3 w-3 text-slate-400" />
                        Version {r.revision_number}
                        {r.is_current && <Badge className="bg-emerald-600 text-white text-[10px]">Current</Badge>}
                        <Badge variant="outline" className="text-[10px] capitalize">{r.status}</Badge>
                        <Badge variant="outline" className="text-[10px] capitalize text-slate-500">{r.source}</Badge>
                      </p>
                      <p className="text-xs text-slate-400">
                        {new Date(r.created_at).toLocaleString()}
                        {r.changed_fields && r.changed_fields.length > 0 &&
                          ` · changed ${r.changed_fields.map((f) => FIELD_LABELS[f] ?? f).join(", ")}`}
                      </p>
                      {r.reason && <p className="text-xs text-slate-500 truncate">{r.reason}</p>}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-end gap-2 border-t border-slate-50 pt-3">
                <label className="flex flex-col gap-1 text-xs text-slate-500">
                  From
                  <select
                    className="h-8 rounded-md border border-slate-200 bg-white px-2 text-sm"
                    value={compareFrom}
                    onChange={(e) => setCompareFrom(e.target.value === "" ? "" : Number(e.target.value))}
                  >
                    {revisions.map((r) => (
                      <option key={r.id} value={r.id}>
                        Version {r.revision_number}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-xs text-slate-500">
                  To
                  <select
                    className="h-8 rounded-md border border-slate-200 bg-white px-2 text-sm"
                    value={compareTo}
                    onChange={(e) => setCompareTo(e.target.value === "current" ? "current" : Number(e.target.value))}
                  >
                    <option value="current">The question now</option>
                    {revisions.map((r) => (
                      <option key={r.id} value={r.id}>
                        Version {r.revision_number}
                      </option>
                    ))}
                  </select>
                </label>
                <Button size="sm" variant="outline" className="h-8" onClick={runCompare} disabled={comparing || compareFrom === ""}>
                  {comparing ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <GitCompare className="h-3 w-3 mr-1" />}
                  Compare
                </Button>
              </div>

              {comparison && (
                <div className="space-y-2">
                  {comparison.changed_fields.length === 0 ? (
                    <p className="text-sm text-slate-500">These two versions have the same content.</p>
                  ) : (
                    comparison.changed_fields.map((field) => (
                      <div key={field} className="rounded-md border border-slate-100">
                        <p className="px-2 py-1 text-xs font-semibold text-slate-600 bg-slate-50">{FIELD_LABELS[field] ?? field}</p>
                        <div className="grid grid-cols-2 gap-px bg-slate-100 text-xs">
                          <pre className="whitespace-pre-wrap break-words bg-rose-50/60 p-2 text-slate-700">
                            {displayValue(comparison.from.snapshot?.[field])}
                          </pre>
                          <pre className="whitespace-pre-wrap break-words bg-emerald-50/60 p-2 text-slate-700">
                            {displayValue(comparison.to.snapshot?.[field])}
                          </pre>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default QuestionCurriculumPanel;
