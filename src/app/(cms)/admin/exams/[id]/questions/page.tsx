// src/app/(cms)/admin/exams/[id]/questions/page.tsx

"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  fetchApi,
  examApi,
  questionApi,
  examQuestionApi,
  topicApi,
  examShuffleApi,
  type Exam,
  type Question,
  type ExamQuestionReference,
  type QuestionOption,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  FileQuestion,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  BookOpen,
  Pencil,
  Plus,
  Trash2,
  BarChart3,
  Users,
  FolderOpen,
  Check,
  Shuffle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

// -----------------------------------------------------------------------------
// Helper types & utilities
// -----------------------------------------------------------------------------
interface QuestionAnalytics {
  question_id: number;
  total_attempts: number;
  correct_answers: number;
  wrong_answers: number;
  skipped_answers: number;
  difficulty_index: number;
  difficulty_classification: string;
}

function getDifficultyConfig(classification: string) {
  switch (classification) {
    case "very easy":
      return { label: "Very Easy", color: "text-emerald-700 bg-emerald-50 border-emerald-200", bar: "bg-emerald-500" };
    case "easy":
      return { label: "Easy", color: "text-green-700 bg-green-50 border-green-200", bar: "bg-green-500" };
    case "medium":
      return { label: "Medium", color: "text-amber-700 bg-amber-50 border-amber-200", bar: "bg-amber-500" };
    case "difficult":
      return { label: "Difficult", color: "text-orange-700 bg-orange-50 border-orange-200", bar: "bg-orange-500" };
    case "very difficult":
      return { label: "Very Difficult", color: "text-red-700 bg-red-50 border-red-200", bar: "bg-red-500" };
    default:
      return { label: "No Data", color: "text-slate-500 bg-slate-50 border-slate-200", bar: "bg-slate-300" };
  }
}

