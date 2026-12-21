"use client";

import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertCircle, AlertTriangle, BookOpen, ChevronDown, ChevronUp, Loader2, RefreshCw } from "lucide-react";

/** Shape of `curriculum_audit` returned by POST /admin/exams/validate-json. */
export interface CurriculumAudit {
  valid: boolean;
  department_id: number | null;
  exam_course_id: number | null;
  exam_errors: string[];
  summary: {
    total: number;
    mapped: number;
    inherited: number;
    unmapped: number;
    invalid: number;
    with_topic: number;
    by_course: { course_id: number; course_name: string | null; questions: number }[];
  };
  issues: {
    number: number;
    status: "mapped" | "inherited" | "unmapped" | "invalid";
    mapping: { course_id: number | null; chapter_id: number | null; topic_id: number | null; sub_topic_id: number | null };
    errors: string[];
    warnings: string[];
  }[];
}

interface Props {
  audit: CurriculumAudit | null | undefined;
  /** The department/course on screen differ from the ones last checked. */
  stale?: boolean;
  checking?: boolean;
  onRecheck?: () => void;
}

const Stat = ({ label, value, tone }: { label: string; value: number; tone: "ok" | "warn" | "bad" | "info" }) => {
  const tones = {
    ok: "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 text-emerald-800 dark:text-emerald-300",
    warn: "bg-amber-50 dark:bg-amber-950/30 border-amber-200 text-amber-800 dark:text-amber-300",
    bad: "bg-red-50 dark:bg-red-950/30 border-red-200 text-red-800 dark:text-red-300",
    info: "bg-white dark:bg-slate-800 border-slate-200 text-slate-700 dark:text-slate-300",
  };
  return (
    <div className={`p-3 rounded-lg border text-xs flex items-center justify-between ${tones[tone]}`}>
      <span>{label}</span>
      <span className="font-bold text-sm">{value}</span>
    </div>
  );
};

/**
 * Shows how the imported questions map onto the curriculum
 * (course → chapter → topic → subtopic) and which ones are broken.
 */
export function CurriculumMappingPanel({ audit, stale, checking, onRecheck }: Props) {
  const [showAll, setShowAll] = useState(false);

  if (!audit) return null;

  const { summary } = audit;
  const errorIssues = audit.issues.filter((i) => i.errors.length > 0);
  const warningIssues = audit.issues.filter((i) => i.errors.length === 0 && i.warnings.length > 0);
  const visibleWarnings = showAll ? warningIssues : warningIssues.slice(0, 5);

  return (
    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-primary" />
          <h3 className="font-semibold text-sm">Curriculum Mapping Check</h3>
          <Badge variant={audit.valid ? "outline" : "destructive"} className="text-[10px]">
            {audit.valid ? "Aligned" : "Has errors"}
          </Badge>
        </div>
        {onRecheck && (
          <Button type="button" size="sm" variant="outline" onClick={onRecheck} disabled={checking} className="gap-1.5 h-8 text-xs">
            {checking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            Re-check with selected department &amp; course
          </Button>
        )}
      </div>

      {stale && (
        <div className="p-2.5 rounded-md bg-blue-50 dark:bg-blue-950/30 border border-blue-200 text-xs text-blue-900 dark:text-blue-200">
          Department or course changed since the last check. It is re-checked automatically before review.
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        <Stat label="Mapped" value={summary.mapped} tone="ok" />
        <Stat label="With topic" value={summary.with_topic} tone="info" />
        <Stat label="Get exam course" value={summary.inherited} tone="info" />
        <Stat label="Unmapped" value={summary.unmapped} tone={summary.unmapped > 0 ? "warn" : "ok"} />
        <Stat label="Invalid" value={summary.invalid} tone={summary.invalid > 0 ? "bad" : "ok"} />
      </div>

      {summary.by_course.length > 0 && (
        <div className="text-xs space-y-1">
          <div className="font-medium text-muted-foreground">Questions per course</div>
          <div className="flex flex-wrap gap-1.5">
            {summary.by_course.map((c) => (
              <Badge
                key={c.course_id}
                variant="outline"
                className={`bg-white dark:bg-slate-800 font-normal ${
                  audit.exam_course_id && c.course_id !== audit.exam_course_id ? "border-red-300 text-red-700" : ""
                }`}
              >
                {c.course_name || `Course #${c.course_id}`}: <span className="font-semibold ml-1">{c.questions}</span>
              </Badge>
            ))}
          </div>
        </div>
      )}

      {(audit.exam_errors.length > 0 || errorIssues.length > 0) && (
        <div className="p-3 rounded-md bg-red-50 dark:bg-red-950/30 border border-red-200 text-xs text-red-900 dark:text-red-200 space-y-1">
          <div className="font-semibold flex items-center gap-1.5">
            <AlertCircle className="h-3.5 w-3.5 text-red-600" />
            These must be fixed before importing:
          </div>
          <ul className="list-disc list-inside space-y-0.5 pl-2 max-h-56 overflow-y-auto">
            {audit.exam_errors.map((e, i) => (
              <li key={`exam-${i}`}>{e}</li>
            ))}
            {errorIssues.flatMap((issue) =>
              issue.errors.map((e, i) => (
                <li key={`${issue.number}-${i}`}>
                  <span className="font-semibold">Question #{issue.number}:</span> {e}
                </li>
              ))
            )}
          </ul>
        </div>
      )}

      {warningIssues.length > 0 && (
        <div className="p-3 rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-200 text-xs text-amber-900 dark:text-amber-200 space-y-1">
          <div className="font-semibold flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
            {warningIssues.length} question(s) are not mapped down to a topic (import still allowed):
          </div>
          <ul className="list-disc list-inside space-y-0.5 pl-2">
            {visibleWarnings.map((issue) => (
              <li key={issue.number}>
                <span className="font-semibold">Question #{issue.number}:</span> {issue.warnings.join(" ")}
              </li>
            ))}
          </ul>
          {warningIssues.length > 5 && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="inline-flex items-center gap-1 text-amber-800 dark:text-amber-300 underline-offset-2 hover:underline"
            >
              {showAll ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
              {showAll ? "Show fewer" : `Show all ${warningIssues.length}`}
            </button>
          )}
        </div>
      )}

      <p className="text-[11px] text-muted-foreground">
        Each question can carry <code>course_id</code>, <code>chapter_id</code>, <code>topic_id</code> and{" "}
        <code>sub_topic_id</code> (flat or inside a <code>curriculum</code> object). Missing parents are filled from the
        child. When the exam is assigned to a course, unmapped questions get that course only, never a guessed topic.
      </p>
    </div>
  );
}
