"use client";

import React, { useEffect, useState, useRef } from "react";
import { useRouter, useParams } from "next/navigation";
import { questionApi, examApi, questionOptionApi, examQuestionApi, teacherApi, adminApi, encoderApi, passageApi, questionQualityApi, type Exam, type Question, type QuestionOption, type Passage, type QuestionQuality } from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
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
import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
} from "@/components/ui/tabs";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Plus, Trash2, CheckCircle2, HelpCircle, Upload, Settings, RotateCcw, Eye, FileText, Shuffle, Save, BookOpen as BookOpenIcon, AlertCircle, X } from "lucide-react";
import { InstructionManager } from "@/components/admin/InstructionManager";
import { QuestionQualityPanel } from "@/components/questions/QuestionQualityPanel";
import { BulkImageUploader } from "@/components/questions/BulkImageUploader";

export interface QuestionEditorProps {
    examId?: number | null;
    questionId?: number | null;
    inModal?: boolean;
    onSuccess?: () => void;
    onCancel?: () => void;
}

export default function QuestionEditor({ examId: propExamId, questionId: propQuestionId, inModal, onSuccess, onCancel }: QuestionEditorProps) {
    const router = useRouter();
    const params = useParams();
    const examId = propExamId || Number(params?.id);
    const questionId = propQuestionId || Number(params?.question_id);
    const isEditMode = !!questionId;
    const { user } = useAuthStore();

    // Ensure component only runs on client side
    const [isMounted, setIsMounted] = useState(false);
    
    // All other hooks must be declared before any conditional returns
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    // Shuffle Config (NEW)
    const [shuffleMode, setShuffleMode] = useState<"none" | "all" | "partial" | "group">("none");
    const [shuffleSelectedOptions, setShuffleSelectedOptions] = useState<number[]>([]);
    const [shuffleGroups, setShuffleGroups] = useState<{ id: string, name: string, options: number[] }[]>([]);
    const [shuffleWithinGroups, setShuffleWithinGroups] = useState<boolean>(true);
    const [savingShuffleRule, setSavingShuffleRule] = useState<boolean>(false);
    const [exam, setExam] = useState<Exam | null>(null);
    const [existingQuestion, setExistingQuestion] = useState<Question | null>(null);
    const [isPreviewDialogOpen, setIsPreviewDialogOpen] = useState(false);

    // Question Quality
    const [questionQuality, setQuestionQuality] = useState<QuestionQuality | null>(null);
    const [qualityLoading, setQualityLoading] = useState(false);

    // Passage States (NEW)
    const [isPassageBased, setIsPassageBased] = useState(false);
    const [passages, setPassages] = useState<any[]>([]);
    const [selectedPassageId, setSelectedPassageId] = useState<number | "new" | null>(null);
    const [newPassageTitle, setNewPassageTitle] = useState("");
    const [newPassageContent, setNewPassageContent] = useState("");
    const [loadingPassages, setLoadingPassages] = useState(false);

    // Settings (Persistent for Rapid Encoding)
    const [questionType, setQuestionType] = useState<"multiple_choice" | "true_false" | "essay" | "matching" | "blank">("multiple_choice");
    const [points, setPoints] = useState<number>(1);

    // Question Specific Data (Cleared after saving)
    const [questionText, setQuestionText] = useState("");
    const [explanation, setExplanation] = useState("");
    const [questionMode, setQuestionMode] = useState<"text" | "image">("text");
    const [questionImages, setQuestionImages] = useState<File[]>([]);
    const [imagePreviews, setImagePreviews] = useState<string[]>([]);
    const [imageFilenames, setImageFilenames] = useState<string[]>([]);
    const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(null);
    const [uploadErrors, setUploadErrors] = useState<string[]>([]);
    const [expectedAnswer, setExpectedAnswer] = useState("");
    const [showInstructions, setShowInstructions] = useState(false);
    const [showPassage, setShowPassage] = useState(false);
    const [groupId, setGroupId] = useState<number | null>(null); // Added this
    const [bloomLevel, setBloomLevel] = useState("");
    const [showExplanation, setShowExplanation] = useState(false);
    const [showSettings, setShowSettings] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Matching questions structure: Column A questions with global options pool
    const [matchingQuestions, setMatchingQuestions] = useState<Array<{
        id: number;
        question_text: string; // Column A item
        question_image?: File | null; // Optional image for Column A
        image_preview?: string | null; // Preview URL for image
        topic_name?: string; // Individual topic for each question
        explanation?: string; // Individual explanation for each question
    }>>([
        {
            id: 1,
            question_text: "",
        },
        {
            id: 2,
            question_text: "",
        }
    ]);

    // Global options pool for all matching questions with letter identification
    const [globalOptions, setGlobalOptions] = useState<Array<{
        id: number;
        option_text: string;
        letter: string; // A, B, C, D, etc.
    }>>([
        { id: 1, option_text: "", letter: "A" },
        { id: 2, option_text: "", letter: "B" },
        { id: 3, option_text: "", letter: "C" },
        { id: 4, option_text: "", letter: "D" }
    ]);

    // Correct answers mapping: question_id -> letter (not option_id)
    const [correctAnswers, setCorrectAnswers] = useState<Map<number, string>>(new Map());

    // Sequential workflow state for matching questions
    type MatchingStep = "questions" | "options" | "answers";
    const [matchingStep, setMatchingStep] = useState<MatchingStep>("questions");
    
    // NEW: Choose between backend format (single question) or frontend format (multiple questions)
    const [matchingFormat, setMatchingFormat] = useState<"backend_pairs" | "frontend_individual">("frontend_individual");
    const [completedQuestions, setCompletedQuestions] = useState<Array<{
        id: number;
        question_text: string;
        image_preview?: string | null; // Preview URL for image
        topic_name?: string; // Individual topic for each question
        explanation?: string; // Individual explanation for each question
    }>>([]);

    // Keep original options for other question types
    const [options, setOptions] = useState<Partial<QuestionOption>[]>([
        { id: 1 as any, option_text: "", is_correct: false, column_a: "", column_b: "" },
        { id: 2 as any, option_text: "", is_correct: false, column_a: "", column_b: "" },
        { id: 3 as any, option_text: "", is_correct: false, column_a: "", column_b: "" },
        { id: 4 as any, option_text: "", is_correct: false, column_a: "", column_b: "" },
    ]);

    const fetchPassages = async () => {
        try {
            setLoadingPassages(true);
            const response = await passageApi.getAllSimple();
            const passageList = response.data || response;
            setPassages(Array.isArray(passageList) ? passageList : []);
        } catch (err) {
            console.error("Failed to fetch passages:", err);
        } finally {
            setLoadingPassages(false);
        }
    };

    const fetchQuestionQuality = async (qId: number) => {
        try {
            setQualityLoading(true);
            const result = await questionQualityApi.getAll({ page: 1, limit: 500 });
            const data = result?.data || result || [];
            const items = Array.isArray(data) ? data : [];
            const match = items.find((item: any) => item.question_id === qId);
            if (match) {
                setQuestionQuality(match);
            }
        } catch (err) {
            console.error("Failed to fetch question quality:", err);
        } finally {
            setQualityLoading(false);
        }
    };

    const fetchData = async () => {
        try {
            setLoading(true);
            
            // Try to fetch exam data (topics no longer needed since we use text input)
            let examData: Exam | null = null;
            
            try {
                examData = await examApi.getById(examId);
            } catch (examErr: any) {
                console.error("Failed to fetch exam details:", examErr);
                
                // Check if it's a permission issue
                if (examErr.status === 403 || examErr.message?.includes('Unauthorized')) {
                    toast.error("You don't have permission to access this exam. Please check your permissions.");
                } else if (examErr.status === 404) {
                    toast.error("Exam not found. Please check the exam ID and try again.");
                } else {
                    toast.error("Failed to load exam details. Please try again later.");
                }
                
                // Create a minimal exam object to prevent page crashes
                examData = {
                    id: examId,
                    exam_title: "Unknown Exam",
                    description: "",
                    category_id: 0,
                    creator_id: 0,
                    is_active: true,
                    total_time: 0,
                    created_at: new Date().toISOString()
                };
            }
            
            setExam(examData);
            
            // Auto-set question mode based on exam configuration
            if (examData && String(examData.id) === String(examId)) {
                // If exam is configured for image-based mode, auto-set question mode
                // The backend may store this under question_mode, exam_mode.name,
                // exam_mode.slug, or mode — handle all shapes defensively.
                const rawMode = (examData as any).question_mode
                    || (examData as any).exam_mode?.slug
                    || (examData as any).exam_mode?.name
                    || (examData as any).mode;
                const examMode = typeof rawMode === "string"
                    ? rawMode.toLowerCase()
                    : "";
                if (examMode.includes("image") && !isEditMode) {
                    setQuestionMode("image");
                    setShowSettings(true); // Auto-expand settings to show image upload
                }
            }

            // Fetch passages
            await fetchPassages();

            // Fetch existing question data if in edit mode
            if (isEditMode && questionId) {
                try {
                    const questionData = await questionApi.getById(questionId);
                    setExistingQuestion(questionData);

                    // Populate form with existing question data
                    if (questionData) {
                        setQuestionText(questionData.question_text);
                        setExplanation(questionData.explanation || "");
                        setBloomLevel(questionData.bloom_level || "");
                        setQuestionType(questionData.question_type as any);
                        setPoints(questionData.points || 1);
                        if (questionData.question_image) {
                            setImagePreviews([questionData.question_image]);
                        }

                        if (questionData.passage_id) {
                            setIsPassageBased(true);
                            setSelectedPassageId(questionData.passage_id);
                        }

                        // Load options - either from question data or fetch separately
                        let questionOptions = questionData.options;
                        if (!questionOptions || questionOptions.length === 0) {
                            try {
                                questionOptions = await questionOptionApi.getByQuestion(questionId);
                            } catch (optErr) {
                                console.warn("Could not fetch question options:", optErr);
                            }
                        }

                        if (questionOptions && questionOptions.length > 0) {
                            setOptions(questionOptions.map((opt: QuestionOption) => ({
                                id: opt.id,
                                option_text: opt.option_text || "",
                                is_correct: opt.is_correct || false,
                                column_a: opt.column_a || "",
                                column_b: opt.column_b || "",
                            })));
                        }

                        // Fetch Shuffle Rule
                        try {
                            const rule = await questionApi.getShuffleRule(questionId);
                            if (rule && rule.shuffle_type) {
                                setShuffleMode(rule.shuffle_type as any);
                                if (rule.shuffle_type === "partial" && rule.shuffle_config?.selected_options) {
                                    setShuffleSelectedOptions(rule.shuffle_config.selected_options);
                                }
                                if (rule.shuffle_type === "group" && rule.shuffle_config?.groups) {
                                    setShuffleGroups(rule.shuffle_config.groups);
                                    setShuffleWithinGroups(rule.shuffle_config.shuffle_within_groups !== false);
                                }
                            }
                        } catch (ruleErr) {
                            console.warn("No shuffle rule found or error fetching it:", ruleErr);
                        }

                        // Fetch Question Quality
                        fetchQuestionQuality(questionId);

                    }
                } catch (qErr: any) {
                    console.error("Failed to fetch question:", qErr);
                    if (qErr.status === 404) {
                        toast.error("Question not found. It may have been deleted.");
                        router.push(`/admin/exams/${examId}/questions`);
                    } else {
                        toast.error("Failed to load question data. Please try again.");
                    }
                }
            }
            
        } catch (err: any) {
            console.error("Unexpected error in fetchData:", err);
            toast.error("An unexpected error occurred while loading the page. Please refresh and try again.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        setIsMounted(true);
    }, []);

    useEffect(() => {
        if (!examId) {
            toast.error("Invalid Exam ID");
            if (typeof window !== 'undefined') {
                router.push("/teacher/exams");
            }
            return;
        }
        fetchData();

        // Load persisted settings for rapid encoding (SSR-safe)
        const savedSettings = typeof window !== 'undefined' ? localStorage.getItem('teacher_exam_q_settings') : null;
        if (savedSettings) {
            try {
                const parsed = JSON.parse(savedSettings);
                if (parsed.questionType) setQuestionType(parsed.questionType);
                if (parsed.points) setPoints(parsed.points);
            } catch (e) { }
        }
    }, [examId, questionId, isEditMode, router]);

    // Handle switching question types
    useEffect(() => {
        if (questionType === "true_false") {
            setOptions([
                { id: 1 as any, option_text: "True", is_correct: false, column_a: "", column_b: "" },
                { id: 2 as any, option_text: "False", is_correct: false, column_a: "", column_b: "" },
            ]);
        } else if (questionType === "blank") {
            setOptions([
                { id: 1 as any, option_text: "", is_correct: false, column_a: "", column_b: "" },
            ]);
        } else if (questionType === "matching") {
            setOptions([
                { id: 1 as any, option_text: "", is_correct: false, column_a: "", column_b: "" },
                { id: 2 as any, option_text: "", is_correct: false, column_a: "", column_b: "" },
                { id: 3 as any, option_text: "", is_correct: false, column_a: "", column_b: "" },
                { id: 4 as any, option_text: "", is_correct: false, column_a: "", column_b: "" },
            ]);
        } else if (questionType === "multiple_choice" && options.length === 2 && options[0].option_text === "True") {
            setOptions([
                { id: 1 as any, option_text: "", is_correct: false, column_a: "", column_b: "" },
                { id: 2 as any, option_text: "", is_correct: false, column_a: "", column_b: "" },
                { id: 3 as any, option_text: "", is_correct: false, column_a: "", column_b: "" },
                { id: 4 as any, option_text: "", is_correct: false, column_a: "", column_b: "" },
            ]);
        }

    }, [questionType]);

    // Save settings automatically when they change (SSR-safe)
    useEffect(() => {
        if (!loading && typeof window !== 'undefined') {
            localStorage.setItem('teacher_exam_q_settings', JSON.stringify({
                questionType,
                points
            }));
        }
    }, [questionType, points, loading]);

    // Force preview dialog to update when matching state changes
    useEffect(() => {
        if (isPreviewDialogOpen && questionType === "matching") {
            // This will trigger a re-render of the preview dialog when matching state changes
            const forceUpdate = Date.now();
        }
    }, [matchingStep, matchingQuestions, globalOptions, correctAnswers, isPreviewDialogOpen, questionType]);

    // Don't render anything until mounted (after all hooks are declared)
    if (!isMounted) {
        return (
            <div className="flex h-[400px] items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    // Compress image before storing to reduce base64 size
    const compressImage = (file: File, maxWidth = 800, quality = 0.7): Promise<string> => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (event) => {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    let width = img.width;
                    let height = img.height;
                    
                    // Calculate new dimensions
                    if (width > maxWidth) {
                        height = Math.round((height * maxWidth) / width);
                        width = maxWidth;
                    }
                    
                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');
                    ctx?.drawImage(img, 0, 0, width, height);
                    
                    // Convert to compressed base64
                    const compressedBase64 = canvas.toDataURL('image/jpeg', quality);
                    resolve(compressedBase64);
                };
                img.onerror = reject;
                img.src = event.target?.result as string;
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    };

    const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;

        const newPreviews: string[] = [];
        const newImages: File[] = [];
        const newFilenames: string[] = [];

        for (const file of files) {
            if (!file.type.startsWith("image/")) {
                toast.error(`File ${file.name} is not an image`);
                continue;
            }
            if (file.size > 5 * 1024 * 1024) {
                toast.error(`Image ${file.name} is too large (> 5MB)`);
                continue;
            }
            
            try {
                // Compress image to reduce base64 size
                const compressedImage = await compressImage(file, 800, 0.7);
                newImages.push(file); // Keep original for reference
                newPreviews.push(compressedImage);
                newFilenames.push(file.name);
            } catch (error) {
                console.error("Image compression failed:", error);
                // Fallback to original
                newImages.push(file);
                const reader = new FileReader();
                reader.onloadend = () => {
                    newPreviews.push(reader.result as string);
                    newFilenames.push(file.name);
                };
                reader.readAsDataURL(file);
            }
        }
        setQuestionImages(questionMode === "image" ? [...questionImages, ...newImages] : newImages);
        setImagePreviews(questionMode === "image" ? [...imagePreviews, ...newPreviews] : newPreviews);
        setImageFilenames(questionMode === "image" ? [...imageFilenames, ...newFilenames] : newFilenames);
    };

    const removeImage = (index?: number) => {
        if (index === undefined) {
            setQuestionImages([]);
            setImagePreviews([]);
            setImageFilenames([]);
            setUploadProgress(null);
            setUploadErrors([]);
        } else {
            setQuestionImages(questionImages.filter((_, i) => i !== index));
            setImagePreviews(imagePreviews.filter((_, i) => i !== index));
            setImageFilenames(imageFilenames.filter((_, i) => i !== index));
        }
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    };

    const addOption = () => {
        if (questionType === "true_false") return; // Cannot add options to true/false
        setOptions([...options, { 
            id: Date.now() as any, 
            option_text: "", 
            is_correct: false, 
            column_a: "", 
            column_b: "" 
        }]);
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
        setOptions(options.map((opt) => ({ 
            ...opt, 
            is_correct: opt.id === id 
        })));
    };

    // Matching question management functions
    const addMatchingQuestion = () => {
        const newId = Math.max(...matchingQuestions.map(q => q.id), 0) + 1;
        setMatchingQuestions([...matchingQuestions, {
            id: newId,
            question_text: ""
        }]);
    };

    const removeMatchingQuestion = (questionId: number) => {
        if (matchingQuestions.length <= 1) {
            toast.error("At least one question is required for matching");
            return;
        }
        setMatchingQuestions(matchingQuestions.filter(q => q.id !== questionId));
        // Remove correct answer mapping for this question
        const newCorrectAnswers = new Map(correctAnswers);
        newCorrectAnswers.delete(questionId);
        setCorrectAnswers(newCorrectAnswers);
    };

    const updateMatchingQuestion = (questionId: number, text: string) => {
        setMatchingQuestions(matchingQuestions.map(q => 
            q.id === questionId ? { ...q, question_text: text } : q
        ));
    };

    const updateMatchingTopic = (questionId: number, topic: string) => {
        setMatchingQuestions(matchingQuestions.map(q => 
            q.id === questionId ? { ...q, topic_name: topic } : q
        ));
    };

    const updateMatchingExplanation = (questionId: number, explanation: string) => {
        setMatchingQuestions(matchingQuestions.map(q => 
            q.id === questionId ? { ...q, explanation: explanation } : q
        ));
    };

    // Image handling functions for matching questions
    // Global options management functions
    const addGlobalOption = () => {
        const nextLetter = String.fromCharCode(65 + globalOptions.length); // A, B, C, D, E, etc.
        setGlobalOptions([...globalOptions, { 
            id: Date.now(), 
            option_text: "", 
            letter: nextLetter 
        }]);
    };

    const removeGlobalOption = (optionId: number) => {
        if (globalOptions.length <= 1) {
            toast.error("At least one option is required");
            return;
        }
        setGlobalOptions(globalOptions.filter(o => o.id !== optionId));
        // Remove this option from any correct answer mappings
        const newCorrectAnswers = new Map(correctAnswers);
        for (const [questionId, answerLetter] of newCorrectAnswers) {
            const removedOption = globalOptions.find(o => o.id === optionId);
            if (removedOption && answerLetter === removedOption.letter) {
                newCorrectAnswers.delete(questionId);
            }
        }
        setCorrectAnswers(newCorrectAnswers);
    };

    const updateGlobalOption = (optionId: number, text: string) => {
        setGlobalOptions(globalOptions.map(o => 
            o.id === optionId ? { ...o, option_text: text } : o
        ));
    };

    const setCorrectAnswer = (questionId: number, letter: string) => {
        const newCorrectAnswers = new Map(correctAnswers);
        newCorrectAnswers.set(questionId, letter);
        setCorrectAnswers(newCorrectAnswers);
    };

    // Sequential workflow functions for matching
    const moveToOptionsStep = () => {
        const validQuestions = matchingQuestions.filter(q => q.question_text.trim());
        if (validQuestions.length === 0) {
            toast.error("Please add at least one question in Column A before proceeding");
            return;
        }
        setCompletedQuestions(validQuestions);
        setMatchingStep("options");
    };

    const moveToAnswersStep = () => {
        const validOptions = globalOptions.filter(o => o.option_text.trim());
        if (validOptions.length === 0) {
            toast.error("Please add at least one option before proceeding");
            return;
        }
        setMatchingStep("answers");
    };

    const backToQuestionsStep = () => {
        setMatchingStep("questions");
    };

    const backToOptionsStep = () => {
        setMatchingStep("options");
    };

    const getMissingFields = (): string[] => {
        const missing: string[] = [];
        
        // Correct Answer
        if (questionType === "multiple_choice" || questionType === "true_false") {
            if (!options.some(o => o.is_correct)) missing.push("Correct Answer");
        } else if (questionType === "blank") {
             if (!options.some(o => o.option_text && o.option_text.trim())) missing.push("Correct Answer");
        } else if (questionType === "matching") {
            // Check correct answers for matching
            const allQuestionsHaveCorrectAnswer = completedQuestions.every(q => 
                correctAnswers.has(q.id)
            );
            if (!allQuestionsHaveCorrectAnswer) missing.push("Correct Answer");
        }

        // Explanation is optional now - removed check
        // Bloom Level is optional now - removed check

        return missing;
    };

    const validateForm = (): boolean => {
        if (questionMode === "image") {
            if (imagePreviews.length === 0) {
                toast.error("Please upload at least one image for Image Mode");
                return false;
            }
            return true;
        }

        if (questionType === "matching") {
            // For matching questions, ensure at least one question and one option exist
            const hasValidQuestion = matchingQuestions.some(q => q.question_text.trim());
            const hasValidOption = globalOptions.some(o => o.option_text.trim());
            
            if (!hasValidQuestion) {
                toast.error("Please add at least one question in Column A");
                return false;
            }
            
            if (!hasValidOption) {
                toast.error("Please add at least one option in Column B");
                return false;
            }
            
            // Ensure each question has a correct answer assigned
            const allQuestionsHaveCorrectAnswer = completedQuestions.every(q => 
                correctAnswers.has(q.id)
            );
            if (!allQuestionsHaveCorrectAnswer) {
                toast.error("Please assign a correct answer for each question");
                return false;
            }
        } else {
            if (!questionText.trim()) {
                toast.error("Please enter question text");
                return false;
            }

            // Validation for correct answer
            if (questionType === "multiple_choice" || questionType === "true_false") {
                const hasCorrectAnswer = options.some(o => o.is_correct);
                if (!hasCorrectAnswer) {
                    toast.error("Please mark at least one option as the correct answer");
                    return false;
                }
            } else if (questionType === "blank") {
                const hasAnswer = options.some(o => o.option_text && o.option_text.trim());
                if (!hasAnswer) {
                    toast.error("Please provide an answer for the fill-in-the-blank question");
                    return false;
                }
            }
        }

        // Explanation is optional - removed validation check
        return true;
    };

    const validateFormForPreview = (): boolean => {
        // For matching questions, allow preview at any step to show progress
        if (questionType === "matching") {
            // Always allow preview for matching questions to show current progress
            return true;
        }
        
        // For other question types, require question text
        if (questionMode === "text" && !questionText.trim()) {
            toast.error("Please enter question text to preview");
            return false;
        }
        
        if (questionMode === "image" && imagePreviews.length === 0) {
            toast.error("Please upload at least one image to preview");
            return false;
        }
        
        return true;
    };

    const handlePreview = (e?: React.MouseEvent) => {
        // Prevent any default behavior that might cause page refresh
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        
        if (!validateFormForPreview()) return;
        
        // Force a small delay to ensure all state updates are captured
        setTimeout(() => {
            setIsPreviewDialogOpen(true);
        }, 10);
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
            // Reset matching questions to initial state and workflow
            setMatchingStep("questions");
            setCompletedQuestions([]);
            setCorrectAnswers(new Map());
            setMatchingQuestions([
                { id: Date.now(), question_text: "" },
                { id: Date.now() + 1, question_text: "" }
            ]);
            setGlobalOptions([
                { id: Date.now() + 2, option_text: "", letter: "A" },
                { id: Date.now() + 3, option_text: "", letter: "B" },
                { id: Date.now() + 4, option_text: "", letter: "C" },
                { id: Date.now() + 5, option_text: "", letter: "D" }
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

    // NEW: Handler functions for matching question formats
    const handleBackendMatchingFormat = async (addAnother: boolean = false, finalPassageId: number | null = null) => {
        // BACKEND FORMAT: Create single question with matching_pairs
        // Create matching pairs from current data
        const matchingPairs = completedQuestions.map(q => {
            const correctLetter = correctAnswers.get(q.id);
            const correctOption = globalOptions.find(o => o.letter === correctLetter);
            return {
                left_item: q.question_text,
                right_item: correctOption?.option_text || ""
            };
        }).filter(pair => pair.left_item && pair.right_item);

        if (matchingPairs.length === 0) {
            toast.error("Please complete at least one matching pair before submitting.");
            setSaving(false);
            return;
        }

        // Create single question with matching_pairs
        const questionData: any = {
            question_text: "Match the following items with their correct answers",
            question_type: "matching",
            exam_id: examId,
            created_by: user?.id,
            points: points || matchingPairs.length,
            explanation: explanation || undefined,
            approved: true,
            passage_id: finalPassageId,
            matching_pairs: matchingPairs,
            // Inherit curriculum from exam
            course_id: (exam as any)?.course_id || undefined,
            chapter_id: (exam as any)?.chapter_id || undefined,
            topic_id: (exam as any)?.topic_id || undefined,
        };

        try {
            let savedQuestion;
            if (isEditMode && questionId) {
                savedQuestion = await questionApi.update(questionId, questionData);
            } else {
                const rawRole = (user?.role as any)?.slug || user?.role || "";
                const userRole = typeof rawRole === 'string' ? rawRole.toLowerCase() : "";
                const isAdminPath = typeof window !== 'undefined' && window.location.pathname.includes('/admin');
                if (isAdminPath || userRole === 'admin' || userRole === 'encoder') {
                    savedQuestion = await questionApi.create(questionData);
                } else {
                    const result = await teacherApi.addQuestionsToExam(examId, {
                        questions: [{ ...questionData }]
                    });
                    savedQuestion = Array.isArray(result) ? result[0] : result;
                }
            }

            toast.success(`Successfully created matching question with ${matchingPairs.length} pairs!`);
            
            if (addAnother) {
                resetFormFields();
                if (typeof window !== 'undefined') {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                }
                if (onSuccess) onSuccess();
            } else {
                if (onSuccess) {
                    onSuccess();
                } else if (typeof window !== 'undefined' && examId) {
                    const pathParts = typeof window !== 'undefined' ? window.location.pathname.split('/') : [];
                    const isAdmin = pathParts.includes('admin');
                    const baseUrl = isAdmin ? '/admin' : '/teacher';
                    router.push(`${baseUrl}/exams/${examId}/questions`);
                    router.refresh();
                }
            }
        } catch (error: any) {
            console.error('Error creating backend matching question:', error);
            toast.error(error.message || 'Failed to create matching question. Please try again.');
        } finally {
            setSaving(false);
        }
    };

    const handleFrontendMatchingFormat = async (addAnother: boolean = false, finalPassageId: number | null = null) => {
        // FRONTEND FORMAT: Create multiple questions using new bulk endpoint
        // Create multiple questions from Column A items using new bulk endpoint
        const validGlobalOptions = globalOptions.filter(o => o.option_text.trim());
        
        // Prepare questions array for bulk creation
        const questionsPayload = [];
        
        for (const matchingQuestion of completedQuestions) {
            if (!matchingQuestion.question_text.trim()) continue;
            
            let questionData: any = {
                question_text: matchingQuestion.question_text,
                question_type: "matching",
                exam_id: examId,
                created_by: user?.id,
                points: points || 1,
                explanation: matchingQuestion.explanation?.trim() || explanation || undefined,
                approved: true,
                passage_id: finalPassageId,
                // Inherit curriculum from exam
                course_id: (exam as any)?.course_id || undefined,
                chapter_id: (exam as any)?.chapter_id || undefined,
                topic_id: (exam as any)?.topic_id || undefined,
            };

            if (matchingQuestion.image_preview && matchingQuestion.image_preview.startsWith('data:image')) {
                questionData.question_image = matchingQuestion.image_preview;
            }
            
            // Add options to the question data
            if (validGlobalOptions.length > 0) {
                questionData.options = validGlobalOptions.map(o => ({
                    option_text: o.option_text,
                    is_correct: correctAnswers.get(matchingQuestion.id) === o.letter
                }));
            }
            
            questionsPayload.push(questionData);
        }

        // Create each question individually (bulk endpoint not available on backend)
        let savedQuestions: any[];
        if (isEditMode && questionId) {
            savedQuestions = [await questionApi.update(questionId, questionsPayload[0])];
        } else {
            savedQuestions = await Promise.all(
                questionsPayload.map((qData) => questionApi.create(qData))
            );
        }
        
        if (!savedQuestions || savedQuestions.length === 0) {
            throw new Error("Failed to create matching questions");
        }

        const createdQuestions = savedQuestions.map((q: any) => q.id);

        toast.success(`Successfully created ${createdQuestions.length} matching questions!`);
        
        if (addAnother) {
            resetFormFields();
            if (typeof window !== 'undefined') {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
            if (onSuccess) onSuccess();
        } else {
            if (onSuccess) {
                onSuccess();
            } else if (typeof window !== 'undefined' && examId) {
                const pathParts = typeof window !== 'undefined' ? window.location.pathname.split('/') : [];
                const isAdmin = pathParts.includes('admin');
                const baseUrl = isAdmin ? '/admin' : '/teacher';
                router.push(`${baseUrl}/exams/${examId}/questions`);
                router.refresh();
            }
        }
        
        setSaving(false);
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

if (questionMode === "image") {
                // Bulk creation with progress tracking and partial failure handling
                if (questionImages.length === 0) {
                    toast.error("Please upload at least one image");
                    setSaving(false);
                    return;
                }
                
                setUploadProgress({ done: 0, total: questionImages.length });
                setUploadErrors([]);
                
                const results: Array<{ success: boolean; index: number; error?: string }> = [];
                let successCount = 0;
                
                for (let i = 0; i < questionImages.length; i++) {
                    const index = i;
                    try {
                        const qData: any = {
                            question_text: "Image-based question",
                            question_type: "multiple_choice",
                            exam_id: examId,
                            created_by: user.id,
                            points: points || 1,
                            question_image: imagePreviews[index],
                            approved: true,
                            options: [],
                            course_id: (exam as any)?.course_id || undefined,
                            chapter_id: (exam as any)?.chapter_id || undefined,
                            topic_id: (exam as any)?.topic_id || undefined,
                        };
                        await questionApi.create(qData);
                        results.push({ success: true, index });
                        successCount++;
                    } catch (err: any) {
                        const errMsg = err.message || `Failed to upload image ${index + 1}`;
                        results.push({ success: false, index, error: errMsg });
                        setUploadErrors(prev => [...prev, `Image ${index + 1} (${imageFilenames[index] || 'unknown'}): ${errMsg}`]);
                    }
                    setUploadProgress({ done: i + 1, total: questionImages.length });
                }
                
                setUploadProgress(null);
                
                if (successCount === 0) {
                    toast.error(`All ${questionImages.length} uploads failed. Please check the errors and try again.`);
                } else if (successCount < questionImages.length) {
                    toast.warning(`${successCount} of ${questionImages.length} images uploaded successfully. ${questionImages.length - successCount} failed.`);
                } else {
                    toast.success(`Successfully created ${successCount} image-based questions!`);
                }
                
                if (onSuccess) onSuccess();
                else router.push(`/admin/exams/${examId}/questions`);
                return;
            }

            let finalPassageId = isPassageBased ? (selectedPassageId === "new" ? null : selectedPassageId as number) : null;


            // Handle new passage creation
            if (isPassageBased && selectedPassageId === "new") {
                if (!newPassageContent.trim()) {
                    toast.error("Please enter passage content");
                    setSaving(false);
                    return;
                }
                try {
                    const passage = await passageApi.create({
                        title: newPassageTitle || "Untitled Passage",
                        content: newPassageContent
                    });
                    finalPassageId = passage.id;
                    // Refresh passages list
                    fetchPassages();
                    // Set as selected for next questions
                    setSelectedPassageId(passage.id);
                } catch (pErr) {
                    console.error("Failed to create passage:", pErr);
                    toast.error("Failed to create new passage");
                    setSaving(false);
                    return;
                }
            }

            if (questionType === "matching") {
                // MATCHING QUESTION HANDLING - Support both formats
                // Handle format choice
                if (matchingFormat === "backend_pairs") {
                    // BACKEND FORMAT: Create single question with matching_pairs
                    await handleBackendMatchingFormat(addAnother, finalPassageId);
                    return;
                }

                // FRONTEND FORMAT: Create multiple questions (original logic)
                await handleFrontendMatchingFormat(addAnother, finalPassageId);
                return;
            } else {
                // NON-MATCHING QUESTION HANDLING - Single question creation
                // 1. Create/Update Question
                const optionsPayload = options
                    .filter((o) => o.option_text && o.option_text.trim())
                    .map((o) => ({
                        option_text: o.option_text,
                        is_correct: o.is_correct
                    }));

                const questionData: any = {
                    question_text: questionText,
                    question_type: questionType,
                    exam_id: examId,
                    created_by: user.id,
                    points: points || 1,
                    explanation: explanation || undefined,
                    bloom_level: bloomLevel || undefined,
                    approved: true,
                    passage_id: finalPassageId,
                    options: (questionType === "multiple_choice" || questionType === "true_false" || questionType === "blank") ? optionsPayload : undefined,
                    answer: questionType === "essay" ? (expectedAnswer?.trim() || undefined) : undefined,
                    // Inherit curriculum from exam if question doesn't already have it
                    course_id: (exam as any)?.course_id || undefined,
                    chapter_id: (exam as any)?.chapter_id || undefined,
                    topic_id: (exam as any)?.topic_id || undefined,
                };

                // Use compressed image from preview (already base64)
                if (imagePreviews.length > 0 && imagePreviews[0].startsWith('data:image')) {
                    questionData.question_image = imagePreviews[0];
                }
                

                let savedQuestion;
                if (isEditMode && questionId) {
                    savedQuestion = await questionApi.update(questionId, questionData);
                } else {
                    // Use role-based API for creating questions
                    const rawRole = (user?.role as any)?.slug || user?.role || "";
                    const userRole = typeof rawRole === 'string' ? rawRole.toLowerCase() : "";
                    const isAdminPath = typeof window !== 'undefined' && window.location.pathname.includes('/admin');
                    if (isAdminPath || userRole === 'admin' || userRole === 'encoder') {
                        // Admin and encoder use the standard API which internally handles the exam attachment
                        savedQuestion = await questionApi.create(questionData);
                    } else {
                        // Teachers use teacher API
                        const examQuestionData = {
                            questions: [{
                                ...questionData,
                            }]
                        };
                        const result = await teacherApi.addQuestionsToExam(examId, examQuestionData);
                        savedQuestion = Array.isArray(result) ? result[0] : result;
                    }
                }

                // Handle both direct response and wrapped response format
                // teacherApi.addQuestionsToExam returns an array of questions
                console.log("[Debug] Saved Question Response:", savedQuestion);
                
                let savedQuestionId: number | undefined;
                
                // Inspect response structure
                if (Array.isArray(savedQuestion)) {
                    savedQuestionId = savedQuestion[0]?.id;
                } else if (savedQuestion && typeof savedQuestion === 'object') {
                    // Check for standard Laravel/API response shapes
                    savedQuestionId = savedQuestion.id 
                        || savedQuestion.data?.id 
                        || savedQuestion.question?.id 
                        || savedQuestion.questions?.[0]?.id;
                }
                
                if (!savedQuestionId) {
                    console.error("[Debug] Could not extract ID from response. Full response:", savedQuestion);
                    throw new Error(isEditMode ? "Failed to update the question record" : "Failed to create the question record (ID missing in response)");
                }

                toast.success(isEditMode ? "Question updated successfully!" : "Question created and linked to exam!");

                if (isEditMode && savedQuestionId) {
                    fetchQuestionQuality(savedQuestionId);
                }

                if (addAnother) {
                    resetFormFields();
                    if (typeof window !== 'undefined') {
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                    if (onSuccess) onSuccess();
                } else {
                    if (onSuccess) {
                        onSuccess();
                    } else if (typeof window !== 'undefined' && examId) {
                        const pathParts = typeof window !== 'undefined' ? window.location.pathname.split('/') : [];
                        const isAdmin = pathParts.includes('admin');
                        const baseUrl = isAdmin ? '/admin' : '/teacher';
                        router.push(`${baseUrl}/exams/${examId}/questions`);
                        router.refresh();
                    }
                }
            }
        } catch (error: any) {
            console.error('[QuestionEditor] Error saving question:', error);
            console.error('[QuestionEditor] Error details:', {
                message: error.message,
                status: error.status,
                statusText: error.statusText,
                data: error.errors || error,
                response: error.response // Attempt to capture raw response if available in error
            });
            
            // Extract more granular error details from the API
            let errorMsg = error.message || (isEditMode ? "Failed to update question" : "Failed to create question");
            
            if (error.errors) {
                // If the API provided field-specific validation errors (e.g., from Laravel)
                // join them into a readable message.
                const messages = Object.values(error.errors)
                    .flat()
                    .join(", ");
                errorMsg = `Validation error: ${messages}`;
            } else if (error.status === 500) {
                errorMsg = "Server error (500): The backend encountered an error. Please check server logs.";
            } else if (error.status === 405) {
                errorMsg = `Method not allowed (405): The API endpoint doesn't support this operation.`;
            } else if (error.status === 404) {
                errorMsg = "API endpoint not found (404).";
            }
            
            const sanitizeMessage = (message: string) => {
                return message
                    .replace(/[a-f0-9]{40,}/gi, '[DATA]')
                    .slice(0, 300);
            };
            const safeMessage = sanitizeMessage(errorMsg);
            toast.error(safeMessage);
        } finally {
            setSaving(false);
        }
    };

    const handleSaveShuffleRule = async () => {
        if (!isEditMode || !questionId) {
            toast.error("Please save the question first before setting shuffle rules.");
            return;
        }

        try {
            setSavingShuffleRule(true);
            const payload: any = {
                shuffle_type: shuffleMode,
            };

            if (shuffleMode !== "none" && shuffleMode !== "all") {
                payload.shuffle_config = {};
                if (shuffleMode === "partial") {
                    payload.shuffle_config.selected_options = shuffleSelectedOptions;
                } else if (shuffleMode === "group") {
                    payload.shuffle_config.groups = shuffleGroups;
                    payload.shuffle_config.shuffle_within_groups = shuffleWithinGroups;
                }
            }

            await questionApi.saveShuffleRule(questionId, payload);
            toast.success("Option shuffle rule saved successfully!");
        } catch (err) {
            console.error("Failed to save shuffle rule:", err);
            toast.error("Failed to save shuffle rule");
        } finally {
            setSavingShuffleRule(false);
        }
    };

    if (loading) {
        return (
            <div className="flex h-[400px] items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    // Show bulk image uploader for image-based exams in create mode
    if (questionMode === "image" && !isEditMode && exam) {
        return (
            <div className="space-y-6 pb-20">
                {/* Exam Info Header */}
                {exam && (
                    <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-[0_1px_3px_0_rgba(0,0,0,0.04)]">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 bg-[#594fb6]/10 rounded-xl flex items-center justify-center">
                                    <FileText className="h-6 w-6 text-[#594fb6]" />
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-slate-900">{exam.exam_title}</h2>
                                    <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
                                        <span>{exam.category?.name || "N/A"}</span>
                                        <span className="hidden md:inline text-slate-300">·</span>
                                        <span>{exam.total_time}min</span>
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className={`text-xs font-semibold px-2.5 py-1 rounded-full ${exam.is_active ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500"}`}>
                                    {exam.is_active ? "Active" : "Inactive"}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Button variant="outline" size="icon" onClick={() => {
                            if (typeof window !== 'undefined') {
                                router.back();
                            }
                        }} className="border-slate-200 bg-white hover:bg-slate-50 hover:text-slate-900">
                            <ArrowLeft className="h-4 w-4" />
                        </Button>
                    </div>
                </div>

                <BulkImageUploader
                    examId={examId as number}
                    onSuccess={(count) => {
                        toast.success(`Created ${count} questions successfully`);
                        if (typeof window !== 'undefined') {
                            router.push(`/admin/exams/${examId}/questions`);
                        }
                    }}
                    onCancel={() => {
                        if (typeof window !== 'undefined') {
                            router.back();
                        }
                    }}
                />
            </div>
        );
    }

    return (
        <div className="space-y-6 pb-20">
            {/* Exam Info Header */}
            {exam && (
                <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-[0_1px_3px_0_rgba(0,0,0,0.04)]">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="w-12 h-12 bg-[#594fb6]/10 rounded-xl flex items-center justify-center">
                                <FileText className="h-6 w-6 text-[#594fb6]" />
                            </div>
                            <div>
                                <h2 className="text-lg font-bold text-slate-900">{exam.exam_title}</h2>
                                <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
                                    <span>{exam.category?.name || "N/A"}</span>
                                    <span className="hidden md:inline text-slate-300">·</span>
                                    <span>{exam.total_time}min</span>
                                </div>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className={`text-xs font-semibold px-2.5 py-1 rounded-full ${exam.is_active ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500"}`}>
                                {exam.is_active ? "Active" : "Inactive"}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Button variant="outline" size="icon" onClick={() => {
                        if (typeof window !== 'undefined') {
                            router.back();
                        }
                    }} className="border-slate-200 bg-white hover:bg-slate-50 hover:text-slate-900">
                        <ArrowLeft className="h-4 w-4" />
                    </Button>
                </div>
            </div>

            <form>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 space-y-6">

                        <Card className="border-0 shadow-[0_1px_3px_0_rgba(0,0,0,0.06),0_1px_2px_-1px_rgba(0,0,0,0.04)]">
                            <CardHeader className="pb-3 border-b border-slate-100 cursor-pointer select-none" onClick={() => setShowInstructions(!showInstructions)}>
                                <CardTitle className="flex items-center justify-between text-slate-700 text-sm font-medium">
                                    <div className="flex items-center gap-2">
                                        <div className="w-6 h-6 rounded-md bg-slate-100 flex items-center justify-center">
                                            <AlertCircle className="h-3.5 w-3.5 text-slate-500" />
                                        </div>
                                        Instructions & Guidance
                                    </div>
                                    <span className="text-[10px] text-slate-400 font-normal">{showInstructions ? "▲" : "▼"} {showInstructions ? "Hide" : "Show"}</span>
                                </CardTitle>
                            </CardHeader>
                            {showInstructions && (
                            <CardContent className="pt-4 space-y-6">
                                <Tabs defaultValue="exam">
                                    <TabsList className="grid grid-cols-4 w-full bg-slate-100">
                                        <TabsTrigger value="exam" className="text-xs">Exam</TabsTrigger>
                                        <TabsTrigger value="passage" disabled={!isPassageBased || typeof selectedPassageId !== 'number'} className="text-xs">Passage</TabsTrigger>
                                        <TabsTrigger value="group" disabled={!groupId} className="text-xs">Group</TabsTrigger>
                                        <TabsTrigger value="question" disabled={!isEditMode} className="text-xs">Question</TabsTrigger>
                                    </TabsList>
                                    
                                    <TabsContent value="exam" className="mt-4">
                                        <div className="space-y-3">
                                            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-500">
                                                Instructions shown for <strong>ALL</strong> questions in this exam.
                                            </div>
                                            <InstructionManager 
                                                contextType="exam" 
                                                contextId={examId as number} 
                                            />
                                        </div>
                                    </TabsContent>
                                    <TabsContent value="passage" className="mt-4">
                                        <div className="space-y-3">
                                            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-500">
                                                Instructions shown <strong>ONLY</strong> for questions linked to this passage.
                                            </div>
                                            {isPassageBased && typeof selectedPassageId === 'number' && (
                                                <InstructionManager 
                                                    contextType="passage" 
                                                    contextId={selectedPassageId} 
                                                />
                                            )}
                                        </div>
                                    </TabsContent>
                                    <TabsContent value="group" className="mt-4">
                                        <div className="space-y-3">
                                            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-500">
                                                Instructions shown <strong>ONLY</strong> for questions linked to this question group.
                                            </div>
                                            {groupId && (
                                                <InstructionManager 
                                                    contextType="group" 
                                                    contextId={groupId || undefined} 
                                                />
                                            )}
                                        </div>
                                    </TabsContent>
                                    <TabsContent value="question" className="mt-4">
                                        <div className="space-y-3">
                                            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-500">
                                                Instructions shown <strong>ONLY</strong> for this specific question.
                                            </div>
                                            {isEditMode && questionId && (
                                                <InstructionManager 
                                                    contextType="question" 
                                                    contextId={questionId} 
                                                />
                                            )}
                                        </div>
                                    </TabsContent>
                                </Tabs>
                            </CardContent>
                            )}
                        </Card>

                        <Card className="border-0 shadow-[0_1px_3px_0_rgba(0,0,0,0.06),0_1px_2px_-1px_rgba(0,0,0,0.04)] overflow-hidden">
                            <CardHeader className="pb-3 border-b border-slate-100 cursor-pointer select-none" onClick={() => setShowPassage(!showPassage)}>
                                <CardTitle className="flex items-center justify-between text-slate-900 text-sm font-semibold">
                                    <div className="flex items-center gap-2">
                                        <div className="w-6 h-6 rounded-md bg-slate-100 flex items-center justify-center">
                                            <FileText className="h-3.5 w-3.5 text-slate-500" />
                                        </div>
                                        Question Context
                                        <span className="text-[10px] text-slate-400 ml-2">{showPassage ? "▲" : "▼"}</span>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <label className="flex items-center gap-2 cursor-pointer select-none" onClick={(e) => e.stopPropagation()}>
                                            <span className="text-xs text-slate-500 font-medium">Passage-based</span>
                                            <input 
                                                type="checkbox" 
                                                checked={isPassageBased} 
                                                onChange={(e) => setIsPassageBased(e.target.checked)}
                                                className="h-4 w-4 rounded border-slate-300 text-[#594fb6] focus:ring-[#594fb6]/20"
                                            />
                                        </label>
                                        <span className="text-[10px] text-slate-400 font-normal">{showPassage ? "Hide" : "Show"}</span>
                                    </div>
                                </CardTitle>
                            </CardHeader>
                            {showPassage && isPassageBased && (
                                <CardContent className="pt-4 space-y-4">
                                    <div className="space-y-2">
                                        <Label className="text-sm font-medium text-slate-700">Select Existing Passage or Create New</Label>
                                        <Select 
                                            value={selectedPassageId?.toString() || ""} 
                                            onValueChange={(val) => setSelectedPassageId(val === "new" ? "new" : parseInt(val))}
                                        >
                                            <SelectTrigger className="w-full bg-white">
                                                <SelectValue placeholder="Select a passage" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="new" className="font-semibold text-[#594fb6]">+ Create New Passage</SelectItem>
                                                {passages.map((p) => (
                                                    <SelectItem key={p.id} value={p.id.toString()}>
                                                        {p.title || `Passage #${p.id}`} ({p.questions_count || 0} questions)
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    {selectedPassageId === "new" && (
                                        <div className="space-y-4 p-4 bg-slate-50 rounded-xl border border-slate-200 animate-in fade-in slide-in-from-top-2 duration-300">
                                            <div className="space-y-2">
                                                <Label htmlFor="passage_title" className="text-xs font-medium text-slate-600">Passage Title (Optional)</Label>
                                                <Input 
                                                    id="passage_title"
                                                    placeholder="e.g., Reading Comprehension: The Solar System"
                                                    value={newPassageTitle}
                                                    onChange={(e) => setNewPassageTitle(e.target.value)}
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <Label htmlFor="passage_content" className="text-xs font-medium text-slate-600">Passage Content <span className="text-red-500">*</span></Label>
                                                <Textarea 
                                                    id="passage_content"
                                                    placeholder="Paste the passage text here..."
                                                    value={newPassageContent}
                                                    onChange={(e) => setNewPassageContent(e.target.value)}
                                                    rows={8}
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {selectedPassageId && selectedPassageId !== "new" && (
                                        <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-500 italic line-clamp-3">
                                            {passages.find(p => p.id === selectedPassageId)?.content}
                                        </div>
                                    )}
                                </CardContent>
                            )}
                            {showPassage && !isPassageBased && (
                                <CardContent className="py-4 text-center">
                                    <p className="text-xs text-slate-400">Standalone question mode. Toggle for passage-based comprehension questions.</p>
                                </CardContent>
                            )}
                        </Card>

                        {/* BULK IMAGE UPLOAD - Prominent for Image Mode */}
                        {questionMode === "image" && !isEditMode && (
                        <Card className="border-2 border-[#594fb6] shadow-[0_4px_12px_-2px_rgba(89,79,182,0.15)] bg-gradient-to-br from-[#594fb6]/5 to-white">
                            <CardHeader className="pb-4">
                                <CardTitle className="flex items-center gap-2 text-[#594fb6] text-base font-bold">
                                    <div className="w-8 h-8 rounded-lg bg-[#594fb6] flex items-center justify-center">
                                        <Upload className="h-4 w-4 text-white" />
                                    </div>
                                    Bulk Image Upload
                                    <Badge className="ml-2 bg-[#594fb6] text-white">Image-Based Mode</Badge>
                                </CardTitle>
                                <CardDescription className="text-slate-600 text-sm">
                                    Upload multiple question images at once. Each image will become a separate question.
                                    Supported formats: JPG, JPEG, PNG, WEBP (max 5MB per image)
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="pt-2 space-y-4">
                                <div className="border-2 border-dashed border-[#594fb6]/30 rounded-2xl p-8 bg-white hover:bg-[#594fb6]/5 transition-colors cursor-pointer"
                                    onClick={() => fileInputRef.current?.click()}
                                >
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept="image/jpeg,image/jpg,image/png,image/webp"
                                        multiple
                                        className="sr-only"
                                        onChange={handleImageChange}
                                    />
                                    <div className="text-center">
                                        <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[#594fb6]/10 flex items-center justify-center">
                                            <Upload className="h-8 w-8 text-[#594fb6]" />
                                        </div>
                                        <p className="text-base font-semibold text-slate-800 mb-2">
                                            Click to upload or drag and drop
                                        </p>
                                        <p className="text-sm text-slate-500">
                                            {imagePreviews.length > 0 
                                                ? `${imagePreviews.length} image${imagePreviews.length > 1 ? 's' : ''} selected`
                                                : 'Select multiple images to create questions'}
                                        </p>
                                    </div>
                                </div>

                                {uploadProgress && (
                                    <div className="space-y-2 p-3 bg-[#594fb6]/5 rounded-xl border border-[#594fb6]/20">
                                        <div className="flex items-center justify-between text-sm">
                                            <span className="font-medium text-slate-700">Uploading questions...</span>
                                            <span className="text-[#594fb6] font-semibold">{uploadProgress.done} / {uploadProgress.total}</span>
                                        </div>
                                        <div className="w-full bg-slate-200 rounded-full h-2">
                                            <div 
                                                className="bg-[#594fb6] h-2 rounded-full transition-all duration-300"
                                                style={{ width: `${(uploadProgress.done / uploadProgress.total) * 100}%` }}
                                            />
                                        </div>
                                    </div>
                                )}

                                {uploadErrors.length > 0 && (
                                    <div className="p-3 bg-red-50 rounded-xl border border-red-200 space-y-1">
                                        <p className="text-xs font-semibold text-red-700">Upload Errors:</p>
                                        {uploadErrors.map((err, i) => (
                                            <p key={i} className="text-xs text-red-600">{err}</p>
                                        ))}
                                    </div>
                                )}

                                {imagePreviews.length > 0 && (
                                    <div className="space-y-3">
                                        <div className="flex items-center justify-between">
                                            <p className="text-sm font-medium text-slate-700">
                                                Selected Images ({imagePreviews.length})
                                            </p>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => {
                                                    setQuestionImages([]);
                                                    setImagePreviews([]);
                                                    setImageFilenames([]);
                                                    setUploadProgress(null);
                                                    setUploadErrors([]);
                                                    if (fileInputRef.current) fileInputRef.current.value = "";
                                                }}
                                                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                            >
                                                <Trash2 className="h-3 w-3 mr-1" />
                                                Clear All
                                            </Button>
                                        </div>
                                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-64 overflow-y-auto">
                                            {imagePreviews.map((preview, index) => (
                                                <div key={index} className="relative group">
                                                    <div className="aspect-square rounded-lg overflow-hidden border border-slate-200 bg-slate-50">
                                                        <img
                                                            src={preview}
                                                            alt={`Question ${index + 1}`}
                                                            className="w-full h-full object-cover"
                                                        />
                                                    </div>
                                                    <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                        <Button
                                                            type="button"
                                                            variant="destructive"
                                                            size="icon"
                                                            className="h-6 w-6 rounded-full shadow-lg"
                                                            onClick={() => removeImage(index)}
                                                        >
                                                            <X className="h-3 w-3" />
                                                        </Button>
                                                    </div>
                                                    <div className="absolute bottom-1 left-1 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded">
                                                        Q{index + 1}
                                                    </div>
                                                    {imageFilenames[index] && (
                                                        <div className="absolute bottom-1 right-1 bg-black/60 text-white text-[9px] px-1.5 py-0.5 rounded max-w-[60%] truncate">
                                                            {imageFilenames[index]}
                                                        </div>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                        )}

                        {/* CORE DETAILS: QUESTION, ANSWERS, TOPIC, EXPLANATION */}
                        <Card className="border-0 shadow-[0_1px_3px_0_rgba(0,0,0,0.06),0_1px_2px_-1px_rgba(0,0,0,0.04)]">
                            <CardHeader className="pb-3 border-b border-slate-100">
                                <CardTitle className="flex items-center gap-2 text-slate-900 text-sm font-semibold">
                                    <div className="w-6 h-6 rounded-md bg-slate-100 flex items-center justify-center">
                                        <HelpCircle className="h-3.5 w-3.5 text-slate-500" />
                                    </div>
                                    Question Details
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="pt-4 space-y-6">

                                {/* Question Text - Hidden for Matching Questions and Image Mode */}
                                {questionType !== "matching" && questionMode !== "image" && (
                                    <div className="space-y-2">
                                        <Label htmlFor="question_text" className="text-sm font-medium text-slate-700">
                                            Question <span className="text-red-500">*</span>
                                        </Label>
                                        <Textarea
                                            id="question_text"
                                            placeholder="What is the question you want to ask?"
                                            value={questionText}
                                            onChange={(e) => setQuestionText(e.target.value)}
                                            required
                                            rows={4}
                                            className="text-base border-slate-200 focus-visible:ring-[#594fb6]/20 bg-white rounded-xl transition-all resize-y"
                                        />
                                    </div>
                                )}

                                {/* ANSWER OPTIONS (Required part) - Hidden for Image Mode */}
                                
                                {/* Multiple Choice & True/False */}
                                {questionMode !== "image" && (questionType === "multiple_choice" || questionType === "true_false") && (
                                    <div className="space-y-3 pt-4 border-t border-slate-100">
                                        <div className="flex items-center justify-between">
                                            <Label className="text-sm font-medium text-slate-700">
                                                Answer Options <span className="text-red-500">*</span>
                                            </Label>
                                            {questionType === "multiple_choice" && (
                                                <Button type="button" variant="ghost" size="sm" onClick={addOption} className="h-7 text-xs text-[#594fb6] hover:text-[#594fb6] hover:bg-[#594fb6]/5">
                                                    <Plus className="h-3 w-3 mr-1" /> Add Option
                                                </Button>
                                            )}
                                        </div>

                                        <p className="text-xs text-slate-400">
                                            Click the circle to mark the correct answer.
                                        </p>

                                        <div className="space-y-2">
                                            {options.map((option, index) => (
                                                <div key={option.id} className={`flex items-center gap-3 p-2.5 rounded-xl border transition-all ${option.is_correct ? "bg-emerald-50/50 border-emerald-200" : "bg-white border-slate-200 hover:border-slate-300"}`}>
                                                    <button
                                                        type="button"
                                                        className={`flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border-2 transition-all ${option.is_correct ? "bg-emerald-500 border-emerald-500 shadow-sm" : "border-slate-300 hover:border-[#594fb6]"}`}
                                                        onClick={() => setCorrectOption(option.id as number)}
                                                    >
                                                        {option.is_correct && <div className="h-2 w-2 rounded-full bg-white" />}
                                                    </button>

                                                    <div className="flex-1 flex items-center gap-2">
                                                        <span className={`text-xs font-medium w-5 text-slate-400 ${option.is_correct ? "text-emerald-600" : ""}`}>
                                                            {String.fromCharCode(65 + index)}.
                                                        </span>
                                                        <Input
                                                            placeholder={questionType === "true_false" ? option.option_text || "" : `Option ${index + 1}`}
                                                            value={option.option_text || ""}
                                                            onChange={(e) => {
                                                                if (questionType === "true_false") return;
                                                                const newOptions = options.map((opt) => opt.id === option.id ? { ...opt, option_text: e.target.value } : opt);
                                                                setOptions(newOptions);
                                                            }}
                                                            readOnly={questionType === "true_false"}
                                                            className={`flex-1 border-0 bg-transparent px-0 py-1 text-sm h-auto shadow-none focus-visible:ring-0 ${option.is_correct ? "text-emerald-800 font-medium" : "text-slate-900"}`}
                                                        />
                                                    </div>

                                                    {questionType !== "true_false" && (
                                                        <Button type="button" variant="ghost" size="icon" onClick={() => removeOption(option.id as number)} disabled={options.length <= 2} className="h-7 w-7 text-slate-300 hover:text-red-400">
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </Button>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                
                                {/* Advanced Option Shuffle Controls */}
                                {questionType === "multiple_choice" && isEditMode && !!questionId && (
                                    <div className="space-y-4 pt-6 mt-4 border-t border-slate-100">
                                        <div className="flex items-center gap-2">
                                            <Shuffle className="h-5 w-5 text-indigo-500" />
                                            <Label className="text-sm font-semibold">Option Shuffle Mode</Label>
                                        </div>
                                        <p className="text-xs text-slate-500">
                                            Configure how options are shuffled. Required: The question must be saved before changing shuffle settings. Option IDs are used.
                                        </p>
                                        
                                        <Select value={shuffleMode} onValueChange={(val: any) => setShuffleMode(val)}>
                                            <SelectTrigger className="w-full bg-slate-50 border-slate-200">
                                                <SelectValue placeholder="Select shuffle mode" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="none">None (Fixed Order)</SelectItem>
                                                <SelectItem value="all">Shuffle All Options</SelectItem>
                                                <SelectItem value="partial">Partial Shuffle (Keep some fixed)</SelectItem>
                                                <SelectItem value="group">Group Shuffle</SelectItem>
                                            </SelectContent>
                                        </Select>

                                        {shuffleMode === "partial" && (
                                            <div className="p-4 bg-indigo-50/50 rounded-lg border border-indigo-100 space-y-3 mt-3">
                                                <Label className="text-xs font-semibold text-indigo-800">Select options that CAN be shuffled:</Label>
                                                <p className="text-xs text-slate-500">Options left unchecked will stay in their fixed positions.</p>
                                                <div className="space-y-2 max-h-48 overflow-y-auto pr-2">
                                                {options.filter(o => o.id).map((opt) => (
                                                    <div key={opt.id as number} className="flex items-center gap-2 bg-white p-2 border rounded shadow-sm">
                                                        <input 
                                                            type="checkbox" 
                                                            checked={shuffleSelectedOptions.includes(opt.id as number)}
                                                            onChange={(e) => {
                                                                if (e.target.checked) setShuffleSelectedOptions([...shuffleSelectedOptions, opt.id as number]);
                                                                else setShuffleSelectedOptions(shuffleSelectedOptions.filter(id => id !== opt.id));
                                                            }}
                                                            className="h-4 w-4 text-indigo-600 rounded border-slate-300"
                                                        />
                                                        <span className="text-sm text-slate-700 truncate flex-1">{opt.option_text || `Option ID: ${opt.id}`}</span>
                                                    </div>
                                                ))}
                                                </div>
                                            </div>
                                        )}

                                        {shuffleMode === "group" && (
                                            <div className="p-4 bg-indigo-50/50 rounded-lg border border-indigo-100 space-y-3 mt-3">
                                                <div className="flex items-center justify-between">
                                                    <div>
                                                        <Label className="text-xs font-semibold text-indigo-800">Groups</Label>
                                                        <p className="text-xs text-slate-500 mb-2">Options within a group stay together.</p>
                                                    </div>
                                                    <Button type="button" variant="outline" size="sm" onClick={() => setShuffleGroups([...shuffleGroups, { id: `group_${Date.now()}`, name: `Group ${shuffleGroups.length + 1}`, options: [] }])} className="h-7 text-xs bg-white text-indigo-600 border-indigo-200">
                                                        <Plus className="h-3 w-3 mr-1" /> Add Group
                                                    </Button>
                                                </div>

                                                <label className="flex items-center gap-2 text-xs mb-3 text-slate-700">
                                                    <input type="checkbox" checked={shuffleWithinGroups} onChange={e => setShuffleWithinGroups(e.target.checked)} className="rounded text-indigo-600"/>
                                                    Shuffle options within their groups
                                                </label>

                                                <div className="space-y-3 max-h-64 overflow-y-auto pr-2">
                                                    {shuffleGroups.map((group, groupIndex) => (
                                                        <div key={group.id} className="bg-white p-3 border rounded-lg shadow-sm space-y-2 text-sm">
                                                            <div className="flex items-center gap-2 mb-2">
                                                                <Input value={group.name} onChange={(e) => {
                                                                    const ng = [...shuffleGroups];
                                                                    ng[groupIndex].name = e.target.value;
                                                                    setShuffleGroups(ng);
                                                                }} className="h-7 text-xs" />
                                                                <Button variant="ghost" size="icon" className="h-7 w-7 text-red-500 hover:bg-red-50" onClick={() => setShuffleGroups(shuffleGroups.filter(g => g.id !== group.id))}><Trash2 className="h-3 w-3" /></Button>
                                                            </div>
                                                            {options.filter(o => o.id).map(opt => (
                                                                <label key={opt.id as number} className="flex items-center gap-2 text-xs">
                                                                    <input 
                                                                        type="checkbox"
                                                                        checked={group.options.includes(opt.id as number)}
                                                                        onChange={(e) => {
                                                                            const ng = [...shuffleGroups];
                                                                            if (e.target.checked) ng[groupIndex].options.push(opt.id as number);
                                                                            else ng[groupIndex].options = ng[groupIndex].options.filter(id => id !== opt.id);
                                                                            setShuffleGroups(ng);
                                                                        }}
                                                                        className="rounded text-indigo-600"
                                                                    />
                                                                    <span className="truncate">{opt.option_text || `Option ${opt.id}`}</span>
                                                                </label>
                                                            ))}
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        <Button 
                                            type="button" 
                                            onClick={handleSaveShuffleRule}
                                            disabled={savingShuffleRule}
                                            className="w-full mt-2 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200"
                                            variant="outline"
                                        >
                                            {savingShuffleRule ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                                            Save Shuffle Rule
                                        </Button>
                                    </div>
                                )}

                                {/* Fill in the Blank */}
                                {questionType === "blank" && (
                                    <div className="space-y-2 pt-4 border-t border-slate-100">
                                        <Label className="text-sm font-medium text-slate-700">
                                            Correct Answer <span className="text-red-500">*</span>
                                        </Label>

                                        <p className="text-xs text-slate-400">
                                            Enter the correct answer. Use <code className="text-[#594fb6] bg-[#594fb6]/5 px-1 rounded">_______</code> in the question text to indicate where the blank appears.
                                        </p>

                                        <div className="flex items-center gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                                            <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-emerald-500">
                                                <div className="h-2 w-2 rounded-full bg-white" />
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
                                                className="flex-1 bg-white"
                                            />
                                        </div>

                                        <p className="text-xs text-slate-400">
                                            Example: <span className="text-slate-500">"The capital of France is _______" — answer: "Paris"</span>
                                        </p>
                                    </div>
                                )}

                                {/* Matching */}
                                {questionType === "matching" && (
                                    <div className="space-y-3 pt-4 border-t border-slate-100">
                                        <div className="flex items-center justify-between">
                                            <Label className="text-sm font-semibold flex items-center gap-2">
                                                1. Matching Questions *
                                            </Label>
                                            {matchingStep === "questions" && (
                                                <Button type="button" variant="outline" size="sm" onClick={addMatchingQuestion} className="h-8 text-xs bg-white hover:bg-slate-50">
                                                    <Plus className="h-3 w-3 mr-1" /> Add Question
                                                </Button>
                                            )}
                                        </div>

                                        {/* Format Choice */}
                                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                                            <Label className="text-xs font-medium text-slate-600 mb-3 block">
                                                Question Format
                                            </Label>
                                            <div className="flex items-center gap-3">
                                                <label className="flex-1 flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-all has-[:checked]:border-[#594fb6] has-[:checked]:bg-[#594fb6]/5 border-slate-200 hover:border-slate-300">
                                                    <input
                                                        type="radio"
                                                        name="matchingFormat"
                                                        value="frontend_individual"
                                                        checked={matchingFormat === "frontend_individual"}
                                                        onChange={(e) => setMatchingFormat(e.target.value as any)}
                                                        className="h-4 w-4 text-[#594fb6] border-slate-300 focus:ring-[#594fb6]/20"
                                                    />
                                                    <div className="text-xs">
                                                        <span className="font-medium text-slate-800">Individual</span>
                                                        <p className="text-slate-400 mt-0.5">Separate MCQ per question</p>
                                                    </div>
                                                </label>
                                                <label className="flex-1 flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-all has-[:checked]:border-[#594fb6] has-[:checked]:bg-[#594fb6]/5 border-slate-200 hover:border-slate-300">
                                                    <input
                                                        type="radio"
                                                        name="matchingFormat"
                                                        value="backend_pairs"
                                                        checked={matchingFormat === "backend_pairs"}
                                                        onChange={(e) => setMatchingFormat(e.target.value as any)}
                                                        className="h-4 w-4 text-[#594fb6] border-slate-300 focus:ring-[#594fb6]/20"
                                                    />
                                                    <div className="text-xs">
                                                        <span className="font-medium text-slate-800">Matching Pairs</span>
                                                        <p className="text-slate-400 mt-0.5">Single matching question</p>
                                                    </div>
                                                </label>
                                            </div>
                                        </div>

                                        {/* Step Indicator */}
                                        <div className="flex items-center gap-0 mb-4">
                                            {[
                                                { key: "questions", label: "Column A", sub: "Questions" },
                                                { key: "options", label: "Column B", sub: "Options" },
                                                { key: "answers", label: "Answers", sub: "Correct" },
                                            ].map((step, i) => {
                                                const isActive = matchingStep === step.key;
                                                const isDone = step.key === "questions" ? matchingStep !== "questions" : 
                                                    step.key === "options" ? matchingStep === "answers" : false;
                                                return (
                                                    <React.Fragment key={step.key}>
                                                        {i > 0 && <div className="flex-1 h-px mx-2 bg-slate-200" />}
                                                        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                                                            isActive ? "bg-[#594fb6] text-white shadow-sm" : 
                                                            isDone ? "bg-emerald-50 text-emerald-600" : "bg-slate-50 text-slate-400"
                                                        }`}>
                                                            <div className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${
                                                                isActive ? "bg-white/20" : 
                                                                isDone ? "bg-emerald-500 text-white" : "bg-slate-200 text-slate-400"
                                                            }`}>
                                                                {isDone ? "✓" : i + 1}
                                                            </div>
                                                            <span className="hidden sm:inline">{step.label}</span>
                                                        </div>
                                                    </React.Fragment>
                                                );
                                            })}
                                        </div>

                                        {matchingStep === "questions" && (
                                            <div className="bg-white rounded-xl border border-slate-200 p-5">
                                                <div className="flex items-center justify-between mb-4">
                                                    <p className="text-xs text-slate-500">
                                                        Enter questions for Column A. Each becomes a separate question.
                                                    </p>
                                                    <Button type="button" variant="ghost" size="sm" onClick={addMatchingQuestion} className="h-7 text-xs text-[#594fb6] hover:text-[#594fb6] hover:bg-[#594fb6]/5">
                                                        <Plus className="h-3.5 w-3.5 mr-1" /> Add
                                                    </Button>
                                                </div>
                                                <div className="space-y-2.5">
                                                    {matchingQuestions.map((question, qIndex) => (
                                                        <div key={question.id} className="flex items-start gap-3 bg-slate-50 rounded-xl border border-slate-200 p-3.5">
                                                            <div className="flex items-center gap-2.5 flex-1 min-w-0">
                                                                <div className="w-7 h-7 rounded-full bg-[#594fb6] text-white flex items-center justify-center text-xs font-bold flex-shrink-0">
                                                                    {qIndex + 1}
                                                                </div>
                                                                <Input
                                                                    placeholder={`Question ${qIndex + 1} text...`}
                                                                    value={question.question_text}
                                                                    onChange={(e) => updateMatchingQuestion(question.id, e.target.value)}
                                                                />
                                                            </div>
                                                            <div className="flex items-center gap-1 flex-shrink-0">
                                                                {matchingQuestions.length > 1 && (
                                                                    <Button 
                                                                        type="button" 
                                                                        variant="ghost" 
                                                                        size="sm" 
                                                                        onClick={() => removeMatchingQuestion(question.id)}
                                                                        className="h-7 w-7 p-0 text-slate-300 hover:text-red-400"
                                                                    >
                                                                        <Trash2 className="h-3.5 w-3.5" />
                                                                    </Button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>

                                                <div className="flex justify-center mt-5">
                                                    <Button 
                                                        type="button" 
                                                        onClick={moveToOptionsStep}
                                                        className="bg-[#594fb6] hover:bg-[#4a41a0] text-sm shadow-sm"
                                                        disabled={matchingQuestions.filter(q => q.question_text.trim()).length === 0}
                                                    >
                                                        Continue to Column B →
                                                    </Button>
                                                </div>
                                            </div>
                                        )}

                                        {matchingStep === "options" && (
                                            <>
                                                <p className="text-xs text-slate-400 mb-3">
                                                    Add all possible options that will be shared across every question.
                                                </p>

                                                <div className="space-y-4">
                                                    <div className="bg-white rounded-xl border border-slate-200 p-4">
                                                        <div className="flex items-center justify-between mb-3">
                                                            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Global Options Pool</h4>
                                                            <Button 
                                                                type="button" 
                                                                variant="ghost" 
                                                                size="sm" 
                                                                onClick={addGlobalOption}
                                                                className="h-7 text-xs text-[#594fb6] hover:text-[#594fb6] hover:bg-[#594fb6]/5"
                                                            >
                                                                <Plus className="h-3 w-3 mr-1" /> Add Option
                                                            </Button>
                                                        </div>
                                                        
                                                        <div className="space-y-2">
                                                            {globalOptions.map((option, oIndex) => (
                                                                <div key={option.id} className="flex items-center gap-2.5">
                                                                    <div className="w-6 h-6 rounded-full bg-[#594fb6] text-white flex items-center justify-center text-xs font-bold flex-shrink-0">
                                                                        {String.fromCharCode(65 + oIndex)}
                                                                    </div>
                                                                    <Input
                                                                        placeholder={`Option ${String.fromCharCode(65 + oIndex)}`}
                                                                        value={option.option_text}
                                                                        onChange={(e) => updateGlobalOption(option.id, e.target.value)}
                                                                        className="flex-1"
                                                                    />
                                                                    {globalOptions.length > 1 && (
                                                                        <Button 
                                                                            type="button" 
                                                                            variant="ghost" 
                                                                            size="sm" 
                                                                            onClick={() => removeGlobalOption(option.id)}
                                                                            className="h-7 w-7 p-0 text-slate-300 hover:text-red-400"
                                                                        >
                                                                            <Trash2 className="h-3.5 w-3.5" />
                                                                        </Button>
                                                                    )}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex justify-between items-center mt-6">
                                                    <Button 
                                                        type="button" 
                                                        variant="outline"
                                                        onClick={backToQuestionsStep}
                                                        className="border-slate-200 text-slate-600 hover:bg-slate-50 text-sm"
                                                    >
                                                        ← Back to Column A
                                                    </Button>
                                                    <Button 
                                                        type="button" 
                                                        onClick={moveToAnswersStep}
                                                        className="bg-[#594fb6] hover:bg-[#4a41a0] text-sm"
                                                        disabled={globalOptions.filter(o => o.option_text.trim()).length === 0}
                                                    >
                                                        Continue to Correct Answers →
                                                    </Button>
                                                </div>
                                            </>
                                        )}

                                        {matchingStep === "answers" && (
                                            <>
                                                <p className="text-xs text-slate-400 mb-3">
                                                    Match each Column A item with the correct answer from Column B. Each option can only be used once.
                                                </p>

                                                {/* Two-Column Matching Interface */}
                                                <div className="border border-slate-200 rounded-xl overflow-hidden">
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                                                        {/* Column A - Questions */}
                                                        <div className="bg-slate-50 p-4">
                                                            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Questions</h4>
                                                            <div className="space-y-2">
                                                                {completedQuestions.map((question, qIndex) => {
                                                                    const selectedLetter = correctAnswers.get(question.id);
                                                                    const selectedOption = globalOptions.find(opt => opt.letter === selectedLetter);
                                                                    
                                                                    return (
                                                                        <div
                                                                            key={question.id}
                                                                            className={`p-3 rounded-xl border transition-all ${
                                                                                selectedLetter ? 'bg-emerald-50/50 border-emerald-200' : 'bg-white border-slate-200'
                                                                            }`}
                                                                        >
                                                                            <div className="flex items-start gap-2">
                                                                                <span className="text-xs font-semibold text-slate-400 w-4 mt-0.5">{qIndex + 1}.</span>
                                                                                <div className="flex-1 min-w-0">
                                                                                    <p className="text-sm text-slate-800">{question.question_text}</p>
                                                                                    {selectedOption && (
                                                                                        <div className="mt-1.5 flex items-center gap-1 text-emerald-600">
                                                                                            <CheckCircle2 className="h-3 w-3" />
                                                                                            <span className="text-xs font-medium">{selectedOption.letter}. {selectedOption.option_text}</span>
                                                                                        </div>
                                                                                    )}
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    );
                                                                })}
                                                            </div>
                                                        </div>

                                                        {/* Column B - Options */}
                                                        <div className="bg-white p-4">
                                                            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Options</h4>
                                                            <div className="space-y-2">
                                                                {globalOptions.map((option) => {
                                                                    const isUsed = Array.from(correctAnswers.values()).includes(option.letter);
                                                                    const questionId = Array.from(correctAnswers.entries()).find(([_, letter]) => letter === option.letter)?.[0];
                                                                    const questionIndex = questionId ? completedQuestions.findIndex(q => q.id === questionId) : -1;
                                                                    
                                                                    return (
                                                                        <div
                                                                            key={option.id}
                                                                            className={`p-2.5 rounded-xl border transition-all cursor-pointer ${
                                                                                isUsed ? 'bg-[#594fb6]/5 border-[#594fb6]/20' : 'bg-white border-slate-200 hover:border-slate-300'
                                                                            }`}
                                                                            onClick={() => {
                                                                                if (isUsed && questionId) {
                                                                                    const newAnswers = new Map(correctAnswers);
                                                                                    newAnswers.delete(questionId);
                                                                                    setCorrectAnswers(newAnswers);
                                                                                } else if (!isUsed) {
                                                                                    const unansweredQuestion = completedQuestions.find(q => !correctAnswers.has(q.id));
                                                                                    if (unansweredQuestion) {
                                                                                        setCorrectAnswer(unansweredQuestion.id, option.letter);
                                                                                    }
                                                                                }
                                                                            }}
                                                                        >
                                                                            <div className="flex items-center gap-2.5">
                                                                                <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all ${
                                                                                    isUsed 
                                                                                        ? 'bg-[#594fb6] border-[#594fb6]' 
                                                                                        : 'border-slate-300'
                                                                                }`}>
                                                                                    {isUsed && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                                                                                </div>
                                                                                <span className={`text-sm flex-1 ${
                                                                                    isUsed ? 'text-[#594fb6] font-medium' : 'text-slate-700'
                                                                                }`}>
                                                                                    {option.letter}. {option.option_text || `Option ${option.letter}`}
                                                                                </span>
                                                                                {isUsed && questionIndex >= 0 && (
                                                                                    <span className="text-[10px] bg-[#594fb6]/10 text-[#594fb6] px-1.5 py-0.5 rounded font-medium">
                                                                                        Q{questionIndex + 1}
                                                                                    </span>
                                                                                )}
                                                                            </div>
                                                                        </div>
                                                                    );
                                                                })}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Progress Indicator */}
                                                <div className="mt-4 p-4 bg-slate-50 rounded-xl border border-slate-200">
                                                    <div className="flex items-center justify-between mb-2">
                                                        <span className="text-sm font-medium text-slate-700">
                                                            {correctAnswers.size} of {completedQuestions.length} matched
                                                        </span>
                                                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                                                            correctAnswers.size === completedQuestions.length 
                                                                ? "bg-emerald-100 text-emerald-700" 
                                                                : "bg-slate-200 text-slate-500"
                                                        }`}>
                                                            {correctAnswers.size === completedQuestions.length ? "Complete" : "In Progress"}
                                                        </span>
                                                    </div>
                                                    <div className="w-full bg-slate-200 rounded-full h-1.5">
                                                        <div
                                                            className="bg-[#594fb6] h-1.5 rounded-full transition-all duration-300"
                                                            style={{ width: `${(correctAnswers.size / completedQuestions.length) * 100}%` }}
                                                        />
                                                    </div>
                                                </div>

                                                <div className="flex justify-between items-center mt-6">
                                                    <Button 
                                                        type="button" 
                                                        variant="outline"
                                                        onClick={backToOptionsStep}
                                                        className="border-slate-200 text-slate-600 hover:bg-slate-50 text-sm"
                                                    >
                                                        ← Back to Column B
                                                    </Button>
                                                    <div className="flex items-center gap-2">
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() => {
                                                                const shuffled = [...globalOptions].sort(() => Math.random() - 0.5);
                                                                setGlobalOptions(shuffled);
                                                            }}
                                                            className="border-slate-200 text-slate-600 hover:bg-slate-50 text-xs"
                                                        >
                                                            <Shuffle className="h-3.5 w-3.5 mr-1.5" />
                                                            Shuffle
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() => setCorrectAnswers(new Map())}
                                                            className="border-slate-200 text-slate-600 hover:bg-slate-50 text-xs"
                                                        >
                                                            <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                                                            Clear
                                                        </Button>
                                                    </div>
                                                </div>
                                            </>
                                        )}

                                        <div className="mt-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                                            <p className="text-xs text-slate-500">
                                                {matchingStep === "questions" 
                                                    ? "Enter questions in Column A. Each will become a separate multiple-choice question."
                                                    : matchingStep === "options"
                                                    ? "Add all possible options. They will be available for every question."
                                                    : "Assign the correct answer for each question from the global options pool."
                                                }
                                            </p>
                                        </div>
                                    </div>
                                )}

                                {/* Essay */}
                                {questionType === "essay" && (
                                    <div className="space-y-3 pt-4 border-t border-slate-100">
                                        <Label className="text-sm font-medium text-slate-700">
                                            Correct Answer (Expected Answer)
                                        </Label>
                                        <Textarea
                                            placeholder="Enter the expected answer or marking guide..."
                                            value={expectedAnswer}
                                            onChange={(e) => setExpectedAnswer(e.target.value)}
                                            className="min-h-[100px] text-sm"
                                        />
                                                                    </div>
                                )}

                                {/* Explanation field - Hidden for matching questions and Image Mode */}
                                {questionMode !== "image" && (
                                <div className="pt-4 border-t border-slate-100">
                                    <div className="flex items-center justify-between cursor-pointer select-none mb-2" onClick={() => setShowExplanation(!showExplanation)}>
                                        <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Explanation / Solution</span>
                                        <span className="text-[10px] text-slate-400">{showExplanation ? "▲ Hide" : "▼ Show"}</span>
                                    </div>
                                    {showExplanation && questionType !== "matching" && (
                                        <div className="space-y-2">
                                            <Textarea
                                                id="explanation"
                                                placeholder="Provide a detailed explanation of the correct answer..."
                                                value={explanation}
                                                onChange={(e) => setExplanation(e.target.value)}
                                                rows={3}
                                            />
                                            <p className="text-xs text-slate-400">Explain why this answer is correct. Shown to students during review.</p>
                                        </div>
                                    )}
                                </div>
                                )}

                            </CardContent>
                        </Card>

                        <Card className="border-0 shadow-[0_1px_3px_0_rgba(0,0,0,0.06),0_1px_2px_-1px_rgba(0,0,0,0.04)]">
                            <CardHeader className="pb-3 border-b border-slate-100 cursor-pointer select-none" onClick={() => setShowSettings(!showSettings)}>
                                <CardTitle className="flex items-center justify-between text-slate-700 text-sm font-medium">
                                    <div className="flex items-center gap-2">
                                        <Settings className="h-4 w-4 text-slate-400" />
                                        Settings
                                    </div>
                                    <span className="text-[10px] text-slate-400 font-normal">{showSettings ? "▲ Hide" : "▼ Show"}</span>
                                </CardTitle>
                            </CardHeader>
                            {showSettings && (
                            <CardContent className="pt-4 space-y-6">

                                {/* Auto-Saved Defaults */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="question_type" className="text-xs font-medium text-slate-500">Question Type</Label>
                                        <select
                                            id="question_type"
                                            className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 py-1 text-sm text-slate-800 focus:ring-2 focus:ring-[#594fb6]/20 focus:border-[#594fb6] outline-none"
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
                                        <Label htmlFor="question_mode" className="text-xs font-medium text-slate-500">Question Mode</Label>
                                        <select
                                            id="question_mode"
                                            className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 py-1 text-sm text-slate-800 focus:ring-2 focus:ring-[#594fb6]/20 focus:border-[#594fb6] outline-none"
                                            value={questionMode}
                                            onChange={(e) => setQuestionMode(e.target.value as "text" | "image")}
                                        >
                                            <option value="text">Text Mode</option>
                                            <option value="image">Image Mode</option>
                                        </select>
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="points" className="text-xs font-medium text-slate-500">Weight / Points</Label>
                                        <Input
                                            id="points"
                                            type="number"
                                            min={1}
                                            value={points}
                                            onChange={(e) => setPoints(Number(e.target.value))}
                                            className="h-9 bg-white text-sm"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="bloom_level" className="text-xs font-medium text-slate-500">Bloom Level</Label>
                                        <Input
                                            id="bloom_level"
                                            placeholder="Enter Bloom level..."
                                            value={bloomLevel}
                                            onChange={(e) => setBloomLevel(e.target.value)}
                                            className="h-9 bg-white text-sm"
                                        />
                                    </div>
                                </div>

                                {/* Optional Media - Hidden for matching and true/false questions */}
                                {questionType !== "matching" && questionType !== "true_false" && (
                                <div className="pt-4 border-t border-slate-100">
                                    <div className="space-y-2">
                                        <Label className="text-xs font-medium text-slate-500">
                                            {questionMode === "image" ? "Question Images (Required)" : "Question Image (Optional)"}
                                        </Label>
                                        <div className="border border-dashed border-slate-200 rounded-xl p-4 bg-slate-50/50">
{imagePreviews.length > 0 ? (
                                                    <div className="flex flex-wrap gap-2">
                                                        {imagePreviews.map((preview, index) => (
                                                            <div key={index} className="relative inline-block">
                                                                <img src={preview} alt="Preview" className="max-h-24 rounded-lg border border-slate-200" />
                                                                <Button type="button" variant="ghost" size="icon" className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-white border border-slate-200 shadow-sm hover:bg-red-50 hover:text-red-500" onClick={() => removeImage(index)}>
                                                                    <Trash2 className="h-3 w-3" />
                                                                </Button>
                                                                {imageFilenames[index] && (
                                                                    <span className="absolute -bottom-3 left-0 text-[9px] text-slate-500 truncate max-w-[80px]">
                                                                        {imageFilenames[index]}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        ))}
                                                        {questionMode === "image" && (
                                                            <label htmlFor="image-upload" className="flex items-center justify-center w-24 h-24 border-2 border-dashed border-slate-200 rounded-xl cursor-pointer hover:border-[#594fb6] text-slate-400">
                                                                <Plus className="h-6 w-6" />
                                                                <input ref={fileInputRef} id="image-upload" type="file" accept="image/*" multiple={questionMode === "image"} className="sr-only" onChange={handleImageChange} />
                                                            </label>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <div className="text-center">
                                                        <Upload className="h-5 w-5 mx-auto text-slate-300 mb-1.5" />
                                                        <div className="text-xs text-slate-500">
                                                            <label htmlFor="image-upload" className="cursor-pointer text-[#594fb6] hover:text-[#594fb6]/80 font-medium">
                                                                {questionMode === "image" ? "Upload images (bulk)" : "Upload image"}
                                                                <input ref={fileInputRef} id="image-upload" type="file" accept="image/*" multiple={questionMode === "image"} className="sr-only" onChange={handleImageChange} />
                                                            </label>
                                                        </div>
                                                    </div>
                                                )}
                                        </div>
                                    </div>
                                </div>
                                )}
                            </CardContent>
                            )}
                        </Card>

                    </div>

                    {/* SIDEBAR: ACTIONS */}
                    <div className="space-y-6">
                        {isEditMode && (
                            <QuestionQualityPanel quality={questionQuality} loading={qualityLoading} />
                        )}
                        <div className="bg-white rounded-xl border border-slate-200 shadow-[0_4px_12px_-2px_rgba(0,0,0,0.08)] sticky top-6 overflow-hidden">
                            <div className="px-5 py-4 border-b border-slate-100">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-8 h-8 rounded-lg bg-[#594fb6]/10 flex items-center justify-center">
                                        <CheckCircle2 className="h-4 w-4 text-[#594fb6]" />
                                    </div>
                                    <div>
                                        <p className="text-sm font-semibold text-slate-900">Save Question</p>
                                        <p className="text-[11px] text-slate-400">All fields validated</p>
                                    </div>
                                </div>
                            </div>
                            <div className="px-5 py-4 space-y-2.5">
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="w-full border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900 h-9 text-sm"
                                    disabled={saving}
                                    onClick={handlePreview}
                                >
                                    <Eye className="mr-2 h-3.5 w-3.5" />
                                    Preview
                                </Button>
                                <Button
                                    type="button"
                                    className="w-full bg-[#594fb6] hover:bg-[#4a41a0] h-9 text-sm shadow-sm"
                                    disabled={saving}
                                    onClick={(e) => handleSubmit(e, false)}
                                >
                                    {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                                    Save & Return
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="w-full border-[#594fb6]/20 text-[#594fb6] hover:bg-[#594fb6]/5 h-9 text-sm font-semibold"
                                    disabled={saving}
                                    onClick={(e) => handleSubmit(e, true)}
                                >
                                    {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-3.5 w-3.5" />}
                                    Save & Add Another
                                </Button>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="w-full text-slate-400 hover:text-slate-600 h-8 text-xs"
                                    onClick={() => {
                                        if (typeof window !== 'undefined') {
                                            router.back();
                                        }
                                    }}
                                >
                                    Cancel
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            </form>

            {/* Preview Dialog */}
            <Dialog 
                open={isPreviewDialogOpen} 
                onOpenChange={setIsPreviewDialogOpen}
                key={`${questionType}-${matchingStep}-${matchingQuestions.length}-${globalOptions.length}-${correctAnswers.size}`}
            >
                <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto [&>button]:top-4 [&>button]:right-4">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-lg">
                            <div className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center">
                                <Eye className="h-4 w-4 text-slate-500" />
                            </div>
                            Question Preview
                        </DialogTitle>
                        <DialogDescription>
                            Review how your question will appear to students
                        </DialogDescription>
                    </DialogHeader>
                    
                    <div className="space-y-6">
                        {/* Question Header */}
                        <div className="border-b border-slate-100 pb-4">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="px-2.5 py-1 bg-slate-100 text-slate-600 rounded-md text-[11px] font-semibold">
                                    {questionType.replace('_', ' ').toUpperCase()}
                                </span>
                                <span className="px-2.5 py-1 bg-slate-100 text-slate-600 rounded-md text-[11px] font-semibold">
                                    {points} {points === 1 ? 'Point' : 'Points'}
                                </span>
                            </div>
                        </div>

                        {/* Question Text */}
                        <div className="space-y-2">
                            <Label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Question</Label>
                            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                                <p className="text-base whitespace-pre-wrap">{questionText || <span className="text-slate-300 italic">No question text provided</span>}</p>
                                {imagePreviews.length > 0 && (
                                    <div className="mt-3">
                                        <img 
                                            src={imagePreviews[0]} 
                                            alt="Question image" 
                                            className="max-w-full h-auto rounded-lg border border-slate-200"
                                        />
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Answer Options */}
                        {(questionType === "multiple_choice" || questionType === "true_false") && (
                            <div className="space-y-2">
                                <Label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Answer Options</Label>
                                <div className="space-y-2">
                                    {options.filter(o => o.option_text && o.option_text.trim()).map((option, index) => (
                                        <div 
                                            key={option.id} 
                                            className={`p-3 rounded-xl border flex items-center gap-3 ${
                                                option.is_correct 
                                                    ? 'bg-emerald-50/50 border-emerald-200' 
                                                    : 'bg-white border-slate-200'
                                            }`}
                                        >
                                            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                                                option.is_correct 
                                                    ? 'bg-emerald-500 border-emerald-500' 
                                                    : 'border-slate-300'
                                            }`}>
                                                {option.is_correct && (
                                                    <div className="w-1.5 h-1.5 rounded-full bg-white" />
                                                )}
                                            </div>
                                            <span className={`flex-1 text-sm ${
                                                option.is_correct ? 'font-medium text-emerald-800' : 'text-slate-700'
                                            }`}>
                                                {String.fromCharCode(65 + index)}. {option.option_text || ""}
                                            </span>
                                            {option.is_correct && (
                                                <span className="text-[10px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded font-semibold">
                                                    Correct
                                                </span>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Fill in the Blank */}
                        {questionType === "blank" && (
                            <div className="space-y-2">
                                <Label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Answer</Label>
                                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                                    <p className="text-slate-800 font-medium">
                                        {options[0]?.option_text || <span className="text-slate-300 italic">No answer provided</span>}
                                    </p>
                                </div>
                                {options[0]?.option_text && (
                                    <div className="p-3 bg-amber-50 rounded-xl border border-amber-200">
                                        <p className="text-xs text-amber-800">
                                            <strong>Preview:</strong> "{questionText.replace(/_______/g, `<span class="font-bold text-blue-600">${options[0].option_text}</span>`)}"
                                        </p>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Matching */}
                        {questionType === "matching" && (
                            <div className="space-y-4">
                                <h3 className="font-semibold text-lg">Matching Questions Preview:</h3>

                                {/* Show side-by-side matching interface */}
                                {matchingStep === "answers" && completedQuestions.length > 0 ? (
                                    <div className="space-y-4">
                                        <p className="text-xs text-slate-400 mb-3">
                                            Match each item in Column A with the correct corresponding item from Column B:
                                        </p>

                                        {/* Two-Column Matching Interface Preview */}
                                        <div className="border border-slate-200 rounded-xl overflow-hidden">
                                            <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                                                {/* Column A - Questions */}
                                                <div className="bg-slate-50 p-4">
                                                    <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Questions</h4>
                                                    <div className="space-y-2">
                                                        {completedQuestions.map((question, qIndex) => {
                                                            const selectedLetter = correctAnswers.get(question.id);
                                                            const selectedOption = globalOptions.find(opt => opt.letter === selectedLetter);
                                                            
                                                            return (
                                                                <div
                                                                    key={question.id}
                                                                    className={`p-3 rounded-xl border transition-all ${
                                                                        selectedLetter ? 'bg-emerald-50/50 border-emerald-200' : 'bg-white border-slate-200'
                                                                    }`}
                                                                >
                                                                    <div className="flex items-start gap-2">
                                                                        <span className="text-xs font-semibold text-slate-400 w-4 mt-0.5">{qIndex + 1}.</span>
                                                                        <div className="flex-1 min-w-0">
                                                                            <p className="text-sm text-slate-800">{question.question_text}</p>
                                                                            {selectedOption && (
                                                                                <div className="mt-1.5 flex items-center gap-1 text-emerald-600">
                                                                                    <CheckCircle2 className="h-3 w-3" />
                                                                                    <span className="text-xs font-medium">{selectedOption.letter}. {selectedOption.option_text}</span>
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </div>

                                                {/* Column B - Options */}
                                                <div className="bg-white p-4">
                                                    <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Options</h4>
                                                    <div className="space-y-2">
                                                        {globalOptions.map((option) => {
                                                            const isUsed = Array.from(correctAnswers.values()).includes(option.letter);
                                                            const questionId = Array.from(correctAnswers.entries()).find(([_, letter]) => letter === option.letter)?.[0];
                                                            const questionIndex = questionId ? completedQuestions.findIndex(q => q.id === questionId) : -1;
                                                            
                                                            return (
                                                                <div
                                                                    key={option.id}
                                                                    className={`p-2.5 rounded-xl border transition-all ${
                                                                        isUsed ? 'bg-[#594fb6]/5 border-[#594fb6]/20' : 'bg-white border-slate-200'
                                                                    }`}
                                                                >
                                                                    <div className="flex items-center gap-2.5">
                                                                        <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all ${
                                                                            isUsed 
                                                                                ? 'bg-[#594fb6] border-[#594fb6]' 
                                                                                : 'border-slate-300'
                                                                        }`}>
                                                                            {isUsed && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                                                                        </div>
                                                                        <span className={`text-sm flex-1 ${
                                                                            isUsed ? 'text-[#594fb6] font-medium' : 'text-slate-700'
                                                                        }`}>
                                                                            {option.letter}. {option.option_text || `Option ${option.letter}`}
                                                                        </span>
                                                                        {isUsed && questionIndex >= 0 && (
                                                                            <span className="text-[10px] bg-[#594fb6]/10 text-[#594fb6] px-1.5 py-0.5 rounded font-medium">
                                                                                Q{questionIndex + 1}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Answer Key */}
                                        <div className="mt-4 p-3 bg-slate-50 rounded-xl border border-slate-200">
                                            <p className="text-xs font-medium text-slate-500 mb-2 uppercase tracking-wider">Answer Key</p>
                                            <div className="flex flex-wrap gap-2">
                                                {completedQuestions.map((question, qIndex) => {
                                                    const correctLetter = correctAnswers.get(question.id);
                                                    const selectedOption = globalOptions.find(opt => opt.letter === correctLetter);
                                                    return (
                                                        <span key={question.id} className="px-2.5 py-1 bg-white border border-slate-200 text-slate-700 rounded-md text-xs font-medium">
                                                            {qIndex + 1} → {selectedOption ? `${correctLetter}. ${selectedOption.option_text}` : '?'}
                                                        </span>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    </div>
                                ) : matchingStep === "options" ? (
                                    <div className="space-y-4">
                                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                                            <p className="text-xs font-medium text-slate-500 mb-2 uppercase tracking-wider">Step 2: Global Options Pool</p>
                                            <div className="space-y-1">
                                                {globalOptions.filter(o => o.option_text.trim()).map((option) => (
                                                    <div key={option.id} className="text-sm text-slate-700">
                                                        {option.letter}. {option.option_text}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                                            <p className="text-xs font-medium text-slate-500 mb-2 uppercase tracking-wider">Questions Added</p>
                                            <div className="space-y-1">
                                                {matchingQuestions.filter(q => q.question_text.trim()).map((question, qIndex) => (
                                                    <div key={question.id} className="text-sm text-slate-700">
                                                        {qIndex + 1}. {question.question_text}
                                                    </div>
                                                ))},
                                            </div>
                                        </div>
                                        <p className="text-sm text-slate-400 italic">
                                            Proceed to Step 3 to assign correct answers and see the complete preview.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                                            <p className="text-xs font-medium text-slate-500 mb-2 uppercase tracking-wider">Step 1: Column A (Questions)</p>
                                            <div className="space-y-1">
                                                {matchingQuestions.filter(q => q.question_text.trim()).map((question, qIndex) => (
                                                    <div key={question.id} className="text-sm text-slate-700">
                                                        {qIndex + 1}. {question.question_text}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                        <div className="p-4 bg-amber-50 rounded-xl border border-amber-200">
                                            <p className="text-amber-800 text-sm font-medium">Progress: Step 1 of 3</p>
                                            <ul className="text-amber-700 text-xs mt-2 space-y-0.5">
                                                <li>✓ Step 1: Add questions in Column A</li>
                                                <li className="text-slate-400">⏳ Step 2: Create options in Column B</li>
                                                <li className="text-slate-400">⏳ Step 3: Assign correct answers</li>
                                            </ul>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Essay Type */}
                        {questionType === "essay" && (
                            <div className="space-y-2">
                                <Label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Expected Answer</Label>
                                {expectedAnswer ? (
                                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                                        <p className="text-sm whitespace-pre-wrap text-slate-700">{expectedAnswer}</p>
                                    </div>
                                ) : (
                                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                                        <p className="text-slate-400 italic text-sm">No expected answer set...</p>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Explanation */}
                        {explanation && (
                            <div className="space-y-2 border-t border-slate-100 pt-4">
                                <Label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Explanation</Label>
                                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                                    <p className="text-sm whitespace-pre-wrap text-slate-700">{explanation}</p>
                                </div>
                            </div>
                        )}

                        {/* Missing Fields Warning */}
                        {getMissingFields().length > 0 ? (
                            <div className="p-3 bg-red-50 rounded-xl border border-red-200 space-y-2">
                                <p className="text-xs font-semibold text-red-700">Missing Required Fields:</p>
                                <div className="flex flex-wrap gap-2">
                                    {getMissingFields().map(field => (
                                        <div 
                                            key={field}
                                            className="px-2 py-1 text-xs font-medium text-red-700 bg-white rounded-md border border-red-200 shadow-sm"
                                        >
                                            {field}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            <div className="flex items-center gap-2 p-3 bg-emerald-50 rounded-xl border border-emerald-200">
                                <CheckCircle2 className="h-4 w-4 text-emerald-500 flex-shrink-0" />
                                <p className="text-xs text-emerald-700">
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
