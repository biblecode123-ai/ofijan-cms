"use client";

// Exams clustered by department, driven by the exam-category tabs on the admin
// exams page: picking a category shows only the departments linked to that
// category (plus any that hold exams in it), and expanding a department
// reveals every exam under it with its full question-metadata breakdown
// (explanation present/absent, correct answer, topic, difficulty, …).

import React, { useMemo, useState } from "react";
import { Building2, ChevronDown, ChevronRight, ExternalLink, Layers, MessageSquareText, Sparkles, FileQuestion, BookOpen } from "lucide-react";
import { type Exam, type ExamCategory, type Department } from "@/lib/api";
import {
  buildDepartmentQuestionSummaries,
  buildMetadataBreakdown,
  resolveExamDepartmentId,
  type QuestionStats,
} from "@/lib/exam-department-stats";
import { safeRender } from "@/lib/utils/safe-render";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface ExamsByDepartmentProps {
  exams: Exam[];
  departments: Department[];
  categories: ExamCategory[];
  /** Exam-category id from the active tab, or null for "All Categories". */
  activeCategoryId: number | null;
  /** questionApi.getAll() grouped by exam id. */
  questionStatsByExam: Record<number, QuestionStats>;
  onOpenExam: (examId: number) => void;
}

export function ExamsByDepartment({
  exams,
  departments,
  categories,
  activeCategoryId,
  questionStatsByExam,
  onOpenExam,
}: ExamsByDepartmentProps) {
  const [expandedDeptId, setExpandedDeptId] = useState<number | null>(null);

  // Exams in the active category only — when "All Categories" is active every
  // exam is considered.
  const categoryExams = useMemo(
    () =>
      activeCategoryId == null
        ? exams
        : exams.filter((e) => String(e.category_id) === String(activeCategoryId)),
    [exams, activeCategoryId]
  );

  // Departments to surface: those explicitly linked to the active category via
  // exam_category_id, PLUS any department that actually holds exams in the
  // category (so an exam never disappears because its dept link is stale).
  const { displayDepartments, unassignedExams } = useMemo(() => {
    const deptIdSet = new Set<number>();
    const unassigned: Exam[] = [];
    for (const e of categoryExams) {
      const id = resolveExamDepartmentId(e);
      if (id == null) {
        unassigned.push(e);
      } else {
        deptIdSet.add(id);
      }
    }

    const depts = departments.filter((d) => {
      if (!activeCategoryId) return true;
      const linked = d.exam_category_id != null && Number(d.exam_category_id) === activeCategoryId;
      const hasExams = deptIdSet.has(d.id);
      return linked || hasExams;
    });

    return {
      displayDepartments: [...depts].sort((a, b) => a.name.localeCompare(b.name)),
      unassignedExams: unassigned,
    };
  }, [departments, categoryExams, activeCategoryId]);

  const summaries = useMemo(
    () => buildDepartmentQuestionSummaries(displayDepartments, categoryExams, questionStatsByExam),
    [displayDepartments, categoryExams, questionStatsByExam]
  );

  const totalExams = categoryExams.length;
  const totalQuestions = displayDepartments.reduce(
    (sum, d) => sum + (summaries[d.id]?.total_questions ?? 0),
    0
  );

  // Per-year exam counts for the summary row
  const yearCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const exam of categoryExams) {
      const year = (exam.academic_year || '').trim() || 'No year';
      counts[year] = (counts[year] || 0) + 1;
    }
    // Sort: named years first, then 'No year'
    const sorted = Object.entries(counts)
      .filter(([k]) => k !== 'No year')
      .sort(([a], [b]) => a.localeCompare(b));
    const noYear = counts['No year'];
    if (noYear) sorted.push(['No year', noYear]);
    return sorted;
  }, [categoryExams]);

  const activeCategoryName = activeCategoryId == null
    ? "All Categories"
    : (() => {
        const cat = categories.find((c) => c.id === activeCategoryId);
        return cat ? safeRender(cat.name || cat.category_name) : `Category #${activeCategoryId}`;
      })();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div>
          <p className="text-sm font-semibold text-slate-800">
            Exams by Department — <span className="text-[#594fb6]">{activeCategoryName}</span>
          </p>
          <p className="text-xs text-slate-500">
            {displayDepartments.length} department{displayDepartments.length === 1 ? "" : "s"} • {totalExams} exam{totalExams === 1 ? "" : "s"} • {totalQuestions} question{totalQuestions === 1 ? "" : "s"}
          </p>
        </div>
        <p className="text-xs text-slate-400">
          Click a department to see its exams and question metadata.
        </p>
      </div>

      {/* All Years summary row */}
      {yearCounts.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 shadow-sm">
          <span className="text-xs font-semibold text-slate-600">All Years</span>
          {yearCounts.map(([year, count]) => (
            <span
              key={year}
              className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700"
            >
              <span className="font-semibold">{count}</span>
              <span className="text-slate-500">{year}</span>
            </span>
          ))}
          <span className="ml-auto text-xs font-bold text-slate-800">
            {totalExams} total
          </span>
        </div>
      )}

      {displayDepartments.length === 0 && unassignedExams.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-500">
          No departments or exams found under {activeCategoryName}.
        </div>
      ) : null}

      {displayDepartments.map((dept) => {
        const summary = summaries[dept.id];
        const isExpanded = expandedDeptId === dept.id;
        const breakdown = summary ? buildMetadataBreakdown(summary.questions) : [];
        return (
          <div key={dept.id} className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
            <button
              type="button"
              onClick={() => setExpandedDeptId(isExpanded ? null : dept.id)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                    isExpanded ? "bg-[#594fb6] text-white" : "bg-purple-50 text-[#594fb6]"
                  )}
                >
                  <Building2 className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">{safeRender(dept.name)}</p>
                  <p className="truncate text-xs text-slate-500">
                    {dept.college?.name ? safeRender(dept.college.name) : "—"}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <Badge variant="outline" className="bg-blue-50 text-blue-600 border-blue-100 font-semibold">
                  <BookOpen className="h-3 w-3 mr-1" />
                  {summary?.exams_count ?? 0} exams
                </Badge>
                <Badge variant="outline" className="bg-purple-50 text-purple-600 border-purple-100 font-semibold">
                  <FileQuestion className="h-3 w-3 mr-1" />
                  {summary?.total_questions ?? 0} questions
                </Badge>
                <Badge variant="outline" className="bg-emerald-50 text-emerald-600 border-emerald-100 font-semibold hidden sm:inline-flex">
                  <MessageSquareText className="h-3 w-3 mr-1" />
                  {summary?.questions.withExplanation ?? 0} expl.
                </Badge>
                <Badge variant="outline" className="bg-amber-50 text-amber-600 border-amber-100 font-semibold hidden md:inline-flex">
                  <Sparkles className="h-3 w-3 mr-1" />
                  {summary?.questions.withOtherMetadata ?? 0} meta
                </Badge>
                {isExpanded ? (
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                )}
              </div>
            </button>

            {isExpanded && (
              <div className="border-t border-slate-100 bg-slate-50/50 px-4 py-4">
                {breakdown.length > 0 && (
                  <div className="mb-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                    {breakdown.map((row) => (
                      <div key={row.label} className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                        <div className="text-sm font-semibold text-slate-900">{row.count}</div>
                        <div className="text-[11px] text-slate-500 truncate">{row.label}</div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                  {summary && summary.exams.length > 0 ? (
                    <table className="min-w-full text-sm">
                      <thead>
                        <tr className="bg-slate-100/70 text-left text-xs uppercase tracking-wide text-slate-500">
                          <th className="px-3 py-2 font-semibold">Exam</th>
                          <th className="px-3 py-2 font-semibold text-right">Questions</th>
                          <th className="px-3 py-2 font-semibold text-right">w/ Explanation</th>
                          <th className="px-3 py-2 font-semibold text-right">w/o Explanation</th>
                          <th className="px-3 py-2 font-semibold text-right">w/ Answer</th>
                          <th className="px-3 py-2 font-semibold text-right">w/ Meta Data</th>
                        </tr>
                      </thead>
                      <tbody>
                        {summary.exams.map((ex) => (
                          <tr key={ex.exam_id} className="border-t border-slate-100 hover:bg-slate-50/60">
                            <td className="px-3 py-2">
                              <button
                                type="button"
                                onClick={() => onOpenExam(ex.exam_id)}
                                className="flex items-center gap-1.5 text-left font-medium text-slate-800 hover:text-[#594fb6] hover:underline underline-offset-2"
                              >
                                {safeRender(ex.exam_title)}
                                <ExternalLink className="h-3 w-3 text-slate-400" />
                              </button>
                            </td>
                            <td className="px-3 py-2 text-right font-semibold text-slate-900">{ex.questions.total}</td>
                            <td className="px-3 py-2 text-right text-emerald-600">{ex.questions.withExplanation}</td>
                            <td className="px-3 py-2 text-right text-red-500">{ex.questions.withoutExplanation}</td>
                            <td className="px-3 py-2 text-right text-slate-700">{ex.questions.withAnswer}</td>
                            <td className="px-3 py-2 text-right text-amber-600">{ex.questions.withOtherMetadata}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <div className="px-4 py-6 text-center text-sm text-slate-500">
                      No exams linked to this department under {activeCategoryName}.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}

      {unassignedExams.length > 0 && (
        <div className="overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50 shadow-sm">
          <button
            type="button"
            onClick={() => setExpandedDeptId(expandedDeptId === -1 ? null : -1)}
            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-100"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-500">
                <Layers className="h-4 w-4" />
              </span>
              <div>
                <p className="font-semibold text-slate-700">Unassigned Exams</p>
                <p className="text-xs text-slate-500">Exams with no department</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="bg-slate-100 text-slate-600 border-slate-200 font-semibold">
                {unassignedExams.length} exam{unassignedExams.length === 1 ? "" : "s"}
              </Badge>
              {expandedDeptId === -1 ? (
                <ChevronDown className="h-4 w-4 text-slate-400" />
              ) : (
                <ChevronRight className="h-4 w-4 text-slate-400" />
              )}
            </div>
          </button>
          {expandedDeptId === -1 && (
            <div className="border-t border-slate-200 bg-white px-4 py-3">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
                    <th className="px-3 py-2 font-semibold">Exam</th>
                    <th className="px-3 py-2 font-semibold text-right">Questions</th>
                    <th className="px-3 py-2 font-semibold text-right">w/ Explanation</th>
                    <th className="px-3 py-2 font-semibold text-right">w/o Explanation</th>
                    <th className="px-3 py-2 font-semibold text-right">w/ Meta Data</th>
                  </tr>
                </thead>
                <tbody>
                  {unassignedExams.map((ex) => {
                    const qs = questionStatsByExam[ex.id];
                    const total = (qs?.total ?? 0) || (ex.total_questions ?? 0);
                    return (
                      <tr key={ex.id} className="border-t border-slate-100 hover:bg-slate-50/60">
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            onClick={() => onOpenExam(ex.id)}
                            className="flex items-center gap-1.5 text-left font-medium text-slate-800 hover:text-[#594fb6] hover:underline underline-offset-2"
                          >
                            {safeRender(ex.exam_title)}
                            <ExternalLink className="h-3 w-3 text-slate-400" />
                          </button>
                        </td>
                        <td className="px-3 py-2 text-right font-semibold text-slate-900">{total}</td>
                        <td className="px-3 py-2 text-right text-emerald-600">{qs?.withExplanation ?? 0}</td>
                        <td className="px-3 py-2 text-right text-red-500">{qs?.withoutExplanation ?? 0}</td>
                        <td className="px-3 py-2 text-right text-amber-600">{qs?.withOtherMetadata ?? 0}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}