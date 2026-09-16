"use client";

import React, { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { questionApi, topicApi, examApi, type Question, type Topic, type Exam } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { SafeHTML } from "@/components/ui/safe-html";
import { ArrowLeft, BookOpen, CheckCircle, XCircle, Clock, BarChart2, FileText, Tag, Zap, Loader2, AlertTriangle, Edit, Trash2, ListChecks } from "lucide-react";
import dynamic from "next/dynamic";

// The VisualizationPanel is a 373-line chart component — lazy-load it so it ships in its
// own chunk and only loads when the question detail page actually needs it.
const VisualizationPanel = dynamic(
  () => import("@/components/ai/visualization").then((m) => m.VisualizationPanel),
  {
    ssr: false,
    loading: () => <div className="h-10 w-full animate-pulse rounded-lg bg-slate-100" />,
  }
);

// ─── Difficulty helpers ──────────────────────────────────────────────────────

const DIFFICULTY_COLORS: Record<string, string> = {
  easy: "bg-emerald-100 text-emerald-700 border-emerald-200",
  medium: "bg-amber-100 text-amber-700 border-amber-200",
  hard: "bg-red-100 text-red-700 border-red-200",
};

const STATUS_COLORS: Record<string, string> = {
  approved: "bg-emerald-100 text-emerald-700 border-emerald-200",
  pending: "bg-amber-100 text-amber-700 border-amber-200",
  rejected: "bg-red-100 text-red-700 border-red-200",
};

const STATUS_ICONS: Record<string, React.ReactNode> = {
  approved: <CheckCircle className="h-4 w-4" />,
  pending: <Clock className="h-4 w-4" />,
  rejected: <XCircle className="h-4 w-4" />,
};

// ─── Stat card ──────────────────────────────────────────────────────────────

function StatCard({
  label,
  value,
  icon,
  gradient,
}: {
  label: string;
  value: React.ReactNode;
  icon: React.ReactNode;
  gradient: string;
}) {
  return (
    <Card className={`${gradient} text-white border-0 shadow-md`}>
      <CardContent className="p-5 flex items-center justify-between">
        <div>
          <p className="text-xs font-medium opacity-80 mb-1">{label}</p>
          <div className="text-2xl font-bold">{value}</div>
        </div>
        <div className="opacity-70">{icon}</div>
      </CardContent>
    </Card>
  );
}

// ─── Main page ───────────────────────────────────────────────────────────────

export default function QuestionDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = Number(params.id);

  const [question, setQuestion] = useState<Question | null>(null);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  // ── Fetch question + relationships ────────────────────────────────────────
  useEffect(() => {
    if (!id) return;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const q = await questionApi.getById(id);
        const questionData = (q as any)?.data || q;
        setQuestion(questionData);

        // Fetch related topic
        if (questionData.topic_id) {
          topicApi.getById(questionData.topic_id).then(setTopic).catch(() => {});
        }

        // Fetch exams that contain this question
        examApi.getAll().then((data) => {
          const allExams = Array.isArray(data) ? data : (data as any)?.data || [];
          const filtered = allExams.filter((ex: any) =>
            ex.questions?.some((qInfo: any) => qInfo.id === id) || 
            ex.exam_questions?.some((eq: any) => eq.question_id === id)
          );
          setExams(filtered);
        }).catch(() => {});
      } catch (err: any) {
        console.error("[QuestionDetail] fetch error:", err);
        setError(err?.message || "Failed to load question.");
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [id]);

  // ── Actions ───────────────────────────────────────────────────────────────

  const handleApprove = async () => {
    if (!question) return;
    try {
      await questionApi.approve(question.id);
      toast.success("Question approved");
      setQuestion((prev) => prev ? { ...prev, status: "approved" } : prev);
    } catch {
      toast.error("Failed to approve question");
    }
  };

  const handleReject = async () => {
    if (!question) return;
    try {
      await questionApi.reject(question.id);
      toast.success("Question rejected");
      setQuestion((prev) => prev ? { ...prev, status: "rejected" } : prev);
    } catch {
      toast.error("Failed to reject question");
    }
  };

  const handleDelete = async () => {
    if (!question || !confirm("Delete this question? This cannot be undone.")) return;
    setDeleting(true);
    try {
      await questionApi.delete(question.id);
      toast.success("Question deleted");
      router.push("/admin/questions");
    } catch {
      toast.error("Failed to delete question");
      setDeleting(false);
    }
  };

  // ── Loading / Error ───────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-3">
          <Loader2 className="h-10 w-10 animate-spin text-indigo-500 mx-auto" />
          <p className="text-slate-500 text-sm">Loading question…</p>
        </div>
      </div>
    );
  }

  if (error || !question) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-4 max-w-md">
          <AlertTriangle className="h-12 w-12 text-red-400 mx-auto" />
          <h2 className="text-xl font-semibold text-slate-700">Question Not Found</h2>
          <p className="text-slate-500 text-sm">{error || "The question you're looking for doesn't exist."}</p>
          <Button onClick={() => router.push("/admin/questions")} variant="outline">
            <ArrowLeft className="h-4 w-4 mr-2" /> Back to Questions
          </Button>
        </div>
      </div>
    );
  }

  const topicName =
    topic?.topic_name ?? topic?.name ?? question.topic?.topic_name ?? "Unknown Topic";

  const difficultyLabel = question.difficulty ?? "—";
  const statusLabel = question.status || "pending";

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">

      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push("/admin/questions")}
            className="text-slate-500 hover:text-slate-700"
          >
            <ArrowLeft className="h-4 w-4 mr-1" /> Back
          </Button>
          <Separator orientation="vertical" className="h-6" />
          <div>
            <p className="text-xs text-slate-400 font-medium">QUESTION #{question.id}</p>
            <h1 className="text-lg font-bold text-slate-800 leading-tight">Question Details</h1>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {question.status === "pending" && (
            <>
              <Button
                size="sm"
                onClick={handleApprove}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <CheckCircle className="h-4 w-4 mr-1.5" /> Approve
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleReject}
                className="border-red-300 text-red-600 hover:bg-red-50"
              >
                <XCircle className="h-4 w-4 mr-1.5" /> Reject
              </Button>
            </>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={() => router.push(`/admin/questions/create?edit=${question.id}`)}
          >
            <Edit className="h-4 w-4 mr-1.5" /> Edit
          </Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={handleDelete}
            disabled={deleting}
          >
            {deleting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4 mr-1.5" />
            )}
            Delete
          </Button>
        </div>
      </div>

      {/* ── Stat cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard
          label="Status"
          value={
            <div className="capitalize flex items-center gap-1.5">
              {STATUS_ICONS[statusLabel] || <Clock className="h-4 w-4" />} {statusLabel}
            </div>
          }
          icon={<CheckCircle className="h-7 w-7" />}
          gradient={
            statusLabel === "approved"
              ? "bg-gradient-to-br from-emerald-500 to-emerald-600"
              : statusLabel === "rejected"
              ? "bg-gradient-to-br from-red-500 to-red-600"
              : "bg-gradient-to-br from-amber-500 to-amber-600"
          }
        />
        <StatCard
          label="Difficulty"
          value={<span className="capitalize">{difficultyLabel}</span>}
          icon={<Zap className="h-7 w-7" />}
          gradient={
            difficultyLabel === "easy"
              ? "bg-gradient-to-br from-teal-500 to-teal-600"
              : difficultyLabel === "hard"
              ? "bg-gradient-to-br from-rose-500 to-rose-600"
              : "bg-gradient-to-br from-indigo-500 to-indigo-600"
          }
        />
        <StatCard
          label="Question Type"
          value={
            <span className="capitalize text-base">
              {(question.question_type ?? "—").replace(/_/g, " ")}
            </span>
          }
          icon={<FileText className="h-7 w-7" />}
          gradient="bg-gradient-to-br from-violet-500 to-violet-600"
        />
        <StatCard
          label="Linked Exams"
          value={exams.length}
          icon={<BarChart2 className="h-7 w-7" />}
          gradient="bg-gradient-to-br from-sky-500 to-sky-600"
        />
      </div>

      {/* ── Question Body + Meta ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Question text (2/3 width) */}
        <Card className="lg:col-span-2 border border-slate-100 shadow-sm">
          <CardHeader className="pb-3 border-b border-slate-50">
            <CardTitle className="text-sm font-semibold text-slate-600 flex items-center gap-2">
              <FileText className="h-4 w-4 text-indigo-500" />
              Question Text
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-5">
            <div className="prose prose-slate prose-sm max-w-none text-slate-800 leading-relaxed">
              <SafeHTML html={question.question_text} />
            </div>

            {question.explanation && (
              <div className="mt-5 p-4 bg-indigo-50 rounded-lg border border-indigo-100">
                <p className="text-xs font-semibold text-indigo-600 mb-1.5 uppercase tracking-wide">
                  Explanation
                </p>
                <div className="text-sm text-indigo-800 leading-relaxed">
                  <SafeHTML html={question.explanation} />
                </div>
              </div>
            )}

            {/* Options (MCQ) */}
            {question.options && question.options.length > 0 && (
              <div className="mt-6 space-y-2">
                <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3 flex items-center gap-1.5">
                  <ListChecks className="h-4 w-4" /> Answer Options
                </div>
                {question.options.map((opt, idx) => (
                  <div
                    key={opt.id ?? idx}
                    className={`flex items-start gap-3 p-3 rounded-lg border text-sm transition-colors ${
                      opt.is_correct
                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                        : "bg-slate-50 border-slate-100 text-slate-700"
                    }`}
                  >
                    <span
                      className={`flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                        opt.is_correct
                          ? "bg-emerald-500 text-white"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <div className="flex-1">
                       <SafeHTML html={opt.option_text} />
                    </div>
                    {opt.is_correct && (
                      <CheckCircle className="ml-auto h-4 w-4 text-emerald-500 flex-shrink-0" />
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Answer (non-MCQ) */}
            {question.answer && (!question.options || question.options.length === 0) && (
              <div className="mt-5 p-4 bg-emerald-50 rounded-lg border border-emerald-100">
                <p className="text-xs font-semibold text-emerald-600 mb-1.5 uppercase tracking-wide">
                  Correct Answer
                </p>
                <p className="text-sm text-emerald-800">{question.answer}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Metadata sidebar (1/3 width) */}
        <div className="space-y-4">

          {/* Topic */}
          <Card className="border border-slate-100 shadow-sm">
            <CardHeader className="pb-3 border-b border-slate-50">
              <CardTitle className="text-sm font-semibold text-slate-600 flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-indigo-500" />
                Topic
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              {topic ? (
                <button
                  onClick={() => router.push(`/admin/topics/${topic.id}`)}
                  className="text-indigo-600 hover:underline font-medium text-sm text-left"
                >
                  {topicName}
                </button>
              ) : (
                <span className="text-slate-400 text-sm">{topicName}</span>
              )}
              {topic && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {topic.difficulty && (
                    <Badge
                      variant="outline"
                      className={`text-[10px] uppercase ${DIFFICULTY_COLORS[topic.difficulty] ?? ""}`}
                    >
                      {topic.difficulty}
                    </Badge>
                  )}
                  {topic.is_active !== undefined && (
                    <Badge
                      variant="outline"
                      className={`text-[10px] ${
                        topic.is_active
                          ? "bg-emerald-50 text-emerald-600 border-emerald-200"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {topic.is_active ? "Active" : "Inactive"}
                    </Badge>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Metadata */}
          <Card className="border border-slate-100 shadow-sm">
            <CardHeader className="pb-3 border-b border-slate-50">
              <CardTitle className="text-sm font-semibold text-slate-600 flex items-center gap-2">
                <Tag className="h-4 w-4 text-indigo-500" />
                Metadata
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-3 text-sm">
              <MetaRow label="ID" value={`#${question.id}`} />
              <MetaRow
                label="Status"
                value={
                  <Badge
                    variant="outline"
                    className={`text-[11px] capitalize ${STATUS_COLORS[statusLabel] ?? ""}`}
                  >
                    <div className="flex items-center gap-1">
                       {STATUS_ICONS[statusLabel] || <Clock className="h-3 w-3" />}
                       <span>{statusLabel}</span>
                    </div>
                  </Badge>
                }
              />
              <MetaRow
                label="Difficulty"
                value={
                  <Badge
                    variant="outline"
                    className={`text-[11px] capitalize ${DIFFICULTY_COLORS[difficultyLabel] ?? "bg-slate-100 text-slate-500"}`}
                  >
                    {difficultyLabel}
                  </Badge>
                }
              />
              <MetaRow
                label="Type"
                value={
                  <span className="capitalize">
                    {(question.question_type ?? "—").replace(/_/g, " ")}
                  </span>
                }
              />
              {question.points !== undefined && (
                <MetaRow label="Points" value={question.points} />
              )}
              <MetaRow
                label="Created"
                value={
                  question.created_at
                    ? new Date(question.created_at).toLocaleDateString()
                    : "—"
                }
              />
              <MetaRow
                label="Updated"
                value={
                  question.updated_at
                    ? new Date(question.updated_at).toLocaleDateString()
                    : "—"
                }
              />
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ── Linked Exams ── */}
      <Card className="border border-slate-100 shadow-sm">
        <CardHeader className="pb-3 border-b border-slate-50">
          <CardTitle className="text-sm font-semibold text-slate-600 flex items-center gap-2">
            <BarChart2 className="h-4 w-4 text-indigo-500" />
            Linked Exams ({exams.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {exams.length === 0 ? (
            <p className="text-slate-400 text-sm text-center py-6">
              This question is not linked to any exams yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-50">
              {exams.map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-center justify-between py-3 group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center flex-shrink-0">
                      <FileText className="h-4 w-4 text-indigo-500" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-800 truncate">
                        {ex.exam_title}
                      </p>
                      <p className="text-xs text-slate-400">
                        {ex.total_time} min · {ex.total_questions ?? "?"} questions
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {ex.is_active !== undefined && (
                      <Badge
                        variant="outline"
                        className={`text-[10px] ${
                          ex.is_active
                            ? "bg-emerald-50 text-emerald-600 border-emerald-200"
                            : "bg-slate-100 text-slate-500"
                      }`}
                      >
                        {ex.is_active ? "Active" : "Inactive"}
                      </Badge>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="opacity-0 group-hover:opacity-100 transition-opacity h-7 text-xs text-indigo-600"
                      onClick={() => router.push(`/admin/exams/${ex.id}`)}
                    >
                      View →
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Educational Visualization ── */}
      <VisualizationPanel
        questionId={id}
        generated={(question as any)?.visualization_generated}
        initialData={
          (question as any)?.visualization_generated
            ? {
                concept: "",
                learning_objective: "",
                visualization_type: (question as any)?.visualization_type || "text_only",
                requires_image: false,
                image_prompt: null,
                visualization_data: (question as any)?.visualization_data || {},
                student_focus: [],
                keywords: [],
                difficulty: "Medium",
                confidence: 0.95,
              }
            : null
        }
      />
    </div>
  );
}

// ─── Helper ──────────────────────────────────────────────────────────────────

function MetaRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-2">
      <span className="text-slate-400 shrink-0">{label}</span>
      <div className="text-slate-700 text-right font-medium">{value}</div>
    </div>
  );
}
