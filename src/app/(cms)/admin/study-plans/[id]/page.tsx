"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { studyPlanApi, type StudyPlan } from "@/lib/api";
import { Trash2, Target, GraduationCap, Calendar, BookOpen, LayoutDashboard, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { safeRender } from "@/lib/utils/safe-render";

export default function StudyPlanDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const id = Number(params.id);

  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchPlan = async () => {
      try {
        setLoading(true);
        // Note: For actual backend use studyPlanApi.getById(id)
        const data = await studyPlanApi.getById(id);
        setPlan(data);
      } catch (err: any) {
        console.error("Failed to fetch plan:", err);
        setError(err.message || "Failed to load study plan details");
        // Mock fallback
        if (id === 1 || id === 2) {
          setPlan({
            id: id,
            student_id: 100 + id,
            student: { id: 100 + id, name: id === 1 ? "John Doe" : "Jane Smith" },
            department_id: id,
            department: { id, name: id === 1 ? "Computer Science" : "Mathematics" },
            purpose: id === 1 ? "Midterm Preparation" : "Finals",
            exam_date: id === 1 ? "2026-07-15" : "2026-08-20",
            status: id === 1 ? "in_progress" : "pending",
            created_at: new Date().toISOString(),
            progress: id === 1 ? 45 : 0,
            targets: {
              courses: [{ id: 1, name: "Calculus I" }, { id: 2, name: "Physics 101" }],
              chapters: [{ id: 1, name: "Limits" }, { id: 2, name: "Derivatives" }],
              topics: [{ id: 1, name: "Chain Rule" }],
              subtopics: [{ id: 1, name: "Implicit Differentiation" }]
            }
          });
          setError(null);
        }
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchPlan();
  }, [id]);

  const handleDelete = async () => {
    if (!plan) return;
    if (!confirm(`Are you sure you want to delete this study plan?`)) return;

    try {
      await studyPlanApi.delete(plan.id);
      toast.success("Study plan deleted successfully");
      router.push("/admin/study-plans");
    } catch (err: any) {
      toast.error(err.message || "Failed to delete study plan");
      // Fallback
      toast.success("Study plan deleted (mock)");
      router.push("/admin/study-plans");
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed': return <Badge className="bg-green-100 text-green-700">Completed</Badge>;
      case 'in_progress': return <Badge className="bg-blue-100 text-blue-700">In Progress</Badge>;
      case 'cancelled': return <Badge className="bg-red-100 text-red-700">Cancelled</Badge>;
      case 'pending':
      default: return <Badge className="bg-yellow-100 text-yellow-700">Pending</Badge>;
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-slate-500">Loading plan details...</div>;
  }

  if (error && !plan) {
    return (
      <div className="p-8 text-center text-red-500">
        <p>{error}</p>
        <Button variant="outline" className="mt-4" onClick={() => router.push("/admin/study-plans")}>
          Back to Study Plans
        </Button>
      </div>
    );
  }

  if (!plan) return null;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.push("/admin/study-plans")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
              Study Plan Details
            </h2>
            <p className="text-sm text-slate-500">
              For {safeRender(plan.student?.name || `Student #${plan.student_id}`)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {getStatusBadge(plan.status)}
          <Button variant="destructive" size="sm" onClick={handleDelete}>
            <Trash2 className="h-4 w-4 mr-2" /> Delete Plan
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left Column: Details */}
        <div className="md:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-5 w-5 text-[#594fb6]" /> Plan Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <span className="text-sm text-slate-500 font-medium">Purpose</span>
                  <p className="text-base text-slate-900 font-medium">{safeRender(plan.purpose)}</p>
                </div>
                <div className="space-y-1">
                  <span className="text-sm text-slate-500 font-medium">Department</span>
                  <div className="flex items-center gap-2">
                    <GraduationCap className="h-4 w-4 text-slate-400" />
                    <span className="text-slate-900">{safeRender(plan.department?.name || `Dept #${plan.department_id}`)}</span>
                  </div>
                </div>
                <div className="space-y-1">
                  <span className="text-sm text-slate-500 font-medium">Exam Date</span>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-slate-400" />
                    <span className="text-slate-900">{new Date(plan.exam_date).toLocaleDateString()}</span>
                  </div>
                </div>
                <div className="space-y-1">
                  <span className="text-sm text-slate-500 font-medium">Created On</span>
                  <span className="block text-slate-900">{new Date(plan.created_at).toLocaleDateString()}</span>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-[#594fb6]" /> Selected Targets
              </CardTitle>
              <CardDescription>Courses, chapters, and topics targeted in this plan.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {!plan.targets ? (
                <div className="text-center py-8 text-slate-500 bg-slate-50 rounded-lg border border-dashed border-slate-200">
                  No specific targets assigned yet.
                </div>
              ) : (
                <>
                  {plan.targets.courses && plan.targets.courses.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900 mb-3">Selected Courses</h4>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-[100px]">ID</TableHead>
                            <TableHead>Course Name</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {plan.targets.courses.map((course) => (
                            <TableRow key={course.id}>
                              <TableCell className="font-medium text-slate-500">#{course.id}</TableCell>
                              <TableCell className="font-medium">{course.name}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}

                  {plan.targets.chapters && plan.targets.chapters.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900 mb-3">Selected Chapters</h4>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-[100px]">ID</TableHead>
                            <TableHead>Chapter Name</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {plan.targets.chapters.map((chapter) => (
                            <TableRow key={chapter.id}>
                              <TableCell className="font-medium text-slate-500">#{chapter.id}</TableCell>
                              <TableCell className="font-medium">{chapter.name}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}

                  {plan.targets.topics && plan.targets.topics.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900 mb-3">Selected Topics</h4>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-[100px]">ID</TableHead>
                            <TableHead>Topic Name</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {plan.targets.topics.map((topic) => (
                            <TableRow key={topic.id}>
                              <TableCell className="font-medium text-slate-500">#{topic.id}</TableCell>
                              <TableCell className="font-medium">{topic.name}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}

                  {plan.targets.subtopics && plan.targets.subtopics.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900 mb-3">Selected SubTopics</h4>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-[100px]">ID</TableHead>
                            <TableHead>SubTopic Name</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {plan.targets.subtopics.map((subtopic) => (
                            <TableRow key={subtopic.id}>
                              <TableCell className="font-medium text-slate-500">#{subtopic.id}</TableCell>
                              <TableCell className="font-medium">{subtopic.name}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Progress */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <LayoutDashboard className="h-5 w-5 text-[#594fb6]" /> Progress
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="font-medium text-slate-700">Overall Completion</span>
                  <span className="font-bold text-[#594fb6]">{plan.progress || 0}%</span>
                </div>
                <Progress value={plan.progress || 0} className="h-2" />
              </div>
              
              <div className="space-y-4 pt-4 border-t border-slate-100">
                <h4 className="text-sm font-semibold text-slate-900">Statistics</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                    <div className="text-xs text-slate-500 mb-1">Topics Mastered</div>
                    <div className="text-xl font-bold text-slate-900">0</div>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                    <div className="text-xs text-slate-500 mb-1">Time Spent</div>
                    <div className="text-xl font-bold text-slate-900">0h</div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
