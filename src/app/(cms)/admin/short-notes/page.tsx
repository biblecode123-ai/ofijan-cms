"use client";

import { Checkbox } from "@/components/ui/checkbox";
import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Layers, List, LayoutGrid, Bookmark, Plus, Trash2, GraduationCap, BookOpen, Search } from "lucide-react";
import { shortNoteApi, departmentApi, courseApi } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";

/**
 * Short Notes — Department → Course → Notes drill-down.
 *
 * Level 1: departments that have short notes (count shown)
 * Level 2: courses under the selected department (count shown)
 * Level 3: the short notes of that course (backend-paginated)
 */

interface Department {
  id: number;
  name: string;
}

interface Course {
  id: number;
  name: string;
  code?: string | null;
}

interface ShortNoteItem {
  id: number;
  title: string;
  description?: string;
  department_id?: number;
  course_id?: number;
  chapter_id?: number;
  topic_id?: number;
  sub_topic_id?: number;
  level?: "course" | "chapter" | "topic" | "sub_topic";
  is_active?: boolean;
  created_at: string;
  updated_at: string;
  department?: { id: number; name: string };
  course?: { id: number; name: string };
  chapter?: { id: number; name: string };
  topic?: { id: number; topic_name?: string; name?: string };
  subTopic?: { id: number; name: string };
}

const extractArray = (res: any): any[] => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (res.data && Array.isArray(res.data)) return res.data;
  if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
  return [];
};

/**
 * Robustly extracts pagination metadata from any API response shape:
 *   - Flat:             { data:[...], current_page, last_page, total, per_page }
 *   - Nested:           { data:[...], meta: { pagination: { current_page, total_pages, total } } }
 *   - Laravel standard: { data:[...], meta: { current_page, last_page, total } }
 *   - Plain array:      falls back to requestedPage / perPage defaults
 */
const parsePagination = (
  res: any,
  requestedPage: number,
  perPage: number
): { page: number; limit: number; total: number; totalPages: number } => {
  const nested = res?.meta?.pagination;            // custom nested format
  const laravelMeta = res?.meta;                   // Laravel standard meta
  const flat = Array.isArray(res) ? {} : (res ?? {}); // flat root fields

  const page =
    nested?.current_page ??
    laravelMeta?.current_page ??
    flat?.current_page ??
    requestedPage;

  const total =
    nested?.total ??
    laravelMeta?.total ??
    flat?.total ??
    0;

  const lastPage =
    nested?.total_pages ??
    nested?.last_page ??
    laravelMeta?.last_page ??
    laravelMeta?.total_pages ??
    flat?.last_page ??
    flat?.total_pages ??
    (total > 0 ? Math.ceil(total / perPage) : 0);

  const limit =
    nested?.per_page ??
    laravelMeta?.per_page ??
    flat?.per_page ??
    perPage;

  return { page: page ?? requestedPage, limit, total: total ?? 0, totalPages: lastPage ?? 0 };
};

/**
 * Extract the total count from any paginated API response.
 */
const extractTotal = (res: any): number =>
  res?.meta?.pagination?.total ??
  res?.meta?.total ??
  res?.total ??
  0;

const resolveNoteLevel = (item: Pick<ShortNoteItem, "level" | "chapter_id" | "topic_id" | "sub_topic_id">) =>
  item.sub_topic_id ? "sub_topic" : item.topic_id ? "topic" : item.chapter_id ? "chapter" : item.level || "course";

const LEVEL_OPTIONS = [
  { value: "course", label: "Course" },
  { value: "chapter", label: "Chapter" },
  { value: "topic", label: "Topic" },
  { value: "sub_topic", label: "Sub Topic" },
];

type ViewMode = "browse" | "list";

