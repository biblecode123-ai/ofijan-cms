"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import {
  Layers,
  Plus,
  Pencil,
  Trash2,
  ChevronRight,
  ChevronDown,
  BarChart3,
  BookOpen,
  Target,
  ArrowLeft,
  ArrowUpDown,
  FileText,
  FolderTree,
  GraduationCap,
  RefreshCw,
  Library,
  CircleDot,
  Sigma,
  LayoutDashboard,
  Search,
  Building2,
  Filter,
  X,
  CalendarDays,
  AlignLeft,
  Tags,
  Archive,
} from "lucide-react";
import {
  blueprintApi,
  departmentApi,
  courseApi,
  collegeApi,
  type Department,
  type Blueprint,
  type BlueprintTheme,
  type BlueprintCourse,
  type BlueprintCoverage,
  type College,
} from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { cn } from "@/lib/utils";
import { SectionHeader } from "@/components/admin/section-header";
import { StatPill } from "@/components/admin/stat-pill";
import { WeightBar } from "@/components/admin/weight-bar";
import { DomainBadge } from "@/components/admin/domain-badge";



// ─── Colors ──────────────────────────────────────────────
const CHART_COLORS = ["#6366F1", "#10B981", "#F59E0B", "#8B5CF6", "#EC4899", "#06B6D4", "#84CC16", "#F97316"];

// ─── Skeleton sub-components ─────────────────────────────
function SkeletonRow({ cells }: { cells: number[] }) {
  return (
    <tr className="border-b border-stone-200/70">
      {cells.map((w, i) => (
        <td key={i} className="px-4 py-3">
          <Skeleton className={`h-4 ${w > 0 ? `w-${w}` : 'w-full'} rounded`} style={w <= 0 ? { width: '100%' } : { width: `${w}px` }} />
        </td>
      ))}
    </tr>
  );
}

