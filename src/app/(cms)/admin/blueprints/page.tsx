"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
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
  FileText,
  FolderTree,
  GraduationCap,
  RefreshCw,
  Library,
  CircleDot,
  Sigma,
  LayoutDashboard,
} from "lucide-react";
import {
  blueprintApi,
  departmentApi,
  courseApi,
  type Blueprint,
  type BlueprintTheme,
  type BlueprintCourse,
  type BlueprintCoverage,
} from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { cn } from "@/lib/utils";

interface Department { id: number; name: string; }

// ─── Colors ──────────────────────────────────────────────
const COLORS = {
  blueprint: { bg: "bg-indigo-500/10", text: "text-indigo-600", icon: "text-indigo-500" },
  theme: { bg: "bg-emerald-500/10", text: "text-emerald-600", icon: "text-emerald-500" },
  course: { bg: "bg-violet-500/10", text: "text-violet-600", icon: "text-violet-500" },
};

const DOMAIN_COLORS: Record<string, { bg: string; text: string; label: string }> = {
  cognitive: { bg: "bg-blue-100", text: "text-blue-700", label: "Cog" },
  attitude: { bg: "bg-amber-100", text: "text-amber-700", label: "Att" },
  psychomotor: { bg: "bg-purple-100", text: "text-purple-700", label: "Psy" },
};

const CHART_COLORS = ["#6366F1", "#10B981", "#F59E0B", "#8B5CF6", "#EC4899", "#06B6D4", "#84CC16", "#F97316"];

