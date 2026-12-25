"use client";

/**
 * The exam question editor, shared by the admin, teacher and encoder areas.
 *
 * Layout, top to bottom: question type, passage, question, answer,
 * explanation and marking, instructions (and, for a saved multiple-choice
 * question, the option shuffle rule). A sticky side panel shows what still
 * needs fixing, the save buttons and a live student preview.
 *
 * The rules live in src/lib/question-editor: model.ts (drafts, validation,
 * payloads) and save.ts (which endpoint each role uses). This file only
 * holds screen state.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  FileText,
  ImageIcon,
  Loader2,
  Save,
  PlusCircle,
} from "lucide-react";

import {
  examApi,
  instructionApi,
  passageApi,
  questionApi,
  questionOptionApi,
  questionQualityApi,
  teacherApi,
  type Exam,
  type Passage,
  type QuestionQuality,
} from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

import { QuestionQualityPanel } from "@/components/questions/QuestionQualityPanel";
import { BulkImageUploader } from "@/components/questions/BulkImageUploader";
import { TypePicker } from "./editor/TypePicker";
import { MathTextarea } from "./editor/MathTextarea";
import { ChoiceOptionsEditor, TrueFalseEditor } from "./editor/ChoiceOptionsEditor";
import { MatchingEditor } from "./editor/MatchingEditor";
import { PassagePanel } from "./editor/PassagePanel";
import { InstructionList, PendingInstructionList, contextTypeFor } from "./editor/InstructionList";
import { QuestionPreview } from "./editor/QuestionPreview";
import { ShuffleRulePanel } from "./editor/ShuffleRulePanel";
import { ImageField } from "./editor/ImageField";
import { ImageGalleryField } from "./editor/ImageGalleryField";
import { ChartEditor } from "@/components/standalone-quiz/ChartEditor";
import { TableEditor } from "@/components/standalone-quiz/TableEditor";
import type { ChartDraft, TableDraft } from "@/lib/standalone-quiz-api";

import {
  BLOOM_LEVELS,
  DIFFICULTIES,
  answersEqual,
  changeQuestionType,
  createEmptyDraft,
  draftFromQuestion,
  draftsEqual,
  validateDraft,
  type DraftField,
  type QuestionDraft,
  type QuestionType,
} from "@/lib/question-editor/model";
import { saveQuestionDraft, saveErrorMessage, PartialSaveError } from "@/lib/question-editor/save";
import { areaFromPath, editorRole, examQuestionsPath } from "@/lib/question-editor/navigation";

export interface QuestionEditorProps {
  examId?: number | null;
  questionId?: number | null;
  /** Shown inside a dialog: one column, no page header. */
  inModal?: boolean;
  /** Called after "Save" (not "Save & add another"); the editor's work is done. */
  onSuccess?: () => void;
  /** Called by Cancel and the back button. Without it the editor goes back to the exam's question list. */
  onCancel?: () => void;
  /** Called after every successful save, including "Save & add another", with the saved question ids. */
  onSaved?: (info: { ids: number[]; addAnother: boolean }) => void;
}

/** Remembered between questions so rapid encoding keeps its type and points. */
const DEFAULTS_KEY = "teacher_exam_q_settings";

/** Which card a validation problem belongs to, for scrolling to it. */
const SECTION_FOR_FIELD: Record<DraftField, string> = {
  text: "qe-question",
  options: "qe-answer",
  correct: "qe-answer",
  blankAnswer: "qe-answer",
  matchingItems: "qe-answer",
  matchingChoices: "qe-answer",
  matchingAnswers: "qe-answer",
  points: "qe-marking",
  passage: "qe-passage",
};

function readDefaults(): { type?: QuestionType; points?: number } {
  if (typeof window === "undefined") return {};
  try {
    const parsed = JSON.parse(localStorage.getItem(DEFAULTS_KEY) || "{}");
    return { type: parsed.questionType, points: Number(parsed.points) || undefined };
  } catch {
    return {};
  }
}

function FieldError({ messages }: { messages: string[] }) {
  if (messages.length === 0) return null;
  return (
    <div className="mt-2 space-y-1" role="alert">
      {messages.map((m) => (
        <p key={m} className="flex items-start gap-1.5 text-sm text-red-600">
          <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
          {m}
        </p>
      ))}
    </div>
  );
}

