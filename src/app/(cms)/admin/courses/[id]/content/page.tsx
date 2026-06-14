"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { curriculumApi } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { 
  BookOpen, 
  Layers, 
  FileText, 
  FolderTree, 
  ChevronRight, 
  ChevronDown,
  Plus,
  Edit,
  Trash2,
  ArrowLeft,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Chapter {
  id: number;
  course_id: number;
  name: string;
  display_order?: number;
  created_at: string;
  updated_at: string;
  topics?: Topic[];
}

interface Topic {
  id: number;
  chapter_id: number;
  name: string;
  display_order?: number;
  created_at: string;
  updated_at: string;
  sub_topics?: SubTopic[];
}

interface SubTopic {
  id: number;
  topic_id: number;
  name: string;
  display_order?: number;
  created_at: string;
  updated_at: string;
}

interface Course {
  id: number;
  curriculum_id: number;
  department_id?: number;
  name: string;
  course_code?: string;
  description?: string;
  chapters_count?: number;
  created_at: string;
  updated_at: string;
}

export default function CourseContentBuilderPage() {
  const params = useParams();
  const router = useRouter();
  const courseId = parseInt(params.id as string);

  const [course, setCourse] = useState<Course | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedChapters, setExpandedChapters] = useState<Set<number>>(new Set());
  const [expandedTopics, setExpandedTopics] = useState<Set<number>>(new Set());

  // Dialog states
  const [isChapterDialogOpen, setIsChapterDialogOpen] = useState(false);
  const [isTopicDialogOpen, setIsTopicDialogOpen] = useState(false);
  const [isSubTopicDialogOpen, setIsSubTopicDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  const [selectedChapter, setSelectedChapter] = useState<Chapter | null>(null);
  const [selectedTopic, setSelectedTopic] = useState<Topic | null>(null);
  const [selectedSubTopic, setSelectedSubTopic] = useState<SubTopic | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ type: string; name: string; id: number; dependencies?: any } | null>(null);

  const [formData, setFormData] = useState({ name: "", display_order: 0 });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    loadCourseContent();
  }, [courseId]);

  const loadCourseContent = async () => {
    try {
      setLoading(true);
      const courseRes = await curriculumApi.getCourse(courseId);
      setCourse(courseRes);

      const chaptersRes = await curriculumApi.getChapters(courseId);
      const chaptersData = Array.isArray(chaptersRes) ? chaptersRes : [];

      // Load topics for each chapter
      const chaptersWithTopics = await Promise.all(
        chaptersData.map(async (chapter: Chapter) => {
          const topicsRes = await curriculumApi.getChapterTopics(chapter.id);
          const topicsData = Array.isArray(topicsRes) ? topicsRes : [];

          // Load subtopics for each topic
          const topicsWithSubTopics = await Promise.all(
            topicsData.map(async (topic: Topic) => {
              const subTopicsRes = await curriculumApi.getSubTopics(topic.id);
              const subTopicsData = Array.isArray(subTopicsRes) ? subTopicsRes : [];
              return { ...topic, sub_topics: subTopicsData };
            })
          );

          return { ...chapter, topics: topicsWithSubTopics };
        })
      );

      setChapters(chaptersWithTopics);
    } catch (error) {
      console.error("Failed to load course content:", error);
      toast.error("Failed to load course content");
    } finally {
      setLoading(false);
    }
  };

  const toggleChapter = (chapterId: number) => {
    setExpandedChapters((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(chapterId)) {
        newSet.delete(chapterId);
      } else {
        newSet.add(chapterId);
      }
      return newSet;
    });
  };

  const toggleTopic = (topicId: number) => {
    setExpandedTopics((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(topicId)) {
        newSet.delete(topicId);
      } else {
        newSet.add(topicId);
      }
      return newSet;
    });
  };

  const openAddChapterDialog = () => {
    setSelectedChapter(null);
    setFormData({ name: "", display_order: chapters.length });
    setIsChapterDialogOpen(true);
  };

  const openEditChapterDialog = (chapter: Chapter) => {
    setSelectedChapter(chapter);
    setFormData({ name: chapter.name, display_order: chapter.display_order || 0 });
    setIsChapterDialogOpen(true);
  };

  const openAddTopicDialog = (chapter: Chapter) => {
    setSelectedChapter(chapter);
    setSelectedTopic(null);
    const topicCount = chapter.topics?.length || 0;
    setFormData({ name: "", display_order: topicCount });
    setIsTopicDialogOpen(true);
  };

  const openEditTopicDialog = (chapter: Chapter, topic: Topic) => {
    setSelectedChapter(chapter);
    setSelectedTopic(topic);
    setFormData({ name: topic.name, display_order: topic.display_order || 0 });
    setIsTopicDialogOpen(true);
  };

  const openAddSubTopicDialog = (chapter: Chapter, topic: Topic) => {
    setSelectedChapter(chapter);
    setSelectedTopic(topic);
    setSelectedSubTopic(null);
    const subTopicCount = topic.sub_topics?.length || 0;
    setFormData({ name: "", display_order: subTopicCount });
    setIsSubTopicDialogOpen(true);
  };

  const openEditSubTopicDialog = (chapter: Chapter, topic: Topic, subTopic: SubTopic) => {
    setSelectedChapter(chapter);
    setSelectedTopic(topic);
    setSelectedSubTopic(subTopic);
    setFormData({ name: subTopic.name, display_order: subTopic.display_order || 0 });
    setIsSubTopicDialogOpen(true);
  };

  const openDeleteDialog = async (type: string, name: string, id: number) => {
    try {
      setIsSubmitting(true);
      // Check dependencies before allowing delete
      const dependencies = await curriculumApi.checkDependencies(type, id);
      
      if (dependencies && dependencies.has_dependencies) {
        // Show dependency warning
        setDeleteTarget({ 
          type, 
          name, 
          id, 
          dependencies: dependencies 
        });
        setIsDeleteDialogOpen(true);
      } else {
        // No dependencies, proceed with delete
        setDeleteTarget({ type, name, id });
        setIsDeleteDialogOpen(true);
      }
    } catch (error) {
      console.error("Failed to check dependencies:", error);
      // Proceed with delete dialog anyway
      setDeleteTarget({ type, name, id });
      setIsDeleteDialogOpen(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveChapter = async () => {
    if (!formData.name.trim()) {
      toast.error("Chapter name is required");
      return;
    }
    try {
      setIsSubmitting(true);
      if (selectedChapter) {
        await curriculumApi.updateChapter(selectedChapter.id, formData);
        toast.success("Chapter updated successfully");
      } else {
        await curriculumApi.createChapter({ course_id: courseId, ...formData });
        toast.success("Chapter created successfully");
      }
      setIsChapterDialogOpen(false);
      loadCourseContent();
    } catch (error) {
      toast.error("Failed to save chapter");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveTopic = async () => {
    if (!formData.name.trim()) {
      toast.error("Topic name is required");
      return;
    }
    if (!selectedChapter) return;
    try {
      setIsSubmitting(true);
      if (selectedTopic) {
        await curriculumApi.updateTopic(selectedTopic.id, formData);
        toast.success("Topic updated successfully");
      } else {
        await curriculumApi.createTopic({ chapter_id: selectedChapter.id, ...formData });
        toast.success("Topic created successfully");
      }
      setIsTopicDialogOpen(false);
      loadCourseContent();
    } catch (error) {
      toast.error("Failed to save topic");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveSubTopic = async () => {
    if (!formData.name.trim()) {
      toast.error("SubTopic name is required");
      return;
    }
    if (!selectedTopic) return;
    try {
      setIsSubmitting(true);
      if (selectedSubTopic) {
        await curriculumApi.updateSubTopic(selectedSubTopic.id, formData);
        toast.success("SubTopic updated successfully");
      } else {
        await curriculumApi.createSubTopic({ topic_id: selectedTopic.id, ...formData });
        toast.success("SubTopic created successfully");
      }
      setIsSubTopicDialogOpen(false);
      loadCourseContent();
    } catch (error) {
      toast.error("Failed to save subtopic");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      setIsSubmitting(true);
      if (deleteTarget.type === "chapter") {
        await curriculumApi.deleteChapter(deleteTarget.id);
        toast.success("Chapter deleted successfully");
      } else if (deleteTarget.type === "topic") {
        await curriculumApi.deleteTopic(deleteTarget.id);
        toast.success("Topic deleted successfully");
      } else if (deleteTarget.type === "subtopic") {
        await curriculumApi.deleteSubTopic(deleteTarget.id);
        toast.success("SubTopic deleted successfully");
      }
      setIsDeleteDialogOpen(false);
      loadCourseContent();
    } catch (error) {
      toast.error("Failed to delete");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-4 md:p-8">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={() => router.back()} className="h-9 px-3">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back
        </Button>
        <div>
          <h1 className="text-4xl font-bold text-slate-900 tracking-tight">Course Content Builder</h1>
          <p className="text-slate-600 font-normal text-base mt-1">{course?.name}</p>
        </div>
      </div>

      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-xl font-semibold">
                <BookOpen className="h-5 w-5 text-[#594fb6]" />
                Curriculum Structure
              </CardTitle>
              <CardDescription className="text-base">
                Build and manage chapters, topics, and subtopics
              </CardDescription>
            </div>
            <Button onClick={openAddChapterDialog} className="h-9 px-4 rounded-lg font-semibold">
              <Plus className="h-4 w-4 mr-2" />
              Add Chapter
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {chapters.length === 0 ? (
            <div className="text-center py-12">
              <Layers className="h-12 w-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500">No chapters yet. Add your first chapter to get started.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {chapters.map((chapter) => (
                <div key={chapter.id} className="border border-slate-200 rounded-lg overflow-hidden">
                  <div
                    className="flex items-center gap-3 p-4 bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer"
                    onClick={() => toggleChapter(chapter.id)}
                  >
                    <ChevronRight
                      className={cn(
                        "h-4 w-4 text-slate-400 transition-transform",
                        expandedChapters.has(chapter.id) && "rotate-90"
                      )}
                    />
                    <Layers className="h-4 w-4 text-purple-500" />
                    <span className="font-medium text-slate-900 flex-1">{chapter.name}</span>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          openAddTopicDialog(chapter);
                        }}
                        className="h-8 w-8 p-0"
                        title="Add Topic"
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditChapterDialog(chapter);
                        }}
                        className="h-8 w-8 p-0"
                        title="Edit"
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          openDeleteDialog("chapter", chapter.name, chapter.id);
                        }}
                        className="h-8 w-8 p-0 text-red-600 hover:text-red-700"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  {expandedChapters.has(chapter.id) && chapter.topics && (
                    <div className="pl-8 pr-4 py-2 space-y-2 bg-white">
                      {chapter.topics.map((topic) => (
                        <div key={topic.id} className="border-l-2 border-slate-200 pl-4">
                          <div
                            className="flex items-center gap-3 p-3 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors"
                            onClick={() => toggleTopic(topic.id)}
                          >
                            <ChevronRight
                              className={cn(
                                "h-4 w-4 text-slate-400 transition-transform",
                                expandedTopics.has(topic.id) && "rotate-90"
                              )}
                            />
                            <FileText className="h-4 w-4 text-emerald-500" />
                            <span className="font-medium text-slate-900 flex-1">{topic.name}</span>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openAddSubTopicDialog(chapter, topic);
                                }}
                                className="h-8 w-8 p-0"
                                title="Add SubTopic"
                              >
                                <Plus className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditTopicDialog(chapter, topic);
                                }}
                                className="h-8 w-8 p-0"
                                title="Edit"
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openDeleteDialog("topic", topic.name, topic.id);
                                }}
                                className="h-8 w-8 p-0 text-red-600 hover:text-red-700"
                                title="Delete"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>

                          {expandedTopics.has(topic.id) && topic.sub_topics && (
                            <div className="pl-8 py-2 space-y-1">
                              {topic.sub_topics.map((subTopic) => (
                                <div
                                  key={subTopic.id}
                                  className="flex items-center gap-3 p-2 hover:bg-slate-50 rounded-lg border-l-2 border-slate-200 pl-4"
                                >
                                  <FolderTree className="h-4 w-4 text-orange-500" />
                                  <span className="text-slate-700 flex-1">{subTopic.name}</span>
                                  <div className="flex items-center gap-2">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => openEditSubTopicDialog(chapter, topic, subTopic)}
                                      className="h-7 w-7 p-0"
                                      title="Edit"
                                    >
                                      <Edit className="h-3.5 w-3.5" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => openDeleteDialog("subtopic", subTopic.name, subTopic.id)}
                                      className="h-7 w-7 p-0 text-red-600 hover:text-red-700"
                                      title="Delete"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  </div>
                                </div>
                              ))}
                              {topic.sub_topics?.length === 0 && (
                                <p className="text-sm text-slate-400 italic pl-7">No subtopics</p>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                      {chapter.topics?.length === 0 && (
                        <p className="text-sm text-slate-400 italic pl-7">No topics</p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={isChapterDialogOpen} onOpenChange={setIsChapterDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>{selectedChapter ? "Edit Chapter" : "Add Chapter"}</DialogTitle>
            <DialogDescription>
              {selectedChapter ? "Update the chapter details." : "Add a new chapter to the course."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="chapter-name">Name</Label>
              <Input
                id="chapter-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Chapter name"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="chapter-order">Display Order</Label>
              <Input
                id="chapter-order"
                type="number"
                value={formData.display_order}
                onChange={(e) => setFormData({ ...formData, display_order: parseInt(e.target.value) || 0 })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsChapterDialogOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleSaveChapter} disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isTopicDialogOpen} onOpenChange={setIsTopicDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>{selectedTopic ? "Edit Topic" : "Add Topic"}</DialogTitle>
            <DialogDescription>
              {selectedTopic ? "Update the topic details." : "Add a new topic to the chapter."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="topic-name">Name</Label>
              <Input
                id="topic-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Topic name"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="topic-order">Display Order</Label>
              <Input
                id="topic-order"
                type="number"
                value={formData.display_order}
                onChange={(e) => setFormData({ ...formData, display_order: parseInt(e.target.value) || 0 })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsTopicDialogOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleSaveTopic} disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isSubTopicDialogOpen} onOpenChange={setIsSubTopicDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>{selectedSubTopic ? "Edit SubTopic" : "Add SubTopic"}</DialogTitle>
            <DialogDescription>
              {selectedSubTopic ? "Update the subtopic details." : "Add a new subtopic to the topic."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="subtopic-name">Name</Label>
              <Input
                id="subtopic-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="SubTopic name"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="subtopic-order">Display Order</Label>
              <Input
                id="subtopic-order"
                type="number"
                value={formData.display_order}
                onChange={(e) => setFormData({ ...formData, display_order: parseInt(e.target.value) || 0 })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsSubTopicDialogOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleSaveSubTopic} disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Delete {deleteTarget?.type}</DialogTitle>
            <DialogDescription>
              {deleteTarget?.dependencies?.has_dependencies ? (
                <div className="space-y-2">
                  <p className="font-semibold text-red-600">
                    This {deleteTarget?.type} has dependencies and cannot be deleted:
                  </p>
                  <div className="bg-red-50 border border-red-200 rounded-lg p-3 space-y-1 text-sm">
                    {deleteTarget?.dependencies?.questions_count > 0 && (
                      <p>• {deleteTarget.dependencies.questions_count} Questions</p>
                    )}
                    {deleteTarget?.dependencies?.short_notes_count > 0 && (
                      <p>• {deleteTarget.dependencies.short_notes_count} Short Notes</p>
                    )}
                    {deleteTarget?.dependencies?.blueprint_items_count > 0 && (
                      <p>• {deleteTarget.dependencies.blueprint_items_count} Blueprint Items</p>
                    )}
                    {deleteTarget?.dependencies?.study_plans_count > 0 && (
                      <p>• {deleteTarget.dependencies.study_plans_count} Study Plans</p>
                    )}
                  </div>
                  <p className="text-slate-600">Please remove these dependencies before deleting.</p>
                </div>
              ) : (
                `Are you sure you want to delete "${deleteTarget?.name}"? This action cannot be undone.`
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            {!deleteTarget?.dependencies?.has_dependencies && (
              <Button onClick={handleDelete} disabled={isSubmitting} variant="destructive">
                {isSubmitting ? "Deleting..." : "Delete"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
