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
  Hash,
  ListOrdered,
  ChevronRight,
} from "lucide-react";
import {
  curriculumApi,
  type Curriculum,
  type Course,
  type Chapter,
  type CurriculumTopic,
  type SubTopic,
} from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";

const extractArray = (res: any) => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (res.data && Array.isArray(res.data)) return res.data;
  if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
  return [];
};

const INLINE_PAGE_SIZE = 5;

export default function CurriculumDetailPage() {
  const params = useParams();
  const router = useRouter();
  const curriculumId = parseInt(params.id as string);

  // --- Curriculum state ---
  const [curriculum, setCurriculum] = useState<Curriculum | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // --- Courses state ---
  const [courses, setCourses] = useState<Course[]>([]);
  const [coursesLoading, setCoursesLoading] = useState(false);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
  const [searchQuery, setSearchQuery] = useState("");
  const PAGE_SIZE = 10;

  // --- Course CRUD ---
  const [isCourseCreateOpen, setIsCourseCreateOpen] = useState(false);
  const [isCourseEditOpen, setIsCourseEditOpen] = useState(false);
  const [isCourseDeleteOpen, setIsCourseDeleteOpen] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [courseFormData, setCourseFormData] = useState({
    code: "", name: "", credit_hours: "", year_level: "", semester: "",
    description: "", learning_objectives: "", is_active: true,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // --- Chapters dialog ---
  const [isChaptersOpen, setIsChaptersOpen] = useState(false);
  const [chaptersCourse, setChaptersCourse] = useState<Course | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [chaptersLoading, setChaptersLoading] = useState(false);
  const [chapterPagination, setChapterPagination] = useState({ page: 1, limit: INLINE_PAGE_SIZE, total: 0, totalPages: 0 });

  // --- Chapter CRUD ---
  const [isChapterCreateOpen, setIsChapterCreateOpen] = useState(false);
  const [isChapterEditOpen, setIsChapterEditOpen] = useState(false);
  const [isChapterDeleteOpen, setIsChapterDeleteOpen] = useState(false);
  const [selectedChapter, setSelectedChapter] = useState<Chapter | null>(null);
  const [chapterFormData, setChapterFormData] = useState({
    name: "", order_index: "", description: "", learning_objectives: "", is_active: true,
  });

  // --- Topics dialog ---
  const [isTopicsOpen, setIsTopicsOpen] = useState(false);
  const [topicsChapter, setTopicsChapter] = useState<Chapter | null>(null);
  const [topics, setTopics] = useState<CurriculumTopic[]>([]);
  const [topicsLoading, setTopicsLoading] = useState(false);
  const [topicPagination, setTopicPagination] = useState({ page: 1, limit: INLINE_PAGE_SIZE, total: 0, totalPages: 0 });

  // --- Topic CRUD ---
  const [isTopicCreateOpen, setIsTopicCreateOpen] = useState(false);
  const [isTopicEditOpen, setIsTopicEditOpen] = useState(false);
  const [isTopicDeleteOpen, setIsTopicDeleteOpen] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState<CurriculumTopic | null>(null);
  const [topicFormData, setTopicFormData] = useState({
    name: "", order_index: "", description: "", is_active: true,
  });

  // --- SubTopics dialog ---
  const [isSubTopicsOpen, setIsSubTopicsOpen] = useState(false);
  const [subTopicsTopic, setSubTopicsTopic] = useState<CurriculumTopic | null>(null);
  const [subTopics, setSubTopics] = useState<SubTopic[]>([]);
  const [subTopicsLoading, setSubTopicsLoading] = useState(false);
  const [subTopicPagination, setSubTopicPagination] = useState({ page: 1, limit: INLINE_PAGE_SIZE, total: 0, totalPages: 0 });

  // --- SubTopic CRUD ---
  const [isSubTopicCreateOpen, setIsSubTopicCreateOpen] = useState(false);
  const [isSubTopicEditOpen, setIsSubTopicEditOpen] = useState(false);
  const [isSubTopicDeleteOpen, setIsSubTopicDeleteOpen] = useState(false);
  const [selectedSubTopic, setSelectedSubTopic] = useState<SubTopic | null>(null);
  const [subTopicFormData, setSubTopicFormData] = useState({
    name: "", order_index: "", description: "", is_active: true,
  });

  // === DATA LOADING ===

  useEffect(() => {
    if (curriculumId) loadCurriculum();
  }, [curriculumId]);

  const loadCurriculum = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await curriculumApi.getCurriculum(curriculumId);
      setCurriculum(res as any);
      await loadCourses();
    } catch (err: any) {
      setError(err?.message || "Failed to load curriculum.");
      toast.error(err?.message || "Failed to load curriculum.");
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
          (c.name || "").toLowerCase().includes(q) || (c.code || "").toLowerCase().includes(q)
        );
      }
      setCourses(list);
      setPagination({ page: 1, limit: PAGE_SIZE, total: list.length, totalPages: Math.ceil(list.length / PAGE_SIZE) });
    } catch (err: any) {
      toast.error(err?.message || "Failed to load courses.");
    } finally {
      setCoursesLoading(false);
    }
  };

  const loadChapters = async (courseId: number) => {
    try {
      setChaptersLoading(true);
      const res = await curriculumApi.getChapters(courseId);
      const list = extractArray(res);
      setChapters(list);
      setChapterPagination({ page: 1, limit: INLINE_PAGE_SIZE, total: list.length, totalPages: Math.ceil(list.length / INLINE_PAGE_SIZE) });
    } catch (err: any) {
      toast.error(err?.message || "Failed to load chapters.");
    } finally {
      setChaptersLoading(false);
    }
  };

  const loadTopics = async (chapterId: number) => {
    try {
      setTopicsLoading(true);
      const res = await curriculumApi.getChapterTopics(chapterId);
      const list = extractArray(res);
      setTopics(list);
      setTopicPagination({ page: 1, limit: INLINE_PAGE_SIZE, total: list.length, totalPages: Math.ceil(list.length / INLINE_PAGE_SIZE) });
    } catch (err: any) {
      toast.error(err?.message || "Failed to load topics.");
    } finally {
      setTopicsLoading(false);
    }
  };

  const loadSubTopics = async (topicId: number) => {
    try {
      setSubTopicsLoading(true);
      const res = await curriculumApi.getSubTopics(topicId);
      const list = extractArray(res);
      setSubTopics(list);
      setSubTopicPagination({ page: 1, limit: INLINE_PAGE_SIZE, total: list.length, totalPages: Math.ceil(list.length / INLINE_PAGE_SIZE) });
    } catch (err: any) {
      toast.error(err?.message || "Failed to load subtopics.");
    } finally {
      setSubTopicsLoading(false);
    }
  };

  // === PAGINATION HELPERS ===

  const handlePageChange = (p: number) => setPagination((prev) => ({ ...prev, page: p }));
  const handleChapterPageChange = (p: number) => setChapterPagination((prev) => ({ ...prev, page: p }));
  const handleTopicPageChange = (p: number) => setTopicPagination((prev) => ({ ...prev, page: p }));
  const handleSubTopicPageChange = (p: number) => setSubTopicPagination((prev) => ({ ...prev, page: p }));

  const paginatedCourses = courses.slice((pagination.page - 1) * pagination.limit, pagination.page * pagination.limit);
  const paginatedChapters = chapters.slice((chapterPagination.page - 1) * chapterPagination.limit, chapterPagination.page * chapterPagination.limit);
  const paginatedTopics = topics.slice((topicPagination.page - 1) * topicPagination.limit, topicPagination.page * topicPagination.limit);
  const paginatedSubTopics = subTopics.slice((subTopicPagination.page - 1) * subTopicPagination.limit, subTopicPagination.page * subTopicPagination.limit);

  // === FORM RESETS ===

  const resetCourseForm = () => {
    setCourseFormData({ code: "", name: "", credit_hours: "", year_level: "", semester: "", description: "", learning_objectives: "", is_active: true });
    setSelectedCourse(null);
  };
  const resetChapterForm = () => {
    setChapterFormData({ name: "", order_index: "", description: "", learning_objectives: "", is_active: true });
    setSelectedChapter(null);
  };
  const resetTopicForm = () => {
    setTopicFormData({ name: "", order_index: "", description: "", is_active: true });
    setSelectedTopic(null);
  };
  const resetSubTopicForm = () => {
    setSubTopicFormData({ name: "", order_index: "", description: "", is_active: true });
    setSelectedSubTopic(null);
  };

  // === DIALOG OPENERS ===

  const openCourseCreate = () => { resetCourseForm(); setIsCourseCreateOpen(true); };
  const openCourseEdit = (c: Course) => {
    setSelectedCourse(c);
    setCourseFormData({
      code: c.code || "", name: c.name || "", credit_hours: c.credit_hours?.toString() || "",
      year_level: c.year_level?.toString() || "", semester: c.semester?.toString() || "",
      description: c.description || "",
      learning_objectives: Array.isArray(c.learning_objectives) ? c.learning_objectives.join("\n") : "",
      is_active: c.is_active,
    });
    setIsCourseEditOpen(true);
  };
  const openCourseDelete = (c: Course) => { setSelectedCourse(c); setIsCourseDeleteOpen(true); };

  const openChaptersDialog = (course: Course) => {
    setChaptersCourse(course);
    setIsChaptersOpen(true);
    loadChapters(course.id);
  };

  const openChapterCreate = () => { resetChapterForm(); setIsChapterCreateOpen(true); };
  const openChapterEdit = (ch: Chapter) => {
    setSelectedChapter(ch);
    setChapterFormData({
      name: ch.name || "", order_index: ch.order_index?.toString() || "",
      description: ch.description || "",
      learning_objectives: Array.isArray(ch.learning_objectives) ? ch.learning_objectives.join("\n") : "",
      is_active: ch.is_active,
    });
    setIsChapterEditOpen(true);
  };
  const openChapterDelete = (ch: Chapter) => { setSelectedChapter(ch); setIsChapterDeleteOpen(true); };

  const openTopicsDialog = (chapter: Chapter) => {
    setTopicsChapter(chapter);
    setIsTopicsOpen(true);
    loadTopics(chapter.id);
  };

  const openTopicCreate = () => { resetTopicForm(); setIsTopicCreateOpen(true); };
  const openTopicEdit = (t: CurriculumTopic) => {
    setSelectedTopic(t);
    setTopicFormData({
      name: t.name || "", order_index: t.order_index?.toString() || "",
      description: t.description || "", is_active: t.is_active ?? true,
    });
    setIsTopicEditOpen(true);
  };
  const openTopicDelete = (t: CurriculumTopic) => { setSelectedTopic(t); setIsTopicDeleteOpen(true); };

  const openSubTopicsDialog = (topic: CurriculumTopic) => {
    setSubTopicsTopic(topic);
    setIsSubTopicsOpen(true);
    loadSubTopics(topic.id);
  };

  const openSubTopicCreate = () => { resetSubTopicForm(); setIsSubTopicCreateOpen(true); };
  const openSubTopicEdit = (st: SubTopic) => {
    setSelectedSubTopic(st);
    setSubTopicFormData({
      name: st.name || "", order_index: st.order_index?.toString() || "",
      description: st.description || "", is_active: st.is_active ?? true,
    });
    setIsSubTopicEditOpen(true);
  };
  const openSubTopicDelete = (st: SubTopic) => { setSelectedSubTopic(st); setIsSubTopicDeleteOpen(true); };

  // === CRUD HANDLERS ===

  const apiCall = async (fn: () => Promise<any>, successMsg: string, onSuccess: () => void) => {
    try {
      setIsSubmitting(true);
      await fn();
      toast.success(successMsg);
      onSuccess();
    } catch (error: any) {
      if (error.status === 405) toast.error("Operation failed: Method not allowed.");
      else if (error.status === 403) toast.error("Operation failed: No permission.");
      else if (error.status === 409) toast.error("Operation failed: Resource in use.");
      else toast.error(error.message || "Operation failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateCourse = () =>
    apiCall(
      () => curriculumApi.createCourse({
        curriculum_id: curriculumId, name: courseFormData.name, is_active: courseFormData.is_active,
        ...(courseFormData.code && { code: courseFormData.code }),
        ...(courseFormData.credit_hours && { credit_hours: parseInt(courseFormData.credit_hours) }),
        ...(courseFormData.year_level && { year_level: parseInt(courseFormData.year_level) }),
        ...(courseFormData.semester && { semester: parseInt(courseFormData.semester) }),
        ...(courseFormData.description && { description: courseFormData.description }),
        ...(courseFormData.learning_objectives.trim() && { learning_objectives: courseFormData.learning_objectives.split("\n").filter(Boolean) }),
      }),
      "Course created",
      () => { setIsCourseCreateOpen(false); resetCourseForm(); loadCourses(searchQuery); }
    );

  const handleUpdateCourse = () => {
    if (!selectedCourse) return;
    return apiCall(
      () => curriculumApi.updateCourse(selectedCourse.id, {
        name: courseFormData.name, is_active: courseFormData.is_active,
        ...(courseFormData.code && { code: courseFormData.code }),
        ...(courseFormData.credit_hours && { credit_hours: parseInt(courseFormData.credit_hours) }),
        ...(courseFormData.year_level && { year_level: parseInt(courseFormData.year_level) }),
        ...(courseFormData.semester && { semester: parseInt(courseFormData.semester) }),
        ...(courseFormData.description && { description: courseFormData.description }),
        ...(courseFormData.learning_objectives.trim() && { learning_objectives: courseFormData.learning_objectives.split("\n").filter(Boolean) }),
      }),
      "Course updated",
      () => { setIsCourseEditOpen(false); resetCourseForm(); loadCourses(searchQuery); }
    );
  };

  const handleDeleteCourse = () => {
    if (!selectedCourse) return;
    return apiCall(
      () => curriculumApi.deleteCourse(selectedCourse.id),
      "Course deleted",
      () => { setIsCourseDeleteOpen(false); loadCourses(searchQuery); }
    );
  };

  const handleCreateChapter = () => {
    if (!chaptersCourse) return;
    return apiCall(
      () => curriculumApi.createChapter({
        course_id: chaptersCourse.id, name: chapterFormData.name, is_active: chapterFormData.is_active,
        ...(chapterFormData.order_index && { order_index: parseInt(chapterFormData.order_index) }),
        ...(chapterFormData.description && { description: chapterFormData.description }),
        ...(chapterFormData.learning_objectives.trim() && { learning_objectives: chapterFormData.learning_objectives.split("\n").filter(Boolean) }),
      }),
      "Chapter created",
      () => { setIsChapterCreateOpen(false); resetChapterForm(); loadChapters(chaptersCourse.id); }
    );
  };

  const handleUpdateChapter = () => {
    if (!selectedChapter) return;
    return apiCall(
      () => curriculumApi.updateChapter(selectedChapter.id, {
        name: chapterFormData.name, is_active: chapterFormData.is_active,
        ...(chapterFormData.order_index && { order_index: parseInt(chapterFormData.order_index) }),
        ...(chapterFormData.description && { description: chapterFormData.description }),
        ...(chapterFormData.learning_objectives.trim() && { learning_objectives: chapterFormData.learning_objectives.split("\n").filter(Boolean) }),
      }),
      "Chapter updated",
      () => { setIsChapterEditOpen(false); resetChapterForm(); if (chaptersCourse) loadChapters(chaptersCourse.id); }
    );
  };

  const handleDeleteChapter = () => {
    if (!selectedChapter) return;
    return apiCall(
      () => curriculumApi.deleteChapter(selectedChapter.id),
      "Chapter deleted",
      () => { setIsChapterDeleteOpen(false); if (chaptersCourse) loadChapters(chaptersCourse.id); }
    );
  };

  const handleCreateTopic = () => {
    if (!topicsChapter) return;
    return apiCall(
      () => curriculumApi.createTopic({
        chapter_id: topicsChapter.id, name: topicFormData.name, is_active: topicFormData.is_active,
        ...(topicFormData.order_index && { order_index: parseInt(topicFormData.order_index) }),
        ...(topicFormData.description && { description: topicFormData.description }),
      }),
      "Topic created",
      () => { setIsTopicCreateOpen(false); resetTopicForm(); loadTopics(topicsChapter.id); }
    );
  };

  const handleUpdateTopic = () => {
    if (!selectedTopic) return;
    return apiCall(
      () => curriculumApi.updateTopic(selectedTopic.id, {
        name: topicFormData.name, is_active: topicFormData.is_active,
        ...(topicFormData.order_index && { order_index: parseInt(topicFormData.order_index) }),
        ...(topicFormData.description && { description: topicFormData.description }),
      }),
      "Topic updated",
      () => { setIsTopicEditOpen(false); resetTopicForm(); if (topicsChapter) loadTopics(topicsChapter.id); }
    );
  };

  const handleDeleteTopic = () => {
    if (!selectedTopic) return;
    return apiCall(
      () => curriculumApi.deleteTopic(selectedTopic.id),
      "Topic deleted",
      () => { setIsTopicDeleteOpen(false); if (topicsChapter) loadTopics(topicsChapter.id); }
    );
  };

  const handleCreateSubTopic = () => {
    if (!subTopicsTopic) return;
    return apiCall(
      () => curriculumApi.createSubTopic({
        topic_id: subTopicsTopic.id, name: subTopicFormData.name, is_active: subTopicFormData.is_active,
        ...(subTopicFormData.order_index && { order_index: parseInt(subTopicFormData.order_index) }),
        ...(subTopicFormData.description && { description: subTopicFormData.description }),
      }),
      "SubTopic created",
      () => { setIsSubTopicCreateOpen(false); resetSubTopicForm(); loadSubTopics(subTopicsTopic.id); }
    );
  };

  const handleUpdateSubTopic = () => {
    if (!selectedSubTopic) return;
    return apiCall(
      () => curriculumApi.updateSubTopic(selectedSubTopic.id, {
        name: subTopicFormData.name, is_active: subTopicFormData.is_active,
        ...(subTopicFormData.order_index && { order_index: parseInt(subTopicFormData.order_index) }),
        ...(subTopicFormData.description && { description: subTopicFormData.description }),
      }),
      "SubTopic updated",
      () => { setIsSubTopicEditOpen(false); resetSubTopicForm(); if (subTopicsTopic) loadSubTopics(subTopicsTopic.id); }
    );
  };

  const handleDeleteSubTopic = () => {
    if (!selectedSubTopic) return;
    return apiCall(
      () => curriculumApi.deleteSubTopic(selectedSubTopic.id),
      "SubTopic deleted",
      () => { setIsSubTopicDeleteOpen(false); if (subTopicsTopic) loadSubTopics(subTopicsTopic.id); }
    );
  };

  // === COLUMNS ===

  const courseColumns: Column<Course>[] = [
    { key: "id", header: "ID", render: (item) => <span className="text-slate-500 font-mono text-xs">#{item.id}</span> },
    { key: "code", header: "Code", render: (item) => <span className="text-slate-600 text-sm font-mono">{item.code || "-"}</span> },
    {
      key: "name", header: "Course Name",
      render: (item) => (
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-indigo-500 shrink-0" />
          <span className="font-medium text-slate-900">{safeRender(item.name)}</span>
        </div>
      ),
    },
    { key: "credit_hours", header: "Credits", render: (item) => <span className="text-slate-600 text-sm">{item.credit_hours ?? "-"}</span> },
    { key: "year_level", header: "Year", render: (item) => <span className="text-slate-600 text-sm">{item.year_level ? `Yr ${item.year_level}` : "-"}</span> },
    { key: "chapters_count", header: "Ch", render: (item) => <span className="font-semibold text-slate-900">{item.chapters_count ?? 0}</span> },
    {
      key: "is_active", header: "Status",
      render: (item) => item.is_active
        ? <Badge variant="default" className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">Active</Badge>
        : <Badge variant="secondary">Inactive</Badge>,
    },
  ];

  // === LOADING / ERROR ===

  if (loading) {
    return <div className="flex items-center justify-center min-h-[60vh]"><Loader2 className="h-8 w-8 animate-spin text-slate-400" /></div>;
  }

  if (error || !curriculum) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <p className="text-slate-500">{error || "Curriculum not found."}</p>
        <Button variant="outline" onClick={() => router.push("/admin/curriculum")}><ArrowLeft className="h-4 w-4 mr-2" />Back</Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.push("/admin/curriculum")} className="rounded-2xl hover:bg-slate-100 shrink-0">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2 truncate">
            <GraduationCap className="h-6 w-6 text-indigo-500 shrink-0" />
            {safeRender(curriculum.name)}
          </h1>
          <p className="text-sm text-slate-500 mt-1">Manage courses, chapters, topics, and subtopics.</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {curriculum.version && <Badge variant="secondary">v{curriculum.version}</Badge>}
          {curriculum.academic_year && <Badge variant="outline">{curriculum.academic_year}</Badge>}
          {curriculum.is_active
            ? <Badge variant="default" className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">Active</Badge>
            : <Badge variant="secondary">Inactive</Badge>}
        </div>
      </div>

      {curriculum.description && (
        <Card><CardContent className="pt-6"><p className="text-sm text-slate-600">{safeRender(curriculum.description)}</p></CardContent></Card>
      )}

      {/* COURSES TABLE */}
      <AdminDataTable
        title="Courses"
        description={`${courses.length} course${courses.length !== 1 ? "s" : ""} in this curriculum.`}
        data={paginatedCourses}
        columns={courseColumns}
        loading={coursesLoading}
        pagination={pagination}
        onPageChange={handlePageChange}
        onSearch={(q) => { setSearchQuery(q); loadCourses(q); }}
        onAdd={openCourseCreate}
        onEdit={openCourseEdit}
        onDelete={openCourseDelete}
        addLabel="Add Course"
        emptyMessage="No courses found. Add one to get started."
        actions={[{ label: "Chapters", onClick: (item) => openChaptersDialog(item), icon: Layers }]}
      />

      {/* ====== COURSE DIALOGS ====== */}
      <CourseDialogs
        formData={courseFormData}
        setFormData={setCourseFormData}
        isCreateOpen={isCourseCreateOpen}
        setIsCreateOpen={setIsCourseCreateOpen}
        isEditOpen={isCourseEditOpen}
        setIsEditOpen={setIsCourseEditOpen}
        isDeleteOpen={isCourseDeleteOpen}
        setIsDeleteOpen={setIsCourseDeleteOpen}
        selectedCourse={selectedCourse}
        isSubmitting={isSubmitting}
        onCreate={handleCreateCourse}
        onUpdate={handleUpdateCourse}
        onDelete={handleDeleteCourse}
      />

      {/* ====== CHAPTERS DIALOG ====== */}
      <Dialog open={isChaptersOpen} onOpenChange={(o) => { setIsChaptersOpen(o); if (!o) setChaptersCourse(null); }}>
        <DialogContent className="sm:max-w-[700px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Layers className="h-5 w-5 text-blue-500" />
              Chapters — {safeRender(chaptersCourse?.name)}
            </DialogTitle>
            <DialogDescription>{chapters.length} chapter{chapters.length !== 1 ? "s" : ""} total.</DialogDescription>
          </DialogHeader>
          <div className="py-2">
            {chaptersLoading ? (
              <div className="flex items-center justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>
            ) : paginatedChapters.length === 0 ? (
              <div className="text-center py-8 text-slate-500">No chapters yet.</div>
            ) : (
              <ScrollArea className="max-h-[400px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">#</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead className="w-20">Topics</TableHead>
                      <TableHead className="w-24">Status</TableHead>
                      <TableHead className="w-36 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedChapters.map((ch) => (
                      <TableRow key={ch.id}>
                        <TableCell className="text-slate-500 font-mono text-xs">{ch.order_index || ch.id}</TableCell>
                        <TableCell><span className="font-medium text-slate-900">{safeRender(ch.name)}</span></TableCell>
                        <TableCell>
                          <Button variant="ghost" size="sm" className="text-xs text-blue-600 hover:text-blue-50 gap-1 px-2" onClick={() => openTopicsDialog(ch)}>
                            <Hash className="h-3 w-3" />{ch.topics_count ?? 0}
                          </Button>
                        </TableCell>
                        <TableCell>
                          {ch.is_active
                            ? <Badge variant="default" className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-xs">Active</Badge>
                            : <Badge variant="secondary" className="text-xs">Inactive</Badge>}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openChapterEdit(ch)}><Edit className="h-3.5 w-3.5 text-slate-500" /></Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openChapterDelete(ch)}><Trash2 className="h-3.5 w-3.5 text-red-500" /></Button>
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
                <span className="text-sm text-slate-500">Page {chapterPagination.page} of {chapterPagination.totalPages}</span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={chapterPagination.page <= 1} onClick={() => handleChapterPageChange(chapterPagination.page - 1)}>Previous</Button>
                  <Button variant="outline" size="sm" disabled={chapterPagination.page >= chapterPagination.totalPages} onClick={() => handleChapterPageChange(chapterPagination.page + 1)}>Next</Button>
                </div>
              </div>
            )}
          </div>
          <DialogFooter className="border-t pt-4">
            <Button variant="outline" onClick={() => setIsChaptersOpen(false)}>Close</Button>
            <Button onClick={openChapterCreate}><Plus className="h-4 w-4 mr-2" />Add Chapter</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ====== CHAPTER CRUD DIALOGS ====== */}
      <ChapterDialogs
        formData={chapterFormData}
        setFormData={setChapterFormData}
        isCreateOpen={isChapterCreateOpen}
        setIsCreateOpen={setIsChapterCreateOpen}
        isEditOpen={isChapterEditOpen}
        setIsEditOpen={setIsChapterEditOpen}
        isDeleteOpen={isChapterDeleteOpen}
        setIsDeleteOpen={setIsChapterDeleteOpen}
        selectedChapter={selectedChapter}
        courseName={chaptersCourse?.name}
        isSubmitting={isSubmitting}
        onCreate={handleCreateChapter}
        onUpdate={handleUpdateChapter}
        onDelete={handleDeleteChapter}
      />

      {/* ====== TOPICS DIALOG ====== */}
      <Dialog open={isTopicsOpen} onOpenChange={(o) => { setIsTopicsOpen(o); if (!o) { setTopicsChapter(null); setTopics([]); } }}>
        <DialogContent className="sm:max-w-[700px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Hash className="h-5 w-5 text-orange-500" />
              Topics — {safeRender(topicsChapter?.name)}
            </DialogTitle>
            <DialogDescription>{topics.length} topic{topics.length !== 1 ? "s" : ""} total.</DialogDescription>
          </DialogHeader>
          <div className="py-2">
            {topicsLoading ? (
              <div className="flex items-center justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>
            ) : paginatedTopics.length === 0 ? (
              <div className="text-center py-8 text-slate-500">No topics yet.</div>
            ) : (
              <ScrollArea className="max-h-[400px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">#</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead className="w-24">SubTopics</TableHead>
                      <TableHead className="w-24">Status</TableHead>
                      <TableHead className="w-36 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedTopics.map((t) => (
                      <TableRow key={t.id}>
                        <TableCell className="text-slate-500 font-mono text-xs">{t.order_index || t.id}</TableCell>
                        <TableCell><span className="font-medium text-slate-900">{safeRender(t.name)}</span></TableCell>
                        <TableCell>
                          <Button variant="ghost" size="sm" className="text-xs text-purple-600 hover:text-purple-50 gap-1 px-2" onClick={() => openSubTopicsDialog(t)}>
                            <ListOrdered className="h-3 w-3" />{t.sub_topics_count ?? 0}
                          </Button>
                        </TableCell>
                        <TableCell>
                          {t.is_active
                            ? <Badge variant="default" className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-xs">Active</Badge>
                            : <Badge variant="secondary" className="text-xs">Inactive</Badge>}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openTopicEdit(t)}><Edit className="h-3.5 w-3.5 text-slate-500" /></Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openTopicDelete(t)}><Trash2 className="h-3.5 w-3.5 text-red-500" /></Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            )}
            {topicPagination.totalPages > 1 && (
              <div className="flex items-center justify-between pt-4">
                <span className="text-sm text-slate-500">Page {topicPagination.page} of {topicPagination.totalPages}</span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={topicPagination.page <= 1} onClick={() => handleTopicPageChange(topicPagination.page - 1)}>Previous</Button>
                  <Button variant="outline" size="sm" disabled={topicPagination.page >= topicPagination.totalPages} onClick={() => handleTopicPageChange(topicPagination.page + 1)}>Next</Button>
                </div>
              </div>
            )}
          </div>
          <DialogFooter className="border-t pt-4">
            <Button variant="outline" onClick={() => setIsTopicsOpen(false)}>Close</Button>
            <Button onClick={openTopicCreate}><Plus className="h-4 w-4 mr-2" />Add Topic</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ====== TOPIC CRUD DIALOGS ====== */}
      <TopicDialogs
        formData={topicFormData}
        setFormData={setTopicFormData}
        isCreateOpen={isTopicCreateOpen}
        setIsCreateOpen={setIsTopicCreateOpen}
        isEditOpen={isTopicEditOpen}
        setIsEditOpen={setIsTopicEditOpen}
        isDeleteOpen={isTopicDeleteOpen}
        setIsDeleteOpen={setIsTopicDeleteOpen}
        selectedTopic={selectedTopic}
        chapterName={topicsChapter?.name}
        isSubmitting={isSubmitting}
        onCreate={handleCreateTopic}
        onUpdate={handleUpdateTopic}
        onDelete={handleDeleteTopic}
      />

      {/* ====== SUBTOPICS DIALOG ====== */}
      <Dialog open={isSubTopicsOpen} onOpenChange={(o) => { setIsSubTopicsOpen(o); if (!o) { setSubTopicsTopic(null); setSubTopics([]); } }}>
        <DialogContent className="sm:max-w-[700px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ListOrdered className="h-5 w-5 text-purple-500" />
              SubTopics — {safeRender(subTopicsTopic?.name)}
            </DialogTitle>
            <DialogDescription>{subTopics.length} subtopic{subTopics.length !== 1 ? "s" : ""} total.</DialogDescription>
          </DialogHeader>
          <div className="py-2">
            {subTopicsLoading ? (
              <div className="flex items-center justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>
            ) : paginatedSubTopics.length === 0 ? (
              <div className="text-center py-8 text-slate-500">No subtopics yet.</div>
            ) : (
              <ScrollArea className="max-h-[400px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">#</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead className="w-24">Status</TableHead>
                      <TableHead className="w-28 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedSubTopics.map((st) => (
                      <TableRow key={st.id}>
                        <TableCell className="text-slate-500 font-mono text-xs">{st.order_index || st.id}</TableCell>
                        <TableCell><span className="font-medium text-slate-900">{safeRender(st.name)}</span></TableCell>
                        <TableCell><span className="text-sm text-slate-500 truncate max-w-[200px] block">{st.description || "-"}</span></TableCell>
                        <TableCell>
                          {st.is_active
                            ? <Badge variant="default" className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-xs">Active</Badge>
                            : <Badge variant="secondary" className="text-xs">Inactive</Badge>}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openSubTopicEdit(st)}><Edit className="h-3.5 w-3.5 text-slate-500" /></Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openSubTopicDelete(st)}><Trash2 className="h-3.5 w-3.5 text-red-500" /></Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            )}
            {subTopicPagination.totalPages > 1 && (
              <div className="flex items-center justify-between pt-4">
                <span className="text-sm text-slate-500">Page {subTopicPagination.page} of {subTopicPagination.totalPages}</span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={subTopicPagination.page <= 1} onClick={() => handleSubTopicPageChange(subTopicPagination.page - 1)}>Previous</Button>
                  <Button variant="outline" size="sm" disabled={subTopicPagination.page >= subTopicPagination.totalPages} onClick={() => handleSubTopicPageChange(subTopicPagination.page + 1)}>Next</Button>
                </div>
              </div>
            )}
          </div>
          <DialogFooter className="border-t pt-4">
            <Button variant="outline" onClick={() => setIsSubTopicsOpen(false)}>Close</Button>
            <Button onClick={openSubTopicCreate}><Plus className="h-4 w-4 mr-2" />Add SubTopic</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ====== SUBTOPIC CRUD DIALOGS ====== */}
      <SubTopicDialogs
        formData={subTopicFormData}
        setFormData={setSubTopicFormData}
        isCreateOpen={isSubTopicCreateOpen}
        setIsCreateOpen={setIsSubTopicCreateOpen}
        isEditOpen={isSubTopicEditOpen}
        setIsEditOpen={setIsSubTopicEditOpen}
        isDeleteOpen={isSubTopicDeleteOpen}
        setIsDeleteOpen={setIsSubTopicDeleteOpen}
        selectedSubTopic={selectedSubTopic}
        topicName={subTopicsTopic?.name}
        isSubmitting={isSubmitting}
        onCreate={handleCreateSubTopic}
        onUpdate={handleUpdateSubTopic}
        onDelete={handleDeleteSubTopic}
      />
    </div>
  );
}

