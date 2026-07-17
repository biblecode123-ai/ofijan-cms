"use client";

import React, { useState, useEffect, useCallback } from "react";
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
import { Separator } from "@/components/ui/separator";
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
  AlertTriangle,
  ArrowLeft,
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

interface Department {
  id: number;
  name: string;
}

export default function AdminBlueprintsPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedDeptId, setSelectedDeptId] = useState<number | null>(null);
  const [blueprints, setBlueprints] = useState<Blueprint[]>([]);
  const [loading, setLoading] = useState(false);
  const [expandedBlueprint, setExpandedBlueprint] = useState<number | null>(null);
  const [expandedTheme, setExpandedTheme] = useState<number | null>(null);

  // Dialog states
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

  const [isCoverageOpen, setIsCoverageOpen] = useState(false);
  const [coverageData, setCoverageData] = useState<BlueprintCoverage | null>(null);

  // Forms
  const [bpForm, setBpForm] = useState({ academic_year_ec: "", published_date: "", compiled_by: "" });
  const [themeForm, setThemeForm] = useState({ name: "", theme_share_percentage: "" });
  const [courseForm, setCourseForm] = useState({ course_id: "", weight_percentage: "" });
  const [distForm, setDistForm] = useState({ cognitive_items: "", attitude_items: "", psychomotor_items: "" });

  const [submitting, setSubmitting] = useState(false);
  const [courses, setCourses] = useState<{ id: number; name: string; code?: string }[]>([]);

  // Load departments
  useEffect(() => {
    departmentApi.getAll().then((res) => {
      const data = (res as any).data ?? res;
      setDepartments(Array.isArray(data) ? data : []);
    }).catch(() => toast.error("Failed to load departments"));
  }, []);

  // Load blueprints when dept changes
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

  // Load courses for department
  useEffect(() => {
    if (selectedDeptId) {
      courseApi.getByDepartment(selectedDeptId).then((res: any) => {
        const data = res?.data ?? res;
        setCourses(Array.isArray(data) ? data : []);
      }).catch(() => {});
    }
  }, [selectedDeptId]);

  // Blueprint CRUD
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

  // Theme CRUD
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

  // Course CRUD
  const handleCreateCourse = async () => {
    if (!selectedTheme || !courseForm.course_id || !courseForm.weight_percentage) return;
    setSubmitting(true);
    try {
      await blueprintApi.createCourse({ blueprint_theme_id: selectedTheme.id, course_id: Number(courseForm.course_id), weight_percentage: Number(courseForm.weight_percentage) });
      toast.success("Course added to blueprint");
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
      await blueprintApi.updateCourse(selectedCourse.id, { course_id: Number(courseForm.course_id), weight_percentage: Number(courseForm.weight_percentage) });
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

  // Item Distribution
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

  // Coverage
  const handleShowCoverage = async (bp: Blueprint) => {
    try {
      const res = await blueprintApi.coverage(bp.id);
      setCoverageData((res as any).data ?? res);
      setIsCoverageOpen(true);
    } catch { toast.error("Failed to load coverage"); }
  };

  const themeTotal = (bp: Blueprint) =>
    bp.themes?.reduce((sum, t) => sum + (Number(t.theme_share_percentage) || 0), 0) ?? 0;

  if (!selectedDeptId) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Exam Blueprints</h1>
          <p className="text-slate-500 mt-1">Select a department to manage its exam blueprints.</p>
        </div>
        <Card>
          <CardContent className="p-6">
            <Label>Department</Label>
            <Select onValueChange={(v) => setSelectedDeptId(Number(v))}>
              <SelectTrigger className="mt-1">
                <SelectValue placeholder="Select department" />
              </SelectTrigger>
              <SelectContent>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={String(d.id)}>{safeRender(d.name)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      </div>
    );
  }

  const deptName = departments.find((d) => d.id === selectedDeptId)?.name ?? "";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => { setSelectedDeptId(null); setBlueprints([]); }}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Exam Blueprints</h1>
            <p className="text-slate-500 mt-1">{deptName}</p>
          </div>
        </div>
        <Button onClick={() => { setBpForm({ academic_year_ec: "", published_date: "", compiled_by: "" }); setIsCreateBpOpen(true); }}>
          <Plus className="h-4 w-4 mr-2" /> New Blueprint
        </Button>
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-500">Loading...</div>
      ) : blueprints.length === 0 ? (
        <Card><CardContent className="p-12 text-center text-slate-500">No blueprints yet. Create one to get started.</CardContent></Card>
      ) : (
        <div className="space-y-4">
          {blueprints.map((bp) => {
            const isExpanded = expandedBlueprint === bp.id;
            const tTotal = themeTotal(bp);
            const tOk = Math.abs(tTotal - 100) < 0.5;
            return (
              <Card key={bp.id}>
                <div
                  className="flex items-center justify-between px-6 py-4 cursor-pointer hover:bg-slate-50 transition-colors"
                  onClick={() => setExpandedBlueprint(isExpanded ? null : bp.id)}
                >
                  <div className="flex items-center gap-3">
                    {isExpanded ? <ChevronDown className="h-5 w-5 text-slate-400" /> : <ChevronRight className="h-5 w-5 text-slate-400" />}
                    <Layers className="h-5 w-5 text-blue-600" />
                    <div>
                      <span className="font-semibold text-slate-900">{safeRender(bp.academic_year_ec)}</span>
                      {bp.published_date && <span className="text-slate-400 ml-2 text-sm">— {bp.published_date}</span>}
                      {bp.compiled_by && <span className="text-slate-400 ml-2 text-xs">by {bp.compiled_by}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={tOk ? "default" : "destructive"} className="text-xs">
                      {tTotal.toFixed(0)}% theme weight
                    </Badge>
                    <Badge variant="outline" className="text-xs">
                      {bp.themes?.length ?? 0} themes
                    </Badge>
                    <button onClick={(e) => { e.stopPropagation(); setBpForm({ academic_year_ec: bp.academic_year_ec, published_date: bp.published_date || "", compiled_by: bp.compiled_by || "" }); setSelectedBp(bp); setIsEditBpOpen(true); }} className="p-1 hover:bg-slate-100 rounded">
                      <Pencil className="h-4 w-4 text-slate-500" />
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); setSelectedBp(bp); setIsDeleteBpOpen(true); }} className="p-1 hover:bg-red-50 rounded">
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); handleShowCoverage(bp); }} className="p-1 hover:bg-blue-50 rounded">
                      <BarChart3 className="h-4 w-4 text-blue-500" />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t px-6 py-4 space-y-3 bg-slate-50/50">
                    <div className="flex items-center justify-between">
                      <h3 className="font-medium text-slate-700">Themes</h3>
                      <Button size="sm" variant="outline" onClick={() => { setThemeForm({ name: "", theme_share_percentage: "" }); setSelectedBp(bp); setIsCreateThemeOpen(true); }}>
                        <Plus className="h-3 w-3 mr-1" /> Add Theme
                      </Button>
                    </div>
                    {(bp.themes ?? []).length === 0 ? (
                      <p className="text-sm text-slate-400">No themes yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {(bp.themes ?? []).map((theme) => {
                          const isThemeExpanded = expandedTheme === theme.id;
                          return (
                            <div key={theme.id} className="bg-white rounded-lg border">
                              <div className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-slate-50" onClick={() => setExpandedTheme(isThemeExpanded ? null : theme.id)}>
                                <div className="flex items-center gap-2">
                                  {isThemeExpanded ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronRight className="h-4 w-4 text-slate-400" />}
                                  <Target className="h-4 w-4 text-green-600" />
                                  <span className="font-medium text-slate-800">{safeRender(theme.name)}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Badge variant="secondary" className="text-xs">{Number(theme.theme_share_percentage).toFixed(1)}%</Badge>
                                  <Badge variant="outline" className="text-xs">{theme.courses?.length ?? 0} courses</Badge>
                                  <button onClick={(e) => { e.stopPropagation(); setSelectedTheme(theme); setThemeForm({ name: theme.name, theme_share_percentage: String(theme.theme_share_percentage) }); setIsEditThemeOpen(true); }} className="p-1 hover:bg-slate-100 rounded"><Pencil className="h-3 w-3 text-slate-500" /></button>
                                  <button onClick={(e) => { e.stopPropagation(); setSelectedTheme(theme); setIsDeleteThemeOpen(true); }} className="p-1 hover:bg-red-50 rounded"><Trash2 className="h-3 w-3 text-red-500" /></button>
                                </div>
                              </div>

                              {isThemeExpanded && (
                                <div className="border-t px-4 py-3 space-y-2 bg-slate-50/30">
                                  <div className="flex items-center justify-between">
                                    <span className="text-sm font-medium text-slate-600">Courses</span>
                                    <Button size="sm" variant="ghost" onClick={() => { setCourseForm({ course_id: "", weight_percentage: "" }); setSelectedTheme(theme); setIsCreateCourseOpen(true); }}>
                                      <Plus className="h-3 w-3 mr-1" /> Add Course
                                    </Button>
                                  </div>
                                  {(theme.courses ?? []).length === 0 ? (
                                    <p className="text-xs text-slate-400">No courses assigned.</p>
                                  ) : (
                                    <div className="space-y-1">
                                      {(theme.courses ?? []).map((bc) => (
                                        <div key={bc.id} className="flex items-center justify-between bg-white rounded border px-3 py-2">
                                          <div className="flex items-center gap-2">
                                            <BookOpen className="h-3 w-3 text-purple-500" />
                                            <span className="text-sm">{safeRender(bc.course?.name ?? `Course #${bc.course_id}`)}</span>
                                            <Badge variant="secondary" className="text-xs">{Number(bc.weight_percentage).toFixed(1)}%</Badge>
                                            {bc.item_distribution && (
                                              <Badge variant="outline" className="text-xs">
                                                {bc.item_distribution.total_items} items
                                              </Badge>
                                            )}
                                          </div>
                                          <div className="flex items-center gap-1">
                                            <button onClick={() => { setSelectedCourse(bc); setDistForm({ cognitive_items: String(bc.item_distribution?.cognitive_items ?? ""), attitude_items: String(bc.item_distribution?.attitude_items ?? ""), psychomotor_items: String(bc.item_distribution?.psychomotor_items ?? "") }); setIsDistOpen(true); }} className="p-1 hover:bg-blue-50 rounded" title="Item Distribution">
                                              <BarChart3 className="h-3 w-3 text-blue-500" />
                                            </button>
                                            <button onClick={() => { setSelectedCourse(bc); setCourseForm({ course_id: String(bc.course_id), weight_percentage: String(bc.weight_percentage) }); setSelectedTheme(theme); setIsEditCourseOpen(true); }} className="p-1 hover:bg-slate-100 rounded"><Pencil className="h-3 w-3 text-slate-500" /></button>
                                            <button onClick={() => { setSelectedCourse(bc); setIsDeleteCourseOpen(true); }} className="p-1 hover:bg-red-50 rounded"><Trash2 className="h-3 w-3 text-red-500" /></button>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Blueprint Dialog */}
      <Dialog open={isCreateBpOpen} onOpenChange={setIsCreateBpOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Create Blueprint</DialogTitle><DialogDescription>Define the exam blueprint for this department.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div><Label>Academic Year (E.C.) *</Label><Input value={bpForm.academic_year_ec} onChange={(e) => setBpForm({ ...bpForm, academic_year_ec: e.target.value })} placeholder="e.g. 2018 E.C." /></div>
            <div><Label>Published Date</Label><Input value={bpForm.published_date} onChange={(e) => setBpForm({ ...bpForm, published_date: e.target.value })} placeholder="e.g. January, 2026" /></div>
            <div><Label>Compiled By</Label><Input value={bpForm.compiled_by} onChange={(e) => setBpForm({ ...bpForm, compiled_by: e.target.value })} placeholder="e.g. Department Curriculum Committee" /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setIsCreateBpOpen(false)}>Cancel</Button><Button onClick={handleCreateBp} disabled={submitting}>{submitting ? "Creating..." : "Create"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Blueprint Dialog */}
      <Dialog open={isEditBpOpen} onOpenChange={setIsEditBpOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Blueprint</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Academic Year (E.C.)</Label><Input value={bpForm.academic_year_ec} onChange={(e) => setBpForm({ ...bpForm, academic_year_ec: e.target.value })} /></div>
            <div><Label>Published Date</Label><Input value={bpForm.published_date} onChange={(e) => setBpForm({ ...bpForm, published_date: e.target.value })} /></div>
            <div><Label>Compiled By</Label><Input value={bpForm.compiled_by} onChange={(e) => setBpForm({ ...bpForm, compiled_by: e.target.value })} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setIsEditBpOpen(false)}>Cancel</Button><Button onClick={handleEditBp} disabled={submitting}>{submitting ? "Saving..." : "Save"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Blueprint Dialog */}
      <Dialog open={isDeleteBpOpen} onOpenChange={setIsDeleteBpOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete Blueprint</DialogTitle><DialogDescription>This will delete the blueprint and all its themes, courses, and outcomes. This cannot be undone.</DialogDescription></DialogHeader>
          <DialogFooter><Button variant="outline" onClick={() => setIsDeleteBpOpen(false)}>Cancel</Button><Button variant="destructive" onClick={handleDeleteBp} disabled={submitting}>{submitting ? "Deleting..." : "Delete"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Theme Dialog */}
      <Dialog open={isCreateThemeOpen} onOpenChange={setIsCreateThemeOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Theme</DialogTitle><DialogDescription>Themes group related courses within a blueprint.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div><Label>Name *</Label><Input value={themeForm.name} onChange={(e) => setThemeForm({ ...themeForm, name: e.target.value })} placeholder="e.g. Microbial and Industrial Biotechnology" /></div>
            <div><Label>Theme Share % *</Label><Input type="number" min="0" max="100" value={themeForm.theme_share_percentage} onChange={(e) => setThemeForm({ ...themeForm, theme_share_percentage: e.target.value })} placeholder="e.g. 40" /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setIsCreateThemeOpen(false)}>Cancel</Button><Button onClick={handleCreateTheme} disabled={submitting}>{submitting ? "Creating..." : "Create"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Theme Dialog */}
      <Dialog open={isEditThemeOpen} onOpenChange={setIsEditThemeOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Theme</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Name</Label><Input value={themeForm.name} onChange={(e) => setThemeForm({ ...themeForm, name: e.target.value })} /></div>
            <div><Label>Theme Share %</Label><Input type="number" min="0" max="100" value={themeForm.theme_share_percentage} onChange={(e) => setThemeForm({ ...themeForm, theme_share_percentage: e.target.value })} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setIsEditThemeOpen(false)}>Cancel</Button><Button onClick={handleEditTheme} disabled={submitting}>{submitting ? "Saving..." : "Save"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Theme Dialog */}
      <Dialog open={isDeleteThemeOpen} onOpenChange={setIsDeleteThemeOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete Theme</DialogTitle><DialogDescription>This will remove the theme and all its courses.</DialogDescription></DialogHeader>
          <DialogFooter><Button variant="outline" onClick={() => setIsDeleteThemeOpen(false)}>Cancel</Button><Button variant="destructive" onClick={handleDeleteTheme} disabled={submitting}>{submitting ? "Deleting..." : "Delete"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Course Dialog */}
      <Dialog open={isCreateCourseOpen} onOpenChange={setIsCreateCourseOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Course to Theme</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Course *</Label>
              <Select value={courseForm.course_id} onValueChange={(v) => setCourseForm({ ...courseForm, course_id: v })}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Select course" /></SelectTrigger>
                <SelectContent>
                  {courses.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>{safeRender(c.code ? `${c.code} - ${c.name}` : c.name)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div><Label>Weight % *</Label><Input type="number" min="0" max="100" value={courseForm.weight_percentage} onChange={(e) => setCourseForm({ ...courseForm, weight_percentage: e.target.value })} placeholder="e.g. 15.5" /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setIsCreateCourseOpen(false)}>Cancel</Button><Button onClick={handleCreateCourse} disabled={submitting}>{submitting ? "Adding..." : "Add"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Course Dialog */}
      <Dialog open={isEditCourseOpen} onOpenChange={setIsEditCourseOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Course</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Course</Label>
              <Select value={courseForm.course_id} onValueChange={(v) => setCourseForm({ ...courseForm, course_id: v })}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {courses.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>{safeRender(c.code ? `${c.code} - ${c.name}` : c.name)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div><Label>Weight %</Label><Input type="number" min="0" max="100" value={courseForm.weight_percentage} onChange={(e) => setCourseForm({ ...courseForm, weight_percentage: e.target.value })} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setIsEditCourseOpen(false)}>Cancel</Button><Button onClick={handleEditCourse} disabled={submitting}>{submitting ? "Saving..." : "Save"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Course Dialog */}
      <Dialog open={isDeleteCourseOpen} onOpenChange={setIsDeleteCourseOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Remove Course</DialogTitle><DialogDescription>Remove this course from the theme?</DialogDescription></DialogHeader>
          <DialogFooter><Button variant="outline" onClick={() => setIsDeleteCourseOpen(false)}>Cancel</Button><Button variant="destructive" onClick={handleDeleteCourse} disabled={submitting}>{submitting ? "Removing..." : "Remove"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Item Distribution Dialog */}
      <Dialog open={isDistOpen} onOpenChange={setIsDistOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Item Distribution</DialogTitle><DialogDescription>Set the question item counts per learning domain for this course.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div><Label>Cognitive Items</Label><Input type="number" min="0" value={distForm.cognitive_items} onChange={(e) => setDistForm({ ...distForm, cognitive_items: e.target.value })} placeholder="e.g. 20" /></div>
            <div><Label>Attitude Items</Label><Input type="number" min="0" value={distForm.attitude_items} onChange={(e) => setDistForm({ ...distForm, attitude_items: e.target.value })} placeholder="e.g. 5" /></div>
            <div><Label>Psychomotor Items</Label><Input type="number" min="0" value={distForm.psychomotor_items} onChange={(e) => setDistForm({ ...distForm, psychomotor_items: e.target.value })} placeholder="e.g. 5" /></div>
            <div className="text-sm text-slate-500">
              Total: {(Number(distForm.cognitive_items) || 0) + (Number(distForm.attitude_items) || 0) + (Number(distForm.psychomotor_items) || 0)}
            </div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setIsDistOpen(false)}>Cancel</Button><Button onClick={handleSaveDist} disabled={submitting}>{submitting ? "Saving..." : "Save"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Coverage Dialog */}
      <Dialog open={isCoverageOpen} onOpenChange={setIsCoverageOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Blueprint Coverage</DialogTitle></DialogHeader>
          {coverageData && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-4 text-center">
                <div className="bg-blue-50 rounded-lg p-3"><div className="text-2xl font-bold text-blue-600">{coverageData.total_items}</div><div className="text-xs text-slate-500">Total Items</div></div>
                <div className="bg-green-50 rounded-lg p-3"><div className="text-2xl font-bold text-green-600">{coverageData.themes.length}</div><div className="text-xs text-slate-500">Themes</div></div>
                <div className="bg-purple-50 rounded-lg p-3"><div className="text-2xl font-bold text-purple-600">{coverageData.themes.reduce((s, t) => s + t.courses.length, 0)}</div><div className="text-xs text-slate-500">Courses</div></div>
              </div>
              <Separator />
              {coverageData.themes.map((theme) => (
                <div key={theme.id} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{safeRender(theme.name)}</span>
                    <Badge variant="secondary">{Number(theme.theme_share_percentage).toFixed(1)}% — {theme.total_items} items</Badge>
                  </div>
                  {theme.courses.map((c) => (
                    <div key={c.id} className="flex items-center justify-between bg-slate-50 rounded px-3 py-2 text-sm">
                      <span>{safeRender(c.course_name)}</span>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span>{Number(c.weight_percentage).toFixed(1)}%</span>
                        <span>|</span>
                        <span>C:{c.cognitive_items}</span>
                        <span>A:{c.attitude_items}</span>
                        <span>P:{c.psychomotor_items}</span>
                        <span>|</span>
                        <span>{c.total_items} items</span>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
