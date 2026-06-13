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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import {
  ArrowLeft,
  GraduationCap,
  BookOpen,
  Layers,
  Loader2,
  Plus,
  Edit,
  Trash2,
  ChevronRight,
  ListOrdered,
  Hash,
  FileQuestion,
} from "lucide-react";
import { curriculumApi, type Curriculum, type Course, type Chapter } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";

const CHAPTER_PAGE_SIZE = 5;

const extractArray = (res: any) => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (res.data && Array.isArray(res.data)) return res.data;
  if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
  return [];
};

export default function CurriculumDetailPage() {
  const params = useParams();
  const router = useRouter();
  const curriculumId = parseInt(params.id as string);

  const [curriculum, setCurriculum] = useState<Curriculum | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [courses, setCourses] = useState<Course[]>([]);
  const [coursesLoading, setCoursesLoading] = useState(false);

  const [isCourseCreateOpen, setIsCourseCreateOpen] = useState(false);
  const [isCourseEditOpen, setIsCourseEditOpen] = useState(false);
  const [isCourseDeleteOpen, setIsCourseDeleteOpen] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [courseFormData, setCourseFormData] = useState({
    code: "",
    name: "",
    credit_hours: "",
    year_level: "",
    semester: "",
    description: "",
    learning_objectives: "",
    is_active: true,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [isChaptersOpen, setIsChaptersOpen] = useState(false);
  const [chaptersCourse, setChaptersCourse] = useState<Course | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [chaptersLoading, setChaptersLoading] = useState(false);
  const [chapterPagination, setChapterPagination] = useState({ page: 1, limit: CHAPTER_PAGE_SIZE, total: 0, totalPages: 0 });

  const [isChapterCreateOpen, setIsChapterCreateOpen] = useState(false);
  const [isChapterEditOpen, setIsChapterEditOpen] = useState(false);
  const [isChapterDeleteOpen, setIsChapterDeleteOpen] = useState(false);
  const [selectedChapter, setSelectedChapter] = useState<Chapter | null>(null);
  const [chapterFormData, setChapterFormData] = useState({
    name: "",
    order_index: "",
    description: "",
    learning_objectives: "",
    is_active: true,
  });

  const [isTopicsOpen, setIsTopicsOpen] = useState(false);
  const [topicsChapter, setTopicsChapter] = useState<Chapter | null>(null);
  const [topics, setTopics] = useState<any[]>([]);
  const [topicsLoading, setTopicsLoading] = useState(false);

  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
  const [searchQuery, setSearchQuery] = useState("");

  const PAGE_SIZE = 10;

  useEffect(() => {
    if (curriculumId) loadCurriculum();
  }, [curriculumId]);

  const loadCurriculum = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await curriculumApi.getCurriculum(curriculumId);
      setCurriculum(res as any);
      setPagination((prev) => ({ ...prev, page: 1 }));
      await loadCourses();
    } catch (err: any) {
      console.error("Failed to load curriculum:", err);
      setError("Failed to load curriculum. Please check your connection or try again.");
      toast.error("Failed to load curriculum.");
    } finally {
      setLoading(false);
    }
  };

  const loadCourses = async (query = "") => {
    try {
      setCoursesLoading(true);
      const res = await curriculumApi.getCourses(curriculumId);
      let list = extractArray(res);
      if (query) {
        const q = query.toLowerCase();
        list = list.filter((c: Course) =>
          (c.name || "").toLowerCase().includes(q) ||
          (c.code || "").toLowerCase().includes(q)
        );
      }
      setCourses(list);
      setPagination({ page: 1, limit: PAGE_SIZE, total: list.length, totalPages: Math.ceil(list.length / PAGE_SIZE) });
    } catch (err: any) {
      console.error("Failed to load courses:", err);
      toast.error("Failed to load courses.");
    } finally {
      setCoursesLoading(false);
    }
  };

  const loadChapters = async (courseId: number) => {
    try {
      setChaptersLoading(true);
      const res = await curriculumApi.getChapters(courseId);
      let list = extractArray(res);
      setChapters(list);
      setChapterPagination({ page: 1, limit: CHAPTER_PAGE_SIZE, total: list.length, totalPages: Math.ceil(list.length / CHAPTER_PAGE_SIZE) });
    } catch (err: any) {
      console.error("Failed to load chapters:", err);
      toast.error("Failed to load chapters.");
    } finally {
      setChaptersLoading(false);
    }
  };

  const loadTopics = async (chapterId: number) => {
    try {
      setTopicsLoading(true);
      const res = await curriculumApi.getChapterTopics(chapterId);
      setTopics(extractArray(res));
    } catch (err: any) {
      console.error("Failed to load topics:", err);
      toast.error("Failed to load topics.");
      setTopics([]);
    } finally {
      setTopicsLoading(false);
    }
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    loadCourses(query);
  };

  const handlePageChange = (newPage: number) => {
    setPagination((prev) => ({ ...prev, page: newPage }));
  };

  const handleChapterPageChange = (newPage: number) => {
    setChapterPagination((prev) => ({ ...prev, page: newPage }));
  };

  const paginatedCourses = courses.slice(
    (pagination.page - 1) * pagination.limit,
    pagination.page * pagination.limit
  );

  const paginatedChapters = chapters.slice(
    (chapterPagination.page - 1) * chapterPagination.limit,
    chapterPagination.page * chapterPagination.limit
  );

  const resetCourseForm = () => {
    setCourseFormData({
      code: "",
      name: "",
      credit_hours: "",
      year_level: "",
      semester: "",
      description: "",
      learning_objectives: "",
      is_active: true,
    });
    setSelectedCourse(null);
  };

  const resetChapterForm = () => {
    setChapterFormData({
      name: "",
      order_index: "",
      description: "",
      learning_objectives: "",
      is_active: true,
    });
    setSelectedChapter(null);
  };

  const openCourseCreateDialog = () => {
    resetCourseForm();
    setIsCourseCreateOpen(true);
  };

  const openCourseEditDialog = (course: Course) => {
    setSelectedCourse(course);
    setCourseFormData({
      code: course.code || "",
      name: course.name || "",
      credit_hours: course.credit_hours?.toString() || "",
      year_level: course.year_level?.toString() || "",
      semester: course.semester?.toString() || "",
      description: course.description || "",
      learning_objectives: Array.isArray(course.learning_objectives) ? course.learning_objectives.join("\n") : "",
      is_active: course.is_active,
    });
    setIsCourseEditOpen(true);
  };

  const openCourseDeleteDialog = (course: Course) => {
    setSelectedCourse(course);
    setIsCourseDeleteOpen(true);
  };

  const openChapters = (course: Course) => {
    setChaptersCourse(course);
    setIsChaptersOpen(true);
    loadChapters(course.id);
  };

  const openChapterCreateDialog = () => {
    resetChapterForm();
    setIsChapterCreateOpen(true);
  };

  const openChapterEditDialog = (chapter: Chapter) => {
    setSelectedChapter(chapter);
    setChapterFormData({
      name: chapter.name || "",
      order_index: chapter.order_index?.toString() || "",
      description: chapter.description || "",
      learning_objectives: Array.isArray(chapter.learning_objectives) ? chapter.learning_objectives.join("\n") : "",
      is_active: chapter.is_active,
    });
    setIsChapterEditOpen(true);
  };

  const openChapterDeleteDialog = (chapter: Chapter) => {
    setSelectedChapter(chapter);
    setIsChapterDeleteOpen(true);
  };

  const openTopicsDialog = async (chapter: Chapter) => {
    setTopicsChapter(chapter);
    setIsTopicsOpen(true);
    await loadTopics(chapter.id);
  };

  const handleCreateCourse = async () => {
    if (!courseFormData.name.trim()) {
      toast.error("Course name is required");
      return;
    }
    try {
      setIsSubmitting(true);
      const payload: any = {
        curriculum_id: curriculumId,
        name: courseFormData.name,
        is_active: courseFormData.is_active,
      };
      if (courseFormData.code) payload.code = courseFormData.code;
      if (courseFormData.credit_hours) payload.credit_hours = parseInt(courseFormData.credit_hours);
      if (courseFormData.year_level) payload.year_level = parseInt(courseFormData.year_level);
      if (courseFormData.semester) payload.semester = parseInt(courseFormData.semester);
      if (courseFormData.description) payload.description = courseFormData.description;
      if (courseFormData.learning_objectives.trim()) {
        payload.learning_objectives = courseFormData.learning_objectives.split("\n").filter(Boolean);
      }
      await curriculumApi.createCourse(payload);
      toast.success("Course created successfully");
      setIsCourseCreateOpen(false);
      resetCourseForm();
      loadCourses(searchQuery);
    } catch (error: any) {
      if (error.status === 405) toast.error("Create failed: The API endpoint doesn't support POST requests.");
      else if (error.status === 403) toast.error("Create failed: You don't have permission to create courses.");
      else toast.error(error.message || "Failed to create course");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateCourse = async () => {
    if (!selectedCourse) return;
    if (!courseFormData.name.trim()) {
      toast.error("Course name is required");
      return;
    }
    try {
      setIsSubmitting(true);
      const payload: any = {
        name: courseFormData.name,
        is_active: courseFormData.is_active,
      };
      if (courseFormData.code) payload.code = courseFormData.code;
      if (courseFormData.credit_hours) payload.credit_hours = parseInt(courseFormData.credit_hours);
      if (courseFormData.year_level) payload.year_level = parseInt(courseFormData.year_level);
      if (courseFormData.semester) payload.semester = parseInt(courseFormData.semester);
      if (courseFormData.description) payload.description = courseFormData.description;
      if (courseFormData.learning_objectives.trim()) {
        payload.learning_objectives = courseFormData.learning_objectives.split("\n").filter(Boolean);
      }
      await curriculumApi.updateCourse(selectedCourse.id, payload);
      toast.success("Course updated successfully");
      setIsCourseEditOpen(false);
      resetCourseForm();
      loadCourses(searchQuery);
    } catch (error: any) {
      if (error.status === 405) toast.error("Update failed: The API endpoint doesn't support PUT requests.");
      else if (error.status === 403) toast.error("Update failed: You don't have permission to update courses.");
      else toast.error(error.message || "Failed to update course");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteCourse = async () => {
    if (!selectedCourse) return;
    try {
      setIsSubmitting(true);
      await curriculumApi.deleteCourse(selectedCourse.id);
      toast.success("Course deleted successfully");
      setIsCourseDeleteOpen(false);
      loadCourses(searchQuery);
    } catch (error: any) {
      if (error.status === 405) toast.error("Delete failed: The API endpoint doesn't support DELETE requests.");
      else if (error.status === 403) toast.error("Delete failed: You don't have permission to delete courses.");
      else if (error.status === 409) toast.error("Delete failed: This course has chapters and cannot be deleted.");
      else toast.error(error.message || "Failed to delete course");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateChapter = async () => {
    if (!chaptersCourse) return;
    if (!chapterFormData.name.trim()) {
      toast.error("Chapter name is required");
      return;
    }
    try {
      setIsSubmitting(true);
      const payload: any = {
        course_id: chaptersCourse.id,
        name: chapterFormData.name,
        is_active: chapterFormData.is_active,
      };
      if (chapterFormData.order_index) payload.order_index = parseInt(chapterFormData.order_index);
      if (chapterFormData.description) payload.description = chapterFormData.description;
      if (chapterFormData.learning_objectives.trim()) {
        payload.learning_objectives = chapterFormData.learning_objectives.split("\n").filter(Boolean);
      }
      await curriculumApi.createChapter(payload);
      toast.success("Chapter created successfully");
      setIsChapterCreateOpen(false);
      resetChapterForm();
      loadChapters(chaptersCourse.id);
    } catch (error: any) {
      if (error.status === 405) toast.error("Create failed: The API endpoint doesn't support POST requests.");
      else if (error.status === 403) toast.error("Create failed: You don't have permission to create chapters.");
      else toast.error(error.message || "Failed to create chapter");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateChapter = async () => {
    if (!selectedChapter) return;
    if (!chapterFormData.name.trim()) {
      toast.error("Chapter name is required");
      return;
    }
    try {
      setIsSubmitting(true);
      const payload: any = {
        name: chapterFormData.name,
        is_active: chapterFormData.is_active,
      };
      if (chapterFormData.order_index) payload.order_index = parseInt(chapterFormData.order_index);
      if (chapterFormData.description) payload.description = chapterFormData.description;
      if (chapterFormData.learning_objectives.trim()) {
        payload.learning_objectives = chapterFormData.learning_objectives.split("\n").filter(Boolean);
      }
      await curriculumApi.updateChapter(selectedChapter.id, payload);
      toast.success("Chapter updated successfully");
      setIsChapterEditOpen(false);
      resetChapterForm();
      if (chaptersCourse) loadChapters(chaptersCourse.id);
    } catch (error: any) {
      if (error.status === 405) toast.error("Update failed: The API endpoint doesn't support PUT requests.");
      else if (error.status === 403) toast.error("Update failed: You don't have permission to update chapters.");
      else toast.error(error.message || "Failed to update chapter");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteChapter = async () => {
    if (!selectedChapter) return;
    try {
      setIsSubmitting(true);
      await curriculumApi.deleteChapter(selectedChapter.id);
      toast.success("Chapter deleted successfully");
      setIsChapterDeleteOpen(false);
      if (chaptersCourse) loadChapters(chaptersCourse.id);
    } catch (error: any) {
      if (error.status === 405) toast.error("Delete failed: The API endpoint doesn't support DELETE requests.");
      else if (error.status === 403) toast.error("Delete failed: You don't have permission to delete chapters.");
      else if (error.status === 409) toast.error("Delete failed: This chapter has linked topics and cannot be deleted.");
      else toast.error(error.message || "Failed to delete chapter");
    } finally {
      setIsSubmitting(false);
    }
  };

  const courseColumns: Column<Course>[] = [
    {
      key: "id",
      header: "ID",
      render: (item) => <span className="text-slate-500 font-mono text-xs">#{item.id}</span>,
    },
    {
      key: "code",
      header: "Code",
      render: (item) => (
        <span className="text-slate-600 text-sm font-mono">{item.code || "-"}</span>
      ),
    },
    {
      key: "name",
      header: "Course Name",
      render: (item) => (
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-indigo-500 shrink-0" />
          <span className="font-medium text-slate-900">{safeRender(item.name)}</span>
        </div>
      ),
    },
    {
      key: "credit_hours",
      header: "Credits",
      render: (item) => (
        <span className="text-slate-600 text-sm">{item.credit_hours ?? "-"}</span>
      ),
    },
    {
      key: "year_level",
      header: "Year",
      render: (item) => (
        <span className="text-slate-600 text-sm">{item.year_level ? `Year ${item.year_level}` : "-"}</span>
      ),
    },
    {
      key: "chapters_count",
      header: "Chapters",
      render: (item) => (
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-blue-500" />
          <span className="font-semibold text-slate-900">{item.chapters_count ?? 0}</span>
        </div>
      ),
    },
    {
      key: "is_active",
      header: "Status",
      render: (item) => (
        item.is_active
          ? <Badge variant="default" className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">Active</Badge>
          : <Badge variant="secondary">Inactive</Badge>
      ),
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    );
  }

  if (error || !curriculum) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <p className="text-slate-500">{error || "Curriculum not found."}</p>
        <Button variant="outline" onClick={() => router.push("/admin/curriculum")}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Curricula
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.push("/admin/curriculum")}
          className="rounded-2xl hover:bg-slate-100 shrink-0"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2 truncate">
            <GraduationCap className="h-6 w-6 text-indigo-500 shrink-0" />
            {safeRender(curriculum.name)}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage courses, chapters, and topics for this curriculum.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {curriculum.version && (
            <Badge variant="secondary">v{curriculum.version}</Badge>
          )}
          {curriculum.academic_year && (
            <Badge variant="outline">{curriculum.academic_year}</Badge>
          )}
          {curriculum.is_active
            ? <Badge variant="default" className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">Active</Badge>
            : <Badge variant="secondary">Inactive</Badge>
          }
        </div>
      </div>

      {curriculum.description && (
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-slate-600">{safeRender(curriculum.description)}</p>
          </CardContent>
        </Card>
      )}

      <AdminDataTable
        title="Courses"
        description={`${courses.length} course${courses.length !== 1 ? "s" : ""} in this curriculum.`}
        data={paginatedCourses}
        columns={courseColumns}
        loading={coursesLoading}
        pagination={pagination}
        onPageChange={handlePageChange}
        onSearch={handleSearch}
        onAdd={openCourseCreateDialog}
        onEdit={openCourseEditDialog}
        onDelete={openCourseDeleteDialog}
        addLabel="Add Course"
        emptyMessage="No courses found for this curriculum. Add one to get started."
        actions={[
          {
            label: "Chapters",
            onClick: (item) => openChapters(item),
            icon: Layers,
          },
        ]}
      />

      <Dialog open={isCourseCreateOpen} onOpenChange={setIsCourseCreateOpen}>
        <DialogContent className="sm:max-w-[550px]">
          <DialogHeader>
            <DialogTitle>Add Course</DialogTitle>
            <DialogDescription>
              Add a new course to this curriculum.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="cc-code">Course Code</Label>
                <Input
                  id="cc-code"
                  value={courseFormData.code}
                  onChange={(e) => setCourseFormData({ ...courseFormData, code: e.target.value })}
                  placeholder="e.g. CS101"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="cc-name">Name <span className="text-destructive">*</span></Label>
                <Input
                  id="cc-name"
                  value={courseFormData.name}
                  onChange={(e) => setCourseFormData({ ...courseFormData, name: e.target.value })}
                  placeholder="e.g. Introduction to Programming"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="cc-credits">Credit Hours</Label>
                <Input
                  id="cc-credits"
                  type="number"
                  min="0"
                  value={courseFormData.credit_hours}
                  onChange={(e) => setCourseFormData({ ...courseFormData, credit_hours: e.target.value })}
                  placeholder="e.g. 3"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="cc-year">Year Level</Label>
                <Select
                  value={courseFormData.year_level}
                  onValueChange={(value) => setCourseFormData({ ...courseFormData, year_level: value })}
                >
                  <SelectTrigger id="cc-year">
                    <SelectValue placeholder="Select year" />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4, 5, 6].map((y) => (
                      <SelectItem key={y} value={y.toString()}>Year {y}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="cc-semester">Semester</Label>
                <Select
                  value={courseFormData.semester}
                  onValueChange={(value) => setCourseFormData({ ...courseFormData, semester: value })}
                >
                  <SelectTrigger id="cc-semester">
                    <SelectValue placeholder="Select semester" />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2].map((s) => (
                      <SelectItem key={s} value={s.toString()}>Semester {s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="cc-desc">Description</Label>
              <Textarea
                id="cc-desc"
                value={courseFormData.description}
                onChange={(e) => setCourseFormData({ ...courseFormData, description: e.target.value })}
                placeholder="Optional description..."
                className="resize-none h-16"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="cc-objectives">Learning Objectives (one per line)</Label>
              <Textarea
                id="cc-objectives"
                value={courseFormData.learning_objectives}
                onChange={(e) => setCourseFormData({ ...courseFormData, learning_objectives: e.target.value })}
                placeholder="e.g.&#10;Understand basic programming concepts&#10;Write simple algorithms"
                className="resize-none h-20"
              />
            </div>
            <div className="flex items-center gap-3">
              <Switch
                id="cc-active"
                checked={courseFormData.is_active}
                onCheckedChange={(checked) => setCourseFormData({ ...courseFormData, is_active: checked })}
              />
              <Label htmlFor="cc-active">Active</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCourseCreateOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleCreateCourse} disabled={isSubmitting}>
              {isSubmitting ? "Creating..." : "Add Course"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isCourseEditOpen} onOpenChange={setIsCourseEditOpen}>
        <DialogContent className="sm:max-w-[550px]">
          <DialogHeader>
            <DialogTitle>Edit Course</DialogTitle>
            <DialogDescription>
              Update the details of the selected course.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="ec-code">Course Code</Label>
                <Input
                  id="ec-code"
                  value={courseFormData.code}
                  onChange={(e) => setCourseFormData({ ...courseFormData, code: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="ec-name">Name <span className="text-destructive">*</span></Label>
                <Input
                  id="ec-name"
                  value={courseFormData.name}
                  onChange={(e) => setCourseFormData({ ...courseFormData, name: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="ec-credits">Credit Hours</Label>
                <Input
                  id="ec-credits"
                  type="number"
                  min="0"
                  value={courseFormData.credit_hours}
                  onChange={(e) => setCourseFormData({ ...courseFormData, credit_hours: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="ec-year">Year Level</Label>
                <Select
                  value={courseFormData.year_level}
                  onValueChange={(value) => setCourseFormData({ ...courseFormData, year_level: value })}
                >
                  <SelectTrigger id="ec-year">
                    <SelectValue placeholder="Select year" />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4, 5, 6].map((y) => (
                      <SelectItem key={y} value={y.toString()}>Year {y}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="ec-semester">Semester</Label>
                <Select
                  value={courseFormData.semester}
                  onValueChange={(value) => setCourseFormData({ ...courseFormData, semester: value })}
                >
                  <SelectTrigger id="ec-semester">
                    <SelectValue placeholder="Select semester" />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2].map((s) => (
                      <SelectItem key={s} value={s.toString()}>Semester {s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ec-desc">Description</Label>
              <Textarea
                id="ec-desc"
                value={courseFormData.description}
                onChange={(e) => setCourseFormData({ ...courseFormData, description: e.target.value })}
                className="resize-none h-16"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ec-objectives">Learning Objectives (one per line)</Label>
              <Textarea
                id="ec-objectives"
                value={courseFormData.learning_objectives}
                onChange={(e) => setCourseFormData({ ...courseFormData, learning_objectives: e.target.value })}
                className="resize-none h-20"
              />
            </div>
            <div className="flex items-center gap-3">
              <Switch
                id="ec-active"
                checked={courseFormData.is_active}
                onCheckedChange={(checked) => setCourseFormData({ ...courseFormData, is_active: checked })}
              />
              <Label htmlFor="ec-active">Active</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCourseEditOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleUpdateCourse} disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isCourseDeleteOpen} onOpenChange={setIsCourseDeleteOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-destructive">Delete Course</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete the course <strong>{safeRender(selectedCourse?.name)}</strong>?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsCourseDeleteOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteCourse} disabled={isSubmitting}>
              {isSubmitting ? "Deleting..." : "Delete Course"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isChaptersOpen} onOpenChange={(open) => { setIsChaptersOpen(open); if (!open) setChaptersCourse(null); }}>
        <DialogContent className="sm:max-w-[700px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Layers className="h-5 w-5 text-blue-500" />
              Chapters — {safeRender(chaptersCourse?.name)}
            </DialogTitle>
            <DialogDescription>
              Manage chapters for this course. {chapters.length} chapter{chapters.length !== 1 ? "s" : ""} total.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            {chaptersLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
              </div>
            ) : paginatedChapters.length === 0 ? (
              <div className="text-center py-8 text-slate-500">
                No chapters yet. Add one to get started.
              </div>
            ) : (
              <ScrollArea className="max-h-[400px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">#</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead className="w-20">Topics</TableHead>
                      <TableHead className="w-24">Status</TableHead>
                      <TableHead className="w-32 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedChapters.map((chapter) => (
                      <TableRow key={chapter.id}>
                        <TableCell className="text-slate-500 font-mono text-xs">
                          {chapter.order_index || chapter.id}
                        </TableCell>
                        <TableCell>
                          <span className="font-medium text-slate-900">{safeRender(chapter.name)}</span>
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-xs text-blue-600 hover:text-blue-700 hover:bg-blue-50 gap-1"
                            onClick={() => openTopicsDialog(chapter)}
                          >
                            <Hash className="h-3 w-3" />
                            {chapter.topics_count ?? 0}
                          </Button>
                        </TableCell>
                        <TableCell>
                          {chapter.is_active
                            ? <Badge variant="default" className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-xs">Active</Badge>
                            : <Badge variant="secondary" className="text-xs">Inactive</Badge>
                          }
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => openChapterEditDialog(chapter)}
                            >
                              <Edit className="h-3.5 w-3.5 text-slate-500" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => openChapterDeleteDialog(chapter)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-red-500" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            )}
            {chapterPagination.totalPages > 1 && (
              <div className="flex items-center justify-between pt-4">
                <span className="text-sm text-slate-500">
                  Page {chapterPagination.page} of {chapterPagination.totalPages}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={chapterPagination.page <= 1}
                    onClick={() => handleChapterPageChange(chapterPagination.page - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={chapterPagination.page >= chapterPagination.totalPages}
                    onClick={() => handleChapterPageChange(chapterPagination.page + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </div>
          <DialogFooter className="border-t pt-4">
            <Button variant="outline" onClick={() => setIsChaptersOpen(false)}>
              Close
            </Button>
            <Button onClick={openChapterCreateDialog}>
              <Plus className="h-4 w-4 mr-2" />
              Add Chapter
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isChapterCreateOpen} onOpenChange={setIsChapterCreateOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Add Chapter</DialogTitle>
            <DialogDescription>
              Add a new chapter to {safeRender(chaptersCourse?.name)}.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="ch-order">Order Index</Label>
                <Input
                  id="ch-order"
                  type="number"
                  min="1"
                  value={chapterFormData.order_index}
                  onChange={(e) => setChapterFormData({ ...chapterFormData, order_index: e.target.value })}
                  placeholder="e.g. 1"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="ch-name">Name <span className="text-destructive">*</span></Label>
                <Input
                  id="ch-name"
                  value={chapterFormData.name}
                  onChange={(e) => setChapterFormData({ ...chapterFormData, name: e.target.value })}
                  placeholder="e.g. Variables and Data Types"
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ch-desc">Description</Label>
              <Textarea
                id="ch-desc"
                value={chapterFormData.description}
                onChange={(e) => setChapterFormData({ ...chapterFormData, description: e.target.value })}
                placeholder="Optional description..."
                className="resize-none h-16"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ch-objectives">Learning Objectives (one per line)</Label>
              <Textarea
                id="ch-objectives"
                value={chapterFormData.learning_objectives}
                onChange={(e) => setChapterFormData({ ...chapterFormData, learning_objectives: e.target.value })}
                placeholder="e.g.&#10;Understand variable declaration&#10;Differentiate data types"
                className="resize-none h-20"
              />
            </div>
            <div className="flex items-center gap-3">
              <Switch
                id="ch-active"
                checked={chapterFormData.is_active}
                onCheckedChange={(checked) => setChapterFormData({ ...chapterFormData, is_active: checked })}
              />
              <Label htmlFor="ch-active">Active</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsChapterCreateOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleCreateChapter} disabled={isSubmitting}>
              {isSubmitting ? "Creating..." : "Add Chapter"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isChapterEditOpen} onOpenChange={setIsChapterEditOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Edit Chapter</DialogTitle>
            <DialogDescription>
              Update the details of the selected chapter.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="eh-order">Order Index</Label>
                <Input
                  id="eh-order"
                  type="number"
                  min="1"
                  value={chapterFormData.order_index}
                  onChange={(e) => setChapterFormData({ ...chapterFormData, order_index: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="eh-name">Name <span className="text-destructive">*</span></Label>
                <Input
                  id="eh-name"
                  value={chapterFormData.name}
                  onChange={(e) => setChapterFormData({ ...chapterFormData, name: e.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="eh-desc">Description</Label>
              <Textarea
                id="eh-desc"
                value={chapterFormData.description}
                onChange={(e) => setChapterFormData({ ...chapterFormData, description: e.target.value })}
                className="resize-none h-16"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="eh-objectives">Learning Objectives (one per line)</Label>
              <Textarea
                id="eh-objectives"
                value={chapterFormData.learning_objectives}
                onChange={(e) => setChapterFormData({ ...chapterFormData, learning_objectives: e.target.value })}
                className="resize-none h-20"
              />
            </div>
            <div className="flex items-center gap-3">
              <Switch
                id="eh-active"
                checked={chapterFormData.is_active}
                onCheckedChange={(checked) => setChapterFormData({ ...chapterFormData, is_active: checked })}
              />
              <Label htmlFor="eh-active">Active</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsChapterEditOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleUpdateChapter} disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isChapterDeleteOpen} onOpenChange={setIsChapterDeleteOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-destructive">Delete Chapter</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete the chapter <strong>{safeRender(selectedChapter?.name)}</strong>?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsChapterDeleteOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteChapter} disabled={isSubmitting}>
              {isSubmitting ? "Deleting..." : "Delete Chapter"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isTopicsOpen} onOpenChange={(open) => { setIsTopicsOpen(open); if (!open) setTopicsChapter(null); }}>
        <DialogContent className="sm:max-w-[550px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Hash className="h-5 w-5 text-orange-500" />
              Topics — {safeRender(topicsChapter?.name)}
            </DialogTitle>
            <DialogDescription>
              Topics linked to this chapter.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            {topicsLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
              </div>
            ) : topics.length === 0 ? (
              <div className="text-center py-8 text-slate-500">
                No topics linked to this chapter yet.
              </div>
            ) : (
              <ScrollArea className="max-h-[350px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">#</TableHead>
                      <TableHead>Topic Name</TableHead>
                      <TableHead className="w-24">Difficulty</TableHead>
                      <TableHead className="w-20">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {topics.map((topic: any, idx: number) => (
                      <TableRow key={topic.id || idx}>
                        <TableCell className="text-slate-500 font-mono text-xs">
                          {topic.id || idx + 1}
                        </TableCell>
                        <TableCell>
                          <span className="font-medium text-slate-900">
                            {safeRender(topic.topic_name || topic.name || `Topic #${topic.id}`)}
                          </span>
                        </TableCell>
                        <TableCell>
                          {topic.difficulty && (
                            <Badge variant="outline" className={
                              topic.difficulty === "hard" ? "text-red-600 border-red-200" :
                              topic.difficulty === "medium" ? "text-amber-600 border-amber-200" :
                              "text-emerald-600 border-emerald-200"
                            }>
                              {topic.difficulty}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {topic.is_active
                            ? <Badge variant="default" className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-xs">Active</Badge>
                            : <Badge variant="secondary" className="text-xs">Inactive</Badge>
                          }
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            )}
          </div>
          <DialogFooter className="border-t pt-4">
            <Button variant="outline" onClick={() => setIsTopicsOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