export default function AdminShortNotesPage() {
  const router = useRouter();

  const [viewMode, setViewMode] = useState<ViewMode>("browse");
  const [globalSearch, setGlobalSearch] = useState("");

  // Drill-down state
  const [departments, setDepartments] = useState<Department[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedDept, setSelectedDept] = useState<Department | null>(null);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);

  // Note counts per department / course (fetched in bulk where possible)
  const [deptCounts, setDeptCounts] = useState<Record<number, number>>({});
  const [courseCounts, setCourseCounts] = useState<Record<number, number>>({});
  const [generalCount, setGeneralCount] = useState(0); // dept notes without a course
  const [generalBucket, setGeneralBucket] = useState(false); // viewing the general bucket

  // Notes list state (level 3)
  const [notes, setNotes] = useState<ShortNoteItem[]>([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesPagination, setNotesPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
  const [deptPagination, setDeptPagination] = useState({ page: 1, limit: 5, total: 0, totalPages: 0 });
  const [notesSearch, setNotesSearch] = useState("");

  // Flat list view state
  const [flatNotes, setFlatNotes] = useState<ShortNoteItem[]>([]);
  const [flatLoading, setFlatLoading] = useState(false);
  const [flatPagination, setFlatPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
  const [flatSearch, setFlatSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ShortNoteItem | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Keep latest notesSearch in a ref so fetchNotes callbacks always see it
  // without needing to be recreated every time the search string changes.
  const notesSearchRef = useRef(notesSearch);
  useEffect(() => { notesSearchRef.current = notesSearch; }, [notesSearch]);

  const flatSearchRef = useRef(flatSearch);
  useEffect(() => { flatSearchRef.current = flatSearch; }, [flatSearch]);

  // ---------- Columns ----------
  const getSelectionColumn = (data: ShortNoteItem[]) => ({
    key: "select",
    header: (
      <Checkbox
        checked={data.length > 0 && selectedIds.length === data.length}
        onCheckedChange={(checked) => {
          if (checked) {
            setSelectedIds(data.map((n) => n.id));
          } else {
            setSelectedIds([]);
          }
        }}
      />
    ),
    render: (item: ShortNoteItem) => (
      <Checkbox
        checked={selectedIds.includes(item.id)}
        onCheckedChange={(checked) => {
          if (checked) {
            setSelectedIds((prev) => [...prev, item.id]);
          } else {
            setSelectedIds((prev) => prev.filter((id) => id !== item.id));
          }
        }}
      />
    ),
  });

  const noteColumns: Column<ShortNoteItem>[] = [
    getSelectionColumn(notes),
    {
      key: "title",
      header: "Title",
      render: (item) => (
        <button
          className="flex flex-col text-left hover:text-amber-600 transition-colors"
          onClick={() => router.push(`/admin/short-notes/${item.id}`)}
        >
          <span className="font-semibold text-slate-900">{safeRender(item.title)}</span>
          {item.description && (
            <span className="text-xs text-slate-500 line-clamp-1 max-w-xs">{safeRender(item.description)}</span>
          )}
        </button>
      ),
    },
    {
      key: "chapter",
      header: "Chapter",
      render: (item) => <span className="text-sm text-slate-700">{item.chapter?.name || "-"}</span>,
    },
    {
      key: "level",
      header: "Level",
      render: (item) => (
        <Badge variant="outline" className={
          resolveNoteLevel(item) === "course" ? "bg-blue-50 text-blue-700 border-blue-200" :
          resolveNoteLevel(item) === "chapter" ? "bg-purple-50 text-purple-700 border-purple-200" :
          resolveNoteLevel(item) === "topic" ? "bg-amber-50 text-amber-700 border-amber-200" :
          "bg-emerald-50 text-emerald-700 border-emerald-200"
        }>
          <Layers className="h-3 w-3 mr-1" />
          {LEVEL_OPTIONS.find(o => o.value === resolveNoteLevel(item))?.label || resolveNoteLevel(item)}
        </Badge>
      ),
    },
    {
      key: "is_active",
      header: "Availability",
      render: (item) => (
        item.is_active === false
          ? <Badge variant="outline" className="text-slate-500">Inactive</Badge>
          : <Badge variant="default" className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">Active</Badge>
      ),
    },
    {
      key: "created_at",
      header: "Created",
      render: (item) => (
        <span className="text-xs text-slate-500">
          {item.created_at ? new Date(item.created_at).toLocaleDateString(undefined, {
            year: 'numeric', month: 'short', day: 'numeric'
          }) : "-"}
        </span>
      ),
    },
  ];

  const deptColumns: Column<Department>[] = [
    {
      key: "name",
      header: "Department Name",
      render: (item) => <span className="font-semibold text-slate-900">{safeRender(item.name)}</span>,
    },
    {
      key: "notes_count",
      header: "Short Notes",
      render: (item) => (
        <Badge variant="secondary">
          {(deptCounts[item.id] ?? 0)}
        </Badge>
      ),
    },
  ];

  const courseColumns: Column<Course>[] = [
    {
      key: "code",
      header: "Code",
      render: (item) => <span className="font-mono text-xs text-slate-500">{safeRender(item.code || "-")}</span>,
    },
    {
      key: "name",
      header: "Course Name",
      render: (item) => <span className="font-semibold text-slate-900">{safeRender(item.name)}</span>,
    },
    {
      key: "notes_count",
      header: "Short Notes",
      render: (item) => (
        <Badge variant="secondary">
          {(courseCounts[item.id] ?? 0)}
        </Badge>
      ),
    },
  ];

  const flatColumns: Column<ShortNoteItem>[] = [
    getSelectionColumn(flatNotes),
    ...noteColumns.slice(1, 2),
    {
      key: "department",
      header: "Department",
      render: (item) => (
        <div className="flex items-center gap-1.5">
          <GraduationCap className="h-3.5 w-3.5 text-slate-400" />
          <span className="text-sm text-slate-700">{item.department?.name || "-"}</span>
        </div>
      ),
    },
    {
      key: "course",
      header: "Course",
      render: (item) => (
        <div className="flex items-center gap-1.5">
          <BookOpen className="h-3.5 w-3.5 text-slate-400" />
          <span className="text-sm text-slate-700">{item.course?.name || "-"}</span>
        </div>
      ),
    },
    ...noteColumns.slice(2),
  ];

  // ---------- Level 1: departments ----------
  const fetchDepartments = useCallback(async (page = 1) => {
    setLoading(true);
    setError(null);
    try {
      // 1. Fetch departments paginated (5 per page)
      const res = await departmentApi.getPaginated(page, 5);
      const deps = extractArray(res);
      setDepartments(deps);

      // Pagination — handle all API response shapes
      const pg = parsePagination(res, page, 5);
      setDeptPagination(pg);

      // 2. Count every note per department. A single large page silently
      // truncated counts once a department exceeded the API page-size limit.
      const counts: Record<number, number> = {};
      let notesPage = 1;
      let notesTotalPages = 1;
      do {
        const allNotes = await shortNoteApi.getPaginated({ page: notesPage, per_page: 100 });
        for (const note of extractArray(allNotes)) {
          if (note.department_id) {
            counts[note.department_id] = (counts[note.department_id] ?? 0) + 1;
          }
        }
        notesTotalPages = parsePagination(allNotes, notesPage, 100).totalPages;
        notesPage += 1;
      } while (notesPage <= notesTotalPages);
      setDeptCounts(counts);
    } catch (err: any) {
      setError(err?.message || "Failed to load departments");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDepartments();
  }, [fetchDepartments]);

  // ---------- Level 2: courses of a department (+ note counts) ----------
  const openDepartment = useCallback(
    async (dept: Department) => {
      setSelectedDept(dept);
      setSelectedCourse(null);
      setGeneralBucket(false);
      setCourses([]);
      setCourseCounts({});
      setGeneralCount(0);
      try {
        const [res, resGeneral] = await Promise.all([
          courseApi.getAll({ department_id: dept.id, per_page: 200 }),
          shortNoteApi.getPaginated({ department_id: dept.id, without_course: true, per_page: 1 }),
        ]);
        const list = extractArray(res);
        setCourses(list);
        // extractTotal handles nested, Laravel standard, and flat shapes
        setGeneralCount(extractTotal(resGeneral));

        // Note counts per course: sweep this department's notes once
        const counts: Record<number, number> = {};
        let pg = 1;
        let totalPages = 1;
        do {
          const resN = await shortNoteApi.getPaginated({ department_id: dept.id, page: pg, per_page: 100 });
          const rows = extractArray(resN);
          for (const r of rows) {
            if (r.course_id) counts[r.course_id] = (counts[r.course_id] ?? 0) + 1;
          }
          const paginationN = parsePagination(resN, pg, 100);
          totalPages = paginationN.totalPages;
          pg++;
        } while (pg <= totalPages);
        setCourseCounts(counts);
      } catch (err: any) {
        toast.error(err?.message || "Failed to load courses");
      }
    },
    []
  );

  // ---------- Level 3: notes of a course (or the general bucket) ----------
  // Use refs so we always read the latest values inside the callback without
  // needing to recreate it (which would break onPageChange closure in the table).
  const selectedDeptRef = useRef(selectedDept);
  const selectedCourseRef = useRef(selectedCourse);
  const generalBucketRef = useRef(generalBucket);
  useEffect(() => { selectedDeptRef.current = selectedDept; }, [selectedDept]);
  useEffect(() => { selectedCourseRef.current = selectedCourse; }, [selectedCourse]);
  useEffect(() => { generalBucketRef.current = generalBucket; }, [generalBucket]);

  const fetchNotes = useCallback(async (page = 1, search?: string) => {
    const dept = selectedDeptRef.current;
    const course = selectedCourseRef.current;
    const searchQuery = search !== undefined ? search : notesSearchRef.current;
    if (!dept) return;
    setNotesLoading(true);
    try {
      const res = await shortNoteApi.getPaginated({
        course_id: course?.id,
        without_course: course ? undefined : true,
        department_id: dept.id,
        page,
        per_page: 10,
        search: searchQuery || undefined,
      });
      setNotes(extractArray(res));
      setNotesPagination(parsePagination(res, page, 10));
    } catch (err: any) {
      toast.error(err?.message || "Failed to load short notes");
    } finally {
      setNotesLoading(false);
    }
  }, []); // stable — reads all values from refs

  useEffect(() => {
    if (selectedDept && (selectedCourse || generalBucket)) fetchNotes(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCourse, generalBucket]);

  // ---------- Flat list view ----------
  const fetchFlat = useCallback(async (page = 1, search?: string) => {
    const searchQuery = search !== undefined ? search : flatSearchRef.current;
    setFlatLoading(true);
    try {
      const res = await shortNoteApi.getPaginated({ page, per_page: 10, search: searchQuery || undefined });
      setFlatNotes(extractArray(res));
      setFlatPagination(parsePagination(res, page, 10));
    } catch (err: any) {
      toast.error(err?.message || "Failed to load short notes");
    } finally {
      setFlatLoading(false);
    }
  }, []); // stable — reads search from ref

  useEffect(() => {
    if (viewMode === "list") fetchFlat(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode]);

  // Global search from the page header — searches all notes via the list view.
  const handleGlobalSearch = (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = globalSearch.trim();
    setFlatSearch(q);
    if (viewMode !== "list") setViewMode("list");
    else fetchFlat(1, q);
  };

  // ---------- Delete ----------
  const handleDelete = async () => {
    if (!selectedItem) return;
    try {
      setIsSubmitting(true);
      await shortNoteApi.delete(selectedItem.id);
      toast.success("Short note deleted successfully");
      setIsDeleteOpen(false);
      setSelectedItem(null);
      setSelectedIds(prev => prev.filter(id => id !== selectedItem.id));
      // Refresh whatever view we're in
      if (viewMode === "browse" && (selectedCourseRef.current || generalBucketRef.current)) fetchNotes(notesPagination.page);
      else if (viewMode === "browse") {
        setSelectedCourse(null);
        if (selectedDeptRef.current) openDepartment(selectedDeptRef.current);
        else fetchDepartments();
      } else fetchFlat(flatPagination.page);
    } catch (error: any) {
      if (error.status === 403) toast.error("Delete failed: You don't have permission.");
      else if (error.status === 409) toast.error("Delete failed: Resource in use.");
      else toast.error(error.message || "Failed to delete short note");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBulkDelete = async () => {
    try {
      setIsSubmitting(true);
      await Promise.all(selectedIds.map(id => shortNoteApi.delete(id)));
      toast.success(`${selectedIds.length} short notes deleted successfully`);
      setSelectedIds([]);
      // Refresh whatever view we're in
      if (viewMode === "browse" && (selectedCourseRef.current || generalBucketRef.current)) fetchNotes(notesPagination.page);
      else if (viewMode === "browse") {
        setSelectedCourse(null);
        if (selectedDeptRef.current) openDepartment(selectedDeptRef.current);
        else fetchDepartments();
      } else fetchFlat(flatPagination.page);
    } catch (error: any) {
      toast.error(error.message || "Failed to delete short notes");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Departments sorted: those with notes first
  const sortedDepartments = useMemo(() => {
    return [...departments].sort((a, b) => (deptCounts[b.id] ?? 0) - (deptCounts[a.id] ?? 0) || a.name.localeCompare(b.name));
  }, [departments, deptCounts]);

  const departmentsWithNotes = sortedDepartments.filter((d) => (deptCounts[d.id] ?? 0) > 0);
  const departmentsWithoutNotes = sortedDepartments.filter((d) => (deptCounts[d.id] ?? 0) === 0);

  const coursesWithNotes = courses.filter((c) => (courseCounts[c.id] ?? 0) > 0);
  const coursesWithoutNotes = courses.filter((c) => (courseCounts[c.id] ?? 0) === 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-[#E0E1DA] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#D99A1E]">Study management</p>
          <h1 className="mt-1 flex items-center gap-2.5 font-display text-[30px] font-semibold leading-none tracking-[-0.03em] text-[#1B1A22]">
            Short Notes
          </h1>
          <p className="mt-2 text-sm text-[#6E6D78]">Browse by department and course, or manage every note in one list.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-[#D9DBD2] bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("browse")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === "browse" ? "bg-[#14122B] text-white" : "text-[#6E6D78] hover:text-[#1B1A22]"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Browse
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === "list" ? "bg-[#14122B] text-white" : "text-[#6E6D78] hover:text-[#1B1A22]"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              All notes
            </button>
          </div>
          <Button
            onClick={() => router.push("/admin/short-notes/create")}
            className="bg-[#594fb6] hover:bg-[#4a41a0] text-white font-medium"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            New short note
          </Button>
        </div>
      </div>

      {/* Global search */}
      <form onSubmit={handleGlobalSearch} className="flex w-full items-center gap-2 sm:max-w-md">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A99A3]" />
          <Input
            type="search"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            placeholder="Search all short notes..."
            className="bg-white pl-10"
          />
        </div>
        <Button type="submit" variant="outline" className="bg-white">
          Search
        </Button>
      </form>

      {viewMode === "browse" ? (
        <div className="space-y-6">
          {/* Breadcrumb */}
          <div className="flex items-center gap-1.5 text-sm flex-wrap">
            <button
              className="font-medium text-slate-500 hover:text-amber-600 transition-colors"
              onClick={() => { setSelectedDept(null); setSelectedCourse(null); setGeneralBucket(false); }}
            >
              Departments
            </button>
            {selectedDept && (
              <>
                <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
                <button
                  className="font-medium text-slate-500 hover:text-amber-600 transition-colors"
                  onClick={() => { setSelectedCourse(null); setGeneralBucket(false); }}
                >
                  {selectedDept.name}
                </button>
              </>
            )}
            {selectedDept && (selectedCourse || generalBucket) && (
              <>
                <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
                <span className="font-semibold text-slate-900">
                  {selectedCourse ? selectedCourse.name : "General (no course)"}
                </span>
              </>
            )}
          </div>

          {/* LEVEL 1 — Departments */}
          {!selectedDept && (
             <AdminDataTable<Department>
                title="Departments"
                data={departments}
                columns={deptColumns}
                loading={loading}
                error={error}
                pagination={deptPagination}
                onPageChange={(p) => fetchDepartments(p)}
                onView={(item) => openDepartment(item)}
                emptyMessage="No departments found."
              />
          )}

          {/* LEVEL 2 — Courses */}
          {selectedDept && !selectedCourse && !generalBucket && (
            <div className="space-y-4">
              {/* General bucket button */}
              {generalCount > 0 && (
                <button
                  onClick={() => setGeneralBucket(true)}
                  className="group w-full text-left rounded-xl border border-amber-200 bg-amber-50/50 p-4 hover:border-amber-300 hover:shadow-md transition-all mb-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
                        <Bookmark className="h-5 w-5 text-amber-600" />
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900">General (no course)</p>
                        <p className="text-xs text-slate-500">
                          {generalCount} short note{generalCount === 1 ? "" : "s"}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-amber-400 group-hover:text-amber-500 shrink-0" />
                  </div>
                </button>
              )}

              <AdminDataTable<Course>
                title={`${selectedDept.name} — Courses`}
                data={courses}
                columns={courseColumns}
                loading={loading}
                onView={(item) => setSelectedCourse(item)}
                emptyMessage="No courses in this department."
              />
            </div>
          )}

          {/* LEVEL 3 — Notes of the selected course (or general bucket) */}
          {selectedDept && (selectedCourse || generalBucket) && (
            <div className="space-y-4">
              {selectedIds.length > 0 && (
                <div className="flex justify-end">
                  <Button variant="destructive" onClick={handleBulkDelete} disabled={isSubmitting}>
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete Selected ({selectedIds.length})
                  </Button>
                </div>
              )}
              <AdminDataTable<ShortNoteItem>
                title={selectedCourse ? `${selectedCourse.name} — Short Notes` : "General (no course) — Short Notes"}
                data={notes}
                columns={noteColumns}
                loading={notesLoading}
                pagination={notesPagination}
                onPageChange={(p) => fetchNotes(p)}
                onSearch={(q) => { setNotesSearch(q); fetchNotes(1, q); }}
                searchPlaceholder="Search notes in this course..."
                onEdit={(item) => router.push(`/admin/short-notes/${item.id}/edit`)}
                onDelete={(item) => { setSelectedItem(item); setIsDeleteOpen(true); }}
                emptyMessage="No short notes for this course yet."
              />
            </div>
          )}
        </div>
      ) : (
        /* FLAT LIST VIEW */
        <div className="space-y-4">
          {selectedIds.length > 0 && (
            <div className="flex justify-end">
              <Button variant="destructive" onClick={handleBulkDelete} disabled={isSubmitting}>
                <Trash2 className="h-4 w-4 mr-2" />
                Delete Selected ({selectedIds.length})
              </Button>
            </div>
          )}
          <AdminDataTable<ShortNoteItem>
            title="All Short Notes"
            data={flatNotes}
            columns={flatColumns}
            loading={flatLoading}
            pagination={flatPagination}
            onPageChange={(p) => fetchFlat(p)}
            onRetry={() => fetchFlat(1)}
            onSearch={(q) => { setFlatSearch(q); setGlobalSearch(q); fetchFlat(1, q); }}
            searchValue={flatSearch}
            searchPlaceholder="Search title or description..."
            onEdit={(item) => router.push(`/admin/short-notes/${item.id}/edit`)}
            onDelete={(item) => { setSelectedItem(item); setIsDeleteOpen(true); }}
            emptyMessage="No short notes found. Create one to get started."
          />
        </div>
      )}

      {/* Delete dialog (shared) */}
      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-destructive flex items-center gap-2">
              <Trash2 className="h-5 w-5" />
              Delete Short Note
            </DialogTitle>
            <DialogDescription className="pt-2">
              Are you sure you want to delete <strong>{safeRender(selectedItem?.title)}</strong>?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isSubmitting}>
              {isSubmitting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
