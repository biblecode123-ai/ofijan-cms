"use client";

import React, { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { fetchApi, examApi, questionApi, examQuestionApi, topicApi, teacherApi, questionOptionApi, examShuffleApi, aiContentReadinessApi, visualizationApi, departmentApi, courseApi, chapterApi, subtopicApi, type ExamWithQuestions, type ExamQuestionReference, type Question, type Topic, type QuestionOption } from "@/lib/api";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import MathText from "@/components/ui/math-text";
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

// The VisualizationPanel is ~1.2k lines of chart code — lazy-load it so it ships in its own chunk
// and only mounts when a question actually needs a visualization. Memoized so the heavy chart
// doesn't re-render on every parent interaction (INP win).
const VisualizationPanel = dynamic(
  () =>
    import("@/components/ai/visualization").then((m) => {
      return React.memo(m.VisualizationPanel);
    }),
  {
    ssr: false,
    loading: () => <div className="h-10 w-full animate-pulse rounded-lg bg-stone-200/60" />,
  }
);

interface QuestionAnalytics {
  question_id: number;
  total_attempts: number;
  correct_answers: number;
  wrong_answers: number;
  skipped_answers: number;
  difficulty_index: number;
  difficulty_classification: string;
}

function calculateDifficultyFromAnalytics(a: QuestionAnalytics | undefined): { difficulty: string; label: string; percent: number } | null {
  if (!a || !a.total_attempts) return null;
  const percent = Math.round((a.correct_answers / a.total_attempts) * 100);
  // Fewer correct answers → harder question.
  let difficulty = "hard";
  let label = "Hard";
  if (percent >= 80) {
    difficulty = "easy";
    label = "Easy";
  } else if (percent >= 50) {
    difficulty = "medium";
    label = "Medium";
  }
  return { difficulty, label, percent };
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
      return { label: "No Data", color: "text-[#78716C] bg-stone-100/60 border-stone-200", bar: "bg-stone-300" };
  }
}

/**
 * Robustly check if a question option is the correct answer.
 * Handles:
 * - is_correct flag (boolean, number 1, or string "1"/"true")
 * - fallback matching against question.answer / question.correct_answer (letter or text)
 */
function isOptionCorrect(opt: any, optIdx: number, question: any): boolean {
  if (!opt) return false;
  // 1. Direct boolean / truthy flag
  if (opt.is_correct === true || opt.is_correct === 1 || opt.is_correct === "1" || String(opt.is_correct).toLowerCase() === "true") {
    return true;
  }
  // 2. Fallback to question.answer or question.correct_answer matching this option
  const answerKey = String(question?.answer || question?.correct_answer || "").trim();
  if (!answerKey) return false;

  const letter = String.fromCharCode(65 + optIdx).toUpperCase(); // 'A', 'B', 'C', 'D'...
  const upperKey = answerKey.toUpperCase();

  // If answerKey is bare letter: "A", "B", etc.
  if (upperKey === letter) return true;

  // If answerKey starts with letter prefix: "B. ...", "B) ...", "(B) ..."
  const letterPrefixMatch = upperKey.match(/^(?:OPTION\s*)?\(?([A-J])\)?(?:[\s.):\-]|$)/);
  if (letterPrefixMatch && letterPrefixMatch[1] === letter) return true;

  // If answerKey matches option text directly
  const optText = String(opt.option_text || "").trim().toLowerCase();
  const ansText = answerKey.toLowerCase();
  if (optText && (optText === ansText || ansText.includes(optText) || optText.includes(ansText))) {
    return true;
  }

  return false;
}

/**
 * Determine whether a question has a valid correct answer or answer key.
 */
