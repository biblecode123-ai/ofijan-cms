"use client";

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

export default function StudyPlanDetailPage() {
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
        <div
          className={`flex items-center gap-3 py-2 px-3 rounded-lg hover:bg-stone-100/60 transition-colors group ${
            depth > 0 ? "ml-6" : ""
          }`}
        >
          {/* Collapse toggle */}
          {hasChildren ? (
            <button
              onClick={() => toggleTopic(topic.id)}
              className="w-5 h-5 flex items-center justify-center rounded hover:bg-stone-200 transition-colors"
            >
              {isExpanded ? (
                <ChevronDown className="h-3.5 w-3.5 text-[#A8A29E]" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-[#A8A29E]" />
              )}
            </button>
          ) : (
            <div className="w-5" />
          )}

          {/* Status icon */}
          {topic.completed ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-500 flex-shrink-0" />
          ) : (
            <XCircle className="h-4 w-4 text-[#D6D3D1] flex-shrink-0" />
          )}

          {/* Name */}
          <div className="flex-1 min-w-0">
            <span className={`text-sm font-medium ${topic.completed ? "text-census-ink" : "text-[#57534E]"}`}>
              {topic.name}
            </span>
            {topic.completed_date && (
              <span className="text-xs text-[#A8A29E] ml-2">
                Completed {new Date(topic.completed_date).toLocaleDateString()}
              </span>
            )}
          </div>

          {/* Progress */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <FileQuestion className="h-3.5 w-3.5 text-[#A8A29E]" />
              <span className="text-xs text-[#78716C]">{topic.questions_completed}</span>
            </div>
            <span className={`text-xs font-medium ${
              topic.progress_percentage >= 80 ? "text-emerald-600" :
              topic.progress_percentage >= 50 ? "text-blue-600" :
              "text-[#78716C]"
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
            <Badge variant="outline" className="bg-stone-100/60 text-[#57534E] text-[10px] px-1.5 py-0">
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
                <BookOpen className="h-3 w-3 text-[#A8A29E]" />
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
                <ExternalLink className="h-3 w-3 text-[#A8A29E]" />
              </Button>
            )}
          </div>
        </div>

        {/* Children */}
        {hasChildren && isExpanded && (
          <div className="border-l-2 border-stone-200 ml-4 pl-2">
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
        <Button variant="outline" size="icon" onClick={() => router.back()} className="border-stone-200">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-census-ink">Study Plan #{plan.id}</h1>
          <p className="text-sm text-[#78716C]">{plan.student_name}&apos;s study plan</p>
        </div>
        <Badge className={`ml-auto capitalize ${statusColors[plan.status] || "bg-stone-200/60"}`}>
          {plan.status}
        </Badge>
      </div>

      {/* Student Information */}
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-3 border-b border-stone-200/70">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold text-[#44403C]">
            <User className="h-4 w-4" />
            Student Information
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-[#78716C]">Student Name</p>
              <p className="text-sm font-medium text-census-ink">{plan.student_name}</p>
            </div>
            <div>
              <p className="text-xs text-[#78716C]">Department</p>
              <p className="text-sm font-medium text-census-ink">{plan.department?.name || "N/A"}</p>
            </div>
            <div>
              <p className="text-xs text-[#78716C]">Institution</p>
              <p className="text-sm font-medium text-census-ink">{plan.institution || "N/A"}</p>
            </div>
            <div>
              <p className="text-xs text-[#78716C]">Exam Type</p>
              <Badge variant="secondary">{plan.exam_type}</Badge>
            </div>
            <div>
              <p className="text-xs text-[#78716C]">Selected Courses</p>
              <div className="flex flex-wrap gap-1 mt-1">
                {(plan.selected_courses || []).map((course, i) => (
                  <Badge key={i} variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200 text-[10px]">
                    {course}
                  </Badge>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs text-[#78716C]">Target Study Days</p>
              <p className="text-sm font-medium text-census-ink">{plan.target_study_days} days</p>
            </div>
            <div>
              <p className="text-xs text-[#78716C]">Daily Study Goal</p>
              <p className="text-sm font-medium text-census-ink">{plan.daily_study_goal} min</p>
            </div>
            <div>
              <p className="text-xs text-[#78716C]">Plan Created</p>
              <p className="text-sm font-medium text-census-ink">{plan.created_at ? new Date(plan.created_at).toLocaleDateString() : "-"}</p>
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
            <p className="text-xs text-[#A8A29E] mt-1">{plan.remaining_topics} remaining</p>
          </CardContent>
        </Card>
        <Card className="border border-violet-200 shadow-sm">
          <CardContent className="p-4">
            <p className="text-violet-600 text-xs">Questions Answered</p>
            <p className="text-2xl font-bold text-violet-700">{plan.questions_answered}</p>
            <p className="text-xs text-[#A8A29E] mt-1">{plan.correct_answers} correct</p>
          </CardContent>
        </Card>
        <Card className="border border-amber-200 shadow-sm">
          <CardContent className="p-4">
            <p className="text-amber-600 text-xs">Average Score</p>
            <p className="text-2xl font-bold text-amber-700">{plan.average_score}%</p>
            <p className="text-xs text-[#A8A29E] mt-1">Overall accuracy</p>
          </CardContent>
        </Card>
        <Card className="border border-sky-200 shadow-sm">
          <CardContent className="p-4">
            <p className="text-sky-600 text-xs">Total Study Time</p>
            <p className="text-2xl font-bold text-sky-700">{Math.round(plan.total_study_time / 60)}h</p>
            <p className="text-xs text-[#A8A29E] mt-1">{plan.total_study_time} min total</p>
          </CardContent>
        </Card>
        <Card className="border border-rose-200 shadow-sm">
          <CardContent className="p-4">
            <p className="text-rose-600 text-xs">Current Streak</p>
            <p className="text-2xl font-bold text-rose-700">{plan.current_streak} days</p>
            <p className="text-xs text-[#A8A29E] mt-1">{plan.consecutive_study_streak || 0} consecutive</p>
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
        <CardHeader className="pb-3 border-b border-stone-200/70">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold text-[#44403C]">
            <Zap className="h-4 w-4" />
            Recent Activity
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-[#78716C]">Last Topic Studied</p>
              <p className="text-sm font-medium text-census-ink">{plan.last_topic_studied || "N/A"}</p>
            </div>
            <div>
              <p className="text-xs text-[#78716C]">Last Question Attempted</p>
              <p className="text-sm font-medium text-census-ink">{plan.last_question_attempted || "N/A"}</p>
            </div>
            <div>
              <p className="text-xs text-[#78716C]">Last Login</p>
              <p className="text-sm font-medium text-census-ink">{plan.last_login ? new Date(plan.last_login).toLocaleDateString() : "N/A"}</p>
            </div>
            <div>
              <p className="text-xs text-[#78716C]">Last Study Session</p>
              <p className="text-sm font-medium text-census-ink">{plan.last_study_session ? new Date(plan.last_study_session).toLocaleDateString() : "N/A"}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Learning Timeline */}
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-3 border-b border-stone-200/70">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold text-[#44403C]">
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
              <Target className="h-8 w-8 text-[#D6D3D1] mx-auto mb-2" />
              <p className="text-sm text-[#78716C]">No learning timeline data available</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Content Readiness Summary */}
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-3 border-b border-stone-200/70">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold text-[#44403C]">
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
              <BookOpen className="h-8 w-8 text-[#D6D3D1] mx-auto mb-2" />
              <p className="text-sm text-[#78716C]">No content readiness data available</p>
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
      <div className={`p-3 rounded-xl border ${topic.study_note_available ? "bg-white border-stone-200" : "bg-red-50 border-red-200"} ${depth > 0 ? "ml-6" : ""}`}>
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              {topic.completed ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              ) : (
                <XCircle className="h-4 w-4 text-[#D6D3D1]" />
              )}
              <span className="text-sm font-medium text-census-ink">{topic.name}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3 mt-2">
              {/* Study Note */}
              <div className="flex items-center gap-1">
                <BookOpen className="h-3.5 w-3.5 text-[#A8A29E]" />
                <span className="text-xs text-[#57534E]">Study Note: </span>
                {topic.study_note_available ? (
                  <Badge className="bg-emerald-100 text-emerald-700 text-[10px] px-1.5 py-0">Available</Badge>
                ) : (
                  <Badge className="bg-red-100 text-red-700 text-[10px] px-1.5 py-0">Missing</Badge>
                )}
              </div>
              {/* Questions */}
              <div className="flex items-center gap-1">
                <FileQuestion className="h-3.5 w-3.5 text-[#A8A29E]" />
                <span className="text-xs text-[#57534E]">Questions: {topic.questions_count}</span>
              </div>
              {/* Average Score */}
              {topic.average_score !== undefined && (
                <div className="flex items-center gap-1">
                  <Award className="h-3.5 w-3.5 text-[#A8A29E]" />
                  <span className="text-xs text-[#57534E]">Avg Score: {topic.average_score}%</span>
                </div>
              )}
              {/* Reading Time */}
              {topic.estimated_reading_time && (
                <div className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-[#A8A29E]" />
                  <span className="text-xs text-[#57534E]">{topic.estimated_reading_time} min read</span>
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
    </div>
  );
}
