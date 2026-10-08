"use client";

import { Checkbox } from "@/components/ui/checkbox";
import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Button } from "@/components/ui/button";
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
import { ChevronLeft, ChevronRight, Layers, List, LayoutGrid, Bookmark, Plus, Trash2, GraduationCap, BookOpen } from "lucide-react";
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
  level: "course" | "chapter" | "topic" | "sub_topic";
  status: "published" | "draft" | "archived";
  audience?: string;
  created_at: string;
  updated_at: string;
  department?: { id: number; name: string };
  course?: { id: number; name: string };
  chapter?: { id: number; name: string };
  topic?: { id: number; topic_name?: string; name?: string };
  subTopic?: { id: number; name: string };
}

const extractArray = (res: any) => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (res.data && Array.isArray(res.data)) return res.data;
  if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
  return [];
};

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
            setSelectedIds([...selectedIds, item.id]);
          } else {
            setSelectedIds(selectedIds.filter((id) => id !== item.id));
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
          item.level === "course" ? "bg-blue-50 text-blue-700 border-blue-200" :
          item.level === "chapter" ? "bg-purple-50 text-purple-700 border-purple-200" :
          item.level === "topic" ? "bg-amber-50 text-amber-700 border-amber-200" :
          "bg-emerald-50 text-emerald-700 border-emerald-200"
        }>
          <Layers className="h-3 w-3 mr-1" />
          {LEVEL_OPTIONS.find(o => o.value === item.level)?.label || item.level}
        </Badge>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (item) => (
        item.status === "published"
          ? <Badge variant="default" className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">Published</Badge>
          : item.status === "draft"
          ? <Badge variant="secondary">Draft</Badge>
          : <Badge variant="outline" className="text-slate-500">Archived</Badge>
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

  const fetchDepartments = useCallback(async (page = 1) => {
    setLoading(true);
    setError(null);
    try {
       // 1. Fetch departments paginated (5 per page)
       const res = await departmentApi.getPaginated(page, 5);
       const deps = extractArray(res);
       setDepartments(deps);
 
        // Pagination setup for departments
        const p = res;
        setDeptPagination({
          page: p.current_page ?? page,
          limit: 5,
          total: p.total ?? 0,
          totalPages: p.last_page ?? Math.ceil((p.total ?? 0) / 5),
        });



      // 2. Count notes per department (as before)
      const counts: Record<number, number> = {};
      // ... (rest of the counting logic)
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
        setGeneralCount(resGeneral?.meta?.pagination?.total ?? 0);

        // Note counts per course: sweep this department's notes once
        const counts: Record<number, number> = {};
        let page = 1;
        let totalPages = 1;
        do {
          const resN = await shortNoteApi.getPaginated({ department_id: dept.id, page, per_page: 100 });
          const rows = extractArray(resN);
          for (const r of rows) {
            if (r.course_id) counts[r.course_id] = (counts[r.course_id] ?? 0) + 1;
          }
          totalPages = resN?.meta?.pagination?.last_page ?? resN?.last_page ?? 1;
          page++;
        } while (page <= totalPages && page <= 10);
        setCourseCounts(counts);
      } catch (err: any) {
        toast.error(err?.message || "Failed to load courses");
      }
    },
    []
  );

  // ---------- Level 3: notes of a course (or the general bucket) ----------
  const fetchNotes = useCallback(
    async (page = 1, search = notesSearch) => {
      console.log("[DEBUG] fetchNotes called with page:", page);
      if (!selectedDept) return;
      setNotesLoading(true);
      try {
        const res = await shortNoteApi.getPaginated({
          course_id: selectedCourse?.id,
          without_course: !selectedCourse,
          department_id: selectedDept.id,
          page,
          per_page: 10,
          search: search || undefined,
        });
        console.log("[DEBUG] Notes API response:", res);
        setNotes(extractArray(res));
        const p = res?.meta?.pagination ?? res;
        setNotesPagination({
          page: p.current_page ?? page,
          limit: p.per_page ?? 10,
          total: p.total ?? 0,
          totalPages: p.total_pages ?? p.last_page ?? Math.ceil((p.total ?? 0) / 10),
        });
      } catch (err: any) {
        toast.error(err?.message || "Failed to load short notes");
      } finally {
        setNotesLoading(false);
      }
    },
    [selectedCourse, selectedDept, notesSearch]
  );

  useEffect(() => {
    if (selectedDept && (selectedCourse || generalBucket)) fetchNotes(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCourse, generalBucket]);

  // ---------- Flat list view ----------
  const fetchFlat = useCallback(async (page = 1, search = flatSearch) => {
    setFlatLoading(true);
    try {
      const res = await shortNoteApi.getPaginated({ page, per_page: 10, search: search || undefined });
      console.log("[DEBUG] Flat Notes API response:", res);
      setFlatNotes(extractArray(res));
      const p = res?.meta?.pagination ?? res;
       setFlatPagination({
          page: p.current_page ?? page,
          limit: p.per_page ?? 10,
          total: p.total ?? 0,
          totalPages: p.total_pages ?? p.last_page ?? Math.ceil((p.total ?? 0) / 10),
        });

    } catch (err: any) {
      toast.error(err?.message || "Failed to load short notes");
    } finally {
      setFlatLoading(false);
    }
  }, [flatSearch]);

  useEffect(() => {
    if (viewMode === "list") fetchFlat(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode]);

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
      if (viewMode === "browse" && (selectedCourse || generalBucket)) fetchNotes(notesPagination.page);
      else if (viewMode === "browse") {
        setSelectedCourse(null);
        if (selectedDept) openDepartment(selectedDept);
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
      if (viewMode === "browse" && (selectedCourse || generalBucket)) fetchNotes(notesPagination.page);
      else if (viewMode === "browse") {
        setSelectedCourse(null);
        if (selectedDept) openDepartment(selectedDept);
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Bookmark className="h-6 w-6 text-amber-500" />
            Short Notes
          </h1>
          <p className="text-slate-500">Browse by department and course, or manage all notes in a flat list.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-slate-200 overflow-hidden">
            <Button
              variant={viewMode === "browse" ? "default" : "ghost"}
              size="sm"
              onClick={() => setViewMode("browse")}
              className="rounded-none border-0"
            >
              <LayoutGrid className="h-4 w-4 mr-1.5" />
              Browse
            </Button>
            <Button
              variant={viewMode === "list" ? "default" : "ghost"}
              size="sm"
              onClick={() => setViewMode("list")}
              className="rounded-none border-0"
            >
              <List className="h-4 w-4 mr-1.5" />
              All Notes
            </Button>
          </div>
          <Button
            onClick={() => router.push("/admin/short-notes/create")}
            className="bg-amber-500 hover:bg-amber-600 text-white font-semibold shadow-md shadow-amber-500/10"
          >
            <Plus className="w-4 h-4 mr-2" />
            Create Short Note
          </Button>
        </div>
      </div>

      {viewMode === "browse" ? (
        <div className="space-y-6">
          {/* Breadcrumb */}
          <div className="flex items-center gap-1.5 text-sm flex-wrap">
            <button
              className="font-medium text-slate-500 hover:text-amber-600 transition-colors"
              onClick={() => { setSelectedDept(null); setSelectedCourse(null); }}
            >
              Departments
            </button>
            {selectedDept && (
              <>
                <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
                <button
                  className="font-medium text-slate-500 hover:text-amber-600 transition-colors"
                  onClick={() => setSelectedCourse(null)}
                >
                  {selectedDept.name}
                </button>
              </>
            )}
            {selectedDept && selectedCourse && (
              <>
                <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
                <span className="font-semibold text-slate-900">{selectedCourse.name}</span>
              </>
            )}
          </div>

      {/* LEVEL 1 — Departments */}
          {!selectedDept && (
            loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Card key={i} className="p-5 animate-pulse bg-slate-100 border-slate-200 h-20" />
                ))}
              </div>
            ) : error ? (
              <Card className="p-8 text-center text-slate-600">{error}</Card>
            ) : (
              <div className="space-y-6">
                {departmentsWithNotes.length > 0 && (
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
                      With short notes
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {departmentsWithNotes.map((dept) => (
                        <button
                          key={dept.id}
                          onClick={() => openDepartment(dept)}
                          className="group text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-amber-300 hover:shadow-md transition-all"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="h-10 w-10 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
                                <GraduationCap className="h-5 w-5 text-amber-600" />
                              </div>
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-900 truncate">{dept.name}</p>
                                <p className="text-xs text-slate-500">
                                  {(deptCounts[dept.id] ?? 0)} short note{(deptCounts[dept.id] ?? 0) === 1 ? "" : "s"}
                                </p>
                              </div>
                            </div>
                            <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-amber-500 shrink-0" />
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {departmentsWithoutNotes.length > 0 && (
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
                      No short notes yet
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {departmentsWithoutNotes.map((dept) => (
                        <button
                          key={dept.id}
                          onClick={() => openDepartment(dept)}
                          className="group text-left rounded-xl border border-slate-100 bg-slate-50/60 p-4 hover:border-slate-300 transition-all"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="h-10 w-10 rounded-xl bg-slate-100 flex items-center justify-center shrink-0">
                                <GraduationCap className="h-5 w-5 text-slate-400" />
                              </div>
                              <div className="min-w-0">
                                <p className="font-medium text-slate-600 truncate">{dept.name}</p>
                                <p className="text-xs text-slate-400">0 short notes</p>
                              </div>
                            </div>
                            <ChevronRight className="h-4 w-4 text-slate-300 shrink-0" />
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                
                {/* Pagination for Departments */}
                <div className="flex items-center justify-center gap-2 mt-6">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => fetchDepartments(deptPagination.page - 1)}
                    disabled={deptPagination.page <= 1}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="text-sm text-slate-600">
                    Page {deptPagination.page} of {deptPagination.totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => fetchDepartments(deptPagination.page + 1)}
                    disabled={deptPagination.page >= deptPagination.totalPages}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )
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
            onSearch={(q) => { setFlatSearch(q); fetchFlat(1, q); }}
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
