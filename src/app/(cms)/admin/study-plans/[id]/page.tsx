"use client";

<<<<<<< HEAD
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
=======
import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { studyPlanApi, type StudyPlanDetail, type StudyPlanTopic } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  ArrowLeft,
  Loader2,
  User,
  Building2,
  GraduationCap,
  Target,
  Clock,
  Calendar,
  TrendingUp,
  CheckCircle2,
  XCircle,
  BookOpen,
  FileQuestion,
  Award,
  Zap,
  AlertTriangle,
  ExternalLink,
  ChevronRight,
  ChevronDown,
} from "lucide-react";
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee

export default function StudyPlanDetailPage() {
  const params = useParams();
  const router = useRouter();
<<<<<<< HEAD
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
=======
  const planId = params?.id ? Number(params.id) : null;

  const [plan, setPlan] = useState<StudyPlanDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedTopics, setExpandedTopics] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (planId) fetchPlan();
  }, [planId]);

  const fetchPlan = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await studyPlanApi.getById(planId!);
      setPlan(data);
    } catch (err: any) {
      console.error("Failed to fetch study plan:", err);
      setError(err?.message || "Failed to load study plan details.");
    } finally {
      setLoading(false);
    }
  };

  const toggleTopic = (id: number) => {
    setExpandedTopics(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (loading) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
      </div>
    );
  }

  if (error || !plan) {
    return (
<<<<<<< HEAD
      <div className="flex flex-col items-center justify-center h-[60vh] text-center">
        <AlertCircle className="h-12 w-12 text-rose-500 mb-4" />
        <h3 className="text-lg font-semibold text-slate-900">Plan Not Found</h3>
        <p className="text-slate-500 mb-6">{error || "The requested study plan could not be found."}</p>
        <Button onClick={() => router.push("/admin/study-plans")}>
          <ChevronLeft className="mr-2 h-4 w-4" /> Back to Plans
        </Button>
=======
      <div className="flex flex-col h-[400px] items-center justify-center gap-3">
        <AlertTriangle className="h-8 w-8 text-red-400" />
        <p className="text-red-500">{error || "Study plan not found"}</p>
        <Button variant="outline" onClick={() => router.back()}>Go Back</Button>
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
      </div>
    );
  }

