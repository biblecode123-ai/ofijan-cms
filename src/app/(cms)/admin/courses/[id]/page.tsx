"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { getToken, curriculumApi, type Chapter, type CurriculumTopic, type SubTopic } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ArrowLeft, Save, Trash2, Plus, Edit2, MoreHorizontal, ChevronDown, ChevronRight } from "lucide-react";
import { toast } from "sonner";

interface College {
  id: number;
  name: string;
}

interface Department {
  id: number;
  name: string;
  college_id: number;
}

interface Course {
  id: number;
  name: string;
  code: string;
  college_id: number;
  college_name: string;
  department_id: number | null;
  department_name: string | null;
  description: string;
  credits: number;
  credit_hours: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

export default function EditCoursePage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [course, setCourse] = useState<Course | null>(null);
  const [colleges, setColleges] = useState<College[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [expandedChapters, setExpandedChapters] = useState<Set<number>>(new Set());
  const [expandedTopics, setExpandedTopics] = useState<Set<number>>(new Set());

  const [formData, setFormData] = useState({
    name: "",
    code: "",
    college_id: "",
    department_id: "",
    description: "",
    credits: "",
    is_active: true,
  });

  // Dialog states
  const [openChapterDialog, setOpenChapterDialog] = useState(false);
  const [editingChapter, setEditingChapter] = useState<Chapter | null>(null);
  const [chapterForm, setChapterForm] = useState({ name: "", description: "", order_index: 0, is_active: true });

  const [openTopicDialog, setOpenTopicDialog] = useState(false);
  const [editingTopic, setEditingTopic] = useState<CurriculumTopic | null>(null);
  const [selectedChapterForTopic, setSelectedChapterForTopic] = useState<number | null>(null);
  const [topicForm, setTopicForm] = useState({ name: "", description: "", order_index: 0, is_active: true });

  const [openSubTopicDialog, setOpenSubTopicDialog] = useState(false);
  const [editingSubTopic, setEditingSubTopic] = useState<SubTopic | null>(null);
  const [selectedTopicForSubTopic, setSelectedTopicForSubTopic] = useState<number | null>(null);
  const [subTopicForm, setSubTopicForm] = useState({ name: "", description: "", order_index: 0, is_active: true });

  const fetchCourse = async () => {
    try {
      const token = getToken();
      const response = await fetch(`/api/curriculum/courses/${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });
      const result = await response.json();
      if (result.success || response.ok) {
        const courseData = result.data.data || result.data;
        setCourse(courseData);
        setFormData({
          name: courseData.name,
          code: courseData.code,
          college_id: String(courseData.college_id ?? ""),
          department_id: courseData.department_id?.toString() || "",
          description: courseData.description || "",
          credits: (courseData.credit_hours ?? courseData.credits ?? "").toString(),
          is_active: courseData.is_active,
        });
        if (courseData.college_id) {
          fetchDepartments(courseData.college_id.toString());
        }
        fetchChapters();
      } else {
        setError(result.message || "Failed to load course");
      }
    } catch (err) {
      console.error("Error fetching course:", err);
      setError((err as Error)?.message || "Failed to load course. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const fetchColleges = async () => {
    try {
      const token = getToken();
      const response = await fetch("/api/colleges", {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });
      const result = await response.json();
      const data = result?.data?.data ?? result?.data ?? result ?? [];
      setColleges(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Error fetching colleges:", err);
    }
  };

  const fetchDepartments = async (collegeId: string) => {
    try {
      const token = getToken();
      const response = await fetch(`/api/colleges/${collegeId}/departments`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });
      const result = await response.json();
      const data = result?.data?.data ?? result?.data ?? result ?? [];
      setDepartments(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Error fetching departments:", err);
    }
  };

  const fetchChapters = async () => {
    try {
      const result = await curriculumApi.getChapters(parseInt(id));
      const chapterList = result ?? [];
      setChapters(chapterList);
    } catch (err) {
      console.error("Error fetching chapters:", err);
    }
  };

  const fetchTopics = async (chapterId: number) => {
    try {
      const result = await curriculumApi.getChapterTopics(chapterId);
      const topicList = result ?? [];
      setChapters(prev => prev.map(ch => ch.id === chapterId ? { ...ch, topics: topicList } : ch));
    } catch (err) {
      console.error("Error fetching topics:", err);
    }
  };

  const fetchSubTopics = async (topicId: number, chapterId: number) => {
    try {
      const result = await curriculumApi.getSubTopics(topicId);
      const subTopicList = result ?? [];
      setChapters(prev => prev.map(ch => 
        ch.id === chapterId 
          ? { ...ch, topics: (ch.topics || []).map(t => t.id === topicId ? { ...t, sub_topics: subTopicList } : t) } 
          : ch
      ));
    } catch (err) {
      console.error("Error fetching subtopics:", err);
    }
  };

  const handleCollegeChange = (value: string) => {
    setFormData({ ...formData, college_id: value, department_id: "" });
    if (value) {
      fetchDepartments(value);
    } else {
      setDepartments([]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(false);

    try {
      const token = getToken();
      const response = await fetch(`/api/curriculum/courses/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: formData.name,
          code: formData.code,
          college_id: parseInt(formData.college_id),
          department_id: formData.department_id ? parseInt(formData.department_id) : null,
          description: formData.description,
          credits: parseInt(formData.credits),
          credit_hours: parseInt(formData.credits),
          is_active: formData.is_active,
        }),
      });

