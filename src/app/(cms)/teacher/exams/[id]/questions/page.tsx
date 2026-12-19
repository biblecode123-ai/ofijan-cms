"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { fetchApi, examApi, questionApi, examQuestionApi, topicApi, teacherApi, examStructureApi, type ExamWithQuestions, type ExamQuestionReference, type Question, type Topic } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import MathText from "@/components/ui/math-text";
import ExamStructureBuilder, { type NewQuestionDraft } from "@/components/exams/exam-structure-builder";
import {
    createEmptyStructure,
    fromStructurePayload,
    toStructurePayload,
    type ExamStructure,
    type MediaReference,
    type StructureQuestion,
} from "@/lib/exam-structure";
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
    LayoutGrid,
    Save,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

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

export default function TeacherExamQuestionsViewPage() {
    const params = useParams();
    const router = useRouter();
    const examId = Number(params.id);

    const [exam, setExam] = useState<ExamWithQuestions | null>(null);
    const [analytics, setAnalytics] = useState<Record<number, QuestionAnalytics>>({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [deletingId, setDeletingId] = useState<number | null>(null);

    // Topic selector state
    const [topics, setTopics] = useState<Topic[]>([]);
    const [selectedTopicId, setSelectedTopicId] = useState<number | null>(null);
    const [topicQuestions, setTopicQuestions] = useState<Question[]>([]);
    const [loadingTopicQuestions, setLoadingTopicQuestions] = useState(false);
    const [isTopicDialogOpen, setIsTopicDialogOpen] = useState(false);
    const [selectedQuestionIds, setSelectedQuestionIds] = useState<number[]>([]);
    const [addingQuestions, setAddingQuestions] = useState(false);
    
    // Exam structure: general instructions, parts/sections with their shared
    // material and the questions grouped under them.
    const [structure, setStructure] = useState<ExamStructure>(createEmptyStructure());
    const [structureLoading, setStructureLoading] = useState(false);
    const [structureLocked, setStructureLocked] = useState(false);
    const [structureLockReason, setStructureLockReason] = useState<string | null>(null);
    const [structureDirty, setStructureDirty] = useState(false);
    const [savingStructure, setSavingStructure] = useState(false);

    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            
            // Validate examId
            if (!examId || isNaN(examId) || examId <= 0) {
                console.error(`[Teacher Questions] Invalid examId: ${examId}`);
                setError("Invalid exam ID provided");
                return;
            }
            
            // Try to get exam data with fallback for teacher role
            let examData: any = null;
            let analyticsData: any = null;
            
            try {
                // Primary approach - the exam endpoint returns the exam with its questions
                console.log("[Debug] Fetching questions for exam:", examId);
                const examResult = await fetchApi<any>(`/exams/${examId}/questions`);
                console.log("[Debug] Result from /exams/:id/questions:", examResult);
                const rawQuestions = examResult?.exam_questions || examResult?.questions || [];
                examData = {
                    status: "fulfilled",
                    value: {
                        ...examResult,
                        exam_questions: rawQuestions.map((q: any, index: number) => ({
                            id: q.id,
                            question_id: q.id,
                            order_number: q.order_number ?? index + 1,
                            question: q,
                        })),
                    },
                };
            } catch (primaryError) {
                console.error(`[Teacher Questions] Primary API failed:`, primaryError);
                
                try {
                    // Fallback 1: Try teacher exam endpoint
                    const teacherExam = await examApi.getById(examId);
                    
                    // Try to get questions using teacher-friendly approach
                    try {
                        const questions = await questionApi.getAll();
                        const examQuestions = questions.filter((q: any) => q.exam_id === examId);
                        
                        examData = { 
                            status: "fulfilled", 
                            value: {
                                ...teacherExam,
                                exam_questions: examQuestions.map((q: any) => ({
                                    id: q.id,
                                    question: q,
                                    order_number: 1
                                }))
                            }
                        };
                    } catch (questionError) {
                        examData = { 
                            status: "fulfilled", 
                            value: {
                                ...teacherExam,
                                exam_questions: []
                            }
                        };
                    }
                } catch (fallbackError) {
                    console.error(`[Teacher Questions] All fallbacks failed:`, fallbackError);
                    
                    // Last resort - create minimal exam object
                    examData = { 
                        status: "fulfilled", 
                        value: {
                            id: examId,
                            exam_title: `Exam ${examId}`,
                            description: "Exam details unavailable",
                            exam_questions: []
                        }
                    };
                }
            }
            
            // Try analytics (non-critical, likely to fail for teachers)
            try {
                analyticsData = await examApi.getQuestionAnalytics(examId);
                analyticsData = { status: "fulfilled", value: analyticsData };
            } catch (analyticsError) {
                analyticsData = { status: "rejected", reason: analyticsError };
            }

            if (examData.status === "fulfilled") {
                setExam(examData.value);
            } else {
                console.error(`[Teacher Questions] All exam data attempts failed:`, examData.reason);
                throw new Error(`Failed to load exam questions: ${examData.reason?.message || 'Unknown error'}`);
            }

            if (analyticsData.status === "fulfilled" && analyticsData.value?.questions) {
                const map: Record<number, QuestionAnalytics> = {};
                for (const q of analyticsData.value.questions) {
                    map[q.question_id] = q;
                }
                setAnalytics(map);
            }
        } catch (err: any) {
            console.error("[Teacher Questions] Failed to fetch exam questions:", err);
            setError(err?.message || "Failed to load exam questions");
        } finally {
            setLoading(false);
        }
    }, [examId]);

    useEffect(() => {
        if (examId) fetchData();
    }, [examId, fetchData]);

    // Load the saved exam structure (general instructions, parts/sections and
    // the questions grouped under them).
    const loadStructure = useCallback(async () => {
        try {
            setStructureLoading(true);
            const res = await examStructureApi.get(examId);
            setStructure(fromStructurePayload(res));
            setStructureLocked(res?.editable === false);
            setStructureLockReason(res?.lock_reason ?? null);
            setStructureDirty(false);
        } catch (err: any) {
            const message = String(err?.message || "");
            if (err?.status === 423 || /locked|attempts/i.test(message)) {
                setStructureLocked(true);
                setStructureLockReason(
                    message.replace(/^Server error \(\d+\):\s*/i, "") ||
                        "This exam already has attempts - its content and structure are locked."
                );
            } else {
                console.error("[Teacher Questions] Failed to load the exam structure:", err);
                toast.error("Could not load the exam structure");
            }
        } finally {
            setStructureLoading(false);
        }
    }, [examId]);

    useEffect(() => {
        if (examId) loadStructure();
    }, [examId, loadStructure]);

    /** The exam questions as the structure builder needs them. */
    const structureQuestions: StructureQuestion[] = useMemo(() => {
        const list = (exam?.exam_questions || (exam as any)?.examQuestions || []) as ExamQuestionReference[];
        return (list || [])
            .filter(Boolean)
            .map((eq: any) => ({
                id: Number(eq?.question_id || eq?.question?.id || 0),
                question_text: eq?.question?.question_text || "",
                question_type: eq?.question?.question_type,
                points: eq?.question?.points,
            }))
            .filter((question) => question.id > 0);
    }, [exam]);

    /** Create a question inside the exam and return it to the builder. */
    const handleCreateStructureQuestion = async (
        draft: NewQuestionDraft
    ): Promise<StructureQuestion[]> => {
        const created = await teacherApi.addQuestionsToExam(examId, { questions: [draft] });
        const list = created?.questions ?? created?.data?.questions ?? [];
        const mapped: StructureQuestion[] = (Array.isArray(list) ? list : []).map((question: any) => ({
            id: Number(question.id),
            question_text: question.question_text || "",
            question_type: question.question_type,
            points: question.points,
        }));

        await fetchData();

        return mapped;
    };

    /** Upload a shared file (diagram, image, chart) for a part or section. */
    const handleUploadStructureMedia = async (file: File): Promise<MediaReference> => {
        const res = await examStructureApi.uploadMedia(examId, file);
        return (res?.data ?? res) as MediaReference;
    };

    /** Persist the whole structure (instructions, parts/sections, questions). */
    const handleSaveStructure = async () => {
        try {
            setSavingStructure(true);
            await examStructureApi.save(examId, toStructurePayload(structure));
            setStructureDirty(false);
            toast.success("Exam structure saved");
        } catch (err: any) {
            console.error("Failed to save the exam structure:", err);
            toast.error(err?.message || "Failed to save the exam structure");
        } finally {
            setSavingStructure(false);
        }
    };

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
            const questions = await questionApi.getByTopic(topicId);
            setTopicQuestions(questions || []);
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

    const handleDeleteQuestion = async (examQuestionId: number, questionId: number) => {
        if (!confirm("Are you sure you want to delete this question?")) return;
        try {
            setDeletingId(examQuestionId);
            
            // Try teacher API to remove question from exam
            try {
                await teacherApi.removeQuestionFromExam(Number(examId), questionId);
            } catch (teacherErr) {
                // Fallback to examQuestionApi delete
                try {
                    await examQuestionApi.delete(examQuestionId);
                } catch (eqErr: any) {
                    console.warn("Could not remove from exam:", eqErr);
                }
            }
            
            // Also try to delete the question itself (may fail if question is used elsewhere)
            try {
                await questionApi.delete(questionId);
            } catch (qErr) {
                console.warn("Could not delete question:", qErr);
            }
            
            toast.success("Question removed from exam");
            fetchData();
        } catch (err: any) {
            toast.error(err?.message || "Failed to delete question");
        } finally {
            setDeletingId(null);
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

    const questions = (exam.exam_questions || (exam as any).examQuestions || []) as ExamQuestionReference[];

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
                    <Button
                        variant="outline"
                        onClick={() =>
                            document
                                .getElementById("exam-structure")
                                ?.scrollIntoView({ behavior: "smooth", block: "start" })
                        }
                    >
                        <LayoutGrid className="mr-2 h-4 w-4" />
                        Parts &amp; Sections
                    </Button>
                    <Button variant="outline" onClick={handleOpenTopicSelector}>
                        <FolderOpen className="mr-2 h-4 w-4" />
                        Add by Topic
                    </Button>
                    <Button onClick={() => router.push(`/teacher/exams/${examId}/questions/create`)}>
                        <Plus className="mr-2 h-4 w-4" />
                        Add Question
                    </Button>
                    <Badge variant="outline" className="capitalize">{exam.exam_mode?.name || "Exam"}</Badge>
                    <Badge variant="secondary">{questions.length} Questions</Badge>
                </div>
            </div>

            {/* Exam structure: general instructions, parts/sections with their
                shared material and the questions grouped under them. */}
            <Card id="exam-structure" className="border border-slate-200 shadow-sm overflow-hidden">
                <CardHeader className="bg-slate-50 border-b border-slate-100 py-5 px-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <div className="p-2 rounded-xl bg-indigo-100 text-indigo-600">
                                <LayoutGrid className="h-5 w-5" />
                            </div>
                            <div>
                                <CardTitle className="text-lg font-bold text-slate-900">
                                    Parts &amp; Sections
                                </CardTitle>
                                <CardDescription className="text-slate-500 text-sm">
                                    Group the questions, add shared instructions and passages
                                </CardDescription>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            {structureDirty && (
                                <span className="text-xs font-medium text-amber-600">
                                    Unsaved changes
                                </span>
                            )}
                            <Button
                                onClick={handleSaveStructure}
                                disabled={savingStructure || structureLocked || structureLoading}
                                className="rounded-xl"
                            >
                                {savingStructure ? (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                ) : (
                                    <Save className="mr-2 h-4 w-4" />
                                )}
                                Save Structure
                            </Button>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="p-6 space-y-4">
                    <ExamStructureBuilder
                        value={structure}
                        onChange={(next) => {
                            setStructure(next);
                            setStructureDirty(true);
                        }}
                        questions={structureQuestions}
                        onCreateQuestion={handleCreateStructureQuestion}
                        onUploadMedia={handleUploadStructureMedia}
                        disabled={structureLoading || structureLocked || savingStructure}
                    />
                    {structureLocked ? (
                        <p className="text-sm text-amber-600">
                            {structureLockReason ||
                                "This exam already has attempts â€” its content and structure are locked."}
                        </p>
                    ) : null}
                </CardContent>
            </Card>

            {/* Question List */}
            <div className="space-y-4">
                {questions.length > 0 ? (
                    questions
                        .filter(Boolean)
                        .sort((a, b) => (a?.order_number || 0) - (b?.order_number || 0))
                        .map((eq, index) => {
                            const question = eq?.question;
                            if (!question) return null;

                            const qId = eq.question_id || question.id || 0;
                            const a = analytics[qId];
                            const diffConfig = a ? getDifficultyConfig(a.difficulty_classification) : null;
                            const correctRate = a && a.total_attempts > 0
                                ? Math.round((a.correct_answers / a.total_attempts) * 100) : null;
                            const isDeleting = deletingId === eq.id;

                            return (
                                <div
                                    key={eq.id}
                                    className={cn(
                                        "rounded-xl border border-slate-200 bg-white shadow-sm transition-all hover:shadow-md",
                                        isDeleting && "opacity-50 pointer-events-none"
                                    )}
                                >
                                    <div className="flex items-start justify-between gap-4 p-4 pb-3">
                                        <div className="flex items-start gap-3 flex-1 min-w-0">
                                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white text-sm font-bold flex-shrink-0 mt-0.5">
                                                {index + 1}
                                            </span>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-semibold text-slate-900 leading-relaxed">
                                                    <MathText>{question.question_text}</MathText>
                                                </p>
                                                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                                                    {question.topic && (
                                                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                                                            <BookOpen className="h-3 w-3" />
                                                            {question.topic.topic_name}
                                                        </span>
                                                    )}
                                                    <Badge variant="outline" className="text-[10px] capitalize py-0 h-5">
                                                        {(question.question_type || "").replace("_", " ")}
                                                    </Badge>
                                                    {diffConfig && (
                                                        <Badge variant="outline" className={cn("text-[10px] capitalize py-0 h-5", diffConfig.color)}>
                                                            <BarChart3 className="h-2.5 w-2.5 mr-0.5" />
                                                            {diffConfig.label}
                                                            {correctRate !== null && <span className="ml-0.5 opacity-70">({correctRate}%)</span>}
                                                        </Badge>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-1 flex-shrink-0">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                className="h-8 px-2.5 text-blue-600 hover:text-blue-700 hover:bg-blue-50 border-blue-200"
                                                onClick={() => router.push(`/teacher/exams/${examId}/questions/${qId}/edit`)}
                                            >
                                                <Pencil className="h-3.5 w-3.5 mr-1" />
                                                Edit
                                            </Button>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                className="h-8 px-2.5 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
                                                onClick={() => handleDeleteQuestion(eq.id, qId)}
                                                disabled={isDeleting}
                                            >
                                                {isDeleting ? (
                                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                ) : (
                                                    <>
                                                        <Trash2 className="h-3.5 w-3.5 mr-1" />
                                                        Delete
                                                    </>
                                                )}
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                ) : (
                    <Card>
                        <CardContent className="flex flex-col items-center justify-center py-10">
                            <FileQuestion className="h-10 w-10 text-slate-300 mb-4" />
                            <p className="text-slate-500 mb-4">No questions found for this exam.</p>
                            <Button onClick={() => router.push(`/teacher/exams/${examId}/questions/create`)}>
                                <Plus className="mr-2 h-4 w-4" /> Add Your First Question
                            </Button>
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
                                        <div className="flex-shrink-0 mt-0.5">
                                            {selectedQuestionIds.includes(q.id) ? (
                                                <div className="h-5 w-5 rounded bg-[#594fb6] flex items-center justify-center">
                                                    <Check className="h-3 w-3 text-white" />
                                                </div>
                                            ) : (
                                                <div className="h-5 w-5 rounded border border-slate-300" />
                                            )}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-medium text-slate-900 line-clamp-2">
                                                <MathText>{q.question_text}</MathText>
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : selectedTopicId ? (
                            <div className="text-center py-8 text-slate-500">
                                No questions available for this topic.
                            </div>
                        ) : (
                            <div className="text-center py-8 text-slate-500">
                                Select a topic to view available questions.
                            </div>
                        )}
                    </div>

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsTopicDialogOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            onClick={handleAddSelectedQuestions}
                            disabled={selectedQuestionIds.length === 0 || addingQuestions}
                        >
                            {addingQuestions ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Adding...
                                </>
                            ) : (
                                <>
                                    Add {selectedQuestionIds.length} Question(s)
                                </>
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
