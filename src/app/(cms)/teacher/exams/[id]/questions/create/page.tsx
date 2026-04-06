"use client";

import React, { useEffect, useState, useRef } from "react";
import { useRouter, useParams } from "next/navigation";
import { questionApi, topicApi, examApi, questionOptionApi, examQuestionApi, type Topic, type Exam, type QuestionOption } from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Plus, Trash2, CheckCircle2, HelpCircle, Upload, Settings, RotateCcw, Eye } from "lucide-react";

export default function TeacherCreateExamQuestionPage() {
    const router = useRouter();
    const params = useParams();
    const examId = Number(params?.id);

    const { user } = useAuthStore();

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [exam, setExam] = useState<Exam | null>(null);
    const [topics, setTopics] = useState<Topic[]>([]);
    const [isPreviewDialogOpen, setIsPreviewDialogOpen] = useState(false);

    // Settings (Persistent for Rapid Encoding)
    const [topicName, setTopicName] = useState("");
    const [questionType, setQuestionType] = useState<"multiple_choice" | "true_false" | "essay" | "matching" | "blank">("multiple_choice");
    const [points, setPoints] = useState<number>(1);

    // Question Specific Data (Cleared after saving)
    const [questionText, setQuestionText] = useState("");
    const [explanation, setExplanation] = useState("");
    const [questionImage, setQuestionImage] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [options, setOptions] = useState<Partial<QuestionOption>[]>([
        { id: 1 as any, option_text: "", is_correct: false },
        { id: 2 as any, option_text: "", is_correct: false },
        { id: 3 as any, option_text: "", is_correct: false },
        { id: 4 as any, option_text: "", is_correct: false },
    ]);

    useEffect(() => {
        if (!examId) {
            toast.error("Invalid Exam ID");
            router.push("/teacher/exams");
            return;
        }
        fetchData();

        // Load persisted settings for rapid encoding
        const savedSettings = localStorage.getItem('teacher_exam_q_settings');
        if (savedSettings) {
            try {
                const parsed = JSON.parse(savedSettings);
                if (parsed.topicName) setTopicName(parsed.topicName);
                if (parsed.questionType) setQuestionType(parsed.questionType);
                if (parsed.points) setPoints(parsed.points);
            } catch (e) { }
        }
    }, [examId, router]);

    // Handle switching question types
    useEffect(() => {
        if (questionType === "true_false") {
            setOptions([
                { id: 1 as any, option_text: "True", is_correct: false },
                { id: 2 as any, option_text: "False", is_correct: false },
            ]);
        } else if (questionType === "blank") {
            setOptions([
                { id: 1 as any, option_text: "", is_correct: false },
            ]);
        } else if (questionType === "multiple_choice" && options.length === 2 && options[0].option_text === "True") {
            setOptions([
                { id: 1 as any, option_text: "", is_correct: false },
                { id: 2 as any, option_text: "", is_correct: false },
                { id: 3 as any, option_text: "", is_correct: false },
                { id: 4 as any, option_text: "", is_correct: false },
            ]);
        } else if (questionType === "matching") {
            setOptions([
                { id: 1 as any, option_text: "", is_correct: false },
                { id: 2 as any, option_text: "", is_correct: false },
                { id: 3 as any, option_text: "", is_correct: false },
                { id: 4 as any, option_text: "", is_correct: false },
            ]);
        }
    }, [questionType]);

    // Save settings automatically when they change
    useEffect(() => {
        if (!loading) {
            localStorage.setItem('teacher_exam_q_settings', JSON.stringify({
                topicName,
                questionType,
                points
            }));
        }
    }, [topicName, questionType, points, loading]);

    const fetchData = async () => {
        try {
            setLoading(true);
            const [examData, topicsData] = await Promise.all([
                examApi.getById(examId),
                topicApi.getAll()
            ]);
            setExam(examData);
            setTopics(topicsData || []);
        } catch (err: any) {
            console.error("Failed to fetch data:", err);
            toast.error("Failed to load exam details");
        } finally {
            setLoading(false);
        }
    };

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (!file.type.startsWith("image/")) {
                toast.error("Please select an image file");
                return;
            }
            if (file.size > 5 * 1024 * 1024) {
                toast.error("Image size must be less than 5MB");
                return;
            }
            setQuestionImage(file);
            const reader = new FileReader();
            reader.onloadend = () => {
                setImagePreview(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const removeImage = () => {
        setQuestionImage(null);
        setImagePreview(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    };

    const addOption = () => {
        if (questionType === "true_false") return; // Cannot add options to true/false
        setOptions([...options, { id: Date.now() as any, option_text: "", is_correct: false }]);
    };

    const removeOption = (id: number) => {
        if (questionType === "true_false") return;
        if (options.length <= 2) {
            toast.error("At least 2 options are required for multiple choice");
            return;
        }
        setOptions(options.filter((opt) => opt.id !== id));
    };

    const setCorrectOption = (id: number) => {
        setOptions(options.map((opt) => ({ ...opt, is_correct: opt.id === id })));
    };

    const validateForm = (): boolean => {
        if (!topicName.trim()) {
            toast.error("Please enter a Topic name");
            return false;
        }
        if (!questionText.trim()) {
            toast.error("Please enter question text");
            return false;
        }
        if (!explanation.trim()) {
            toast.error("Please enter an explanation");
            return false;
        }

        if (questionType === "multiple_choice" || questionType === "true_false" || questionType === "matching") {
            const hasCorrect = options.some((o) => o.is_correct && o.option_text && o.option_text.trim());
            if (!hasCorrect && questionType !== "matching") {
                toast.error("Please fill in and select the correct answer");
                return false;
            }
        } else if (questionType === "blank") {
            const hasCorrectOption = options.some((o) => o.option_text && o.option_text.trim());
            if (!hasCorrectOption) {
                toast.error("Please provide the correct answer for the blank");
                return false;
            }
        }
        return true;
    };

    const validateFormForPreview = (): boolean => {
        if (!questionText.trim()) {
            toast.error("Please enter question text to preview");
            return false;
        }
        return true;
    };

    const handlePreview = () => {
        if (!validateFormForPreview()) return;
        setIsPreviewDialogOpen(true);
    };

    const resetFormFields = () => {
        setQuestionText("");
        setExplanation("");
        removeImage();

        if (questionType === "true_false") {
            setOptions([
                { id: Date.now() as any, option_text: "True", is_correct: false },
                { id: (Date.now() + 1) as any, option_text: "False", is_correct: false },
            ]);
        } else if (questionType === "blank") {
            setOptions([
                { id: Date.now() as any, option_text: "", is_correct: false },
            ]);
        } else if (questionType === "matching") {
            setOptions([
                { id: Date.now() as any, option_text: "", is_correct: false },
                { id: (Date.now() + 1) as any, option_text: "", is_correct: false },
                { id: (Date.now() + 2) as any, option_text: "", is_correct: false },
                { id: (Date.now() + 3) as any, option_text: "", is_correct: false },
            ]);
        } else {
            setOptions([
                { id: Date.now() as any, option_text: "", is_correct: false },
                { id: (Date.now() + 1) as any, option_text: "", is_correct: false },
                { id: (Date.now() + 2) as any, option_text: "", is_correct: false },
                { id: (Date.now() + 3) as any, option_text: "", is_correct: false },
            ]);
        }
    };

    const handleSubmit = async (e: React.FormEvent, addAnother: boolean = false) => {
        e.preventDefault();
        if (!validateForm()) return;
        if (!user) {
            toast.error("User not authenticated");
            return;
        }

        try {
            setSaving(true);

            // 0. Auto-resolve Topic (no auto-creation due to API limitations)
            const finalTopicName = topicName.trim();
            let resolvedTopicId = 0;

            const existingTopic = topics.find(t =>
                (t.name?.toLowerCase() === finalTopicName.toLowerCase()) ||
                (t.topic_name?.toLowerCase() === finalTopicName.toLowerCase())
            );

            if (existingTopic) {
                resolvedTopicId = existingTopic.id;
            } else {
                // Cannot auto-create topics due to API limitations
                toast.error(`Topic "${finalTopicName}" not found. Please create this topic first from the admin panel, or select an existing topic.`);
                setSaving(false);
                return;
            }

            // 1. Create Question
            const questionData: any = {
                question_text: questionText,
                question_type: questionType,
                topic_id: resolvedTopicId,
                created_by: user.id,
                points: points || 1,
                explanation: explanation || undefined,
                approved: true, // Auto-approve teacher created questions
            };

            if (questionImage) {
                const reader = new FileReader();
                const imageData = await new Promise<string>((resolve) => {
                    reader.onload = () => resolve(reader.result as string);
                    reader.readAsDataURL(questionImage);
                });
                questionData.question_image = imageData;
            }

            const createdQuestion = await questionApi.create(questionData);

            if (!createdQuestion || !createdQuestion.id) {
                throw new Error("Failed to create the question record");
            }

            // 2. Create Options
            if (questionType === "multiple_choice" || questionType === "true_false" || questionType === "matching") {
                const optionsPayload = options
                    .filter((o) => o.option_text && o.option_text.trim())
                    .map((o) => ({
                        question_id: createdQuestion.id,
                        option_text: o.option_text,
                        is_correct: o.is_correct
                    }));

                if (optionsPayload.length > 0) {
                    await questionOptionApi.bulkCreate(createdQuestion.id, optionsPayload as Partial<QuestionOption>[]);
                }
            }

            // 3. Link Question to Exam
            await examQuestionApi.batchAddQuestions(examId, [createdQuestion.id]);

            toast.success("Question created and linked to exam!");

            if (addAnother) {
                // Rapid encoding mode: Clear content, keep settings
                resetFormFields();
                // Scroll to top or to question text
                window.scrollTo({ top: 0, behavior: 'smooth' });
            } else {
                router.push(`/teacher/exams/${examId}/questions`);
                router.refresh();
            }
        } catch (err: any) {
            console.error("Failed to create exam question:", err);
            toast.error(err.message || "Failed to create question");
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="flex h-[400px] items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="space-y-6 pb-20">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Button variant="outline" size="icon" onClick={() => router.back()}>
                        <ArrowLeft className="h-4 w-4" />
                    </Button>
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900">Rapid Add Question</h1>
                        <p className="text-slate-500">Adding questions effortlessly to: {exam?.exam_title}</p>
                    </div>
                </div>
            </div>

            <form>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 space-y-6">

                        {/* 1. CORE DETAILS: TOPIC, QUESTION, EXPLANATION & ANSWER */}
                        <Card className="border-blue-100 shadow-sm">
                            <CardHeader className="pb-3 border-b border-blue-50 bg-blue-50/30">
                                <CardTitle className="flex items-center gap-2 text-blue-800 text-base">
                                    <HelpCircle className="h-5 w-5 text-blue-600" />
                                    Important Fields
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="pt-4 space-y-6">

                                <div className="space-y-3">
                                    <Label htmlFor="question_text" className="text-sm font-semibold">1. Question Text *</Label>
                                    <Textarea
                                        id="question_text"
                                        placeholder="Enter the question you want to ask..."
                                        value={questionText}
                                        onChange={(e) => setQuestionText(e.target.value)}
                                        required
                                        rows={4}
                                        className="text-base border-blue-200 focus-visible:ring-blue-500"
                                    />
                                </div>

                                {/* ANSWER OPTIONS (Required part) */}
                                
                                {/* Multiple Choice & True/False */}
                                {(questionType === "multiple_choice" || questionType === "true_false") && (
                                    <div className="space-y-3 pt-4 border-t border-slate-100">
                                        <div className="flex items-center justify-between">
                                            <Label className="text-sm font-semibold flex items-center gap-2">
                                                2. Answers *
                                            </Label>
                                            {questionType === "multiple_choice" && (
                                                <Button type="button" variant="outline" size="sm" onClick={addOption} className="h-8 text-xs bg-white hover:bg-slate-50">
                                                    <Plus className="h-3 w-3 mr-1" /> Add Option
                                                </Button>
                                            )}
                                        </div>

                                        <p className="text-xs text-slate-500 mb-2">
                                            Type an answer and select its radio button to mark it correct.
                                        </p>

                                        <div className="space-y-3">
                                            {options.map((option, index) => (
                                                <div key={option.id} className="flex items-center gap-3 bg-slate-50/50 p-2 rounded-lg border border-slate-100">
                                                    <button
                                                        type="button"
                                                        className={`flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border-2 transition-colors ${option.is_correct ? "bg-emerald-500 border-emerald-500" : "border-slate-300 hover:border-blue-400"}`}
                                                        onClick={() => setCorrectOption(option.id as number)}
                                                    >
                                                        {option.is_correct && <div className="h-2.5 w-2.5 rounded-full bg-white" />}
                                                    </button>

                                                    <Input
                                                        placeholder={questionType === "true_false" ? option.option_text || "" : `Option ${index + 1} text...`}
                                                        value={option.option_text || ""}
                                                        onChange={(e) => {
                                                            if (questionType === "true_false") return;
                                                            const newOptions = options.map((opt) => opt.id === option.id ? { ...opt, option_text: e.target.value } : opt);
                                                            setOptions(newOptions);
                                                        }}
                                                        readOnly={questionType === "true_false"}
                                                        className={`flex-1 border-slate-200 ${questionType === "true_false" ? "bg-slate-100 cursor-not-allowed text-slate-700 font-medium" : "bg-white"} ${option.is_correct ? "border-emerald-200 bg-emerald-50/30" : ""}`}
                                                    />

                                                    {questionType !== "true_false" && (
                                                        <Button type="button" variant="ghost" size="icon" onClick={() => removeOption(option.id as number)} disabled={options.length <= 2} className="text-slate-400 hover:text-red-500">
                                                            <Trash2 className="h-4 w-4" />
                                                        </Button>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Fill in the Blank */}
                                {questionType === "blank" && (
                                    <div className="space-y-3 pt-4 border-t border-slate-100">
                                        <Label className="text-sm font-semibold flex items-center gap-2">
                                            2. Correct Answer *
                                        </Label>

                                        <p className="text-xs text-slate-500 mb-2">
                                            Enter the correct answer for the blank. Use _______ in the question text to indicate where the blank should appear.
                                        </p>

                                        <div className="flex items-center gap-3 bg-blue-50/50 p-3 rounded-lg border border-blue-200">
                                            <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-blue-500 border-blue-500">
                                                <div className="h-2.5 w-2.5 rounded-full bg-white" />
                                            </div>
                                            <Input
                                                placeholder="Enter the correct answer..."
                                                value={options[0]?.option_text || ""}
                                                onChange={(e) => {
                                                    const newOptions = options.map((opt, index) => 
                                                        index === 0 ? { ...opt, option_text: e.target.value, is_correct: true } : opt
                                                    );
                                                    setOptions(newOptions);
                                                }}
                                                className="flex-1 border-blue-200 bg-blue-50/30"
                                            />
                                        </div>

                                        <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                                            <p className="text-xs text-amber-800">
                                                <strong>Example:</strong> "The capital of France is _______" and the answer would be "Paris"
                                            </p>
                                        </div>
                                    </div>
                                )}

                                {/* Matching */}
                                {questionType === "matching" && (
                                    <div className="space-y-3 pt-4 border-t border-slate-100">
                                        <div className="flex items-center justify-between">
                                            <Label className="text-sm font-semibold flex items-center gap-2">
                                                2. Matching Pairs *
                                            </Label>
                                            <Button type="button" variant="outline" size="sm" onClick={addOption} className="h-8 text-xs bg-white hover:bg-slate-50">
                                                <Plus className="h-3 w-3 mr-1" /> Add Pair
                                            </Button>
                                        </div>

                                        <p className="text-xs text-slate-500 mb-2">
                                            Enter matching pairs in the format: "Item A = Item B" (e.g., "Paris = France")
                                        </p>

                                        <div className="space-y-3">
                                            {options.map((option, index) => (
                                                <div key={option.id} className="flex items-center gap-3 bg-purple-50/50 p-3 rounded-lg border border-purple-200">
                                                    <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border-2 border-purple-300">
                                                        <span className="text-xs font-medium text-purple-600">{index + 1}</span>
                                                    </div>

                                                    <Input
                                                        placeholder={`Pair ${index + 1}: Left item = Right item`}
                                                        value={option.option_text || ""}
                                                        onChange={(e) => {
                                                            const newOptions = options.map((opt) => opt.id === option.id ? { ...opt, option_text: e.target.value } : opt);
                                                            setOptions(newOptions);
                                                        }}
                                                        className="flex-1 border-purple-200 bg-purple-50/30"
                                                    />

                                                    <Button type="button" variant="ghost" size="icon" onClick={() => removeOption(option.id as number)} disabled={options.length <= 2} className="text-slate-400 hover:text-red-500">
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            ))}
                                        </div>

                                        <div className="mt-3 p-3 bg-purple-50 border border-purple-200 rounded-lg">
                                            <p className="text-xs text-purple-800">
                                                <strong>Format:</strong> Use "=" to separate left and right items. Example: "Capital = Paris" or "2+2 = 4"
                                            </p>
                                        </div>
                                    </div>
                                )}

                                {/* Essay */}
                                {questionType === "essay" && (
                                    <div className="space-y-3 pt-4 border-t border-slate-100">
                                        <Label className="text-sm font-semibold flex items-center gap-2">
                                            2. Essay Settings
                                        </Label>

                                        <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                                            <p className="text-sm text-green-800 mb-2">
                                                <strong>Essay Question:</strong> Students will provide written answers.
                                            </p>
                                            <p className="text-xs text-green-700">
                                                No answer options needed. Students will type their response during the exam.
                                            </p>
                                        </div>
                                    </div>
                                )}

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
                                    <div className="space-y-2">
                                        <Label htmlFor="topic" className="text-sm font-semibold">3. Topic *</Label>
                                        <Select value={topicName} onValueChange={setTopicName}>
                                            <SelectTrigger className="h-10 border-blue-200 focus-visible:ring-blue-500">
                                                <SelectValue placeholder="Select a topic..." />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {topics.map((topic) => (
                                                    <SelectItem key={topic.id} value={topic.name || topic.topic_name || ''}>
                                                        {topic.name || topic.topic_name}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        <p className="text-[10px] text-slate-500">Select from existing topics. Auto-saves for next question.</p>
                                    </div>
                                </div>

                                <div className="space-y-3 pt-2">
                                    <Label htmlFor="explanation" className="text-sm font-semibold">4. Explanation *</Label>
                                    <Textarea
                                        id="explanation"
                                        placeholder="Explain why the answer is correct (shown to students after exam)..."
                                        value={explanation}
                                        onChange={(e) => setExplanation(e.target.value)}
                                        rows={2}
                                        className="border-blue-200 focus-visible:ring-blue-500 bg-white"
                                    />
                                </div>

                            </CardContent>
                        </Card>

                        {/* 2. OPTIONAL SETTINGS (REMEMBERED & MISC) */}
                        <Card className="border-slate-200 shadow-sm opacity-90 hover:opacity-100 transition-opacity">
                            <CardHeader className="pb-3 border-b border-slate-100">
                                <CardTitle className="flex items-center justify-between text-slate-700 text-sm font-medium">
                                    <div className="flex items-center gap-2">
                                        <Settings className="h-4 w-4 text-slate-500" />
                                        Extra Settings (Auto-Saved)
                                    </div>
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="pt-4 space-y-6">

                                {/* Auto-Saved Defaults */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="question_type" className="text-xs text-slate-500">Question Type</Label>
                                        <select
                                            id="question_type"
                                            className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-sm focus:ring-blue-500"
                                            value={questionType}
                                            onChange={(e) => setQuestionType(e.target.value as any)}
                                        >
                                            <option value="multiple_choice">Multiple Choice</option>
                                            <option value="true_false">True / False</option>
                                            <option value="blank">Fill in the Blank</option>
                                            <option value="matching">Matching</option>
                                            <option value="essay">Essay</option>
                                        </select>
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="points" className="text-xs text-slate-500">Weight / Points</Label>
                                        <Input
                                            id="points"
                                            type="number"
                                            min={1}
                                            value={points}
                                            onChange={(e) => setPoints(Number(e.target.value))}
                                            className="h-9 bg-white text-sm focus-visible:ring-blue-500"
                                        />
                                    </div>
                                </div>

                                {/* Optional Media */}
                                <div className="pt-4 border-t border-slate-100">
                                    <div className="space-y-2">
                                        <Label className="text-xs text-slate-500">Question Image (Optional)</Label>
                                        <div className="border border-dashed border-slate-300 rounded-lg p-3 bg-slate-50">
                                            {imagePreview ? (
                                                <div className="relative">
                                                    <img src={imagePreview} alt="Preview" className="max-h-24 mx-auto rounded-md" />
                                                    <Button type="button" variant="destructive" size="sm" className="absolute -top-2 -right-2 h-6 w-6 p-0 rounded-full shadow-sm" onClick={removeImage}>×</Button>
                                                </div>
                                            ) : (
                                                <div className="text-center">
                                                    <Upload className="h-5 w-5 mx-auto text-slate-400 mb-1" />
                                                    <div className="text-xs text-slate-600">
                                                        <label htmlFor="image-upload" className="cursor-pointer text-primary hover:underline font-medium">
                                                            Upload
                                                            <input ref={fileInputRef} id="image-upload" type="file" accept="image/*" className="sr-only" onChange={handleImageChange} />
                                                        </label>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    {/* SIDEBAR: ACTIONS */}
                    <div className="space-y-6">
                        <Card className="border-green-100 shadow-sm sticky top-6">
                            <CardHeader className="pb-3 border-b border-green-50 bg-green-50/30">
                                <CardTitle className="flex items-center gap-2 text-green-800 text-base">
                                    <CheckCircle2 className="h-5 w-5 text-green-600" />
                                    Save Question
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="pt-4 space-y-3">
                                <Button
                                    className="w-full bg-blue-600 hover:bg-blue-700"
                                    variant="outline"
                                    disabled={saving}
                                    onClick={handlePreview}
                                >
                                    <Eye className="mr-2 h-4 w-4" />
                                    Preview Question
                                </Button>
                                <Button
                                    className="w-full bg-green-600 hover:bg-green-700"
                                    disabled={saving}
                                    onClick={(e) => handleSubmit(e, false)}
                                >
                                    {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                                    Save & Return
                                </Button>
                                <Button
                                    variant="outline"
                                    className="w-full border-green-200 text-green-700 hover:bg-green-50"
                                    disabled={saving}
                                    onClick={(e) => handleSubmit(e, true)}
                                >
                                    {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
                                    Save & Add Another
                                </Button>
                                <Button
                                    variant="ghost"
                                    className="w-full text-slate-500"
                                    onClick={() => router.back()}
                                >
                                    Cancel
                                </Button>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </form>

            {/* Preview Dialog */}
            <Dialog open={isPreviewDialogOpen} onOpenChange={setIsPreviewDialogOpen}>
                <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Eye className="h-5 w-5" />
                            Question Preview
                        </DialogTitle>
                        <DialogDescription>
                            Review how your question will appear to students
                        </DialogDescription>
                    </DialogHeader>
                    
                    <div className="space-y-6">
                        {/* Question Header */}
                        <div className="border-b pb-4">
                            <div className="flex items-center gap-2 text-sm text-slate-500 mb-2">
                                <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs font-medium">
                                    {questionType.replace('_', ' ').toUpperCase()}
                                </span>
                                <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-xs font-medium">
                                    {points} {points === 1 ? 'Point' : 'Points'}
                                </span>
                                {topicName && (
                                    <span className="px-2 py-1 bg-purple-100 text-purple-700 rounded text-xs font-medium">
                                        Topic: {topicName}
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Question Text */}
                        <div className="space-y-3">
                            <h3 className="font-semibold text-lg">Question:</h3>
                            <div className="p-4 bg-slate-50 rounded-lg border">
                                <p className="text-base whitespace-pre-wrap">{questionText || "No question text provided"}</p>
                                {imagePreview && (
                                    <div className="mt-3">
                                        <img 
                                            src={imagePreview} 
                                            alt="Question image" 
                                            className="max-w-full h-auto rounded border"
                                        />
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Answer Options */}
                        {(questionType === "multiple_choice" || questionType === "true_false") && (
                            <div className="space-y-3">
                                <h3 className="font-semibold text-lg">Answer Options:</h3>
                                <div className="space-y-2">
                                    {options.filter(o => o.option_text && o.option_text.trim()).map((option, index) => (
                                        <div 
                                            key={option.id} 
                                            className={`p-3 rounded-lg border flex items-center gap-3 ${
                                                option.is_correct 
                                                    ? 'bg-green-50 border-green-200' 
                                                    : 'bg-white border-slate-200'
                                            }`}
                                        >
                                            <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                                                option.is_correct 
                                                    ? 'bg-green-500 border-green-500' 
                                                    : 'border-slate-300'
                                            }`}>
                                                {option.is_correct && (
                                                    <div className="w-2 h-2 rounded-full bg-white" />
                                                )}
                                            </div>
                                            <span className={`flex-1 ${
                                                option.is_correct ? 'font-medium text-green-800' : 'text-slate-700'
                                            }`}>
                                                {String.fromCharCode(65 + index)}. {option.option_text || ""}
                                            </span>
                                            {option.is_correct && (
                                                <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded">
                                                    Correct Answer
                                                </span>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Fill in the Blank */}
                        {questionType === "blank" && (
                            <div className="space-y-3">
                                <h3 className="font-semibold text-lg">Answer:</h3>
                                <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                                    <p className="text-blue-800 font-medium">
                                        Answer: {options[0]?.option_text || "No answer provided"}
                                    </p>
                                </div>
                                {options[0]?.option_text && (
                                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                                        <p className="text-xs text-amber-800">
                                            <strong>Preview:</strong> "{questionText.replace(/_______/g, `<span class="font-bold text-blue-600">${options[0].option_text}</span>`)}"
                                        </p>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Matching */}
                        {questionType === "matching" && (
                            <div className="space-y-3">
                                <h3 className="font-semibold text-lg">Matching Pairs:</h3>
                                <div className="space-y-2">
                                    {options.filter(o => o.option_text && o.option_text.trim()).map((option, index) => {
                                        const [left, right] = (option.option_text || '').split('=', 2);
                                        return (
                                            <div key={option.id} className="p-3 bg-purple-50 rounded-lg border border-purple-200">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-6 h-6 rounded-full bg-purple-500 text-white flex items-center justify-center text-xs font-medium">
                                                        {index + 1}
                                                    </div>
                                                    <div className="flex-1">
                                                        <span className="font-medium text-purple-800">{left?.trim()}</span>
                                                        <span className="mx-2 text-purple-600">=</span>
                                                        <span className="text-purple-700">{right?.trim()}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Essay Type */}
                        {questionType === "essay" && (
                            <div className="space-y-3">
                                <h3 className="font-semibold text-lg">Answer:</h3>
                                <div className="p-4 bg-slate-50 rounded-lg border">
                                    <p className="text-slate-500 italic">Student will provide a written answer...</p>
                                </div>
                            </div>
                        )}

                        {/* Explanation */}
                        {explanation && (
                            <div className="space-y-3 border-t pt-4">
                                <h3 className="font-semibold text-lg">Explanation:</h3>
                                <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                                    <p className="text-sm whitespace-pre-wrap">{explanation}</p>
                                </div>
                            </div>
                        )}

                        {/* Missing Fields Warning */}
                        {!topicName.trim() || !explanation.trim() || (
                            questionType !== "essay" && 
                            questionType !== "blank" &&
                            !options.some(o => o.is_correct && o.option_text && o.option_text.trim())
                        ) || (
                            questionType === "blank" &&
                            !options.some(o => o.option_text && o.option_text.trim())
                        ) ? (
                            <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                                <p className="text-sm text-yellow-800">
                                    <strong>Note:</strong> Some required fields are missing. Complete all fields before saving.
                                </p>
                            </div>
                        ) : (
                            <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                                <p className="text-sm text-green-800">
                                    <strong>Ready to save!</strong> This question looks complete.
                                </p>
                            </div>
                        )}
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