// ====== SUB-COMPONENTS ======

interface CrudDialogProps<T> {
  formData: T;
  setFormData: (data: T) => void;
  isCreateOpen: boolean;
  setIsCreateOpen: (o: boolean) => void;
  isEditOpen: boolean;
  setIsEditOpen: (o: boolean) => void;
  isDeleteOpen: boolean;
  setIsDeleteOpen: (o: boolean) => void;
  selectedItem: any;
  parentName?: string;
  isSubmitting: boolean;
  onCreate: () => void;
  onUpdate: () => void;
  onDelete: () => void;
}

function CourseDialogs({
  formData, setFormData, isCreateOpen, setIsCreateOpen, isEditOpen, setIsEditOpen,
  isDeleteOpen, setIsDeleteOpen, selectedCourse, isSubmitting, onCreate, onUpdate, onDelete,
}: {
  formData: any; setFormData: (d: any) => void;
  isCreateOpen: boolean; setIsCreateOpen: (o: boolean) => void;
  isEditOpen: boolean; setIsEditOpen: (o: boolean) => void;
  isDeleteOpen: boolean; setIsDeleteOpen: (o: boolean) => void;
  selectedCourse: any; isSubmitting: boolean;
  onCreate: () => void; onUpdate: () => void; onDelete: () => void;
}) {
  const fd = (f: string, v: string) => setFormData({ ...formData, [f]: v });
  return (
    <>
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-[550px]">
          <DialogHeader><DialogTitle>Add Course</DialogTitle><DialogDescription>Add a new course to this curriculum.</DialogDescription></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2"><Label htmlFor="cc-code">Course Code</Label><Input id="cc-code" value={formData.code} onChange={(e) => fd("code", e.target.value)} placeholder="e.g. CS101" /></div>
              <div className="grid gap-2"><Label htmlFor="cc-name">Name <span className="text-destructive">*</span></Label><Input id="cc-name" value={formData.name} onChange={(e) => fd("name", e.target.value)} placeholder="e.g. Intro to Programming" /></div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="grid gap-2"><Label htmlFor="cc-credits">Credit Hours</Label><Input id="cc-credits" type="number" min="0" value={formData.credit_hours} onChange={(e) => fd("credit_hours", e.target.value)} /></div>
              <div className="grid gap-2"><Label htmlFor="cc-year">Year Level</Label>
                <Select value={formData.year_level} onValueChange={(v) => fd("year_level", v)}>
                  <SelectTrigger id="cc-year"><SelectValue placeholder="Year" /></SelectTrigger>
                  <SelectContent>{[1,2,3,4,5,6].map((y) => <SelectItem key={y} value={y.toString()}>Year {y}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid gap-2"><Label htmlFor="cc-sem">Semester</Label>
                <Select value={formData.semester} onValueChange={(v) => fd("semester", v)}>
                  <SelectTrigger id="cc-sem"><SelectValue placeholder="Sem" /></SelectTrigger>
                  <SelectContent>{[1,2].map((s) => <SelectItem key={s} value={s.toString()}>Sem {s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-2"><Label htmlFor="cc-desc">Description</Label><Textarea id="cc-desc" value={formData.description} onChange={(e) => fd("description", e.target.value)} className="resize-none h-16" /></div>
            <div className="grid gap-2"><Label htmlFor="cc-obj">Learning Objectives (one per line)</Label><Textarea id="cc-obj" value={formData.learning_objectives} onChange={(e) => fd("learning_objectives", e.target.value)} className="resize-none h-20" placeholder="e.g.&#10;Understand basic concepts&#10;Write simple programs" /></div>
            <div className="flex items-center gap-3"><Switch id="cc-active" checked={formData.is_active} onCheckedChange={(c) => setFormData({ ...formData, is_active: c })} /><Label htmlFor="cc-active">Active</Label></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button onClick={onCreate} disabled={isSubmitting}>{isSubmitting ? "Creating..." : "Add Course"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[550px]">
          <DialogHeader><DialogTitle>Edit Course</DialogTitle><DialogDescription>Update course details.</DialogDescription></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2"><Label htmlFor="ec-code">Course Code</Label><Input id="ec-code" value={formData.code} onChange={(e) => fd("code", e.target.value)} /></div>
              <div className="grid gap-2"><Label htmlFor="ec-name">Name <span className="text-destructive">*</span></Label><Input id="ec-name" value={formData.name} onChange={(e) => fd("name", e.target.value)} /></div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="grid gap-2"><Label>Credit Hours</Label><Input type="number" min="0" value={formData.credit_hours} onChange={(e) => fd("credit_hours", e.target.value)} /></div>
              <div className="grid gap-2"><Label>Year Level</Label>
                <Select value={formData.year_level} onValueChange={(v) => fd("year_level", v)}>
                  <SelectTrigger><SelectValue placeholder="Year" /></SelectTrigger>
                  <SelectContent>{[1,2,3,4,5,6].map((y) => <SelectItem key={y} value={y.toString()}>Year {y}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid gap-2"><Label>Semester</Label>
                <Select value={formData.semester} onValueChange={(v) => fd("semester", v)}>
                  <SelectTrigger><SelectValue placeholder="Sem" /></SelectTrigger>
                  <SelectContent>{[1,2].map((s) => <SelectItem key={s} value={s.toString()}>Sem {s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-2"><Label>Description</Label><Textarea value={formData.description} onChange={(e) => fd("description", e.target.value)} className="resize-none h-16" /></div>
            <div className="grid gap-2"><Label>Learning Objectives</Label><Textarea value={formData.learning_objectives} onChange={(e) => fd("learning_objectives", e.target.value)} className="resize-none h-20" /></div>
            <div className="flex items-center gap-3"><Switch id="ec-active" checked={formData.is_active} onCheckedChange={(c) => setFormData({ ...formData, is_active: c })} /><Label htmlFor="ec-active">Active</Label></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button onClick={onUpdate} disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Save Changes"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader><DialogTitle className="text-destructive">Delete Course</DialogTitle>
            <DialogDescription>Delete <strong>{safeRender(selectedCourse?.name)}</strong>? This cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button variant="destructive" onClick={onDelete} disabled={isSubmitting}>{isSubmitting ? "Deleting..." : "Delete"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function ChapterDialogs({
  formData, setFormData, isCreateOpen, setIsCreateOpen, isEditOpen, setIsEditOpen,
  isDeleteOpen, setIsDeleteOpen, selectedChapter, courseName, isSubmitting, onCreate, onUpdate, onDelete,
}: {
  formData: any; setFormData: (d: any) => void;
  isCreateOpen: boolean; setIsCreateOpen: (o: boolean) => void;
  isEditOpen: boolean; setIsEditOpen: (o: boolean) => void;
  isDeleteOpen: boolean; setIsDeleteOpen: (o: boolean) => void;
  selectedChapter: any; courseName?: string; isSubmitting: boolean;
  onCreate: () => void; onUpdate: () => void; onDelete: () => void;
}) {
  const fd = (f: string, v: string) => setFormData({ ...formData, [f]: v });
  return (
    <>
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader><DialogTitle>Add Chapter</DialogTitle><DialogDescription>Add to {safeRender(courseName)}.</DialogDescription></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2"><Label>Order</Label><Input type="number" min="1" value={formData.order_index} onChange={(e) => fd("order_index", e.target.value)} placeholder="e.g. 1" /></div>
              <div className="grid gap-2"><Label>Name <span className="text-destructive">*</span></Label><Input value={formData.name} onChange={(e) => fd("name", e.target.value)} placeholder="e.g. Variables and Data Types" /></div>
            </div>
            <div className="grid gap-2"><Label>Description</Label><Textarea value={formData.description} onChange={(e) => fd("description", e.target.value)} className="resize-none h-16" /></div>
            <div className="grid gap-2"><Label>Learning Objectives (one per line)</Label><Textarea value={formData.learning_objectives} onChange={(e) => fd("learning_objectives", e.target.value)} className="resize-none h-20" /></div>
            <div className="flex items-center gap-3"><Switch id="ch-active" checked={formData.is_active} onCheckedChange={(c) => setFormData({ ...formData, is_active: c })} /><Label htmlFor="ch-active">Active</Label></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button onClick={onCreate} disabled={isSubmitting}>{isSubmitting ? "Creating..." : "Add Chapter"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader><DialogTitle>Edit Chapter</DialogTitle><DialogDescription>Update chapter details.</DialogDescription></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2"><Label>Order</Label><Input type="number" min="1" value={formData.order_index} onChange={(e) => fd("order_index", e.target.value)} /></div>
              <div className="grid gap-2"><Label>Name <span className="text-destructive">*</span></Label><Input value={formData.name} onChange={(e) => fd("name", e.target.value)} /></div>
            </div>
            <div className="grid gap-2"><Label>Description</Label><Textarea value={formData.description} onChange={(e) => fd("description", e.target.value)} className="resize-none h-16" /></div>
            <div className="grid gap-2"><Label>Learning Objectives</Label><Textarea value={formData.learning_objectives} onChange={(e) => fd("learning_objectives", e.target.value)} className="resize-none h-20" /></div>
            <div className="flex items-center gap-3"><Switch id="eh-active" checked={formData.is_active} onCheckedChange={(c) => setFormData({ ...formData, is_active: c })} /><Label htmlFor="eh-active">Active</Label></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button onClick={onUpdate} disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Save Changes"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader><DialogTitle className="text-destructive">Delete Chapter</DialogTitle>
            <DialogDescription>Delete <strong>{safeRender(selectedChapter?.name)}</strong>? This cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button variant="destructive" onClick={onDelete} disabled={isSubmitting}>{isSubmitting ? "Deleting..." : "Delete"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function TopicDialogs({
  formData, setFormData, isCreateOpen, setIsCreateOpen, isEditOpen, setIsEditOpen,
  isDeleteOpen, setIsDeleteOpen, selectedTopic, chapterName, isSubmitting, onCreate, onUpdate, onDelete,
}: {
  formData: any; setFormData: (d: any) => void;
  isCreateOpen: boolean; setIsCreateOpen: (o: boolean) => void;
  isEditOpen: boolean; setIsEditOpen: (o: boolean) => void;
  isDeleteOpen: boolean; setIsDeleteOpen: (o: boolean) => void;
  selectedTopic: any; chapterName?: string; isSubmitting: boolean;
  onCreate: () => void; onUpdate: () => void; onDelete: () => void;
}) {
  const fd = (f: string, v: string) => setFormData({ ...formData, [f]: v });
  return (
    <>
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader><DialogTitle>Add Topic</DialogTitle><DialogDescription>Add to {safeRender(chapterName)}.</DialogDescription></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2"><Label>Order</Label><Input type="number" min="1" value={formData.order_index} onChange={(e) => fd("order_index", e.target.value)} placeholder="e.g. 1" /></div>
              <div className="grid gap-2"><Label>Name <span className="text-destructive">*</span></Label><Input value={formData.name} onChange={(e) => fd("name", e.target.value)} placeholder="e.g. Variables and Data Types" /></div>
            </div>
            <div className="grid gap-2"><Label>Description</Label><Textarea value={formData.description} onChange={(e) => fd("description", e.target.value)} className="resize-none h-16" /></div>
            <div className="flex items-center gap-3"><Switch id="t-active" checked={formData.is_active} onCheckedChange={(c) => setFormData({ ...formData, is_active: c })} /><Label htmlFor="t-active">Active</Label></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button onClick={onCreate} disabled={isSubmitting}>{isSubmitting ? "Creating..." : "Add Topic"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader><DialogTitle>Edit Topic</DialogTitle><DialogDescription>Update topic details.</DialogDescription></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2"><Label>Order</Label><Input type="number" min="1" value={formData.order_index} onChange={(e) => fd("order_index", e.target.value)} /></div>
              <div className="grid gap-2"><Label>Name <span className="text-destructive">*</span></Label><Input value={formData.name} onChange={(e) => fd("name", e.target.value)} /></div>
            </div>
            <div className="grid gap-2"><Label>Description</Label><Textarea value={formData.description} onChange={(e) => fd("description", e.target.value)} className="resize-none h-16" /></div>
            <div className="flex items-center gap-3"><Switch id="et-active" checked={formData.is_active} onCheckedChange={(c) => setFormData({ ...formData, is_active: c })} /><Label htmlFor="et-active">Active</Label></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button onClick={onUpdate} disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Save Changes"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader><DialogTitle className="text-destructive">Delete Topic</DialogTitle>
            <DialogDescription>Delete <strong>{safeRender(selectedTopic?.name)}</strong>? This cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button variant="destructive" onClick={onDelete} disabled={isSubmitting}>{isSubmitting ? "Deleting..." : "Delete"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function SubTopicDialogs({
  formData, setFormData, isCreateOpen, setIsCreateOpen, isEditOpen, setIsEditOpen,
  isDeleteOpen, setIsDeleteOpen, selectedSubTopic, topicName, isSubmitting, onCreate, onUpdate, onDelete,
}: {
  formData: any; setFormData: (d: any) => void;
  isCreateOpen: boolean; setIsCreateOpen: (o: boolean) => void;
  isEditOpen: boolean; setIsEditOpen: (o: boolean) => void;
  isDeleteOpen: boolean; setIsDeleteOpen: (o: boolean) => void;
  selectedSubTopic: any; topicName?: string; isSubmitting: boolean;
  onCreate: () => void; onUpdate: () => void; onDelete: () => void;
}) {
  const fd = (f: string, v: string) => setFormData({ ...formData, [f]: v });
  return (
    <>
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader><DialogTitle>Add SubTopic</DialogTitle><DialogDescription>Add to {safeRender(topicName)}.</DialogDescription></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2"><Label>Order</Label><Input type="number" min="1" value={formData.order_index} onChange={(e) => fd("order_index", e.target.value)} placeholder="e.g. 1" /></div>
              <div className="grid gap-2"><Label>Name <span className="text-destructive">*</span></Label><Input value={formData.name} onChange={(e) => fd("name", e.target.value)} placeholder="e.g. Primitive Types" /></div>
            </div>
            <div className="grid gap-2"><Label>Description</Label><Textarea value={formData.description} onChange={(e) => fd("description", e.target.value)} className="resize-none h-16" /></div>
            <div className="flex items-center gap-3"><Switch id="st-active" checked={formData.is_active} onCheckedChange={(c) => setFormData({ ...formData, is_active: c })} /><Label htmlFor="st-active">Active</Label></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button onClick={onCreate} disabled={isSubmitting}>{isSubmitting ? "Creating..." : "Add SubTopic"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader><DialogTitle>Edit SubTopic</DialogTitle><DialogDescription>Update subtopic details.</DialogDescription></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2"><Label>Order</Label><Input type="number" min="1" value={formData.order_index} onChange={(e) => fd("order_index", e.target.value)} /></div>
              <div className="grid gap-2"><Label>Name <span className="text-destructive">*</span></Label><Input value={formData.name} onChange={(e) => fd("name", e.target.value)} /></div>
            </div>
            <div className="grid gap-2"><Label>Description</Label><Textarea value={formData.description} onChange={(e) => fd("description", e.target.value)} className="resize-none h-16" /></div>
            <div className="flex items-center gap-3"><Switch id="est-active" checked={formData.is_active} onCheckedChange={(c) => setFormData({ ...formData, is_active: c })} /><Label htmlFor="est-active">Active</Label></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button onClick={onUpdate} disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Save Changes"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader><DialogTitle className="text-destructive">Delete SubTopic</DialogTitle>
            <DialogDescription>Delete <strong>{safeRender(selectedSubTopic?.name)}</strong>? This cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button variant="destructive" onClick={onDelete} disabled={isSubmitting}>{isSubmitting ? "Deleting..." : "Delete"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
