"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { studyAdminApi, type StudyPlan } from "@/lib/api";
import { Trash2, Target, GraduationCap, Calendar, BookOpen, LayoutDashboard, ArrowLeft, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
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
        const response: any = await studyAdminApi.getPlanDetail(id);
        setPlan(response?.data ?? response);
      } catch (err: any) {
        setError(err.message || "Failed to load study plan details");
        toast.error(err.message || "Failed to load study plan details");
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
      await studyAdminApi.deletePlan(plan.id);
      toast.success("Study plan deleted successfully");
      router.push("/admin/study-plans");
    } catch (err: any) {
      toast.error(err.message || "Failed to delete study plan");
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
    return (
      <div className="space-y-6 max-w-5xl mx-auto p-4">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-6">
            <Skeleton className="h-48 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
          <div><Skeleton className="h-48 w-full" /></div>
        </div>
      </div>
    );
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

  const targets = plan.targets;
  const availabilities = plan.availabilities;
  const tasks = plan.tasks;
  const daysOfWeek = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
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
                  <span className="text-sm text-slate-500 font-medium">Student</span>
                  <span className="text-slate-900">{safeRender(plan.student?.name || `Student #${plan.student_id}`)}</span>
                  {plan.student?.email && <span className="block text-sm text-slate-400">{plan.student.email}</span>}
                </div>
                <div className="space-y-1">
                  <span className="text-sm text-slate-500 font-medium">Exam Date</span>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-slate-400" />
                    <span className="text-slate-900">{plan.exam_date ? new Date(plan.exam_date).toLocaleDateString() : "—"}</span>
                  </div>
                </div>
                <div className="space-y-1">
                  <span className="text-sm text-slate-500 font-medium">Created On</span>
                  <span className="block text-slate-900">{plan.created_at ? new Date(plan.created_at).toLocaleDateString() : "—"}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {targets && targets.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BookOpen className="h-5 w-5 text-[#594fb6]" /> Selected Targets
                </CardTitle>
                <CardDescription>Courses, chapters, and topics targeted in this plan.</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>#</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Course</TableHead>
                      <TableHead>Chapter</TableHead>
                      <TableHead>Topic</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {targets.map((t) => (
                      <TableRow key={t.id}>
                        <TableCell className="font-medium text-slate-500">#{t.id}</TableCell>
                        <TableCell><Badge variant="outline">{t.target_type}</Badge></TableCell>
                        <TableCell>{safeRender(t.course?.name)}</TableCell>
                        <TableCell>{safeRender(t.chapter?.name)}</TableCell>
                        <TableCell>{safeRender(t.topic?.name || t.topic?.topic_name)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {tasks && tasks.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-5 w-5 text-[#594fb6]" /> Scheduled Tasks
                </CardTitle>
                <CardDescription>Tasks generated for this study plan.</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Title</TableHead>
                      <TableHead>Time</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tasks.map((t) => (
                      <TableRow key={t.id}>
                        <TableCell className="text-sm text-slate-600">{t.scheduled_date ? new Date(t.scheduled_date).toLocaleDateString() : "—"}</TableCell>
                        <TableCell className="font-medium">{safeRender(t.title)}</TableCell>
                        <TableCell className="text-sm text-slate-500">
                          {t.start_time && t.end_time ? `${t.start_time} - ${t.end_time}` : "—"}
                        </TableCell>
                        <TableCell>{getStatusBadge(t.status)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {(!targets || targets.length === 0) && (!tasks || tasks.length === 0) && (
            <Card>
              <CardContent className="py-8 text-center text-slate-500">
                No targets or tasks assigned yet.
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <LayoutDashboard className="h-5 w-5 text-[#594fb6]" /> Availability
              </CardTitle>
            </CardHeader>
            <CardContent>
              {availabilities && availabilities.length > 0 ? (
                <div className="space-y-3">
                  {availabilities.map((a) => (
                    <div key={a.id} className="flex items-center justify-between bg-slate-50 p-3 rounded-lg border border-slate-100">
                      <span className="text-sm font-medium text-slate-700">{daysOfWeek[a.day_of_week] || `Day ${a.day_of_week}`}</span>
                      <span className="text-xs text-slate-500">{a.start_time} - {a.end_time}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6 text-sm text-slate-400">No availability set</div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <LayoutDashboard className="h-5 w-5 text-[#594fb6]" /> Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                  <div className="text-xs text-slate-500 mb-1">Targets</div>
                  <div className="text-xl font-bold text-slate-900">{targets?.length || 0}</div>
                </div>
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                  <div className="text-xs text-slate-500 mb-1">Tasks</div>
                  <div className="text-xl font-bold text-slate-900">{tasks?.length || 0}</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
