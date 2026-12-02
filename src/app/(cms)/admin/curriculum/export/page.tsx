"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  courseApi,
  departmentApi,
  curriculumApi,
  type CurriculumExportDocument,
  type Department,
} from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Download,
  FileJson,
  Loader2,
  Package,
} from "lucide-react";

const LEVELS: { key: "courses" | "chapters" | "topics" | "subtopics"; plural: string }[] = [
  { key: "courses", plural: "Courses" },
  { key: "chapters", plural: "Chapters" },
  { key: "topics", plural: "Topics" },
  { key: "subtopics", plural: "Subtopics" },
];

type Counts = Record<"courses" | "chapters" | "topics" | "subtopics", number>;

function normalizeEntry(item: any): any {
  if (!item) return { course: {}, chapters: [] };
  if (item.course && typeof item.course === 'object') {
    return {
      course: item.course,
      chapters: item.chapters || item.course.chapters || []
    };
  }
  if (item.name || item.code || item.title) {
    const { chapters, topics, subtopics, ...courseProps } = item;
    return {
      course: courseProps,
      chapters: chapters || []
    };
  }
  return { course: item.course || {}, chapters: item.chapters || [] };
}

function normalizeCurriculumEntries(payload: any): any[] {
  if (!payload) return [];
  if (Array.isArray(payload)) {
    return payload.map(item => normalizeEntry(item));
  }
  if (Array.isArray(payload.curriculum)) {
    return payload.curriculum.map((item: any) => normalizeEntry(item));
  }
  if (Array.isArray(payload.courses)) {
    return payload.courses.map((item: any) => normalizeEntry(item));
  }
  if (Array.isArray(payload.course_list)) {
    return payload.course_list.map((item: any) => normalizeEntry(item));
  }
  if (Array.isArray(payload.data)) {
    return payload.data.map((item: any) => normalizeEntry(item));
  }
  if (payload.course || payload.name || payload.code || payload.title) {
    return [normalizeEntry(payload)];
  }
  return [];
}

function countCurriculum(document: CurriculumExportDocument): Counts {
  const totals: Counts = { courses: 0, chapters: 0, topics: 0, subtopics: 0 };
  const entries = normalizeCurriculumEntries(document);

  for (const entry of entries) {
    totals.courses += entry?.course ? 1 : 0;
    for (const chapter of Array.isArray(entry?.chapters) ? entry.chapters : []) {
      totals.chapters += 1;
      for (const topic of Array.isArray(chapter?.topics) ? chapter.topics : []) {
        totals.topics += 1;
        totals.subtopics += Array.isArray(topic?.subtopics) ? topic.subtopics.length : 0;
      }
    }
  }

  return totals;
}