// -----------------------------------------------------------------------------
// Main component
// -----------------------------------------------------------------------------
export default function ExamQuestionsPage() {
  const { id } = useParams();
  const router = useRouter();
  const examId = Number(id);

  // Core data states
  const [exam, setExam] = useState<Exam | null>(null);
  const [questions, setQuestions] = useState<ExamQuestionReference[]>([]);
  const [analytics, setAnalytics] = useState<Record<number, QuestionAnalytics>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // UI interaction states
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Topic‑picker dialog
  const [topics, setTopics] = useState<any[]>([]);
  const [selectedTopicId, setSelectedTopicId] = useState<number | null>(null);
  const [topicQuestions, setTopicQuestions] = useState<Question[]>([]);
  const [loadingTopicQuestions, setLoadingTopicQuestions] = useState(false);
  const [topicDialogOpen, setTopicDialogOpen] = useState(false);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<number[]>([]);
  const [addingByTopic, setAddingByTopic] = useState(false);

  // Shuffle‑rule dialog
  const [shuffleDialogOpen, setShuffleDialogOpen] = useState(false);
  const [selectedShuffle, setSelectedShuffle] = useState<{ id: number; text: string } | null>(null);
  const [shuffleRule, setShuffleRule] = useState<{ shuffle_options: boolean; shuffle_strategy: string; shuffle_notes: string }>({
    shuffle_options: true,
    shuffle_strategy: "random",
    shuffle_notes: "",
  });
  const [savingShuffle, setSavingShuffle] = useState(false);

  // ---------------------------------------------------------------------------
  // Data fetching – exam + its questions
  // ---------------------------------------------------------------------------
  const fetchExamData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      // 1️⃣ Fetch the exam basic info
      const examData = await examApi.get(examId);

      // 2️⃣ Fetch exam‑question pivot data (order, points, etc.)
      const examQuestions = await examQuestionApi.list(examId);

      // 3️⃣ Bulk‑fetch question details (single request per question is fine for now)
      const questionIds = examQuestions.map((eq: any) => eq.question_id);
      const questionsMap: Record<number, Question> = {};
      await Promise.all(
        questionIds.map(async (qid) => {
          const q = await questionApi.get(qid);
          questionsMap[qid] = q;
        })
      );

      // 4️⃣ Assemble enriched exam‑question objects
      const enriched = examQuestions.map((eq: any) => ({
        ...eq,
        question: questionsMap[eq.question_id] ?? null,
      }));

      // 5️⃣ Load analytics in parallel (non‑critical)
      let analyticsData: any = null;
      try {
        analyticsData = await examApi.getQuestionAnalytics(examId);
        if (analyticsData?.questions) {
          const map: Record<number, QuestionAnalytics> = {};
          analyticsData.questions.forEach((a: any) => (map[a.question_id] = a));
          setAnalytics(map);
        }
      } catch {
        // ignore – analytics are optional
      }

      setExam(examData);
      setQuestions(enriched);
    } catch (e: any) {
      console.error(e);
      setError(e?.message ?? "Failed to load exam data");
    } finally {
      setLoading(false);
    }
  }, [examId]);

  useEffect(() => {
    if (examId) fetchExamData();
  }, [examId, fetchExamData]);

  // ---------------------------------------------------------------------------
  // Topic dialog helpers
  // ---------------------------------------------------------------------------
  const loadTopics = async () => {
    try {
      const data = await topicApi.getAll();
      setTopics(data || []);
    } catch (e) {
      console.error(e);
      toast.error("Unable to load topics");
    }
  };

  const loadQuestionsByTopic = async (topicId: number) => {
    setLoadingTopicQuestions(true);
    try {
      const raw = await questionApi.listByTopic(topicId);
      // Normalise – some endpoints wrap in { data: [...] }
      const list = Array.isArray(raw) ? raw : (raw as any)?.data || [];
      setTopicQuestions(list as Question[]);
    } catch (e) {
      console.error(e);
      toast.error("Failed to fetch topic questions");
    } finally {
      setLoadingTopicQuestions(false);
    }
  };

  const openTopicDialog = async () => {
    await loadTopics();
    setSelectedTopicId(null);
    setTopicQuestions([]);
    setSelectedQuestionIds([]);
    setTopicDialogOpen(true);
  };

  const handleTopicChange = (tid: number) => {
    setSelectedTopicId(tid);
    if (tid) loadQuestionsByTopic(tid);
    else setTopicQuestions([]);
  };

  const toggleSelectQuestion = (qid: number) => {
    setSelectedQuestionIds((prev) =>
      prev.includes(qid) ? prev.filter((id) => id !== qid) : [...prev, qid]
    );
  };

  const addSelectedToExam = async () => {
    if (!selectedQuestionIds.length) {
      toast.error("Select at least one question");
      return;
    }
    setAddingByTopic(true);
    try {
      await examQuestionApi.batchAdd(examId, selectedQuestionIds);
      toast.success(`${selectedQuestionIds.length} question(s) added`);
      setTopicDialogOpen(false);
      await fetchExamData();
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message ?? "Failed to add questions");
    } finally {
      setAddingByTopic(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Question actions (delete, edit, shuffle)
  // ---------------------------------------------------------------------------
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const deleteQuestion = async (pivotId: number, questionId: number) => {
    if (!confirm("Remove this question from the exam?")) return;
    setDeletingId(pivotId);
    try {
      // Only detach from exam – keep the question itself
      await examQuestionApi.remove(pivotId);
      toast.success("Question removed from exam");
      await fetchExamData();
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message ?? "Failed to delete question");
    } finally {
      setDeletingId(null);
    }
  };

  const openShuffleDialog = async (pivot: any, text: string) => {
    setSelectedShuffle({ id: pivot.id, text });
    setShuffleDialogOpen(true);
    try {
      const all = await examShuffleApi.list(examId);
      const existing = all.find((r: any) => r.question_id === pivot.question_id);
      if (existing) {
        setShuffleRule({
          shuffle_options: existing.shuffle_options ?? true,
          shuffle_strategy: existing.shuffle_strategy ?? "random",
          shuffle_notes: existing.shuffle_notes ?? "",
        });
      } else {
        setShuffleRule({ shuffle_options: true, shuffle_strategy: "random", shuffle_notes: "" });
      }
    } catch {
      // keep defaults
    }
  };

  const saveShuffleRule = async () => {
    if (!selectedShuffle) return;
    setSavingShuffle(true);
    try {
      await examShuffleApi.save(examId, selectedShuffle.id, shuffleRule);
      toast.success("Shuffle rule saved");
      setShuffleDialogOpen(false);
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message ?? "Failed to save rule");
    } finally {
      setSavingShuffle(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Pagination helpers
  // ---------------------------------------------------------------------------
  const sorted = useMemo(() => {
    return [...questions].sort((a, b) => (a.order_number || 0) - (b.order_number || 0));
  }, [questions]);

  const totalPages = Math.ceil(sorted.length / itemsPerPage);
  const paginated = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return sorted.slice(start, start + itemsPerPage);
  }, [sorted, currentPage]);

  const changePage = (p: number) => {
    setCurrentPage(p);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !exam) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-4">
        <AlertCircle className="h-6 w-6 text-red-600" />
        <h3 className="text-lg font-semibold text-red-800">{error ?? "Exam not found"}</h3>
        <Button onClick={() => router.back()}>Go Back</Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" onClick={() => router.back()}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{exam.title ?? exam.name}</h1>
            <p className="text-slate-500">Manage questions for this exam</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => router.push(`/admin/exams/${examId}/questions/upload`)}>
            <FileQuestion className="mr-2 h-4 w-4" />
            Upload Excel
          </Button>
          <Button variant="outline" onClick={openTopicDialog}>
            <FolderOpen className="mr-2 h-4 w-4" />
            Add by Topic
          </Button>
          <Button onClick={() => router.push(`/admin/exams/${examId}/questions/create`)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Question
          </Button>
          <Badge variant="outline" className="capitalize">{exam.mode?.name ?? "Exam"}</Badge>
          <Badge variant="secondary">{questions.length} Questions</Badge>
        </div>
      </div>

      {/* Question list */}
      <div className="space-y-6">
        {questions.length > 0 ? (
          <>
            {paginated.map((eq) => {
              const q = eq.question as Question;
              const qId = eq.question_id;
              const isDeleting = deletingId === eq.id;
              const analyticsData = analytics[qId];
              const diff = analyticsData ? getDifficultyConfig(analyticsData.difficulty_classification) : null;
              const correctRate = analyticsData && analyticsData.total_attempts
                ? Math.round((analyticsData.correct_answers / analyticsData.total_attempts) * 100)
                : null;
              const globalIndex = sorted.findIndex((i) => i.id === eq.id) + 1;

              return (
                <Card key={eq.id} className={cn(isDeleting && "opacity-50 pointer-events-none")}>
                  <CardHeader className="flex flex-col gap-2 p-4 pb-2">
                    <div className="flex items-start gap-4">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white text-sm font-bold">
                        {globalIndex}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-slate-900 line-clamp-2">{q.question_text}</p>
                        <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-slate-500">
                          {q.topic && (
                            <span className="inline-flex items-center gap-1">
                              <BookOpen className="h-3 w-3" /> {q.topic.topic_name}
                            </span>
                          )}
                          <Badge variant="outline" className="text-[10px] capitalize py-0 h-5">
                            {(q.question_type || "").replace("_", " ")}
                          </Badge>
                          {diff && (
                            <Badge variant="outline" className={cn("text-[10px] capitalize py-0 h-5", diff.color)}>
                              <BarChart3 className="h-2.5 w-2.5 mr-0.5" /> {diff.label}
                              {correctRate !== null && <span className="ml-0.5 opacity-70">({correctRate}%)</span>}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button variant="outline" size="sm" onClick={() => openShuffleDialog(eq, q.question_text)}>
                          <Shuffle className="h-3.5 w-3.5 mr-1" /> Shuffle
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => router.push(`/admin/exams/${examId}/questions/${qId}/edit`)}>
                          <Pencil className="h-3.5 w-3.5 mr-1" /> Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isDeleting}
                          onClick={() => deleteQuestion(eq.id, qId)}
                        >
                          {isDeleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5 mr-1" />}
                          {isDeleting ? "Removing" : "Delete"}
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="px-4 pb-4 space-y-2">
                    {/* Image */}
                    {q.question_image && (
                      <div className="w-full max-w-[280px] overflow-hidden rounded-md border">
                        <img src={q.question_image} alt="Question" className="object-contain w-full h-full" />
                      </div>
                    )}
                    {/* Options / Answer */}
                    {q.options && q.options.length > 0 ? (
                      <div className="space-y-1.5">
                        {q.options.map((opt: QuestionOption) => (
                          <div
                            key={opt.id}
                            className={cn(
                              "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm",
                              opt.is_correct ? "bg-green-50 border border-green-200" : "bg-slate-50 border border-transparent"
                            )}
                          >
                            {opt.is_correct ? (
                              <CheckCircle2 className="h-4 w-4 text-green-600" />
                            ) : (
                              <span className="flex h-4 w-4 items-center justify-center rounded-full border border-slate-300 text-xs font-medium text-slate-400">
                                {String.fromCharCode(65 + optIdx)}
                              </span>
                            )}
                            <span className={cn(opt.is_correct ? "text-green-800 font-medium" : "text-slate-600")}>{opt.option_text}</span>
                            {opt.is_correct && <span className="ml-auto text-xs font-semibold uppercase text-green-600">✔︎ Correct</span>}
                          </div>
                        ))}
                      </div>
                    ) : q.answer ? (
                      <div className="flex items-center gap-2 rounded-lg bg-green-50 border border-green-200 px-3 py-2 text-sm">
                        <CheckCircle2 className="h-4 w-4 text-green-600" />
                        <span className="text-green-800 font-medium">Answer: {q.answer}</span>
                      </div>
                    ) : null}
                    {/* Explanation */}
                    {q.explanation && (
                      <div className="rounded-lg bg-blue-50/60 border border-blue-100 px-3 py-2 text-sm text-slate-600 flex items-start gap-2">
                        <HelpCircle className="h-4 w-4 text-blue-400 mt-0.5" />
                        <span>{q.explanation}</span>
                      </div>
                    )}
                    {/* Analytics bar */}
                    {analyticsData && analyticsData.total_attempts > 0 && (
                      <div className="text-xs text-slate-400 flex items-center gap-1">
                        <Users className="h-3 w-3" />
                        <span>{analyticsData.total_attempts} attempts</span>
                        <span>•</span>
                        <span className="text-green-600">{analyticsData.correct_answers} correct</span>
                        <span>•</span>
                        <span className="text-red-500">{analyticsData.wrong_answers} wrong</span>
                        {analyticsData.skipped_answers > 0 && (
                          <><span>•</span> <span>{analyticsData.skipped_answers} skipped</span></>
                        )}
                        <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden ml-1">
                          <div className="h-full bg-green-500" style={{ width: `${(analyticsData.correct_answers / analyticsData.total_attempts) * 100}%` }} />
                          <div className="h-full bg-red-400" style={{ width: `${(analyticsData.wrong_answers / analyticsData.total_attempts) * 100}%` }} />
                          <div className="h-full bg-slate-300" style={{ width: `${(analyticsData.skipped_answers / analyticsData.total_attempts) * 100}%` }} />
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between rounded-xl border bg-white p-4 shadow-sm">
                <div className="text-sm text-slate-500 font-medium">
                  Showing <span className="text-slate-900">{(currentPage - 1) * itemsPerPage + 1}</span> to
                  <span className="text-slate-900"> {Math.min(currentPage * itemsPerPage, sorted.length)}</span> of
                  <span className="text-slate-900"> {sorted.length}</span> questions
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => changePage(currentPage - 1)} disabled={currentPage === 1}>
                    <ChevronLeft className="h-4 w-4 mr-1" /> Previous
                  </Button>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let pageNum = currentPage;
                      if (currentPage <= 3) pageNum = i + 1;
                      else if (currentPage >= totalPages - 2) pageNum = totalPages - 4 + i;
                      else pageNum = currentPage - 2 + i;
                      if (pageNum < 1 || pageNum > totalPages) return null;
                      return (
                        <Button
                          key={pageNum}
                          variant={currentPage === pageNum ? "default" : "outline"}
                          size="sm"
                          onClick={() => changePage(pageNum)}
                        >
                          {pageNum}
                        </Button>
                      );
                    })}
                    {totalPages > 5 && currentPage < totalPages - 2 && <span className="px-1 text-slate-400 text-sm">…</span>}
                  </div>
                  <Button variant="outline" size="sm" onClick={() => changePage(currentPage + 1)} disabled={currentPage === totalPages}>
                    Next <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              </div>
            )}
          </>
        ) : (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-10">
              <FileQuestion className="h-10 w-10 text-slate-300 mb-4" />
              <p className="text-slate-500 mb-4">No questions attached to this exam yet.</p>
              <Button onClick={() => router.push(`/admin/exams/${examId}/questions/create`)}>
                <Plus className="mr-2 h-4 w-4" /> Add Your First Question
              </Button>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Topic selector dialog */}
      <Dialog open={topicDialogOpen} onOpenChange={setTopicDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto flex flex-col">
          <DialogHeader>
            <DialogTitle>Add Questions by Topic</DialogTitle>
            <DialogDescription>Select a topic, pick questions, and add them to this exam.</DialogDescription>
          </DialogHeader>
          <div className="mb-4">
            <label className="block text-sm font-medium mb-1">Topic</label>
            <select
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              value={selectedTopicId ?? ""}
              onChange={(e) => handleTopicChange(Number(e.target.value))}
            >
              <option value="">Choose a topic…</option>
              {topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.topic_name || t.name}
                </option>
              ))}
            </select>
          </div>
          {loadingTopicQuestions ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <span className="ml-2 text-slate-500">Loading questions…</span>
            </div>
          ) : selectedTopicId ? (
            <div className="space-y-2">
              <p className="text-sm text-slate-500">
                {topicQuestions.length} question(s) available for this topic.
              </p>
              {topicQuestions.map((q) => (
                <div
                  key={q.id}
                  onClick={() => toggleSelectQuestion(q.id)}
                  className={cn(
                    "flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-all",
                    selectedQuestionIds.includes(q.id)
                      ? "border-[#594fb6] bg-[#594fb6]/5"
                      : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                  )}
                >
                  <div
                    className={cn(
                      "h-5 w-5 rounded border flex items-center justify-center mt-0.5",
                      selectedQuestionIds.includes(q.id) ? "bg-[#594fb6] border-[#594fb6]" : "border-slate-300"
                    )}
                  >
                    {selectedQuestionIds.includes(q.id) && <Check className="h-3.5 w-3.5 text-white" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium line-clamp-2 text-slate-900">{q.question_text}</p>
                    <div className="flex items-center gap-2 mt-1 text-xs text-slate-500">
                      <Badge variant="outline" className="text-[10px] capitalize">{(q.question_type || "").replace("_", " ")}</Badge>
                      {q.difficulty && (
                        <Badge variant="outline" className="text-[10px] capitalize">{q.difficulty}</Badge>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
          <DialogFooter className="flex-row justify-between items-center">
            <div className="text-sm text-slate-500">
              {selectedQuestionIds.length > 0 ? `${selectedQuestionIds.length} selected` : "No questions selected"}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setTopicDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                disabled={selectedQuestionIds.length === 0 || addingByTopic}
                className="bg-[#594fb6] hover:bg-[#594fb6]/90 text-white"
                onClick={addSelectedToExam}
              >
                {addingByTopic ? (
                  <span className="flex items-center">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Adding…
                  </span>
                ) : (
                  `Add ${selectedQuestionIds.length} Question(s)`
                )}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Shuffle rule dialog */}
      <Dialog open={shuffleDialogOpen} onOpenChange={setShuffleDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Shuffle Settings</DialogTitle>
            <DialogDescription>Configure how this question behaves during an exam.</DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="rounded-lg bg-slate-50 p-3 border">
              <p className="font-medium line-clamp-2">{selectedShuffle?.text}</p>
            </div>
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <label className="text-sm font-medium">Shuffle Options</label>
                <p className="text-xs text-slate-500">Randomize the order of the answer choices.</p>
              </div>
              <input
                type="checkbox"
                className="h-5 w-5 rounded border-slate-300 text-primary focus:ring-primary"
                checked={shuffleRule.shuffle_options}
                onChange={(e) => setShuffleRule({ ...shuffleRule, shuffle_options: e.target.checked })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Strategy</label>
              <select
                className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                value={shuffleRule.shuffle_strategy}
                onChange={(e) => setShuffleRule({ ...shuffleRule, shuffle_strategy: e.target.value })}
              >
                <option value="random">Random</option>
                <option value="weighted">Weighted</option>
                <option value="pattern">Pattern</option>
                <option value="fixed">Fixed</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Notes (optional)</label>
              <textarea
                className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                rows={3}
                value={shuffleRule.shuffle_notes}
                onChange={(e) => setShuffleRule({ ...shuffleRule, shuffle_notes: e.target.value })}
                placeholder="Add any notes for instructors…"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShuffleDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveShuffleRule} disabled={savingShuffle} className="bg-primary text-white hover:bg-primary/90">
              {savingShuffle ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