function checkHasCorrectAnswer(question: any): boolean {
  if (!question) return false;
  if (Array.isArray(question.options) && question.options.length > 0) {
    if (question.options.some((o: any, idx: number) => isOptionCorrect(o, idx, question))) {
      return true;
    }
  }
  return !!(question.answer || question.correct_answer);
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

  // Curriculum hierarchy state for the metadata dialog
  // (Department → Course → Chapter → Topic → Subtopic)
  const [departments, setDepartments] = useState<any[]>([]);
  const [hierarchyCourses, setHierarchyCourses] = useState<any[]>([]);
  const [hierarchyChapters, setHierarchyChapters] = useState<any[]>([]);
  const [hierarchySubtopics, setHierarchySubtopics] = useState<any[]>([]);

  // Visualization state
  const [visualizingAll, setVisualizingAll] = useState(false);

  // Bulk edit state
  const [bulkSelectedIds, setBulkSelectedIds] = useState<number[]>([]);
  const [isBulkEditOpen, setIsBulkEditOpen] = useState(false);
  const [bulkEditForm, setBulkEditForm] = useState<Record<string, any>>({
    department_id: "",
    course_id: "",
    chapter_id: "",
    topic_id: "",
    sub_topic_id: "",
    difficulty: "",
    knowledge_domain: "",
    bloom_level: "",
    points: "",
  });
  const [bulkSaving, setBulkSaving] = useState(false);
  const [bulkHierarchyCourses, setBulkHierarchyCourses] = useState<any[]>([]);
  const [bulkHierarchyChapters, setBulkHierarchyChapters] = useState<any[]>([]);
  const [bulkHierarchySubtopics, setBulkHierarchySubtopics] = useState<any[]>([]);
  const [bulkTopicsList, setBulkTopicsList] = useState<Topic[]>([]);

  // Curriculum removal warning state
  const [showCurriculumWarning, setShowCurriculumWarning] = useState(false);
  const [pendingCurriculumChange, setPendingCurriculumChange] = useState<(() => void) | null>(null);
  const [curriculumWarningMessage, setCurriculumWarningMessage] = useState("");

  // Duplicate detection state
  const [detectingDuplicates, setDetectingDuplicates] = useState(false);
  const [duplicateResults, setDuplicateResults] = useState<any>(null);
  const [showDuplicatesDialog, setShowDuplicatesDialog] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);

      // Fire the critical requests (exam + questions) concurrently — LCP used to wait for
      // exam → questions → analytics round trips back-to-back. Analytics is kicked off in
      // parallel too, but deliberately kept OFF the critical path (it only fills in badges).
      const analyticsPromise = examApi.getQuestionAnalytics(examId).catch(() => null);
      const questionsPromise = (async () => {
        const isAdminPath = typeof window !== 'undefined' && window.location.pathname.includes('/admin');

        // Admin pages need the curriculum / difficulty / Bloom metadata from
        // /exams/{id}/questions. The by-exam endpoint omits those fields, so
        // use the admin endpoint first and fall back to by-exam if it is empty.
        if (isAdminPath) {
          try {
            const res = await fetchApi<any>(`/exams/${examId}/questions`);
            const list = Array.isArray(res) ? res : res?.exam_questions || res?.questions || res?.data;
            if (Array.isArray(list) && list.length > 0) {
              return Array.isArray(res) ? { exam_questions: list } : { ...res, exam_questions: list };
            }
          } catch (e) {
            console.warn("Failed to fetch questions from /exams/{id}/questions, falling back:", e);
          }
          try {
            const byExamRes = await fetchApi<any>(`/exams/question/by-exam/${examId}`);
            const list = Array.isArray(byExamRes) ? byExamRes : byExamRes?.data;
            if (Array.isArray(list) && list.length > 0) {
              return { exam_questions: list };
            }
          } catch (e) {
            console.warn("Failed to fetch questions from /exams/question/by-exam:", e);
          }
          return null;
        }
        // Teachers: try the teacher endpoint, fall back to the main one
        try {
          const teacherRes = await fetchApi<any>(`/teacher/exams/${examId}`);
          if (teacherRes && (teacherRes.exam_questions || teacherRes.questions)) {
            return { ...teacherRes, exam_questions: teacherRes.exam_questions || teacherRes.questions };
          }
          return null;
        } catch {
          try {
            const res = await fetchApi<any>(`/exams/${examId}/questions`);
            return Array.isArray(res) ? { exam_questions: res } : res;
          } catch {
            return null;
          }
        }
      })();

      // Await the exam first so a bad exam id fails fast (error screen renders immediately,
      // without waiting for the questions fetch to settle — questions is already in flight).
      const examData = await examApi.getById(examId).catch(() => null);
      if (!examData) {
        throw new Error(`Exam with ID ${examId} not found or access denied`);
      }

      const questionsValue = await questionsPromise;

      // Extract raw questions list from questionsValue
      const extractedQuestions = Array.isArray(questionsValue)
        ? questionsValue
        : questionsValue?.exam_questions || questionsValue?.questions || [];

      // Render the list as soon as the critical data lands — analytics fills in the badges after.
      // Sanitize exam object to ensure no objects are rendered directly
      const sanitizedExam = {
        ...examData,
        ...(typeof questionsValue === 'object' && !Array.isArray(questionsValue) ? questionsValue : {}),
        exam_questions: extractedQuestions,
        exam_title: typeof (questionsValue?.exam_title || examData?.exam_title) === 'string' 
          ? (questionsValue?.exam_title || examData?.exam_title) 
          : String((questionsValue?.exam_title || examData?.exam_title) || ""),
      };
      setExam(sanitizedExam);
      console.log("EXAM DATA:", sanitizedExam);

      // ── Background option and answer enrichment ─────────────────────────────
      // Some endpoints (e.g. /exams/{id}/questions) strip is_correct from options.
      // If any question is missing a marked correct answer or options, fetch the
      // full questions from /exams/question/by-exam/{id} to enrich state.
      (async () => {
        try {
          const rawList: any[] = extractedQuestions;
          const needsEnrichment = rawList.some((item: any) => {
            const q = item.question || item;
            const hasOptions = Array.isArray(q.options) && q.options.length > 0;
            const hasCorrect = hasOptions && q.options.some((o: any, idx: number) => isOptionCorrect(o, idx, q));
            return (!hasOptions || !hasCorrect) && !q.answer && !q.correct_answer;
          });

          if (!needsEnrichment) return; // all good

          // Priority: fetch all questions with is_correct options from by-exam endpoint
          try {
            const byExamRes = await fetchApi<any>(`/exams/question/by-exam/${examId}`);
            const byExamList = Array.isArray(byExamRes) ? byExamRes : byExamRes?.data;
            if (Array.isArray(byExamList) && byExamList.length > 0) {
              const byExamMap = new Map<number, any>();
              for (const bq of byExamList) {
                if (bq.id) byExamMap.set(Number(bq.id), bq);
              }

              setExam((prev) => {
                if (!prev) return prev;
                const patchedQuestions = (prev.exam_questions ?? []).map((item: any) => {
                  const q = item.question || item;
                  const qId = Number(q.id ?? item.question_id);
                  const bq = byExamMap.get(qId);
                  if (bq) {
                    const opts = (Array.isArray(bq.options) && bq.options.length > 0) ? bq.options : q.options;
                    const ans = bq.answer ?? q.answer ?? bq.correct_answer ?? q.correct_answer;
                    const exp = bq.explanation ?? q.explanation;
                    if (item.question) {
                      return {
                        ...item,
                        question: {
                          ...item.question,
                          options: opts,
                          answer: ans,
                          explanation: exp,
                        }
                      };
                    } else {
                      return {
                        ...item,
                        options: opts,
                        answer: ans,
                        explanation: exp,
                      };
                    }
                  }
                  return item;
                });
                return { ...prev, exam_questions: patchedQuestions };
              });
              return; // Enriched successfully
            }
          } catch (byExamErr) {
            console.warn("by-exam enrichment failed, falling back to option-level enrichment:", byExamErr);
          }

          // Fallback: collect question IDs that are missing options/answers
          const missingOptionIds: number[] = [];
          for (const item of rawList) {
            const q = item.question || item;
            const qId: number = q.id ?? item.question_id;
            const hasOptions = Array.isArray(q.options) && q.options.length > 0;
            const hasCorrect = hasOptions && q.options.some((o: any, idx: number) => isOptionCorrect(o, idx, q));
            if ((!hasOptions || !hasCorrect) && !q.answer && !q.correct_answer && qId) {
              missingOptionIds.push(qId);
            }
          }

          if (missingOptionIds.length === 0) return;

          // Fetch options for missing questions in parallel (cap at 10 concurrent)
          const CONCURRENCY = 10;
          const optionsMap: Record<number, any[]> = {};
          for (let i = 0; i < missingOptionIds.length; i += CONCURRENCY) {
            const batch = missingOptionIds.slice(i, i + CONCURRENCY);
            const results = await Promise.allSettled(
              batch.map(async (qId) => {
                const opts = await questionOptionApi.getByQuestion(qId);
                return { qId, opts: Array.isArray(opts) ? opts : (opts as any)?.data ?? [] };
              })
            );
            for (const r of results) {
              if (r.status === "fulfilled" && r.value.opts.length > 0) {
                optionsMap[r.value.qId] = r.value.opts;
              }
            }
          }

          if (Object.keys(optionsMap).length === 0) return;

          // Patch the exam state: inject fetched options into the question records
          setExam((prev) => {
            if (!prev) return prev;
            const patchedQuestions = (prev.exam_questions ?? []).map((item: any) => {
              const q = item.question || item;
              const qId: number = q.id ?? item.question_id;
              if (optionsMap[qId] && optionsMap[qId].length > 0) {
                if (item.question) {
                  return { ...item, question: { ...item.question, options: optionsMap[qId] } };
                } else {
                  return { ...item, options: optionsMap[qId] };
                }
              }
              return item;
            });
            return { ...prev, exam_questions: patchedQuestions };
          });
        } catch (enrichErr) {
          console.warn("Option enrichment failed (non-critical):", enrichErr);
        }
      })();

      analyticsPromise.then((analyticsData) => {
        if (analyticsData?.questions) {
          const map: Record<number, QuestionAnalytics> = {};
          for (const q of analyticsData.questions) {
            map[q.question_id] = q;
          }
          setAnalytics(map);
        }
      });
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
       toast.error(err?.message || "Failed to load questions for this topic");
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
            const hasCorrectAnswer = checkHasCorrectAnswer(q);
            const hasExplanation = !!q.explanation && String(q.explanation).trim().length > 0;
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
    const incompleteQuestionIds = Object.entries(effectiveQualityMap)
      .filter(([, q]) => !q.is_complete)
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
        const qLabels = effectiveQualityMap[qId]?.labels || [];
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

  // ── Curriculum hierarchy handlers (Department → Course → Chapter → Topic → Subtopic) ──
  const loadAllTopics = useCallback(async () => {
    try {
      const t = await topicApi.getAll();
      setTopicsList(Array.isArray(t) ? t : (t as any)?.data || []);
    } catch {}
  }, []);

  const loadDepartments = useCallback(async () => {
    try {
      const res: any = await departmentApi.getAll();
      const list = Array.isArray(res) ? res : (res as any)?.data || [];
      setDepartments(list);
    } catch (err) {
      console.warn("Failed to load departments for metadata dialog", err);
    }
  }, []);

  // Check if the user is removing a curriculum value inherited from the exam.
  // If so, show a confirmation dialog before proceeding.
  const checkInheritedRemoval = (
    field: string,
    newValue: string,
    callback: () => void
  ): boolean => {
    const examValue = String((exam as any)?.[field] || "");
    const currentEditValue = String(editForm[field] || "");
    // Only warn when the field currently matches the exam's inherited value
    // and the user is clearing it (setting to "")
    if (examValue && currentEditValue === examValue && newValue === "") {
      const fieldLabels: Record<string, string> = {
        course_id: "Course",
        chapter_id: "Chapter",
        topic_id: "Topic",
      };
      setCurriculumWarningMessage(
        `You're removing the ${fieldLabels[field] || field} that was inherited from this exam. ` +
        `This question will no longer be linked to the exam's curriculum. Continue?`
      );
      setPendingCurriculumChange(() => callback);
      setShowCurriculumWarning(true);
      return true; // intercepted
    }
    return false; // proceed normally
  };

  const handleDepartmentChange = async (deptId: string) => {
    // Invalidate any in-flight chain resolution — the user is now driving the
    // selects, so a stale async resolution must bail at its next guard.
    resolvedQuestionRef.current = null;
    setEditForm((prev) => ({
      ...prev,
      department_id: deptId,
      course_id: "",
      chapter_id: "",
      topic_id: "",
      sub_topic_id: "",
    }));
    setHierarchyCourses([]);
    setHierarchyChapters([]);
    setHierarchySubtopics([]);
    await loadAllTopics();
    if (!deptId) return;
    try {
      const res: any = await courseApi.getByDepartment(Number(deptId));
      setHierarchyCourses(Array.isArray(res) ? res : (res as any)?.data || []);
    } catch (err) {
      console.warn("Failed to load courses", err);
    }
  };

  const handleCourseChange = async (courseId: string) => {
    // Check if removing inherited course from exam
    if (courseId === "" && !checkInheritedRemoval("course_id", courseId, () => handleCourseChange(courseId))) {
      // Not intercepted — proceed normally
    } else if (courseId === "") {
      return; // intercepted, waiting for confirmation
    }
    resolvedQuestionRef.current = null;
    setEditForm((prev) => ({ ...prev, course_id: courseId, chapter_id: "", topic_id: "", sub_topic_id: "" }));
    setHierarchyChapters([]);
    setHierarchySubtopics([]);
    await loadAllTopics();
    if (!courseId) return;
    try {
      const res: any = await chapterApi.getByCourse(Number(courseId));
      setHierarchyChapters(Array.isArray(res) ? res : (res as any)?.data || []);
    } catch (err) {
      console.warn("Failed to load chapters", err);
    }
  };

  const handleChapterChange = async (chapterId: string) => {
    resolvedQuestionRef.current = null;
    setEditForm((prev) => ({ ...prev, chapter_id: chapterId, topic_id: "", sub_topic_id: "" }));
    setHierarchySubtopics([]);
    if (!chapterId) {
      await loadAllTopics();
      return;
    }
    try {
      const res: any = await topicApi.getByChapter(Number(chapterId));
      const list = Array.isArray(res) ? res : (res as any)?.data || [];
      setTopicsList(list);
    } catch (err) {
      console.warn("Failed to load chapter topics", err);
      await loadAllTopics();
    }
  };

  const handleMetadataTopicChange = async (topicId: string) => {
    resolvedQuestionRef.current = null;
    setEditForm((prev) => ({ ...prev, topic_id: topicId, sub_topic_id: "" }));
    setHierarchySubtopics([]);
    if (!topicId) return;
    try {
      const res: any = await subtopicApi.getByTopic(Number(topicId));
      setHierarchySubtopics(Array.isArray(res) ? res : (res as any)?.data || []);
    } catch (err) {
      console.warn("Failed to load subtopics", err);
    }
  };

  const handleMetadataSubTopicChange = (subTopicId: string) => {
    // Same-dialog race guard: a user picking the leaf select must also
    // invalidate any in-flight chain resolution so it can't clobber it.
    resolvedQuestionRef.current = null;
    setEditForm((prev) => ({ ...prev, sub_topic_id: subTopicId }));
  };

  // Best-effort resolution of an existing question's curriculum chain so the
  // cascading selects open pre-filled (walk topic → chapter → course → dept).
  // The resolvedQuestionRef guard prevents a slow resolution from clobbering
  // selects the user has already started changing.
  const resolvedQuestionRef = useRef<number | null>(null);
  // Bail out of a stale async chain resolution: the dialog was closed or a
  // different question was opened, so nothing should touch the selects the
  // user is actively editing. Checked after every await.
  const isChainStale = (qId: number | null) => resolvedQuestionRef.current !== qId;
  // Keep a currently stored value selectable even when a list endpoint is
  // paginated, incomplete or unavailable.
  const ensureOption = (list: any[], id: any, fallback: any) => {
    const safeList = Array.isArray(list) ? list : [];
    if (id === null || id === undefined || id === "") return safeList;
    if (safeList.some((item: any) => String(item?.id) === String(id))) return safeList;
    return [...safeList, { id: Number(id), ...fallback }];
  };

  const resolveQuestionChain = async (q: any) => {
    const qId = q?.id ?? null;
    resolvedQuestionRef.current = qId;
    try {
      await loadDepartments();
      if (isChainStale(qId)) return;
      let courseId = q.course_id || q.courseId || q.course?.id || q.topic?.chapter?.course_id;
      let chapterId = q.chapter_id || q.chapterId || q.chapter?.id || q.topic?.chapter_id;
      const topicId = q.topic_id || q.topicId || q.topic?.id;
      const subTopicId = q.sub_topic_id || q.subtopic_id || q.subTopicId || q.sub_topic?.id;
      let deptId =
        q.department_id ||
        q.departmentId ||
        q.department?.id ||
        q.course?.department_id ||
        (Array.isArray(q.course?.departments) ? q.course.departments[0]?.id : undefined);

      if (topicId && !chapterId) {
        try {
          const topic: any = await topicApi.getById(Number(topicId));
          if (topic?.chapter_id) chapterId = topic.chapter_id;
        } catch {}
        if (isChainStale(qId)) return;
      }
      if (chapterId && !courseId) {
        try {
          const chapter: any = await chapterApi.getById(Number(chapterId));
          if (chapter?.course_id) courseId = chapter.course_id;
        } catch {}
        if (isChainStale(qId)) return;
      }
      if (courseId && !deptId) {
        try {
          const course: any = await courseApi.getById(Number(courseId));
          deptId =
            course?.department_id ||
            (Array.isArray(course?.departments) ? course.departments[0]?.id : undefined);
        } catch {}
        if (isChainStale(qId)) return;
      }

      // Embedded metadata from the question payload is also a valid source for
      // parent ids (for example course.departments[0].id on the exam page).
      if (!deptId && courseId && q.course?.departments?.[0]?.id) {
        deptId = q.course.departments[0].id;
      }
      if (!chapterId && topicId && q.topic?.chapter_id) chapterId = q.topic.chapter_id;
      if (!courseId && chapterId && q.chapter?.course_id) courseId = q.chapter.course_id;

      if (deptId) {
        setDepartments((prev) =>
          ensureOption(prev, deptId, { name: q.department?.name || `Department #${deptId}` })
        );
      }

      let courseList: any[] = [];
      if (deptId) {
        try {
          const courses: any = await courseApi.getByDepartment(Number(deptId));
          if (isChainStale(qId)) return;
          courseList = Array.isArray(courses) ? courses : courses?.data || [];
        } catch {}
        if (isChainStale(qId)) return;
      }
      if (courseList.length === 0) {
        const all = await courseApi.getAll().catch(() => []);
        if (isChainStale(qId)) return;
        courseList = Array.isArray(all) ? all : (all as any)?.data || [];
      }
      setHierarchyCourses(
        ensureOption(courseList, courseId, { name: q.course?.name || `Course #${courseId}` })
      );

      if (courseId) {
        let chapterList: any[] = [];
        try {
          const chapters: any = await chapterApi.getByCourse(Number(courseId));
          if (isChainStale(qId)) return;
          chapterList = Array.isArray(chapters) ? chapters : chapters?.data || [];
        } catch {}
        if (isChainStale(qId)) return;
        setHierarchyChapters(
          ensureOption(chapterList, chapterId, {
            name: q.chapter?.name || q.chapter?.title || `Chapter #${chapterId}`,
          })
        );
      } else {
        setHierarchyChapters([]);
      }

      let topicList = topicsList;
      if (chapterId) {
        try {
          const topics: any = await topicApi.getByChapter(Number(chapterId));
          if (isChainStale(qId)) return;
          topicList = Array.isArray(topics) ? topics : topics?.data || [];
        } catch {
          if (isChainStale(qId)) return;
        }
      }
      setTopicsList(
        ensureOption(topicList, topicId, {
          topic_name: q.topic?.topic_name || q.topic?.name || `Topic #${topicId}`,
        })
      );

      if (topicId) {
        try {
          const subs: any = await subtopicApi.getByTopic(Number(topicId));
          if (isChainStale(qId)) return;
          const subList = Array.isArray(subs) ? subs : subs?.data || [];
          setHierarchySubtopics(
            ensureOption(subList, subTopicId, {
              name: q.sub_topic?.name || q.sub_topic?.topic_name || `Sub-topic #${subTopicId}`,
            })
          );
        } catch {
          if (isChainStale(qId)) return;
        }
      } else {
        setHierarchySubtopics([]);
      }

      if (isChainStale(qId)) return;
      setEditForm((prev) => ({
        ...prev,
        department_id: deptId ? String(deptId) : prev.department_id,
        course_id: courseId ? String(courseId) : prev.course_id,
        chapter_id: chapterId ? String(chapterId) : prev.chapter_id,
        topic_id: topicId ? String(topicId) : prev.topic_id,
        sub_topic_id: subTopicId ? String(subTopicId) : prev.sub_topic_id,
      }));
    } catch (err) {
      console.warn("Failed to resolve question curriculum chain", err);
    }
  };

  const handleOpenEditDialog = async (question: Question) => {
    setEditDialogOpen(true);
    setLoadingEdit(true);
    resolvedQuestionRef.current = question?.id ?? null;
    try {
      if (topicsList.length === 0) {
        try {
          const t = await topicApi.getAll();
          if (resolvedQuestionRef.current !== question?.id) return;
          setTopicsList(Array.isArray(t) ? t : (t as any)?.data || []);
        } catch {}
      }

      // Start from the question row already loaded for this exam (it carries
      // course/topic metadata and curriculum ids), then merge the full record
      // when the single-question endpoint is available.
      let q: any = { ...(question as any) };
      // The by-exam payload omits curriculum and classification metadata.
      // Merge the matching row from the exam questions endpoint when needed.
      if ((question as any).course_id === undefined && (question as any).difficulty === undefined) {
        try {
          const exRes: any = await fetchApi(`/exams/${examId}/questions`);
          const exList = Array.isArray(exRes) ? exRes : exRes?.exam_questions || exRes?.questions || exRes?.data || [];
          const match = Array.isArray(exList)
            ? exList.find((item: any) => Number(item?.id ?? item?.question_id) === Number(question.id))
            : null;
          if (match) {
            q = {
              ...match,
              ...q,
              options: q.options?.length ? q.options : match.options,
              answer: q.answer ?? match.answer,
              explanation: q.explanation ?? match.explanation,
            };
          }
        } catch {}
      }
      try {
        const full: any = await questionApi.getById(question.id);
        if (full && typeof full === "object") {
          q = {
            ...q,
            ...full,
            course: full.course ?? q.course,
            topic: full.topic ?? q.topic,
            chapter: full.chapter ?? q.chapter,
            sub_topic: full.sub_topic ?? q.sub_topic,
          };
        }
      } catch {
        // The single-question endpoint can fail (for example when the
        // question_stats table is missing). Keep the exam question data.
      }
      if (resolvedQuestionRef.current !== question?.id) return;

      // Fall back to a narrow questions lookup when the single-question
      // record is unavailable (for example when question_stats is missing).
      // First use this exam's questions (at most one page), then the narrowest
      // curriculum filter. Stop as soon as the question is found.
      if (!q.explanation || !q.domain) {
        const lookups: string[] = [`exam_id=${examId}`];
        const hierarchy: Array<[string, any]> = [
          ["sub_topic_id", q.sub_topic_id || q.sub_topic?.id],
          ["topic_id", q.topic_id || q.topic?.id],
          ["chapter_id", q.chapter_id || q.chapter?.id],
        ];
        const narrow = hierarchy.find(([, value]) => value);
        if (narrow) lookups.push(`${narrow[0]}=${narrow[1]}`);

        for (const lookup of lookups) {
          try {
            const res: any = await fetchApi(`/questions?${lookup}&per_page=100`);
            const list = Array.isArray(res) ? res : res?.data || [];
            const match = list.find((item: any) => Number(item.id) === Number(question.id));
            if (match) {
              q = {
                ...q,
                ...match,
                course: q.course ?? match.course,
                topic: q.topic ?? match.topic,
                chapter: q.chapter ?? match.chapter,
                sub_topic: q.sub_topic ?? match.sub_topic,
                options: match.options?.length ? match.options : q.options,
              };
              break;
            }
          } catch {}
          if (resolvedQuestionRef.current !== question?.id) return;
        }
      }
      if (resolvedQuestionRef.current !== question?.id) return;

      // Fetch options so the correct answer can be shown even when the list
      // payload omits is_correct.
      try {
        const optsRaw: any = await questionOptionApi.getByQuestion(question.id);
        const opts = Array.isArray(optsRaw) ? optsRaw : optsRaw?.data || [];
        if (Array.isArray(opts) && opts.length > 0 && opts.some((o: any) => o?.is_correct !== undefined && o?.is_correct !== null)) {
          q = { ...q, options: opts };
        }
      } catch {}
      if (resolvedQuestionRef.current !== question?.id) return;

      const qa = q;
      const optionsForAnswer: any[] = Array.isArray(qa.options) ? qa.options : [];
      const correctOptions = optionsForAnswer.filter((opt: any, idx: number) => isOptionCorrect(opt, idx, qa));
      const derivedAnswer =
        qa.answer ||
        qa.correct_answer ||
        (correctOptions.length > 0
          ? correctOptions.map((opt: any) => opt.option_text || opt.optionText || "").filter(Boolean).join(", ")
          : "");

      setEditingQuestion(qa);
      const calc = calculateDifficultyFromAnalytics(question.id ? analytics[question.id] : undefined);
      setEditForm({
        question_type: qa.question_type || qa.questionType || "",
        difficulty: qa.difficulty || (calc ? calc.difficulty : ""),
        knowledge_domain: qa.knowledge_domain || qa.domain || qa.knowledgeDomain || "",
        bloom_level: qa.bloom_level || qa.bloomLevel || qa.bloom || "",
        sub_topic_id: qa.sub_topic_id || qa.subtopic_id || qa.subTopicId || qa.sub_topic?.id || "",
        points: qa.points ?? "",
        explanation: qa.explanation || "",
        answer: derivedAnswer,
        topic_id: qa.topic_id || qa.topicId || qa.topic?.id || "",
        department_id:
          qa.department_id ||
          qa.departmentId ||
          qa.department?.id ||
          qa.course?.department_id ||
          (Array.isArray(qa.course?.departments) ? qa.course.departments[0]?.id : undefined) ||
          "",
        course_id: qa.course_id || qa.courseId || qa.course?.id || qa.topic?.chapter?.course_id || "",
        chapter_id: qa.chapter_id || qa.chapterId || qa.chapter?.id || qa.topic?.chapter_id || "",
      });
      await resolveQuestionChain(qa);
    } finally {
      if (resolvedQuestionRef.current === question?.id) {
        setLoadingEdit(false);
      }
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
        course_id: editForm.course_id ? Number(editForm.course_id) : undefined,
        chapter_id: editForm.chapter_id ? Number(editForm.chapter_id) : undefined,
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

  const handleDetectDuplicates = async () => {
    try {
      setDetectingDuplicates(true);
      const result = await examApi.detectDuplicates(examId);
      setDuplicateResults(result);
      setShowDuplicatesDialog(true);
      if (result?.total_duplicates > 0) {
        toast.warning(`Found ${result.total_duplicates} potential duplicate pair(s)`);
      } else {
        toast.success("No duplicate questions found!");
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to detect duplicates");
    } finally {
      setDetectingDuplicates(false);
    }
  };

  // ── Bulk edit handlers ──
  const toggleBulkSelect = (questionId: number) => {
    setBulkSelectedIds((prev) =>
      prev.includes(questionId)
        ? prev.filter((id) => id !== questionId)
        : [...prev, questionId]
    );
  };

  const toggleSelectAll = () => {
    if (bulkSelectedIds.length === sortedQuestions.length) {
      setBulkSelectedIds([]);
    } else {
      setBulkSelectedIds(sortedQuestions.map((eq) => eq.question_id || eq.question?.id || 0).filter(Boolean));
    }
  };

  const openBulkEditDialog = async () => {
    if (bulkSelectedIds.length === 0) { toast.error("Select questions first"); return; }
    setIsBulkEditOpen(true);
    try {
      const res: any = await departmentApi.getAll();
      const list = Array.isArray(res) ? res : res?.data || [];
      setDepartments(list);
    } catch {}
  };

  const bulkHandleDepartmentChange = async (deptId: string) => {
    setBulkEditForm((p) => ({ ...p, department_id: deptId, course_id: "", chapter_id: "", topic_id: "", sub_topic_id: "" }));
    setBulkHierarchyCourses([]);
    setBulkHierarchyChapters([]);
    setBulkHierarchySubtopics([]);
    setBulkTopicsList([]);
    if (!deptId) return;
    try {
      const res: any = await courseApi.getByDepartment(Number(deptId));
      setBulkHierarchyCourses(Array.isArray(res) ? res : res?.data || []);
    } catch {}
  };

  const bulkHandleCourseChange = async (courseId: string) => {
    setBulkEditForm((p) => ({ ...p, course_id: courseId, chapter_id: "", topic_id: "", sub_topic_id: "" }));
    setBulkHierarchyChapters([]);
    setBulkHierarchySubtopics([]);
    setBulkTopicsList([]);
    if (!courseId) return;
    try {
      const res: any = await chapterApi.getByCourse(Number(courseId));
      setBulkHierarchyChapters(Array.isArray(res) ? res : res?.data || []);
    } catch {}
  };

  const bulkHandleChapterChange = async (chapterId: string) => {
    setBulkEditForm((p) => ({ ...p, chapter_id: chapterId, topic_id: "", sub_topic_id: "" }));
    setBulkHierarchySubtopics([]);
    if (!chapterId) { setBulkTopicsList([]); return; }
    try {
      const res: any = await topicApi.getByChapter(Number(chapterId));
      setBulkTopicsList(Array.isArray(res) ? res : res?.data || []);
    } catch { setBulkTopicsList([]); }
  };

  const bulkHandleTopicChange = async (topicId: string) => {
    setBulkEditForm((p) => ({ ...p, topic_id: topicId, sub_topic_id: "" }));
    setBulkHierarchySubtopics([]);
    if (!topicId) return;
    try {
      const res: any = await subtopicApi.getByTopic(Number(topicId));
      setBulkHierarchySubtopics(Array.isArray(res) ? res : res?.data || []);
    } catch {}
  };

  const handleBulkSave = async () => {
    if (bulkSelectedIds.length === 0) return;
    // Build payload — only include fields user actually set
    const payload: Record<string, any> = {};
    if (bulkEditForm.course_id) payload.course_id = Number(bulkEditForm.course_id);
    if (bulkEditForm.chapter_id) payload.chapter_id = Number(bulkEditForm.chapter_id);
    if (bulkEditForm.topic_id) payload.topic_id = Number(bulkEditForm.topic_id);
    if (bulkEditForm.sub_topic_id) payload.sub_topic_id = Number(bulkEditForm.sub_topic_id);
    if (bulkEditForm.difficulty) payload.difficulty = bulkEditForm.difficulty;
    if (bulkEditForm.knowledge_domain) payload.knowledge_domain = bulkEditForm.knowledge_domain;
    if (bulkEditForm.bloom_level) payload.bloom_level = bulkEditForm.bloom_level;
    if (bulkEditForm.points) payload.points = Number(bulkEditForm.points);

    if (Object.keys(payload).length === 0) {
      toast.error("Set at least one field to update");
      return;
    }

    try {
      setBulkSaving(true);
      const result = await questionApi.bulkUpdateMetadata(bulkSelectedIds, payload);
      toast.success(result?.message || `${bulkSelectedIds.length} questions updated`);
      setIsBulkEditOpen(false);
      setBulkSelectedIds([]);
      setBulkEditForm({ department_id: "", course_id: "", chapter_id: "", topic_id: "", sub_topic_id: "", difficulty: "", knowledge_domain: "", bloom_level: "", points: "" });
      fetchData();
    } catch (err: any) {
      toast.error(err?.message || "Bulk update failed");
    } finally {
      setBulkSaving(false);
    }
  };

  // Loading / error render guards live at the BOTTOM of the hook section,
  // right before the JSX return — see the comment there before moving them.

  // Helper to safely render text
  const safeStr = (val: any) => (typeof val === 'string' ? val : val !== null && val !== undefined ? String(val) : "");

  // exam is null while loading or after a failed fetch (the render guards now
  // sit below the hooks), so every derivation here has to be null-safe.
  const questionsRaw = exam?.exam_questions || (exam as any)?.examQuestions || (exam as any)?.questions || [];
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
        order_number: q.pivot?.order_number ?? q.order_number ?? 0,
        points: q.pivot?.points ?? q.points ?? 0,
      }))
    : (questionsRaw as any[]).map((item: any) => {
        // Some API responses embed the question fields directly on the pivot item
        // instead of nesting them inside a `.question` property. Detect and fix that.
        let q = item.question;
        if (!q && item.question_text) {
          // question fields are flat on the item — lift them into .question
          const { id, question_id, order_number, points, exam_id: _eid, ...rest } = item;
          q = { id: question_id ?? id, ...rest };
        }
        // If question exists but options are at the top level (some APIs return this)
        if (q && (!Array.isArray(q.options) || q.options.length === 0) && Array.isArray(item.options) && item.options.length > 0) {
          q = { ...q, options: item.options };
        }
        return { ...item, question: q };
      }) as Array<ExamQuestionReference & { question: Question }>;

  // Sorting and Pagination logic
  const sortedQuestions = [...questions].sort((a, b) => (a.order_number || 0) - (b.order_number || 0));
  // Precompute a question-id → index map so the render loop is O(1) per question instead of O(n²) findIndex
  const questionIndexMap = new Map<number, number>();
  sortedQuestions.forEach((q, i) => {
    questionIndexMap.set(q.question_id || q.question?.id || 0, i + 1);
  });
  const totalPages = Math.ceil(sortedQuestions.length / itemsPerPage);
  const paginatedQuestions = sortedQuestions.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Resolved names for the metadata dialog (stored ids + loaded lists + embedded objects).
  const editingAny = editingQuestion as any;
  const topicOption = topicsList.find((t: any) => String(t.id) === String(editForm.topic_id));
  const subTopicOption = hierarchySubtopics.find((s: any) => String(s.id) === String(editForm.sub_topic_id));
  const metaName = {
    department:
      departments.find((d: any) => String(d.id) === String(editForm.department_id))?.name ||
      editingAny?.department?.name,
    course:
      hierarchyCourses.find((c: any) => String(c.id) === String(editForm.course_id))?.name ||
      editingAny?.course?.name,
    chapter:
      hierarchyChapters.find((ch: any) => String(ch.id) === String(editForm.chapter_id))?.name ||
      editingAny?.chapter?.name ||
      editingAny?.chapter?.title,
    topic:
      (topicOption ? (topicOption as any).topic_name || (topicOption as any).name : "") ||
      editingAny?.topic?.topic_name ||
      editingAny?.topic?.name,
    subTopic:
      (subTopicOption ? (subTopicOption as any).name || (subTopicOption as any).topic_name : "") ||
      editingAny?.sub_topic?.name ||
      editingAny?.sub_topic?.topic_name,
  };

  // Seed quality labels locally so "Missing Explanation" etc. render
  // immediately — the async AI readiness analysis (qualityAnalysisIds effect)
  // refines the same map afterward, and manual re-analysis still overrides.
  const localQualityMap = useMemo(() => {
    const map: Record<number, { is_complete: boolean; labels: { type: string; label: string }[] }> = {};
    for (const eq of sortedQuestions) {
      const qId = eq.question_id || eq.question?.id;
      const q = eq.question;
      if (!qId || !q) continue;
      const labels: { type: string; label: string }[] = [];
      const hasCorrectAnswer = checkHasCorrectAnswer(q);
      const hasExplanation = !!q.explanation && String(q.explanation).trim().length > 0;
      if (!hasCorrectAnswer) labels.push({ type: "missing_correct_answer", label: "Missing Answer" });
      if (!hasExplanation) labels.push({ type: "missing_explanation", label: "Missing Explanation" });
      map[qId] = { is_complete: labels.length === 0, labels };
    }
    return map;
  }, [sortedQuestions]);

  // Effective quality view: local seed as base, async AI-readiness results
  // override per question once they arrive (richer label set).
  const effectiveQualityMap = useMemo(
    () => ({ ...localQualityMap, ...(qualityMap as Record<number, { is_complete: boolean; labels: { type: string; label: string }[] }> | {} as Record<number, never>) }),
    [localQualityMap, qualityMap]
  );

  // ── Render guards ──────────────────────────────────────────────────────────────────────
  // These MUST stay below every hook in this component. They used to sit above
  // the two useMemo()s above, so the first render (loading=true) returned early
  // with N hooks and the very next render ran N+2 — React threw #310 ("Rendered
  // more hooks than during the previous render") and the route error boundary
  // replaced the whole page with "Something Went Wrong".

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[#594fb6]" />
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
          <h3 className="font-display text-lg font-semibold text-[#1B1A22]">Error loading exam</h3>
          <p className="text-[#6E6D78]">{error || "Exam not found"}</p>
        </div>
        <Button onClick={() => router.back()} variant="outline" className="bg-white">Go back</Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-4 border-b border-[#E0E1DA] pb-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <Button variant="outline" size="icon" onClick={() => router.back()} className="mt-0.5 shrink-0 bg-white">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div>
              <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#D99A1E]">Exam questions</p>
              <h1 className="mt-1 font-display text-[26px] font-semibold leading-tight tracking-[-0.025em] text-[#1B1A22]">{typeof exam.exam_title === 'string' ? exam.exam_title : String(exam.exam_title || "")}</h1>
              <p className="mt-1.5 text-sm text-[#6E6D78]">Manage the questions in this exam</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="outline" onClick={() => router.push(`/admin/exams/${examId}/questions/upload`)} className="bg-white">
              <FileQuestion className="mr-2 h-4 w-4" />
              Upload Excel
            </Button>
            <Button variant="outline" onClick={handleOpenTopicSelector} className="bg-white">
              <FolderOpen className="mr-2 h-4 w-4" />
              Add by topic
            </Button>
            <Button onClick={() => router.push(`/admin/exams/${examId}/questions/create`)}>
              <Plus className="mr-2 h-4 w-4" />
              Add question
            </Button>
            <Badge variant="outline" className="capitalize">{typeof exam.exam_mode?.name === 'string' ? exam.exam_mode.name : (exam.exam_mode?.name ? String(exam.exam_mode.name) : "Exam")}</Badge>
            <Badge variant="secondary">{questions.length} questions</Badge>
          </div>
        </div>

        {/* AI Tools Row */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={handleVisualizeAll}
            disabled={visualizingAll || questions.length === 0}
            className="h-8 bg-white text-[#594fb6] hover:bg-[#F4F2FC]"
          >
            {visualizingAll ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="mr-1.5 h-3.5 w-3.5" />
            )}
            Visualize all
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={analyzeAllQuestions}
            disabled={analyzingQuality || questions.length === 0}
            className="h-8 bg-white text-[#4B4A56] hover:bg-[#FAFAF8]"
          >
            {analyzingQuality ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            )}
            Analyze quality
          </Button>
          {Object.keys(effectiveQualityMap).length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleFillAllMissing}
                disabled={fillingMissing || Object.values(effectiveQualityMap).every((q) => q.is_complete)}
                className="h-8 bg-white text-[#1F6F54] hover:bg-[#EEF6F2]"
              >
                {fillingMissing ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                )}
                Fill all missing ({Object.values(effectiveQualityMap).filter((q) => !q.is_complete).length})
              </Button>
            )}
          {/* Inherit curriculum from exam */}
          {exam?.course_id && sortedQuestions.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                try {
                  const result = await examApi.inheritCurriculum(examId);
                  if (result?.updated_count > 0) {
                    toast.success(result.message);
                    fetchData();
                  } else {
                    toast.info("All questions already have curriculum assigned");
                  }
                } catch (err: any) {
                  toast.error(err?.message || "Failed to inherit curriculum");
                }
              }}
              className="h-8 bg-white text-[#4B4A56] hover:bg-[#FAFAF8]"
            >
              <FolderOpen className="mr-1.5 h-3.5 w-3.5" />
              Inherit course to questions
            </Button>
          )}
          {/* Detect duplicates */}
          {sortedQuestions.length > 1 && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleDetectDuplicates}
              disabled={detectingDuplicates}
              className="h-8 bg-white text-[#C2543C] hover:bg-[#FBF1EE]"
            >
              {detectingDuplicates ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <AlertCircle className="mr-1.5 h-3.5 w-3.5" />
              )}
              Detect duplicates
            </Button>
          )}
          {/* Bulk select & edit */}
          {sortedQuestions.length > 0 && (
            <>
              <div className="h-5 w-px bg-stone-200" />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  className={cn(
                    "h-8 rounded-md border px-2.5 text-xs font-medium transition-colors",
                    bulkSelectedIds.length === sortedQuestions.length && bulkSelectedIds.length > 0
                      ? "border-[#594fb6] bg-[#594fb6] text-white"
                      : "border-stone-200 bg-white text-[#57534E] hover:bg-stone-100/60"
                  )}
                >
                  {bulkSelectedIds.length > 0 ? `${bulkSelectedIds.length}/${sortedQuestions.length}` : "Select all"}
                </button>
                {bulkSelectedIds.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={openBulkEditDialog}
                    className="h-8 bg-white text-[#A9781A] hover:bg-[#FBF6EA]"
                  >
                    <Pencil className="mr-1.5 h-3.5 w-3.5" />
                    Bulk edit ({bulkSelectedIds.length})
                  </Button>
                )}
              </div>
            </>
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
                      <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-[#6E6D78]">
                        {group.type.replace(/_/g, ' ')}
                      </span>
                      <div className="h-px flex-1 bg-[#E0E1DA]" />
                      <span className="font-mono text-[10.5px] text-[#9A99A3]">{group.items.length} question{group.items.length !== 1 ? 's' : ''}</span>
                    </div>

                  </div>
                  
                  {group.type === 'matching' ? (
                    <div className="cms-panel grid grid-cols-1 gap-4 p-4 lg:grid-cols-2">
                      <div className="space-y-3">
                        <h4 className="border-b border-[#ECEDE7] pb-2 font-display text-sm font-semibold text-[#1B1A22]">Column A (items)</h4>
                        {group.items.map((eq, idx) => {
                          const question = eq.question;
                          if (!question) return null;
                          const qId = eq.question_id || question.id || 0;
                          const isDeleting = deletingId === eq.id;
                          const globalIndex = questionIndexMap.get(eq.question_id || question.id || 0) ?? 0;
                          const correctOption = question.options?.find((o, optIdx) => isOptionCorrect(o, optIdx, question));

                          return (
                            <div key={eq.id} className={cn("flex flex-col gap-2 p-3 rounded-lg border border-stone-200/70 bg-stone-100/60 transition-colors hover:border-stone-300", isDeleting && "opacity-50 pointer-events-none")}>
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex items-start gap-2 flex-1">
                                  <button type="button" onClick={() => toggleBulkSelect(qId)} className={cn("flex h-4 w-4 items-center justify-center rounded border shrink-0 mt-0.5 transition-colors", bulkSelectedIds.includes(qId) ? "border-[#594fb6] bg-[#594fb6]" : "border-stone-300 hover:border-[#594fb6]")}>
                                    {bulkSelectedIds.includes(qId) && <Check className="h-2.5 w-2.5 text-white" />}
                                  </button>
                                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-stone-200 text-[#44403C] text-[10px] font-bold shrink-0 mt-0.5">{globalIndex}</span>
                                  <p className="text-sm text-census-ink"><MathText>{question.question_text}</MathText></p>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  {effectiveQualityMap[qId] && !effectiveQualityMap[qId].is_complete && (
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
                                  <CheckCircle2 className="h-3 w-3" /> Answer: <MathText>{correctOption.option_text}</MathText>
                                </div>
                              )}
                               {/* Quality labels for matching */}
                               {effectiveQualityMap[qId] && !effectiveQualityMap[qId].is_complete && (
                                 <div className="ml-7 flex flex-wrap items-center gap-1 mt-1">
                                   {effectiveQualityMap[qId].labels.map((label) => (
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
                                  {(question as any).course && (
                                    <Badge variant="outline" className="text-[10px] py-0 h-4 font-medium text-teal-600 bg-teal-50 border-teal-200">
                                      <FolderOpen className="h-2 w-2 mr-0.5" />{safeStr((question as any).course.name)}
                                    </Badge>
                                  )}
                                  {(question as any).course?.departments?.[0] && (
                                    <Badge variant="outline" className="text-[10px] py-0 h-4 font-medium text-cyan-600 bg-cyan-50 border-cyan-200">
                                      {safeStr((question as any).course.departments[0].name)}
                                    </Badge>
                                  )}
                                  {(question as any).knowledge_domain && (
                                    <Badge variant="outline" className="text-[10px] py-0 h-4 font-medium text-indigo-600 bg-indigo-50 border-indigo-200">
                                      <Network className="h-2 w-2 mr-0.5" />{safeStr((question as any).knowledge_domain)}
                                    </Badge>
                                  )}
                                  {(question as any).bloom_level && (
                                    <Badge variant="outline" className="text-[10px] py-0 h-4 font-medium text-violet-600 bg-violet-50 border-violet-200">
                                      <Brain className="h-2 w-2 mr-0.5" />{safeStr((question as any).bloom_level)}
                                    </Badge>
                                  )}
                                  {(question as any).sub_topic && (
                                    <Badge variant="outline" className="text-[10px] py-0 h-4 font-medium text-purple-600 bg-purple-50 border-purple-200">
                                      {safeStr((question as any).sub_topic.name || (question as any).sub_topic.topic_name)}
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
                        <h4 className="border-b border-[#ECEDE7] pb-2 font-display text-sm font-semibold text-[#1B1A22]">Column B (options)</h4>
                        <div className="space-y-2">
                          {Array.from(new Map(group.items.flatMap(eq => eq.question?.options || []).map(opt => [opt.option_text, opt])).values()).map((opt: any, optIdx: number) => (
                              <div key={optIdx} className="flex items-start justify-between gap-2.5 p-2.5 rounded-lg border border-stone-200/70 bg-white shadow-sm hover:border-stone-300 transition-colors">
                                <div className="flex items-start gap-2.5">
                                  <span className="flex h-5 w-5 items-center justify-center shrink-0 rounded text-[11px] font-bold bg-stone-200/60 text-[#57534E]">{String.fromCharCode(65 + optIdx)}</span>
                                  <span className="text-sm text-[#44403C]"><MathText>{opt.option_text}</MathText></span>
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
                        const globalIndex = questionIndexMap.get(eq.question_id || question.id || 0) ?? 0;
                        return (
                          <div key={eq.id} className={cn("rounded-xl border border-stone-200 bg-white shadow-sm transition-all hover:shadow-md", isDeleting && "opacity-50 pointer-events-none")}>
                            <div className="flex items-start justify-between gap-4 p-4 pb-3">
                              <div className="flex items-start gap-3 flex-1 min-w-0">
                                <button type="button" onClick={() => toggleBulkSelect(qId)} className={cn("flex h-5 w-5 items-center justify-center rounded border shrink-0 mt-1.5 transition-colors", bulkSelectedIds.includes(qId) ? "border-[#594fb6] bg-[#594fb6]" : "border-stone-300 hover:border-[#594fb6]")}>
                                  {bulkSelectedIds.includes(qId) && <Check className="h-3 w-3 text-white" />}
                                </button>
                                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white text-sm font-bold flex-shrink-0 mt-0.5">{globalIndex}</span>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-semibold text-census-ink leading-relaxed"><MathText>{question.question_text}</MathText></p>
                                  <div className="flex flex-wrap items-center gap-2 mt-1.5">
                                    {question.topic && (<span className="inline-flex items-center gap-1 text-xs text-[#78716C]"><BookOpen className="h-3 w-3" />{question.topic.topic_name}</span>)}
                                    {(question as any).course && (
                                      <Badge variant="outline" className="text-[10px] py-0 h-5 font-medium text-teal-600 bg-teal-50 border-teal-200">
                                        <FolderOpen className="h-2.5 w-2.5 mr-0.5" />{safeStr((question as any).course.name)}
                                      </Badge>
                                    )}
                                    {(question as any).course?.departments?.[0] && (
                                      <Badge variant="outline" className="text-[10px] py-0 h-5 font-medium text-cyan-600 bg-cyan-50 border-cyan-200">
                                        {safeStr((question as any).course.departments[0].name)}
                                      </Badge>
                                    )}
                                    <Badge variant="outline" className="text-[10px] capitalize py-0 h-5">{safeStr((question.question_type || "").replace("_", " "))}</Badge>
                                    {diffConfig && (<Badge variant="outline" className={cn("text-[10px] capitalize py-0 h-5", diffConfig.color)}><BarChart3 className="h-2.5 w-2.5 mr-0.5" />{diffConfig.label}{correctRate !== null && <span className="ml-0.5 opacity-70">({correctRate}%)</span>}</Badge>)}

                                    {/* Quality labels */}
                                    {effectiveQualityMap[qId] && !effectiveQualityMap[qId].is_complete && (
                                      <div className="flex flex-wrap items-center gap-1 ml-1">
                                        {effectiveQualityMap[qId].labels.map((label) => (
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
                                    {effectiveQualityMap[qId] && effectiveQualityMap[qId].is_complete && (
                                      <Badge variant="outline" className="text-[10px] py-0 h-4 font-medium text-emerald-600 bg-emerald-50 border-emerald-200">
                                        <CheckCircle2 className="h-2.5 w-2.5 mr-0.5" /> Complete
                                      </Badge>
                                    )}
                                      {(question as any).knowledge_domain && (
                                        <Badge variant="outline" className="text-[10px] py-0 h-5 font-medium text-indigo-600 bg-indigo-50 border-indigo-200">
                                          <Network className="h-2.5 w-2.5 mr-0.5" />{safeStr((question as any).knowledge_domain)}
                                        </Badge>
                                      )}
                                      {(question as any).bloom_level && (
                                        <Badge variant="outline" className="text-[10px] py-0 h-5 font-medium text-violet-600 bg-violet-50 border-violet-200">
                                          <Brain className="h-2.5 w-2.5 mr-0.5" />{safeStr((question as any).bloom_level)}
                                        </Badge>
                                      )}
                                      {(question as any).sub_topic && (
                                        <Badge variant="outline" className="text-[10px] py-0 h-5 font-medium text-purple-600 bg-purple-50 border-purple-200">
                                          {safeStr((question as any).sub_topic.name || (question as any).sub_topic.topic_name)}
                                        </Badge>
                                      )}
                                    {question.points != null && question.points > 0 && (
                                      <Badge variant="outline" className="text-[10px] py-0 h-5 font-medium text-[#57534E] bg-stone-100/60 border-stone-200">
                                        {question.points} pts
                                      </Badge>
                                    )}
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-1 flex-shrink-0">
                                {effectiveQualityMap[qId] && !effectiveQualityMap[qId].is_complete && (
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
                            {question.question_image && (<div className="px-4 pb-2"><div className="relative aspect-video w-full max-w-[280px] overflow-hidden rounded-md border border-stone-200"><img src={question.question_image} alt="Question" className="h-full w-full object-contain" /></div></div>)}
                            {question.options && question.options.length > 0 && (
                              <div className="px-4 pb-3"><div className="space-y-1.5">
                                {question.options.map((opt: QuestionOption, optIdx: number) => {
                                  const correct = isOptionCorrect(opt, optIdx, question);
                                  return (
                                    <div key={opt.id} className={cn("flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm", correct ? "bg-green-50 border border-green-200" : "bg-stone-100/60 border border-transparent")}>
                                      {correct ? <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" /> : <span className="flex h-4 w-4 items-center justify-center shrink-0 rounded-full border border-stone-300 text-[10px] font-medium text-[#A8A29E]">{String.fromCharCode(65 + optIdx)}</span>}
                                      <span className={cn(correct ? "text-green-800 font-medium" : "text-[#57534E]")}><MathText>{opt.option_text}</MathText></span>
                                      {correct && <span className="ml-auto text-[10px] font-semibold uppercase tracking-wider text-green-600">&#10003; Correct</span>}
                                    </div>
                                  );
                                })}
                              </div></div>
                            )}
                            {question.answer && (!question.options || question.options.length === 0 || !question.options.some((o, optIdx) => isOptionCorrect(o, optIdx, question))) && (
                              <div className="px-4 pb-3">
                                <div className="flex items-center gap-2 rounded-lg bg-green-50 border border-green-200 px-3 py-2 text-sm">
                                  <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" />
                                  <span className="text-green-800 font-medium">Answer Key: {question.answer}</span>
                                </div>
                              </div>
                            )}
                            {question.explanation && (<div className="px-4 pb-3"><div className="flex gap-2 rounded-lg bg-blue-50/60 border border-blue-100 px-3 py-2 text-sm text-[#57534E]"><HelpCircle className="h-4 w-4 shrink-0 text-blue-400 mt-0.5" /><span>{question.explanation}</span></div></div>)}
                            <div className="px-4 pb-3">
                              <VisualizationPanel
                                questionId={qId}
                                compact={false}
                              />
                            </div>
                            {a && a.total_attempts > 0 && (<div className="px-4 pb-3"><div className="flex items-center gap-3 text-[11px] text-[#A8A29E]"><Users className="h-3 w-3" /><span>{a.total_attempts} attempts</span><span>&#8226;</span><span className="text-green-600">{a.correct_answers} correct</span><span>&#8226;</span><span className="text-red-500">{a.wrong_answers} wrong</span>{a.skipped_answers > 0 && (<><span>&#8226;</span><span>{a.skipped_answers} skipped</span></>)}<div className="flex-1 h-1.5 rounded-full bg-stone-200/60 overflow-hidden flex ml-1"><div className="h-full bg-green-500" style={{ width: `${(a.correct_answers / a.total_attempts) * 100}%` }} /><div className="h-full bg-red-400" style={{ width: `${(a.wrong_answers / a.total_attempts) * 100}%` }} /><div className="h-full bg-stone-300" style={{ width: `${(a.skipped_answers / a.total_attempts) * 100}%` }} /></div></div></div>)}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ));
            })()}
            {totalPages > 1 && (
              <div className="flex items-center justify-between rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
                <div className="text-sm text-[#78716C] font-medium">Showing <span className="text-census-ink">{(currentPage - 1) * itemsPerPage + 1}</span> to <span className="text-census-ink">{Math.min(currentPage * itemsPerPage, sortedQuestions.length)}</span> of <span className="text-census-ink">{sortedQuestions.length}</span> questions</div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => handlePageChange(currentPage - 1)} disabled={currentPage === 1} className="h-9 px-3"><ChevronLeft className="h-4 w-4 mr-1" />Previous</Button>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let pageNum = currentPage;
                      if (currentPage <= 3) pageNum = i + 1;
                      else if (currentPage >= totalPages - 2) pageNum = totalPages - 4 + i;
                      else pageNum = currentPage - 2 + i;
                      if (pageNum < 1 || pageNum > totalPages) return null;
                      return (<Button key={pageNum} variant={currentPage === pageNum ? "default" : "outline"} size="sm" onClick={() => handlePageChange(pageNum)} className={cn("h-9 w-9 p-0 font-medium", currentPage === pageNum ? "bg-primary text-white" : "text-[#57534E] hover:text-primary hover:border-primary")}>{pageNum}</Button>);
                    })}
                    {totalPages > 5 && currentPage < totalPages - 2 && <span className="px-1 text-[#A8A29E] text-sm">...</span>}
                  </div>
                  <Button variant="outline" size="sm" onClick={() => handlePageChange(currentPage + 1)} disabled={currentPage === totalPages} className="h-9 px-3">Next<ChevronRight className="h-4 w-4 ml-1" /></Button>
                </div>
              </div>
            )}
          </>
        ) : (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-10">
              <FileQuestion className="h-10 w-10 text-[#D6D3D1] mb-4" />
              <p className="text-[#78716C] mb-4">No questions found for this exam.</p>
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
              <label className="text-sm font-medium text-[#44403C] mb-2 block">Select Topic</label>
              <select
                className="flex h-10 w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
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
                <span className="ml-2 text-[#78716C]">Loading questions...</span>
              </div>
            ) : topicQuestions.length > 0 ? (
              <div className="space-y-2">
                <div className="text-sm text-[#78716C] mb-2">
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
                        : "border-stone-200 hover:border-stone-300 hover:bg-stone-100/60"
                    )}
                  >
                    <div className={cn(
                      "h-5 w-5 rounded border flex items-center justify-center flex-shrink-0 mt-0.5",
                      selectedQuestionIds.includes(q.id)
                        ? "bg-[#594fb6] border-[#594fb6]"
                        : "border-stone-300"
                    )}>
                      {selectedQuestionIds.includes(q.id) && (
                        <Check className="h-3.5 w-3.5 text-white" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-census-ink line-clamp-2">
                        <MathText>{q.question_text}</MathText>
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
              <div className="text-center py-8 text-[#78716C]">
                No questions found for this topic
              </div>
            ) : (
              <div className="text-center py-8 text-[#78716C]">
                Please select a topic to view questions
              </div>
            )}
          </div>

          <DialogFooter className="flex-row justify-between items-center">
            <div className="text-sm text-[#78716C]">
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
            <div className="rounded-lg bg-stone-100/60 p-3 border border-stone-200/70">
              <p className="text-sm font-medium text-[#44403C] line-clamp-2">
                {selectedShuffleQuestion?.text}
              </p>
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <label className="text-sm font-medium text-[#44403C]">Shuffle Options</label>
                <p className="text-xs text-[#78716C]">Randomize the order of choices</p>
              </div>
              <input
                type="checkbox"
                className="h-5 w-5 rounded border-stone-300 text-primary focus:ring-primary"
                checked={shuffleRule.shuffle_options}
                onChange={(e) => setShuffleRule({ ...shuffleRule, shuffle_options: e.target.checked })}
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-[#44403C]">Shuffle Strategy</label>
              <select
                className="flex h-10 w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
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
              <label className="text-sm font-medium text-[#44403C]">Admin Notes</label>
              <textarea
                className="flex min-h-[80px] w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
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
                <span className="font-medium text-[#44403C]">Progress</span>
                <span className="text-[#78716C]">
                  {fillProgress.current} / {fillProgress.total}
                </span>
              </div>
              <div className="h-2 rounded-full bg-stone-200/60 overflow-hidden">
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
              <div className="rounded-lg bg-stone-100/60 border border-stone-200 p-3 text-center">
                <p className="text-2xl font-bold text-[#44403C]">{fillProgress.total - fillProgress.current}</p>
                <p className="text-xs text-[#57534E] font-medium">Remaining</p>
              </div>
            </div>

            {fillingMissing && (
              <div className="flex items-center gap-2 text-sm text-[#78716C]">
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
      <Dialog open={editDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setEditDialogOpen(false);
          // Invalidate any in-flight chain resolution so it can't write into
          // the closed dialog.
          resolvedQuestionRef.current = null;
        }
      }}>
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
                <span className="ml-2 text-sm text-[#78716C]">Loading question data...</span>
              </div>
            ) : (<>
            {/* Current question details (read-only) */}
            <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 space-y-2 text-sm">
              <p className="text-xs font-bold text-[#78716C] uppercase tracking-widest">
                Question Details
              </p>
              <div className="whitespace-pre-wrap break-words text-[#44403C]">
                {safeStr(editingAny?.question_text) || "—"}
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                <div className="flex gap-1"><dt className="text-[#A8A29E]">ID:</dt><dd className="font-medium text-[#57534E]">{safeStr(editingAny?.id) || "—"}</dd></div>
                <div className="flex gap-1"><dt className="text-[#A8A29E]">Status:</dt><dd className="font-medium text-[#57534E]">{editingAny?.approved ? "Approved" : "Pending"}</dd></div>
                <div className="flex gap-1"><dt className="text-[#A8A29E]">Question type:</dt><dd className="font-medium text-[#57534E]">{safeStr(editForm.question_type) || "—"}</dd></div>
                <div className="flex gap-1"><dt className="text-[#A8A29E]">Difficulty:</dt><dd className="font-medium text-[#57534E]">{safeStr(editForm.difficulty) || "—"}</dd></div>
                <div className="flex gap-1"><dt className="text-[#A8A29E]">Knowledge domain:</dt><dd className="font-medium text-[#57534E]">{safeStr(editForm.knowledge_domain) || "—"}</dd></div>
                <div className="flex gap-1"><dt className="text-[#A8A29E]">Bloom's level:</dt><dd className="font-medium text-[#57534E]">{safeStr(editForm.bloom_level) || "—"}</dd></div>
                <div className="flex gap-1"><dt className="text-[#A8A29E]">Points:</dt><dd className="font-medium text-[#57534E]">{safeStr(editForm.points) || "—"}</dd></div>
                <div className="flex gap-1"><dt className="text-[#A8A29E]">Department:</dt><dd className="font-medium text-[#57534E]">{metaName.department || "—"}</dd></div>
                <div className="flex gap-1"><dt className="text-[#A8A29E]">Course:</dt><dd className="font-medium text-[#57534E]">{metaName.course || "—"}</dd></div>
                <div className="flex gap-1"><dt className="text-[#A8A29E]">Chapter:</dt><dd className="font-medium text-[#57534E]">{metaName.chapter || "—"}</dd></div>
                <div className="flex gap-1"><dt className="text-[#A8A29E]">Topic:</dt><dd className="font-medium text-[#57534E]">{metaName.topic || "—"}</dd></div>
                <div className="flex gap-1"><dt className="text-[#A8A29E]">Sub-topic:</dt><dd className="font-medium text-[#57534E]">{metaName.subTopic || "—"}</dd></div>
              </dl>
              <div className="text-xs"><span className="text-[#A8A29E]">Correct answer / key: </span><span className="font-medium text-[#57534E]">{safeStr(editForm.answer) || "—"}</span></div>
              <div className="text-xs"><span className="text-[#A8A29E]">Explanation: </span><span className="whitespace-pre-wrap text-[#57534E]">{safeStr(editForm.explanation) || "—"}</span></div>
              {Array.isArray(editingAny?.options) && editingAny.options.length > 0 && (
                <div className="text-xs space-y-0.5">
                  <span className="text-[#A8A29E]">Options ({editingAny.options.length}):</span>
                  {editingAny.options.map((opt: any, idx: number) => {
                    const correct = isOptionCorrect(opt, idx, editingQuestion);
                    return (
                      <div key={opt.id ?? idx} className={cn("pl-2", correct && "font-medium text-green-700")}>
                        {String.fromCharCode(65 + idx)}. {safeStr(opt.option_text || opt.optionText)}
                        {correct ? " ✓" : ""}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Question Type */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#44403C]">Question Type</label>
              <select
                className="flex h-10 w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm"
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

            {/* Difficulty — auto-calculated from student performance */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#44403C]">Difficulty</label>
              {(() => {
                const qId = editingQuestion?.id;
                const a = qId ? analytics[qId] : undefined;
                const calc = calculateDifficultyFromAnalytics(a);
                if (!calc && a && a.total_attempts === 0) {
                  return (
                    <p className="mb-2 rounded-lg border border-stone-200 bg-stone-100/60 p-3 text-[11px] text-[#78716C]">
                      No student attempts yet — difficulty will be calculated once students answer.
                    </p>
                  );
                }
                if (!calc) return null;
                return (
                  <div className="mb-2 rounded-lg border border-violet-200 bg-violet-50/60 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-violet-700">
                          Calculated from student results
                        </p>
                        <p className="text-[11px] text-violet-500 mt-0.5">
                          {a!.total_attempts} attempts · {a!.correct_answers} correct ({calc.percent}%) →{" "}
                          <span className="font-bold text-violet-700">{calc.label}</span>
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 px-2.5 text-[11px] border-violet-300 text-violet-700 hover:bg-violet-100"
                        onClick={() => setEditForm({ ...editForm, difficulty: calc.difficulty })}
                      >
                        Apply
                      </Button>
                    </div>
                    <p className="text-[10px] text-[#A8A29E] mt-1.5">
                      Fewer correct answers → harder question. Applied as:{" "}
                      <span className="font-semibold text-[#78716C]">{calc.difficulty}</span>
                    </p>
                  </div>
                );
              })()}
              <select
                className="flex h-10 w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm"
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
                <label className="text-sm font-medium text-[#44403C]">Knowledge Domain</label>
                <select
                  className="flex h-10 w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm"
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
                <label className="text-sm font-medium text-[#44403C]">Bloom's Level</label>
                <select
                  className="flex h-10 w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm"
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

            {/* Curriculum placement: Department → Course → Chapter → Topic → Subtopic */}
            <div className="rounded-xl border border-stone-200 bg-stone-100/60/60 p-3 space-y-3">
              <p className="text-xs font-bold text-[#78716C] uppercase tracking-widest flex items-center gap-1.5">
                <FolderOpen className="h-3.5 w-3.5" /> Curriculum Placement
              </p>

              {/* Department */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-[#44403C]">Department</label>
                <select
                  className="flex h-10 w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm"
                  value={editForm.department_id || ""}
                  onChange={(e) => handleDepartmentChange(e.target.value)}
                >
                  <option value="">Select department...</option>
                  {departments.map((d: any) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>

              {/* Course */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-[#44403C]">Course</label>
                <select
                  className="flex h-10 w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm disabled:opacity-60 disabled:cursor-not-allowed"
                  value={editForm.course_id || ""}
                  onChange={(e) => handleCourseChange(e.target.value)}
                  disabled={!editForm.department_id}
                >
                  <option value="">{editForm.department_id ? "Select course..." : "Select a department first"}</option>
                  {hierarchyCourses.map((c: any) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              {/* Chapter */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-[#44403C]">Chapter</label>
                <select
                  className="flex h-10 w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm disabled:opacity-60 disabled:cursor-not-allowed"
                  value={editForm.chapter_id || ""}
                  onChange={(e) => handleChapterChange(e.target.value)}
                  disabled={!editForm.course_id}
                >
                  <option value="">{editForm.course_id ? "Select chapter..." : "Select a course first"}</option>
                  {hierarchyChapters.map((ch: any) => (
                    <option key={ch.id} value={ch.id}>{ch.name}</option>
                  ))}
                </select>
              </div>

              {/* Topic */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-[#44403C]">Topic</label>
                <select
                  className="flex h-10 w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm disabled:opacity-60 disabled:cursor-not-allowed"
                  value={editForm.topic_id || ""}
                  onChange={(e) => handleMetadataTopicChange(e.target.value)}
                  disabled={!editForm.chapter_id && topicsList.length === 0}
                >
                  <option value="">
                    {editForm.chapter_id
                      ? topicsList.length === 0
                        ? "No topics for this chapter"
                        : "Select topic..."
                      : topicsList.length > 0
                        ? "Select topic... (all)"
                        : "Select a chapter first"}
                  </option>
                  {topicsList.map((t) => (
                    <option key={t.id} value={t.id}>{t.topic_name || t.name}</option>
                  ))}
                </select>
              </div>

              {/* Sub-topic */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-[#44403C]">Sub-topic</label>
                <select
                  className="flex h-10 w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm disabled:opacity-60 disabled:cursor-not-allowed"
                  value={editForm.sub_topic_id || ""}
                  onChange={(e) => handleMetadataSubTopicChange(e.target.value)}
                  disabled={!editForm.topic_id}
                >
                  <option value="">{editForm.topic_id ? "Select sub-topic..." : "Select a topic first"}</option>
                  {hierarchySubtopics.map((s: any) => (
                    <option key={s.id} value={s.id}>{s.name || s.topic_name || `Sub-topic #${s.id}`}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* AI Auto-Fill Button */}
            {editingQuestion && (
              <div className="rounded-lg border border-violet-200 bg-violet-50/60 p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-violet-500" />
                    <span className="text-sm font-medium text-violet-700">AI Auto-Fill</span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-3 text-xs border-violet-300 text-violet-700 hover:bg-violet-100"
                    disabled={fillingQuestionId === editingQuestion.id}
                    onClick={async () => {
                      if (!editingQuestion) return;
                      setFillingQuestionId(editingQuestion.id);
                      try {
                        // Determine what's missing
                        const missing: string[] = [];
                        if (!editForm.difficulty) missing.push('difficulty');
                        if (!editForm.knowledge_domain && !(editingQuestion as any).domain) missing.push('domain');
                        if (!editForm.bloom_level) missing.push('bloom_level');
                        if (!editForm.explanation) missing.push('explanation');
                        if (!editForm.answer) missing.push('correct_answer');

                        if (missing.length === 0) {
                          toast.info('All fields already filled.');
                          setFillingQuestionId(null);
                          return;
                        }

                        toast.info(`AI is filling ${missing.length} field(s)...`);
                        const result = await aiContentReadinessApi.aiImprove(editingQuestion.id, missing);

                        if (result?.suggestions) {
                          for (const suggestion of result.suggestions) {
                            if (suggestion?.id) {
                              await aiContentReadinessApi.approveSuggestion(suggestion.id, true);
                            }
                          }
                        }

                        // Re-fetch the question to get updated values
                        const updated = await questionApi.getById(editingQuestion.id);
                        if (updated) {
                          setEditForm((prev) => ({
                            ...prev,
                            difficulty: (updated as any).difficulty || prev.difficulty,
                            knowledge_domain: (updated as any).domain || prev.knowledge_domain,
                            bloom_level: (updated as any).bloom_level || prev.bloom_level,
                            explanation: updated.explanation || prev.explanation,
                            answer: updated.answer || prev.answer,
                          }));
                        }

                        toast.success('AI filled missing fields');
                      } catch (err: any) {
                        toast.error(err?.message || 'AI fill failed');
                      } finally {
                        setFillingQuestionId(null);
                      }
                    }}
                  >
                    {fillingQuestionId === editingQuestion.id ? (
                      <><Loader2 className="mr-1 h-3 w-3 animate-spin" />Filling...</>
                    ) : (
                      <><Sparkles className="mr-1 h-3 w-3" />Fill Missing</>
                    )}
                  </Button>
                </div>
                <p className="text-[11px] text-violet-500 mt-1">
                  Auto-generate difficulty, domain, Bloom's level, explanation, and correct answer using AI.
                </p>
              </div>
            )}

            {/* Points */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#44403C]">Points</label>
              <input
                type="number"
                className="flex h-10 w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm"
                placeholder="e.g. 5"
                value={editForm.points || ""}
                onChange={(e) => setEditForm({ ...editForm, points: e.target.value })}
              />
            </div>

            {/* Answer */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#44403C]">Correct Answer / Key</label>
              <input
                type="text"
                className="flex h-10 w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm"
                placeholder="Correct answer text"
                value={editForm.answer || ""}
                onChange={(e) => setEditForm({ ...editForm, answer: e.target.value })}
              />
            </div>

            {/* Explanation */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#44403C]">Explanation</label>
              <textarea
                className="flex min-h-[80px] w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm"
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

      {/* Bulk Edit Metadata Dialog */}
      <Dialog open={isBulkEditOpen} onOpenChange={(open) => {
        if (!open) {
          setIsBulkEditOpen(false);
          setBulkHierarchyCourses([]);
          setBulkHierarchyChapters([]);
          setBulkHierarchySubtopics([]);
          setBulkTopicsList([]);
        }
      }}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="h-5 w-5 text-orange-500" />
              Bulk Edit Metadata
            </DialogTitle>
            <DialogDescription>
              Update metadata fields for {bulkSelectedIds.length} selected question(s). Only fields you set will be updated.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Question Type */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#44403C]">Difficulty</label>
              <select className="flex h-10 w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm" value={bulkEditForm.difficulty || ""} onChange={(e) => setBulkEditForm((p) => ({ ...p, difficulty: e.target.value }))}>
                <option value="">Don't change</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
n            {/* Knowledge Domain + Bloom Level */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-[#44403C]">Knowledge Domain</label>
                <select className="flex h-10 w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm" value={bulkEditForm.knowledge_domain || ""} onChange={(e) => setBulkEditForm((p) => ({ ...p, knowledge_domain: e.target.value }))}>
                  <option value="">Don't change</option>
                  {KNOWLEDGE_DOMAINS.map((d) => (<option key={d.value} value={d.value}>{d.label}</option>))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-[#44403C]">Bloom's Level</label>
                <select className="flex h-10 w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm" value={bulkEditForm.bloom_level || ""} onChange={(e) => setBulkEditForm((p) => ({ ...p, bloom_level: e.target.value }))}>
                  <option value="">Don't change</option>
                  {BLOOM_LEVELS.map((b) => (<option key={b.value} value={b.value}>{b.label}</option>))}
                </select>
              </div>
            </div>

            {/* Curriculum placement */}
            <div className="rounded-xl border border-stone-200 bg-stone-100/60/60 p-3 space-y-3">
              <p className="text-xs font-bold text-[#78716C] uppercase tracking-widest flex items-center gap-1.5">
                <FolderOpen className="h-3.5 w-3.5" /> Curriculum Placement
              </p>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-[#44403C]">Department</label>
                <select className="flex h-10 w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm" value={bulkEditForm.department_id || ""} onChange={(e) => bulkHandleDepartmentChange(e.target.value)}>
                  <option value="">Don't change</option>
                  {departments.map((d: any) => (<option key={d.id} value={d.id}>{d.name}</option>))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-[#44403C]">Course</label>
                <select className="flex h-10 w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm disabled:opacity-60" value={bulkEditForm.course_id || ""} onChange={(e) => bulkHandleCourseChange(e.target.value)} disabled={!bulkEditForm.department_id}>
                  <option value="">{bulkEditForm.department_id ? "Select course..." : "Select department first"}</option>
                  {bulkHierarchyCourses.map((c: any) => (<option key={c.id} value={c.id}>{c.name}</option>))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-[#44403C]">Chapter</label>
                <select className="flex h-10 w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm disabled:opacity-60" value={bulkEditForm.chapter_id || ""} onChange={(e) => bulkHandleChapterChange(e.target.value)} disabled={!bulkEditForm.course_id}>
                  <option value="">{bulkEditForm.course_id ? "Select chapter..." : "Select course first"}</option>
                  {bulkHierarchyChapters.map((ch: any) => (<option key={ch.id} value={ch.id}>{ch.name}</option>))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-[#44403C]">Topic</label>
                <select className="flex h-10 w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm disabled:opacity-60" value={bulkEditForm.topic_id || ""} onChange={(e) => bulkHandleTopicChange(e.target.value)} disabled={!bulkEditForm.chapter_id && bulkTopicsList.length === 0}>
                  <option value="">{bulkEditForm.chapter_id ? (bulkTopicsList.length === 0 ? "No topics" : "Select topic...") : (bulkTopicsList.length > 0 ? "Select topic... (all)" : "Select chapter first")}</option>
                  {bulkTopicsList.map((t) => (<option key={t.id} value={t.id}>{t.topic_name || t.name}</option>))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-[#44403C]">Sub-topic</label>
                <select className="flex h-10 w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm disabled:opacity-60" value={bulkEditForm.sub_topic_id || ""} onChange={(e) => setBulkEditForm((p) => ({ ...p, sub_topic_id: e.target.value }))} disabled={!bulkEditForm.topic_id}>
                  <option value="">{bulkEditForm.topic_id ? "Select sub-topic..." : "Select topic first"}</option>
                  {bulkHierarchySubtopics.map((s: any) => (<option key={s.id} value={s.id}>{s.name || s.topic_name || `Sub #${s.id}`}</option>))}
                </select>
              </div>
            </div>

            {/* Points */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#44403C]">Points</label>
              <input type="number" className="flex h-10 w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-sm" placeholder="Don't change" value={bulkEditForm.points || ""} onChange={(e) => setBulkEditForm((p) => ({ ...p, points: e.target.value }))} />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsBulkEditOpen(false)}>Cancel</Button>
            <Button onClick={handleBulkSave} disabled={bulkSaving} className="bg-orange-600 hover:bg-orange-700 text-white">
              {bulkSaving ? (<><Loader2 className="mr-2 h-4 w-4 animate-spin" />Updating...</>) : (<>Apply to {bulkSelectedIds.length} Question(s)</>)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Curriculum Removal Warning Dialog */}
      <Dialog open={showCurriculumWarning} onOpenChange={(open) => {
        if (!open) {
          setShowCurriculumWarning(false);
          setPendingCurriculumChange(null);
        }
      }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-700">
              <AlertCircle className="h-5 w-5 text-amber-500" />
              Remove Inherited Curriculum?
            </DialogTitle>
            <DialogDescription>
              {curriculumWarningMessage}
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg bg-amber-50 border border-amber-200 p-3">
            <p className="text-xs text-amber-700">
              This question was assigned its curriculum from the exam. Removing it means the question
              will no longer appear in curriculum-based queries and reports for this exam's course.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setShowCurriculumWarning(false);
              setPendingCurriculumChange(null);
            }}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => {
              setShowCurriculumWarning(false);
              const cb = pendingCurriculumChange;
              setPendingCurriculumChange(null);
              if (cb) cb();
            }}>
              Yes, Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Duplicates Detection Dialog */}
      <Dialog open={showDuplicatesDialog} onOpenChange={setShowDuplicatesDialog}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-rose-500" />
              Duplicate Question Detection
            </DialogTitle>
            <DialogDescription>
              {duplicateResults ? (
                <>Found <span className="font-semibold text-rose-600">{duplicateResults.total_duplicates}</span> potential duplicate pair(s) out of {duplicateResults.total_questions} questions (similarity ≥ {Math.round((duplicateResults.threshold || 0.7) * 100)}%)</>
              ) : (
                "Analyzing questions for duplicates..."
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            {duplicateResults?.duplicates?.length === 0 && (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <CheckCircle2 className="h-10 w-10 text-emerald-400 mb-3" />
                <p className="text-sm font-medium text-[#44403C]">No duplicates found!</p>
                <p className="text-xs text-[#78716C] mt-1">All questions in this exam are unique.</p>
              </div>
            )}
            {duplicateResults?.duplicates?.map((dup: any, idx: number) => (
              <div key={idx} className="rounded-lg border border-rose-200 bg-rose-50/50 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className="text-xs bg-rose-100 text-rose-700 border-rose-300">
                    {Math.round(dup.similarity * 100)}% similar
                  </Badge>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" className="h-6 text-xs text-blue-600" onClick={() => {
                      setShowDuplicatesDialog(false);
                      router.push(`/admin/exams/${examId}/questions/${dup.question_a.id}/edit`);
                    }}>Edit A</Button>
                    <Button variant="ghost" size="sm" className="h-6 text-xs text-blue-600" onClick={() => {
                      setShowDuplicatesDialog(false);
                      router.push(`/admin/exams/${examId}/questions/${dup.question_b.id}/edit`);
                    }}>Edit B</Button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-md bg-white border border-stone-200 p-2">
                    <p className="text-[10px] font-bold text-[#A8A29E] uppercase mb-1">Question A #{dup.question_a.id}</p>
                    <p className="text-xs text-[#44403C] line-clamp-3">{dup.question_a.text}</p>
                    <Badge variant="outline" className="text-[9px] mt-1 capitalize">{dup.question_a.type?.replace("_", " ")}</Badge>
                  </div>
                  <div className="rounded-md bg-white border border-stone-200 p-2">
                    <p className="text-[10px] font-bold text-[#A8A29E] uppercase mb-1">Question B #{dup.question_b.id}</p>
                    <p className="text-xs text-[#44403C] line-clamp-3">{dup.question_b.text}</p>
                    <Badge variant="outline" className="text-[9px] mt-1 capitalize">{dup.question_b.type?.replace("_", " ")}</Badge>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDuplicatesDialog(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
