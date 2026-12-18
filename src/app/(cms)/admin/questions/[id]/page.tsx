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
import { QuestionCurriculumPanel } from "@/components/questions/QuestionCurriculumPanel";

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
}: {
  label: string;
  value: React.ReactNode;
  icon: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 bg-white px-5 py-4">
      <div className="min-w-0">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#6E6D78]">{label}</p>
        <div className="mt-1.5 font-display text-xl font-semibold capitalize leading-tight text-[#1B1A22]">{value}</div>
      </div>
      <div className="shrink-0 text-[#B9BBC6]">{icon}</div>
    </div>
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
        const questionData = await questionApi.getById(id);
        setQuestion(questionData);

        // Fetch related topic
        if (questionData.topic_id) {
          topicApi.getById(questionData.topic_id).then(setTopic).catch(() => {});
        }

        // Fetch exams that contain this question
        examApi.getAll().then((data) => {
          const allExams = Array.isArray(data) ? data : [];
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
          <Loader2 className="h-6 w-6 animate-spin text-[#594fb6] mx-auto" />
          <p className="text-[#6E6D78] text-sm">Loading question…</p>
        </div>
      </div>
    );
  }

  if (error || !question) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-4 max-w-md">
          <AlertTriangle className="h-10 w-10 text-[#C2543C] mx-auto" />
          <h2 className="font-display text-xl font-semibold text-[#1B1A22]">Question not found</h2>
          <p className="text-[#6E6D78] text-sm">{error || "The question you're looking for doesn't exist."}</p>
          <Button onClick={() => router.push("/admin/questions")} variant="outline">
            <ArrowLeft className="h-4 w-4 mr-2" /> Back to questions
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
      <div className="flex items-start justify-between gap-4 flex-wrap border-b border-[#E0E1DA] pb-5">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="icon"
            onClick={() => router.push("/admin/questions")}
            className="bg-white"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#D99A1E]">Question #{question.id}</p>
            <h1 className="mt-1 font-display text-[26px] font-semibold leading-none tracking-[-0.025em] text-[#1B1A22]">Question details</h1>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {question.status === "pending" && (
            <>
              <Button
                size="sm"
                onClick={handleApprove}
                className="bg-[#1F6F54] hover:bg-[#185A44] text-white"
              >
                <CheckCircle className="h-4 w-4 mr-1.5" /> Approve
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleReject}
                className="bg-white border-[#E6C3BA] text-[#B4462F] hover:bg-[#FBF1EE]"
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
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[#E0E1DA] bg-[#E0E1DA] sm:grid-cols-4">
        <StatCard
          label="Status"
          value={
            <span className="flex items-center gap-1.5 capitalize">
              {STATUS_ICONS[statusLabel] || <Clock className="h-4 w-4" />} {statusLabel}
            </span>
          }
          icon={<CheckCircle className="h-5 w-5" />}
        />
        <StatCard
          label="Difficulty"
          value={<span className="capitalize">{difficultyLabel}</span>}
          icon={<Zap className="h-5 w-5" />}
        />
        <StatCard
          label="Question type"
          value={
            <span className="capitalize">
              {(question.question_type ?? "—").replace(/_/g, " ")}
            </span>
          }
          icon={<FileText className="h-5 w-5" />}
        />
        <StatCard
          label="Linked exams"
          value={exams.length}
          icon={<BarChart2 className="h-5 w-5" />}
        />
      </div>

      {/* ── Question Body + Meta ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Question text (2/3 width) */}
        <Card className="cms-panel lg:col-span-2">
          <CardHeader className="border-b border-[#ECEDE7] pb-4">
            <CardTitle className="flex items-center gap-2 font-display text-lg font-semibold text-[#1B1A22]">
              <FileText className="h-4 w-4 text-[#594fb6]" />
              Question text
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-5">
            <div className="prose prose-sm max-w-none leading-relaxed text-[#1B1A22]">
              <SafeHTML html={question.question_text} />
            </div>

            {question.explanation && (
              <div className="mt-5 rounded-lg border border-[#D9D6EE] bg-[#F4F2FC] p-4">
                <p className="mb-1.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#594fb6]">
                  Explanation
                </p>
                <div className="text-sm leading-relaxed text-[#2F2B5C]">
                  <SafeHTML html={question.explanation} />
                </div>
              </div>
            )}

            {/* Options (MCQ) */}
            {question.options && question.options.length > 0 && (
              <div className="mt-6 space-y-2">
                <div className="mb-3 flex items-center gap-1.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#6E6D78]">
                  <ListChecks className="h-4 w-4" /> Answer options
                </div>
                {question.options.map((opt, idx) => (
                  <div
                    key={opt.id ?? idx}
                    className={`flex items-start gap-3 p-3 rounded-lg border text-sm transition-colors ${
                      opt.is_correct
                        ? "bg-[#EEF6F2] border-[#BFDCCC] text-[#164C3A]"
                        : "bg-[#FAFAF8] border-[#E0E1DA] text-[#3F3E4A]"
                    }`}
                  >
                    <span
                      className={`flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                        opt.is_correct
                          ? "bg-[#1F6F54] text-white"
                          : "bg-[#ECEDE7] text-[#6E6D78]"
                      }`}
                    >
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <div className="flex-1">
                       <SafeHTML html={opt.option_text} />
                    </div>
                    {opt.is_correct && (
                      <CheckCircle className="ml-auto h-4 w-4 text-[#1F6F54] flex-shrink-0" />
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Answer (non-MCQ) */}
            {question.answer && (!question.options || question.options.length === 0) && (
              <div className="mt-5 rounded-lg border border-[#BFDCCC] bg-[#EEF6F2] p-4">
                <p className="mb-1.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#1F6F54]">
                  Correct answer
                </p>
                <p className="text-sm text-[#164C3A]">{question.answer}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Metadata sidebar (1/3 width) */}
        <div className="space-y-4">

          {/* Topic */}
          <Card className="cms-panel">
            <CardHeader className="border-b border-[#ECEDE7] pb-4">
              <CardTitle className="flex items-center gap-2 font-display text-base font-semibold text-[#1B1A22]">
                <BookOpen className="h-4 w-4 text-[#594fb6]" />
                Topic
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              {topic ? (
                <button
                  onClick={() => router.push(`/admin/topics/${topic.id}`)}
                  className="text-left text-sm font-medium text-[#594fb6] hover:underline"
                >
                  {topicName}
                </button>
              ) : (
                <span className="text-sm text-[#6E6D78]">{topicName}</span>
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
          <Card className="cms-panel">
            <CardHeader className="border-b border-[#ECEDE7] pb-4">
              <CardTitle className="flex items-center gap-2 font-display text-base font-semibold text-[#1B1A22]">
                <Tag className="h-4 w-4 text-[#594fb6]" />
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
      <Card className="cms-panel">
        <CardHeader className="border-b border-[#ECEDE7] pb-4">
          <CardTitle className="flex items-center gap-2 font-display text-lg font-semibold text-[#1B1A22]">
            <BarChart2 className="h-4 w-4 text-[#594fb6]" />
            Linked exams ({exams.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {exams.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#6E6D78]">
              This question is not linked to any exams yet.
            </p>
          ) : (
            <div className="divide-y divide-[#ECEDE7]">
              {exams.map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-center justify-between py-3 group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-[#F4F2FC]">
                      <FileText className="h-4 w-4 text-[#594fb6]" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#1B1A22]">
                        {ex.exam_title}
                      </p>
                      <p className="text-xs text-[#6E6D78]">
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
                      className="h-7 text-xs text-[#594fb6] opacity-0 transition-opacity group-hover:opacity-100"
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

      {/* ── Curriculum places and revision history ── */}
      <QuestionCurriculumPanel questionId={id} />

      {/* ── Educational Visualization ── */}
      <VisualizationPanel questionId={id} />
    </div>
  );
}

// ─── Helper ──────────────────────────────────────────────────────────────────

function MetaRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-2">
      <span className="shrink-0 text-[#6E6D78]">{label}</span>
      <div className="text-right font-medium text-[#1B1A22]">{value}</div>
    </div>
  );
}
