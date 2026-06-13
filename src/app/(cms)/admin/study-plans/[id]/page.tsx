"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { studyAdminApi, type StudyPlan } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { 
  ChevronLeft, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  BookOpen,
  TrendingUp,
  Calendar,
  User,
  GraduationCap,
  Target
} from "lucide-react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

export default function StudyPlanDetailPage() {
  const params = useParams();
  const router = useRouter();
  const planId = params.id as string;

  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchPlanDetails = useCallback(async () => {
    try {
      setIsLoading(true);
      const [planRes, tasksRes] = await Promise.all([
        studyAdminApi.getPlan(Number(planId)),
        studyAdminApi.getTasks({ plan_id: planId }),
      ]);

      setPlan(planRes);
      setTasks(Array.isArray(tasksRes) ? tasksRes : (tasksRes as any)?.data || []);
    } catch (err) {
      console.error("[StudyPlanDetail] Fetch error:", err);
      setError("Failed to load study plan details.");
    } finally {
      setIsLoading(false);
    }
  }, [planId]);

  useEffect(() => {
    fetchPlanDetails();
  }, [fetchPlanDetails]);

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-10 w-48" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
        </div>
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  if (error || !plan) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center">
        <AlertCircle className="h-12 w-12 text-rose-500 mb-4" />
        <h3 className="text-lg font-semibold text-slate-900">Plan Not Found</h3>
        <p className="text-slate-500 mb-6">{error || "The requested study plan could not be found."}</p>
        <Button onClick={() => router.push("/admin/study-plans")}>
          <ChevronLeft className="mr-2 h-4 w-4" /> Back to Plans
        </Button>
      </div>
    );
  }

  const progress = (plan as any).progress || 0;
  const status = plan.status || "active";

  return (
    <div className="p-1 space-y-6 max-w-[1600px] mx-auto">
      <div className="flex items-center gap-4">
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={() => router.push("/admin/study-plans")}
          className="text-slate-500 hover:text-slate-900 p-2"
        >
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Study Plan Details</h1>
          <p className="text-slate-500 text-sm">Monitoring student progress and task completion</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Plan Overview Card */}
        <Card className="lg:col-span-1 shadow-sm border-slate-200">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold text-slate-400 uppercase tracking-widest">Plan Overview</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
                <User className="h-6 w-6 text-slate-600" />
              </div>
              <div className="min-w-0">
                <p className="font-bold text-slate-900 truncate">{safeRender(plan.student?.name || "Unknown Student")}</p>
                <p className="text-xs text-slate-500 truncate">{safeRender(plan.student?.email || "")}</p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500 flex items-center gap-2">
                  <GraduationCap className="h-4 w-4" /> Department
                </span>
                <span className="font-medium text-slate-900">{safeRender(plan.department?.name || "N/A")}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500 flex items-center gap-2">
                  <Target className="h-4 w-4" /> Purpose
                </span>
                <span className="font-medium text-slate-900">{safeRender(plan.purpose)}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500 flex items-center gap-2">
                  <Calendar className="h-4 w-4" /> Created At
                </span>
                <span className="font-medium text-slate-900">{plan.created_at ? new Date(plan.created_at).toLocaleDateString() : "N/A"}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500 flex items-center gap-2">
                  <Clock className="h-4 w-4" /> End Date
                </span>
                <span className="font-medium text-slate-900">{plan.end_date ? new Date(plan.end_date).toLocaleDateString() : "N/A"}</span>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-bold text-slate-700">Overall Progress</span>
                <span className="text-sm font-bold text-[#594fb6]">{progress}%</span>
              </div>
              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-[#594fb6] transition-all duration-500" 
                  style={{ width: `\${progress}%` }} 
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs font-bold text-slate-400 uppercase">Current Status</span>
              <Badge 
                className={cn(
                  "font-medium px-2 py-0", 
                  status === 'active' ? "bg-blue-50 text-blue-700 border-blue-100" : 
                  status === 'completed' ? "bg-emerald-50 text-emerald-700 border-emerald-100" : 
                  "bg-rose-50 text-rose-700 border-rose-100"
                )}
              >
                {safeRender(status)}
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* Tasks Monitoring */}
        <Card className="lg:col-span-2 shadow-sm border-slate-200">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-sm font-bold text-slate-400 uppercase tracking-widest">Study Tasks</CardTitle>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-slate-600">
                Total: {tasks.length}
              </Badge>
              <Badge variant="outline" className="text-emerald-600 bg-emerald-50">
                Done: {tasks.filter(t => t.status === 'completed').length}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50/50">
                  <TableRow className="hover:bg-transparent border-b-slate-100">
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Task Name</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Type</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Due Date</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tasks.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="h-32 text-center text-slate-400 text-sm">
                        No tasks assigned to this plan.
                      </TableCell>
                    </TableRow>
                  ) : (
                    tasks.map((task) => (
                      <TableRow key={task.id} className="group hover:bg-slate-50/50 transition-colors">
                        <TableCell className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            {task.status === 'completed' ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                            ) : (
                              <Clock className="h-4 w-4 text-slate-300 shrink-0" />
                            )}
                            <span className={cn("text-sm font-medium", task.status === 'completed' ? "text-slate-400 line-through" : "text-slate-900")}>
                              {safeRender(task.task_name || "Unnamed Task")}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="py-3 px-4">
                          <Badge variant="outline" className="text-[10px] font-medium text-slate-500 border-slate-200 px-1.5 py-0">
                            {safeRender(task.task_type || "General")}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-3 px-4">
                          <span className="text-xs text-slate-600 font-medium">
                            {task.due_date ? new Date(task.due_date).toLocaleDateString() : "N/A"}
                          </span>
                        </TableCell>
                        <TableCell className="py-3 px-4">
                          <Badge 
                            className={cn(
                              "text-[10px] font-medium px-1.5 py-0", 
                              task.status === 'completed' ? "bg-emerald-50 text-emerald-700 border-emerald-100" : 
                              task.status === 'pending' ? "bg-amber-50 text-amber-700 border-amber-100" : 
                              "bg-slate-50 text-slate-700 border-slate-100"
                            )}
                          >
                            {safeRender(task.status)}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
