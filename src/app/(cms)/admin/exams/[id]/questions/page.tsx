"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { fetchApi, examApi, questionApi, examQuestionApi, topicApi, teacherApi, questionOptionApi, examShuffleApi, aiContentReadinessApi, visualizationApi, type ExamWithQuestions, type ExamQuestionReference, type Question, type Topic, type QuestionOption } from "@/lib/api";
import { VisualizationPanel } from "@/components/ai/visualization";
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
  Sparkles,
  RefreshCw,
  Zap,
  X,
  Brain,
  Network,
  Save,
} from "lucide-react";

const BLOOM_LEVELS = [
  { value: "remember", label: "Remember" },
  { value: "understand", label: "Understand" },
  { value: "apply", label: "Apply" },
  { value: "analyze", label: "Analyze" },
  { value: "evaluate", label: "Evaluate" },
  { value: "create", label: "Create" },
];

const KNOWLEDGE_DOMAINS = [
  { value: "cognitive", label: "Cognitive Domain" },
  { value: "affective", label: "Affective Domain" },
  { value: "psychomotor", label: "Psychomotor Domain" },
];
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

  // Quality analysis state
  const [qualityMap, setQualityMap] = useState<Record<number, { is_complete: boolean; labels: { type: string; label: string }[] }>>({});
  const [analyzingQuality, setAnalyzingQuality] = useState(false);
  const [fillingMissing, setFillingMissing] = useState(false);
  const [fillProgress, setFillProgress] = useState({ current: 0, total: 0, filled: 0, errors: 0 });
  const [showFillDialog, setShowFillDialog] = useState(false);
  const [fillingQuestionId, setFillingQuestionId] = useState<number | null>(null);

  // Inline edit state
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [editForm, setEditForm] = useState<Record<string, any>>({});
  const [savingEdit, setSavingEdit] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [topicsList, setTopicsList] = useState<Topic[]>([]);

  // Visualization state
  const [visualizingAll, setVisualizingAll] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      console.log(`Ã°Å¸â€â€ž Fetching exam questions for exam ID: ${examId}`);
      
      // First try to get basic exam info
      let examData;
      try {
        examData = await examApi.getById(examId);
        console.log(`Ã¢Å“â€¦ Basic exam data loaded:`, examData);
      } catch (basicError) {
        console.error(`Ã¢ÂÅ’ Failed to load basic exam data:`, basicError);
        throw new Error(`Exam with ID ${examId} not found or access denied`);
      }
      
      // Determine if we're on admin path
      const isAdminPath = typeof window !== 'undefined' && window.location.pathname.includes('/admin');

      // Try to get exam with questions using the correct endpoint for this role
      let examWithQuestions;

      if (isAdminPath) {
        // Approach 1 for admins: Use the public /exams/{id}/questions endpoint
        try {
          const mainRes = await fetchApi<any>(`/exams/${examId}/questions`);
          if (mainRes) {
            examWithQuestions = mainRes;
            console.log(`Ã¢Å“â€¦ Exam questions loaded via main endpoint:`, examWithQuestions);
          }
        } catch (questionsError) {
          console.warn(`Ã¢Å¡Â Ã¯Â¸Â Main exam questions endpoint failed, using basic data:`, questionsError);
          examWithQuestions = { ...examData, exam_questions: [] };
        }
      } else {
        // For teachers: try teacher endpoint
        try {
          const teacherRes = await fetchApi<any>(`/teacher/exams/${examId}`);
          if (teacherRes && (teacherRes.exam_questions || teacherRes.questions)) {
            const qs = teacherRes.exam_questions || teacherRes.questions;
            examWithQuestions = { ...teacherRes, exam_questions: qs };
            console.log(`Ã¢Å“â€¦ Exam questions loaded via teacher endpoint`);
          }
        } catch (contentErr) {
          console.warn(`Ã¢Å¡Â Ã¯Â¸Â Teacher API failed, falling back:`, contentErr);
          try {
            const mainRes = await fetchApi<any>(`/exams/${examId}/questions`);
            examWithQuestions = mainRes || { ...examData, exam_questions: [] };
          } catch {
            examWithQuestions = { ...examData, exam_questions: [] };
          }
        }
      }
      
      // Final safety net
      if (!examWithQuestions) {
        examWithQuestions = { ...examData, exam_questions: [] };
      }
      
      // Try to get analytics (optional)
      let analyticsData;
      try {
        analyticsData = await examApi.getQuestionAnalytics(examId);
        console.log(`Ã¢Å“â€¦ Question analytics loaded:`, analyticsData);
      } catch (analyticsError) {
        console.warn(`Ã¢Å¡Â Ã¯Â¸Â Failed to load question analytics:`, analyticsError);
        analyticsData = null;
      }

      setExam(examWithQuestions);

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
    } catch (err: any) {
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
     } catch (err: any) {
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
    } catch (err: any) {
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

  // Analyze quality for all questions in this exam
  const analyzeAllQuestions = async () => {
    const questionIds = questions.map((eq) => eq.question_id || eq.question?.id).filter(Boolean);
    if (questionIds.length === 0) return;

    setAnalyzingQuality(true);
    const newQualityMap: Record<number, any> = {};

    try {
      // Analyze each question in parallel (batched)
      const results = await Promise.allSettled(
        questionIds.map(async (qId) => {
          try {
            const data = await aiContentReadinessApi.contentAnalysis(qId);
            // Backend returns { quality, missing_fields, question_id }
            // Convert to { labels, is_complete } format
            const missingFields: string[] = data?.missing_fields || [];
            const typeLabelMap: Record<string, string> = {
              correct_answer: "Missing Answer",
              explanation: "Missing Explanation",
              topic: "Missing Topic",
              subtopic: "Missing Subtopic",
              difficulty: "Missing Difficulty",
              bloom_level: "Missing Bloom Level",
              knowledge_domain: "Missing Knowledge Domain",
            };
            const labels = missingFields.map((f: string) => ({
              type: `missing_${f}`,
              label: typeLabelMap[f] || `Missing ${f}`,
            }));
            return {
              qId,
              analysis: {
                is_complete: missingFields.length === 0,
                labels,
              },
            };
          } catch {
            // Fallback: compute quality locally
            const eq = questions.find((q) => (q.question_id || q.question?.id) === qId);
            const q = eq?.question;
            if (!q) return { qId, analysis: null };

            const labels: { type: string; label: string }[] = [];
            const hasCorrectAnswer = q.options?.some((o) => o.is_correct) || !!q.answer;
            const hasExplanation = !!q.explanation;
            const hasTopic = !!q.topic_id;
            const hasSubtopic = !!(q as any).sub_topic_id;
            const hasKnowledgeDomain = !!(q as any).knowledge_domain;
            const hasBloomLevel = !!(q as any).bloom_level;

            if (!hasCorrectAnswer) labels.push({ type: "missing_correct_answer", label: "Missing Answer" });
            if (!hasExplanation) labels.push({ type: "missing_explanation", label: "Missing Explanation" });
            if (!hasTopic) labels.push({ type: "missing_topic", label: "Missing Topic" });
            if (!hasSubtopic) labels.push({ type: "missing_subtopic", label: "Missing Subtopic" });
            if (!hasKnowledgeDomain) labels.push({ type: "missing_knowledge_domain", label: "Missing Knowledge Domain" });
            if (!hasBloomLevel) labels.push({ type: "missing_bloom_level", label: "Missing Bloom Level" });

            return {
              qId,
              analysis: {
                is_complete: labels.length === 0,
                labels,
              },
            };
          }
        })
      );

      for (const result of results) {
        if (result.status === "fulfilled" && result.value?.analysis) {
          const { qId, analysis } = result.value;
          newQualityMap[qId] = {
            is_complete: analysis.is_complete ?? (analysis.labels?.length === 0),
            labels: analysis.labels || [],
          };
        }
      }

      setQualityMap(newQualityMap);
      const incompleteCount = Object.values(newQualityMap).filter((q: any) => !q.is_complete).length;
      if (incompleteCount > 0) {
        toast.info(`${incompleteCount} question(s) have missing data`);
      } else {
        toast.success("All questions are complete!");
      }
    } catch (err: any) {
      console.error("Quality analysis failed:", err);
      toast.error("Failed to analyze question quality");
    } finally {
      setAnalyzingQuality(false);
    }
  };

  // Fill all missing data using AI
  const handleFillAllMissing = async () => {
    const incompleteQuestionIds = Object.entries(qualityMap)
      .filter(([_, q]) => !q.is_complete)
      .map(([qId]) => Number(qId));

    if (incompleteQuestionIds.length === 0) {
      toast.info("No incomplete questions to fill. Run quality analysis first.");
      return;
    }

    setFillingMissing(true);
    setShowFillDialog(true);
    setFillProgress({ current: 0, total: incompleteQuestionIds.length, filled: 0, errors: 0 });

    let filled = 0;
    let errors = 0;

    for (let i = 0; i < incompleteQuestionIds.length; i++) {
      const qId = incompleteQuestionIds[i];
      setFillProgress((prev) => ({ ...prev, current: i + 1 }));

      try {
        // Determine what's missing for this question
        const qLabels = qualityMap[qId]?.labels || [];
        const generate: string[] = [];

        for (const label of qLabels) {
          if (label.type === "missing_correct_answer") generate.push("correct_answer");
          if (label.type === "missing_explanation") generate.push("explanation");
          if (label.type === "missing_topic") generate.push("topic");
          if (label.type === "missing_subtopic") generate.push("subtopic");
          if (label.type === "missing_knowledge_domain") generate.push("knowledge_domain");
          if (label.type === "missing_bloom_level") generate.push("bloom_level");
        }

        if (generate.length === 0) continue;

        // Generate AI suggestions
        const result = await aiContentReadinessApi.aiImprove(qId, generate);

        // Auto-approve all suggestions
        if (result?.suggestions) {
          for (const suggestion of result.suggestions) {
            if (suggestion?.id) {
              await aiContentReadinessApi.approveSuggestion(suggestion.id, true);
            }
          }
        }

        filled++;
        setFillProgress((prev) => ({ ...prev, filled }));
      } catch (err: any) {
        console.error(`Failed to fill question ${qId}:`, err);
        errors++;
        setFillProgress((prev) => ({ ...prev, errors }));
      }
    }

    setFillingMissing(false);
    toast.success(`AI fill complete: ${filled} filled, ${errors} errors`);

    // Re-analyze to update quality map
    await analyzeAllQuestions();
  };

  // Fill missing data for a single question
  const handleFillSingle = async (questionId: number) => {
    setFillingQuestionId(questionId);

    try {
      const data = await aiContentReadinessApi.contentAnalysis(questionId);
      // Backend returns { quality, missing_fields }
      const missingFields: string[] = data?.missing_fields || [];
      const incomplete = missingFields.length > 0;
      const generate: string[] = missingFields.filter((f: string) =>
        ["correct_answer", "explanation", "topic", "subtopic", "knowledge_domain", "bloom_level"].includes(f)
      );

      if (!incomplete && generate.length === 0) {
        toast.info("Question is already complete. Nothing to fill.");
        setFillingQuestionId(null);
        return;
      }

      toast.info(`AI is filling ${generate.length} missing field(s)...`);

      const result = await aiContentReadinessApi.aiImprove(questionId, generate);

      if (result?.suggestions) {
        for (const suggestion of result.suggestions) {
          if (suggestion?.id) {
            await aiContentReadinessApi.approveSuggestion(suggestion.id, true);
          }
        }
      } else {
        console.warn(`No suggestions returned for question ${questionId}`, result);
        toast.error("No AI suggestions generated. Please try again.");
        setFillingQuestionId(null);
        return;
      }

      toast.success("Question filled successfully");
      setFillingQuestionId(null);

      // Re-analyze this question to update labels
      const updated = await aiContentReadinessApi.contentAnalysis(questionId);
      if (updated) {
        const mf: string[] = updated?.missing_fields || [];
        const typeLabelMap: Record<string, string> = {
          correct_answer: "Missing Answer",
          explanation: "Missing Explanation",
          topic: "Missing Topic",
          subtopic: "Missing Subtopic",
          difficulty: "Missing Difficulty",
          bloom_level: "Missing Bloom Level",
          knowledge_domain: "Missing Knowledge Domain",
        };
        setQualityMap((prev) => ({
          ...prev,
          [questionId]: {
            is_complete: mf.length === 0,
            labels: mf.map((f: string) => ({ type: `missing_${f}`, label: typeLabelMap[f] || `Missing ${f}` })),
          },
        }));
      }

      fetchData();
    } catch (err: any) {
      const msg = err?.message || "AI fill failed for this question";
      console.error(`Failed to fill question ${questionId}:`, err);
      toast.error(msg);
      setFillingQuestionId(null);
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

  const handleOpenEditDialog = async (question: Question) => {
    setEditDialogOpen(true);
    setLoadingEdit(true);
    if (topicsList.length === 0) {
      try {
        const t = await topicApi.getAll();
        setTopicsList(t || []);
      } catch {}
    }
    try {
      const full = await questionApi.getById(question.id);
      const q = full || question;
      setEditingQuestion(q);
      setEditForm({
        question_type: q.question_type || "",
        difficulty: q.difficulty || "",
        knowledge_domain: (q as any).knowledge_domain || "",
        bloom_level: (q as any).bloom_level || "",
        sub_topic_id: (q as any).sub_topic_id || "",
        points: q.points || "",
        explanation: q.explanation || "",
        answer: q.answer || "",
        topic_id: q.topic_id || "",
      });
    } catch {
      setEditingQuestion(question);
      setEditForm({
        question_type: question.question_type || "",
        difficulty: question.difficulty || "",
        knowledge_domain: (question as any).knowledge_domain || "",
        bloom_level: (question as any).bloom_level || "",
        sub_topic_id: (question as any).sub_topic_id || "",
        points: (question as any).points || "",
        explanation: question.explanation || "",
        answer: question.answer || "",
        topic_id: question.topic_id || "",
      });
    } finally {
      setLoadingEdit(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingQuestion) return;
    try {
      setSavingEdit(true);
      await questionApi.update(editingQuestion.id, {
        question_type: editForm.question_type || undefined,
        difficulty: editForm.difficulty || undefined,
        explanation: editForm.explanation || undefined,
        answer: editForm.answer || undefined,
        topic_id: editForm.topic_id ? Number(editForm.topic_id) : undefined,
        points: editForm.points ? Number(editForm.points) : undefined,
        knowledge_domain: editForm.knowledge_domain || undefined,
        bloom_level: editForm.bloom_level || undefined,
        sub_topic_id: editForm.sub_topic_id ? Number(editForm.sub_topic_id) : undefined,
      } as any);
      toast.success("Question updated");
      setEditDialogOpen(false);
      setEditingQuestion(null);
      fetchData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update question");
    } finally {
      setSavingEdit(false);
    }
  };

  // Handle batch visualization generation for all questions
  const handleVisualizeAll = async () => {
    try {
      setVisualizingAll(true);
      const questionIds = questions.map(eq => eq.question_id || eq.question?.id).filter(Boolean);
      if (questionIds.length === 0) {
        toast.error("No questions to visualize");
        return;
      }
      const result = await visualizationApi.batchGenerate(questionIds, true);
      if (result?.fallback) {
        const successCount = result.results?.filter((r: any) => r.success).length || 0;
        const failCount = result.results?.filter((r: any) => !r.success).length || 0;
        if (failCount > 0) {
          toast.warning(`Generated ${successCount} visualizations, ${failCount} failed (using fallback mode)`);
        } else {
          toast.success(`Generated ${successCount} visualizations (using fallback mode)`);
        }
      } else {
        toast.success(`Visualization generation queued for ${questionIds.length} questions`);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to queue visualization generation");
    } finally {
      setVisualizingAll(false);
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
      <div className="space-y-4">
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
          <div className="flex items-center gap-2 flex-wrap justify-end">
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

        {/* AI Tools Row */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={handleVisualizeAll}
            disabled={visualizingAll || questions.length === 0}
            className="h-8 text-purple-600 hover:text-purple-700 hover:bg-purple-50 border-purple-200"
          >
            {visualizingAll ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="mr-1.5 h-3.5 w-3.5" />
            )}
            Visualize All
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={analyzeAllQuestions}
            disabled={analyzingQuality || questions.length === 0}
            className="h-8 text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 border-indigo-200"
          >
            {analyzingQuality ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            )}
            Analyze Quality
          </Button>
          {Object.keys(qualityMap).length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleFillAllMissing}
                disabled={fillingMissing || Object.values(qualityMap).every((q) => q.is_complete)}
                className="h-8 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 border-emerald-200"
              >
                {fillingMissing ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                )}
                Fill All Missing ({Object.values(qualityMap).filter((q) => !q.is_complete).length})
              </Button>
            )}
          </div>
        </div>
      <div className="space-y-6">
        {paginatedQuestions.length > 0 ? (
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
                                  {qualityMap[qId] && !qualityMap[qId].is_complete && (
                                    <Button variant="ghost" size="icon" className="h-6 w-6 text-purple-600 hover:text-purple-700 hover:bg-purple-50" onClick={() => handleFillSingle(qId)} disabled={fillingQuestionId === qId}>
                                      {fillingQuestionId === qId ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                                    </Button>
                                  )}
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
                               {/* Quality labels for matching */}
                               {qualityMap[qId] && !qualityMap[qId].is_complete && (
                                 <div className="ml-7 flex flex-wrap items-center gap-1 mt-1">
                                   {qualityMap[qId].labels.map((label) => (
                                     <Badge
                                       key={label.type}
                                       variant="outline"
                                       className={cn(
                                         "text-[10px] py-0 h-4 font-medium",
                                         label.type === "missing_correct_answer" && "text-red-600 bg-red-50 border-red-200",
                                         label.type === "missing_explanation" && "text-amber-600 bg-amber-50 border-amber-200",
                                         label.type === "missing_topic" && "text-blue-600 bg-blue-50 border-blue-200",
                                         label.type === "missing_subtopic" && "text-purple-600 bg-purple-50 border-purple-200",
                                         label.type === "missing_knowledge_domain" && "text-indigo-600 bg-indigo-50 border-indigo-200",
                                         label.type === "missing_bloom_level" && "text-violet-600 bg-violet-50 border-violet-200"
                                       )}
                                     >
                                       {label.label}
                                     </Badge>
                                   ))}
                                 </div>
                               )}
                               {/* Metadata badges for matching */}
                               <div className="ml-7 flex flex-wrap items-center gap-1 mt-1">
                                 {(question as any).knowledge_domain && (
                                   <Badge variant="outline" className="text-[10px] py-0 h-4 font-medium text-indigo-600 bg-indigo-50 border-indigo-200">
                                     <Network className="h-2 w-2 mr-0.5" />{(question as any).knowledge_domain}
                                   </Badge>
                                 )}
                                 {(question as any).bloom_level && (
                                   <Badge variant="outline" className="text-[10px] py-0 h-4 font-medium text-violet-600 bg-violet-50 border-violet-200">
                                     <Brain className="h-2 w-2 mr-0.5" />{(question as any).bloom_level}
                                   </Badge>
                                 )}
                                 {(question as any).sub_topic && (
                                   <Badge variant="outline" className="text-[10px] py-0 h-4 font-medium text-purple-600 bg-purple-50 border-purple-200">
                                     {(question as any).sub_topic.name || (question as any).sub_topic.topic_name}
                                   </Badge>
                                 )}
                                 </div>
                                <div className="ml-7 mt-2">
                                  <VisualizationPanel
                                    questionId={qId}
                                    compact={true}
                                  />
                                </div>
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

                                    {/* Quality labels */}
                                    {qualityMap[qId] && !qualityMap[qId].is_complete && (
                                      <div className="flex flex-wrap items-center gap-1 ml-1">
                                        {qualityMap[qId].labels.map((label) => (
                                          <Badge
                                            key={label.type}
                                            variant="outline"
                                            className={cn(
                                              "text-[10px] py-0 h-4 font-medium",
                                              label.type === "missing_correct_answer" && "text-red-600 bg-red-50 border-red-200",
                                              label.type === "missing_explanation" && "text-amber-600 bg-amber-50 border-amber-200",
                                              label.type === "missing_topic" && "text-blue-600 bg-blue-50 border-blue-200",
                                              label.type === "missing_subtopic" && "text-purple-600 bg-purple-50 border-purple-200",
                                              label.type === "missing_knowledge_domain" && "text-indigo-600 bg-indigo-50 border-indigo-200",
                                              label.type === "missing_bloom_level" && "text-violet-600 bg-violet-50 border-violet-200"
                                            )}
                                          >
                                            {label.label}
                                          </Badge>
                                        ))}
                                      </div>
                                    )}
                                    {qualityMap[qId] && qualityMap[qId].is_complete && (
                                      <Badge variant="outline" className="text-[10px] py-0 h-4 font-medium text-emerald-600 bg-emerald-50 border-emerald-200">
                                        <CheckCircle2 className="h-2.5 w-2.5 mr-0.5" /> Complete
                                      </Badge>
                                    )}
                                    {(question as any).knowledge_domain && (
                                      <Badge variant="outline" className="text-[10px] py-0 h-5 font-medium text-indigo-600 bg-indigo-50 border-indigo-200">
                                        <Network className="h-2.5 w-2.5 mr-0.5" />{(question as any).knowledge_domain}
                                      </Badge>
                                    )}
                                    {(question as any).bloom_level && (
                                      <Badge variant="outline" className="text-[10px] py-0 h-5 font-medium text-violet-600 bg-violet-50 border-violet-200">
                                        <Brain className="h-2.5 w-2.5 mr-0.5" />{(question as any).bloom_level}
                                      </Badge>
                                    )}
                                    {(question as any).sub_topic && (
                                      <Badge variant="outline" className="text-[10px] py-0 h-5 font-medium text-purple-600 bg-purple-50 border-purple-200">
                                        {(question as any).sub_topic.name || (question as any).sub_topic.topic_name}
                                      </Badge>
                                    )}
                                    {question.points != null && question.points > 0 && (
                                      <Badge variant="outline" className="text-[10px] py-0 h-5 font-medium text-slate-600 bg-slate-50 border-slate-200">
                                        {question.points} pts
                                      </Badge>
                                    )}
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-1 flex-shrink-0">
                                {qualityMap[qId] && !qualityMap[qId].is_complete && (
                                  <Button variant="outline" size="sm" className="h-8 px-2.5 text-purple-600 hover:text-purple-700 hover:bg-purple-50 border-purple-200" onClick={() => handleFillSingle(qId)} disabled={fillingQuestionId === qId}>
                                    {fillingQuestionId === qId ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 mr-1" />}
                                    {fillingQuestionId === qId ? "Filling..." : "Fill"}
                                  </Button>
                                )}
                                <Button variant="outline" size="sm" className="h-8 px-2.5 text-violet-600 hover:text-violet-700 hover:bg-violet-50 border-violet-200" onClick={() => handleOpenEditDialog(question)}>
                                  <Brain className="h-3.5 w-3.5 mr-1" />Metadata
                                </Button>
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
                            <div className="px-4 pb-3">
                              <VisualizationPanel
                                questionId={qId}
                                compact={false}
                              />
                            </div>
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

      {/* Fill All Missing Progress Dialog */}
      <Dialog open={showFillDialog} onOpenChange={(open) => !open && !fillingMissing && setShowFillDialog(false)}>
        <DialogContent className="sm:max-w-md" onPointerDownOutside={(e) => fillingMissing && e.preventDefault()}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-emerald-500" />
              AI Fill Missing Data
            </DialogTitle>
            <DialogDescription>
              {fillingMissing
                ? "AI is analyzing and filling missing data. Please do not close this dialog."
                : "Review the results and close when ready."}
            </DialogDescription>
          </DialogHeader>

          <div className="py-4 space-y-4">
            {/* Progress bar */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-slate-700">Progress</span>
                <span className="text-slate-500">
                  {fillProgress.current} / {fillProgress.total}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300 rounded-full"
                  style={{
                    width: fillProgress.total > 0
                      ? `${(fillProgress.current / fillProgress.total) * 100}%`
                      : "0%",
                  }}
                />
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-center">
                <p className="text-2xl font-bold text-emerald-700">{fillProgress.filled}</p>
                <p className="text-xs text-emerald-600 font-medium">Filled</p>
              </div>
              <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-center">
                <p className="text-2xl font-bold text-red-700">{fillProgress.errors}</p>
                <p className="text-xs text-red-600 font-medium">Errors</p>
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-center">
                <p className="text-2xl font-bold text-slate-700">{fillProgress.total - fillProgress.current}</p>
                <p className="text-xs text-slate-600 font-medium">Remaining</p>
              </div>
            </div>

            {fillingMissing && (
              <div className="flex items-center gap-2 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-emerald-500" />
                <span>Processing question {fillProgress.current} of {fillProgress.total}...</span>
              </div>
            )}

            {!fillingMissing && fillProgress.current > 0 && (
              <div className="rounded-lg bg-blue-50 border border-blue-200 p-3">
                <p className="text-sm font-medium text-blue-800">
                  {fillProgress.filled > 0
                    ? `Successfully filled ${fillProgress.filled} question(s) with AI-generated data.`
                    : "No questions were filled."}
                  {fillProgress.errors > 0 && ` ${fillProgress.errors} question(s) had errors.`}
                </p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowFillDialog(false)}
              disabled={fillingMissing}
            >
              {fillingMissing ? "Processing..." : "Close"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Inline Metadata Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={(open) => !open && setEditDialogOpen(false)}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-violet-500" />
              Edit Question Metadata
            </DialogTitle>
            <DialogDescription>
              Update classification, difficulty, and other metadata fields.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {loadingEdit ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-violet-500" />
                <span className="ml-2 text-sm text-slate-500">Loading question data...</span>
              </div>
            ) : (<>
            {/* Question Type */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700">Question Type</label>
              <select
                className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                value={editForm.question_type || ""}
                onChange={(e) => setEditForm({ ...editForm, question_type: e.target.value })}
              >
                <option value="multiple_choice">Multiple Choice</option>
                <option value="true_false">True / False</option>
                <option value="essay">Essay</option>
                <option value="blank">Fill in the Blank</option>
                <option value="matching">Matching</option>
              </select>
            </div>

            {/* Difficulty */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700">Difficulty</label>
              <select
                className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                value={editForm.difficulty || ""}
                onChange={(e) => setEditForm({ ...editForm, difficulty: e.target.value })}
              >
                <option value="">Select difficulty...</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>

            {/* Knowledge Domain + Bloom Level side by side */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">Knowledge Domain</label>
                <select
                  className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                  value={editForm.knowledge_domain || ""}
                  onChange={(e) => setEditForm({ ...editForm, knowledge_domain: e.target.value })}
                >
                  <option value="">Select domain...</option>
                  {KNOWLEDGE_DOMAINS.map((d) => (
                    <option key={d.value} value={d.value}>{d.label}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">Bloom's Level</label>
                <select
                  className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                  value={editForm.bloom_level || ""}
                  onChange={(e) => setEditForm({ ...editForm, bloom_level: e.target.value })}
                >
                  <option value="">Select level...</option>
                  {BLOOM_LEVELS.map((b) => (
                    <option key={b.value} value={b.value}>{b.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Topic + Points side by side */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">Topic</label>
                <select
                  className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                  value={editForm.topic_id || ""}
                  onChange={(e) => setEditForm({ ...editForm, topic_id: e.target.value })}
                >
                  <option value="">Select topic...</option>
                  {topicsList.map((t) => (
                    <option key={t.id} value={t.id}>{t.topic_name || t.name}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">Points</label>
                <input
                  type="number"
                  className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                  placeholder="e.g. 5"
                  value={editForm.points || ""}
                  onChange={(e) => setEditForm({ ...editForm, points: e.target.value })}
                />
              </div>
            </div>

            {/* Answer */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700">Correct Answer / Key</label>
              <input
                type="text"
                className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                placeholder="Correct answer text"
                value={editForm.answer || ""}
                onChange={(e) => setEditForm({ ...editForm, answer: e.target.value })}
              />
            </div>

            {/* Explanation */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700">Explanation</label>
              <textarea
                className="flex min-h-[80px] w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                placeholder="Explanation for the correct answer..."
                value={editForm.explanation || ""}
                onChange={(e) => setEditForm({ ...editForm, explanation: e.target.value })}
              />
            </div>
            </>)}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>Cancel</Button>
            <Button
              onClick={handleSaveEdit}
              disabled={savingEdit}
              className="bg-[#594fb6] hover:bg-[#594fb6]/90"
            >
              {savingEdit ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</>
              ) : (
                <><Save className="mr-2 h-4 w-4" />Save Changes</>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