// ─── Layout Wrapper ──────────────────────────────────────
function SectionHeader({ icon: Icon, title, description, action }: {
  icon: any; title: string; description?: string; action?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-600 shrink-0">
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">{title}</h2>
          {description && <p className="text-sm text-slate-500 mt-0.5">{description}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

// ─── Stat Pill ────────────────────────────────────────────
function StatPill({ label, value, color = "blue" }: { label: string; value: string | number; color?: string }) {
  const bgMap: Record<string, string> = { blue: "bg-blue-50", emerald: "bg-emerald-50", amber: "bg-amber-50", violet: "bg-violet-50", indigo: "bg-indigo-50" };
  const txMap: Record<string, string> = { blue: "text-blue-700", emerald: "text-emerald-700", amber: "text-amber-700", violet: "text-violet-700", indigo: "text-indigo-700" };
  return (
    <div className={cn("flex items-center gap-2 px-3 py-2 rounded-lg", bgMap[color] || "bg-slate-50")}>
      <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</span>
      <span className={cn("text-sm font-extrabold", txMap[color] || "text-slate-900")}>{value}</span>
    </div>
  );
}

// ─── Weight Bar ──────────────────────────────────────────
function WeightBar({ value, max = 100, color = "#6366F1", label }: { value: number; max?: number; color?: string; label?: string }) {
  const pct = Math.min((value / max) * 100, 100);
  return (
    <div className="flex items-center gap-2 group">
      {label && <span className="text-xs text-slate-500 w-16 truncate shrink-0">{label}</span>}
      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500 ease-out"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
      <span className="text-xs font-bold text-slate-700 w-10 text-right shrink-0">{value}%</span>
    </div>
  );
}

// ─── Domain Badge ────────────────────────────────────────
function DomainBadge({ domain, count }: { domain: string; count: number }) {
  const dc = DOMAIN_COLORS[domain?.toLowerCase()];
  if (!dc || count === 0) return null;
  return (
    <Badge variant="outline" className={cn("text-[10px] font-semibold border-0 gap-1", dc.bg, dc.text)}>
      <CircleDot className="h-2.5 w-2.5" />
      {dc.label} {count}
    </Badge>
  );
}

// ─── Loading Skeleton ────────────────────────────────────
function BlueprintsSkeleton() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 3 }).map((_, i) => (
        <Card key={i}><CardContent className="p-6"><Skeleton className="h-6 w-48 mb-3" /><Skeleton className="h-3 w-72 mb-4" /><Skeleton className="h-32 w-full rounded-lg" /></CardContent></Card>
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
        <div className="p-4 rounded-2xl bg-slate-100">
          <Icon className="h-10 w-10 text-slate-400" />
        </div>
        <div className="text-center max-w-sm">
          <p className="text-slate-900 font-bold text-lg">{title}</p>
          <p className="text-slate-500 text-sm mt-1">{description}</p>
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
  const [courseForm, setCourseForm] = useState({ course_id: "", weight_percentage: "", credit_hours: "3" });
  const [distForm, setDistForm] = useState({ cognitive_items: "", attitude_items: "", psychomotor_items: "" });
  const [objectivesForm, setObjectivesForm] = useState({ general_objective: "", specific_objectives: "" });
  const [structuredObjectives, setStructuredObjectives] = useState<{ content: string; outcome: string; share: number }[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [courses, setCourses] = useState<{ id: number; name: string; code?: string }[]>([]);

  // ── Data Loading ─────────────────────────────────────────
  useEffect(() => {
    setDeptLoading(true);
    departmentApi.getAll().then((res: any) => {
      const data = (res as any).data ?? res;
      setDepartments(Array.isArray(data) ? data : []);
    }).catch(() => toast.error("Failed to load departments"))
      .finally(() => setDeptLoading(false));
  }, []);

  const loadBlueprints = useCallback(() => {
    if (!selectedDeptId) return;
    setLoading(true);
    blueprintApi.tree(selectedDeptId).then((res) => {
      const data = (res as any).data ?? res;
      setBlueprints(Array.isArray(data) ? data : []);
    }).catch(() => toast.error("Failed to load blueprints"))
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
    theme.courses?.reduce((sum, c) => sum + (c.credit_hours || 3), 0) ?? 0;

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
        credit_hours: Number(courseForm.credit_hours) || 3,
      });
      toast.success("Course added");
      setIsCreateCourseOpen(false);
      setCourseForm({ course_id: "", weight_percentage: "", credit_hours: "3" });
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
        credit_hours: Number(courseForm.credit_hours) || 3,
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

  // ── Department Selector View ──────────────────────────────
  if (!selectedDeptId) {
    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <SectionHeader
          icon={FolderTree}
          title="Exam Blueprints"
          description="Select a department to manage its exam blueprint structure and item distribution."
        />
        <Card className="overflow-hidden border-2 border-slate-100 hover:border-indigo-200 transition-colors">
          <CardContent className="p-8">
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-indigo-100">
                  <GraduationCap className="h-6 w-6 text-indigo-600" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Choose Department</p>
                  <p className="text-slate-400 text-sm">Pick the department whose blueprint you want to configure</p>
                </div>
              </div>
              <Select onValueChange={(v) => setSelectedDeptId(Number(v))}>
                <SelectTrigger className="h-12 text-base border-2 border-slate-200 rounded-xl focus:border-indigo-400 focus:ring-indigo-200">
                  <SelectValue placeholder="Search or select a department..." />
                </SelectTrigger>
                <SelectContent className="max-h-80">
                  {deptLoading ? (
                    <div className="p-4 text-center text-sm text-slate-400">Loading departments...</div>
                  ) : departments.length === 0 ? (
                    <div className="p-4 text-center text-sm text-slate-400">No departments found</div>
                  ) : (
                    departments.map((d) => (
                      <SelectItem key={d.id} value={String(d.id)} className="py-3">
                        <div className="flex items-center gap-2">
                          <Library className="h-4 w-4 text-slate-400" />
                          <span>{safeRender(d.name)}</span>
                        </div>
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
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
            className="rounded-xl hover:bg-slate-100 shrink-0"
          >
            <ArrowLeft className="h-5 w-5 text-slate-500" />
          </Button>
          <div>
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-indigo-500/10">
                <FolderTree className="h-5 w-5 text-indigo-600" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl font-extrabold text-slate-900">Blueprints</h1>
                  <Badge variant="outline" className="text-xs text-slate-400 font-normal border-slate-200">
                    {safeRender(deptName)}
                  </Badge>
                </div>
                <p className="text-sm text-slate-500">Manage exam blueprint themes, courses, and item distribution.</p>
              </div>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadBlueprints} className="h-9 rounded-xl border-slate-200">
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

            return (
              <Card
                key={bp.id}
                className={cn(
                  "overflow-hidden border-2 transition-all duration-200",
                  isExpanded ? "border-indigo-200 shadow-md" : "border-slate-100 hover:border-slate-200 shadow-sm"
                )}
              >
                {/* Blueprint Header */}
                <div
                  className="flex items-center justify-between px-6 py-4 cursor-pointer select-none"
                  onClick={() => setExpandedBlueprint(isExpanded ? null : bp.id)}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={cn(
                      "p-2 rounded-xl transition-transform duration-200 shrink-0",
                      isExpanded ? "bg-indigo-100 scale-110" : "bg-slate-100",
                    )}>
                      {isExpanded
                        ? <ChevronDown className="h-4 w-4 text-indigo-600" />
                        : <ChevronRight className="h-4 w-4 text-slate-500" />
                      }
                    </div>
                    <Layers className={cn("h-5 w-5 shrink-0", isExpanded ? "text-indigo-600" : "text-slate-400")} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={cn("font-bold", isExpanded ? "text-indigo-900" : "text-slate-900")}>
                          {safeRender(bp.academic_year_ec)}
                        </span>
                        {bp.published_date && (
                          <Badge variant="outline" className="text-[10px] text-slate-400 border-slate-200 font-normal">
                            {bp.published_date}
                          </Badge>
                        )}
                      </div>
                      {bp.compiled_by && (
                        <p className="text-xs text-slate-400 mt-0.5">Compiled by {bp.compiled_by}</p>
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
                    <Badge variant="outline" className="text-xs font-semibold text-slate-600 border-slate-200 bg-slate-50">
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
                          <span className="text-[10px] text-slate-400 font-bold">+{bpThemes.length - 3}</span>
                        )}
                      </div>
                    )}
                    <div className="flex items-center gap-0.5 ml-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => { setBpForm({ academic_year_ec: bp.academic_year_ec, published_date: bp.published_date || "", compiled_by: bp.compiled_by || "" }); setSelectedBp(bp); setIsEditBpOpen(true); }}
                        className="p-1.5 hover:bg-indigo-50 rounded-lg transition-colors"
                        title="Edit blueprint"
                      >
                        <Pencil className="h-3.5 w-3.5 text-slate-400 hover:text-indigo-600" />
                      </button>
                      <button
                        onClick={() => { setSelectedBp(bp); setIsDeleteBpOpen(true); }}
                        className="p-1.5 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete blueprint"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-slate-400 hover:text-red-500" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Expanded Content */}
                {isExpanded && (
                  <div className="border-t border-slate-100 animate-in slide-in-from-top-1 duration-200">
                    {/* Theme List Header */}
                    <div className="px-6 py-3 bg-slate-50/80 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Target className="h-4 w-4 text-emerald-600" />
                        <span className="text-sm font-bold text-slate-700">Themes</span>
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
                        <Target className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                        <p className="text-sm text-slate-400">No themes yet. Add your first theme to start building the blueprint.</p>
                      </div>
                    ) : (
                      <>
                        {/* Weight Distribution Visual */}
                        <div className="px-6 py-4 border-b border-slate-100 bg-white">
                          <div className="flex items-center justify-between mb-2.5">
                            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Theme Weight Distribution</span>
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
                        <div className="divide-y divide-slate-100">
                          {bpThemes.map((theme) => {
                            const isThemeExpanded = expandedTheme === theme.id;
                            const tCred = themeCredits(theme);
                            const tItems = themeItems(theme);
                            const tCog = themeCog(theme);
                            const tAtt = themeAtt(theme);
                            const tPsy = themePsy(theme);

                            return (
                              <div key={theme.id} className="transition-colors hover:bg-slate-50/30">
                                {/* Theme Header */}
                                <div
                                  className="flex items-center justify-between px-6 py-3 cursor-pointer select-none"
                                  onClick={() => setExpandedTheme(isThemeExpanded ? null : theme.id)}
                                >
                                  <div className="flex items-center gap-2.5">
                                    <div className={cn(
                                      "p-1.5 rounded-lg transition-colors",
                                      isThemeExpanded ? "bg-emerald-100" : "bg-slate-100"
                                    )}>
                                      {isThemeExpanded
                                        ? <ChevronDown className="h-3.5 w-3.5 text-emerald-600" />
                                        : <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                                      }
                                    </div>
                                    <Target className={cn("h-4 w-4", isThemeExpanded ? "text-emerald-600" : "text-slate-400")} />
                                    <span className={cn("text-sm font-semibold", isThemeExpanded ? "text-emerald-900" : "text-slate-700")}>
                                      {safeRender(theme.name)}
                                    </span>
                                    <Badge className="text-[10px] font-bold bg-indigo-500/10 text-indigo-700 border-0">
                                      {Number(theme.theme_share_percentage)}%
                                    </Badge>
                                  </div>

                                  <div className="flex items-center gap-2.5">
                                    <Badge variant="outline" className="text-[10px] text-slate-500 border-slate-200">{tCred} cr</Badge>
                                    <Badge variant="outline" className="text-[10px] text-slate-500 border-slate-200 bg-slate-50">{tItems} items</Badge>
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
                                        <Pencil className="h-3 w-3 text-slate-400 hover:text-emerald-600" />
                                      </button>
                                      <button
                                        onClick={() => { setSelectedTheme(theme); setIsDeleteThemeOpen(true); }}
                                        className="p-1 hover:bg-red-50 rounded transition-colors"
                                      >
                                        <Trash2 className="h-3 w-3 text-slate-400 hover:text-red-500" />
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
                                        <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">Courses</span>
                                        <Badge variant="secondary" className="text-[10px] font-normal">{(theme.courses || []).length}</Badge>
                                      </div>
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        className="h-7 text-xs rounded-lg"
                                        onClick={() => { setCourseForm({ course_id: "", weight_percentage: "", credit_hours: "3" }); setSelectedTheme(theme); setIsCreateCourseOpen(true); }}
                                      >
                                        <Plus className="h-3 w-3 mr-1" /> Add Course
                                      </Button>
                                    </div>

                                    {(theme.courses ?? []).length === 0 ? (
                                      <div className="border border-dashed border-slate-200 rounded-xl py-6 text-center">
                                        <BookOpen className="h-6 w-6 text-slate-300 mx-auto mb-1" />
                                        <p className="text-xs text-slate-400">No courses mapped to this theme yet.</p>
                                      </div>
                                    ) : (
                                      <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                                        <div className="overflow-x-auto">
                                          <table className="w-full text-sm">
                                            <thead>
                                              <tr className="bg-slate-50 border-b border-slate-100">
                                                <th className="text-left px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">Course Name</th>
                                                <th className="text-center px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-slate-400 w-16">Cr.Hr</th>
                                                <th className="text-center px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-slate-400 w-20">Weight</th>
                                                <th className="text-center px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-slate-400 w-14">Total</th>
                                                <th className="text-center px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-slate-400 w-14">Cog</th>
                                                <th className="text-center px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-slate-400 w-14">Att</th>
                                                <th className="text-center px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-slate-400 w-14">Psy</th>
                                                <th className="text-center px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-slate-400 w-28">Actions</th>
                                              </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                              {(theme.courses ?? []).map((bc) => {
                                                const dist = bc.item_distribution;
                                                const proportion = tCred > 0 ? ((bc.credit_hours || 3) / tCred) : 0;
                                                const propPct = (proportion * Number(theme.theme_share_percentage)).toFixed(1);
                                                return (
                                                  <tr key={bc.id} className="hover:bg-slate-50/70 transition-colors group">
                                                    <td className="px-4 py-3">
                                                      <div className="flex items-center gap-2">
                                                        <div className="p-1.5 rounded-lg bg-violet-100/50 shrink-0">
                                                          <BookOpen className="h-3 w-3 text-violet-500" />
                                                        </div>
                                                        <div>
                                                          <span className="font-semibold text-slate-800 text-sm">
                                                            {safeRender(bc.course?.name ?? `Course #${bc.course_id}`)}
                                                          </span>
                                                          {bc.general_objective && (
                                                            <p className="text-[10px] text-slate-400 leading-tight mt-0.5 line-clamp-1">{bc.general_objective}</p>
                                                          )}
                                                        </div>
                                                      </div>
                                                    </td>
                                                    <td className="text-center px-3 py-3 font-medium text-slate-700">{bc.credit_hours || 3}</td>
                                                    <td className="text-center px-3 py-3">
                                                      <span className="text-xs font-bold text-indigo-600">{propPct}%</span>
                                                    </td>
                                                    <td className="text-center px-3 py-3 font-bold text-slate-800">{dist?.total_items ?? 0}</td>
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
                                                          onClick={() => { setSelectedCourse(bc); setCourseForm({ course_id: String(bc.course_id), weight_percentage: String(bc.weight_percentage), credit_hours: String(bc.credit_hours || 3) }); setSelectedTheme(theme); setIsEditCourseOpen(true); }}
                                                          className="p-1.5 hover:bg-violet-50 rounded-lg transition-colors"
                                                        >
                                                          <Pencil className="h-3.5 w-3.5 text-slate-400 hover:text-violet-600" />
                                                        </button>
                                                        <button
                                                          onClick={() => { setSelectedCourse(bc); setIsDeleteCourseOpen(true); }}
                                                          className="p-1.5 hover:bg-red-50 rounded-lg transition-colors"
                                                        >
                                                          <Trash2 className="h-3.5 w-3.5 text-slate-400 hover:text-red-500" />
                                                        </button>
                                                      </div>
                                                    </td>
                                                  </tr>
                                                );
                                              })}
                                            </tbody>
                                            <tfoot>
                                              <tr className="bg-slate-50/80 border-t-2 border-slate-200">
                                                <td className="px-4 py-3 font-bold text-slate-700 text-sm">Theme Total</td>
                                                <td className="text-center px-3 py-3 font-bold text-slate-700">{tCred}</td>
                                                <td className="text-center px-3 py-3 font-bold text-indigo-700">{Number(theme.theme_share_percentage)}%</td>
                                                <td className="text-center px-3 py-3 font-bold text-slate-800">{tItems}</td>
                                                <td className="text-center px-3 py-3 font-bold text-blue-700">{tCog}</td>
                                                <td className="text-center px-3 py-3 font-bold text-amber-700">{tAtt}</td>
                                                <td className="text-center px-3 py-3 font-bold text-purple-700">{tPsy}</td>
                                                <td></td>
                                              </tr>
                                            </tfoot>
                                          </table>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {/* Grand Total Footer */}
                        <div className="px-6 py-3.5 bg-gradient-to-r from-indigo-50/80 via-indigo-50/50 to-transparent border-t border-slate-100">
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
            <div className="grid gap-1.5"><Label>Academic Year (E.C.) *</Label><Input value={bpForm.academic_year_ec} onChange={(e) => setBpForm({ ...bpForm, academic_year_ec: e.target.value })} placeholder="e.g. 2018 E.C." className="rounded-xl border-slate-200" /></div>
            <div className="grid gap-1.5"><Label>Published Date</Label><Input value={bpForm.published_date} onChange={(e) => setBpForm({ ...bpForm, published_date: e.target.value })} placeholder="e.g. January, 2026" className="rounded-xl border-slate-200" /></div>
            <div className="grid gap-1.5"><Label>Compiled By</Label><Input value={bpForm.compiled_by} onChange={(e) => setBpForm({ ...bpForm, compiled_by: e.target.value })} placeholder="e.g. Dr. John Doe" className="rounded-xl border-slate-200" /></div>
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
            <div className="grid gap-1.5"><Label>Academic Year (E.C.)</Label><Input value={bpForm.academic_year_ec} onChange={(e) => setBpForm({ ...bpForm, academic_year_ec: e.target.value })} className="rounded-xl border-slate-200" /></div>
            <div className="grid gap-1.5"><Label>Published Date</Label><Input value={bpForm.published_date} onChange={(e) => setBpForm({ ...bpForm, published_date: e.target.value })} className="rounded-xl border-slate-200" /></div>
            <div className="grid gap-1.5"><Label>Compiled By</Label><Input value={bpForm.compiled_by} onChange={(e) => setBpForm({ ...bpForm, compiled_by: e.target.value })} className="rounded-xl border-slate-200" /></div>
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
            <div className="grid gap-1.5"><Label>Name *</Label><Input value={themeForm.name} onChange={(e) => setThemeForm({ ...themeForm, name: e.target.value })} placeholder="e.g. Analysis" className="rounded-xl border-slate-200" /></div>
            <div className="grid gap-1.5"><Label>Share Percentage *</Label><Input type="number" min="0" max="100" value={themeForm.theme_share_percentage} onChange={(e) => setThemeForm({ ...themeForm, theme_share_percentage: e.target.value })} placeholder="e.g. 37" className="rounded-xl border-slate-200" /></div>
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
            <div className="grid gap-1.5"><Label>Name</Label><Input value={themeForm.name} onChange={(e) => setThemeForm({ ...themeForm, name: e.target.value })} className="rounded-xl border-slate-200" /></div>
            <div className="grid gap-1.5"><Label>Share %</Label><Input type="number" min="0" max="100" value={themeForm.theme_share_percentage} onChange={(e) => setThemeForm({ ...themeForm, theme_share_percentage: e.target.value })} className="rounded-xl border-slate-200" /></div>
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
                <SelectTrigger className="rounded-xl border-slate-200"><SelectValue placeholder="Select course..." /></SelectTrigger>
                <SelectContent>
                  {courses.map((c) => (<SelectItem key={c.id} value={String(c.id)}>{safeRender(c.code ? `${c.code} - ${c.name}` : c.name)}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-1.5"><Label>Weight % *</Label><Input type="number" min="0" max="100" value={courseForm.weight_percentage} onChange={(e) => setCourseForm({ ...courseForm, weight_percentage: e.target.value })} placeholder="e.g. 25" className="rounded-xl border-slate-200" /></div>
              <div className="grid gap-1.5"><Label>Credit Hours</Label><Input type="number" min="1" max="10" value={courseForm.credit_hours} onChange={(e) => setCourseForm({ ...courseForm, credit_hours: e.target.value })} className="rounded-xl border-slate-200" /></div>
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
                <SelectTrigger className="rounded-xl border-slate-200"><SelectValue placeholder="Select course..." /></SelectTrigger>
                <SelectContent>
                  {courses.map((c) => (<SelectItem key={c.id} value={String(c.id)}>{safeRender(c.code ? `${c.code} - ${c.name}` : c.name)}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-1.5"><Label>Weight %</Label><Input type="number" min="0" max="100" value={courseForm.weight_percentage} onChange={(e) => setCourseForm({ ...courseForm, weight_percentage: e.target.value })} className="rounded-xl border-slate-200" /></div>
              <div className="grid gap-1.5"><Label>Credit Hours</Label><Input type="number" min="1" max="10" value={courseForm.credit_hours} onChange={(e) => setCourseForm({ ...courseForm, credit_hours: e.target.value })} className="rounded-xl border-slate-200" /></div>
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
              <Input type="number" min="0" value={distForm.cognitive_items} onChange={(e) => setDistForm({ ...distForm, cognitive_items: e.target.value })} placeholder="e.g. 6" className="rounded-xl border-slate-200" />
            </div>
            <div className="grid gap-1.5">
              <Label className="flex items-center gap-2"><div className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Attitude Items</Label>
              <Input type="number" min="0" value={distForm.attitude_items} onChange={(e) => setDistForm({ ...distForm, attitude_items: e.target.value })} placeholder="e.g. 1" className="rounded-xl border-slate-200" />
            </div>
            <div className="grid gap-1.5">
              <Label className="flex items-center gap-2"><div className="w-2.5 h-2.5 rounded-full bg-purple-500" /> Psychomotor Items</Label>
              <Input type="number" min="0" value={distForm.psychomotor_items} onChange={(e) => setDistForm({ ...distForm, psychomotor_items: e.target.value })} placeholder="e.g. 2" className="rounded-xl border-slate-200" />
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <span className="text-sm font-semibold text-slate-600">Total Items</span>
              <span className={cn(
                "text-lg font-extrabold",
                distTotal > 0 ? "text-indigo-600" : "text-slate-400"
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
              <Textarea value={objectivesForm.general_objective} onChange={(e) => setObjectivesForm({ ...objectivesForm, general_objective: e.target.value })} placeholder="e.g. To introduce the basic concepts of limit, continuity, differentiation..." rows={3} className="rounded-xl border-slate-200" />
            </div>
            <div className="grid gap-1.5">
              <Label>Specific Objectives <span className="text-slate-400 font-normal text-xs">(one per line)</span></Label>
              <Textarea value={objectivesForm.specific_objectives} onChange={(e) => setObjectivesForm({ ...objectivesForm, specific_objectives: e.target.value })} placeholder={`
understanding the formal definition of limit and continuity
evaluating limits of functions
determining points of discontinuity`} rows={6} className="rounded-xl border-slate-200 font-mono text-sm" />
            </div>
            {structuredObjectives.length > 0 && (
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-50 px-4 py-2 border-b border-slate-200">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Structured Objectives</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-50/50">
                        <th className="text-left px-4 py-2 font-medium text-slate-500">Content</th>
                        <th className="text-left px-4 py-2 font-medium text-slate-500">Outcome</th>
                        <th className="text-center px-3 py-2 font-medium text-slate-500 w-20">Weight</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {structuredObjectives.map((obj, i) => (
                        <tr key={i} className="hover:bg-slate-50/50">
                          <td className="px-4 py-2.5 font-medium text-slate-800">{obj.content}</td>
                          <td className="px-4 py-2.5 text-slate-500">{obj.outcome}</td>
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
