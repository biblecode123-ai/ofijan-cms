"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { studyAdminApi, type StudyPlanTask } from "@/lib/api";
import { ArrowLeft, ClipboardList, Calendar, Clock, User, Target, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { safeRender } from "@/lib/utils/safe-render";

export default function StudyTaskDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const id = Number(params.id);

  const [task, setTask] = useState<StudyPlanTask | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchTask = async () => {
      try {
        setLoading(true);
        const response: any = await studyAdminApi.getTaskDetail(id);
        setTask(response?.data ?? response);
      } catch (err: any) {
        setError(err.message || "Failed to load task details");
        toast.error(err.message || "Failed to load task details");
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchTask();
  }, [id]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge className="bg-green-100 text-green-700">Completed</Badge>;
      case 'missed':
        return <Badge className="bg-red-100 text-red-700">Missed</Badge>;
      case 'pending':
      default:
        return <Badge className="bg-yellow-100 text-yellow-700">Pending</Badge>;
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 max-w-4xl mx-auto p-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (error && !task) {
    return (
      <div className="p-8 text-center text-red-500">
        <p>{error}</p>
        <Button variant="outline" className="mt-4" onClick={() => router.push("/admin/study-tasks")}>
          Back to Study Tasks
        </Button>
      </div>
    );
  }

  if (!task) return null;

  const plan = task.studyPlan;
  const target = task.target;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => router.push("/admin/study-tasks")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <ClipboardList className="h-6 w-6 text-[#594fb6]" />
            Study Task Details
          </h2>
          <p className="text-sm text-slate-500">{safeRender(task.title)}</p>
        </div>
        <div className="ml-auto">{getStatusBadge(task.status)}</div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardList className="h-4 w-4 text-[#594fb6]" /> Task Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <span className="text-xs text-slate-500 font-medium uppercase">Title</span>
              <p className="text-slate-900 font-medium">{safeRender(task.title)}</p>
            </div>
            {task.description && (
              <div className="space-y-1">
                <span className="text-xs text-slate-500 font-medium uppercase">Description</span>
                <p className="text-sm text-slate-700">{safeRender(task.description)}</p>
              </div>
            )}
            {task.scheduled_date && (
              <div className="space-y-1">
                <span className="text-xs text-slate-500 font-medium uppercase">Scheduled Date</span>
                <div className="flex items-center gap-2 text-sm text-slate-700">
                  <Calendar className="h-4 w-4 text-slate-400" />
                  {new Date(task.scheduled_date).toLocaleDateString()}
                </div>
              </div>
            )}
            {task.start_time && task.end_time && (
              <div className="space-y-1">
                <span className="text-xs text-slate-500 font-medium uppercase">Time Slot</span>
                <div className="flex items-center gap-2 text-sm text-slate-700">
                  <Clock className="h-4 w-4 text-slate-400" />
                  {task.start_time} - {task.end_time}
                </div>
              </div>
            )}
            <div className="space-y-1">
              <span className="text-xs text-slate-500 font-medium uppercase">Order</span>
              <span className="text-sm text-slate-700">{task.order ?? "—"}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="h-4 w-4 text-[#594fb6]" /> Student & Plan
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <span className="text-xs text-slate-500 font-medium uppercase">Student</span>
              <p className="text-slate-900 font-medium">{safeRender(plan?.student?.name || "Unknown")}</p>
              {plan?.student?.email && <p className="text-sm text-slate-400">{plan.student.email}</p>}
            </div>
            <div className="space-y-1">
              <span className="text-xs text-slate-500 font-medium uppercase">Study Plan</span>
              <p className="text-sm text-slate-700">#{plan?.id} — {safeRender(plan?.purpose)}</p>
            </div>
            <div className="space-y-1">
              <span className="text-xs text-slate-500 font-medium uppercase">Department</span>
              <p className="text-sm text-slate-700">{safeRender(plan?.department?.name || "Unknown")}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {target && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Target className="h-4 w-4 text-[#594fb6]" /> Target Detail
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <span className="text-xs text-slate-500 font-medium uppercase block mb-1">Type</span>
                <Badge variant="outline">{target.target_type}</Badge>
              </div>
              {target.course && (
                <div>
                  <span className="text-xs text-slate-500 font-medium uppercase block mb-1">Course</span>
                  <span className="text-slate-900">{safeRender(target.course.name)}</span>
                </div>
              )}
              {target.chapter && (
                <div>
                  <span className="text-xs text-slate-500 font-medium uppercase block mb-1">Chapter</span>
                  <span className="text-slate-900">{safeRender(target.chapter.name)}</span>
                </div>
              )}
              {target.topic && (
                <div>
                  <span className="text-xs text-slate-500 font-medium uppercase block mb-1">Topic</span>
                  <span className="text-slate-900">{safeRender(target.topic.name || target.topic.topic_name)}</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <BookOpen className="h-4 w-4 text-[#594fb6]" /> Metadata
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <span className="text-xs text-slate-500 font-medium uppercase block">Task ID</span>
              <span className="text-slate-700">#{task.id}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 font-medium uppercase block">Created</span>
              <span className="text-slate-700">{task.created_at ? new Date(task.created_at).toLocaleString() : "—"}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 font-medium uppercase block">Updated</span>
              <span className="text-slate-700">{task.updated_at ? new Date(task.updated_at).toLocaleString() : "—"}</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
