"use client";

import React, { useState, useEffect } from "react";
import { curriculumApi, departmentApi } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  BookOpen,
  Layers,
  FileText,
  FolderTree,
  ChevronRight,
  ChevronDown,
  Search,
  Maximize2,
  Minimize2,
  Loader2,
  GraduationCap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Course as ApiCourse, Chapter as ApiChapter, CurriculumTopic as ApiTopic, SubTopic as ApiSubTopic } from "@/lib/api";

interface Department {
  id: number;
  name: string;
}

interface SubTopic {
  id: number;
  topic_id: number;
  name: string;
  order_index: number;
}

interface Topic {
  id: number;
  chapter_id: number;
  name: string;
  order_index: number;
  sub_topics?: SubTopic[];
}

interface Chapter {
  id: number;
  course_id: number;
  name: string;
  order_index: number;
  topics?: Topic[];
}

interface Course {
  id: number;
  curriculum_id: number;
  department_id?: number;
  name: string;
  course_code?: string;
  description?: string;
  chapters_count?: number;
  chapters?: Chapter[];
}

interface CurriculumTree {
  department: Department;
  courses: Course[];
}

export default function CurriculumExplorerPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<number | null>(null);
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);
  const [curriculumTree, setCurriculumTree] = useState<CurriculumTree[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const calculateStats = () => {
    let totalChapters = 0;
    let totalTopics = 0;
    let totalSubTopics = 0;

    curriculumTree.forEach((tree) => {
      tree.courses.forEach((course) => {
        totalChapters += course.chapters?.length || 0;
        course.chapters?.forEach((chapter) => {
          totalTopics += chapter.topics?.length || 0;
          chapter.topics?.forEach((topic) => {
            totalSubTopics += topic.sub_topics?.length || 0;
          });
        });
      });
    });

    return {
      totalDepartments: departments.length,
      totalCourses: curriculumTree.reduce((sum, tree) => sum + tree.courses.length, 0),
      totalChapters,
      totalTopics,
      totalSubTopics,
    };
  };

  const stats = calculateStats();

  const [expandedDepartments, setExpandedDepartments] = useState<Set<number>>(new Set());
  const [expandedCourses, setExpandedCourses] = useState<Set<number>>(new Set());
  const [expandedChapters, setExpandedChapters] = useState<Set<number>>(new Set());
  const [expandedTopics, setExpandedTopics] = useState<Set<number>>(new Set());

  useEffect(() => {
    loadDepartments();
  }, []);

  useEffect(() => {
    if (selectedDepartmentId) {
      loadCurriculumTree(selectedDepartmentId);
    }
  }, [selectedDepartmentId]);

  const loadDepartments = async () => {
    try {
      const res = await departmentApi.getAllSimple();
      const extractArray = (res: any) => {
        if (!res) return [];
        if (Array.isArray(res)) return res;
        if (res.data && Array.isArray(res.data)) return res.data;
        if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
        return [];
      };
      const deps = extractArray(res);
      setDepartments(deps);
    } catch (err) {
      console.error("Failed to load departments:", err);
    }
  };

  const loadCurriculumTree = async (departmentId: number) => {
    try {
      setLoading(true);
      const treeRes = await curriculumApi.getTree(departmentId);
      const treeData = Array.isArray(treeRes) ? treeRes : [];

      // Load full curriculum data with chapters, topics, and subtopics
      const enrichedTree = await Promise.all(
        treeData.map(async (item: any) => {
          const coursesRes = await curriculumApi.departmentCourses(departmentId);
          const coursesData = Array.isArray(coursesRes) ? coursesRes : [];

          // Filter by selected course if applicable
          const filteredCourses = selectedCourseId
            ? coursesData.filter((c: ApiCourse) => c.id === selectedCourseId)
            : coursesData;

          // Load chapters for each course
          const coursesWithContent = await Promise.all(
            filteredCourses.map(async (course: ApiCourse) => {
              const chaptersRes = await curriculumApi.getChapters(course.id);
              const chaptersData = Array.isArray(chaptersRes) ? chaptersRes : [];

              // Load topics for each chapter
              const chaptersWithTopics = await Promise.all(
                chaptersData.map(async (chapter: ApiChapter) => {
                  const topicsRes = await curriculumApi.getChapterTopics(chapter.id);
                  const topicsData = Array.isArray(topicsRes) ? topicsRes : [];

                  // Load subtopics for each topic
                  const topicsWithSubTopics = await Promise.all(
                    topicsData.map(async (topic: ApiTopic) => {
                      const subTopicsRes = await curriculumApi.getSubTopics(topic.id);
                      const subTopicsData = Array.isArray(subTopicsRes) ? subTopicsRes : [];
                      return { ...topic, sub_topics: subTopicsData };
                    })
                  );

                  return { ...chapter, topics: topicsWithSubTopics };
                })
              );

              return { ...course, chapters: chaptersWithTopics };
            })
          );

          return {
            department: item.department || { id: departmentId, name: item.name || "Department" },
            courses: coursesWithContent as Course[],
          };
        })
      );

      setCurriculumTree(enrichedTree as CurriculumTree[]);
    } catch (error) {
      console.error("Failed to load curriculum tree:", error);
      toast.error("Failed to load curriculum tree");
    } finally {
      setLoading(false);
    }
  };

  const toggleDepartment = (deptId: number) => {
    setExpandedDepartments((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(deptId)) {
        newSet.delete(deptId);
      } else {
        newSet.add(deptId);
      }
      return newSet;
    });
  };

  const toggleCourse = (courseId: number) => {
    setExpandedCourses((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(courseId)) {
        newSet.delete(courseId);
      } else {
        newSet.add(courseId);
      }
      return newSet;
    });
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

  const expandAll = () => {
    const allDeptIds = new Set<number>();
    const allCourseIds = new Set<number>();
    const allChapterIds = new Set<number>();
    const allTopicIds = new Set<number>();

    curriculumTree.forEach((tree) => {
      allDeptIds.add(tree.department.id);
      tree.courses.forEach((course) => {
        allCourseIds.add(course.id);
        course.chapters?.forEach((chapter) => {
          allChapterIds.add(chapter.id);
          chapter.topics?.forEach((topic) => {
            allTopicIds.add(topic.id);
          });
        });
      });
    });

    setExpandedDepartments(allDeptIds);
    setExpandedCourses(allCourseIds);
    setExpandedChapters(allChapterIds);
    setExpandedTopics(allTopicIds);
  };

  const collapseAll = () => {
    setExpandedDepartments(new Set());
    setExpandedCourses(new Set());
    setExpandedChapters(new Set());
    setExpandedTopics(new Set());
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    if (query) {
      expandAll();
    }
  };

  const filterTree = (tree: CurriculumTree[]): CurriculumTree[] => {
    if (!searchQuery) return tree;

    const query = searchQuery.toLowerCase();
    return tree.map((deptTree) => ({
      ...deptTree,
      courses: deptTree.courses
        .map((course) => ({
          ...course,
          chapters: course.chapters
            ?.map((chapter) => ({
              ...chapter,
              topics: chapter.topics
                ?.map((topic) => ({
                  ...topic,
                  sub_topics: topic.sub_topics?.filter((st) =>
                    st.name.toLowerCase().includes(query)
                  ),
                }))
                .filter(
                  (topic) =>
                    topic.name.toLowerCase().includes(query) ||
                    (topic.sub_topics && topic.sub_topics.length > 0)
                ),
            }))
            .filter(
              (chapter) =>
                chapter.name.toLowerCase().includes(query) ||
                (chapter.topics && chapter.topics.length > 0)
            ),
        }))
        .filter(
          (course) =>
            course.name.toLowerCase().includes(query) ||
            (course.chapters && course.chapters.length > 0)
        ),
    }));
  };

  const filteredTree = filterTree(curriculumTree);

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-4 md:p-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold text-slate-900 tracking-tight">Curriculum Explorer</h1>
          <p className="text-slate-600 font-normal text-base mt-1">View curriculum across all departments</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={expandAll} className="border-slate-200 text-slate-600 bg-white h-9 px-4 rounded-lg font-semibold hover:bg-slate-50">
            <Maximize2 className="h-4 w-4 mr-2" />
            Expand All
          </Button>
          <Button variant="outline" size="sm" onClick={collapseAll} className="border-slate-200 text-slate-600 bg-white h-9 px-4 rounded-lg font-semibold hover:bg-slate-50">
            <Minimize2 className="h-4 w-4 mr-2" />
            Collapse All
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          { label: "Total Departments", value: stats.totalDepartments, icon: GraduationCap, color: "text-slate-600", bg: "bg-slate-50" },
          { label: "Total Courses", value: stats.totalCourses, icon: BookOpen, color: "text-blue-600", bg: "bg-blue-50" },
          { label: "Total Chapters", value: stats.totalChapters, icon: Layers, color: "text-purple-600", bg: "bg-purple-50" },
          { label: "Total Topics", value: stats.totalTopics, icon: FileText, color: "text-emerald-600", bg: "bg-emerald-50" },
          { label: "Total SubTopics", value: stats.totalSubTopics, icon: FolderTree, color: "text-orange-600", bg: "bg-orange-50" },
        ].map((stat, i) => (
          <div key={i} className="bg-white border border-slate-100 rounded-xl p-5 shadow-sm flex items-center gap-4 transition-all hover:shadow-md">
            <div className={cn("p-3 rounded-lg shrink-0", stat.bg)}>
              <stat.icon className={cn("h-6 w-6", stat.color)} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{stat.label}</p>
              <p className="text-2xl font-bold text-slate-900 leading-tight">
                {typeof stat.value === 'number' ? stat.value.toLocaleString() : stat.value}
              </p>
            </div>
          </div>
        ))}
      </div>

      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2 text-xl font-semibold">
                <FolderTree className="h-5 w-5 text-[#594fb6]" />
                Curriculum Structure
              </CardTitle>
              <CardDescription className="text-base">
                Browse departments, courses, chapters, topics, and subtopics
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Search curriculum..."
                  value={searchQuery}
                  onChange={(e) => handleSearch(e.target.value)}
                  className="pl-10 h-9 w-64 text-base"
                />
              </div>
              <Select
                value={selectedDepartmentId?.toString() || ""}
                onValueChange={(val) => setSelectedDepartmentId(val ? parseInt(val) : null)}
              >
                <SelectTrigger className="w-48 h-9">
                  <SelectValue placeholder="All Departments" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Departments</SelectItem>
                  {departments.map((dept) => (
                    <SelectItem key={dept.id} value={dept.id.toString()}>
                      {dept.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
            </div>
          ) : filteredTree.length === 0 ? (
            <div className="text-center py-12">
              <FolderTree className="h-12 w-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500">No curriculum found. Select a department to view its curriculum.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredTree.map((tree) => (
                <div key={tree.department.id} className="border border-slate-200 rounded-lg overflow-hidden">
                  <div
                    className="flex items-center gap-3 p-4 bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer"
                    onClick={() => toggleDepartment(tree.department.id)}
                  >
                    <ChevronRight
                      className={cn(
                        "h-4 w-4 text-slate-400 transition-transform",
                        expandedDepartments.has(tree.department.id) && "rotate-90"
                      )}
                    />
                    <BookOpen className="h-4 w-4 text-blue-500" />
                    <span className="font-semibold text-slate-900 flex-1">{tree.department.name}</span>
                    <span className="text-sm text-slate-500">{tree.courses.length} courses</span>
                  </div>

                  {expandedDepartments.has(tree.department.id) && (
                    <div className="pl-4 pr-4 py-2 space-y-2 bg-white">
                      {tree.courses.map((course) => (
                        <div key={course.id} className="border-l-2 border-slate-200 pl-4">
                          <div
                            className="flex items-center gap-3 p-3 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors"
                            onClick={() => toggleCourse(course.id)}
                          >
                            <ChevronRight
                              className={cn(
                                "h-4 w-4 text-slate-400 transition-transform",
                                expandedCourses.has(course.id) && "rotate-90"
                              )}
                            />
                            <BookOpen className="h-4 w-4 text-indigo-500" />
                            <span className="font-medium text-slate-900 flex-1">{course.name}</span>
                            <span className="text-sm text-slate-500">{course.chapters?.length || 0} chapters</span>
                          </div>

                          {expandedCourses.has(course.id) && course.chapters && (
                            <div className="pl-4 py-2 space-y-1">
                              {course.chapters.map((chapter) => (
                                <div key={chapter.id}>
                                  <div
                                    className="flex items-center gap-3 p-2 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors border-l-2 border-slate-200 pl-4"
                                    onClick={() => toggleChapter(chapter.id)}
                                  >
                                    <ChevronRight
                                      className={cn(
                                        "h-4 w-4 text-slate-400 transition-transform",
                                        expandedChapters.has(chapter.id) && "rotate-90"
                                      )}
                                    />
                                    <Layers className="h-4 w-4 text-purple-500" />
                                    <span className="text-slate-700 flex-1">{chapter.name}</span>
                                    <span className="text-xs text-slate-500">{chapter.topics?.length || 0} topics</span>
                                  </div>

                                  {expandedChapters.has(chapter.id) && chapter.topics && (
                                    <div className="pl-4 py-1 space-y-1">
                                      {chapter.topics.map((topic) => (
                                        <div key={topic.id}>
                                          <div
                                            className="flex items-center gap-3 p-2 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors border-l-2 border-slate-200 pl-4"
                                            onClick={() => toggleTopic(topic.id)}
                                          >
                                            <ChevronRight
                                              className={cn(
                                                "h-4 w-4 text-slate-400 transition-transform",
                                                expandedTopics.has(topic.id) && "rotate-90"
                                              )}
                                            />
                                            <FileText className="h-4 w-4 text-emerald-500" />
                                            <span className="text-slate-700 flex-1 text-sm">{topic.name}</span>
                                            <span className="text-xs text-slate-500">{topic.sub_topics?.length || 0} subtopics</span>
                                          </div>

                                          {expandedTopics.has(topic.id) && topic.sub_topics && (
                                            <div className="pl-4 py-1 space-y-1">
                                              {topic.sub_topics.map((subTopic) => (
                                                <div
                                                  key={subTopic.id}
                                                  className="flex items-center gap-3 p-2 hover:bg-slate-50 rounded-lg border-l-2 border-slate-200 pl-4"
                                                >
                                                  <FolderTree className="h-4 w-4 text-orange-500" />
                                                  <span className="text-slate-600 flex-1 text-sm">{subTopic.name}</span>
                                                </div>
                                              ))}
                                            </div>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