function SkeletonCourseTable() {
  return (
    <div className="border border-stone-200 rounded-xl overflow-hidden shadow-sm mb-4">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-stone-100/60/80">
            {['Course Name', 'Cr.Hr', 'Weight', 'Total', 'Cog', 'Att', 'Psy', 'Actions'].map((h, i) => (
              <th key={i} className="px-3 py-3"><Skeleton className="h-3 w-12 rounded" /></th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-200">
          {Array.from({ length: 3 }).map((_, i) => (
            <tr key={i} className="hover:bg-stone-100/60/70">
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-7 w-7 rounded-lg shrink-0" />
                  <div className="space-y-1.5 min-w-0">
                    <Skeleton className="h-4 w-36 rounded" />
                    <Skeleton className="h-3 w-24 rounded" />
                  </div>
                </div>
              </td>
              <td className="text-center px-3 py-3"><Skeleton className="h-4 w-6 mx-auto rounded" /></td>
              <td className="text-center px-3 py-3"><Skeleton className="h-4 w-10 mx-auto rounded" /></td>
              <td className="text-center px-3 py-3"><Skeleton className="h-4 w-6 mx-auto rounded" /></td>
              <td className="text-center px-3 py-3"><Skeleton className="h-5 w-8 mx-auto rounded-full" /></td>
              <td className="text-center px-3 py-3"><Skeleton className="h-5 w-8 mx-auto rounded-full" /></td>
              <td className="text-center px-3 py-3"><Skeleton className="h-5 w-8 mx-auto rounded-full" /></td>
              <td className="text-center px-3 py-3"><Skeleton className="h-6 w-16 mx-auto rounded" /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SkeletonThemeItem() {
  return (
    <div className="border-b border-stone-200/70">
      {/* Theme header */}
      <div className="flex items-center justify-between px-6 py-3">
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-7 w-7 rounded-lg" />
          <Skeleton className="h-4 w-24 rounded" />
          <Skeleton className="h-5 w-10 rounded-full" />
        </div>
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-4 w-12 rounded" />
          <Skeleton className="h-4 w-14 rounded" />
          <div className="flex items-center gap-1">
            <Skeleton className="h-5 w-10 rounded-full" />
            <Skeleton className="h-5 w-10 rounded-full" />
            <Skeleton className="h-5 w-10 rounded-full" />
          </div>
          <div className="flex items-center gap-0.5">
            <Skeleton className="h-6 w-6 rounded" />
            <Skeleton className="h-6 w-6 rounded" />
          </div>
        </div>
      </div>
      {/* Courses (expanded) */}
      <div className="px-6 pb-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-4 rounded" />
            <Skeleton className="h-3 w-16 rounded" />
            <Skeleton className="h-4 w-6 rounded-full" />
          </div>
          <Skeleton className="h-7 w-24 rounded-lg" />
        </div>
        <SkeletonCourseTable />
      </div>
    </div>
  );
}

function SkeletonBlueprintCard() {
  return (
    <div className="overflow-hidden border-2 border-stone-200/70 rounded-xl shadow-sm animate-pulse">
      {/* Blueprint header */}
      <div className="flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-3 min-w-0">
          <Skeleton className="h-8 w-8 rounded-xl shrink-0" />
          <Skeleton className="h-5 w-5 shrink-0 rounded" />
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-32 rounded" />
              <Skeleton className="h-4 w-20 rounded-full" />
            </div>
            <Skeleton className="h-3 w-48 rounded" />
          </div>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-5 w-16 rounded-full" />
          <div className="flex items-center gap-1">
            <Skeleton className="h-2 w-2 rounded-full" />
            <Skeleton className="h-2 w-2 rounded-full" />
            <Skeleton className="h-2 w-2 rounded-full" />
          </div>
          <div className="flex items-center gap-0.5 ml-1">
            <Skeleton className="h-7 w-7 rounded-lg" />
            <Skeleton className="h-7 w-7 rounded-lg" />
          </div>
        </div>
      </div>

      {/* Expanded content area */}
      <div className="border-t border-stone-200/70">
        {/* Search bar */}
        <div className="px-6 py-3 border-b border-stone-200/70">
          <Skeleton className="h-9 w-full rounded-xl" />
        </div>

        {/* Theme list header */}
        <div className="px-6 py-3 bg-stone-100/60/80 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-4 rounded" />
            <Skeleton className="h-4 w-16 rounded" />
            <Skeleton className="h-4 w-5 rounded-full" />
          </div>
          <Skeleton className="h-8 w-24 rounded-lg" />
        </div>

        {/* Weight distribution bars */}
        <div className="px-6 py-4 border-b border-stone-200/70 bg-white">
          <div className="flex items-center justify-between mb-2.5">
            <Skeleton className="h-3 w-48 rounded" />
            <Skeleton className="h-4 w-20 rounded-full" />
          </div>
          <div className="space-y-2">
            {[70, 45, 85].map((w, i) => (
              <div key={i} className="flex items-center gap-2">
                <Skeleton className="h-3 w-20 rounded shrink-0" />
                <Skeleton className={`h-4 rounded-full`} style={{ width: `${w}%` }} />
                <Skeleton className="h-3 w-8 rounded shrink-0" />
              </div>
            ))}
          </div>
        </div>

        {/* Theme items */}
        <SkeletonThemeItem />
        <SkeletonThemeItem />

        {/* Grand total footer */}
        <div className="px-6 py-3.5 bg-gradient-to-r from-indigo-50/80 to-transparent border-t border-stone-200/70">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Skeleton className="h-4 w-4 rounded" />
              <Skeleton className="h-4 w-28 rounded" />
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <Skeleton className="h-5 w-24 rounded-full" />
              <Skeleton className="h-5 w-16 rounded-full" />
              <Skeleton className="h-5 w-14 rounded-full" />
              <Skeleton className="h-5 w-14 rounded-full" />
              <Skeleton className="h-5 w-14 rounded-full" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Loading Skeleton ────────────────────────────────────
function BlueprintsSkeleton() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 2 }).map((_, i) => (
        <SkeletonBlueprintCard key={i} />
      ))}
    </div>
  );
}

// ─── Empty State ─────────────────────────────────────────
function EmptyState({ icon: Icon, title, description, action }: {
  icon: any; title: string; description: string; action?: React.ReactNode;
}) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-16 gap-4">
        <div className="p-4 rounded-2xl bg-stone-200/60">
          <Icon className="h-10 w-10 text-[#A8A29E]" />
        </div>
        <div className="text-center max-w-sm">
          <p className="text-census-ink font-bold text-lg">{title}</p>
          <p className="text-[#78716C] text-sm mt-1">{description}</p>
        </div>
        {action}
      </CardContent>
    </Card>
  );
}

// ════════════════════════════════════════════════════════════
// PAGE COMPONENT
// ════════════════════════════════════════════════════════════
export default function AdminBlueprintsPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedDeptId, setSelectedDeptId] = useState<number | null>(null);
  const [deptLoading, setDeptLoading] = useState(false);
  const [deptTotal, setDeptTotal] = useState(0);
  const [deptSearch, setDeptSearch] = useState("");
  const [colleges, setColleges] = useState<College[]>([]);
  const [collegeFilter, setCollegeFilter] = useState<number | null>(null);
  const [expandedDeptId, setExpandedDeptId] = useState<number | null>(null);
  const [deptPage, setDeptPage] = useState(1);
  const [showDeleted, setShowDeleted] = useState(false);
  const [sortField, setSortField] = useState<'name' | 'college' | 'created_at' | 'blueprint' | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const PER_PAGE = 15;

  // Toggle sort on a column — reset to asc if clicking a new column, toggle direction if same
  const toggleSort = useCallback((field: 'name' | 'college' | 'created_at' | 'blueprint') => {
    setSortField((prev) => {
      if (prev === field) {
        setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
        return field;
      }
      setSortDir('asc');
      return field;
    });
    setDeptPage(1);
  }, []);
  const [deptCourseCounts, setDeptCourseCounts] = useState<Record<number, number>>({});
  const [deptCountsLoading, setDeptCountsLoading] = useState<Record<number, boolean>>({});
  const [deptBlueprintCounts, setDeptBlueprintCounts] = useState<Record<number, number>>({});
  const [deptBlueprintLoading, setDeptBlueprintLoading] = useState<Record<number, boolean>>({});
  const bpCountsRef = useRef<Map<number, number>>(new Map());
  const [blueprints, setBlueprints] = useState<Blueprint[]>([]);
  const [loading, setLoading] = useState(false);
  const [expandedBlueprint, setExpandedBlueprint] = useState<number | null>(null);
  const [expandedTheme, setExpandedTheme] = useState<number | null>(null);

  // ── Dialog States ────────────────────────────────────────
  const [isCreateBpOpen, setIsCreateBpOpen] = useState(false);
  const [isEditBpOpen, setIsEditBpOpen] = useState(false);
  const [isDeleteBpOpen, setIsDeleteBpOpen] = useState(false);
  const [selectedBp, setSelectedBp] = useState<Blueprint | null>(null);
  const [isCreateThemeOpen, setIsCreateThemeOpen] = useState(false);
  const [isEditThemeOpen, setIsEditThemeOpen] = useState(false);
  const [isDeleteThemeOpen, setIsDeleteThemeOpen] = useState(false);
  const [selectedTheme, setSelectedTheme] = useState<BlueprintTheme | null>(null);
  const [isCreateCourseOpen, setIsCreateCourseOpen] = useState(false);
  const [isEditCourseOpen, setIsEditCourseOpen] = useState(false);
  const [isDeleteCourseOpen, setIsDeleteCourseOpen] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<BlueprintCourse | null>(null);
  const [isDistOpen, setIsDistOpen] = useState(false);
  const [isObjectivesOpen, setIsObjectivesOpen] = useState(false);

  // ── Form States ──────────────────────────────────────────
  const [bpForm, setBpForm] = useState({ academic_year_ec: "", published_date: "", compiled_by: "" });
  const [themeForm, setThemeForm] = useState({ name: "", theme_share_percentage: "" });
  const [courseForm, setCourseForm] = useState({ course_id: "", weight_percentage: "" });
  const [distForm, setDistForm] = useState({ cognitive_items: "", attitude_items: "", psychomotor_items: "" });
  const [objectivesForm, setObjectivesForm] = useState({ general_objective: "", specific_objectives: "" });
  const [structuredObjectives, setStructuredObjectives] = useState<{ content: string; outcome: string; share: number }[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [courseSearchQuery, setCourseSearchQuery] = useState("");
  const [courses, setCourses] = useState<{ id: number; name: string; code?: string }[]>([]);
  const [focusedBpIndex, setFocusedBpIndex] = useState<number | null>(null);
  const [focusedThemeIndex, setFocusedThemeIndex] = useState<number | null>(null);
  const bpRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const themeRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  // ── Load All Departments & Colleges ─────────────────────
  // Load how many blueprints each department has (used for sorting + stats).
  // Fetched lazily per-department with limited concurrency, deduped by ref.
  const loadBlueprintCounts = useCallback(async (depts: Department[]) => {
    const activeIds = depts.filter((d: any) => !d.deleted_at).map((d) => d.id);
    if (activeIds.length === 0) return;

    setDeptBlueprintLoading((prev) => {
      const next = { ...prev };
      activeIds.forEach((id) => { next[id] = true; });
      return next;
    });
    try {
      // One aggregate request replaces the previous per-department request fan-out.
      const response: any = await blueprintApi.departmentsWithBlueprints();
      const rows = Array.isArray(response) ? response : Array.isArray(response?.data) ? response.data : [];
      const counts = new Map<number, number>(
        rows.map((row: any) => [Number(row.id), Number(row.blueprints_count) || 0])
      );
      const nextCounts: Record<number, number> = {};
      for (const id of activeIds) {
        nextCounts[id] = counts.get(id) ?? 0;
        bpCountsRef.current.set(id, nextCounts[id]);
      }
      setDeptBlueprintCounts((prev) => ({ ...prev, ...nextCounts }));
    } catch (err: any) {
      toast.error(err?.message || "Failed to load blueprint counts");
    } finally {
      setDeptBlueprintLoading((prev) => {
        const next = { ...prev };
        activeIds.forEach((id) => { next[id] = false; });
        return next;
      });
    }
  }, []);

  const loadDepartments = useCallback(async () => {
    setDeptLoading(true);
    try {
      const items = await departmentApi.getAll();
      const arr = Array.isArray(items) ? items : [];
      setDepartments(arr);
      setDeptTotal(arr.length);
      loadBlueprintCounts(arr);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load departments");
    } finally {
      setDeptLoading(false);
    }
  }, [loadBlueprintCounts]);

  useEffect(() => { loadDepartments(); }, []);

  useEffect(() => {
    collegeApi.getAll().then((items) => {
      setColleges(Array.isArray(items) ? items : []);
    }).catch(() => {});
  }, []);

  // Check if a department is soft-deleted (Laravel soft-delete)
  const isDeleted = (dept: any): boolean => {
    return !!dept.deleted_at;
  };

  // Count deleted departments
  const deletedCount = useMemo(() => {
    return departments.filter((d) => isDeleted(d)).length;
  }, [departments]);

  // Blueprint coverage stats across active (non-deleted) departments
  const activeDepartments = useMemo(
    () => departments.filter((d) => !isDeleted(d)),
    [departments]
  );
  const activeDeptCount = activeDepartments.length;
  const deptsWithBlueprint = useMemo(
    () => activeDepartments.filter((d) => (deptBlueprintCounts[d.id] ?? 0) > 0).length,
    [activeDepartments, deptBlueprintCounts]
  );
  const deptsWithoutBlueprint = Math.max(0, activeDeptCount - deptsWithBlueprint);

  // Client-side search + college filter + soft-delete toggle
  const filteredDeps = useMemo(() => {
    let result = departments;
    // Filter out soft-deleted unless showDeleted is true
    if (!showDeleted) {
      result = result.filter((d) => !isDeleted(d));
    }
    const q = deptSearch.trim().toLowerCase();
    if (q) {
      result = result.filter((d: any) => d.name.toLowerCase().includes(q));
    }
    if (collegeFilter !== null) {
      result = result.filter((d: any) => Number(d.college_id) === collegeFilter);
    }
    return result;
  }, [departments, deptSearch, collegeFilter, showDeleted]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setDeptPage(1);
  }, [deptSearch, collegeFilter, showDeleted]);

  // Sort filtered results by the active sort field.
  // When no column sort is active, departments WITH blueprints come first,
  // then departments without (each group ordered alphabetically by name).
  const sortedDeps = useMemo(() => {
    if (!sortField) {
      const grouped = [...filteredDeps];
      grouped.sort((a, b) => {
        const ca = deptBlueprintCounts[a.id] ?? 0;
        const cb = deptBlueprintCounts[b.id] ?? 0;
        if ((ca > 0) !== (cb > 0)) return ca > 0 ? -1 : 1;
        return (a.name || '').localeCompare(b.name || '');
      });
      return grouped;
    }
    const sorted = [...filteredDeps];
    sorted.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'name':
          cmp = (a.name || '').localeCompare(b.name || '');
          break;
        case 'college':
          cmp = getCollegeName(a as Department).localeCompare(getCollegeName(b as Department));
          break;
        case 'blueprint': {
          const ca = deptBlueprintCounts[a.id] ?? 0;
          const cb = deptBlueprintCounts[b.id] ?? 0;
          cmp = ca - cb;
          break;
        }
        case 'created_at': {
          const da = a.created_at ? new Date(a.created_at).getTime() : 0;
          const db = b.created_at ? new Date(b.created_at).getTime() : 0;
          cmp = da - db;
          break;
        }
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return sorted;
  }, [filteredDeps, sortField, sortDir, colleges, deptBlueprintCounts]);

  // Paginate sorted results
  const totalPages = Math.max(1, Math.ceil(sortedDeps.length / PER_PAGE));
  const safePage = Math.min(deptPage, totalPages);
  const paginatedDeps = useMemo(() => {
    const start = (safePage - 1) * PER_PAGE;
    return sortedDeps.slice(start, start + PER_PAGE);
  }, [sortedDeps, safePage]);

  // Helper to get college name
  const getCollegeName = (dept: Department): string => {
    if (dept.college?.name) return dept.college.name;
    const coll = colleges.find((c) => c.id === Number(dept.college_id));
    return coll?.name ?? `College #${dept.college_id}`;
  };

  // Track which departments have had course count fetched
  const loadedCourseDeptsRef = useRef<Set<number>>(new Set());

  // When a department is expanded, load its course count
  useEffect(() => {
    if (expandedDeptId === null || loadedCourseDeptsRef.current.has(expandedDeptId)) return;
    // Backend already sent the count with the department list.
    const listed: any = (departments as any[]).find((d: any) => d.id === expandedDeptId);
    if (typeof listed?.courses_count === "number") return;
    loadedCourseDeptsRef.current.add(expandedDeptId);
    setDeptCountsLoading((prev) => ({ ...prev, [expandedDeptId]: true }));
    courseApi.getByDepartment(expandedDeptId)
      .then((res: any) => {
        const data = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : res?.data?.data;
        if (Array.isArray(data)) {
          setDeptCourseCounts((prev) => ({ ...prev, [expandedDeptId]: data.length }));
        }
      })
      .catch(() => {
        // Leave the count unknown ("—") rather than claiming zero courses.
        loadedCourseDeptsRef.current.delete(expandedDeptId);
      })
      .finally(() => setDeptCountsLoading((prev) => ({ ...prev, [expandedDeptId]: false })));
  }, [expandedDeptId, departments]);

  // Clear filters
  const clearFilters = () => {
    setDeptSearch("");
    setCollegeFilter(null);
    setShowDeleted(false);
    setDeptPage(1);
  };

  const loadBlueprints = useCallback(() => {
    if (!selectedDeptId) return;
    setLoading(true);
    blueprintApi.tree(selectedDeptId).then((res) => {
      const data = (res as any).data ?? res;
      setBlueprints(Array.isArray(data) ? data : []);
    }).catch((err: any) => toast.error(err?.message || "Failed to load blueprints"))
      .finally(() => setLoading(false));
  }, [selectedDeptId]);

  useEffect(() => { loadBlueprints(); }, [loadBlueprints]);

  useEffect(() => {
    if (selectedDeptId) {
      courseApi.getByDepartment(selectedDeptId).then((res: any) => {
        const data = res?.data ?? res;
        setCourses(Array.isArray(data) ? data : []);
      }).catch(() => {});
    }
  }, [selectedDeptId]);

  // ── Derived Stats ────────────────────────────────────────
  const totalStats = useMemo(() => {
    let themes = 0, courses = 0, items = 0;
    blueprints.forEach(bp => {
      const bpThemes = bp.themes || [];
      themes += bpThemes.length;
      bpThemes.forEach(t => {
        const tCourses = t.courses || [];
        courses += tCourses.length;
        tCourses.forEach(c => { items += c.item_distribution?.total_items || 0; });
      });
    });
    return { blueprints: blueprints.length, themes, courses, items };
  }, [blueprints]);

  // ── Helpers ──────────────────────────────────────────────
  const themeTotal = (bp: Blueprint) =>
    bp.themes?.reduce((sum, t) => sum + (Number(t.theme_share_percentage) || 0), 0) ?? 0;

  const themeCredits = (theme: BlueprintTheme) =>
    theme.courses?.reduce((sum, c) => sum + (c.course?.credit_hours ?? 3), 0) ?? 0;

  const themeItems = (theme: BlueprintTheme) =>
    theme.courses?.reduce((sum, c) => sum + (c.item_distribution?.total_items || 0), 0) ?? 0;

  const themeCog = (theme: BlueprintTheme) =>
    theme.courses?.reduce((sum, c) => sum + (c.item_distribution?.cognitive_items || 0), 0) ?? 0;

  const themeAtt = (theme: BlueprintTheme) =>
    theme.courses?.reduce((sum, c) => sum + (c.item_distribution?.attitude_items || 0), 0) ?? 0;

  const themePsy = (theme: BlueprintTheme) =>
    theme.courses?.reduce((sum, c) => sum + (c.item_distribution?.psychomotor_items || 0), 0) ?? 0;

  const grandTotalItems = (bp: Blueprint) =>
    bp.themes?.reduce((sum, t) => sum + themeItems(t), 0) ?? 0;

  const grandTotalCog = (bp: Blueprint) =>
    bp.themes?.reduce((sum, t) => sum + themeCog(t), 0) ?? 0;

  const grandTotalAtt = (bp: Blueprint) =>
    bp.themes?.reduce((sum, t) => sum + themeAtt(t), 0) ?? 0;

  const grandTotalPsy = (bp: Blueprint) =>
    bp.themes?.reduce((sum, t) => sum + themePsy(t), 0) ?? 0;

  const distTotal = Number(distForm.cognitive_items) + Number(distForm.attitude_items) + Number(distForm.psychomotor_items);

  // ── Keyboard Navigation ───────────────────────────────────
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (isCreateBpOpen || isEditBpOpen || isDeleteBpOpen || isCreateThemeOpen || isEditThemeOpen || isDeleteThemeOpen || isCreateCourseOpen || isEditCourseOpen || isDeleteCourseOpen || isDistOpen || isObjectivesOpen) return;
      if (blueprints.length === 0) return;

      switch (e.key) {
        case 'n':
        case 'N': {
          e.preventDefault();
          setBpForm({ academic_year_ec: "", published_date: "", compiled_by: "" });
          setIsCreateBpOpen(true);
          break;
        }
        case 'ArrowDown': {
          e.preventDefault();
          if (focusedBpIndex === null) {
            setFocusedBpIndex(0);
          } else if (expandedBlueprint === blueprints[focusedBpIndex]?.id && focusedThemeIndex !== null) {
            const bp = blueprints[focusedBpIndex];
            const themes = bp?.themes || [];
            if (focusedThemeIndex < themes.length - 1) {
              setFocusedThemeIndex(focusedThemeIndex + 1);
            } else {
              setFocusedThemeIndex(null);
              setFocusedBpIndex(Math.min(focusedBpIndex + 1, blueprints.length - 1));
            }
          } else if (expandedBlueprint === blueprints[focusedBpIndex]?.id && focusedThemeIndex === null && (blueprints[focusedBpIndex]?.themes || []).length > 0) {
            setFocusedThemeIndex(0);
          } else {
            setFocusedBpIndex(Math.min(focusedBpIndex + 1, blueprints.length - 1));
          }
          break;
        }
        case 'ArrowUp': {
          e.preventDefault();
          if (focusedBpIndex === null) break;
          if (focusedThemeIndex !== null && focusedThemeIndex > 0) {
            setFocusedThemeIndex(focusedThemeIndex - 1);
          } else if (focusedThemeIndex === 0) {
            setFocusedThemeIndex(null);
          } else if (focusedThemeIndex === null && focusedBpIndex > 0) {
            setFocusedBpIndex(focusedBpIndex - 1);
            const prevBp = blueprints[focusedBpIndex - 1];
            if (expandedBlueprint === prevBp?.id && (prevBp?.themes || []).length > 0) {
              setFocusedThemeIndex((prevBp?.themes || []).length - 1);
            } else {
              setFocusedThemeIndex(null);
            }
          }
          break;
        }
        case 'ArrowRight': {
          e.preventDefault();
          if (focusedBpIndex === null) break;
          if (expandedBlueprint !== blueprints[focusedBpIndex].id) {
            setExpandedBlueprint(blueprints[focusedBpIndex].id);
          } else if (focusedThemeIndex !== null) {
            const theme = blueprints[focusedBpIndex]?.themes?.[focusedThemeIndex];
            if (theme) setExpandedTheme(theme.id);
          }
          break;
        }
        case 'ArrowLeft': {
          e.preventDefault();
          if (focusedBpIndex === null) break;
          if (focusedThemeIndex !== null) {
            setExpandedTheme(null);
            setFocusedThemeIndex(null);
          } else {
            setExpandedBlueprint(null);
          }
          break;
        }
        case 'e':
        case 'E': {
          e.preventDefault();
          if (focusedBpIndex === null) break;
          const bp = blueprints[focusedBpIndex];
          if (focusedThemeIndex === null) {
            setBpForm({ academic_year_ec: bp.academic_year_ec, published_date: bp.published_date || "", compiled_by: bp.compiled_by || "" });
            setSelectedBp(bp);
            setIsEditBpOpen(true);
          } else {
            const theme = bp?.themes?.[focusedThemeIndex];
            if (theme) {
              setSelectedTheme(theme);
              setThemeForm({ name: theme.name, theme_share_percentage: String(theme.theme_share_percentage) });
              setIsEditThemeOpen(true);
            }
          }
          break;
        }
        case 'Delete':
        case 'Backspace': {
          e.preventDefault();
          if (focusedBpIndex === null) break;
          const bp = blueprints[focusedBpIndex];
          if (focusedThemeIndex === null) {
            setSelectedBp(bp);
            setIsDeleteBpOpen(true);
          } else {
            const theme = bp?.themes?.[focusedThemeIndex];
            if (theme) {
              setSelectedTheme(theme);
              setIsDeleteThemeOpen(true);
            }
          }
          break;
        }
        case 'Enter': {
          e.preventDefault();
          if (focusedBpIndex === null) break;
          const bp = blueprints[focusedBpIndex];
          if (focusedThemeIndex === null) {
            setExpandedBlueprint(expandedBlueprint === bp.id ? null : bp.id);
          } else {
            const theme = bp?.themes?.[focusedThemeIndex];
            if (theme) setExpandedTheme(expandedTheme === theme.id ? null : theme.id);
          }
          break;
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [blueprints, focusedBpIndex, focusedThemeIndex, expandedBlueprint, expandedTheme, isCreateBpOpen, isEditBpOpen, isDeleteBpOpen, isCreateThemeOpen, isEditThemeOpen, isDeleteThemeOpen, isCreateCourseOpen, isEditCourseOpen, isDeleteCourseOpen, isDistOpen, isObjectivesOpen]);

  // ── Scroll into view on focus change ──────────────────────
  useEffect(() => {
    if (focusedBpIndex === null || !blueprints[focusedBpIndex]) return;
    const bpId = blueprints[focusedBpIndex].id;
    const el = focusedThemeIndex !== null
      ? themeRefs.current.get(blueprints[focusedBpIndex]?.themes?.[focusedThemeIndex]?.id ?? -1)
      : bpRefs.current.get(bpId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [focusedBpIndex, focusedThemeIndex, blueprints]);

  // ── CRUD Handlers (unchanged logic) ─────────────────────
  const handleCreateBp = async () => {
    if (!selectedDeptId || !bpForm.academic_year_ec) return;
    setSubmitting(true);
    try {
      await blueprintApi.create({ department_id: selectedDeptId, ...bpForm });
      toast.success("Blueprint created");
      setIsCreateBpOpen(false);
      setBpForm({ academic_year_ec: "", published_date: "", compiled_by: "" });
      loadBlueprints();
    } catch { toast.error("Failed to create blueprint"); }
    setSubmitting(false);
  };

  const handleEditBp = async () => {
    if (!selectedBp) return;
    setSubmitting(true);
    try {
      await blueprintApi.update(selectedBp.id, bpForm);
      toast.success("Blueprint updated");
      setIsEditBpOpen(false);
      loadBlueprints();
    } catch { toast.error("Failed to update blueprint"); }
    setSubmitting(false);
  };

  const handleDeleteBp = async () => {
    if (!selectedBp) return;
    setSubmitting(true);
    try {
      await blueprintApi.delete(selectedBp.id);
      toast.success("Blueprint deleted");
      setIsDeleteBpOpen(false);
      setExpandedBlueprint(null);
      loadBlueprints();
    } catch { toast.error("Failed to delete blueprint"); }
    setSubmitting(false);
  };

  const handleCreateTheme = async () => {
    if (!selectedBp || !themeForm.name || !themeForm.theme_share_percentage) return;
    setSubmitting(true);
    try {
      await blueprintApi.createTheme({ blueprint_id: selectedBp.id, name: themeForm.name, theme_share_percentage: Number(themeForm.theme_share_percentage) });
      toast.success("Theme created");
      setIsCreateThemeOpen(false);
      setThemeForm({ name: "", theme_share_percentage: "" });
      loadBlueprints();
    } catch { toast.error("Failed to create theme"); }
    setSubmitting(false);
  };

  const handleEditTheme = async () => {
    if (!selectedTheme) return;
    setSubmitting(true);
    try {
      await blueprintApi.updateTheme(selectedTheme.id, { name: themeForm.name, theme_share_percentage: Number(themeForm.theme_share_percentage) });
      toast.success("Theme updated");
      setIsEditThemeOpen(false);
      loadBlueprints();
    } catch { toast.error("Failed to update theme"); }
    setSubmitting(false);
  };

  const handleDeleteTheme = async () => {
    if (!selectedTheme) return;
    setSubmitting(true);
    try {
      await blueprintApi.deleteTheme(selectedTheme.id);
      toast.success("Theme deleted");
      setIsDeleteThemeOpen(false);
      setExpandedTheme(null);
      loadBlueprints();
    } catch { toast.error("Failed to delete theme"); }
    setSubmitting(false);
  };

  const handleCreateCourse = async () => {
    if (!selectedTheme || !courseForm.course_id || !courseForm.weight_percentage) return;
    setSubmitting(true);
    try {
      await blueprintApi.createCourse({
        blueprint_theme_id: selectedTheme.id,
        course_id: Number(courseForm.course_id),
        weight_percentage: Number(courseForm.weight_percentage),
      });
      toast.success("Course added");
      setIsCreateCourseOpen(false);
      setCourseForm({ course_id: "", weight_percentage: "" });
      loadBlueprints();
    } catch { toast.error("Failed to add course"); }
    setSubmitting(false);
  };

  const handleEditCourse = async () => {
    if (!selectedCourse) return;
    setSubmitting(true);
    try {
      await blueprintApi.updateCourse(selectedCourse.id, {
        course_id: Number(courseForm.course_id),
        weight_percentage: Number(courseForm.weight_percentage),
      });
      toast.success("Course updated");
      setIsEditCourseOpen(false);
      loadBlueprints();
    } catch { toast.error("Failed to update course"); }
    setSubmitting(false);
  };

  const handleDeleteCourse = async () => {
    if (!selectedCourse) return;
    setSubmitting(true);
    try {
      await blueprintApi.deleteCourse(selectedCourse.id);
      toast.success("Course removed");
      setIsDeleteCourseOpen(false);
      loadBlueprints();
    } catch { toast.error("Failed to remove course"); }
    setSubmitting(false);
  };

  const handleSaveDist = async () => {
    if (!selectedCourse) return;
    const cog = Number(distForm.cognitive_items) || 0;
    const att = Number(distForm.attitude_items) || 0;
    const psy = Number(distForm.psychomotor_items) || 0;
    setSubmitting(true);
    try {
      await blueprintApi.upsertItemDistribution(selectedCourse.id, {
        cognitive_items: cog, attitude_items: att, psychomotor_items: psy, total_items: cog + att + psy,
      });
      toast.success("Item distribution saved");
      setIsDistOpen(false);
      loadBlueprints();
    } catch { toast.error("Failed to save distribution"); }
    setSubmitting(false);
  };

  const handleSaveObjectives = async () => {
    if (!selectedCourse) return;
    setSubmitting(true);
    try {
      const specificArr = objectivesForm.specific_objectives
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      await blueprintApi.updateCourse(selectedCourse.id, {
        general_objective: objectivesForm.general_objective,
        specific_objectives: specificArr,
      } as any);
      toast.success("Objectives saved");
      setIsObjectivesOpen(false);
      loadBlueprints();
    } catch { toast.error("Failed to save objectives"); }
    setSubmitting(false);
  };

  // ── Department Selector View (Tabular) ───────────────────
  if (!selectedDeptId) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto">
        <SectionHeader
          icon={FolderTree}
          title="Exam Blueprints"
          description="Select a department to manage its exam blueprint structure and item distribution."
        />

        {/* Blueprint coverage stats */}
        <div className="flex flex-wrap items-center gap-3">
          <StatPill label="Departments" value={activeDeptCount} color="indigo" />
          <StatPill label="With Blueprint" value={deptsWithBlueprint} color="emerald" />
          <StatPill label="No Blueprint" value={deptsWithoutBlueprint} color="amber" />
        </div>

        {/* Search + College Filter + Count bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A8A29E]" />
            <Input
              value={deptSearch}
              onChange={(e) => setDeptSearch(e.target.value)}
              placeholder="Search departments..."
              className="pl-10 h-11 text-base rounded-xl border-2 border-stone-200 focus:border-indigo-400 focus:ring-indigo-200"
            />
            {deptSearch && (
              <button
                onClick={() => setDeptSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#A8A29E] hover:text-[#57534E] bg-white px-1"
              >
                Clear
              </button>
            )}
          </div>

          {/* College Filter Dropdown */}
          <div className="relative w-full sm:w-56">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A8A29E] pointer-events-none" />
            <Select
              value={collegeFilter !== null ? String(collegeFilter) : "all"}
              onValueChange={(val) => setCollegeFilter(val === "all" ? null : Number(val))}
            >
              <SelectTrigger className="h-11 text-sm rounded-xl border-2 border-stone-200 focus:border-indigo-400 focus:ring-indigo-200 pl-10">
                <SelectValue placeholder="All Colleges" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-stone-200">
                <SelectItem value="all" className="text-sm font-medium">All Colleges</SelectItem>
                {colleges.map((col) => (
                  <SelectItem key={col.id} value={String(col.id)} className="text-sm">
                    {col.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {collegeFilter !== null && (
              <button
                onClick={() => setCollegeFilter(null)}
                className="absolute right-9 top-1/2 -translate-y-1/2 text-[#A8A29E] hover:text-[#57534E]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Archived Toggle */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => { setShowDeleted((p) => !p); setDeptPage(1); }}
              className={cn(
                "flex items-center gap-1.5 px-3 h-9 rounded-xl border-2 text-xs font-semibold transition-all duration-200",
                showDeleted
                  ? "border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100"
                  : "border-stone-200 bg-white text-[#A8A29E] hover:border-stone-300 hover:text-[#57534E]"
              )}
            >
              <Archive className="h-3.5 w-3.5" />
              <span>Archived</span>
              {deletedCount > 0 && (
                <span className={cn(
                  "ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold",
                  showDeleted ? "bg-amber-200/70 text-amber-800" : "bg-stone-200 text-[#78716C]"
                )}>
                  {deletedCount}
                </span>
              )}
            </button>
          </div>

          <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
            <div className="text-sm text-[#A8A29E] font-medium">
              {deptTotal > 0
                ? deptSearch.trim() || collegeFilter !== null || showDeleted
                  ? `${filteredDeps.length} of ${deptTotal}`
                  : `${deptTotal} department${deptTotal !== 1 ? "s" : ""}`
                : ""}
            </div>
            {(deptSearch.trim() || collegeFilter !== null || showDeleted) && (
              <button
                onClick={clearFilters}
                className="text-xs text-indigo-500 hover:text-indigo-700 font-medium hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Table or empty state */}
        {deptLoading ? (
          <div className="border border-stone-200 rounded-xl overflow-hidden shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-stone-100/60 border-b border-stone-200/70">
                  <th className="text-left px-5 py-3.5 text-[10px] font-bold uppercase tracking-widest text-[#A8A29E] w-12">#</th>
                  <th className="text-left px-5 py-3.5 text-[10px] font-bold uppercase tracking-widest text-[#A8A29E]">Department</th>
                  <th className="text-left px-5 py-3.5 text-[10px] font-bold uppercase tracking-widest text-[#A8A29E] w-48">College</th>
                  <th className="text-left px-5 py-3.5 text-[10px] font-bold uppercase tracking-widest text-[#A8A29E] w-36">Created</th>
                  <th className="text-right px-5 py-3.5 text-[10px] font-bold uppercase tracking-widest text-[#A8A29E] w-36">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="border-b border-stone-200/70">
                    <td className="px-5 py-4"><Skeleton className="h-4 w-6 rounded" /></td>
                    <td className="px-5 py-4"><Skeleton className="h-4 w-40 rounded" /></td>
                    <td className="px-5 py-4"><Skeleton className="h-4 w-32 rounded" /></td>
                    <td className="px-5 py-4"><Skeleton className="h-4 w-24 rounded" /></td>
                    <td className="px-5 py-4 text-right"><Skeleton className="h-7 w-20 rounded-lg ml-auto" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : filteredDeps.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-16 gap-4">
              <div className="p-4 rounded-2xl bg-stone-200/60">
                <Library className="h-10 w-10 text-[#A8A29E]" />
              </div>
              <div className="text-center max-w-sm">
                <p className="text-census-ink font-bold text-lg">
                  {deptSearch || collegeFilter !== null || showDeleted ? "No departments match your filters" : "No departments found"}
                </p>
                <p className="text-[#78716C] text-sm mt-1">
                  {deptSearch || collegeFilter !== null || showDeleted ? "Try adjusting your search or filter criteria." : "Departments will appear here once added."}
                </p>
                {(deptSearch || collegeFilter !== null || showDeleted) && (
                  <Button variant="outline" size="sm" onClick={clearFilters} className="mt-2">
                    <X className="h-4 w-4 mr-1.5" />
                    Clear Filters
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ) : (
          <>
          <div className="border border-stone-200 rounded-xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-stone-100/60 border-b border-stone-200/70">
                    <th className="text-left px-5 py-3.5 text-[10px] font-bold uppercase tracking-widest text-[#A8A29E] w-12">#</th>
                    <th className="text-left px-5 py-3.5 text-[10px] font-bold uppercase tracking-widest text-[#A8A29E] w-56 cursor-pointer select-none" onClick={() => toggleSort('name')}>
                      <div className="flex items-center gap-2 group">
                        <GraduationCap className="h-3.5 w-3.5 text-indigo-400" />
                        <span className={cn(sortField === 'name' && 'text-indigo-600')}>Department</span>
                        <ArrowUpDown className={cn(
                          "h-3 w-3 transition-all",
                          sortField === 'name'
                            ? "text-indigo-500"
                            : "text-[#D6D3D1] group-hover:text-[#78716C]"
                        )} />
                        {sortField === 'name' && (
                          <span className="text-[9px] font-mono text-indigo-400">
                            {sortDir === 'asc' ? '▲' : '▼'}
                          </span>
                        )}
                      </div>
                    </th>
                    <th className="text-left px-5 py-3.5 text-[10px] font-bold uppercase tracking-widest text-[#A8A29E] w-48 cursor-pointer select-none" onClick={() => toggleSort('college')}>
                      <div className="flex items-center gap-2 group">
                        <Building2 className="h-3.5 w-3.5 text-[#A8A29E]" />
                        <span className={cn(sortField === 'college' && 'text-indigo-600')}>College</span>
                        <ArrowUpDown className={cn(
                          "h-3 w-3 transition-all",
                          sortField === 'college'
                            ? "text-indigo-500"
                            : "text-[#D6D3D1] group-hover:text-[#78716C]"
                        )} />
                        {sortField === 'college' && (
                          <span className="text-[9px] font-mono text-indigo-400">
                            {sortDir === 'asc' ? '▲' : '▼'}
                          </span>
                        )}
                      </div>
                    </th>
                    <th className="text-left px-5 py-3.5 text-[10px] font-bold uppercase tracking-widest text-[#A8A29E] w-32 cursor-pointer select-none" onClick={() => toggleSort('blueprint')}>
                      <div className="flex items-center gap-2 group">
                        <Layers className="h-3 w-3 text-[#A8A29E]" />
                        <span className={cn(sortField === 'blueprint' && 'text-indigo-600')}>Blueprint</span>
                        <ArrowUpDown className={cn(
                          "h-3 w-3 transition-all",
                          sortField === 'blueprint'
                            ? "text-indigo-500"
                            : "text-[#D6D3D1] group-hover:text-[#78716C]"
                        )} />
                        {sortField === 'blueprint' && (
                          <span className="text-[9px] font-mono text-indigo-400">
                            {sortDir === 'asc' ? '▲' : '▼'}
                          </span>
                        )}
                      </div>
                    </th>
                    <th className="text-left px-5 py-3.5 text-[10px] font-bold uppercase tracking-widest text-[#A8A29E] w-36 cursor-pointer select-none" onClick={() => toggleSort('created_at')}>
                      <div className="flex items-center gap-2 group">
                        <CalendarDays className="h-3 w-3 text-[#A8A29E]" />
                        <span className={cn(sortField === 'created_at' && 'text-indigo-600')}>Created</span>
                        <ArrowUpDown className={cn(
                          "h-3 w-3 transition-all",
                          sortField === 'created_at'
                            ? "text-indigo-500"
                            : "text-[#D6D3D1] group-hover:text-[#78716C]"
                        )} />
                        {sortField === 'created_at' && (
                          <span className="text-[9px] font-mono text-indigo-400">
                            {sortDir === 'asc' ? '▲' : '▼'}
                          </span>
                        )}
                      </div>
                    </th>
                    <th className="text-right px-5 py-3.5 text-[10px] font-bold uppercase tracking-widest text-[#A8A29E] w-36">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200">
                  {paginatedDeps.map((dept, idx) => {
                    const isExpanded = expandedDeptId === dept.id;
                    return (
                      <React.Fragment key={dept.id}>
                        <tr
                          className={cn(
                            "group hover:bg-indigo-50/40 transition-colors cursor-pointer",
                            isExpanded && "bg-indigo-50/60"
                          )}
                          onClick={() => setExpandedDeptId(isExpanded ? null : dept.id)}
                        >
                          <td className="px-5 py-4 text-[#A8A29E] text-xs font-mono">
                            <div className="flex items-center gap-2">
                              <ChevronRight
                                className={cn(
                                  "h-3 w-3 text-[#D6D3D1] transition-transform duration-200",
                                  isExpanded && "rotate-90 text-indigo-400"
                                )}
                              />
                              <span>{idx + 1 + (safePage - 1) * PER_PAGE}</span>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div className={cn(
                                "p-1.5 rounded-lg shrink-0 transition-transform group-hover:scale-110 duration-200",
                                isDeleted(dept) ? "bg-stone-300" : "bg-gradient-to-br from-indigo-500 to-indigo-600"
                              )}>
                                <GraduationCap className={cn(
                                  "h-4 w-4",
                                  isDeleted(dept) ? "text-[#78716C]" : "text-white"
                                )} />
                              </div>
                              <span className={cn(
                                "font-semibold transition-colors",
                                isDeleted(dept) ? "text-[#A8A29E] line-through" : "text-census-ink group-hover:text-indigo-700"
                              )}>
                                {safeRender(dept.name)}
                              </span>
                              {isDeleted(dept) && (
                                <Badge className="text-[9px] px-1.5 py-0 bg-red-100 text-red-600 border-0 font-bold uppercase tracking-wider">
                                  Deleted
                                </Badge>
                              )}
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setExpandedDeptId(null);
                                setCollegeFilter(dept.college_id);
                              }}
                              className="flex items-center gap-2 group/col"
                            >
                              <Building2 className="h-3.5 w-3.5 text-[#D6D3D1] shrink-0 group-hover/col:text-indigo-500 transition-colors" />
                              <span className="text-sm text-[#78716C] group-hover/col:text-indigo-600 group-hover/col:font-medium transition-all">
                                {safeRender(getCollegeName(dept))}
                              </span>
                            </button>
                          </td>
                          <td className="px-5 py-4">
                            {isDeleted(dept) ? (
                              <span className="text-sm text-[#D6D3D1]">—</span>
                            ) : deptBlueprintLoading[dept.id] || deptBlueprintCounts[dept.id] === undefined ? (
                              <Skeleton className="h-5 w-24 rounded-full" />
                            ) : (deptBlueprintCounts[dept.id] ?? 0) > 0 ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold whitespace-nowrap">
                                <Layers className="h-3 w-3" />
                                <span>Blueprint</span>
                                <span className="font-mono">{deptBlueprintCounts[dept.id]}</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-700 border border-amber-200 px-2 py-0.5 text-[10px] font-bold whitespace-nowrap">
                                <X className="h-3 w-3" />
                                No Blueprint
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-2">
                              <CalendarDays className="h-3 w-3 text-[#D6D3D1] shrink-0" />
                              <span className="text-sm text-[#78716C]">
                                {dept.created_at
                                  ? new Date(dept.created_at).toLocaleDateString("en-US", {
                                      month: "short",
                                      day: "numeric",
                                      year: "numeric",
                                    })
                                  : "—"}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="rounded-lg text-xs opacity-0 group-hover:opacity-100 transition-opacity hover:bg-indigo-100 hover:text-indigo-700"
                              onClick={(e) => { e.stopPropagation(); setSelectedDeptId(dept.id); }}
                            >
                              View Blueprints
                              <ChevronRight className="h-3.5 w-3.5 ml-1 group-hover:translate-x-0.5 transition-transform" />
                            </Button>
                          </td>
                        </tr>

                        {/* Expanded Detail Row */}
                        {isExpanded && (
                          <tr className="bg-stone-100/60/60">
                            <td colSpan={6} className="px-5 py-0">
                              <div className="animate-in slide-in-from-top-1 duration-200 overflow-hidden">
                                <div className="py-4 border-t border-indigo-100">
                                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                    {/* College — clickable to filter */}
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setExpandedDeptId(null);
                                        setCollegeFilter(dept.college_id);
                                      }}
                                      className="flex items-start gap-3 p-3 rounded-xl bg-white border border-stone-200 shadow-sm hover:border-indigo-300 hover:shadow-md transition-all text-left w-full group/col"
                                    >
                                      <div className="p-2 rounded-lg bg-indigo-100/60 shrink-0 group-hover/col:bg-indigo-200 transition-colors">
                                        <Building2 className="h-4 w-4 text-indigo-600" />
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-[10px] font-bold uppercase tracking-widest text-[#A8A29E] mb-0.5">College</p>
                                        <p className="text-sm font-semibold text-census-ink truncate group-hover/col:text-indigo-700 transition-colors">
                                          {safeRender(getCollegeName(dept))}
                                        </p>
                                        {dept.college?.abbreviation && (
                                          <p className="text-[10px] text-[#A8A29E] mt-0.5">
                                            {dept.college.abbreviation}
                                          </p>
                                        )}
                                      </div>
                                    </button>

                                    {/* Created Date */}
                                    <div className="flex items-start gap-3 p-3 rounded-xl bg-white border border-stone-200 shadow-sm">
                                      <div className="p-2 rounded-lg bg-emerald-100/60 shrink-0">
                                        <CalendarDays className="h-4 w-4 text-emerald-600" />
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-[10px] font-bold uppercase tracking-widest text-[#A8A29E] mb-0.5">Created</p>
                                        <p className="text-sm font-semibold text-census-ink">
                                          {dept.created_at
                                            ? new Date(dept.created_at).toLocaleDateString("en-US", {
                                                year: "numeric",
                                                month: "short",
                                                day: "numeric",
                                              })
                                            : "N/A"}
                                        </p>
                                        {dept.created_at && (
                                          <p className="text-[10px] text-[#A8A29E] mt-0.5">
                                            {new Date(dept.created_at).toLocaleTimeString("en-US", {
                                              hour: "2-digit",
                                              minute: "2-digit",
                                            })}
                                          </p>
                                        )}
                                      </div>
                                    </div>

                                    {/* Category */}
                                    <div className="flex items-start gap-3 p-3 rounded-xl bg-white border border-stone-200 shadow-sm">
                                      <div className="p-2 rounded-lg bg-violet-100/60 shrink-0">
                                        <Tags className="h-4 w-4 text-violet-600" />
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-[10px] font-bold uppercase tracking-widest text-[#A8A29E] mb-0.5">Category</p>
                                        {dept.exam_category?.name || dept.exam_category?.category_name || dept.category?.name || dept.category?.category_name ? (
                                          <>
                                            <p className="text-sm font-semibold text-census-ink truncate">
                                              {safeRender(dept.exam_category?.name ?? dept.exam_category?.category_name ?? dept.category?.name ?? dept.category?.category_name ?? "")}
                                            </p>
                                          </>
                                        ) : (
                                          <p className="text-sm text-[#A8A29E] italic">No category</p>
                                        )}
                                      </div>
                                    </div>

                                    {/* Total Courses */}
                                    <div className="flex items-start gap-3 p-3 rounded-xl bg-white border border-stone-200 shadow-sm">
                                      <div className="p-2 rounded-lg bg-amber-100/60 shrink-0">
                                        <BookOpen className="h-4 w-4 text-amber-600" />
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-[10px] font-bold uppercase tracking-widest text-[#A8A29E] mb-0.5">Courses</p>
                                        {deptCountsLoading[dept.id] ? (
                                          <Skeleton className="h-5 w-12 rounded" />
                                        ) : (
                                          <>
                                            <p className="text-sm font-semibold text-census-ink">
                                              {(() => {
                                                const n = typeof (dept as any).courses_count === "number"
                                                  ? (dept as any).courses_count
                                                  : deptCourseCounts[dept.id];
                                                return typeof n === "number" ? `${n} course${n !== 1 ? "s" : ""}` : "—";
                                              })()}
                                            </p>
                                            <p className="text-[10px] text-[#A8A29E] mt-0.5">
                                              ID: #{dept.id}
                                            </p>
                                          </>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  {/* Description (if any) */}
                                  {dept.description && (
                                    <div className="flex items-start gap-3 p-3 mt-3 rounded-xl bg-white border border-stone-200 shadow-sm">
                                      <div className="p-2 rounded-lg bg-stone-200/60 shrink-0">
                                        <AlignLeft className="h-4 w-4 text-[#78716C]" />
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        <p className="text-[10px] font-bold uppercase tracking-widest text-[#A8A29E] mb-0.5">Description</p>
                                        <p className="text-sm text-[#44403C] leading-relaxed">
                                          {safeRender(dept.description)}
                                        </p>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-4">
              <p className="text-sm text-[#78716C]">
                Showing {(safePage - 1) * PER_PAGE + 1}&ndash;{Math.min(safePage * PER_PAGE, sortedDeps.length)} of {sortedDeps.length} departments
              </p>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => { setDeptPage((p) => Math.max(1, p - 1)); setExpandedDeptId(null); }}
                  className="rounded-lg h-8 border-stone-200 text-xs"
                >
                  <ArrowLeft className="h-3.5 w-3.5 mr-1" />
                  Previous
                </Button>
                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.min(7, totalPages) }, (_, i) => {
                    const start = Math.max(1, Math.min(safePage - 3, totalPages - 6));
                    const pageNum = start + i;
                    if (pageNum < 1 || pageNum > totalPages) return null;
                    const isActive = pageNum === safePage;
                    return (
                      <Button
                        key={pageNum}
                        variant={isActive ? "default" : "outline"}
                        size="sm"
                        onClick={() => { setDeptPage(pageNum); setExpandedDeptId(null); }}
                        className={cn(
                          "rounded-lg h-8 w-8 text-xs",
                          isActive ? "bg-indigo-600 hover:bg-indigo-700" : "border-stone-200"
                        )}
                      >
                        {pageNum}
                      </Button>
                    );
                  })}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => { setDeptPage((p) => Math.min(totalPages, p + 1)); setExpandedDeptId(null); }}
                  className="rounded-lg h-8 border-stone-200 text-xs"
                >
                  Next
                  <ArrowLeft className="h-3.5 w-3.5 ml-1 rotate-180" />
                </Button>
              </div>
            </div>
          )}
          </>
        )}
      </div>
    );
  }

  const deptName = departments.find((d) => d.id === selectedDeptId)?.name ?? "";
  const tTotalPct = themeTotal;

  // ════════════════════════════════════════════════════════════
  // MAIN VIEW
  // ════════════════════════════════════════════════════════════
  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* ── Header ─────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => { setSelectedDeptId(null); setBlueprints([]); }}
            className="rounded-xl hover:bg-stone-200/60 shrink-0"
          >
            <ArrowLeft className="h-5 w-5 text-[#78716C]" />
          </Button>
          <div>
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-indigo-500/10">
                <FolderTree className="h-5 w-5 text-indigo-600" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl font-bold tracking-tight text-census-ink">Blueprints</h1>
                  <Badge variant="outline" className="text-xs text-[#A8A29E] font-normal border-stone-200">
                    {safeRender(deptName)}
                  </Badge>
                </div>
                <p className="text-sm text-[#78716C]">Manage exam blueprint themes, courses, and item distribution.</p>
              </div>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-stone-200/60/80 text-[10px] text-[#A8A29E] font-medium tracking-wide">
            <span>↑↓</span><span className="text-[#D6D3D1]">|</span><span>←→</span><span className="text-[#D6D3D1]">|</span><kbd className="px-1 rounded bg-white border border-stone-200 text-[#78716C]">N</kbd><span className="text-[#D6D3D1]">|</span><kbd className="px-1 rounded bg-white border border-stone-200 text-[#78716C]">E</kbd><span className="text-[#D6D3D1]">|</span><kbd className="px-1 rounded bg-white border border-stone-200 text-[#78716C]">Del</kbd>
          </div>
          <Button variant="outline" size="sm" onClick={loadBlueprints} className="h-9 rounded-xl border-stone-200">
            <RefreshCw className="h-4 w-4 mr-1.5" />
            Refresh
          </Button>
          <Button size="sm" onClick={() => { setBpForm({ academic_year_ec: "", published_date: "", compiled_by: "" }); setIsCreateBpOpen(true); }} className="h-9 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white">
            <Plus className="h-4 w-4 mr-1.5" />
            New Blueprint
          </Button>
        </div>
      </div>

      {/* ── Stats Strip ────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-3">
        <StatPill label="Blueprints" value={totalStats.blueprints} color="indigo" />
        <StatPill label="Themes" value={totalStats.themes} color="emerald" />
        <StatPill label="Courses" value={totalStats.courses} color="violet" />
        <StatPill label="Total Items" value={totalStats.items} color="amber" />
      </div>

      {/* ── Blueprint Cards ────────────────────────────────── */}
      {loading ? (
        <BlueprintsSkeleton />
      ) : blueprints.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No blueprints yet"
          description={`Create your first exam blueprint for ${safeRender(deptName)} to start mapping themes and courses.`}
          action={
            <Button onClick={() => { setBpForm({ academic_year_ec: "", published_date: "", compiled_by: "" }); setIsCreateBpOpen(true); }}>
              <Plus className="h-4 w-4 mr-2" /> Create Blueprint
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {blueprints.map((bp, bpIdx) => {
            const isExpanded = expandedBlueprint === bp.id;
            const tTotal = themeTotal(bp);
            const pctValid = Math.abs(tTotal - 100) < 0.5;
            const bpThemes = bp.themes || [];

            const isBpFocused = focusedBpIndex === bpIdx;

            return (
              <div key={bp.id} ref={(el) => { if (el) bpRefs.current.set(bp.id, el); }}>
              <Card
                className={cn(
                  "overflow-hidden border-2 transition-all duration-200",
                  isExpanded ? "border-indigo-200 shadow-md" : "border-stone-200/70 hover:border-stone-200 shadow-sm",
                  isBpFocused && !isExpanded && "ring-2 ring-indigo-400/50 ring-offset-2",
                  isBpFocused && isExpanded && "ring-2 ring-indigo-400"
                )}
                onClick={() => { setFocusedBpIndex(bpIdx); setFocusedThemeIndex(null); }}
              >
                {/* Blueprint Header */}
                <div
                  className="flex items-center justify-between px-6 py-4 cursor-pointer select-none"
                  onClick={() => setExpandedBlueprint(isExpanded ? null : bp.id)}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={cn(
                      "p-2 rounded-xl transition-transform duration-200 shrink-0",
                      isExpanded ? "bg-indigo-100 scale-110" : "bg-stone-200/60",
                    )}>
                      {isExpanded
                        ? <ChevronDown className="h-4 w-4 text-indigo-600" />
                        : <ChevronRight className="h-4 w-4 text-[#78716C]" />
                      }
                    </div>
                    <Layers className={cn("h-5 w-5 shrink-0", isExpanded ? "text-indigo-600" : "text-[#A8A29E]")} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={cn("font-bold", isExpanded ? "text-indigo-900" : "text-census-ink")}>
                          {safeRender(bp.academic_year_ec)}
                        </span>
                        {bp.published_date && (
                          <Badge variant="outline" className="text-[10px] text-[#A8A29E] border-stone-200 font-normal">
                            {bp.published_date}
                          </Badge>
                        )}
                      </div>
                      {bp.compiled_by && (
                        <p className="text-xs text-[#A8A29E] mt-0.5">Compiled by {bp.compiled_by}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <Badge className={cn(
                      "text-xs font-bold px-2.5 py-1",
                      pctValid ? "bg-emerald-500/10 text-emerald-700" : "bg-amber-500/10 text-amber-700"
                    )}>
                      <Sigma className="h-3 w-3 mr-1" />
                      {tTotal.toFixed(0)}%
                    </Badge>
                    <Badge variant="outline" className="text-xs font-semibold text-[#57534E] border-stone-200 bg-stone-100/60">
                      {grandTotalItems(bp)} items
                    </Badge>
                    {!isExpanded && (
                      <div className="flex items-center gap-1">
                        {bpThemes.slice(0, 3).map((t, i) => (
                          <div
                            key={t.id}
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}
                            title={t.name}
                          />
                        ))}
                        {bpThemes.length > 3 && (
                          <span className="text-[10px] text-[#A8A29E] font-bold">+{bpThemes.length - 3}</span>
                        )}
                      </div>
                    )}
                    <div className="flex items-center gap-0.5 ml-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => { setBpForm({ academic_year_ec: bp.academic_year_ec, published_date: bp.published_date || "", compiled_by: bp.compiled_by || "" }); setSelectedBp(bp); setIsEditBpOpen(true); }}
                        className="p-1.5 hover:bg-indigo-50 rounded-lg transition-colors"
                        title="Edit blueprint"
                      >
                        <Pencil className="h-3.5 w-3.5 text-[#A8A29E] hover:text-indigo-600" />
                      </button>
                      <button
                        onClick={() => { setSelectedBp(bp); setIsDeleteBpOpen(true); }}
                        className="p-1.5 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete blueprint"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[#A8A29E] hover:text-red-500" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Expanded Content */}
                {isExpanded && (
                  <div className="border-t border-stone-200/70 animate-in slide-in-from-top-1 duration-200">
                    {/* Course Search */}
                    <div className="px-6 py-3 border-b border-stone-200/70">
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A8A29E]" />
                        <Input
                          value={courseSearchQuery}
                          onChange={(e) => setCourseSearchQuery(e.target.value)}
                          placeholder="Search courses across all themes…"
                          className="pl-9 h-9 text-sm rounded-xl border-stone-200 bg-white focus:border-indigo-400 focus:ring-indigo-200"
                        />
                        {courseSearchQuery && (
                          <button
                            onClick={() => setCourseSearchQuery("")}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#A8A29E] hover:text-[#57534E] bg-white px-1"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Theme List Header */}
                    <div className="px-6 py-3 bg-stone-100/60/80 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Target className="h-4 w-4 text-emerald-600" />
                        <span className="text-sm font-bold text-[#44403C]">Themes</span>
                        <Badge variant="secondary" className="text-[10px] font-normal">{bpThemes.length}</Badge>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 text-xs rounded-lg"
                        onClick={() => { setThemeForm({ name: "", theme_share_percentage: "" }); setSelectedBp(bp); setIsCreateThemeOpen(true); }}
                      >
                        <Plus className="h-3 w-3 mr-1" /> Add Theme
                      </Button>
                    </div>

                    {bpThemes.length === 0 ? (
                      <div className="px-6 py-8 text-center">
                        <Target className="h-8 w-8 text-[#D6D3D1] mx-auto mb-2" />
                        <p className="text-sm text-[#A8A29E]">No themes yet. Add your first theme to start building the blueprint.</p>
                      </div>
                    ) : (
                      <>
                        {/* Weight Distribution Visual */}
                        <div className="px-6 py-4 border-b border-stone-200/70 bg-white">
                          <div className="flex items-center justify-between mb-2.5">
                            <span className="text-xs font-bold text-[#78716C] uppercase tracking-wider">Theme Weight Distribution</span>
                            <Badge variant={pctValid ? "default" : "destructive"} className={cn("text-[10px]", pctValid ? "bg-emerald-500" : "")}>
                              {pctValid ? "Balanced" : `${(100 - tTotal).toFixed(1)}% off`}
                            </Badge>
                          </div>
                          <div className="space-y-1.5">
                            {bpThemes.map((theme, i) => (
                              <WeightBar
                                key={theme.id}
                                value={Number(theme.theme_share_percentage) || 0}
                                label={theme.name}
                                color={CHART_COLORS[i % CHART_COLORS.length]}
                              />
                            ))}
                          </div>
                        </div>

                        {/* Theme Items */}
                        <div className="divide-y divide-stone-200">
                          {bpThemes.map((theme, themeIdx) => {
                            const isThemeExpanded = expandedTheme === theme.id;
                            const tCred = themeCredits(theme);
                            const tItems = themeItems(theme);
                            const tCog = themeCog(theme);
                            const tAtt = themeAtt(theme);
                            const tPsy = themePsy(theme);

                            const isThemeFocused = focusedBpIndex === bpIdx && focusedThemeIndex === themeIdx;

                            return (
                              <div key={theme.id} ref={(el) => { if (el) themeRefs.current.set(theme.id, el); }} className={cn("transition-colors", isThemeFocused && "bg-indigo-50/50")}>
                                {/* Theme Header */}
                                <div
                                  className={cn(
                                    "flex items-center justify-between px-6 py-3 cursor-pointer select-none transition-all",
                                    isThemeFocused && "ring-1 ring-inset ring-indigo-300 bg-indigo-50/80"
                                  )}
                                  onClick={() => { setExpandedTheme(isThemeExpanded ? null : theme.id); setFocusedThemeIndex(themeIdx); }}
                                >
                                  <div className="flex items-center gap-2.5">
                                    <div className={cn(
                                      "p-1.5 rounded-lg transition-colors",
                                      isThemeExpanded ? "bg-emerald-100" : "bg-stone-200/60"
                                    )}>
                                      {isThemeExpanded
                                        ? <ChevronDown className="h-3.5 w-3.5 text-emerald-600" />
                                        : <ChevronRight className="h-3.5 w-3.5 text-[#A8A29E]" />
                                      }
                                    </div>
                                    <Target className={cn("h-4 w-4", isThemeExpanded ? "text-emerald-600" : "text-[#A8A29E]")} />
                                    <span className={cn("text-sm font-semibold", isThemeExpanded ? "text-emerald-900" : "text-[#44403C]")}>
                                      {safeRender(theme.name)}
                                    </span>
                                    <Badge className="text-[10px] font-bold bg-indigo-500/10 text-indigo-700 border-0">
                                      {Number(theme.theme_share_percentage)}%
                                    </Badge>
                                  </div>

                                  <div className="flex items-center gap-2.5">
                                    <Badge variant="outline" className="text-[10px] text-[#78716C] border-stone-200">{tCred} cr</Badge>
                                    <Badge variant="outline" className="text-[10px] text-[#78716C] border-stone-200 bg-stone-100/60">{tItems} items</Badge>
                                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                                      <DomainBadge domain="cognitive" count={tCog} />
                                      <DomainBadge domain="attitude" count={tAtt} />
                                      <DomainBadge domain="psychomotor" count={tPsy} />
                                    </div>
                                    <div className="flex items-center gap-0.5 ml-1" onClick={(e) => e.stopPropagation()}>
                                      <button
                                        onClick={() => { setSelectedTheme(theme); setThemeForm({ name: theme.name, theme_share_percentage: String(theme.theme_share_percentage) }); setIsEditThemeOpen(true); }}
                                        className="p-1 hover:bg-emerald-50 rounded transition-colors"
                                      >
                                        <Pencil className="h-3 w-3 text-[#A8A29E] hover:text-emerald-600" />
                                      </button>
                                      <button
                                        onClick={() => { setSelectedTheme(theme); setIsDeleteThemeOpen(true); }}
                                        className="p-1 hover:bg-red-50 rounded transition-colors"
                                      >
                                        <Trash2 className="h-3 w-3 text-[#A8A29E] hover:text-red-500" />
                                      </button>
                                    </div>
                                  </div>
                                </div>

                                {/* Courses */}
                                {isThemeExpanded && (
                                  <div className="px-6 pb-4 animate-in slide-in-from-top-1 duration-150">
                                    <div className="flex items-center justify-between mb-3 mt-1">
                                      <div className="flex items-center gap-2">
                                        <BookOpen className="h-3.5 w-3.5 text-violet-500" />
                                        <span className="text-xs font-bold text-[#57534E] uppercase tracking-wider">Courses</span>
                                        <Badge variant="secondary" className="text-[10px] font-normal">{(theme.courses || []).length}</Badge>
                                      </div>
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        className="h-7 text-xs rounded-lg"
                                        onClick={() => { setCourseForm({ course_id: "", weight_percentage: "" }); setSelectedTheme(theme); setIsCreateCourseOpen(true); }}
                                      >
                                        <Plus className="h-3 w-3 mr-1" /> Add Course
                                      </Button>
                                    </div>

                                    {(function() {
                                      const q = courseSearchQuery.toLowerCase().trim();
                                      const allCourses = theme.courses ?? [];
                                      const filteredCourses = q
                                        ? allCourses.filter((bc) => {
                                            const name = (bc.course?.name ?? `Course #${bc.course_id}`).toLowerCase();
                                            const code = (bc.course?.code ?? "").toLowerCase();
                                            return name.includes(q) || code.includes(q);
                                          })
                                        : allCourses;
                                      return filteredCourses.length === 0 && q ? (
                                        <div className="border border-dashed border-amber-200 rounded-xl py-6 text-center bg-amber-50/30">
                                          <Search className="h-6 w-6 text-amber-300 mx-auto mb-1" />
                                          <p className="text-xs text-amber-500 font-medium">No courses match &ldquo;{q}&rdquo;</p>
                                        </div>
                                      ) : filteredCourses.length === 0 ? (
                                        <div className="border border-dashed border-stone-200 rounded-xl py-6 text-center">
                                          <BookOpen className="h-6 w-6 text-[#D6D3D1] mx-auto mb-1" />
                                          <p className="text-xs text-[#A8A29E]">No courses mapped to this theme yet.</p>
                                        </div>
                                      ) : (
                                        <div className="border border-stone-200 rounded-xl overflow-hidden shadow-sm">
                                          {q && (
                                            <div className="px-4 py-2 bg-indigo-50/50 border-b border-indigo-100 text-xs text-indigo-600 font-medium">
                                              Showing {filteredCourses.length} of {allCourses.length} course{allCourses.length !== 1 ? "s" : ""}
                                            </div>
                                          )}
                                          <div className="overflow-x-auto">
                                            <table className="w-full text-sm">
                                              <thead>
                                                <tr className="bg-stone-100/60 border-b border-stone-200/70">
                                                  <th className="text-left px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-[#A8A29E]">Course Name</th>
                                                  <th className="text-center px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-[#A8A29E] w-16">Cr.Hr</th>
                                                  <th className="text-center px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-[#A8A29E] w-20">Weight</th>
                                                  <th className="text-center px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-[#A8A29E] w-14">Total</th>
                                                  <th className="text-center px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-[#A8A29E] w-14">Cog</th>
                                                  <th className="text-center px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-[#A8A29E] w-14">Att</th>
                                                  <th className="text-center px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-[#A8A29E] w-14">Psy</th>
                                                  <th className="text-center px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-[#A8A29E] w-28">Actions</th>
                                                </tr>
                                              </thead>
                                              <tbody className="divide-y divide-stone-200">
                                                {filteredCourses.map((bc) => {
                                                const dist = bc.item_distribution;
                                                const proportion = tCred > 0 ? ((bc.course?.credit_hours ?? 3) / tCred) : 0;
                                                const propPct = (proportion * Number(theme.theme_share_percentage)).toFixed(1);
                                                return (
                                                  <tr key={bc.id} className="hover:bg-stone-100/60/70 transition-colors group">
                                                    <td className="px-4 py-3">
                                                      <div className="flex items-center gap-2">
                                                        <div className="p-1.5 rounded-lg bg-violet-100/50 shrink-0">
                                                          <BookOpen className="h-3 w-3 text-violet-500" />
                                                        </div>
                                                        <div>
                                                          <span className="font-semibold text-census-ink text-sm">
                                                            {safeRender(bc.course?.name ?? `Course #${bc.course_id}`)}
                                                          </span>
                                                          {bc.general_objective && (
                                                            <p className="text-[10px] text-[#A8A29E] leading-tight mt-0.5 line-clamp-1">{bc.general_objective}</p>
                                                          )}
                                                        </div>
                                                      </div>
                                                    </td>
                                                    <td className="text-center px-3 py-3 font-medium text-[#44403C]">{bc.course?.credit_hours ?? 3}</td>
                                                    <td className="text-center px-3 py-3">
                                                      <span className="text-xs font-bold text-indigo-600">{propPct}%</span>
                                                    </td>
                                                    <td className="text-center px-3 py-3 font-bold text-census-ink">{dist?.total_items ?? 0}</td>
                                                    <td className="text-center px-3 py-3">
                                                      <Badge className="text-[10px] font-semibold bg-blue-100 text-blue-700 border-0">{dist?.cognitive_items ?? 0}</Badge>
                                                    </td>
                                                    <td className="text-center px-3 py-3">
                                                      <Badge className="text-[10px] font-semibold bg-amber-100 text-amber-700 border-0">{dist?.attitude_items ?? 0}</Badge>
                                                    </td>
                                                    <td className="text-center px-3 py-3">
                                                      <Badge className="text-[10px] font-semibold bg-purple-100 text-purple-700 border-0">{dist?.psychomotor_items ?? 0}</Badge>
                                                    </td>
                                                    <td className="text-center px-3 py-3">
                                                      <div className="flex items-center justify-center gap-0.5 opacity-70 group-hover:opacity-100 transition-opacity">
                                                        <button
                                                          onClick={() => { setSelectedCourse(bc); setDistForm({ cognitive_items: String(dist?.cognitive_items ?? ""), attitude_items: String(dist?.attitude_items ?? ""), psychomotor_items: String(dist?.psychomotor_items ?? "") }); setIsDistOpen(true); }}
                                                          className="p-1.5 hover:bg-blue-50 rounded-lg transition-colors"
                                                          title="Item distribution"
                                                        >
                                                          <BarChart3 className="h-3.5 w-3.5 text-blue-500" />
                                                        </button>
                                                        <button
                                                          onClick={() => { setSelectedCourse(bc); const so = bc.specific_objectives || []; const hasStructured = so.length > 0 && typeof so[0] === 'object'; setStructuredObjectives(hasStructured ? so as any : []); setObjectivesForm({ general_objective: bc.general_objective || "", specific_objectives: hasStructured ? (so as any[]).map((s: any) => s.content + ' | ' + s.outcome + ' | ' + s.share + '%').join("\n") : so.join("\n") }); setIsObjectivesOpen(true); }}
                                                          className="p-1.5 hover:bg-green-50 rounded-lg transition-colors"
                                                          title="Objectives"
                                                        >
                                                          <FileText className="h-3.5 w-3.5 text-green-500" />
                                                        </button>
                                                        <button
                                                          onClick={() => { setSelectedCourse(bc); setCourseForm({ course_id: String(bc.course_id), weight_percentage: String(bc.weight_percentage) }); setSelectedTheme(theme); setIsEditCourseOpen(true); }}
                                                          className="p-1.5 hover:bg-violet-50 rounded-lg transition-colors"
                                                        >
                                                          <Pencil className="h-3.5 w-3.5 text-[#A8A29E] hover:text-violet-600" />
                                                        </button>
                                                        <button
                                                          onClick={() => { setSelectedCourse(bc); setIsDeleteCourseOpen(true); }}
                                                          className="p-1.5 hover:bg-red-50 rounded-lg transition-colors"
                                                        >
                                                          <Trash2 className="h-3.5 w-3.5 text-[#A8A29E] hover:text-red-500" />
                                                        </button>
                                                      </div>
                                                    </td>
                                                  </tr>
                                                );
                                              })}
                                            </tbody>
                                            <tfoot>
                                              <tr className="bg-stone-100/60/80 border-t-2 border-stone-200">
                                                <td className="px-4 py-3 font-bold text-[#44403C] text-sm">Theme Total</td>
                                                <td className="text-center px-3 py-3 font-bold text-[#44403C]">{tCred}</td>
                                                <td className="text-center px-3 py-3 font-bold text-indigo-700">{Number(theme.theme_share_percentage)}%</td>
                                                <td className="text-center px-3 py-3 font-bold text-census-ink">{tItems}</td>
                                                <td className="text-center px-3 py-3 font-bold text-blue-700">{tCog}</td>
                                                <td className="text-center px-3 py-3 font-bold text-amber-700">{tAtt}</td>
                                                <td className="text-center px-3 py-3 font-bold text-purple-700">{tPsy}</td>
                                                <td></td>
                                              </tr>
                                            </tfoot>
                                          </table>
                                        </div>
                                      </div>
                                    );
                                  })()}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {/* Grand Total Footer */}
                        <div className="px-6 py-3.5 bg-gradient-to-r from-indigo-50/80 via-indigo-50/50 to-transparent border-t border-stone-200/70">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <LayoutDashboard className="h-4 w-4 text-indigo-600" />
                              <span className="text-sm font-extrabold text-indigo-900">Blueprint Total</span>
                            </div>
                            <div className="flex items-center gap-3 flex-wrap">
                              <Badge className="bg-indigo-500/10 text-indigo-700 border-0 text-xs font-bold">
                                {tTotal.toFixed(0)}% theme weight
                              </Badge>
                              <Badge className="bg-emerald-500/10 text-emerald-700 border-0 text-xs font-bold">
                                {grandTotalItems(bp)} items
                              </Badge>
                              <DomainBadge domain="cognitive" count={grandTotalCog(bp)} />
                              <DomainBadge domain="attitude" count={grandTotalAtt(bp)} />
                              <DomainBadge domain="psychomotor" count={grandTotalPsy(bp)} />
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </Card>
              </div>
            );
          })}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════
          DIALOGS
          ════════════════════════════════════════════════════════ */}

      {/* Create Blueprint */}
      <Dialog open={isCreateBpOpen} onOpenChange={setIsCreateBpOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-indigo-100"><Layers className="h-4 w-4 text-indigo-600" /></div>
              Create Blueprint
            </DialogTitle>
            <DialogDescription>Set up a new exam blueprint for {safeRender(deptName)}.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid gap-1.5"><Label>Academic Year (E.C.) *</Label><Input value={bpForm.academic_year_ec} onChange={(e) => setBpForm({ ...bpForm, academic_year_ec: e.target.value })} placeholder="e.g. 2018 E.C." className="rounded-xl border-stone-200" /></div>
            <div className="grid gap-1.5"><Label>Published Date</Label><Input value={bpForm.published_date} onChange={(e) => setBpForm({ ...bpForm, published_date: e.target.value })} placeholder="e.g. January, 2026" className="rounded-xl border-stone-200" /></div>
            <div className="grid gap-1.5"><Label>Compiled By</Label><Input value={bpForm.compiled_by} onChange={(e) => setBpForm({ ...bpForm, compiled_by: e.target.value })} placeholder="e.g. Dr. John Doe" className="rounded-xl border-stone-200" /></div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsCreateBpOpen(false)} className="rounded-xl">Cancel</Button>
            <Button onClick={handleCreateBp} disabled={submitting || !bpForm.academic_year_ec} className="rounded-xl bg-indigo-600 hover:bg-indigo-700">
              {submitting ? "Creating..." : "Create Blueprint"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Blueprint */}
      <Dialog open={isEditBpOpen} onOpenChange={setIsEditBpOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-indigo-100"><Pencil className="h-4 w-4 text-indigo-600" /></div>
              Edit Blueprint
            </DialogTitle>
            <DialogDescription>Update blueprint metadata.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid gap-1.5"><Label>Academic Year (E.C.)</Label><Input value={bpForm.academic_year_ec} onChange={(e) => setBpForm({ ...bpForm, academic_year_ec: e.target.value })} className="rounded-xl border-stone-200" /></div>
            <div className="grid gap-1.5"><Label>Published Date</Label><Input value={bpForm.published_date} onChange={(e) => setBpForm({ ...bpForm, published_date: e.target.value })} className="rounded-xl border-stone-200" /></div>
            <div className="grid gap-1.5"><Label>Compiled By</Label><Input value={bpForm.compiled_by} onChange={(e) => setBpForm({ ...bpForm, compiled_by: e.target.value })} className="rounded-xl border-stone-200" /></div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsEditBpOpen(false)} className="rounded-xl">Cancel</Button>
            <Button onClick={handleEditBp} disabled={submitting} className="rounded-xl">Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Blueprint */}
      <Dialog open={isDeleteBpOpen} onOpenChange={setIsDeleteBpOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <div className="p-1.5 rounded-lg bg-red-100"><Trash2 className="h-4 w-4 text-red-600" /></div>
              Delete Blueprint
            </DialogTitle>
            <DialogDescription>This will permanently delete all themes, courses, and item distributions under this blueprint. This cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 mt-2">
            <Button variant="outline" onClick={() => setIsDeleteBpOpen(false)} className="rounded-xl">Cancel</Button>
            <Button variant="destructive" onClick={handleDeleteBp} disabled={submitting} className="rounded-xl">{submitting ? "Deleting..." : "Delete Blueprint"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Theme */}
      <Dialog open={isCreateThemeOpen} onOpenChange={setIsCreateThemeOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-emerald-100"><Target className="h-4 w-4 text-emerald-600" /></div>
              Add Theme
            </DialogTitle>
            <DialogDescription>Add a new theme to the blueprint with its share percentage.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid gap-1.5"><Label>Name *</Label><Input value={themeForm.name} onChange={(e) => setThemeForm({ ...themeForm, name: e.target.value })} placeholder="e.g. Analysis" className="rounded-xl border-stone-200" /></div>
            <div className="grid gap-1.5"><Label>Share Percentage *</Label><Input type="number" min="0" max="100" value={themeForm.theme_share_percentage} onChange={(e) => setThemeForm({ ...themeForm, theme_share_percentage: e.target.value })} placeholder="e.g. 37" className="rounded-xl border-stone-200" /></div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsCreateThemeOpen(false)} className="rounded-xl">Cancel</Button>
            <Button onClick={handleCreateTheme} disabled={submitting || !themeForm.name || !themeForm.theme_share_percentage} className="rounded-xl bg-emerald-600 hover:bg-emerald-700">Create Theme</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Theme */}
      <Dialog open={isEditThemeOpen} onOpenChange={setIsEditThemeOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-emerald-100"><Pencil className="h-4 w-4 text-emerald-600" /></div>
              Edit Theme
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid gap-1.5"><Label>Name</Label><Input value={themeForm.name} onChange={(e) => setThemeForm({ ...themeForm, name: e.target.value })} className="rounded-xl border-stone-200" /></div>
            <div className="grid gap-1.5"><Label>Share %</Label><Input type="number" min="0" max="100" value={themeForm.theme_share_percentage} onChange={(e) => setThemeForm({ ...themeForm, theme_share_percentage: e.target.value })} className="rounded-xl border-stone-200" /></div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsEditThemeOpen(false)} className="rounded-xl">Cancel</Button>
            <Button onClick={handleEditTheme} disabled={submitting} className="rounded-xl">Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Theme */}
      <Dialog open={isDeleteThemeOpen} onOpenChange={setIsDeleteThemeOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <div className="p-1.5 rounded-lg bg-red-100"><Trash2 className="h-4 w-4 text-red-600" /></div>
              Delete Theme
            </DialogTitle>
            <DialogDescription>Remove this theme and all its course mappings. This cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsDeleteThemeOpen(false)} className="rounded-xl">Cancel</Button>
            <Button variant="destructive" onClick={handleDeleteTheme} disabled={submitting} className="rounded-xl">{submitting ? "Deleting..." : "Delete Theme"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Course */}
      <Dialog open={isCreateCourseOpen} onOpenChange={setIsCreateCourseOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-violet-100"><BookOpen className="h-4 w-4 text-violet-600" /></div>
              Add Course to Theme
            </DialogTitle>
            <DialogDescription>Map a course to the current theme with its weight.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid gap-1.5">
              <Label>Course *</Label>
              <Select value={courseForm.course_id} onValueChange={(v) => setCourseForm({ ...courseForm, course_id: v })}>
                <SelectTrigger className="rounded-xl border-stone-200"><SelectValue placeholder="Select course..." /></SelectTrigger>
                <SelectContent>
                  {courses.map((c) => (<SelectItem key={c.id} value={String(c.id)}>{safeRender(c.code ? `${c.code} - ${c.name}` : c.name)}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-1.5"><Label>Weight % *</Label><Input type="number" min="0" max="100" value={courseForm.weight_percentage} onChange={(e) => setCourseForm({ ...courseForm, weight_percentage: e.target.value })} placeholder="e.g. 25" className="rounded-xl border-stone-200" /></div>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsCreateCourseOpen(false)} className="rounded-xl">Cancel</Button>
            <Button onClick={handleCreateCourse} disabled={submitting || !courseForm.course_id || !courseForm.weight_percentage} className="rounded-xl bg-violet-600 hover:bg-violet-700">Add Course</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Course */}
      <Dialog open={isEditCourseOpen} onOpenChange={setIsEditCourseOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-violet-100"><Pencil className="h-4 w-4 text-violet-600" /></div>
              Edit Course Mapping
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid gap-1.5">
              <Label>Course</Label>
              <Select value={courseForm.course_id} onValueChange={(v) => setCourseForm({ ...courseForm, course_id: v })}>
                <SelectTrigger className="rounded-xl border-stone-200"><SelectValue placeholder="Select course..." /></SelectTrigger>
                <SelectContent>
                  {courses.map((c) => (<SelectItem key={c.id} value={String(c.id)}>{safeRender(c.code ? `${c.code} - ${c.name}` : c.name)}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-1.5"><Label>Weight %</Label><Input type="number" min="0" max="100" value={courseForm.weight_percentage} onChange={(e) => setCourseForm({ ...courseForm, weight_percentage: e.target.value })} className="rounded-xl border-stone-200" /></div>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsEditCourseOpen(false)} className="rounded-xl">Cancel</Button>
            <Button onClick={handleEditCourse} disabled={submitting} className="rounded-xl">Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Course */}
      <Dialog open={isDeleteCourseOpen} onOpenChange={setIsDeleteCourseOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <div className="p-1.5 rounded-lg bg-red-100"><Trash2 className="h-4 w-4 text-red-600" /></div>
              Remove Course
            </DialogTitle>
            <DialogDescription>Remove this course from the theme. Item distribution data will be preserved.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsDeleteCourseOpen(false)} className="rounded-xl">Cancel</Button>
            <Button variant="destructive" onClick={handleDeleteCourse} disabled={submitting} className="rounded-xl">{submitting ? "Removing..." : "Remove"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Item Distribution */}
      <Dialog open={isDistOpen} onOpenChange={setIsDistOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-blue-100"><BarChart3 className="h-4 w-4 text-blue-600" /></div>
              Item Distribution
            </DialogTitle>
            <DialogDescription>Set the number of test items per learning domain for this course.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid gap-1.5">
              <Label className="flex items-center gap-2"><div className="w-2.5 h-2.5 rounded-full bg-blue-500" /> Cognitive Items</Label>
              <Input type="number" min="0" value={distForm.cognitive_items} onChange={(e) => setDistForm({ ...distForm, cognitive_items: e.target.value })} placeholder="e.g. 6" className="rounded-xl border-stone-200" />
            </div>
            <div className="grid gap-1.5">
              <Label className="flex items-center gap-2"><div className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Attitude Items</Label>
              <Input type="number" min="0" value={distForm.attitude_items} onChange={(e) => setDistForm({ ...distForm, attitude_items: e.target.value })} placeholder="e.g. 1" className="rounded-xl border-stone-200" />
            </div>
            <div className="grid gap-1.5">
              <Label className="flex items-center gap-2"><div className="w-2.5 h-2.5 rounded-full bg-purple-500" /> Psychomotor Items</Label>
              <Input type="number" min="0" value={distForm.psychomotor_items} onChange={(e) => setDistForm({ ...distForm, psychomotor_items: e.target.value })} placeholder="e.g. 2" className="rounded-xl border-stone-200" />
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-stone-200/70">
              <span className="text-sm font-semibold text-[#57534E]">Total Items</span>
              <span className={cn(
                "text-lg font-extrabold",
                distTotal > 0 ? "text-indigo-600" : "text-[#A8A29E]"
              )}>{distTotal}</span>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsDistOpen(false)} className="rounded-xl">Cancel</Button>
            <Button onClick={handleSaveDist} disabled={submitting} className="rounded-xl">Save Distribution</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Objectives */}
      <Dialog open={isObjectivesOpen} onOpenChange={setIsObjectivesOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-green-100"><FileText className="h-4 w-4 text-green-600" /></div>
              Course Objectives
            </DialogTitle>
            <DialogDescription>Define the general objective and specific objectives for this course.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid gap-1.5">
              <Label>General Objective</Label>
              <Textarea value={objectivesForm.general_objective} onChange={(e) => setObjectivesForm({ ...objectivesForm, general_objective: e.target.value })} placeholder="e.g. To introduce the basic concepts of limit, continuity, differentiation..." rows={3} className="rounded-xl border-stone-200" />
            </div>
            <div className="grid gap-1.5">
              <Label>Specific Objectives <span className="text-[#A8A29E] font-normal text-xs">(one per line)</span></Label>
              <Textarea value={objectivesForm.specific_objectives} onChange={(e) => setObjectivesForm({ ...objectivesForm, specific_objectives: e.target.value })} placeholder={`
understanding the formal definition of limit and continuity
evaluating limits of functions
determining points of discontinuity`} rows={6} className="rounded-xl border-stone-200 font-mono text-sm" />
            </div>
            {structuredObjectives.length > 0 && (
              <div className="border border-stone-200 rounded-xl overflow-hidden">
                <div className="bg-stone-100/60 px-4 py-2 border-b border-stone-200">
                  <span className="text-xs font-bold text-[#78716C] uppercase tracking-wider">Structured Objectives</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-stone-100/60">
                        <th className="text-left px-4 py-2 font-medium text-[#78716C]">Content</th>
                        <th className="text-left px-4 py-2 font-medium text-[#78716C]">Outcome</th>
                        <th className="text-center px-3 py-2 font-medium text-[#78716C] w-20">Weight</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200">
                      {structuredObjectives.map((obj, i) => (
                        <tr key={i} className="hover:bg-stone-100/60">
                          <td className="px-4 py-2.5 font-medium text-census-ink">{obj.content}</td>
                          <td className="px-4 py-2.5 text-[#78716C]">{obj.outcome}</td>
                          <td className="text-center px-3 py-2.5">
                            <Badge variant="secondary" className="text-[10px]">{obj.share}%</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsObjectivesOpen(false)} className="rounded-xl">Cancel</Button>
            <Button onClick={handleSaveObjectives} disabled={submitting} className="rounded-xl bg-green-600 hover:bg-green-700">
              {submitting ? "Saving..." : "Save Objectives"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
