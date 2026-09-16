"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { studyPlanApi, type StudyPlanDetail, type StudyPlanTopic } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  Loader2,
  User,
  TrendingUp,
  CheckCircle2,
  XCircle,
  BookOpen,
  FileQuestion,
  Award,
  Clock,
  Target,
  Zap,
  AlertTriangle,
  ChevronRight,
  ChevronDown,
} from "lucide-react";

export default function TeacherStudyPlanDetailPage() {
  const params = useParams();
  const router = useRouter();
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
      </div>
    );
  }

  if (error || !plan) {
    return (
      <div className="flex flex-col h-[400px] items-center justify-center gap-3">
        <AlertTriangle className="h-8 w-8 text-red-400" />
        <p className="text-red-500">{error || "Study plan not found"}</p>
        <Button variant="outline" onClick={() => router.back()}>Go Back</Button>
      </div>
    );
  }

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
        <div className={`flex items-center gap-3 py-2 px-3 rounded-lg hover:bg-slate-50 transition-colors ${depth > 0 ? "ml-6" : ""}`}>
          {hasChildren ? (
            <button onClick={() => toggleTopic(topic.id)} className="w-5 h-5 flex items-center justify-center rounded hover:bg-slate-200">
              {isExpanded ? <ChevronDown className="h-3.5 w-3.5 text-slate-400" /> : <ChevronRight className="h-3.5 w-3.5 text-slate-400" />}
            </button>
          ) : <div className="w-5" />}
          {topic.completed ? <CheckCircle2 className="h-4 w-4 text-emerald-500 flex-shrink-0" /> : <XCircle className="h-4 w-4 text-slate-300 flex-shrink-0" />}
          <div className="flex-1 min-w-0">
            <span className={`text-sm font-medium ${topic.completed ? "text-slate-900" : "text-slate-600"}`}>{topic.name}</span>
            {topic.completed_date && <span className="text-xs text-slate-400 ml-2">Completed {new Date(topic.completed_date).toLocaleDateString()}</span>}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">{topic.questions_completed} Q</span>
            <span className={`text-xs font-medium ${topic.progress_percentage >= 80 ? "text-emerald-600" : topic.progress_percentage >= 50 ? "text-blue-600" : "text-slate-500"}`}>
              {topic.progress_percentage}%
            </span>
          </div>
        </div>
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
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" onClick={() => router.back()} className="border-slate-200">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Study Plan #{plan.id}</h1>
          <p className="text-sm text-slate-500">{plan.student_name}&apos;s study plan</p>
        </div>
        <Badge className={`ml-auto capitalize ${statusColors[plan.status]}`}>{plan.status}</Badge>
      </div>

      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-3 border-b border-slate-100">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <User className="h-4 w-4" /> Student Information
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div><p className="text-xs text-slate-500">Name</p><p className="text-sm font-medium text-slate-900">{plan.student_name}</p></div>
            <div><p className="text-xs text-slate-500">Department</p><p className="text-sm font-medium text-slate-900">{(typeof plan.department === 'object' ? plan.department?.name : plan.department) || '-'}</p></div>
            <div><p className="text-xs text-slate-500">Institution</p><p className="text-sm font-medium text-slate-900">{plan.institution || "N/A"}</p></div>
            <div><p className="text-xs text-slate-500">Exam Type</p><Badge variant="secondary">{plan.exam_type}</Badge></div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <Card className="bg-gradient-to-br from-blue-500 to-blue-600 text-white border-0">
          <CardContent className="p-4">
            <p className="text-blue-100 text-xs">Progress</p>
            <p className="text-2xl font-bold">{plan.overall_progress}%</p>
            <div className="mt-2 h-1.5 bg-blue-400/30 rounded-full overflow-hidden">
              <div className="h-full bg-white rounded-full" style={{ width: `${plan.overall_progress}%` }} />
            </div>
          </CardContent>
        </Card>
        <Card className="border border-emerald-200 shadow-sm">
          <CardContent className="p-4">
            <p className="text-emerald-600 text-xs">Completed</p>
            <p className="text-2xl font-bold text-emerald-700">{plan.completed_topics}</p>
            <p className="text-xs text-slate-400">{plan.remaining_topics} remaining</p>
          </CardContent>
        </Card>
        <Card className="border border-violet-200 shadow-sm">
          <CardContent className="p-4">
            <p className="text-violet-600 text-xs">Questions</p>
            <p className="text-2xl font-bold text-violet-700">{plan.questions_answered}</p>
            <p className="text-xs text-slate-400">{plan.correct_answers} correct</p>
          </CardContent>
        </Card>
        <Card className="border border-amber-200 shadow-sm">
          <CardContent className="p-4">
            <p className="text-amber-600 text-xs">Avg Score</p>
            <p className="text-2xl font-bold text-amber-700">{plan.average_score}%</p>
          </CardContent>
        </Card>
        <Card className="border border-sky-200 shadow-sm">
          <CardContent className="p-4">
            <p className="text-sky-600 text-xs">Study Time</p>
            <p className="text-2xl font-bold text-sky-700">{Math.round(plan.total_study_time / 60)}h</p>
          </CardContent>
        </Card>
        <Card className="border border-rose-200 shadow-sm">
          <CardContent className="p-4">
            <p className="text-rose-600 text-xs">Streak</p>
            <p className="text-2xl font-bold text-rose-700">{plan.current_streak}d</p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-3 border-b border-slate-100">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <Zap className="h-4 w-4" /> Recent Activity
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div><p className="text-xs text-slate-500">Last Topic Studied</p><p className="text-sm font-medium text-slate-900">{plan.last_topic_studied || "N/A"}</p></div>
            <div><p className="text-xs text-slate-500">Last Question</p><p className="text-sm font-medium text-slate-900">{plan.last_question_attempted || "N/A"}</p></div>
            <div><p className="text-xs text-slate-500">Last Login</p><p className="text-sm font-medium text-slate-900">{plan.last_login ? new Date(plan.last_login).toLocaleDateString() : "N/A"}</p></div>
            <div><p className="text-xs text-slate-500">Last Session</p><p className="text-sm font-medium text-slate-900">{plan.last_study_session ? new Date(plan.last_study_session).toLocaleDateString() : "N/A"}</p></div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-3 border-b border-slate-100">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <Target className="h-4 w-4" /> Learning Timeline
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {plan.learning_timeline && plan.learning_timeline.length > 0 ? (
            <div className="space-y-1">{plan.learning_timeline.map(topic => renderTimelineNode(topic))}</div>
          ) : (
            <div className="py-8 text-center">
              <Target className="h-8 w-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm text-slate-500">No timeline data available</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