<<<<<<< HEAD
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
=======
  const statusColors: Record<string, string> = {
    active: "bg-emerald-100 text-emerald-700",
    completed: "bg-blue-100 text-blue-700",
    paused: "bg-amber-100 text-amber-700",
    expired: "bg-red-100 text-red-700",
  };

  const renderTimelineNode = (topic: StudyPlanTopic, depth: number = 0) => {
    const isExpanded = expandedTopics.has(topic.id);
    const hasChildren = topic.children && topic.children.length > 0;

    return (
      <div key={topic.id}>
        <div
          className={`flex items-center gap-3 py-2 px-3 rounded-lg hover:bg-slate-50 transition-colors group ${
            depth > 0 ? "ml-6" : ""
          }`}
        >
          {/* Collapse toggle */}
          {hasChildren ? (
            <button
              onClick={() => toggleTopic(topic.id)}
              className="w-5 h-5 flex items-center justify-center rounded hover:bg-slate-200 transition-colors"
            >
              {isExpanded ? (
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              )}
            </button>
          ) : (
            <div className="w-5" />
          )}

          {/* Status icon */}
          {topic.completed ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-500 flex-shrink-0" />
          ) : (
            <XCircle className="h-4 w-4 text-slate-300 flex-shrink-0" />
          )}

          {/* Name */}
          <div className="flex-1 min-w-0">
            <span className={`text-sm font-medium ${topic.completed ? "text-slate-900" : "text-slate-600"}`}>
              {topic.name}
            </span>
            {topic.completed_date && (
              <span className="text-xs text-slate-400 ml-2">
                Completed {new Date(topic.completed_date).toLocaleDateString()}
              </span>
            )}
          </div>

          {/* Progress */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <FileQuestion className="h-3.5 w-3.5 text-slate-400" />
              <span className="text-xs text-slate-500">{topic.questions_completed}</span>
            </div>
            <span className={`text-xs font-medium ${
              topic.progress_percentage >= 80 ? "text-emerald-600" :
              topic.progress_percentage >= 50 ? "text-blue-600" :
              "text-slate-500"
            }`}>
              {topic.progress_percentage}%
            </span>
          </div>

          {/* Content readiness badges */}
          <div className="flex items-center gap-1.5">
            {topic.study_note_available ? (
              <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] px-1.5 py-0">
                Note ✓
              </Badge>
            ) : (
              <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200 text-[10px] px-1.5 py-0">
                Note ✗
              </Badge>
            )}
            <Badge variant="outline" className="bg-slate-50 text-slate-600 text-[10px] px-1.5 py-0">
              {topic.questions_count} Q
            </Badge>
          </div>

          {/* Content shortcuts */}
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            {topic.study_note_id && (
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                title="Open Study Note"
                onClick={() => window.open(`/admin/study-materials/${topic.study_note_id}`, "_blank")}
              >
                <BookOpen className="h-3 w-3 text-slate-400" />
              </Button>
            )}
            {topic.topic_id && (
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                title="Open Topic"
                onClick={() => window.open(`/admin/topics/${topic.topic_id}`, "_blank")}
              >
                <ExternalLink className="h-3 w-3 text-slate-400" />
              </Button>
            )}
          </div>
        </div>

        {/* Children */}
        {hasChildren && isExpanded && (
          <div className="border-l-2 border-slate-200 ml-4 pl-2">
            {topic.children!.map(child => renderTimelineNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" onClick={() => router.back()} className="border-slate-200">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Study Plan #{plan.id}</h1>
          <p className="text-sm text-slate-500">{plan.student_name}&apos;s study plan</p>
        </div>
        <Badge className={`ml-auto capitalize ${statusColors[plan.status] || "bg-slate-100"}`}>
          {plan.status}
        </Badge>
      </div>

      {/* Student Information */}
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-3 border-b border-slate-100">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <User className="h-4 w-4" />
            Student Information
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-slate-500">Student Name</p>
              <p className="text-sm font-medium text-slate-900">{plan.student_name}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Department</p>
              <p className="text-sm font-medium text-slate-900">{plan.department}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Institution</p>
              <p className="text-sm font-medium text-slate-900">{plan.institution || "N/A"}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Exam Type</p>
              <Badge variant="secondary">{plan.exam_type}</Badge>
            </div>
            <div>
              <p className="text-xs text-slate-500">Selected Courses</p>
              <div className="flex flex-wrap gap-1 mt-1">
                {(plan.selected_courses || []).map((course, i) => (
                  <Badge key={i} variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200 text-[10px]">
                    {course}
                  </Badge>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs text-slate-500">Target Study Days</p>
              <p className="text-sm font-medium text-slate-900">{plan.target_study_days} days</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Daily Study Goal</p>
              <p className="text-sm font-medium text-slate-900">{plan.daily_study_goal} min</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Plan Created</p>
              <p className="text-sm font-medium text-slate-900">{plan.created_at ? new Date(plan.created_at).toLocaleDateString() : "-"}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Progress Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <Card className="border-0 shadow-sm bg-gradient-to-br from-blue-500 to-blue-600 text-white">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-blue-100 text-xs">Overall Progress</p>
                <p className="text-2xl font-bold">{plan.overall_progress}%</p>
              </div>
              <TrendingUp className="h-6 w-6 text-blue-200" />
            </div>
            <div className="mt-2 h-1.5 bg-blue-400/30 rounded-full overflow-hidden">
              <div className="h-full bg-white rounded-full" style={{ width: `${plan.overall_progress}%` }} />
            </div>
          </CardContent>
        </Card>
        <Card className="border border-emerald-200 shadow-sm">
          <CardContent className="p-4">
            <p className="text-emerald-600 text-xs">Topics Completed</p>
            <p className="text-2xl font-bold text-emerald-700">{plan.completed_topics}</p>
            <p className="text-xs text-slate-400 mt-1">{plan.remaining_topics} remaining</p>
          </CardContent>
        </Card>
        <Card className="border border-violet-200 shadow-sm">
          <CardContent className="p-4">
            <p className="text-violet-600 text-xs">Questions Answered</p>
            <p className="text-2xl font-bold text-violet-700">{plan.questions_answered}</p>
            <p className="text-xs text-slate-400 mt-1">{plan.correct_answers} correct</p>
          </CardContent>
        </Card>
        <Card className="border border-amber-200 shadow-sm">
          <CardContent className="p-4">
            <p className="text-amber-600 text-xs">Average Score</p>
            <p className="text-2xl font-bold text-amber-700">{plan.average_score}%</p>
            <p className="text-xs text-slate-400 mt-1">Overall accuracy</p>
          </CardContent>
        </Card>
        <Card className="border border-sky-200 shadow-sm">
          <CardContent className="p-4">
            <p className="text-sky-600 text-xs">Total Study Time</p>
            <p className="text-2xl font-bold text-sky-700">{Math.round(plan.total_study_time / 60)}h</p>
            <p className="text-xs text-slate-400 mt-1">{plan.total_study_time} min total</p>
          </CardContent>
        </Card>
        <Card className="border border-rose-200 shadow-sm">
          <CardContent className="p-4">
            <p className="text-rose-600 text-xs">Current Streak</p>
            <p className="text-2xl font-bold text-rose-700">{plan.current_streak} days</p>
            <p className="text-xs text-slate-400 mt-1">{plan.consecutive_study_streak || 0} consecutive</p>
          </CardContent>
        </Card>
        <Card className="border border-teal-200 shadow-sm">
          <CardContent className="p-4">
            <p className="text-teal-600 text-xs">Est. Completion</p>
            <p className="text-lg font-bold text-teal-700">{plan.estimated_completion_date ? new Date(plan.estimated_completion_date).toLocaleDateString() : "-"}</p>
          </CardContent>
        </Card>
      </div>

      {/* Student Activity */}
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-3 border-b border-slate-100">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <Zap className="h-4 w-4" />
            Recent Activity
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-slate-500">Last Topic Studied</p>
              <p className="text-sm font-medium text-slate-900">{plan.last_topic_studied || "N/A"}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Last Question Attempted</p>
              <p className="text-sm font-medium text-slate-900">{plan.last_question_attempted || "N/A"}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Last Login</p>
              <p className="text-sm font-medium text-slate-900">{plan.last_login ? new Date(plan.last_login).toLocaleDateString() : "N/A"}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Last Study Session</p>
              <p className="text-sm font-medium text-slate-900">{plan.last_study_session ? new Date(plan.last_study_session).toLocaleDateString() : "N/A"}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Learning Timeline */}
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-3 border-b border-slate-100">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <Target className="h-4 w-4" />
            Learning Timeline
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {plan.learning_timeline && plan.learning_timeline.length > 0 ? (
            <div className="space-y-1">
              {plan.learning_timeline.map(topic => renderTimelineNode(topic))}
            </div>
          ) : (
            <div className="py-8 text-center">
              <Target className="h-8 w-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm text-slate-500">No learning timeline data available</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Content Readiness Summary */}
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-3 border-b border-slate-100">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <BookOpen className="h-4 w-4" />
            Content Readiness
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {plan.learning_timeline && plan.learning_timeline.length > 0 ? (
            <div className="space-y-3">
              {plan.learning_timeline.map(topic => (
                <ContentReadinessCard key={topic.id} topic={topic} depth={0} />
              ))}
            </div>
          ) : (
            <div className="py-8 text-center">
              <BookOpen className="h-8 w-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm text-slate-500">No content readiness data available</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function ContentReadinessCard({ topic, depth }: { topic: StudyPlanTopic; depth: number }) {
  const hasChildren = topic.children && topic.children.length > 0;

  return (
    <div>
      <div className={`p-3 rounded-xl border ${topic.study_note_available ? "bg-white border-slate-200" : "bg-red-50 border-red-200"} ${depth > 0 ? "ml-6" : ""}`}>
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              {topic.completed ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              ) : (
                <XCircle className="h-4 w-4 text-slate-300" />
              )}
              <span className="text-sm font-medium text-slate-900">{topic.name}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3 mt-2">
              {/* Study Note */}
              <div className="flex items-center gap-1">
                <BookOpen className="h-3.5 w-3.5 text-slate-400" />
                <span className="text-xs text-slate-600">Study Note: </span>
                {topic.study_note_available ? (
                  <Badge className="bg-emerald-100 text-emerald-700 text-[10px] px-1.5 py-0">Available</Badge>
                ) : (
                  <Badge className="bg-red-100 text-red-700 text-[10px] px-1.5 py-0">Missing</Badge>
                )}
              </div>
              {/* Questions */}
              <div className="flex items-center gap-1">
                <FileQuestion className="h-3.5 w-3.5 text-slate-400" />
                <span className="text-xs text-slate-600">Questions: {topic.questions_count}</span>
              </div>
              {/* Average Score */}
              {topic.average_score !== undefined && (
                <div className="flex items-center gap-1">
                  <Award className="h-3.5 w-3.5 text-slate-400" />
                  <span className="text-xs text-slate-600">Avg Score: {topic.average_score}%</span>
                </div>
              )}
              {/* Reading Time */}
              {topic.estimated_reading_time && (
                <div className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  <span className="text-xs text-slate-600">{topic.estimated_reading_time} min read</span>
                </div>
              )}
              {/* Content Shortcuts */}
              <div className="flex items-center gap-1">
                {topic.study_note_id && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 text-[10px] text-indigo-600 hover:text-indigo-800"
                    onClick={() => window.open(`/admin/study-materials/${topic.study_note_id}`, "_blank")}
                  >
                    <BookOpen className="h-3 w-3 mr-1" />
                    Study Note
                  </Button>
                )}
                {topic.topic_id && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 text-[10px] text-indigo-600 hover:text-indigo-800"
                    onClick={() => window.open(`/admin/topics/${topic.topic_id}`, "_blank")}
                  >
                    <ExternalLink className="h-3 w-3 mr-1" />
                    Topic
                  </Button>
                )}
                {topic.course_id && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 text-[10px] text-indigo-600 hover:text-indigo-800"
                    onClick={() => window.open(`/admin/exams?category_id=${topic.course_id}`, "_blank")}
                  >
                    <GraduationCap className="h-3 w-3 mr-1" />
                    Course
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
      {hasChildren && (
        <div className="space-y-2 mt-2">
          {topic.children!.map(child => (
            <ContentReadinessCard key={child.id} topic={child} depth={depth + 1} />
          ))}
        </div>
      )}
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
    </div>
  );
}