function downloadJson(payload: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function CurriculumExportPage() {
  const [courses, setCourses] = useState<any[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedDepartmentId, setSelectedDepartmentId] = useState("");
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [loadingDepartments, setLoadingDepartments] = useState(true);
  const [busy, setBusy] = useState<"all" | "course" | "department" | null>(null);
  const [lastExport, setLastExport] = useState<{ label: string; filename: string; totals: Counts } | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadCourses = async () => {
      try {
        const response: any = await courseApi.getAll({ per_page: 500 });
        const items = response?.data?.data ?? response?.data ?? response ?? [];
        if (!cancelled) setCourses(Array.isArray(items) ? items : []);
      } catch (error: any) {
        console.error("[Curriculum Export] Failed to load courses:", error);
        if (!cancelled) {
          setCourses([]);
          toast.error("Could not load the course list. You can still export the whole curriculum.");
        }
      } finally {
        if (!cancelled) setLoadingCourses(false);
      }
    };

    const loadDepartments = async () => {
      try {
        const items = await departmentApi.getAllSimple();
        if (!cancelled) setDepartments(Array.isArray(items) ? items : []);
      } catch (error: any) {
        console.error("[Curriculum Export] Failed to load departments:", error);
        if (!cancelled) {
          setDepartments([]);
        }
      } finally {
        if (!cancelled) setLoadingDepartments(false);
      }
    };

    void loadCourses();
    void loadDepartments();

    return () => {
      cancelled = true;
    };
  }, []);

  const sortedCourses = useMemo(
    () => [...courses].sort((a, b) => String(a?.name || "").localeCompare(String(b?.name || ""))),
    [courses]
  );

  const sortedDepartments = useMemo(
    () => [...departments].sort((a, b) => String(a?.name || "").localeCompare(String(b?.name || ""))),
    [departments]
  );

  const exportAll = async () => {
    if (busy !== null) return;
    setBusy("all");
    try {
      const document = await curriculumApi.exportAll();
      if (!document || typeof document !== "object" || document.success === false) {
        throw new Error(document?.message || document?.error || "Failed to export curriculum");
      }
      const filename = `ofijan-curriculum-${new Date().toISOString().slice(0, 10)}.json`;
      downloadJson(document, filename);
      setLastExport({ label: "Whole curriculum", filename, totals: countCurriculum(document) });
      toast.success("Curriculum exported");
    } catch (error: any) {
      toast.error(error?.message || "Export failed");
    } finally {
      setBusy(null);
    }
  };

  const exportSelectedCourse = async () => {
    if (busy !== null) return;
    const courseId = Number(selectedCourseId);
    if (!courseId) {
      toast.error("Choose a course first");
      return;
    }

    setBusy("course");
    try {
      const document = await curriculumApi.exportCourse(courseId);
      if (!document || typeof document !== "object" || document.success === false) {
        throw new Error(document?.message || document?.error || "Failed to export course");
      }
      const courseName = sortedCourses.find((course) => course.id === courseId)?.name;
      const slug = String(courseName || `course-${courseId}`)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      const filename = `ofijan-curriculum-course-${slug || `course-${courseId}`}-${courseId}-${new Date().toISOString().slice(0, 10)}.json`;
      downloadJson(document, filename);
      setLastExport({ label: courseName || `Course #${courseId}`, filename, totals: countCurriculum(document) });
      toast.success("Course exported");
    } catch (error: any) {
      toast.error(error?.message || "Export failed");
    } finally {
      setBusy(null);
    }
  };

  const exportSelectedDepartment = async () => {
    if (busy !== null) return;
    const departmentId = Number(selectedDepartmentId);
    if (!departmentId) {
      toast.error("Choose a department first");
      return;
    }

    setBusy("department");
    try {
      const document = await curriculumApi.exportDepartment(departmentId);
      if (!document || typeof document !== "object" || document.success === false) {
        throw new Error(document?.message || document?.error || "Failed to export department");
      }
      const dept = sortedDepartments.find((d) => d.id === departmentId);
      const deptName = dept?.name || `department-${departmentId}`;
      const slug = String(deptName)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      const filename = `ofijan-curriculum-${slug}-${departmentId}-${new Date().toISOString().slice(0, 10)}.json`;
      downloadJson(document, filename);

      const totals = countCurriculum(document);
      setLastExport({ label: deptName, filename, totals });

      if (totals.courses === 0) {
        toast.info(`Department "${deptName}" has no courses (exported empty template)`);
      } else {
        toast.success(`Department "${deptName}" exported`);
      }
    } catch (error: any) {
      toast.error(error?.message || "Export failed");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="min-h-screen pb-20">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Link
          href="/admin/curriculum"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#78716C] hover:text-census-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Curriculum
        </Link>

        <div className="mt-4 flex items-start gap-3">
          <div className="h-12 w-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Download className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-census-ink">Export curriculum</h1>
            <p className="text-sm text-[#78716C] mt-1">
              Download a versioned JSON backup that the import page can read back without changes.
            </p>
          </div>
        </div>

        <Card className="mt-6 rounded-2xl border-stone-200">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-black flex items-center gap-2">
              <Package className="h-4 w-4 text-indigo-600" />
              Export everything
            </CardTitle>
            <CardDescription>All courses with their chapters, topics and subtopics, in curriculum order.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              type="button"
              onClick={exportAll}
              disabled={busy !== null}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-700 font-bold"
            >
              {busy === "all" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Download className="mr-1.5 h-4 w-4" />}
              Export all curriculum
            </Button>
          </CardContent>
        </Card>

        <Card className="mt-5 rounded-2xl border-stone-200">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-black flex items-center gap-2">
              <Building2 className="h-4 w-4 text-indigo-600" />
              Export a department&apos;s curriculum
            </CardTitle>
            <CardDescription>
              Export only courses belonging to the selected department with their chapters, topics and subtopics.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <select
                value={selectedDepartmentId}
                onChange={(event) => setSelectedDepartmentId(event.target.value)}
                disabled={loadingDepartments || busy !== null}
                className={cn(
                  "h-10 w-full sm:max-w-md rounded-xl border border-stone-200 bg-white px-3 text-sm font-semibold text-census-ink",
                  "focus:outline-none focus:ring-2 focus:ring-indigo-300 disabled:opacity-60"
                )}
              >
                <option value="">{loadingDepartments ? "Loading departments..." : "Choose a department"}</option>
                {sortedDepartments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name}
                  </option>
                ))}
              </select>

              <Button
                type="button"
                variant="outline"
                onClick={exportSelectedDepartment}
                disabled={busy !== null || !selectedDepartmentId}
                className="rounded-xl font-bold"
              >
                {busy === "department" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Download className="mr-1.5 h-4 w-4" />}
                Export selected department
              </Button>
            </div>
            {!loadingDepartments && sortedDepartments.length === 0 && (
              <p className="text-xs text-[#A8A29E]">No departments are available to export.</p>
            )}
          </CardContent>
        </Card>

        <Card className="mt-5 rounded-2xl border-stone-200">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-black flex items-center gap-2">
              <FileJson className="h-4 w-4 text-indigo-600" />
              Export a single course
            </CardTitle>
            <CardDescription>The selected course is exported with all of its chapters, topics and subtopics.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <select
                value={selectedCourseId}
                onChange={(event) => setSelectedCourseId(event.target.value)}
                disabled={loadingCourses || busy !== null}
                className={cn(
                  "h-10 w-full sm:max-w-md rounded-xl border border-stone-200 bg-white px-3 text-sm font-semibold text-census-ink",
                  "focus:outline-none focus:ring-2 focus:ring-indigo-300 disabled:opacity-60"
                )}
              >
                <option value="">{loadingCourses ? "Loading courses..." : "Choose a course"}</option>
                {sortedCourses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.name}
                    {course.code ? ` (${course.code})` : ""}
                  </option>
                ))}
              </select>

              <Button
                type="button"
                variant="outline"
                onClick={exportSelectedCourse}
                disabled={busy !== null || !selectedCourseId}
                className="rounded-xl font-bold"
              >
                {busy === "course" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Download className="mr-1.5 h-4 w-4" />}
                Export selected course
              </Button>
            </div>
            {!loadingCourses && sortedCourses.length === 0 && (
              <p className="text-xs text-[#A8A29E]">No courses are available to export.</p>
            )}
          </CardContent>
        </Card>

        {lastExport && (
          <Card className="mt-5 rounded-2xl border-emerald-200 bg-emerald-50/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-black text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" />
                Exported {lastExport.label}
              </CardTitle>
              <CardDescription className="text-emerald-700/80 break-all">
                Saved as {lastExport.filename}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {LEVELS.map((level) => (
                  <div key={level.key} className="rounded-xl border border-emerald-200 bg-white px-3 py-2">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#A8A29E]">{level.plural}</p>
                    <p className="text-xl font-black text-census-ink tabular-nums">{lastExport.totals[level.key] ?? 0}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
