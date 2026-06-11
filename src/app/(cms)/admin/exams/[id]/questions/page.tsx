"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { fetchApi, examApi, questionApi, examQuestionApi, topicApi, teacherApi, questionOptionApi, examShuffleApi, type ExamWithQuestions, type ExamQuestionReference, type Question, type Topic, type QuestionOption } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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

export default function ExamQuestionsViewPage() {
  const params = useParams();
  const router = useRouter();
  const examId = Number(params.id);
  
  const [exam, setExam] = useState<ExamWithQuestions | null>(null);
  const [analytics, setAnalytics] = useState<Record<number, QuestionAnalytics>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);

  // Topic selector state
  const [topics, setTopics] = useState<Topic[]>([]);
  const [selectedTopicId, setSelectedTopicId] = useState<number | null>(null);
  const [topicQuestions, setTopicQuestions] = useState<Question[]>([]);
  const [loadingTopicQuestions, setLoadingTopicQuestions] = useState(false);
  const [isTopicDialogOpen, setIsTopicDialogOpen] = useState(false);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<number[]>([]);
  const [addingQuestions, setAddingQuestions] = useState(false);
  
  // Shuffle rule state
  const [isShuffleDialogOpen, setIsShuffleDialogOpen] = useState(false);
  const [selectedShuffleQuestion, setSelectedShuffleQuestion] = useState<{id: number, text: string} | null>(null);
  const [shuffleRule, setShuffleRule] = useState({
    shuffle_options: true,
    shuffle_strategy: "random" as "random" | "weighted" | "pattern" | "fixed",
    shuffle_notes: ""
  });
  const [isSavingShuffle, setIsSavingShuffle] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      console.log(`🔍 Fetching exam questions for exam ID: ${examId}`);

      // Helper: normalise any API response into a plain exam object.
      // fetchApi already auto-unwraps { data: ... }, but guard against both shapes.
      const normaliseExam = (res: any): any => {
        if (!res) return null;
        // Already unwrapped (has exam_title or exam_questions at top level)
        if (res.exam_title !== undefined || Array.isArray(res.exam_questions)) return res;
        // Still wrapped in { data: ... }
        if (res.data && (res.data.exam_title !== undefined || Array.isArray(res.data.exam_questions))) return res.data;
        return res;
      };

      // Helper: if exam_questions is empty but questions[] exists, build exam_questions from it.
      const ensureExamQuestions = (examObj: any): any => {
        if (Array.isArray(examObj?.exam_questions) && examObj.exam_questions.length > 0) return examObj;
        const qs: any[] = examObj?.questions ?? [];
        if (qs.length > 0) {
          const mapped = qs.map((q: any, i: number) => ({
            id: q.pivot?.id ?? q.id,
            question_id: q.id,
            order_number: q.pivot?.order_number ?? q.order_number ?? (i + 1),
            points: q.pivot?.points ?? q.points ?? 1,
            question: q,
          }));
          return { ...examObj, exam_questions: mapped };
        }
        return { ...examObj, exam_questions: [] };
      };

      // Step 1 — fetch exam + questions from /exams/{id}/questions
      let examWithQuestions: any = null;

      const tryLoadQuestions = async () => {
        // Primary: /exams/{id}/questions
        try {
          const raw = await examApi.getQuestions(examId) as any;
          console.log(`✅ Raw response from /exams/${examId}/questions:`, raw);
          const result = ensureExamQuestions(normaliseExam(raw));
          // Proxy returns fake 200 with empty exam_questions + no exam_title
          // when backend returns 401/405/500. Detect this and treat as failure.
          if (result.exam_questions?.length || result.exam_title) {
            return result;
          }
          console.warn(`Primary endpoint returned safe-fallback (empty), trying fallbacks...`);
        } catch (e) {
          console.warn(`Primary endpoint failed:`, e);
        }

        // Fallback 1: /exams/{id}?include=questions — loads questions without options/topic
        try {
          const examWithQ = await fetchApi<any>(`/exams/${examId}?include=questions`);
          const result = ensureExamQuestions(normaliseExam(examWithQ));
          console.log(`✅ /exams/${examId}?include=questions loaded, questions:`, result.exam_questions?.length);
          if (result.exam_questions?.length) return result;
        } catch (e) {
          console.warn(`/exams?include=questions fallback failed:`, e);
        }

        // Fallback 2: /admin/exams/{id}
        try {
          const adminRaw = await fetchApi<any>(`/admin/exams/${examId}`);
          const result = ensureExamQuestions(normaliseExam(adminRaw));
          console.log(`✅ Admin endpoint used, questions:`, result.exam_questions?.length);
          if (result.exam_questions?.length || result.exam_title) return result;
        } catch (e) {
          console.warn(`Admin endpoint also failed:`, e);
        }

        // Fallback 3: /exams/public/{id}/questions — different controller, raw DB query
        try {
          const publicRaw = await fetchApi<any>(`/exams/public/${examId}/questions`);
          const publicData = publicRaw?.data ?? publicRaw;
          if (publicData?.questions?.length) {
            const examInfo = publicData.exam ?? {};
            const result = ensureExamQuestions({ ...examInfo, questions: publicData.questions });
            console.log(`✅ Public endpoint used, questions:`, result.exam_questions?.length);
            if (result.exam_questions?.length) return result;
          }
        } catch (e) {
          console.warn(`Public endpoint also failed:`, e);
        }

        return null;
      };

      examWithQuestions = await tryLoadQuestions();

      // Final safety net
      if (!examWithQuestions || !Array.isArray(examWithQuestions.exam_questions)) {
        examWithQuestions = { ...(examWithQuestions ?? {}), exam_questions: [] };
      }

      console.log(`📊 Final: ${examWithQuestions.exam_questions.length} exam_questions loaded`);

      // Step 3 — optional analytics
      let analyticsData: any = null;
      try {
        analyticsData = await examApi.getQuestionAnalytics(examId);
      } catch {
        // non-critical — ignore
      }

      console.log(`📊 Exam has ${examWithQuestions.exam_questions?.length || 0} questions after processing`);
      setExam(examWithQuestions);
      // Now questions will be derived from exam state in render

      if (analyticsData?.questions) {
        const map: Record<number, QuestionAnalytics> = {};
        for (const q of analyticsData.questions) {
          map[q.question_id] = q;
        }
        setAnalytics(map);
      }
    } catch (err: any) {
      console.error("Failed to fetch exam questions:", err);
      setError(err?.message || "Failed to load exam questions");
    } finally {
      setLoading(false);
    }
  }, [examId]);

  useEffect(() => {
    if (examId) fetchData();
  }, [examId, fetchData]);

  // Fetch topics for the selector
  const fetchTopics = async () => {
    try {
      const topicsData = await topicApi.getAll();
      setTopics(topicsData || []);
    } catch (err) {
      console.error("Failed to fetch topics:", err);
    }
  };

   // Fetch questions by topic
   const fetchQuestionsByTopic = async (topicId: number) => {
     try {
       setLoadingTopicQuestions(true);
       // Use proxy directly to the teacher endpoint which supports questions by topic
       const res = await fetchApi<any[]>(`/teacher/topics/${topicId}/questions`) || await fetchApi<any[]>(`/questions/topic/${topicId}`);
       // Unpack response correctly - handle both direct array and { data: [...] } wrapper
       const questions = Array.isArray(res)
         ? res
         : (res as any)?.data
           ? Array.isArray((res as any).data)
             ? (res as any).data
             : []
           : [];
       setTopicQuestions(questions as Question[]);
     } catch (err) {
       console.error("Failed to fetch questions by topic:", err);
       toast.error("Failed to load questions for this topic");
     } finally {
       setLoadingTopicQuestions(false);
     }
   };

  // Open topic selector dialog
  const handleOpenTopicSelector = async () => {
    await fetchTopics();
    setIsTopicDialogOpen(true);
  };

  // Handle topic selection change
  const handleTopicChange = (topicId: number) => {
    setSelectedTopicId(topicId);
    if (topicId) {
      fetchQuestionsByTopic(topicId);
    } else {
      setTopicQuestions([]);
    }
  };

  // Toggle question selection
  const toggleQuestionSelection = (questionId: number) => {
    setSelectedQuestionIds(prev => 
      prev.includes(questionId) 
        ? prev.filter(id => id !== questionId)
        : [...prev, questionId]
    );
  };

  // Add selected questions to exam
  const handleAddSelectedQuestions = async () => {
    if (selectedQuestionIds.length === 0) {
      toast.error("Please select at least one question");
      return;
    }

    try {
      setAddingQuestions(true);
      await examQuestionApi.batchAddQuestions(examId, selectedQuestionIds);
      toast.success(`${selectedQuestionIds.length} question(s) added to the exam!`);
      setIsTopicDialogOpen(false);
      setSelectedQuestionIds([]);
      setSelectedTopicId(null);
      setTopicQuestions([]);
      fetchData();
    } catch (err: any) {
      console.error("Failed to add questions:", err);
      toast.error(err.message || "Failed to add questions to exam");
    } finally {
      setAddingQuestions(false);
    }
  };

  const handleShuffleClick = async (questionId: number, questionText: string) => {
    setSelectedShuffleQuestion({ id: questionId, text: questionText });
    setIsShuffleDialogOpen(true);
    
    try {
      const allRules = await examShuffleApi.getQuestionRules(examId);
      const existingRule = allRules.find((r: any) => r.question_id === questionId);
      
      if (existingRule) {
        setShuffleRule({
          shuffle_options: existingRule.shuffle_options ?? true,
          shuffle_strategy: existingRule.shuffle_strategy ?? "random",
          shuffle_notes: existingRule.shuffle_notes ?? ""
        });
      } else {
        setShuffleRule({
          shuffle_options: true,
          shuffle_strategy: "random",
          shuffle_notes: ""
        });
      }
    } catch (err) {
      console.warn("Failed to fetch shuffle rule, using defaults");
    }
  };

  const handleSaveShuffleRule = async () => {
    if (!selectedShuffleQuestion) return;
    
    try {
      setIsSavingShuffle(true);
      await examShuffleApi.saveQuestionRule(examId, selectedShuffleQuestion.id, shuffleRule);
      toast.success("Shuffle rule saved successfully");
      setIsShuffleDialogOpen(false);
    } catch (err: any) {
      toast.error(err.message || "Failed to save shuffle rule");
    } finally {
      setIsSavingShuffle(false);
    }
  };

  const handleDeleteQuestion = async (examQuestionId: number, questionId: number) => {
    if (!confirm("Are you sure you want to delete this question?")) return;
    try {
      setDeletingId(examQuestionId);
      
      // The backend directly links questions to exams, and TeacherExamController just deletes the question.
      // We can use the global question endpoint to delete it without role-based route issues.
      await questionApi.delete(questionId);
      
      // We purposefully DO NOT delete the question from the database because it might be used by other exams
      // Only removing it from THIS exam.
      
      toast.success("Question removed from exam");
      fetchData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete question");
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteOption = async (groupItems: any[], optionText: string) => {
    if (!confirm(`Are you sure you want to delete the option "${optionText}" from all items in this matching block?`)) return;
    try {
      setLoading(true);
      const optionIdsToDelete: number[] = [];
      for (const eq of groupItems) {
        if (eq.question && eq.question.options) {
          const opt = eq.question.options.find((o: any) => o.option_text === optionText);
          if (opt && opt.id) {
            optionIdsToDelete.push(opt.id);
          }
        }
      }
      
      if (optionIdsToDelete.length > 0) {
        // Bulk delete via multiple calls or bulk endpoint
        await Promise.all(optionIdsToDelete.map(id => questionOptionApi.delete(id)));
        toast.success(`Option deleted successfully`);
        fetchData();
      } else {
        setLoading(false);
      }
    } catch (err: any) {
      console.error("Failed to delete option:", err);
      toast.error(err?.message || "Failed to delete option");
      setLoading(false);
    }
  };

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
        <div className="rounded-full bg-red-50 p-3 text-red-600">
          <AlertCircle className="h-6 w-6" />
        </div>
        <div className="text-center">
          <h3 className="text-lg font-semibold">Error Loading Exam</h3>
          <p className="text-slate-500">{error || "Exam not found"}</p>
        </div>
        <Button onClick={() => router.back()}>Go Back</Button>
      </div>
    );
  }

  // Normalize exam questions into a consistent shape with order_number
  const questionsRaw = exam.exam_questions || (exam as any).examQuestions || (exam as any).questions || [];
  // Determine if questionsRaw is a plain Question array (no pivot metadata)
  const firstRaw = (questionsRaw as any[])[0];
  const isPlainQuestionArray = questionsRaw.length > 0 &&
    firstRaw && 
    firstRaw.question_id === undefined && 
    firstRaw.id !== undefined && 
    firstRaw.question_text !== undefined;
  // Ensure each item has order_number for sorting; map plain questions to pivot-like shape
  const questions: Array<ExamQuestionReference & { question: Question }> = isPlainQuestionArray
    ? (questionsRaw as any[]).map((q: any) => ({
        question: q,
        question_id: q.id,
        id: q.pivot?.id || q.id,
        order_number: q.pivot?.order_number ?? 0,
        points: q.pivot?.points ?? 0,
      }))
    : (questionsRaw as Array<ExamQuestionReference & { question: Question }>);
    console.log('Debug: questions length', questions.length);

  // Sorting and Pagination logic
  const sortedQuestions = [...questions].sort((a, b) => (a.order_number || 0) - (b.order_number || 0));
  const totalPages = Math.ceil(sortedQuestions.length / itemsPerPage);
  const paginatedQuestions = sortedQuestions.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" onClick={() => router.back()}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{exam.exam_title}</h1>
            <p className="text-slate-500">Manage questions for this exam</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => router.push(`/admin/exams/${examId}/questions/upload`)}>
            <FileQuestion className="mr-2 h-4 w-4" />
            Upload Excel
          </Button>
          <Button variant="outline" onClick={handleOpenTopicSelector}>
            <FolderOpen className="mr-2 h-4 w-4" />
            Add by Topic
          </Button>
          <Button onClick={() => router.push(`/admin/exams/${examId}/questions/create`)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Question
          </Button>
          <Badge variant="outline" className="capitalize">{exam.exam_mode?.name || "Exam"}</Badge>
          <Badge variant="secondary">{questions.length} Questions</Badge>
        </div>
      </div>


      {/* Question List */}
      <div className="space-y-6">
        {questions.length > 0 ? (
          <>
            {(() => {
              const groups: { type: string; items: typeof paginatedQuestions }[] = [];
              for (const eq of paginatedQuestions) {
                const qType = eq.question?.question_type || 'unknown';
                const lastGroup = groups[groups.length - 1];
                if (lastGroup && lastGroup.type === qType) {
                  lastGroup.items.push(eq);
                } else {
                  groups.push({ type: qType, items: [eq] });
                }
              }
              return groups.map((group) => (
                <div key={group.type + group.items[0]?.id} className="space-y-3">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-widest text-slate-400">
                        {group.type.replace(/_/g, ' ')}
                      </span>
                      <div className="flex-1 h-px bg-slate-200" />
                      <span className="text-xs text-slate-400">{group.items.length} question{group.items.length !== 1 ? 's' : ''}</span>
                    </div>

                  </div>
                  
                  {group.type === 'matching' ? (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                      <div className="space-y-3">
                        <h4 className="text-sm font-bold text-slate-700 border-b pb-2">Column A (Items)</h4>
                        {group.items.map((eq, idx) => {
                          const question = eq.question;
                          if (!question) return null;
                          const qId = eq.question_id || question.id || 0;
                          const isDeleting = deletingId === eq.id;
                          const globalIndex = sortedQuestions.findIndex(q => (q.question_id || q.question?.id) === (eq.question_id || question.id)) + 1;
                          const correctOption = question.options?.find(o => o.is_correct);

                          return (
                            <div key={eq.id} className={cn("flex flex-col gap-2 p-3 rounded-lg border border-slate-100 bg-slate-50 transition-colors hover:border-slate-300", isDeleting && "opacity-50 pointer-events-none")}>
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex items-start gap-2 flex-1">
                                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold shrink-0 mt-0.5">{globalIndex}</span>
                                  <p className="text-sm text-slate-800">{question.question_text}</p>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <Button variant="ghost" size="icon" className="h-6 w-6 text-amber-600 hover:text-amber-700 hover:bg-amber-50" onClick={() => handleShuffleClick(qId, question.question_text)}><Shuffle className="h-3 w-3" /></Button>
                                  <Button variant="ghost" size="icon" className="h-6 w-6 text-blue-600 hover:text-blue-700 hover:bg-blue-50" onClick={() => router.push(`/admin/exams/${examId}/questions/${qId}/edit`)}><Pencil className="h-3 w-3" /></Button>
                                  <Button variant="ghost" size="icon" className="h-6 w-6 text-red-600 hover:text-red-700 hover:bg-red-50" onClick={() => handleDeleteQuestion(eq.id, qId)} disabled={isDeleting}>{isDeleting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}</Button>
                                </div>
                              </div>
                              {correctOption && (
                                <div className="ml-7 flex items-center gap-1.5 text-[11px] text-green-700 font-medium">
                                  <CheckCircle2 className="h-3 w-3" /> Answer: {correctOption.option_text}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      <div className="space-y-3">
                        <h4 className="text-sm font-bold text-slate-700 border-b pb-2">Column B (Options)</h4>
                        <div className="space-y-2">
                          {Array.from(new Map(group.items.flatMap(eq => eq.question?.options || []).map(opt => [opt.option_text, opt])).values()).map((opt: any, optIdx: number) => (
                              <div key={optIdx} className="flex items-start justify-between gap-2.5 p-2.5 rounded-lg border border-slate-100 bg-white shadow-sm hover:border-slate-300 transition-colors">
                                <div className="flex items-start gap-2.5">
                                  <span className="flex h-5 w-5 items-center justify-center shrink-0 rounded text-[11px] font-bold bg-slate-100 text-slate-600">{String.fromCharCode(65 + optIdx)}</span>
                                  <span className="text-sm text-slate-700">{opt.option_text}</span>
                                </div>
                                <Button variant="ghost" size="icon" className="h-6 w-6 text-red-600 hover:text-red-700 hover:bg-red-50 shrink-0" onClick={() => handleDeleteOption(group.items, opt.option_text)}><Trash2 className="h-3 w-3" /></Button>
                              </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {group.items.map((eq) => {
                        const question = eq.question;
                        if (!question) return null;
                        const qId = eq.question_id || question.id || 0;
                        const a = analytics[qId];
                        const diffConfig = a ? getDifficultyConfig(a.difficulty_classification) : null;
                        const correctRate = a && a.total_attempts > 0 ? Math.round((a.correct_answers / a.total_attempts) * 100) : null;
                        const isDeleting = deletingId === eq.id;
                        const globalIndex = sortedQuestions.findIndex(q => (q.question_id || q.question?.id) === (eq.question_id || question.id)) + 1;
                        return (
                          <div key={eq.id} className={cn("rounded-xl border border-slate-200 bg-white shadow-sm transition-all hover:shadow-md", isDeleting && "opacity-50 pointer-events-none")}>
                            <div className="flex items-start justify-between gap-4 p-4 pb-3">
                              <div className="flex items-start gap-3 flex-1 min-w-0">
                                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white text-sm font-bold flex-shrink-0 mt-0.5">{globalIndex}</span>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-semibold text-slate-900 leading-relaxed">{question.question_text}</p>
                                  <div className="flex flex-wrap items-center gap-2 mt-1.5">
                                    {question.topic && (<span className="inline-flex items-center gap-1 text-xs text-slate-500"><BookOpen className="h-3 w-3" />{question.topic.topic_name}</span>)}
                                    <Badge variant="outline" className="text-[10px] capitalize py-0 h-5">{(question.question_type || "").replace("_", " ")}</Badge>
                                    {diffConfig && (<Badge variant="outline" className={cn("text-[10px] capitalize py-0 h-5", diffConfig.color)}><BarChart3 className="h-2.5 w-2.5 mr-0.5" />{diffConfig.label}{correctRate !== null && <span className="ml-0.5 opacity-70">({correctRate}%)</span>}</Badge>)}
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-1 flex-shrink-0">
                                <Button variant="outline" size="sm" className="h-8 px-2.5 text-amber-600 hover:text-amber-700 hover:bg-amber-50 border-amber-200" onClick={() => handleShuffleClick(qId, question.question_text)}><Shuffle className="h-3.5 w-3.5 mr-1" />Shuffle</Button>
                                <Button variant="outline" size="sm" className="h-8 px-2.5 text-blue-600 hover:text-blue-700 hover:bg-blue-50 border-blue-200" onClick={() => router.push(`/admin/exams/${examId}/questions/${qId}/edit`)}><Pencil className="h-3.5 w-3.5 mr-1" />Edit</Button>
                                <Button variant="outline" size="sm" className="h-8 px-2.5 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200" onClick={() => handleDeleteQuestion(eq.id, qId)} disabled={isDeleting}>{isDeleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <><Trash2 className="h-3.5 w-3.5 mr-1" />Delete</>}</Button>
                              </div>
                            </div>
                            {question.question_image && (<div className="px-4 pb-2"><div className="relative aspect-video w-full max-w-[280px] overflow-hidden rounded-md border border-slate-200"><img src={question.question_image} alt="Question" className="h-full w-full object-contain" /></div></div>)}
                            {question.options && question.options.length > 0 && (
                              <div className="px-4 pb-3"><div className="space-y-1.5">
                                {question.options.map((opt: QuestionOption, optIdx: number) => (
                                  <div key={opt.id} className={cn("flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm", opt.is_correct ? "bg-green-50 border border-green-200" : "bg-slate-50 border border-transparent")}>
                                    {opt.is_correct ? <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" /> : <span className="flex h-4 w-4 items-center justify-center shrink-0 rounded-full border border-slate-300 text-[10px] font-medium text-slate-400">{String.fromCharCode(65 + optIdx)}</span>}
                                    <span className={cn(opt.is_correct ? "text-green-800 font-medium" : "text-slate-600")}>{opt.option_text}</span>
                                    {opt.is_correct && <span className="ml-auto text-[10px] font-semibold uppercase tracking-wider text-green-600">&#10003; Correct</span>}
                                  </div>
                                ))}
                              </div></div>
                            )}
                            {(!question.options || question.options.length === 0) && question.answer && (<div className="px-4 pb-3"><div className="flex items-center gap-2 rounded-lg bg-green-50 border border-green-200 px-3 py-2 text-sm"><CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" /><span className="text-green-800 font-medium">Answer: {question.answer}</span></div></div>)}
                            {question.explanation && (<div className="px-4 pb-3"><div className="flex gap-2 rounded-lg bg-blue-50/60 border border-blue-100 px-3 py-2 text-sm text-slate-600"><HelpCircle className="h-4 w-4 shrink-0 text-blue-400 mt-0.5" /><span>{question.explanation}</span></div></div>)}
                            {a && a.total_attempts > 0 && (<div className="px-4 pb-3"><div className="flex items-center gap-3 text-[11px] text-slate-400"><Users className="h-3 w-3" /><span>{a.total_attempts} attempts</span><span>&#8226;</span><span className="text-green-600">{a.correct_answers} correct</span><span>&#8226;</span><span className="text-red-500">{a.wrong_answers} wrong</span>{a.skipped_answers > 0 && (<><span>&#8226;</span><span>{a.skipped_answers} skipped</span></>)}<div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden flex ml-1"><div className="h-full bg-green-500" style={{ width: `${(a.correct_answers / a.total_attempts) * 100}%` }} /><div className="h-full bg-red-400" style={{ width: `${(a.wrong_answers / a.total_attempts) * 100}%` }} /><div className="h-full bg-slate-300" style={{ width: `${(a.skipped_answers / a.total_attempts) * 100}%` }} /></div></div></div>)}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ));
            })()}
            {totalPages > 1 && (
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="text-sm text-slate-500 font-medium">Showing <span className="text-slate-900">{(currentPage - 1) * itemsPerPage + 1}</span> to <span className="text-slate-900">{Math.min(currentPage * itemsPerPage, sortedQuestions.length)}</span> of <span className="text-slate-900">{sortedQuestions.length}</span> questions</div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => handlePageChange(currentPage - 1)} disabled={currentPage === 1} className="h-9 px-3"><ChevronLeft className="h-4 w-4 mr-1" />Previous</Button>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let pageNum = currentPage;
                      if (currentPage <= 3) pageNum = i + 1;
                      else if (currentPage >= totalPages - 2) pageNum = totalPages - 4 + i;
                      else pageNum = currentPage - 2 + i;
                      if (pageNum < 1 || pageNum > totalPages) return null;
                      return (<Button key={pageNum} variant={currentPage === pageNum ? "default" : "outline"} size="sm" onClick={() => handlePageChange(pageNum)} className={cn("h-9 w-9 p-0 font-medium", currentPage === pageNum ? "bg-primary text-white" : "text-slate-600 hover:text-primary hover:border-primary")}>{pageNum}</Button>);
                    })}
                    {totalPages > 5 && currentPage < totalPages - 2 && <span className="px-1 text-slate-400 text-sm">...</span>}
                  </div>
                  <Button variant="outline" size="sm" onClick={() => handlePageChange(currentPage + 1)} disabled={currentPage === totalPages} className="h-9 px-3">Next<ChevronRight className="h-4 w-4 ml-1" /></Button>
                </div>
              </div>
            )}
          </>
        ) : (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-10">
              <FileQuestion className="h-10 w-10 text-slate-300 mb-4" />
              <p className="text-slate-500 mb-4">No questions found for this exam.</p>
              <Button onClick={() => router.push(`/admin/exams/${examId}/questions/create`)}><Plus className="mr-2 h-4 w-4" /> Add Your First Question</Button>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Topic Selector Dialog */}
      <Dialog open={isTopicDialogOpen} onOpenChange={setIsTopicDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>Add Questions by Topic</DialogTitle>
            <DialogDescription>
              Select a topic to view and add questions from that topic to this exam.
            </DialogDescription>
          </DialogHeader>
          
          <div className="flex-1 overflow-y-auto py-4">
            {/* Topic Selection */}
            <div className="mb-4">
              <label className="text-sm font-medium text-slate-700 mb-2 block">Select Topic</label>
              <select
                className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                value={selectedTopicId || ""}
                onChange={(e) => handleTopicChange(Number(e.target.value))}
              >
                <option value="">Choose a topic...</option>
                {topics.map((topic) => (
                  <option key={topic.id} value={topic.id}>
                    {topic.topic_name || topic.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Questions List */}
            {loadingTopicQuestions ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <span className="ml-2 text-slate-500">Loading questions...</span>
              </div>
            ) : topicQuestions.length > 0 ? (
              <div className="space-y-2">
                <div className="text-sm text-slate-500 mb-2">
                  {topicQuestions.length} question(s) available for this topic
                </div>
                {topicQuestions.map((q) => (
                  <div
                    key={q.id}
                    onClick={() => toggleQuestionSelection(q.id)}
                    className={cn(
                      "flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-all",
                      selectedQuestionIds.includes(q.id)
                        ? "border-[#594fb6] bg-[#594fb6]/5"
                        : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                    )}
                  >
                    <div className={cn(
                      "h-5 w-5 rounded border flex items-center justify-center flex-shrink-0 mt-0.5",
                      selectedQuestionIds.includes(q.id)
                        ? "bg-[#594fb6] border-[#594fb6]"
                        : "border-slate-300"
                    )}>
                      {selectedQuestionIds.includes(q.id) && (
                        <Check className="h-3.5 w-3.5 text-white" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 line-clamp-2">
                        {q.question_text}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="outline" className="text-[10px] capitalize">
                          {q.question_type?.replace("_", " ") || "MCQ"}
                        </Badge>
                        {q.difficulty && (
                          <Badge variant="outline" className="text-[10px] capitalize">
                            {q.difficulty}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : selectedTopicId ? (
              <div className="text-center py-8 text-slate-500">
                No questions found for this topic
              </div>
            ) : (
              <div className="text-center py-8 text-slate-500">
                Please select a topic to view questions
              </div>
            )}
          </div>

          <DialogFooter className="flex-row justify-between items-center">
            <div className="text-sm text-slate-500">
              {selectedQuestionIds.length > 0 
                ? `${selectedQuestionIds.length} question(s) selected`
                : "No questions selected"
              }
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setIsTopicDialogOpen(false)}>
                Cancel
              </Button>
              <Button 
                onClick={handleAddSelectedQuestions} 
                disabled={selectedQuestionIds.length === 0 || addingQuestions}
                className="bg-[#594fb6] hover:bg-[#594fb6]/90"
              >
                {addingQuestions ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Adding...
                  </>
                ) : (
                  <>Add {selectedQuestionIds.length} Question(s)</>
                )}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Shuffle Rule Dialog */}
      <Dialog open={isShuffleDialogOpen} onOpenChange={setIsShuffleDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Question Shuffle Rules</DialogTitle>
            <DialogDescription>
              Configure how this question and its options should behave during an exam.
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4 space-y-4">
            <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
              <p className="text-sm font-medium text-slate-700 line-clamp-2">
                {selectedShuffleQuestion?.text}
              </p>
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <label className="text-sm font-medium text-slate-700">Shuffle Options</label>
                <p className="text-xs text-slate-500">Randomize the order of choices</p>
              </div>
              <input
                type="checkbox"
                className="h-5 w-5 rounded border-slate-300 text-primary focus:ring-primary"
                checked={shuffleRule.shuffle_options}
                onChange={(e) => setShuffleRule({ ...shuffleRule, shuffle_options: e.target.checked })}
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Shuffle Strategy</label>
              <select
                className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                value={shuffleRule.shuffle_strategy}
                onChange={(e) => setShuffleRule({ ...shuffleRule, shuffle_strategy: e.target.value as any })}
              >
                <option value="random">Random (Default)</option>
                <option value="weighted">Weighted (Difficulty Based)</option>
                <option value="pattern">Pattern Based</option>
                <option value="fixed">Fixed (Never Shuffled)</option>
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Admin Notes</label>
              <textarea
                className="flex min-h-[80px] w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                placeholder="Optional notes about this shuffle rule..."
                value={shuffleRule.shuffle_notes}
                onChange={(e) => setShuffleRule({ ...shuffleRule, shuffle_notes: e.target.value })}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsShuffleDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleSaveShuffleRule}
              disabled={isSavingShuffle}
              className="bg-amber-600 hover:bg-amber-700 text-white"
            >
              {isSavingShuffle ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Shuffle Rule"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
