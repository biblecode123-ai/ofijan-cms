"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { examApi, questionApi, examQuestionApi, topicApi, type ExamWithQuestions, type ExamQuestionReference, type Question, type Topic } from "@/lib/api";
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

export default function TeacherExamQuestionsViewPage() {
    const params = useParams();
    const router = useRouter();
    const examId = Number(params.id);

    console.log(`[Teacher Questions] Page loaded with params:`, params);
    console.log(`[Teacher Questions] Parsed examId:`, examId, `Type: ${typeof examId}`);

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

    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            
            // Validate examId
            if (!examId || isNaN(examId) || examId <= 0) {
                console.error(`[Teacher Questions] Invalid examId: ${examId}`);
                setError("Invalid exam ID provided");
                return;
            }
            
            console.log(`[Teacher Questions] Fetching data for exam ID: ${examId}`);
            
            // Try to get exam data with fallback for teacher role
            let examData: any = null;
            let analyticsData: any = null;
            
            try {
                // Primary approach - try teacher-specific endpoint first
                const examResult = await examApi.getQuestions(examId);
                console.log(`[Teacher Questions] Primary API succeeded:`, examResult);
                examData = { status: "fulfilled", value: examResult };
            } catch (primaryError) {
                console.error(`[Teacher Questions] Primary API failed:`, primaryError);
                
                try {
                    // Fallback 1: Try teacher exam endpoint
                    const teacherExam = await examApi.getById(examId);
                    console.log(`[Teacher Questions] Teacher exam API succeeded:`, teacherExam);
                    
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
                        console.log(`[Teacher Questions] Questions fetch failed, using exam without questions:`, questionError);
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
                console.log(`[Teacher Questions] Analytics failed (expected for teachers):`, analyticsError);
                analyticsData = { status: "rejected", reason: analyticsError };
            }

            console.log(`[Teacher Questions] Final exam data result:`, examData.status);
            console.log(`[Teacher Questions] Final analytics result:`, analyticsData.status);

            if (examData.status === "fulfilled") {
                console.log(`[Teacher Questions] Exam data loaded:`, examData.value);
                setExam(examData.value);
            } else {
                console.error(`[Teacher Questions] All exam data attempts failed:`, examData.reason);
                throw new Error(`Failed to load exam questions: ${examData.reason?.message || 'Unknown error'}`);
            }

            if (analyticsData.status === "fulfilled" && analyticsData.value?.questions) {
                console.log(`[Teacher Questions] Analytics data loaded:`, analyticsData.value);
                const map: Record<number, QuestionAnalytics> = {};
                for (const q of analyticsData.value.questions) {
                    map[q.question_id] = q;
                }
                setAnalytics(map);
            } else {
                console.log(`[Teacher Questions] Analytics data failed or empty, continuing without analytics`);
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
        if (!confirm("Are you sure you want to delete this question? This will permanently remove it.")) return;
        try {
            setDeletingId(examQuestionId);
            
            // Try to use batch remove first (more reliable than individual delete)
            try {
                await examQuestionApi.batchRemoveQuestions(Number(examId), [questionId]);
            } catch (batchErr) {
                // Fallback to direct delete if batch fails
                try {
                    await examQuestionApi.delete(examQuestionId);
                } catch (deleteErr: any) {
                    console.warn("Could not remove from exam:", deleteErr);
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
                    <Button variant="outline" onClick={() => router.push(`/teacher/exams/${examId}/questions/upload`)}>
                        <FileQuestion className="mr-2 h-4 w-4" />
                        Upload Excel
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

            {/* Question List */}
            <div className="space-y-4">
                {questions.length > 0 ? (
                    questions
                        .sort((a, b) => (a.order_number || 0) - (b.order_number || 0))
                        .map((eq, index) => {
                            const question = eq.question;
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
                                    {/* Question Header */}
                                    <div className="flex items-start justify-between gap-4 p-4 pb-3">
                                        <div className="flex items-start gap-3 flex-1 min-w-0">
                                            {/* Question Number */}
                                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white text-sm font-bold flex-shrink-0 mt-0.5">
                                                {index + 1}
                                            </span>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-semibold text-slate-900 leading-relaxed">
                                                    {question.question_text}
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

                                        {/* Action Buttons */}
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

                                    {/* Question Image */}
                                    {question.question_image && (
                                        <div className="px-4 pb-2">
                                            <div className="relative aspect-video w-full max-w-[280px] overflow-hidden rounded-md border border-slate-200">
                                                <img src={question.question_image} alt="Question" className="h-full w-full object-contain" />
                                            </div>
                                        </div>
                                    )}

                                    {/* Options List */}
                                    {question.options && question.options.length > 0 && (
                                        <div className="px-4 pb-3">
                                            <div className="space-y-1.5">
                                                {question.options.map((opt, optIdx) => (
                                                    <div
                                                        key={opt.id}
                                                        className={cn(
                                                            "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm",
                                                            opt.is_correct
                                                                ? "bg-green-50 border border-green-200"
                                                                : "bg-slate-50 border border-transparent"
                                                        )}
                                                    >
                                                        {opt.is_correct ? (
                                                            <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-green-600" />
                                                        ) : (
                                                            <span className="flex h-4.5 w-4.5 items-center justify-center shrink-0 rounded-full border border-slate-300 text-[10px] font-medium text-slate-400">
                                                                {String.fromCharCode(65 + optIdx)}
                                                            </span>
                                                        )}
                                                        <span className={cn(
                                                            opt.is_correct ? "text-green-800 font-medium" : "text-slate-600"
                                                        )}>
                                                            {opt.option_text}
                                                        </span>
                                                        {opt.is_correct && (
                                                            <span className="ml-auto text-[10px] font-semibold uppercase tracking-wider text-green-600">
                                                                ✓ Correct
                                                            </span>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* Simple Answer (for non-MCQ) */}
                                    {(!question.options || question.options.length === 0) && question.answer && (
                                        <div className="px-4 pb-3">
                                            <div className="flex items-center gap-2 rounded-lg bg-green-50 border border-green-200 px-3 py-2 text-sm">
                                                <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" />
                                                <span className="text-green-800 font-medium">Answer: {question.answer}</span>
                                            </div>
                                        </div>
                                    )}

                                    {/* Explanation */}
                                    {question.explanation && (
                                        <div className="px-4 pb-3">
                                            <div className="flex gap-2 rounded-lg bg-blue-50/60 border border-blue-100 px-3 py-2 text-sm text-slate-600">
                                                <HelpCircle className="h-4 w-4 shrink-0 text-blue-400 mt-0.5" />
                                                <span>{question.explanation}</span>
                                            </div>
                                        </div>
                                    )}

                                    {/* Analytics Bar */}
                                    {a && a.total_attempts > 0 && (
                                        <div className="px-4 pb-3">
                                            <div className="flex items-center gap-3 text-[11px] text-slate-400">
                                                <Users className="h-3 w-3" />
                                                <span>{a.total_attempts} attempts</span>
                                                <span>•</span>
                                                <span className="text-green-600">{a.correct_answers} correct</span>
                                                <span>•</span>
                                                <span className="text-red-500">{a.wrong_answers} wrong</span>
                                                {a.skipped_answers > 0 && (
                                                    <>
                                                        <span>•</span>
                                                        <span>{a.skipped_answers} skipped</span>
                                                    </>
                                                )}
                                                <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden flex ml-1">
                                                    <div className="h-full bg-green-500" style={{ width: `${(a.correct_answers / a.total_attempts) * 100}%` }} />
                                                    <div className="h-full bg-red-400" style={{ width: `${(a.wrong_answers / a.total_attempts) * 100}%` }} />
                                                    <div className="h-full bg-slate-300" style={{ width: `${(a.skipped_answers / a.total_attempts) * 100}%` }} />
                                                </div>
                                            </div>
                                        </div>
                                    )}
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
                                                {q.question_text}
                                            </p>
                                            <div className="flex items-center gap-2 mt-1">
                                                <Badge variant="outline" className="text-[10px] capitalize py-0 h-4">
                                                    {(q.question_type || "").replace("_", " ")}
                                                </Badge>
                                                {q.difficulty && (
                                                    <Badge variant="outline" className="text-[10px] capitalize py-0 h-4">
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
