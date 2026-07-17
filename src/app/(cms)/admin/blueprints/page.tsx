"use client";

import React, { useState, useEffect } from "react";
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  Target,
  CheckCircle,
  AlertTriangle,
  ArrowLeft,
} from "lucide-react";
import { blueprintApi, departmentApi, type Blueprint, type BlueprintArea, type BlueprintCompetency, type BlueprintCoverage } from "@/lib/api";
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
  const [expandedArea, setExpandedArea] = useState<number | null>(null);

  const [isCreateBlueprintOpen, setIsCreateBlueprintOpen] = useState(false);
  const [isEditBlueprintOpen, setIsEditBlueprintOpen] = useState(false);
  const [isDeleteBlueprintOpen, setIsDeleteBlueprintOpen] = useState(false);
  const [selectedBlueprint, setSelectedBlueprint] = useState<Blueprint | null>(null);

  const [isCreateAreaOpen, setIsCreateAreaOpen] = useState(false);
  const [isEditAreaOpen, setIsEditAreaOpen] = useState(false);
  const [isDeleteAreaOpen, setIsDeleteAreaOpen] = useState(false);
  const [selectedArea, setSelectedArea] = useState<BlueprintArea | null>(null);

  const [isCreateCompetencyOpen, setIsCreateCompetencyOpen] = useState(false);
  const [isEditCompetencyOpen, setIsEditCompetencyOpen] = useState(false);
  const [isDeleteCompetencyOpen, setIsDeleteCompetencyOpen] = useState(false);
  const [selectedCompetency, setSelectedCompetency] = useState<BlueprintCompetency | null>(null);

  const [isCoverageOpen, setIsCoverageOpen] = useState(false);
  const [coverageData, setCoverageData] = useState<BlueprintCoverage | null>(null);

  const [blueprintForm, setBlueprintForm] = useState({ name: "", description: "" });
  const [areaForm, setAreaForm] = useState({ name: "", description: "", weight_percentage: "" });
  const [competencyForm, setCompetencyForm] = useState({ name: "", description: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetchDepartments();
  }, []);

  useEffect(() => {
    if (selectedDeptId) fetchBlueprints(selectedDeptId);
  }, [selectedDeptId]);

  const fetchDepartments = async () => {
    try {
      const res: any = await departmentApi.getAll();
      const list = Array.isArray(res) ? res : res?.data && Array.isArray(res.data) ? res.data : res?.data?.data && Array.isArray(res.data.data) ? res.data.data : [];
      setDepartments(list);
    } catch {
      toast.error("Failed to load departments");
    }
  };

  const fetchBlueprints = async (deptId: number) => {
    setLoading(true);
    try {
      const res: any = await blueprintApi.listByDepartment(deptId);
      const list = Array.isArray(res) ? res : res?.data && Array.isArray(res.data) ? res.data : res?.data?.data && Array.isArray(res.data.data) ? res.data.data : [];
      setBlueprints(list);
    } catch {
      toast.error("Failed to load blueprints");
    } finally {
      setLoading(false);
    }
  };

  const extractArray = (res: any) => {
    if (!res) return [];
    if (Array.isArray(res)) return res;
    if (res.data && Array.isArray(res.data)) return res.data;
    if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
    return [];
  };

  // Blueprint CRUD
  const handleCreateBlueprint = async () => {
    if (!blueprintForm.name.trim()) { toast.error("Name is required"); return; }
    if (!selectedDeptId) { toast.error("Select a department first"); return; }
    setIsSubmitting(true);
    try {
      await blueprintApi.create({ name: blueprintForm.name, description: blueprintForm.description, department_id: selectedDeptId });
      toast.success("Blueprint created");
      setIsCreateBlueprintOpen(false);
      setBlueprintForm({ name: "", description: "" });
      fetchBlueprints(selectedDeptId);
    } catch (e: any) {
      toast.error(e.message || "Failed to create blueprint");
    } finally { setIsSubmitting(false); }
  };

  const handleEditBlueprint = async () => {
    if (!selectedBlueprint) return;
    setIsSubmitting(true);
    try {
      await blueprintApi.update(selectedBlueprint.id, { name: blueprintForm.name, description: blueprintForm.description });
      toast.success("Blueprint updated");
      setIsEditBlueprintOpen(false);
      fetchBlueprints(selectedDeptId!);
    } catch (e: any) {
      toast.error(e.message || "Failed to update blueprint");
    } finally { setIsSubmitting(false); }
  };

  const handleDeleteBlueprint = async () => {
    if (!selectedBlueprint) return;
    setIsSubmitting(true);
    try {
      await blueprintApi.delete(selectedBlueprint.id);
      toast.success("Blueprint deleted");
      setIsDeleteBlueprintOpen(false);
      setExpandedBlueprint(null);
      fetchBlueprints(selectedDeptId!);
    } catch (e: any) {
      toast.error(e.message || "Failed to delete blueprint");
    } finally { setIsSubmitting(false); }
  };

  // Area CRUD
  const handleCreateArea = async () => {
    if (!areaForm.name.trim() || !selectedBlueprint) { toast.error("Name is required"); return; }
    setIsSubmitting(true);
    try {
      await blueprintApi.createArea({
        blueprint_id: selectedBlueprint.id,
        name: areaForm.name,
        description: areaForm.description,
        weight_percentage: parseFloat(areaForm.weight_percentage) || 0,
      });
      toast.success("Area created");
      setIsCreateAreaOpen(false);
      setAreaForm({ name: "", description: "", weight_percentage: "" });
      fetchBlueprints(selectedDeptId!);
    } catch (e: any) {
      toast.error(e.message || "Failed to create area");
    } finally { setIsSubmitting(false); }
  };

  const handleEditArea = async () => {
    if (!selectedArea) return;
    setIsSubmitting(true);
    try {
      await blueprintApi.updateArea(selectedArea.id, {
        name: areaForm.name,
        description: areaForm.description,
        weight_percentage: parseFloat(areaForm.weight_percentage) || selectedArea.weight_percentage,
      });
      toast.success("Area updated");
      setIsEditAreaOpen(false);
      fetchBlueprints(selectedDeptId!);
    } catch (e: any) {
      toast.error(e.message || "Failed to update area");
    } finally { setIsSubmitting(false); }
  };

  const handleDeleteArea = async () => {
    if (!selectedArea) return;
    setIsSubmitting(true);
    try {
      await blueprintApi.deleteArea(selectedArea.id);
      toast.success("Area deleted");
      setIsDeleteAreaOpen(false);
      setExpandedArea(null);
      fetchBlueprints(selectedDeptId!);
    } catch (e: any) {
      toast.error(e.message || "Failed to delete area");
    } finally { setIsSubmitting(false); }
  };

  // Competency CRUD
  const handleCreateCompetency = async () => {
    if (!competencyForm.name.trim() || !selectedArea) { toast.error("Name is required"); return; }
    setIsSubmitting(true);
    try {
      await blueprintApi.createCompetency({
        blueprint_area_id: selectedArea.id,
        name: competencyForm.name,
        description: competencyForm.description,
      });
      toast.success("Competency created");
      setIsCreateCompetencyOpen(false);
      setCompetencyForm({ name: "", description: "" });
      fetchBlueprints(selectedDeptId!);
    } catch (e: any) {
      toast.error(e.message || "Failed to create competency");
    } finally { setIsSubmitting(false); }
  };

  const handleEditCompetency = async () => {
    if (!selectedCompetency) return;
    setIsSubmitting(true);
    try {
      await blueprintApi.updateCompetency(selectedCompetency.id, {
        name: competencyForm.name,
        description: competencyForm.description,
      });
      toast.success("Competency updated");
      setIsEditCompetencyOpen(false);
      fetchBlueprints(selectedDeptId!);
    } catch (e: any) {
      toast.error(e.message || "Failed to update competency");
    } finally { setIsSubmitting(false); }
  };

  const handleDeleteCompetency = async () => {
    if (!selectedCompetency) return;
    setIsSubmitting(true);
    try {
      await blueprintApi.deleteCompetency(selectedCompetency.id);
      toast.success("Competency deleted");
      setIsDeleteCompetencyOpen(false);
      fetchBlueprints(selectedDeptId!);
    } catch (e: any) {
      toast.error(e.message || "Failed to delete competency");
    } finally { setIsSubmitting(false); }
  };

  // Coverage
  const handleViewCoverage = async (bp: Blueprint) => {
    try {
      const res = await blueprintApi.coverage(bp.id);
      setCoverageData(res as unknown as BlueprintCoverage);
      setIsCoverageOpen(true);
    } catch {
      toast.error("Failed to load coverage data");
    }
  };

  const selectedDept = departments.find((d) => d.id === selectedDeptId);
  const totalWeight = (blueprint: Blueprint) =>
    blueprint.areas?.reduce((sum, a) => sum + (Number(a.weight_percentage) || 0), 0) ?? 0;

  if (!selectedDeptId) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Exam Blueprints</h1>
          <p className="text-slate-500 mt-1">Select a department to manage its exam blueprints.</p>
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Layers className="h-5 w-5 text-blue-600" />
              Select Department
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Select
              value={selectedDeptId?.toString() || ""}
              onValueChange={(v) => setSelectedDeptId(parseInt(v))}
            >
              <SelectTrigger className="w-full max-w-md">
                <SelectValue placeholder="Choose a department..." />
              </SelectTrigger>
              <SelectContent>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={d.id.toString()}>
                    {safeRender(d.name)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => { setSelectedDeptId(null); setBlueprints([]); setExpandedBlueprint(null); }}>
          <ArrowLeft className="h-4 w-4 mr-1" />
          Back
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Blueprints — {safeRender(selectedDept?.name)}
          </h1>
          <p className="text-slate-500 mt-1">Manage exam blueprints, areas, and competencies.</p>
        </div>
      </div>

      <div className="flex justify-end">
        <Button onClick={() => { setBlueprintForm({ name: "", description: "" }); setIsCreateBlueprintOpen(true); }}>
          <Plus className="h-4 w-4 mr-1" />
          Create Blueprint
        </Button>
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-400">Loading blueprints...</div>
      ) : blueprints.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-slate-400">
            No blueprints found. Create one to get started.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {blueprints.map((bp) => {
            const isExpanded = expandedBlueprint === bp.id;
            const weight = totalWeight(bp);
            const weightOk = Math.abs(weight - 100) < 0.01;
            return (
              <Card key={bp.id} className="overflow-hidden">
                <div
                  className="flex items-center justify-between px-6 py-4 cursor-pointer hover:bg-slate-50 transition-colors"
                  onClick={() => setExpandedBlueprint(isExpanded ? null : bp.id)}
                >
                  <div className="flex items-center gap-3">
                    {isExpanded ? <ChevronDown className="h-5 w-5 text-slate-400" /> : <ChevronRight className="h-5 w-5 text-slate-400" />}
                    <Layers className="h-5 w-5 text-blue-600" />
                    <div>
                      <span className="font-semibold text-slate-900">{safeRender(bp.name)}</span>
                      {bp.description && <span className="text-slate-400 ml-2 text-sm">— {bp.description}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={weightOk ? "default" : "destructive"} className="text-xs">
                      {weight.toFixed(0)}% weight
                    </Badge>
                    <Badge variant="outline" className="text-xs">
                      {bp.areas?.length ?? 0} areas
                    </Badge>
                    <button
                      onClick={(e) => { e.stopPropagation(); setBlueprintForm({ name: bp.name, description: bp.description || "" }); setSelectedBlueprint(bp); setIsEditBlueprintOpen(true); }}
                      className="p-1 hover:bg-slate-100 rounded"
                    >
                      <Pencil className="h-4 w-4 text-slate-500" />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); setSelectedBlueprint(bp); setIsDeleteBlueprintOpen(true); }}
                      className="p-1 hover:bg-red-50 rounded"
                    >
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t bg-slate-50/50 px-6 py-4">
                    <div className="flex justify-between items-center mb-3">
                      <h3 className="font-medium text-slate-700">Areas</h3>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => handleViewCoverage(bp)}>
                          <BarChart3 className="h-4 w-4 mr-1" />
                          Coverage
                        </Button>
                        <Button size="sm" onClick={() => { setSelectedBlueprint(bp); setAreaForm({ name: "", description: "", weight_percentage: "" }); setIsCreateAreaOpen(true); }}>
                          <Plus className="h-4 w-4 mr-1" />
                          Add Area
                        </Button>
                      </div>
                    </div>

                    {(!bp.areas || bp.areas.length === 0) ? (
                      <p className="text-sm text-slate-400 py-4">No areas defined. Add an area to start building the blueprint.</p>
                    ) : (
                      <div className="space-y-3">
                        {bp.areas.map((area) => {
                          const areaExpanded = expandedArea === area.id;
                          return (
                            <div key={area.id} className="bg-white rounded-lg border border-slate-200 overflow-hidden">
                              <div
                                className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-slate-50"
                                onClick={() => setExpandedArea(areaExpanded ? null : area.id)}
                              >
                                <div className="flex items-center gap-2">
                                  {areaExpanded ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronRight className="h-4 w-4 text-slate-400" />}
                                  <Target className="h-4 w-4 text-emerald-600" />
                                  <span className="font-medium text-slate-800 text-sm">{safeRender(area.name)}</span>
                                  <Badge variant="secondary" className="text-xs">{area.weight_percentage}%</Badge>
                                  {area.questions_count !== undefined && (
                                    <span className="text-xs text-slate-400">{area.questions_count} questions</span>
                                  )}
                                </div>
                                <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                                  <button onClick={() => { setSelectedArea(area); setAreaForm({ name: area.name, description: area.description || "", weight_percentage: area.weight_percentage.toString() }); setIsEditAreaOpen(true); }} className="p-1 hover:bg-slate-100 rounded"><Pencil className="h-3.5 w-3.5 text-slate-500" /></button>
                                  <button onClick={() => { setSelectedArea(area); setIsDeleteAreaOpen(true); }} className="p-1 hover:bg-red-50 rounded"><Trash2 className="h-3.5 w-3.5 text-red-500" /></button>
                                </div>
                              </div>

                              {areaExpanded && (
                                <div className="border-t bg-slate-50/50 px-4 py-3">
                                  <div className="flex justify-between items-center mb-2">
                                    <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">Competencies</span>
                                    <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => { setSelectedArea(area); setCompetencyForm({ name: "", description: "" }); setIsCreateCompetencyOpen(true); }}>
                                      <Plus className="h-3 w-3 mr-1" />
                                      Add
                                    </Button>
                                  </div>
                                  {(!area.competencies || area.competencies.length === 0) ? (
                                    <p className="text-xs text-slate-400 py-2">No competencies defined.</p>
                                  ) : (
                                    <div className="space-y-1">
                                      {area.competencies.map((comp) => (
                                        <div key={comp.id} className="flex items-center justify-between px-3 py-2 bg-white rounded border border-slate-100">
                                          <div className="flex items-center gap-2">
                                            <CheckCircle className="h-3.5 w-3.5 text-slate-400" />
                                            <span className="text-sm text-slate-700">{safeRender(comp.name)}</span>
                                            {comp.questions_count !== undefined && (
                                              <span className="text-xs text-slate-400">({comp.questions_count})</span>
                                            )}
                                          </div>
                                          <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                                            <button onClick={() => { setSelectedCompetency(comp); setCompetencyForm({ name: comp.name, description: comp.description || "" }); setIsEditCompetencyOpen(true); }} className="p-1 hover:bg-slate-100 rounded"><Pencil className="h-3 w-3 text-slate-400" /></button>
                                            <button onClick={() => { setSelectedCompetency(comp); setIsDeleteCompetencyOpen(true); }} className="p-1 hover:bg-red-50 rounded"><Trash2 className="h-3 w-3 text-red-400" /></button>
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

      {/* Blueprint Dialogs */}
      <Dialog open={isCreateBlueprintOpen} onOpenChange={setIsCreateBlueprintOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Create Blueprint</DialogTitle>
            <DialogDescription>Define a new exam blueprint for {safeRender(selectedDept?.name)}.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Name <span className="text-destructive">*</span></Label>
              <Input value={blueprintForm.name} onChange={(e) => setBlueprintForm({ ...blueprintForm, name: e.target.value })} placeholder="e.g. Nursing Exit Exam" />
            </div>
            <div className="grid gap-2">
              <Label>Description</Label>
              <Textarea value={blueprintForm.description} onChange={(e) => setBlueprintForm({ ...blueprintForm, description: e.target.value })} placeholder="Optional description..." className="resize-none h-20" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateBlueprintOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button onClick={handleCreateBlueprint} disabled={isSubmitting}>{isSubmitting ? "Creating..." : "Create Blueprint"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditBlueprintOpen} onOpenChange={setIsEditBlueprintOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Edit Blueprint</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Name <span className="text-destructive">*</span></Label>
              <Input value={blueprintForm.name} onChange={(e) => setBlueprintForm({ ...blueprintForm, name: e.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label>Description</Label>
              <Textarea value={blueprintForm.description} onChange={(e) => setBlueprintForm({ ...blueprintForm, description: e.target.value })} className="resize-none h-20" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditBlueprintOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button onClick={handleEditBlueprint} disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Save Changes"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isDeleteBlueprintOpen} onOpenChange={setIsDeleteBlueprintOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-destructive">Delete Blueprint</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{safeRender(selectedBlueprint?.name)}</strong>? All areas and competencies will be lost.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsDeleteBlueprintOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button variant="destructive" onClick={handleDeleteBlueprint} disabled={isSubmitting}>{isSubmitting ? "Deleting..." : "Delete Blueprint"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Area Dialogs */}
      <Dialog open={isCreateAreaOpen} onOpenChange={setIsCreateAreaOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Add Area</DialogTitle>
            <DialogDescription>Add a new blueprint area with a weight percentage.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Name <span className="text-destructive">*</span></Label>
              <Input value={areaForm.name} onChange={(e) => setAreaForm({ ...areaForm, name: e.target.value })} placeholder="e.g. Anatomy & Physiology" />
            </div>
            <div className="grid gap-2">
              <Label>Weight % <span className="text-destructive">*</span></Label>
              <Input type="number" min="0" max="100" value={areaForm.weight_percentage} onChange={(e) => setAreaForm({ ...areaForm, weight_percentage: e.target.value })} placeholder="e.g. 40" />
            </div>
            <div className="grid gap-2">
              <Label>Description</Label>
              <Textarea value={areaForm.description} onChange={(e) => setAreaForm({ ...areaForm, description: e.target.value })} className="resize-none h-20" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateAreaOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button onClick={handleCreateArea} disabled={isSubmitting}>{isSubmitting ? "Creating..." : "Add Area"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditAreaOpen} onOpenChange={setIsEditAreaOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Edit Area</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Name <span className="text-destructive">*</span></Label>
              <Input value={areaForm.name} onChange={(e) => setAreaForm({ ...areaForm, name: e.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label>Weight %</Label>
              <Input type="number" min="0" max="100" value={areaForm.weight_percentage} onChange={(e) => setAreaForm({ ...areaForm, weight_percentage: e.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label>Description</Label>
              <Textarea value={areaForm.description} onChange={(e) => setAreaForm({ ...areaForm, description: e.target.value })} className="resize-none h-20" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditAreaOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button onClick={handleEditArea} disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Save Changes"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isDeleteAreaOpen} onOpenChange={setIsDeleteAreaOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-destructive">Delete Area</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{safeRender(selectedArea?.name)}</strong>?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsDeleteAreaOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button variant="destructive" onClick={handleDeleteArea} disabled={isSubmitting}>{isSubmitting ? "Deleting..." : "Delete Area"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Competency Dialogs */}
      <Dialog open={isCreateCompetencyOpen} onOpenChange={setIsCreateCompetencyOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Add Competency</DialogTitle>
            <DialogDescription>Add a competency to <strong>{safeRender(selectedArea?.name)}</strong>.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Name <span className="text-destructive">*</span></Label>
              <Input value={competencyForm.name} onChange={(e) => setCompetencyForm({ ...competencyForm, name: e.target.value })} placeholder="e.g. Identify skeletal system components" />
            </div>
            <div className="grid gap-2">
              <Label>Description</Label>
              <Textarea value={competencyForm.description} onChange={(e) => setCompetencyForm({ ...competencyForm, description: e.target.value })} className="resize-none h-20" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateCompetencyOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button onClick={handleCreateCompetency} disabled={isSubmitting}>{isSubmitting ? "Creating..." : "Add Competency"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditCompetencyOpen} onOpenChange={setIsEditCompetencyOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Edit Competency</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Name <span className="text-destructive">*</span></Label>
              <Input value={competencyForm.name} onChange={(e) => setCompetencyForm({ ...competencyForm, name: e.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label>Description</Label>
              <Textarea value={competencyForm.description} onChange={(e) => setCompetencyForm({ ...competencyForm, description: e.target.value })} className="resize-none h-20" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditCompetencyOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button onClick={handleEditCompetency} disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Save Changes"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isDeleteCompetencyOpen} onOpenChange={setIsDeleteCompetencyOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-destructive">Delete Competency</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{safeRender(selectedCompetency?.name)}</strong>?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsDeleteCompetencyOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button variant="destructive" onClick={handleDeleteCompetency} disabled={isSubmitting}>{isSubmitting ? "Deleting..." : "Delete"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Coverage Dialog */}
      <Dialog open={isCoverageOpen} onOpenChange={setIsCoverageOpen}>
        <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-blue-600" />
              Blueprint Coverage
            </DialogTitle>
            <DialogDescription>{safeRender(coverageData?.blueprint?.name)}</DialogDescription>
          </DialogHeader>
          {coverageData && (
            <div className="space-y-4 py-2">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-blue-600" />
                  <span className="text-sm font-medium">{coverageData.total_questions} total questions</span>
                </div>
              </div>
              {coverageData.areas.map((area) => (
                <div key={area.id} className="bg-slate-50 rounded-lg p-4 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-medium text-slate-800">{safeRender(area.name)}</span>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">{area.weight_percentage}%</Badge>
                      <Badge variant="outline">{area.question_count} questions</Badge>
                    </div>
                  </div>
                  {area.competencies.length > 0 && (
                    <div className="pl-4 space-y-1">
                      {area.competencies.map((comp) => (
                        <div key={comp.id} className="flex justify-between text-sm text-slate-600">
                          <span>{safeRender(comp.name)}</span>
                          <span className="text-slate-400">{comp.question_count}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