      const result = await response.json();
      if (result.success || response.ok) {
        toast.success("Course updated successfully!");
        setSuccess(true);
      } else {
        setError(result.message || "Failed to update course");
      }
    } catch (err) {
      console.error("Error updating course:", err);
      setError("Failed to update course. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const deleteCourse = async () => {
    if (!confirm("Are you sure you want to delete this course? This action cannot be undone.")) return;
    
    try {
      const token = getToken();
      const response = await fetch(`/api/curriculum/courses/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      
      if (response.ok) {
        router.push("/admin/courses");
      } else {
        setError("Failed to delete course");
      }
    } catch (err) {
      console.error("Error deleting course:", err);
      setError("Failed to delete course. Please try again.");
    }
  };

  const handleCreateChapter = async () => {
    try {
      const chapterData = {
        course_id: parseInt(id),
        name: chapterForm.name,
        description: chapterForm.description,
        order_index: chapterForm.order_index,
        is_active: chapterForm.is_active,
      };
      await curriculumApi.createChapter(chapterData);
      toast.success("Chapter created!");
      setOpenChapterDialog(false);
      setChapterForm({ name: "", description: "", order_index: 0, is_active: true });
      fetchChapters();
    } catch (err) {
      console.error("Error creating chapter:", err);
      toast.error("Failed to create chapter");
    }
  };

  const handleEditChapter = async () => {
    if (!editingChapter) return;
    try {
      const chapterData = {
        name: chapterForm.name,
        description: chapterForm.description,
        order_index: chapterForm.order_index,
        is_active: chapterForm.is_active,
      };
      await curriculumApi.updateChapter(editingChapter.id, chapterData);
      toast.success("Chapter updated!");
      setOpenChapterDialog(false);
      setEditingChapter(null);
      fetchChapters();
    } catch (err) {
      console.error("Error updating chapter:", err);
      toast.error("Failed to update chapter");
    }
  };

  const handleDeleteChapter = async (chapterId: number) => {
    if (!confirm("Are you sure you want to delete this chapter?")) return;
    try {
      await curriculumApi.deleteChapter(chapterId);
      toast.success("Chapter deleted!");
      fetchChapters();
    } catch (err) {
      console.error("Error deleting chapter:", err);
      toast.error("Failed to delete chapter");
    }
  };

  const handleCreateTopic = async () => {
    if (!selectedChapterForTopic) return;
    try {
      const topicData = {
        chapter_id: selectedChapterForTopic,
        name: topicForm.name,
        description: topicForm.description,
        order_index: topicForm.order_index,
        is_active: topicForm.is_active,
      };
      await curriculumApi.createTopic(topicData);
      toast.success("Topic created!");
      setOpenTopicDialog(false);
      setTopicForm({ name: "", description: "", order_index: 0, is_active: true });
      setSelectedChapterForTopic(null);
      fetchTopics(selectedChapterForTopic);
    } catch (err) {
      console.error("Error creating topic:", err);
      toast.error("Failed to create topic");
    }
  };

  const handleEditTopic = async () => {
    if (!editingTopic) return;
    try {
      const topicData = {
        name: topicForm.name,
        description: topicForm.description,
        order_index: topicForm.order_index,
        is_active: topicForm.is_active,
      };
      await curriculumApi.updateTopic(editingTopic.id, topicData);
      toast.success("Topic updated!");
      setOpenTopicDialog(false);
      setEditingTopic(null);
      fetchChapters();
    } catch (err) {
      console.error("Error updating topic:", err);
      toast.error("Failed to update topic");
    }
  };

  const handleDeleteTopic = async (topicId: number, chapterId: number) => {
    if (!confirm("Are you sure you want to delete this topic?")) return;
    try {
      await curriculumApi.deleteTopic(topicId);
      toast.success("Topic deleted!");
      fetchTopics(chapterId);
    } catch (err) {
      console.error("Error deleting topic:", err);
      toast.error("Failed to delete topic");
    }
  };

  const handleCreateSubTopic = async () => {
    if (!selectedTopicForSubTopic) return;
    try {
      const subTopicData = {
        topic_id: selectedTopicForSubTopic,
        name: subTopicForm.name,
        description: subTopicForm.description,
        order_index: subTopicForm.order_index,
        is_active: subTopicForm.is_active,
      };
      await curriculumApi.createSubTopic(subTopicData);
      toast.success("Subtopic created!");
      setOpenSubTopicDialog(false);
      setSubTopicForm({ name: "", description: "", order_index: 0, is_active: true });
      setSelectedTopicForSubTopic(null);
      fetchChapters();
    } catch (err) {
      console.error("Error creating subtopic:", err);
      toast.error("Failed to create subtopic");
    }
  };

  const handleEditSubTopic = async () => {
    if (!editingSubTopic) return;
    try {
      const subTopicData = {
        name: subTopicForm.name,
        description: subTopicForm.description,
        order_index: subTopicForm.order_index,
        is_active: subTopicForm.is_active,
      };
      await curriculumApi.updateSubTopic(editingSubTopic.id, subTopicData);
      toast.success("Subtopic updated!");
      setOpenSubTopicDialog(false);
      setEditingSubTopic(null);
      fetchChapters();
    } catch (err) {
      console.error("Error updating subtopic:", err);
      toast.error("Failed to update subtopic");
    }
  };

  const handleDeleteSubTopic = async (subTopicId: number, topicId: number, chapterId: number) => {
    if (!confirm("Are you sure you want to delete this subtopic?")) return;
    try {
      await curriculumApi.deleteSubTopic(subTopicId);
      toast.success("Subtopic deleted!");
      fetchChapters();
    } catch (err) {
      console.error("Error deleting subtopic:", err);
      toast.error("Failed to delete subtopic");
    }
  };

  useEffect(() => {
    fetchCourse();
    fetchColleges();
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
      </div>
    );
  }

  if (error && !course) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4">
        <p className="text-red-500">{error}</p>
        <Button onClick={() => router.push("/admin/courses")} variant="outline">
          Back to Courses
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button
            variant="outline"
            onClick={() => router.push("/admin/courses")}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          <div>
            <h1 className="text-3xl font-bold">Edit Course</h1>
            <p className="text-muted-foreground mt-1">
              {course?.code} - {course?.name}
            </p>
          </div>
        </div>
        <Button variant="destructive" onClick={deleteCourse}>
          <Trash2 className="h-4 w-4 mr-2" />
          Delete Course
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle>Course Details</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-6">
                {error && (
                  <div className="p-4 bg-red-50 border border-red-200 rounded-md">
                    <p className="text-red-600">{error}</p>
                  </div>
                )}

                {success && (
                  <div className="p-4 bg-green-50 border border-green-200 rounded-md">
                    <p className="text-green-600">Course updated successfully!</p>
                  </div>
                )}

                <div className="space-y-4">
                  <div>
                    <Label htmlFor="name">Course Name *</Label>
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="code">Course Code *</Label>
                    <Input
                      id="code"
                      value={formData.code}
                      onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="college">College *</Label>
                    <Select value={formData.college_id} onValueChange={handleCollegeChange} required>
                      <SelectTrigger>
                        <SelectValue placeholder="Select college" />
                      </SelectTrigger>
                      <SelectContent>
                        {colleges.map((college) => (
                          <SelectItem key={college.id} value={college.id.toString()}>
                            {college.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="department">Department</Label>
                    <Select
                      value={formData.department_id}
                      onValueChange={(value) => setFormData({ ...formData, department_id: value })}
                      disabled={!formData.college_id}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select department" />
                      </SelectTrigger>
                      <SelectContent>
                        {departments.map((dept) => (
                          <SelectItem key={dept.id} value={dept.id.toString()}>
                            {dept.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      rows={4}
                    />
                  </div>
                  <div>
                    <Label htmlFor="credits">Credits *</Label>
                    <Input
                      id="credits"
                      type="number"
                      value={formData.credits}
                      onChange={(e) => setFormData({ ...formData, credits: e.target.value })}
                      required
                      min="1"
                    />
                  </div>
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id="is_active"
                      checked={formData.is_active}
                      onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                      className="h-4 w-4"
                    />
                    <Label htmlFor="is_active">Active</Label>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button type="submit" disabled={saving} className="flex-1">
                    <Save className="h-4 w-4 mr-2" />
                    {saving ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Chapters & Curriculum</CardTitle>
              <Button onClick={() => {
                setEditingChapter(null);
                setChapterForm({ name: "", description: "", order_index: 0, is_active: true });
                setOpenChapterDialog(true);
              }}>
                <Plus className="h-4 w-4 mr-2" />
                Add Chapter
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {chapters.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No chapters yet. Add your first chapter to get started.
                </div>
              ) : (
                chapters.map((chapter) => (
                  <div key={chapter.id} className="border rounded-lg overflow-hidden">
                    <div className="flex items-center justify-between p-4 bg-slate-50">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            const newExpanded = new Set(expandedChapters);
                            if (newExpanded.has(chapter.id)) {
                              newExpanded.delete(chapter.id);
                            } else {
                              newExpanded.add(chapter.id);
                              if (!chapter.topics) fetchTopics(chapter.id);
                            }
                            setExpandedChapters(newExpanded);
                          }}
                        >
                          {expandedChapters.has(chapter.id) ? (
                            <ChevronDown className="h-4 w-4" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          )}
                        </button>
                        <div>
                          <h3 className="font-semibold">{chapter.name}</h3>
                          <p className="text-sm text-muted-foreground">
                            {plural(chapter.topics?.length ?? chapter.topics_count ?? 0, "topic")}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedChapterForTopic(chapter.id);
                            setEditingTopic(null);
                            setTopicForm({ name: "", description: "", order_index: 0, is_active: true });
                            setOpenTopicDialog(true);
                          }}
                        >
                          <Plus className="h-4 w-4 mr-1" />
                          Add Topic
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => {
                              setEditingChapter(chapter);
                              setChapterForm({
                                name: chapter.name,
                                description: chapter.description || "",
                                order_index: chapter.order_index,
                                is_active: chapter.is_active
                              });
                              setOpenChapterDialog(true);
                            }}>
                              <Edit2 className="h-4 w-4 mr-2" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                              className="text-red-600"
                              onClick={() => handleDeleteChapter(chapter.id)}
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>

                    {expandedChapters.has(chapter.id) && (
                      <div className="p-4 pl-8 border-t space-y-3">
                        {(chapter.topics || []).length === 0 ? (
                          <div className="text-center py-4 text-sm text-muted-foreground">
                            No topics for this chapter
                          </div>
                        ) : (
                          chapter.topics?.map((topic) => (
                            <div key={topic.id} className="border rounded-lg overflow-hidden">
                              <div className="flex items-center justify-between p-3 bg-white">
                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={() => {
                                      const newExpanded = new Set(expandedTopics);
                                      if (newExpanded.has(topic.id)) {
                                        newExpanded.delete(topic.id);
                                      } else {
                                        newExpanded.add(topic.id);
                                        if (!topic.sub_topics) fetchSubTopics(topic.id, chapter.id);
                                      }
                                      setExpandedTopics(newExpanded);
                                    }}
                                  >
                                    {expandedTopics.has(topic.id) ? (
                                      <ChevronDown className="h-4 w-4" />
                                    ) : (
                                      <ChevronRight className="h-4 w-4" />
                                    )}
                                  </button>
                                  <div>
                                    <h4 className="font-medium">
                                      {topic.topic_name ?? "Untitled topic"}
                                    </h4>
                                    <p className="text-xs text-muted-foreground">
                                      {plural(topic.sub_topics?.length ?? 0, "subtopic")}
                                    </p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      setSelectedTopicForSubTopic(topic.id);
                                      setEditingSubTopic(null);
                                      setSubTopicForm({ name: "", description: "", order_index: 0, is_active: true });
                                      setOpenSubTopicDialog(true);
                                    }}
                                  >
                                    <Plus className="h-4 w-4 mr-1" />
                                    Add Subtopic
                                  </Button>
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <Button variant="ghost" size="sm">
                                        <MoreHorizontal className="h-4 w-4" />
                                      </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                      <DropdownMenuItem onClick={() => {
                                        setEditingTopic(topic);
                                        setTopicForm({
                                          name: topic.topic_name ?? "",
                                          description: topic.description || "",
                                          order_index: topic.order_index ?? 0,
                                          is_active: topic.is_active
                                        });
                                        setOpenTopicDialog(true);
                                      }}>
                                        <Edit2 className="h-4 w-4 mr-2" />
                                        Edit
                                      </DropdownMenuItem>
                                      <DropdownMenuItem 
                                        className="text-red-600"
                                        onClick={() => handleDeleteTopic(topic.id, chapter.id)}
                                      >
                                        <Trash2 className="h-4 w-4 mr-2" />
                                        Delete
                                      </DropdownMenuItem>
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </div>
                              </div>

                              {expandedTopics.has(topic.id) && (
                                <div className="p-3 pl-10 border-t space-y-2">
                                  {(topic.sub_topics || []).length === 0 ? (
                                    <div className="text-center py-2 text-xs text-muted-foreground">
                                      No subtopics for this topic
                                    </div>
                                  ) : (
                                    topic.sub_topics?.map((subtopic) => (
                                      <div key={subtopic.id} className="flex items-center justify-between p-2 rounded border">
                                        <span className="text-sm">
                                          {subtopic.title ?? "Untitled subtopic"}
                                        </span>
                                        <DropdownMenu>
                                          <DropdownMenuTrigger asChild>
                                            <Button variant="ghost" size="sm">
                                              <MoreHorizontal className="h-3 w-3" />
                                            </Button>
                                          </DropdownMenuTrigger>
                                          <DropdownMenuContent align="end">
                                            <DropdownMenuItem onClick={() => {
                                              setEditingSubTopic(subtopic);
                                              setSubTopicForm({
                                                name: subtopic.name,
                                                description: subtopic.description || "",
                                                order_index: subtopic.order_index,
                                                is_active: subtopic.is_active
                                              });
                                              setOpenSubTopicDialog(true);
                                            }}>
                                              <Edit2 className="h-3 w-3 mr-2" />
                                              Edit
                                            </DropdownMenuItem>
                                            <DropdownMenuItem 
                                              className="text-red-600"
                                              onClick={() => handleDeleteSubTopic(subtopic.id, topic.id, chapter.id)}
                                            >
                                              <Trash2 className="h-3 w-3 mr-2" />
                                              Delete
                                            </DropdownMenuItem>
                                          </DropdownMenuContent>
                                        </DropdownMenu>
                                      </div>
                                    ))
                                  )}
                                </div>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Chapter Dialog */}
      <Dialog open={openChapterDialog} onOpenChange={setOpenChapterDialog}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{editingChapter ? "Edit Chapter" : "Add Chapter"}</DialogTitle>
            <DialogDescription>
              {editingChapter ? "Update chapter details" : "Add a new chapter to this course"}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div>
              <Label htmlFor="chapter-name">Chapter Name *</Label>
              <Input
                id="chapter-name"
                value={chapterForm.name}
                onChange={(e) => setChapterForm({ ...chapterForm, name: e.target.value })}
                required
              />
            </div>
            <div>
              <Label htmlFor="chapter-description">Description</Label>
              <Textarea
                id="chapter-description"
                value={chapterForm.description}
                onChange={(e) => setChapterForm({ ...chapterForm, description: e.target.value })}
                rows={3}
              />
            </div>
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="chapter-active"
                checked={chapterForm.is_active}
                onChange={(e) => setChapterForm({ ...chapterForm, is_active: e.target.checked })}
                className="h-4 w-4"
              />
              <Label htmlFor="chapter-active">Active</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenChapterDialog(false)}>Cancel</Button>
            <Button onClick={editingChapter ? handleEditChapter : handleCreateChapter}>
              {editingChapter ? "Save Changes" : "Add Chapter"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Topic Dialog */}
      <Dialog open={openTopicDialog} onOpenChange={setOpenTopicDialog}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{editingTopic ? "Edit Topic" : "Add Topic"}</DialogTitle>
            <DialogDescription>
              {editingTopic ? "Update topic details" : "Add a new topic to this chapter"}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div>
              <Label htmlFor="topic-name">Topic Name *</Label>
              <Input
                id="topic-name"
                value={topicForm.name}
                onChange={(e) => setTopicForm({ ...topicForm, name: e.target.value })}
                required
              />
            </div>
            <div>
              <Label htmlFor="topic-description">Description</Label>
              <Textarea
                id="topic-description"
                value={topicForm.description}
                onChange={(e) => setTopicForm({ ...topicForm, description: e.target.value })}
                rows={3}
              />
            </div>
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="topic-active"
                checked={topicForm.is_active}
                onChange={(e) => setTopicForm({ ...topicForm, is_active: e.target.checked })}
                className="h-4 w-4"
              />
              <Label htmlFor="topic-active">Active</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenTopicDialog(false)}>Cancel</Button>
            <Button onClick={editingTopic ? handleEditTopic : handleCreateTopic}>
              {editingTopic ? "Save Changes" : "Add Topic"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* SubTopic Dialog */}
      <Dialog open={openSubTopicDialog} onOpenChange={setOpenSubTopicDialog}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{editingSubTopic ? "Edit Subtopic" : "Add Subtopic"}</DialogTitle>
            <DialogDescription>
              {editingSubTopic ? "Update subtopic details" : "Add a new subtopic to this topic"}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div>
              <Label htmlFor="subtopic-name">Subtopic Name *</Label>
              <Input
                id="subtopic-name"
                value={subTopicForm.name}
                onChange={(e) => setSubTopicForm({ ...subTopicForm, name: e.target.value })}
                required
              />
            </div>
            <div>
              <Label htmlFor="subtopic-description">Description</Label>
              <Textarea
                id="subtopic-description"
                value={subTopicForm.description}
                onChange={(e) => setSubTopicForm({ ...subTopicForm, description: e.target.value })}
                rows={3}
              />
            </div>
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="subtopic-active"
                checked={subTopicForm.is_active}
                onChange={(e) => setSubTopicForm({ ...subTopicForm, is_active: e.target.checked })}
                className="h-4 w-4"
              />
              <Label htmlFor="subtopic-active">Active</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenSubTopicDialog(false)}>Cancel</Button>
            <Button onClick={editingSubTopic ? handleEditSubTopic : handleCreateSubTopic}>
              {editingSubTopic ? "Save Changes" : "Add Subtopic"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
