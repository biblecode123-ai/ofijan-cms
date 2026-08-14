"use client";

import React, { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth-store";
import { studyMaterialApi, courseApi, chapterApi, topicApi, subtopicApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Upload,
  X,
  FileText,
  ArrowLeft,
  Loader2,
  Check,
  Bookmark,
  Book,
  FileDown,
  Info,
  ShieldCheck,
  AlertCircle
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function UploadStudyMaterialPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuthStore();
  const [isLoading, setIsLoading] = useState(false);

  // Form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<string>("short_note");
  const [audience, setAudience] = useState<string>("public");
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Hierarchy state
  const [departments, setDepartments] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [chapters, setChapters] = useState<any[]>([]);
  const [topics, setTopics] = useState<any[]>([]);
  const [subTopics, setSubTopics] = useState<any[]>([]);

  const [departmentId, setDepartmentId] = useState<string>("");
  const [courseId, setCourseId] = useState<string>("");
  const [chapterId, setChapterId] = useState<string>("");
  const [topicId, setTopicId] = useState<string>("");
  const [subTopicId, setSubTopicId] = useState<string>("");

  const [loadingDepartments, setLoadingDepartments] = useState(false);
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [loadingChapters, setLoadingChapters] = useState(false);
  const [loadingTopics, setLoadingTopics] = useState(false);
  const [loadingSubTopics, setLoadingSubTopics] = useState(false);

  // Load departments on mount
  useEffect(() => {
    if (isAuthenticated) {
      loadDepartments();
    }
  }, [isAuthenticated]);

  const loadDepartments = async () => {
    try {
      setLoadingDepartments(true);
      const { departmentApi } = await import("@/lib/api");
      const response = await departmentApi.getAllSimple();
      const list = Array.isArray(response) ? response : (response as any)?.data || [];
      setDepartments(list);
    } catch (error) {
      console.error("Failed to load departments:", error);
    } finally {
      setLoadingDepartments(false);
    }
  };

  const loadCourses = async (deptId: number) => {
    try {
      setLoadingCourses(true);
      const response = await courseApi.getAll({ department_id: deptId, per_page: 500 });
      const list = Array.isArray(response) ? response : (response as any)?.data || [];
      setCourses(list);
    } catch (error) {
      console.error("Failed to load courses:", error);
    } finally {
      setLoadingCourses(false);
    }
  };

  const loadChapters = async (courseId: number) => {
    try {
      setLoadingChapters(true);
      const response = await chapterApi.getByCourse(courseId);
      const list = Array.isArray(response) ? response : (response as any)?.data || [];
      setChapters(list);
    } catch (error) {
      console.error("Failed to load chapters:", error);
    } finally {
      setLoadingChapters(false);
    }
  };

  const loadTopics = async (chapterId: number) => {
    try {
      setLoadingTopics(true);
      const response = await topicApi.getByChapter(chapterId);
      const list = Array.isArray(response) ? response : (response as any)?.data || [];
      setTopics(list);
    } catch (error) {
      console.error("Failed to load topics:", error);
    } finally {
      setLoadingTopics(false);
    }
  };

  const loadSubTopics = async (topicId: number) => {
    try {
      setLoadingSubTopics(true);
      const response = await subtopicApi.getByTopic(topicId);
      const list = Array.isArray(response) ? response : (response as any)?.data || [];
      setSubTopics(list);
    } catch (error) {
      console.error("Failed to load sub-topics:", error);
    } finally {
      setLoadingSubTopics(false);
    }
  };

  // Handle hierarchy changes - cascade resets
  const handleDepartmentChange = (val: string) => {
    const id = val === "none" ? "" : val;
    setDepartmentId(id);
    // Reset all children
    setCourseId("");
    setChapterId("");
    setTopicId("");
    setSubTopicId("");
    setCourses([]);
    setChapters([]);
    setTopics([]);
    setSubTopics([]);
    // Load courses for selected department
    if (id) {
      loadCourses(Number(id));
    }
  };

  const handleCourseChange = (val: string) => {
    const id = val === "none" ? "" : val;
    setCourseId(id);
    // Reset all children
    setChapterId("");
    setTopicId("");
    setSubTopicId("");
    setChapters([]);
    setTopics([]);
    setSubTopics([]);
    // Load chapters for selected course
    if (id) {
      loadChapters(Number(id));
    }
  };

  const handleChapterChange = (val: string) => {
    const id = val === "none" ? "" : val;
    setChapterId(id);
    // Reset children
    setTopicId("");
    setSubTopicId("");
    setTopics([]);
    setSubTopics([]);
    // Load topics for selected chapter
    if (id) {
      loadTopics(Number(id));
    }
  };

  const handleTopicChange = (val: string) => {
    const id = val === "none" ? "" : val;
    setTopicId(id);
    // Reset children
    setSubTopicId("");
    setSubTopics([]);
    // Load sub-topics for selected topic
    if (id) {
      loadSubTopics(Number(id));
    }
  };

  const handleSubTopicChange = (val: string) => {
    setSubTopicId(val === "none" ? "" : val);
  };

  const handleFileDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      const selectedFile = files[0];
      if (selectedFile.size > 50 * 1024 * 1024) {
        toast.error("File size exceeds 50MB limit");
        return;
      }
      setFile(selectedFile);
    }
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      if (selectedFile.size > 50 * 1024 * 1024) {
        toast.error("File size exceeds 50MB limit");
        return;
      }
      setFile(selectedFile);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      toast.error("Please enter a title");
      return;
    }

    if (!departmentId) {
      toast.error("Please select a department");
      return;
    }

    if (!courseId) {
      toast.error("Please select a course");
      return;
    }

    if (!file) {
      toast.error("Please upload a file");
      return;
    }

    try {
      setIsLoading(true);

      const formData = new FormData();
      formData.append("title", title);
      formData.append("description", description);
      formData.append("type", type);
      formData.append("audience", audience);
      formData.append("department_id", departmentId);
      formData.append("course_id", courseId);
      if (chapterId) formData.append("chapter_id", chapterId);
      if (topicId) formData.append("topic_id", topicId);
      if (subTopicId) formData.append("sub_topic_id", subTopicId);
      formData.append("file", file);

      await studyMaterialApi.create(formData);

      toast.success("Study material uploaded successfully!");
      router.push("/admin/study-materials");
      router.refresh();
    } catch (error: any) {
      toast.error(error.message || "Failed to upload study material");
    } finally {
      setIsLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh]">
        <Loader2 className="h-10 w-10 animate-spin text-primary mb-4" />
        <span className="text-slate-500 font-medium">Checking authentication...</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] max-w-md mx-auto text-center px-6">
        <div className="p-4 bg-amber-50 rounded-full mb-6 ring-8 ring-amber-50/50">
          <ShieldCheck className="h-10 w-10 text-amber-600" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900">Authentication Required</h2>
        <p className="text-slate-500 mt-2 mb-8">
          You need to be logged in with administrative privileges to upload study materials.
        </p>
        <Button size="lg" className="w-full" onClick={() => router.push("/login")}>
          Return to Login
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-12 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-6">
        <div className="flex items-center gap-4">
          <Button
            variant="outline"
            size="icon"
            className="rounded-full hover:bg-slate-100 transition-colors"
            onClick={() => router.back()}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Upload Material</h1>
            <p className="text-slate-500 text-sm md:text-base">Add new blueprints, notes, or books to the library.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="px-3 py-1 bg-blue-50 text-blue-700 border-blue-200">
            Admin Portal
          </Badge>
          <Badge variant="outline" className="px-3 py-1 bg-slate-50 text-slate-700">
            Version 2.0
          </Badge>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column - Form Content */}
        <div className="lg:col-span-8 space-y-8">
          <Card className="border-slate-200 shadow-sm overflow-hidden border-t-4 border-t-primary">
            <CardHeader className="bg-slate-50/50">
              <CardTitle>Content Details</CardTitle>
              <CardDescription>Provide information about the study material you are uploading.</CardDescription>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              <div className="space-y-2">
                <Label htmlFor="title" className="text-sm font-semibold text-slate-700">
                  Title <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. 2024 Exam Blueprint - Clinical Medicine"
                  className="h-11 focus-visible:ring-primary transition-all"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description" className="text-sm font-semibold text-slate-700">Description</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Provide a brief overview of what this material contains..."
                  className="min-h-[120px] resize-none focus-visible:ring-primary transition-all"
                />
              </div>

              {/* Hierarchy Selectors */}
              <div className="pt-2 space-y-4">
                <div className="space-y-2">
                  <Label className="text-sm font-semibold text-slate-700">
                    Material Type <span className="text-red-500">*</span>
                  </Label>
                  <Select value={type} onValueChange={(val) => setType(val)}>
                    <SelectTrigger className="h-11">
                      <SelectValue placeholder="Select material type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="short_note">Short Note</SelectItem>
                      <SelectItem value="book">Book</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="text-sm font-semibold text-slate-700">
                    Audience <span className="text-red-500">*</span>
                  </Label>
                  <Select value={audience} onValueChange={(val) => setAudience(val)}>
                    <SelectTrigger className="h-11">
                      <SelectValue placeholder="Select audience" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="public">Public (Everyone)</SelectItem>
                      <SelectItem value="premium">Premium Students</SelectItem>
                      <SelectItem value="tutorial">Tutorial Students</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center gap-2 mb-2">
                  <Bookmark className="h-4 w-4 text-primary" />
                  <Label className="text-sm font-semibold text-slate-700">Classification</Label>
                </div>

                {/* Department - Required */}
                <div className="space-y-2">
                  <Label htmlFor="department" className="text-sm font-semibold text-slate-700">
                    Department <span className="text-red-500">*</span>
                  </Label>
                  <Select value={departmentId} onValueChange={handleDepartmentChange} disabled={loadingDepartments}>
                    <SelectTrigger className="h-11">
                      <SelectValue placeholder={loadingDepartments ? "Loading departments..." : "Select department"} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No department (General)</SelectItem>
                      {departments.map((d) => (
                        <SelectItem key={d.id} value={String(d.id)}>
                          {d.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Course - Conditional on department */}
                {departmentId && (
                <div className="space-y-2 animate-in fade-in duration-200">
                  <Label htmlFor="course" className="text-sm font-semibold text-slate-700">
                    Course / Subject <span className="text-red-500">*</span>
                  </Label>
                  <Select value={courseId} onValueChange={handleCourseChange} disabled={loadingCourses}>
                    <SelectTrigger className="h-11">
                      <SelectValue placeholder={loadingCourses ? "Loading courses..." : "Select course"} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No course (Department level)</SelectItem>
                      {courses.map((c) => (
                        <SelectItem key={c.id} value={String(c.id)}>
                          {c.name} {c.code ? `(${c.code})` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                )}

                {/* Chapter - Conditional */}
                {courseId && (
                  <div className="space-y-2 animate-in fade-in duration-200">
                    <Label htmlFor="chapter" className="text-sm font-semibold text-slate-700">Chapter</Label>
                    <Select value={chapterId} onValueChange={handleChapterChange} disabled={loadingChapters}>
                      <SelectTrigger className="h-11">
                        <SelectValue placeholder={loadingChapters ? "Loading chapters..." : "Select chapter (optional)"} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No chapter (Course level)</SelectItem>
                        {chapters.map((ch) => (
                          <SelectItem key={ch.id} value={String(ch.id)}>
                            {ch.name}
                          </SelectItem>
                        ))}
                        {chapters.length === 0 && !loadingChapters && (
                          <SelectItem value="none" disabled>No chapters available</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Topic - Conditional */}
                {chapterId && (
                  <div className="space-y-2 animate-in fade-in duration-200">
                    <Label htmlFor="topic" className="text-sm font-semibold text-slate-700">Topic</Label>
                    <Select value={topicId} onValueChange={handleTopicChange} disabled={loadingTopics}>
                      <SelectTrigger className="h-11">
                        <SelectValue placeholder={loadingTopics ? "Loading topics..." : "Select topic (optional)"} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No topic (Chapter level)</SelectItem>
                        {topics.map((t) => (
                          <SelectItem key={t.id} value={String(t.id)}>
                            {t.topic_name || t.name}
                          </SelectItem>
                        ))}
                        {topics.length === 0 && !loadingTopics && (
                          <SelectItem value="none" disabled>No topics available</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Sub-topic - Conditional */}
                {topicId && (
                  <div className="space-y-2 animate-in fade-in duration-200">
                    <Label htmlFor="sub-topic" className="text-sm font-semibold text-slate-700">Sub-topic</Label>
                    <Select value={subTopicId} onValueChange={handleSubTopicChange} disabled={loadingSubTopics}>
                      <SelectTrigger className="h-11">
                        <SelectValue placeholder={loadingSubTopics ? "Loading sub-topics..." : "Select sub-topic (optional)"} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No sub-topic (Topic level)</SelectItem>
                        {subTopics.map((st) => (
                          <SelectItem key={st.id} value={String(st.id)}>
                            {st.name}
                          </SelectItem>
                        ))}
                        {subTopics.length === 0 && !loadingSubTopics && (
                          <SelectItem value="none" disabled>No sub-topics available</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Hierarchy level indicator */}
                {departmentId && (
                  <div className="flex items-center gap-2 p-3 bg-blue-50 rounded-lg border border-blue-100">
                    <Info className="h-4 w-4 text-blue-600 shrink-0" />
                    <p className="text-xs text-blue-700 font-medium">
                      Material will be saved at{" "}
                      <span className="font-bold">
                        {!courseId && "Department level"}
                        {courseId && !chapterId && "Course level"}
                        {chapterId && !topicId && "Chapter level"}
                        {topicId && !subTopicId && "Topic level"}
                        {subTopicId && "Sub-topic level"}
                      </span>
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Guidelines Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex gap-3 p-4 bg-blue-50 border border-blue-100 rounded-xl">
              <Info className="h-5 w-5 text-blue-600 shrink-0" />
              <div>
                <h4 className="text-sm font-bold text-blue-900">Upload Tips</h4>
                <p className="text-xs text-blue-700 mt-1 leading-relaxed">
                  Use clear, descriptive titles. Students search by title and topic first.
                </p>
              </div>
            </div>
            <div className="flex gap-3 p-4 bg-slate-50 border border-slate-200 rounded-xl">
              <ShieldCheck className="h-5 w-5 text-slate-600 shrink-0" />
              <div>
                <h4 className="text-sm font-bold text-slate-900">Visibility</h4>
                <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                  Materials are instantly visible to students once uploaded. Double-check for accuracy.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column - File Upload & Submit */}
        <div className="lg:col-span-4 space-y-6">
          <Card className="border-slate-200 shadow-sm h-full flex flex-col">
            <CardHeader>
              <CardTitle className="text-lg">File Attachment</CardTitle>
              <CardDescription>Upload the document here.</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col gap-6">
              <div
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleFileDrop}
                className={cn(
                  "flex-1 border-2 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center text-center transition-all duration-200 min-h-[250px]",
                  isDragging 
                    ? "border-primary bg-primary/5 scale-[1.02] shadow-inner" 
                    : "border-slate-200 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-300",
                  file ? "border-green-200 bg-green-50/30" : ""
                )}
              >
                {file ? (
                  <div className="space-y-4 animate-in zoom-in-95 duration-200">
                    <div className="relative mx-auto">
                      <div className="p-4 bg-white rounded-2xl shadow-sm border border-green-100 ring-4 ring-green-50">
                        <FileDown className="h-10 w-10 text-green-600" />
                      </div>
                      <button
                        type="button"
                        onClick={() => setFile(null)}
                        className="absolute -top-2 -right-2 p-1 bg-red-100 text-red-600 rounded-full hover:bg-red-200 transition-colors shadow-sm"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="space-y-1">
                      <p className="font-bold text-slate-900 truncate max-w-[220px] mx-auto px-2">
                        {file.name}
                      </p>
                      <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                        {(file.size / 1024 / 1024).toFixed(2)} MB
                      </p>
                    </div>
                    <Badge variant="outline" className="bg-white text-green-700 border-green-200 font-semibold px-3">
                      Ready to Upload
                    </Badge>
                  </div>
                ) : (
                  <label className="cursor-pointer w-full group">
                    <input
                      type="file"
                      className="hidden"
                      onChange={handleFileChange}
                      accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
                    />
                    <div className="flex flex-col items-center gap-4">
                      <div className="p-4 bg-white rounded-2xl shadow-sm border border-slate-100 group-hover:scale-110 transition-transform duration-300">
                        <Upload className="h-8 w-8 text-primary" />
                      </div>
                      <div className="space-y-2">
                        <p className="text-sm font-bold text-slate-900">
                          Click or drag to upload
                        </p>
                        <p className="text-xs text-slate-500 max-w-[180px] mx-auto leading-relaxed">
                          PDF, Word, or PowerPoint files up to 50MB.
                        </p>
                      </div>
                    </div>
                  </label>
                )}
              </div>

              <div className="space-y-3">
                <Button
                  type="submit"
                  size="lg"
                  className="w-full h-12 text-base font-bold shadow-md shadow-primary/20 hover:translate-y-[-2px] transition-all"
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Check className="h-5 w-5 mr-2" />
                      Publish Material
                    </>
                  )}
                </Button>
                
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                  onClick={() => router.back()}
                  disabled={isLoading}
                >
                  Cancel
                </Button>
              </div>
              
              {!file && (
                <div className="flex items-center gap-2 p-3 bg-amber-50 rounded-lg border border-amber-100 text-amber-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <p className="text-[10px] font-medium leading-tight">
                    You must select a file before you can publish this material.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  );
}