function Section({
  id,
  title,
  description,
  children,
  action,
}: {
  id: string;
  title: string;
  description?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <Card id={id} className="scroll-mt-24 border-slate-200 shadow-[0_1px_3px_0_rgba(0,0,0,0.04)]">
      <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0 pb-3">
        <div>
          <CardTitle className="text-base font-semibold text-slate-900">{title}</CardTitle>
          {description && <CardDescription className="mt-0.5 text-xs">{description}</CardDescription>}
        </div>
        {action}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export default function QuestionEditor({
  examId: propExamId,
  questionId: propQuestionId,
  inModal,
  onSuccess,
  onCancel,
  onSaved,
}: QuestionEditorProps) {
  const router = useRouter();
  const params = useParams();
  const pathname = usePathname();
  const area = areaFromPath(pathname);
  const examId = Number(propExamId || params?.id) || 0;
  const questionId = Number(propQuestionId || params?.question_id) || null;
  const isEdit = !!questionId;
  const { user } = useAuthStore();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [exam, setExam] = useState<Exam | null>(null);
  const [draft, setDraft] = useState<QuestionDraft>(() => createEmptyDraft());
  /** What "no changes" looks like: the loaded question, or the blank draft. */
  const [baseline, setBaseline] = useState<QuestionDraft>(() => createEmptyDraft());
  const [original, setOriginal] = useState<QuestionDraft | null>(null);
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [savedOptions, setSavedOptions] = useState<Array<{ id: number; option_text: string }>>([]);
  /** A saved matching question whose pairs the API didn't return: its answers can't be edited safely. */
  const [answersLocked, setAnswersLocked] = useState(false);
  const [passages, setPassages] = useState<Passage[]>([]);
  const [passagesLoading, setPassagesLoading] = useState(false);
  const [pendingInstructions, setPendingInstructions] = useState<string[]>([]);
  const [savedInstructions, setSavedInstructions] = useState<string[]>([]);
  const [instructionRevision, setInstructionRevision] = useState(0);
  const [instructionTab, setInstructionTab] = useState<"question" | "passage" | "exam">("question");
  const [saving, setSaving] = useState<null | "return" | "another">(null);
  const [showErrors, setShowErrors] = useState(false);
  const [bulkImageMode, setBulkImageMode] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [quality, setQuality] = useState<QuestionQuality | null>(null);
  const [qualityLoading, setQualityLoading] = useState(false);
  const questionFieldRef = useRef<HTMLDivElement>(null);

  const patch = useCallback((next: Partial<QuestionDraft>) => setDraft((d) => ({ ...d, ...next })), []);
  const refreshSavedInstructions = useCallback(() => setInstructionRevision((revision) => revision + 1), []);

  // Resolve the saved instruction scopes for the exact student preview.
  // QuestionResource may already return merged instructions; this supplements
  // them when the editor changes the selected passage or loads a group context.
  useEffect(() => {
    let cancelled = false;
    const loadSavedInstructionScopes = async () => {
      const requests: Array<Promise<any>> = [instructionApi.getByType("global").catch(() => [])];
      const examType = contextTypeFor("exam");
      const groupType = contextTypeFor("group");
      const passageType = contextTypeFor("passage");
      const questionType = contextTypeFor("question");
      if (examId && examType) requests.push(instructionApi.getAll(examType, examId).catch(() => []));
      if (draft.groupId && groupType) requests.push(instructionApi.getAll(groupType, draft.groupId).catch(() => []));
      if (draft.passageMode === "existing" && draft.passageId && passageType) {
        requests.push(instructionApi.getAll(passageType, draft.passageId).catch(() => []));
      }
      if (isEdit && questionId && questionType) requests.push(instructionApi.getAll(questionType, questionId).catch(() => []));
      const results = await Promise.all(requests);
      if (cancelled) return;
      const content = results.flatMap((result: any) => {
        const list = Array.isArray(result) ? result : Array.isArray(result?.data) ? result.data : [];
        return list
          .filter((item: any) => item && item.is_active !== false && typeof item.content === "string")
          .sort((a: any, b: any) => Number(a.order_index || 0) - Number(b.order_index || 0))
          .map((item: any) => item.content.trim())
          .filter(Boolean);
      });
      setSavedInstructions([...new Set(content)]);
    };
    loadSavedInstructionScopes();
    return () => { cancelled = true; };
  }, [examId, isEdit, questionId, draft.groupId, draft.passageMode, draft.passageId, instructionRevision]);

  // Keep the author preview aligned with the saved student-facing instruction
  // scopes, not only the unsaved instructions typed in this editor.
  useEffect(() => {
    let cancelled = false;
    const loadPreviewInstructions = async () => {
      const scopes: Array<Promise<any>> = [instructionApi.getByType("global").catch(() => [])];
      const examContextType = contextTypeFor("exam");
      const groupContextType = contextTypeFor("group");
      const passageContextType = contextTypeFor("passage");
      const questionContextType = contextTypeFor("question");
      if (examId && examContextType) scopes.push(instructionApi.getAll(examContextType, examId).catch(() => []));
      if (draft.groupId && groupContextType) scopes.push(instructionApi.getAll(groupContextType, draft.groupId).catch(() => []));
      if (draft.passageMode === "existing" && draft.passageId && passageContextType) {
        scopes.push(instructionApi.getAll(passageContextType, draft.passageId).catch(() => []));
      }
      if (isEdit && questionId && questionContextType) scopes.push(instructionApi.getAll(questionContextType, questionId).catch(() => []));
      const results = await Promise.all(scopes);
      if (cancelled) return;
      const entries = results.flatMap((result: any) => {
        const list = Array.isArray(result) ? result : Array.isArray(result?.data) ? result.data : [];
        return list
          .filter((item: any) => item && item.is_active !== false && typeof item.content === "string" && item.content.trim())
          .sort((a: any, b: any) => Number(a.order_index || 0) - Number(b.order_index || 0))
          .map((item: any) => item.content.trim());
      });
      setSavedPreviewInstructions([...new Set(entries)]);
    };
    loadPreviewInstructions();
    return () => { cancelled = true; };
  }, [examId, isEdit, questionId, draft.groupId, draft.passageMode, draft.passageId, instructionRevision]);

  // ---------------------------------------------------------------- loading

  const loadPassages = useCallback(async () => {
    try {
      setPassagesLoading(true);
      const response: any = await passageApi.getAllSimple();
      const list = response?.data ?? response;
      setPassages(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error("Failed to load passages", err);
    } finally {
      setPassagesLoading(false);
    }
  }, []);

  const loadQuality = useCallback(async (qId: number) => {
    try {
      setQualityLoading(true);
      const result: any = await questionQualityApi.getAll({ page: 1, limit: 500 });
      const items = Array.isArray(result?.data ?? result) ? (result?.data ?? result) : [];
      setQuality(items.find((item: any) => item.question_id === qId) || null);
    } catch {
      // The quality panel is optional.
    } finally {
      setQualityLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!examId) {
      setLoading(false);
      setLoadError("No exam was chosen for this question.");
      return;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      setLoadError(null);
      loadPassages();

      let examData: Exam | null = null;
      try {
        examData = await examApi.getById(examId);
      } catch (err: any) {
        if (err?.status === 403) toast.error("You don't have access to this exam.");
        else if (err?.status === 404) toast.error("This exam wasn't found.");
        else toast.error("The exam's details didn't load. You can still write the question.");
      }
      if (cancelled) return;
      setExam(examData);

      if (!isEdit) {
        const defaults = readDefaults();
        const fresh = createEmptyDraft(defaults.type || "multiple_choice", defaults.points || 1);
        setDraft(fresh);
        setBaseline(fresh);
        const rawMode = (examData as any)?.question_mode || (examData as any)?.exam_mode?.slug || (examData as any)?.exam_mode?.name || (examData as any)?.mode;
        if (typeof rawMode === "string" && rawMode.toLowerCase().includes("image")) setBulkImageMode(true);
        setLoading(false);
        return;
      }

      try {
        const q: any = await questionApi.getById(questionId as number);
        let options = Array.isArray(q?.options) ? q.options : [];
        if (options.length === 0) {
          try {
            const fetched = await questionOptionApi.getByQuestion(questionId as number);
            options = Array.isArray(fetched) ? fetched : [];
          } catch {
            // No options: fine for essay and blank questions.
          }
        }
        if (cancelled) return;
        const loaded = draftFromQuestion({ ...q, options });
        const existingMerged = Array.isArray(q?.merged_instructions)
          ? q.merged_instructions
          : Array.isArray(q?.instructions) ? q.instructions : [];
        setSavedInstructions(existingMerged
          .map((item: any) => typeof item === "string" ? item : String(item?.content || ""))
          .filter((content: string) => content.trim().length > 0));
        const isMatching = loaded.type === "matching";
        const lostPairs = isMatching && options.length === 0 && !(Array.isArray(q?.matching_pairs) && q.matching_pairs.length > 0);
        setAnswersLocked(lostPairs);
        setDraft(loaded);
        setBaseline(loaded);
        setOriginal(loaded);
        setOriginalImage(q?.question_image || null);
        setSavedOptions(
          options
            .filter((o: any) => Number(o?.id) > 0)
            .map((o: any) => ({ id: Number(o.id), option_text: o.option_text || "" })),
        );
        loadQuality(questionId as number);
      } catch (err: any) {
        if (cancelled) return;
        setLoadError(err?.status === 404 ? "This question no longer exists." : "The question didn't load. Please refresh and try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [examId, questionId, isEdit, loadPassages, loadQuality]);

  // Remember type and points for the next new question.
  useEffect(() => {
    if (isEdit || loading || typeof window === "undefined") return;
    localStorage.setItem(DEFAULTS_KEY, JSON.stringify({ questionType: draft.type, points: draft.points }));
  }, [draft.type, draft.points, isEdit, loading]);

  // ------------------------------------------------------------- derived

  const issues = useMemo(() => validateDraft(draft), [draft]);
  const issuesFor = (...fields: DraftField[]) => (showErrors ? issues.filter((i) => fields.includes(i.field)).map((i) => i.message) : []);
  const hasIssue = (...fields: DraftField[]) => showErrors && issues.some((i) => fields.includes(i.field));
  const dirty = !draftsEqual(draft, baseline) || pendingInstructions.length > 0;
  const answersChanged = !!original && !answersEqual(draft, original);
  const selectedPassage = useMemo(() => {
    if (draft.passageMode === "existing") return passages.find((p) => Number(p.id) === Number(draft.passageId)) || null;
    if (draft.passageMode === "new" && draft.newPassageContent.trim()) return { title: draft.newPassageTitle, content: draft.newPassageContent };
    return null;
  }, [draft.passageMode, draft.passageId, draft.newPassageTitle, draft.newPassageContent, passages]);
  const previewInstructions = useMemo(
    () => [...savedInstructions, ...pendingInstructions].filter((content) => content.trim().length > 0),
    [savedInstructions, pendingInstructions],
  );
  const perItemMatching = draft.type === "matching" && draft.matchingFormat === "per_item";
  const listPath = examQuestionsPath(area, examId);

  // Warn before closing the tab with unsaved work.
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  // -------------------------------------------------------------- actions

  const leave = useCallback(() => {
    if (onCancel) onCancel();
    else router.push(listPath);
  }, [onCancel, router, listPath]);

  const requestLeave = () => {
    if (dirty && !saving) setConfirmLeave(true);
    else leave();
  };

  const save = async (addAnother: boolean) => {
    if (saving) return;
    if (issues.length > 0) {
      setShowErrors(true);
      toast.error(issues.length === 1 ? issues[0].message : `Fix ${issues.length} things before saving.`);
      const first = document.getElementById(SECTION_FOR_FIELD[issues[0].field]);
      first?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (!user) {
      toast.error("Your session has ended. Please sign in again.");
      return;
    }

    setSaving(addAnother ? "another" : "return");
    try {
      let result: Awaited<ReturnType<typeof saveQuestionDraft>>;
      let warning: string | null = null;
      try {
        result = await saveQuestionDraft(
          {
            draft,
            // A locked matching question keeps its saved answers untouched.
            original: answersLocked ? draft : original,
            role: editorRole(area, (user as any)?.role),
            examId,
            questionId,
            userId: (user as any)?.id,
            courseId: (exam as any)?.course_id ?? null,
            chapterId: (exam as any)?.chapter_id ?? null,
            topicId: (exam as any)?.topic_id ?? null,
            originalImage,
          },
          {
            createQuestion: (p) => questionApi.create(p as any),
            updateQuestion: (id, p) => questionApi.update(id, p as any),
            teacherAddQuestions: (id, body) => teacherApi.addQuestionsToExam(id, body as any),
            createPassage: (data) => passageApi.create(data),
            deletePassage: (id) => passageApi.delete(id),
          },
        );
      } catch (err) {
        if (err instanceof PartialSaveError && err.kind === "items") {
          // Keep the items that weren't saved so they can be saved again.
          const savedCount = err.savedIds.length;
          let skipped = 0;
          setDraft((d) => ({
            ...d,
            matchingItems: d.matchingItems.filter((i) => !i.text.trim() || ++skipped > savedCount),
          }));
          onSaved?.({ ids: err.savedIds, addAnother: true });
          toast.error(err.message);
          return;
        }
        if (err instanceof PartialSaveError && err.kind === "extras") {
          result = { ids: err.savedIds, passageId: null, createdPassageId: null };
          warning = err.message;
        } else {
          throw err;
        }
      }

      // Instructions written before the question existed.
      if (pendingInstructions.length > 0) {
        const failures = await Promise.allSettled(
          result.ids.flatMap((id) =>
            pendingInstructions.map((content, index) =>
              instructionApi.create({
                content,
                type: "question",
                context_type: contextTypeFor("question"),
                context_id: id,
                order_index: index,
                is_active: true,
              }),
            ),
          ),
        );
        if (failures.some((f) => f.status === "rejected")) {
          warning = "The question was saved, but some of its instructions weren't. Open it again to add them.";
        }
      }

      if (result.createdPassageId) await loadPassages();

      if (warning) toast.warning(warning);
      else if (isEdit) toast.success("Question updated");
      else toast.success(result.ids.length > 1 ? `${result.ids.length} questions saved` : "Question saved");

      onSaved?.({ ids: result.ids, addAnother });

      if (addAnother && !isEdit) {
        // Keep the type, points, tags and passage; clear the question itself.
        const next = createEmptyDraft(draft.type, draft.points);
        next.bloomLevel = draft.bloomLevel;
        next.difficulty = draft.difficulty;
        next.matchingFormat = draft.matchingFormat;
        if (result.passageId) {
          next.passageMode = "existing";
          next.passageId = result.passageId;
        }
        setDraft(next);
        setBaseline(next);
        setPendingInstructions([]);
        setShowErrors(false);
        requestAnimationFrame(() => {
          questionFieldRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
          questionFieldRef.current?.querySelector<HTMLElement>("textarea, input")?.focus();
        });
        return;
      }

      // Done: nothing is unsaved any more.
      setBaseline(draft);
      setPendingInstructions([]);
      if (onSuccess) onSuccess();
      else {
        router.push(listPath);
        router.refresh();
      }
    } catch (err: any) {
      console.error("[QuestionEditor] save failed", err);
      toast.error(saveErrorMessage(err, isEdit));
    } finally {
      setSaving(null);
    }
  };

  // Ctrl/Cmd+S saves; Ctrl/Cmd+Enter saves and starts the next question.
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveRef.current(false);
      } else if (e.key === "Enter" && !isEdit) {
        e.preventDefault();
        saveRef.current(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isEdit]);

  // --------------------------------------------------------------- render

  if (loading) {
    return (
      <div className="flex h-[400px] items-center justify-center" aria-busy="true">
        <Loader2 className="h-8 w-8 animate-spin text-[#594fb6]" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-lg space-y-4 rounded-xl border border-red-200 bg-red-50 p-6 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-red-500" />
        <p className="text-sm text-red-800">{loadError}</p>
        <Button variant="outline" onClick={leave}>
          Go back
        </Button>
      </div>
    );
  }

  const header = !inModal && (
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" variant="outline" size="icon" onClick={requestLeave} aria-label="Back to the question list" className="bg-white">
        <ArrowLeft className="h-4 w-4" />
      </Button>
      <div className="min-w-0 flex-1">
        <h1 className="text-xl font-bold text-slate-900">{isEdit ? "Edit question" : "Add a question"}</h1>
        {exam && (
          <p className="flex items-center gap-1.5 truncate text-sm text-slate-500">
            <FileText className="h-3.5 w-3.5" />
            {exam.exam_title}
            {exam.category?.name ? ` · ${exam.category.name}` : ""}
          </p>
        )}
      </div>
      {dirty && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">Unsaved changes</span>}
    </div>
  );

  if (bulkImageMode && !isEdit) {
    return (
      <div className="space-y-6 pb-20">
        {header}
        <div className="flex items-center justify-between rounded-lg border border-[#594fb6]/20 bg-[#594fb6]/5 px-4 py-3 text-sm text-slate-700">
          <span className="flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-[#594fb6]" />
            This exam uses image questions, so you can upload many at once.
          </span>
          <Button type="button" variant="outline" size="sm" onClick={() => setBulkImageMode(false)} className="bg-white">
            Write one question instead
          </Button>
        </div>
        <BulkImageUploader
          examId={examId}
          onSuccess={(count) => {
            toast.success(`${count} question${count === 1 ? "" : "s"} created`);
            onSaved?.({ ids: [], addAnother: false });
            if (onSuccess) onSuccess();
            else router.push(listPath);
          }}
          onCancel={leave}
        />
      </div>
    );
  }

  const answerSection = (() => {
    if (answersLocked) {
      return (
        <p className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
          This matching question stores its pairs in a way this screen can't load yet, so its answers are hidden and won't be changed when you save. You can still edit
          the explanation, marking and instructions.
        </p>
      );
    }
    switch (draft.type) {
      case "multiple_choice":
        return (
          <>
            <ChoiceOptionsEditor options={draft.options} onChange={(options) => patch({ options })} invalid={hasIssue("options", "correct")} />
            <FieldError messages={issuesFor("options", "correct")} />
          </>
        );
      case "true_false":
        return (
          <>
            <TrueFalseEditor options={draft.options} onChange={(options) => patch({ options })} invalid={hasIssue("correct")} />
            <FieldError messages={issuesFor("correct")} />
          </>
        );
      case "blank":
        return (
          <div className="space-y-2">
            <Label htmlFor="qe-blank-answer">Correct answer</Label>
            <Input
              id="qe-blank-answer"
              value={draft.blankAnswer}
              onChange={(e) => patch({ blankAnswer: e.target.value })}
              placeholder="For example: Addis Ababa"
              aria-invalid={hasIssue("blankAnswer") || undefined}
              className={cn("max-w-md bg-white", hasIssue("blankAnswer") && "border-red-400")}
            />
            <p className="text-xs text-slate-500">
              A student's answer is marked correct when it matches this, ignoring capital letters and spaces at the ends. Use “Insert blank” in the question to show where
              the gap is.
            </p>
            <FieldError messages={issuesFor("blankAnswer")} />
          </div>
        );
      case "essay":
        return (
          <div className="space-y-2">
            <Label htmlFor="qe-essay-answer">Marking guide (optional)</Label>
            <MathTextarea
              id="qe-essay-answer"
              value={draft.essayAnswer}
              onChange={(essayAnswer) => patch({ essayAnswer })}
              rows={4}
              placeholder="Key points a full answer should include. Students don't see this."
            />
            <p className="text-xs text-slate-500">Essay answers are marked by hand.</p>
          </div>
        );
      case "matching":
        return (
          <>
            <MatchingEditor
              items={draft.matchingItems}
              choices={draft.matchingChoices}
              format={draft.matchingFormat}
              isEdit={isEdit}
              onChange={(next) =>
                patch({
                  ...(next.items ? { matchingItems: next.items } : {}),
                  ...(next.choices ? { matchingChoices: next.choices } : {}),
                  ...(next.format ? { matchingFormat: next.format } : {}),
                })
              }
              invalidItems={hasIssue("matchingItems")}
              invalidChoices={hasIssue("matchingChoices")}
              invalidAnswers={hasIssue("matchingAnswers")}
            />
            <FieldError messages={issuesFor("matchingItems", "matchingChoices", "matchingAnswers")} />
          </>
        );
    }
  })();

  const sidebar = (
    <div className={cn("space-y-4", !inModal && "lg:sticky lg:top-4")}>
      <Card className="border-slate-200">
        <CardContent className="space-y-3 pt-5">
          {issues.length === 0 ? (
            <p className="flex items-center gap-2 text-sm font-medium text-emerald-700">
              <CheckCircle2 className="h-4 w-4" /> Ready to save
            </p>
          ) : (
            <div>
              <p className="mb-1.5 text-sm font-medium text-slate-800">Before you save</p>
              <ul className="space-y-1">
                {issues.map((issue) => (
                  <li key={issue.message}>
                    <button
                      type="button"
                      onClick={() => {
                        setShowErrors(true);
                        document.getElementById(SECTION_FOR_FIELD[issue.field])?.scrollIntoView({ behavior: "smooth", block: "start" });
                      }}
                      className="flex items-start gap-1.5 text-left text-xs text-amber-800 hover:underline"
                    >
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
                      {issue.message}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-2 pt-1">
            <Button type="button" onClick={() => save(false)} disabled={!!saving} className="w-full bg-[#594fb6] hover:bg-[#4a41a0]">
              {saving === "return" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {isEdit ? "Save changes" : "Save"}
            </Button>
            {!isEdit && (
              <Button type="button" variant="outline" onClick={() => save(true)} disabled={!!saving} className="w-full">
                {saving === "another" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PlusCircle className="mr-2 h-4 w-4" />}
                Save and add another
              </Button>
            )}
            <Button type="button" variant="ghost" onClick={requestLeave} disabled={!!saving} className="w-full text-slate-600">
              Cancel
            </Button>
          </div>
          <p className="text-center text-[11px] text-slate-400">
            Ctrl+S to save{!isEdit && " · Ctrl+Enter to save and add another"}
          </p>
        </CardContent>
      </Card>

      <Card className="border-slate-200">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-slate-800">Student view</CardTitle>
        </CardHeader>
        <CardContent className={cn(!inModal && "max-h-[60vh] overflow-y-auto")}>
          <QuestionPreview draft={draft} passage={selectedPassage} instructions={previewInstructions} />
        </CardContent>
      </Card>
    </div>
  );

  return (
    <div className={cn("space-y-5", !inModal && "pb-20")}>
      {header}

      <div className={cn("grid gap-5", !inModal && "lg:grid-cols-[minmax(0,1fr)_340px]")}>
        <div className="min-w-0 space-y-5">
          <Section id="qe-type" title="Question type">
            <TypePicker
              value={draft.type}
              onChange={(type) => setDraft((d) => changeQuestionType(d, type))}
              disabled={answersLocked}
            />
            {isEdit && original && draft.type !== original.type && (
              <p className="mt-2 text-xs text-amber-700">Changing the type of a saved question replaces its answers when you save.</p>
            )}
          </Section>

          <Section id="qe-passage" title="Reading passage" description="Optional text that several questions share, shown above the question.">
            <PassagePanel
              mode={draft.passageMode}
              passageId={draft.passageId}
              newTitle={draft.newPassageTitle}
              newContent={draft.newPassageContent}
              onChange={patch}
              passages={passages}
              loading={passagesLoading}
              onReload={loadPassages}
              onPassageSaved={(p) => setPassages((list) => list.map((x) => (Number(x.id) === Number(p.id) ? { ...x, ...p } : x)))}
              invalid={hasIssue("passage")}
            />
            <FieldError messages={issuesFor("passage")} />
          </Section>

          <Section
            id="qe-question"
            title={perItemMatching ? "Question" : draft.type === "matching" ? "Instruction for the matching question" : "Question"}
            description={
              perItemMatching
                ? "In this format each Column A item below is the question, so there is nothing to write here."
                : "Wrap math in $ signs, for example $x^2 + 1$."
            }
          >
            <div ref={questionFieldRef} className="space-y-3">
              {!perItemMatching && (
                <RichContentEditor
                  value={draft.text}
                  onChange={(text) => patch({ text })}
                  minHeight={draft.type === "matching" ? 100 : 150}
                  allowBlank={draft.type === "blank"}
                  placeholder={
                    draft.type === "matching"
                      ? "Optional. For example: Match each country with its capital."
                      : draft.type === "blank"
                        ? "For example: The capital of Ethiopia is _____."
                        : "Write the question students will answer."
                  }
                />
              )}
              <FieldError messages={issuesFor("text")} />
              <ImageField value={draft.image} onChange={(image) => patch({ image })} />
              <ImageGalleryField value={draft.images} onChange={(images) => patch({ images })} />
            </div>
          </Section>

          <Section id="qe-visuals" title="Charts and tables" description="Add a structured chart or data table that appears with this question in student practice and exams.">
            <div className="space-y-4">
              {draft.chart ? (
                <ChartEditor
                  value={draft.chart}
                  onChange={(chart) => patch({ chart })}
                  onRemove={() => patch({ chart: null })}
                  idPrefix="question-chart"
                />
              ) : (
                <Button type="button" variant="outline" onClick={() => patch({ chart: emptyChart() })}>
                  <PlusCircle className="mr-2 h-4 w-4" /> Add chart
                </Button>
              )}
              {draft.table ? (
                <TableEditor
                  value={draft.table}
                  onChange={(table) => patch({ table })}
                  onRemove={() => patch({ table: null })}
                />
              ) : (
                <Button type="button" variant="outline" onClick={() => patch({ table: emptyTable() })}>
                  <PlusCircle className="mr-2 h-4 w-4" /> Add table
                </Button>
              )}
            </div>
          </Section>

          <Section id="qe-visualization" title="Charts and tables">
            <div className="space-y-3">
              <p className="text-xs text-slate-500">Add structured data visualizations. They are stored with the question and rendered in the student exam.</p>
              {draft.chart ? (
                <ChartEditor
                  value={draft.chart}
                  onChange={(chart: ChartDraft) => patch({ chart })}
                  onRemove={() => patch({ chart: null })}
                  idPrefix="exam-question-chart"
                />
              ) : (
                <Button type="button" variant="outline" size="sm" onClick={() => patch({ chart: {
                  type: "bar", title: "", x_label: "", y_label: "",
                  labels: ["Category 1", "Category 2"],
                  series: [{ name: "Series 1", values: ["0", "0"] }],
                } })}>
                  Add chart
                </Button>
              )}
              {draft.table ? (
                <TableEditor
                  value={draft.table}
                  onChange={(table: TableDraft) => patch({ table })}
                  onRemove={() => patch({ table: null })}
                />
              ) : (
                <Button type="button" variant="outline" size="sm" onClick={() => patch({ table: {
                  caption: "", headers: ["Column 1", "Column 2"], rows: [["", ""]],
                } })}>
                  Add table
                </Button>
              )}
            </div>
          </Section>

          <Section id="qe-answer" title="Answer">
            {answerSection}
          </Section>

          <Section id="qe-marking" title="Explanation and marking">
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="qe-explanation">Explanation (optional)</Label>
                <MathTextarea
                  id="qe-explanation"
                  value={draft.explanation}
                  onChange={(explanation) => patch({ explanation })}
                  rows={3}
                  placeholder="Why the answer is correct. Students see this after answering."
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="qe-points">Points</Label>
                  <Input
                    id="qe-points"
                    type="number"
                    min={1}
                    step={1}
                    inputMode="numeric"
                    value={Number.isFinite(draft.points) ? draft.points : ""}
                    onChange={(e) => patch({ points: e.target.value === "" ? NaN : Number(e.target.value) })}
                    aria-invalid={hasIssue("points") || undefined}
                    className={cn("bg-white", hasIssue("points") && "border-red-400")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="qe-difficulty">Difficulty</Label>
                  <select
                    id="qe-difficulty"
                    value={draft.difficulty}
                    onChange={(e) => patch({ difficulty: e.target.value as QuestionDraft["difficulty"] })}
                    className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="">Not set</option>
                    {DIFFICULTIES.map((d) => (
                      <option key={d} value={d}>
                        {d[0].toUpperCase() + d.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="qe-bloom">Bloom level</Label>
                  <select
                    id="qe-bloom"
                    value={draft.bloomLevel}
                    onChange={(e) => patch({ bloomLevel: e.target.value as QuestionDraft["bloomLevel"] })}
                    className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="">Not set</option>
                    {BLOOM_LEVELS.map((b) => (
                      <option key={b} value={b}>
                        {b[0].toUpperCase() + b.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <FieldError messages={issuesFor("points")} />
            </div>
          </Section>

          <Section id="qe-instructions" title="Instructions" description="Short directions students see with the question, such as “Choose the best answer.”">
            <Tabs value={instructionTab} onValueChange={(v) => setInstructionTab(v as typeof instructionTab)}>
              <TabsList className="mb-3">
                <TabsTrigger value="question">This question</TabsTrigger>
                <TabsTrigger value="passage">Passage</TabsTrigger>
                <TabsTrigger value="exam">Whole exam</TabsTrigger>
              </TabsList>
              <TabsContent value="question">
                {isEdit ? (
                  <InstructionList scope="question" contextId={questionId} onChanged={refreshSavedInstructions} />
                ) : (
                  <PendingInstructionList items={pendingInstructions} onChange={setPendingInstructions} />
                )}
              </TabsContent>
              <TabsContent value="passage">
                {draft.passageMode === "existing" && draft.passageId ? (
                  <InstructionList scope="passage" contextId={draft.passageId} onChanged={refreshSavedInstructions} />
                ) : (
                  <p className="text-sm text-slate-500">
                    {draft.passageMode === "new"
                      ? "Save the question first. Its new passage can then take instructions."
                      : "Choose a saved passage above to add instructions to it."}
                  </p>
                )}
              </TabsContent>
              <TabsContent value="exam">
                <InstructionList scope="exam" contextId={examId} onChanged={refreshSavedInstructions} />
              </TabsContent>
            </Tabs>
          </Section>

          {isEdit && draft.type === "multiple_choice" && original?.type === "multiple_choice" && savedOptions.length > 1 && (
            <Section id="qe-shuffle" title="Option shuffle" description="How this question's options are ordered for each student.">
              <ShuffleRulePanel questionId={questionId as number} savedOptions={savedOptions} answersChanged={answersChanged} />
            </Section>
          )}

          {isEdit && (quality || qualityLoading) && <QuestionQualityPanel quality={quality} loading={qualityLoading} />}
        </div>

        {sidebar}
      </div>

      <Dialog open={confirmLeave} onOpenChange={setConfirmLeave}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Leave without saving?</DialogTitle>
            <DialogDescription>Your changes to this question will be lost.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setConfirmLeave(false)}>
              Keep editing
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setConfirmLeave(false);
                setBaseline(draft);
                setPendingInstructions([]);
                leave();
              }}
            >
              Discard changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
