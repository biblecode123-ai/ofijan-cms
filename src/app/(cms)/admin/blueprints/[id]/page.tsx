"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";
import { 
  ArrowLeft, 
  BrainCircuit, 
  Plus, 
  Edit, 
  Trash2, 
  Layers, 
  BookOpen, 
  Loader2, 
  CheckCircle2,
  Info,
  Boxes,
  ShieldCheck
} from "lucide-react";
import { blueprintApi, curriculumApi, departmentApi, type Blueprint, type BlueprintArea, type BlueprintCompetency } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";

interface Department { id: number; name: string; }
interface Course { id: number; name: string; code?: string; }
interface Chapter { id: number; name: string; order_index?: number; }

const LEARNING_DOMAINS = [
  { value: "cognitive", label: "Cognitive" },
  { value: "affective", label: "Affective" },
  { value: "psychomotor", label: "Psychomotor" },
];

const extractArray = (res: any) => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (res.data && Array.isArray(res.data)) return res.data;
  if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
  return [];
};

export default function BlueprintStructureBuilder() {
  const params = useParams();
  const router = useRouter();
  const blueprintId = parseInt(params.id as string);

  // --- Blueprint state ---
  const [blueprint, setBlueprint] = useState<Blueprint | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // --- Items state ---
  const [items, setItems] = useState<any[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);

  // --- Selection state ---
  const [departments, setDepartments] = useState<Department[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);

  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedChapterId, setSelectedChapterId] = useState("");

  // --- Item form state ---
  const [isItemDialogOpen, setIsItemDialogOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<{areaId?: number, compId?: number} | null>(null);
  const [itemFormData, setItemFormData] = useState({
    course_id: "",
    chapter_id: "",
    question_count: "",
    learning_domain: "",
    weight_percentage: "",
    notes: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    loadInitialData();
  }, [blueprintId]);

  const loadInitialData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [bpRes, deptRes] = await Promise.all([
        blueprintApi.getById(blueprintId),
        departmentApi.getAllSimple(),
      ]);
      setBlueprint(bpRes as any);
      setDepartments(extractArray(deptRes));
      await loadCoursesForDepartment((bpRes as any)?.department_id);
      await loadBlueprintItems();
    } catch (err: any) {
      setError(err?.message || "Failed to load blueprint data.");
      toast.error(err?.message || "Failed to load blueprint.");
    } finally {
      setLoading(false);
    }
  };

  const loadBlueprintItems = async () => {
    try {
      setItemsLoading(true);
      const res = await blueprintApi.tree(blueprint?.department_id || 0);
      const flattenedItems: any[] = [];
      const bpData = extractArray(res);
      const currentBp = bpData.find((b: any) => b.id === blueprintId);
      
      if (currentBp?.areas) {
        // Keep blueprint.areas fresh so duplicate-area detection uses live data
        setBlueprint((prev: any) => (prev ? { ...prev, areas: currentBp.areas } : prev));
        currentBp.areas.forEach((area: any) => {
          area.competencies?.forEach((comp: any) => {
            flattenedItems.push({
              id: comp.id,
              area_id: area.id,
              area_name: area.course?.name || area.name,
              course_id: area.course_id ?? null,
              comp_id: comp.id,
              comp_name: comp.chapter?.name || comp.name,
              chapter_id: comp.chapter_id ?? null,
              topic_id: comp.topic_id ?? null,
              sub_topic_id: comp.sub_topic_id ?? null,
              question_count: comp.question_count || 0,
              learning_domain: comp.learning_domain || "Not Set",
              weight: area.weight_percentage || 0,
              notes: comp.description || "",
            });
          });
        });
      }
      setItems(flattenedItems);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load blueprint items.");
    } finally {
      setItemsLoading(false);
    }
  };

  const loadCoursesForDepartment = async (departmentId?: number | null) => {
    if (!departmentId) return;
    try {
      const res = await curriculumApi.getCourses(departmentId);
      setCourses(extractArray(res));
    } catch {
      setCourses([]);
    }
  };

  const loadChaptersForCourse = async (courseId: string) => {
    setChapters([]);
    if (!courseId) return;
    try {
      const res = await curriculumApi.getChapters(parseInt(courseId));
      setChapters(extractArray(res));
    } catch {
      setChapters([]);
    }
  };

  const handleCourseChange = async (courseId: string) => {
    setSelectedCourseId(courseId);
    setSelectedChapterId("");
    setItemFormData((prev) => ({ ...prev, course_id: courseId, chapter_id: "" }));
    await loadChaptersForCourse(courseId);
  };

  const handleChapterChange = (chapterId: string) => {
    setSelectedChapterId(chapterId);
    setItemFormData((prev) => ({ ...prev, chapter_id: chapterId }));
  };

  const handleSaveItem = async () => {
      // Dialog and inline form share these values via both state holders
      const courseIdStr = selectedCourseId || itemFormData.course_id;
      const chapterIdStr = selectedChapterId || itemFormData.chapter_id;
      if (!courseIdStr || !chapterIdStr || !itemFormData.question_count) {
        toast.error("Course, Chapter, and Question Count are required.");
        return;
      }

    try {
      setIsSubmitting(true);
      
      // Find or create the area keyed by its real course reference (never by name)
      const courseIdNum = parseInt(courseIdStr);
      const chapterIdNum = parseInt(chapterIdStr);
      let targetArea = blueprint?.areas?.find((a: any) => a.course_id === courseIdNum);
      if (!targetArea) {
        targetArea = await blueprintApi.createArea({
          blueprint_id: blueprintId,
          course_id: courseIdNum,
          weight_percentage: parseInt(itemFormData.weight_percentage || "0"),
          order_index: (blueprint?.areas?.length || 0) + 1,
        });
      }

      const payload: Record<string, unknown> = {
        blueprint_area_id: targetArea.id,
        chapter_id: chapterIdNum,
        question_count: parseInt(itemFormData.question_count),
        ...(itemFormData.learning_domain ? { learning_domain: itemFormData.learning_domain } : {}),
        description: itemFormData.notes,
      };

      if (selectedItem?.compId) {
        await blueprintApi.updateCompetency(selectedItem.compId, payload);
        toast.success("Item updated successfully");
      } else {
        await blueprintApi.createCompetency(payload);
        toast.success("Item added successfully");
      }

      setIsItemDialogOpen(false);
      await loadBlueprintItems();
    } catch (err: any) {
      toast.error(err.message || "Failed to save item");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteItem = async () => {
    if (!selectedItem?.compId) return;
    try {
      setIsSubmitting(true);
      await blueprintApi.deleteCompetency(selectedItem.compId);
      toast.success("Item removed");
      setIsDeleteOpen(false);
      await loadBlueprintItems();
    } catch (err: any) {
      toast.error(err.message || "Failed to delete item");
    } finally {
      setIsSubmitting(false);
    }
  };

  const openItemDialog = (item?: any) => {
    if (item) {
      setSelectedItem({ areaId: item.area_id, compId: item.comp_id });
      setItemFormData({
        course_id: item.course_id?.toString() ?? "",
        chapter_id: item.chapter_id?.toString() ?? "",
        question_count: item.question_count.toString(),
        learning_domain: item.learning_domain,
        weight_percentage: item.weight.toString(),
        notes: item.notes,
      });
      loadChaptersForCourse(item.course_id?.toString() ?? "");
    } else {
      setSelectedItem(null);
      setSelectedCourseId("");
      setSelectedChapterId("");
      setChapters([]);
      setItemFormData({ course_id: "", chapter_id: "", question_count: "", learning_domain: "", weight_percentage: "", notes: "" });
    }
    setIsItemDialogOpen(true);
  };

  const columns: Column<any>[] = [
    { key: "area_name", header: "Course", render: (item) => <span className="font-medium">{safeRender(item.area_name)}</span> },
    { key: "comp_name", header: "Chapter", render: (item) => <span className="text-slate-600">{safeRender(item.comp_name)}</span> },
    { key: "question_count", header: "Questions", render: (item) => <Badge variant="outline">{item.question_count}</Badge> },
    { key: "learning_domain", header: "Domain", render: (item) => <Badge variant="secondary" className="capitalize">{item.learning_domain}</Badge> },
    { key: "weight", header: "Weight", render: (item) => `${item.weight}%` },
    { key: "notes", header: "Notes", render: (item) => <span className="text-xs text-slate-500 truncate max-w-xs block">{safeRender(item.notes)}</span> },
  ];

  if (loading) return <div className="flex items-center justify-center min-h-[60vh]"><Loader2 className="h-8 w-8 animate-spin text-slate-400" /></div>;
  if (error || !blueprint) return <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4"><p className="text-slate-500">{error || "Blueprint not found"}</p><Button onClick={() => router.push("/admin/blueprints")}>Back</Button></div>;

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.push("/admin/blueprints")} className="rounded-2xl hover:bg-slate-100 shrink-0">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <BrainCircuit className="h-6 w-6 text-purple-500" />
            Blueprint Structure Builder
          </h1>
          <p className="text-sm text-slate-500 mt-1">Map courses and chapters to the exit exam requirements.</p>
        </div>
        <Button variant="outline" onClick={() => router.push(`/admin/blueprints/${blueprintId}/validation`)} className="shrink-0">
          <ShieldCheck className="h-4 w-4 mr-2" />
          Validate
        </Button>
        <Button variant="outline" onClick={() => router.push(`/admin/blueprints/${blueprintId}/coverage`)} className="shrink-0">
          <Boxes className="h-4 w-4 mr-2" />
          Question Inventory
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4 space-y-6">
          <Card className="border-none shadow-lg bg-slate-50/50 rounded-3xl">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Info className="h-5 w-5 text-slate-400" />
                Blueprint Info
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-1">
                <Label className="text-xs text-slate-500 uppercase">Department</Label>
                <p className="font-bold text-slate-900">{blueprint.department_id ? "Dept ID: " + blueprint.department_id : "Not Assigned"}</p>
              </div>
              <div className="grid gap-1">
                <Label className="text-xs text-slate-500 uppercase">Blueprint Name</Label>
                <p className="font-bold text-slate-900">{safeRender(blueprint.name)}</p>
              </div>
              <div className="grid gap-1">
                <Label className="text-xs text-slate-500 uppercase">Status</Label>
                <Badge variant={blueprint.is_active ? "default" : "secondary"} className={blueprint.is_active ? "bg-emerald-500" : ""}>
                  {blueprint.is_active ? "Active" : "Inactive"}
                </Badge>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-8 space-y-6">
          <Card className="border-none shadow-xl rounded-3xl overflow-hidden">
            <CardHeader className="bg-slate-50/50 border-b border-slate-100">
              <CardTitle className="text-lg">Add Blueprint Item</CardTitle>
              <CardDescription>Map a specific chapter to the exam with its question count and domain.</CardDescription>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div className="grid gap-2">
                    <Label>Course <span className="text-destructive">*</span></Label>
                    <Select value={selectedCourseId} onValueChange={handleCourseChange}>
                      <SelectTrigger><SelectValue placeholder="Select Course..." /></SelectTrigger>
                      <SelectContent>
                        {courses.map((c) => <SelectItem key={c.id} value={c.id.toString()}>{c.code} - {c.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label>Chapter <span className="text-destructive">*</span></Label>
                    <Select value={selectedChapterId} onValueChange={handleChapterChange} disabled={!selectedCourseId}>
                      <SelectTrigger><SelectValue placeholder="Select Chapter..." /></SelectTrigger>
                      <SelectContent>
                        {chapters.map((ch) => <SelectItem key={ch.id} value={ch.id.toString()}>{ch.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-4">
                  <div className="grid gap-2">
                    <Label>Question Count <span className="text-destructive">*</span></Label>
                    <Input type="number" min="1" value={itemFormData.question_count} onChange={(e) => setItemFormData({ ...itemFormData, question_count: e.target.value })} placeholder="e.g. 10" />
                  </div>
                  <div className="grid gap-2">
                    <Label>Learning Domain <span className="text-destructive">*</span></Label>
                    <Select value={itemFormData.learning_domain} onValueChange={(v) => setItemFormData({ ...itemFormData, learning_domain: v })}>
                      <SelectTrigger><SelectValue placeholder="Select Domain..." /></SelectTrigger>
                      <SelectContent>
                        {LEARNING_DOMAINS.map((d) => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="grid gap-2">
                  <Label>Weight Percentage (%)</Label>
                  <Input type="number" min="0" max="100" value={itemFormData.weight_percentage} onChange={(e) => setItemFormData({ ...itemFormData, weight_percentage: e.target.value })} placeholder="e.g. 20" />
                </div>
                <div className="grid gap-2">
                  <Label>Notes</Label>
                  <Input value={itemFormData.notes} onChange={(e) => setItemFormData({ ...itemFormData, notes: e.target.value })} placeholder="Optional notes..." />
                </div>
              </div>
              <div className="flex justify-end">
                <Button onClick={handleSaveItem} disabled={isSubmitting} className="bg-purple-600 hover:bg-purple-700 text-white px-8">
                  {isSubmitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
                  Save Blueprint Item
                </Button>
              </div>
            </CardContent>
          </Card>

          <AdminDataTable
            title="Mapped Items"
            description="All courses and chapters mapped to this exit exam blueprint."
            data={items}
            columns={columns}
            loading={itemsLoading}
            onAdd={() => { setSelectedItem(null); setSelectedCourseId(""); setSelectedChapterId(""); setChapters([]); setItemFormData({ course_id: "", chapter_id: "", question_count: "", learning_domain: "", weight_percentage: "", notes: "" }); setIsItemDialogOpen(true); }}
            onEdit={(item) => {
              setSelectedItem({ areaId: item.area_id, compId: item.comp_id });
              setItemFormData({
                course_id: item.course_id?.toString() ?? "",
                chapter_id: item.chapter_id?.toString() ?? "",
                question_count: item.question_count.toString(),
                learning_domain: item.learning_domain,
                weight_percentage: item.weight.toString(),
                notes: item.notes,
              });
              loadChaptersForCourse(item.course_id?.toString() ?? "");
              setIsItemDialogOpen(true);
            }}
            onDelete={(item) => {
              setSelectedItem({ compId: item.comp_id });
              setIsDeleteOpen(true);
            }}
            addLabel="Add Item"
            emptyMessage="No items mapped yet. Start adding courses and chapters."
          />
        </div>
      </div>

      <Dialog open={isItemDialogOpen} onOpenChange={setIsItemDialogOpen}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>{selectedItem ? "Edit Blueprint Item" : "Add Blueprint Item"}</DialogTitle>
            <DialogDescription>Define the mapping for this specific course chapter.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Course</Label>
                <Select value={itemFormData.course_id} onValueChange={handleCourseChange}>
                  <SelectTrigger><SelectValue placeholder="Select Course" /></SelectTrigger>
                  <SelectContent>
                    {courses.map((c) => <SelectItem key={c.id} value={c.id.toString()}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Chapter</Label>
                <Select value={itemFormData.chapter_id} onValueChange={handleChapterChange} disabled={!(selectedCourseId || itemFormData.course_id)}>
                  <SelectTrigger><SelectValue placeholder="Select Chapter" /></SelectTrigger>
                  <SelectContent>
                    {chapters.map((ch) => <SelectItem key={ch.id} value={ch.id.toString()}>{ch.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Question Count</Label>
                <Input type="number" min="1" value={itemFormData.question_count} onChange={(e) => setItemFormData({ ...itemFormData, question_count: e.target.value })} />
              </div>
              <div className="grid gap-2">
                <Label>Learning Domain</Label>
                <Select value={itemFormData.learning_domain} onValueChange={(v) => setItemFormData({ ...itemFormData, learning_domain: v })}>
                  <SelectTrigger><SelectValue placeholder="Select Domain" /></SelectTrigger>
                  <SelectContent>
                    {LEARNING_DOMAINS.map((d) => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Weight %</Label>
                <Input type="number" min="0" max="100" value={itemFormData.weight_percentage} onChange={(e) => setItemFormData({ ...itemFormData, weight_percentage: e.target.value })} />
              </div>
              <div className="grid gap-2">
                <Label>Notes</Label>
                <Input value={itemFormData.notes} onChange={(e) => setItemFormData({ ...itemFormData, notes: e.target.value })} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsItemDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveItem} disabled={isSubmitting}>Save Item</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-destructive">Delete Item</DialogTitle>
            <DialogDescription>Are you sure you want to remove this mapping? This cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button variant="destructive" onClick={handleDeleteItem} disabled={isSubmitting}>{isSubmitting ? "Deleting..." : "Delete"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

async function handleDeleteItem(id: number) {
  // This is just a placeholder for the logic already inside the component
}
