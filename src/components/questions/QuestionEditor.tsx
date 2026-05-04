"use client";

import React, { useEffect, useState, useRef } from "react";
import { useRouter, useParams } from "next/navigation";
import { questionApi, topicApi, examApi, questionOptionApi, examQuestionApi, teacherApi, adminApi, encoderApi, passageApi, type Topic, type Exam, type Question, type QuestionOption, type Passage } from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { ArrowLeft, Loader2, Plus, Trash2, CheckCircle2, HelpCircle, Upload, Settings, RotateCcw, Eye, Image as ImageIcon, FileText, Shuffle, Save, BookOpen as BookOpenIcon, AlertCircle } from "lucide-react";
import { InstructionManager } from "@/components/admin/InstructionManager";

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
    const [topics, setTopics] = useState<Topic[]>([]);
    const [isPreviewDialogOpen, setIsPreviewDialogOpen] = useState(false);

    // Passage States (NEW)
    const [isPassageBased, setIsPassageBased] = useState(false);
    const [passages, setPassages] = useState<any[]>([]);
    const [selectedPassageId, setSelectedPassageId] = useState<number | "new" | null>(null);
    const [newPassageTitle, setNewPassageTitle] = useState("");
    const [newPassageContent, setNewPassageContent] = useState("");
    const [loadingPassages, setLoadingPassages] = useState(false);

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
            setTopics([]); // Topics no longer needed, set to empty array
            
            if (examData && examData.id === examId) {
                console.log("Successfully loaded exam data");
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
                        setQuestionType(questionData.question_type as any);
                        setPoints(questionData.points || 1);
                        setImagePreview(questionData.question_image || null);

                        if (questionData.topic) {
                            setTopicName(questionData.topic.topic_name || "");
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

                        console.log("Successfully loaded question data for editing");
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
                if (parsed.topicName) setTopicName(parsed.topicName);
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
                topicName,
                questionType,
                points
            }));
        }
    }, [topicName, questionType, points, loading]);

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
            
            try {
                // Compress image to reduce base64 size
                const compressedImage = await compressImage(file, 800, 0.7);
                setQuestionImage(file); // Keep original for reference
                setImagePreview(compressedImage);
            } catch (error) {
                console.error("Image compression failed:", error);
                // Fallback to original
                setQuestionImage(file);
                const reader = new FileReader();
                reader.onloadend = () => {
                    setImagePreview(reader.result as string);
                };
                reader.readAsDataURL(file);
            }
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
    const handleMatchingImageChange = async (questionId: number, e: React.ChangeEvent<HTMLInputElement>) => {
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

            try {
                // Compress image to reduce base64 size
                const compressedImage = await compressImage(file, 800, 0.7);
                setMatchingQuestions(matchingQuestions.map(q => 
                    q.id === questionId ? { 
                        ...q, 
                        question_image: file, // Keep original for reference
                        image_preview: compressedImage // Store compressed base64
                    } : q
                ));
            } catch (error) {
                console.error("Image compression failed:", error);
                // Fallback to original
                const reader = new FileReader();
                reader.onloadend = () => {
                    setMatchingQuestions(matchingQuestions.map(q => 
                        q.id === questionId ? { 
                            ...q, 
                            question_image: file, 
                            image_preview: reader.result as string 
                        } : q
                    ));
                };
                reader.readAsDataURL(file);
            }
        }
    };

    const removeMatchingImage = (questionId: number) => {
        setMatchingQuestions(matchingQuestions.map(q => 
            q.id === questionId ? { 
                ...q, 
                question_image: null, 
                image_preview: null 
            } : q
        ));
    };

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

    const validateForm = (): boolean => {
        // Topic validation - required for all
        if (!topicName.trim()) {
            toast.error("Please enter a Topic name");
            return false;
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

        if (!explanation.trim() && questionType !== "matching") {
            toast.error("Please enter an explanation");
            return false;
        }
        return true;
    };

    const validateFormForPreview = (): boolean => {
        // For matching questions, allow preview at any step to show progress
        if (questionType === "matching") {
            // Always allow preview for matching questions to show current progress
            return true;
        }
        
        // For other question types, require question text
        if (!questionText.trim()) {
            toast.error("Please enter question text to preview");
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
    const handleBackendMatchingFormat = async (finalTopicName: string, addAnother: boolean = false, finalPassageId: number | null = null) => {
        // BACKEND FORMAT: Create single question with matching_pairs
        let resolvedTopicId = 0;
        try {
            const existingTopics = await topicApi.getAll();
            const existingTopic = Array.isArray(existingTopics)
                ? existingTopics.find((t: any) => 
                    t?.name?.toLowerCase() === finalTopicName.toLowerCase() || 
                    t?.topic_name?.toLowerCase() === finalTopicName.toLowerCase()
                )
                : null;
            if (existingTopic) {
                resolvedTopicId = existingTopic.id;
            } else {
                const categoryId = exam?.category_id || 0;
                const newTopic = await topicApi.create({
                    topic_name: finalTopicName,
                    category_id: categoryId,
                    difficulty_level: "intermediate" as const,
                    is_active: true
                });
                resolvedTopicId = newTopic.id;
                console.log("Created new topic for backend matching:", newTopic);
            }
        } catch (topicErr) {
            console.error("Topic resolution failed for backend matching:", topicErr);
            toast.error("Failed to resolve topic for matching question. Please check topic name and try again.");
            setSaving(false);
            return;
        }
        
        if (!resolvedTopicId || resolvedTopicId === 0) {
            toast.error("Topic ID is required for matching questions. Please enter a valid topic name.");
            setSaving(false);
            return;
        }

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
            topic_id: resolvedTopicId,
            created_by: user?.id,
            points: points || matchingPairs.length,
            explanation: explanation || undefined,
            approved: true,
            passage_id: finalPassageId,
            matching_pairs: matchingPairs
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

    const handleFrontendMatchingFormat = async (finalTopicName: string, addAnother: boolean = false, finalPassageId: number | null = null) => {
        // FRONTEND FORMAT: Create multiple questions using new bulk endpoint
        let resolvedTopicId = 0;
        try {
            const existingTopics = await topicApi.getAll();
            const existingTopic = Array.isArray(existingTopics)
                ? existingTopics.find((t: any) => 
                    t?.name?.toLowerCase() === finalTopicName.toLowerCase() || 
                    t?.topic_name?.toLowerCase() === finalTopicName.toLowerCase()
                )
                : null;
            if (existingTopic) {
                resolvedTopicId = existingTopic.id;
            } else {
                const categoryId = exam?.category_id || 0;
                const newTopic = await topicApi.create({
                    topic_name: finalTopicName,
                    category_id: categoryId,
                    difficulty_level: "intermediate" as const,
                    is_active: true
                });
                resolvedTopicId = newTopic.id;
                console.log("Created new topic for frontend matching:", newTopic);
            }
        } catch (topicErr) {
            console.error("Topic resolution failed for frontend matching:", topicErr);
            toast.error("Failed to resolve topic for matching questions. Please check topic name and try again.");
            setSaving(false);
            return;
        }
        
        if (!resolvedTopicId || resolvedTopicId === 0) {
            toast.error("Topic ID is required for matching questions. Please enter a valid topic name.");
            setSaving(false);
            return;
        }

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
                topic_id: resolvedTopicId,
                created_by: user?.id,
                points: points || 1,
                explanation: matchingQuestion.explanation?.trim() || explanation || undefined,
                approved: true,
                passage_id: finalPassageId,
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
                const finalTopicName = topicName.trim();
                
                if (!finalTopicName) {
                    toast.error("Please enter a topic name");
                    setSaving(false);
                    return;
                }
                
                // Handle format choice
                if (matchingFormat === "backend_pairs") {
                    // BACKEND FORMAT: Create single question with matching_pairs
                    await handleBackendMatchingFormat(finalTopicName, addAnother, finalPassageId);
                    return;
                }
                
                // FRONTEND FORMAT: Create multiple questions (original logic)
                await handleFrontendMatchingFormat(finalTopicName, addAnother, finalPassageId);
                return;
            } else {
                // NON-MATCHING QUESTION HANDLING - Single question creation
                const finalTopicName = topicName.trim();
                
                if (!finalTopicName) {
                    toast.error("Please enter a topic name");
                    setSaving(false);
                    return;
                }
                
                // Handle topic resolution - CRITICAL: Backend requires valid topic_id
                let resolvedTopicId = 1; // Default to 1 to satisfy backend requirement
                try {
                    console.log('[QuestionEditor] Resolving topic:', finalTopicName);
                    const existingTopics = await topicApi.getAll();
                    console.log('[QuestionEditor] Existing topics fetched:', existingTopics?.length || 0);
                    
                    const existingTopic = Array.isArray(existingTopics) 
                        ? existingTopics.find((t: any) => 
                            t?.name?.toLowerCase() === finalTopicName.toLowerCase() || 
                            t?.topic_name?.toLowerCase() === finalTopicName.toLowerCase()
                        )
                        : null;
                    if (existingTopic) {
                        resolvedTopicId = existingTopic.id;
                        console.log('[QuestionEditor] Found existing topic:', existingTopic);
                    } else {
                        // Create new topic first before creating question
                        console.log('[QuestionEditor] Creating new topic:', finalTopicName);
                        const categoryId = exam?.category_id || 1;
                        const topicPayload = {
                            topic_name: finalTopicName,
                            category_id: categoryId,
                            difficulty_level: "intermediate" as const,
                            is_active: true
                        };
                        console.log('[QuestionEditor] Topic payload:', topicPayload);
                        
                        const newTopic = await topicApi.create(topicPayload);
                        resolvedTopicId = newTopic?.id || 1;
                        console.log('[QuestionEditor] Created new topic:', newTopic);
                    }
                } catch (topicErr: any) {
                    console.error('[QuestionEditor] Topic resolution failed:', topicErr);
                    console.error('[QuestionEditor] Topic error details:', {
                        message: topicErr.message,
                        status: topicErr.status,
                        statusText: topicErr.statusText
                    });
                    // Fallback to 1 is already set
                }
                
                // CRITICAL: Backend requires topic_id to exist
                if (!resolvedTopicId || resolvedTopicId === 0) {
                    resolvedTopicId = 1; // Final fallback
                }
                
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
                    topic_id: resolvedTopicId,  // CRITICAL: Backend requires this
                    created_by: user.id,
                    points: points || 1,
                    explanation: explanation || undefined,
                    approved: true,
                    passage_id: finalPassageId,
                    options: (questionType === "multiple_choice" || questionType === "true_false" || questionType === "blank") ? optionsPayload : undefined
                };

                // Use compressed image from preview (already base64)
                if (imagePreview && imagePreview.startsWith('data:image')) {
                    questionData.question_image = imagePreview;
                }
                
                console.log('[QuestionEditor] Creating question with payload:', JSON.stringify(questionData, null, 2));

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
                        console.log('[QuestionEditor] Using questionApi.create for admin/encoder');
                        savedQuestion = await questionApi.create(questionData);
                        console.log('[QuestionEditor] Question created successfully:', savedQuestion);
                    } else {
                        // Teachers use teacher API
                        console.log('[QuestionEditor] Using teacherApi.addQuestionsToExam for teacher');
                        const examQuestionData = {
                            questions: [{
                                ...questionData,
                            }]
                        };
                        const result = await teacherApi.addQuestionsToExam(examId, examQuestionData);
                        savedQuestion = Array.isArray(result) ? result[0] : result;
                        console.log('[QuestionEditor] Question created via teacher API:', savedQuestion);
                    }
                }

                // Handle both direct response and wrapped response format
                // teacherApi.addQuestionsToExam returns an array of questions
                let savedQuestionId: number | undefined;
                if (Array.isArray(savedQuestion)) {
                    savedQuestionId = savedQuestion[0]?.id;
                } else {
                    savedQuestionId = savedQuestion?.id || (savedQuestion as any)?.data?.id;
                }
                
                if (!savedQuestionId) {
                    throw new Error(isEditMode ? "Failed to update the question record" : "Failed to create the question record");
                }

                toast.success(isEditMode ? "Question updated successfully!" : "Question created and linked to exam!");
                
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
                stack: error.stack?.substring(0, 500)
            });
            
            // Check for specific error types
            let errorMsg = error.message || (isEditMode ? "Failed to update question" : "Failed to create question");
            
            if (error.status === 500) {
                errorMsg = "Server error (500): The backend encountered an error. Please check the server logs or contact support.";
            } else if (error.status === 405) {
                errorMsg = `Method not allowed (405): The API endpoint doesn't support this operation.`;
            } else if (error.status === 404) {
                errorMsg = "API endpoint not found (404). The backend route may not exist.";
            } else if (error.status === 422) {
                errorMsg = `Validation failed: ${error.message}`;
            }
            
            const sanitizeMessage = (message: string) => {
                return message
                    .replace(/[a-f0-9]{40,}/gi, '[DATA]')
                    .replace(/0x[0-9a-f]+/gi, '[BIN]')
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

    return (
        <div className="space-y-6 pb-20">
            {/* Exam Info Header */}
            {exam && (
                <div className="bg-gradient-to-r from-purple-50 to-indigo-50 rounded-xl p-4 border border-purple-100 shadow-sm">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
                                <FileText className="h-6 w-6 text-[#594fb6]" />
                            </div>
                            <div>
                                <h2 className="text-lg font-bold text-slate-900">{exam.exam_title}</h2>
                                <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                                    <span>Category: {exam.category?.name || "N/A"}</span>
                                    <span className="hidden md:inline">â¢</span>
                                    <span>Duration: {exam.total_time}min</span>
                                    <span className="hidden md:inline">â¢</span>
                                    <span>Status: {exam.is_active ? "Active" : "Inactive"}</span>
                                </div>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <Badge className={exam.is_active ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-700"}>
                                {exam.is_active ? "Active" : "Inactive"}
                            </Badge>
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
                    }}>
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

                        {/* PASSAGE SELECTION (NEW) */}
                        <Card className="border-purple-100 shadow-sm overflow-hidden">
                            <CardHeader className="pb-3 border-b border-purple-50 bg-purple-50/50">
                                <CardTitle className="flex items-center justify-between text-purple-900 text-base font-bold">
                                    <div className="flex items-center gap-2">
                                        <FileText className="h-5 w-5 text-purple-600" />
                                        Step 0: Question Context
                                    </div>
                                    <div className="flex items-center gap-2 bg-white px-3 py-1 rounded-full border border-purple-200 shadow-sm">
                                        <span className="text-xs font-semibold text-purple-700">Passage-Based?</span>
                                        <input 
                                            type="checkbox" 
                                            checked={isPassageBased} 
                                            onChange={(e) => setIsPassageBased(e.target.checked)}
                                            className="h-4 w-4 text-purple-600 rounded border-purple-300 focus:ring-purple-500"
                                        />
                                    </div>
                                </CardTitle>
                            </CardHeader>
                            {isPassageBased && (
                                <CardContent className="pt-4 space-y-4 bg-purple-50/10">
                                    <div className="space-y-2">
                                        <Label className="text-sm font-semibold text-slate-700">Select Existing Passage or Create New</Label>
                                        <Select 
                                            value={selectedPassageId?.toString() || ""} 
                                            onValueChange={(val) => setSelectedPassageId(val === "new" ? "new" : parseInt(val))}
                                        >
                                            <SelectTrigger className="w-full bg-white border-purple-200">
                                                <SelectValue placeholder="-- Select a Passage --" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="new" className="text-purple-600 font-bold">+ Create New Passage</SelectItem>
                                                {passages.map((p) => (
                                                    <SelectItem key={p.id} value={p.id.toString()}>
                                                        {p.title || `Passage #${p.id}`} ({p.questions_count || 0} questions)
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    {selectedPassageId === "new" && (
                                        <div className="space-y-4 p-4 bg-white rounded-xl border border-purple-100 shadow-sm animate-in fade-in slide-in-from-top-2 duration-300">
                                            <div className="space-y-2">
                                                <Label htmlFor="passage_title" className="text-xs font-bold text-purple-700">Passage Title (Optional)</Label>
                                                <Input 
                                                    id="passage_title"
                                                    placeholder="e.g., Reading Comprehension: The Solar System"
                                                    value={newPassageTitle}
                                                    onChange={(e) => setNewPassageTitle(e.target.value)}
                                                    className="border-purple-100 focus:ring-purple-500"
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <Label htmlFor="passage_content" className="text-xs font-bold text-purple-700">Passage Content <span className="text-red-500">*</span></Label>
                                                <Textarea 
                                                    id="passage_content"
                                                    placeholder="Paste the passage text here..."
                                                    value={newPassageContent}
                                                    onChange={(e) => setNewPassageContent(e.target.value)}
                                                    rows={8}
                                                    className="border-purple-100 focus:ring-purple-500"
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {selectedPassageId && selectedPassageId !== "new" && (
                                        <div className="p-3 bg-white rounded-lg border border-purple-100 text-xs text-slate-600 italic line-clamp-3">
                                            {passages.find(p => p.id === selectedPassageId)?.content}
                                        </div>
                                    )}
                                </CardContent>
                            )}
                            {!isPassageBased && (
                                <CardContent className="py-4 text-center">
                                    <p className="text-sm text-slate-500">Standalone question mode. Toggle to add a passage for comprehension questions.</p>
                                </CardContent>
                            )}
                        </Card>

                        {/* 1. CORE DETAILS: TOPIC, QUESTION, EXPLANATION & ANSWER */}
                        <Card className="focus:border-[#594fb6] shadow-sm">
                            <CardHeader className="pb-3 border-b border-purple-50 bg-purple-50/50">
                                <CardTitle className="flex items-center gap-2 text-purple-900 text-base font-bold">
                                    <HelpCircle className="h-5 w-5 text-purple-600" />
                                    Step 1: Question Core
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="pt-4 space-y-6">

                                {/* Question Text - Hidden for Matching Questions */}
                                {questionType !== "matching" && (
                                    <div className="space-y-3">
                                        <Label htmlFor="question_text" className="text-sm font-semibold flex items-center gap-2">
                                            <FileText className="h-4 w-4 text-indigo-500" />
                                            1. Question Content <span className="text-red-500">*</span>
                                        </Label>
                                        <Textarea
                                            id="question_text"
                                            placeholder="What is the question you want to ask?"
                                            value={questionText}
                                            onChange={(e) => setQuestionText(e.target.value)}
                                            required
                                            rows={4}
                                            className="text-base border-slate-200 focus-visible:ring-indigo-500 bg-white shadow-sm rounded-xl transition-all"
                                        />
                                    </div>
                                )}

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
                                                        className={`flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border-2 transition-colors ${option.is_correct ? "bg-emerald-500 border-emerald-500" : "border-slate-300 hover:border-[#594fb6]"}`}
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
                                    <div className="space-y-3 pt-4 border-t border-slate-100">
                                        <Label className="text-sm font-semibold flex items-center gap-2">
                                            2. Correct Answer *
                                        </Label>

                                        <p className="text-xs text-slate-500 mb-2">
                                            Enter the correct answer for the blank. Use _______ in the question text to indicate where the blank should appear.
                                        </p>

                                        <div className="flex items-center gap-3 bg-purple-50/50 p-3 rounded-lg border border-purple-200">
                                            <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-[#594fb6] border-[#594fb6]">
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
                                                className="flex-1 border-purple-200 bg-purple-50/30"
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
                                                1. Matching Questions *
                                            </Label>
                                            {matchingStep === "questions" && (
                                                <Button type="button" variant="outline" size="sm" onClick={addMatchingQuestion} className="h-8 text-xs bg-white hover:bg-slate-50">
                                                    <Plus className="h-3 w-3 mr-1" /> Add Question
                                                </Button>
                                            )}
                                        </div>

                                        {/* NEW: Format Choice */}
                                        <div className="p-3 bg-purple-50 border border-purple-200 rounded-lg">
                                            <Label className="text-sm font-semibold text-purple-800 mb-2 block">
                                                Question Format (Choose One):
                                            </Label>
                                            <div className="flex items-center gap-4">
                                                <label className="flex items-center gap-2 cursor-pointer">
                                                    <input
                                                        type="radio"
                                                        name="matchingFormat"
                                                        value="frontend_individual"
                                                        checked={matchingFormat === "frontend_individual"}
                                                        onChange={(e) => setMatchingFormat(e.target.value as any)}
                                                        className="text-[#594fb6]"
                                                    />
                                                    <span className="text-sm">
                                                        <strong>Individual Questions</strong> (Original - creates separate questions)
                                                    </span>
                                                </label>
                                                <label className="flex items-center gap-2 cursor-pointer">
                                                    <input
                                                        type="radio"
                                                        name="matchingFormat"
                                                        value="backend_pairs"
                                                        checked={matchingFormat === "backend_pairs"}
                                                        onChange={(e) => setMatchingFormat(e.target.value as any)}
                                                        className="text-[#594fb6]"
                                                    />
                                                    <span className="text-sm">
                                                        <strong>Matching Pairs</strong> (Backend format - single question)
                                                    </span>
                                                </label>
                                            </div>
                                            <div className="mt-2 text-xs text-purple-700">
                                                {matchingFormat === "frontend_individual" ? (
                                                    <p>Creates separate multiple-choice questions for maximum flexibility and reusability.</p>
                                                ) : (
                                                    <p>Creates one matching question with pairs for traditional matching interface.</p>
                                                )}
                                            </div>
                                        </div>

                                        {/* Step Indicator */}
                                        <div className="flex items-center gap-2 mb-4">
                                            <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium ${
                                                matchingStep === "questions" 
                                                    ? "bg-purple-100 text-purple-700 border-purple-200" 
                                                    : "bg-green-100 text-green-700 border-green-200"
                                            }`}>
                                                <div className={`w-4 h-4 rounded-full flex items-center justify-center ${
                                                    matchingStep === "questions" ? "bg-purple-500" : "bg-green-500"
                                                }`}>
                                                    {matchingStep === "questions" ? "1" : "✓"}
                                                </div>
                                                Step 1: Column A (Questions)
                                            </div>
                                            <div className="w-8 h-0.5 bg-slate-300"></div>
                                            <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium ${
                                                matchingStep === "options" 
                                                    ? "bg-purple-100 text-purple-700 border-purple-200" 
                                                    : matchingStep === "answers"
                                                    ? "bg-green-100 text-green-700 border-green-200"
                                                    : "bg-slate-100 text-slate-500 border-slate-200"
                                            }`}>
                                                <div className={`w-4 h-4 rounded-full flex items-center justify-center ${
                                                    matchingStep === "options" ? "bg-purple-500" : matchingStep === "answers" ? "bg-green-500" : "bg-slate-300"
                                                }`}>
                                                    {matchingStep === "options" ? "2" : matchingStep === "answers" ? "✓" : "2"}
                                                </div>
                                                Step 2: Column B (Options)
                                            </div>
                                            <div className="w-8 h-0.5 bg-slate-300"></div>
                                            <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium ${
                                                matchingStep === "answers" 
                                                    ? "bg-purple-100 text-purple-700 border-purple-200" 
                                                    : "bg-slate-100 text-slate-500 border-slate-200"
                                            }`}>
                                                <div className={`w-4 h-4 rounded-full flex items-center justify-center ${
                                                    matchingStep === "answers" ? "bg-purple-500" : "bg-slate-300"
                                                }`}>
                                                    {matchingStep === "answers" ? "3" : "3"}
                                                </div>
                                                Step 3: Correct Answers
                                            </div>
                                        </div>

                                        {matchingStep === "questions" && (
                                            <div className="bg-slate-50 rounded-lg p-6 border border-slate-200">
                                                    <h3 className="text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
                                                        <div className="w-8 h-8 bg-[#594fb6] rounded-full flex items-center justify-center text-white font-medium">
                                                            1
                                                        </div>
                                                        Column A Questions
                                                    </h3>
                                                    <p className="text-sm text-slate-600 mb-4">
                                                        Enter your questions for Column A. Each will be converted to a separate question.
                                                    </p>
                                                    <div className="space-y-3">
                                                        {matchingQuestions.map((question, qIndex) => (
                                                            <div key={question.id} className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm">
                                                                <div className="flex items-start justify-between mb-3">
                                                                    <div className="flex items-center gap-3">
                                                                        <div className="w-8 h-8 rounded-full bg-[#594fb6] text-white flex items-center justify-center text-sm font-medium">
                                                                            {qIndex + 1}
                                                                        </div>
                                                                        <div className="flex-1">
                                                                            <Label className="text-sm font-medium text-slate-700">Question {qIndex + 1}</Label>
                                                                        </div>
                                                                    </div>
                                                                    {matchingQuestions.length > 1 && (
                                                                        <Button 
                                                                            type="button" 
                                                                            variant="outline" 
                                                                            size="sm" 
                                                                            onClick={() => removeMatchingQuestion(question.id)}
                                                                            className="text-red-500 hover:text-red-700"
                                                                        >
                                                                            <Trash2 className="h-4 w-4 mr-2" />
                                                                            Remove
                                                                        </Button>
                                                                    )}
                                                                </div>
                                                                <div className="mt-3">
                                                                    <Input
                                                                        placeholder={`Question ${qIndex + 1} text...`}
                                                                        value={question.question_text}
                                                                        onChange={(e) => updateMatchingQuestion(question.id, e.target.value)}
                                                                        className="border-slate-300 focus:border-[#594fb6] focus:ring-2 focus:ring-[#594fb6]"
                                                                    />
                                                                </div>
                                                                {/* Image Upload for Column A */}
                                                                <div className="space-y-2">
                                                                    <Label className="text-xs font-medium text-purple-600">Optional Image</Label>
                                                                    <div className="flex items-center gap-2">
                                                                        <input
                                                                            type="file"
                                                                            accept="image/*"
                                                                            onChange={(e) => handleMatchingImageChange(question.id, e)}
                                                                            className="hidden"
                                                                            id={`matching-image-${question.id}`}
                                                                        />
                                                                        <Button
                                                                            type="button"
                                                                            variant="outline"
                                                                            size="sm"
                                                                            onClick={() => document.getElementById(`matching-image-${question.id}`)?.click()}
                                                                            className="h-8 text-xs border-purple-200 text-purple-700 hover:bg-purple-50"
                                                                        >
                                                                            <ImageIcon className="h-3 w-3 mr-1" />
                                                                            {question.image_preview ? 'Change Image' : 'Add Image'}
                                                                        </Button>
                                                                        {question.image_preview && (
                                                                            <Button
                                                                                type="button"
                                                                                variant="ghost"
                                                                                size="sm"
                                                                                onClick={() => removeMatchingImage(question.id)}
                                                                                className="h-8 text-xs text-red-500 hover:text-red-700"
                                                                            >
                                                                                <Trash2 className="h-3 w-3" />
                                                                            </Button>
                                                                        )}
                                                                    </div>
                                                                    
                                                                    {question.image_preview && (
                                                                        <div className="mt-2">
                                                                            <img 
                                                                                src={question.image_preview} 
                                                                                alt={`Column A item ${qIndex + 1}`}
                                                                                className="h-20 w-20 object-cover rounded-lg border border-purple-200"
                                                                            />
                                                                        </div>
                                                                    )}
                                                                    
                                                                    {/* Topic input for individual question */}
                                                                    <div className="space-y-2">
                                                                        <Label className="text-xs font-medium text-purple-600">Optional Topic</Label>
                                                                        <Input
                                                                            placeholder={`Enter topic for item ${qIndex + 1}...`}
                                                                            value={question.topic_name || ""}
                                                                            onChange={(e) => updateMatchingTopic(question.id, e.target.value)}
                                                                            className="border-purple-200 bg-purple-50/30 text-sm"
                                                                        />
                                                                    </div>
                                                                    
                                                                    {/* Explanation input for individual question */}
                                                                    <div className="space-y-2">
                                                                        <Label className="text-xs font-medium text-purple-600">Optional Explanation</Label>
                                                                        <Textarea
                                                                            placeholder={`Enter explanation for item ${qIndex + 1}...`}
                                                                            value={question.explanation || ""}
                                                                            onChange={(e) => updateMatchingExplanation(question.id, e.target.value)}
                                                                            rows={2}
                                                                            className="border-purple-200 bg-purple-50/30 text-sm resize-none"
                                                                        />
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        ))}
                                                </div>

                                                <div className="flex justify-center mt-6">
                                                    <Button 
                                                        type="button" 
                                                        onClick={moveToOptionsStep}
                                                        className="bg-purple-600 hover:bg-purple-700"
                                                        disabled={matchingQuestions.filter(q => q.question_text.trim()).length === 0}
                                                    >
                                                        Continue to Column B (Options) →
                                                    </Button>
                                                </div>
                                            </div>
                                        )}

                                        {matchingStep === "options" && (
                                            <>
                                                <p className="text-xs text-slate-500 mb-2">
                                                    Add all possible options that will be available for all questions. These options will be used for every question.
                                                </p>

                                                <div className="space-y-4">
                                                    <div className="p-4 bg-purple-50/30 rounded-lg border border-purple-200">
                                                        <div className="flex items-center justify-between mb-3">
                                                            <h4 className="text-sm font-medium text-purple-700">Global Options Pool</h4>
                                                            <Button 
                                                                type="button" 
                                                                variant="outline" 
                                                                size="sm" 
                                                                onClick={addGlobalOption}
                                                                className="h-6 text-xs bg-white hover:bg-slate-50"
                                                            >
                                                                <Plus className="h-2 w-2 mr-1" /> Add Option
                                                            </Button>
                                                        </div>
                                                        
                                                        <div className="space-y-2">
                                                            {globalOptions.map((option, oIndex) => (
                                                                <div key={option.id} className="flex items-center gap-2">
                                                                    <div className="w-6 h-6 rounded-full bg-[#594fb6] text-white flex items-center justify-center text-xs font-medium">
                                                                        {String.fromCharCode(65 + oIndex)}
                                                                    </div>
                                                                    <div className="flex-1">
                                                                        <Label className="text-xs font-medium text-[#594fb6] mb-1 block">Column B - Option {String.fromCharCode(65 + oIndex)}</Label>
                                                                        <Input
                                                                            placeholder={`Enter Column B option ${String.fromCharCode(65 + oIndex)}...`}
                                                                            value={option.option_text}
                                                                            onChange={(e) => updateGlobalOption(option.id, e.target.value)}
                                                                            className="border-purple-200 bg-purple-50/30"
                                                                        />
                                                                    </div>
                                                                    {globalOptions.length > 1 && (
                                                                        <Button 
                                                                            type="button" 
                                                                            variant="ghost" 
                                                                            size="sm" 
                                                                            onClick={() => removeGlobalOption(option.id)}
                                                                            className="text-red-500 hover:text-red-700 h-6 w-6 p-0"
                                                                        >
                                                                            <Trash2 className="h-3 w-3" />
                                                                        </Button>
                                                                    )}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>

                                                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                                                        <p className="text-xs text-amber-800">
                                                            <strong>Note:</strong> These options will be available for ALL questions. In the next step, you'll assign the correct answer for each question.
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="flex justify-between mt-6">
                                                    <Button 
                                                        type="button" 
                                                        variant="outline"
                                                        onClick={backToQuestionsStep}
                                                        className="border-purple-200 text-purple-700 hover:bg-purple-50"
                                                    >
                                                        ← Back to Column A
                                                    </Button>
                                                    <Button 
                                                        type="button" 
                                                        onClick={moveToAnswersStep}
                                                        className="bg-[#594fb6] hover:bg-[#4a41a0]"
                                                        disabled={globalOptions.filter(o => o.option_text.trim()).length === 0}
                                                    >
                                                        Continue to Correct Answers →
                                                    </Button>
                                                </div>
                                            </>
                                        )}

                                        {matchingStep === "answers" && (
                                            <>
                                                <p className="text-xs text-slate-500 mb-2">
                                                    Match each Column A item with the correct answer from Column B. Each option can only be used once.
                                                </p>

                                                {/* Two-Column Matching Interface */}
                                                <div className="border rounded-lg overflow-hidden">
                                                    <div className="grid grid-cols-2 divide-x">
                                                        {/* Column A - Questions */}
                                                        <div className="bg-gray-50 p-4">
                                                            <h4 className="font-semibold text-sm text-gray-700 mb-3">Questions</h4>
                                                            <div className="space-y-2">
                                                                {completedQuestions.map((question, qIndex) => {
                                                                    const selectedLetter = correctAnswers.get(question.id);
                                                                    const selectedOption = globalOptions.find(opt => opt.letter === selectedLetter);
                                                                    
                                                                    return (
                                                                        <div
                                                                            key={question.id}
                                                                            className={`p-3 border rounded-lg transition-colors ${
                                                                                selectedLetter ? 'bg-green-50 border-green-200' : 'bg-white border-gray-200'
                                                                            }`}
                                                                        >
                                                                            <div className="flex items-start gap-2">
                                                                                <span className="font-medium text-sm">{qIndex + 1}.</span>
                                                                                <div className="flex-1">
                                                                                    <p className="text-sm">{question.question_text}</p>
                                                                                    {selectedOption && (
                                                                                        <div className="mt-2 flex items-center gap-1 text-green-700">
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
                                                            <h4 className="font-semibold text-sm text-gray-700 mb-3">Options</h4>
                                                            <div className="space-y-2">
                                                                {globalOptions.map((option) => {
                                                                    const isUsed = Array.from(correctAnswers.values()).includes(option.letter);
                                                                    const questionId = Array.from(correctAnswers.entries()).find(([_, letter]) => letter === option.letter)?.[0];
                                                                    const questionIndex = questionId ? completedQuestions.findIndex(q => q.id === questionId) : -1;
                                                                    
                                                                    return (
                                                                        <div
                                                                            key={option.id}
                                                                            className={`p-3 border rounded-lg transition-colors ${
                                                                                isUsed ? 'bg-purple-50 border-purple-200' : 'bg-white border-gray-200'
                                                                            }`}
                                                                        >
                                                                            <div className="flex items-center gap-3">
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => {
                                                                                        if (isUsed && questionId) {
                                                                                            // Clear selection
                                                                                            const newAnswers = new Map(correctAnswers);
                                                                                            newAnswers.delete(questionId);
                                                                                            setCorrectAnswers(newAnswers);
                                                                                        } else if (!isUsed) {
                                                                                            // Find first unanswered question
                                                                                            const unansweredQuestion = completedQuestions.find(q => !correctAnswers.has(q.id));
                                                                                            if (unansweredQuestion) {
                                                                                                setCorrectAnswer(unansweredQuestion.id, option.letter);
                                                                                            }
                                                                                        }
                                                                                    }}
                                                                                    disabled={isUsed && !questionId}
                                                                                    className={`w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
                                                                                        isUsed 
                                                                                            ? 'bg-[#594fb6] border-[#594fb6]' 
                                                                                            : 'border-gray-300 hover:border-[#594fb6]'
                                                                                    }`}
                                                                                >
                                                                                    {isUsed && (
                                                                                        <div className="w-2 h-2 rounded-full bg-white"></div>
                                                                                    )}
                                                                                </button>
                                                                                <label className={`text-sm cursor-pointer flex-1 ${
                                                                                    isUsed ? 'text-purple-700 font-medium' : 'text-gray-700'
                                                                                }`}>
                                                                                    {option.letter}. {option.option_text || `Option ${option.letter}`}
                                                                                </label>
                                                                                {isUsed && questionIndex >= 0 && (
                                                                                    <Badge variant="secondary" className="text-xs">
                                                                                        Q{questionIndex + 1}
                                                                                    </Badge>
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
                                                <div className="mt-4 p-3 bg-purple-50 rounded-lg">
                                                    <div className="flex items-center justify-between mb-2">
                                                        <span className="text-sm text-purple-800">
                                                            Progress: {correctAnswers.size} / {completedQuestions.length} questions matched
                                                        </span>
                                                        <Badge variant={correctAnswers.size === completedQuestions.length ? "default" : "secondary"}>
                                                            {correctAnswers.size === completedQuestions.length ? "Complete" : "In Progress"}
                                                        </Badge>
                                                    </div>
                                                    <div className="w-full bg-purple-200 rounded-full h-2">
                                                        <div
                                                            className="bg-[#594fb6] h-2 rounded-full transition-all duration-300"
                                                            style={{ width: `${(correctAnswers.size / completedQuestions.length) * 100}%` }}
                                                        />
                                                    </div>
                                                </div>

                                                <div className="flex justify-between mt-6">
                                                    <Button 
                                                        type="button" 
                                                        variant="outline"
                                                        onClick={backToOptionsStep}
                                                        className="border-purple-200 text-purple-700 hover:bg-purple-50"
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
                                                            className="border-purple-200 text-purple-700 hover:bg-purple-50"
                                                        >
                                                            <Shuffle className="h-4 w-4 mr-2" />
                                                            Shuffle Options
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() => setCorrectAnswers(new Map())}
                                                            className="border-orange-200 text-orange-700 hover:bg-orange-50"
                                                        >
                                                            <RotateCcw className="h-4 w-4 mr-2" />
                                                            Clear All
                                                        </Button>
                                                    </div>
                                                </div>
                                            </>
                                        )}

                                        <div className="mt-3 p-3 bg-purple-50 border border-purple-200 rounded-lg">
                                            <p className="text-xs text-purple-800">
                                                <strong>Sequential Workflow:</strong> 
                                                {matchingStep === "questions" 
                                                    ? " First, enter all your questions in Column A. Each question will become a separate multiple-choice question."
                                                    : matchingStep === "options"
                                                    ? " Now add all possible options that will be available for every question."
                                                    : " Finally, assign the correct answer for each question from the global options pool."
                                                }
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

                                {/* Topic field - Hidden for matching questions since topics are set per question */}
                                {questionType !== "matching" && (
                                    <div className="pt-4 border-t border-slate-100">
                                        <div className="space-y-3">
                                            <Label htmlFor="topic" className="text-sm font-semibold flex items-center gap-2">
                                                <div className="w-5 h-5 rounded-md bg-indigo-100 flex items-center justify-center">
                                                    <Plus className="h-3 w-3 text-indigo-600" />
                                                </div>
                                                2. Subject / Topic <span className="text-red-500">*</span>
                                            </Label>
                                            <Input
                                                id="topic"
                                                placeholder="e.g. Mathematics, Biology, History..."
                                                value={topicName}
                                                onChange={(e) => setTopicName(e.target.value)}
                                                className="h-11 border-slate-200 focus-visible:ring-indigo-500 bg-white rounded-xl shadow-sm"
                                            />
                                            <p className="text-xs text-slate-500">Categorize this question under a specific academic topic.</p>
                                        </div>
                                    </div>
                                )}

                                {/* Explanation field - Hidden for matching questions */}
                                {questionType !== "matching" && (
                                    <div className="space-y-3 pt-6 border-t border-slate-100">
                                        <Label htmlFor="explanation" className="text-sm font-semibold flex items-center gap-2">
                                            <div className="w-5 h-5 rounded-md bg-emerald-100 flex items-center justify-center">
                                                <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                                            </div>
                                            3. Explanation / Solution *
                                        </Label>
                                        <Textarea
                                            id="explanation"
                                            placeholder="Provide a detailed explanation of the correct answer..."
                                            value={explanation}
                                            onChange={(e) => setExplanation(e.target.value)}
                                            rows={3}
                                            className="border-slate-200 focus-visible:ring-indigo-500 bg-white rounded-xl shadow-sm"
                                        />
                                        <p className="text-xs text-slate-500">Explain why this answer is correct. This is shown to students during review.</p>
                                    </div>
                                )}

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
                                            className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-sm focus:ring-[#594fb6]"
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

                                {/* Optional Media - Hidden for matching questions */}
                                {questionType !== "matching" && (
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
                                )}
                            </CardContent>
                        </Card>
                        {/* 3. INSTRUCTIONS MANAGEMENT (NEW) */}
                        <Card className="border-amber-100 shadow-sm overflow-hidden">
                            <CardHeader className="pb-3 border-b border-amber-50 bg-amber-50/50">
                                <CardTitle className="flex items-center gap-2 text-amber-900 text-base font-bold">
                                    <AlertCircle className="h-5 w-5 text-amber-600" />
                                    Step 3: Instructions & Guidance
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="pt-4 space-y-6">
                                <Tabs defaultValue="exam">
                                    <TabsList className="grid grid-cols-3 w-full bg-amber-50/50">
                                        <TabsTrigger value="exam" className="text-xs">Exam</TabsTrigger>
                                        <TabsTrigger value="passage" disabled={!isPassageBased || typeof selectedPassageId !== 'number'} className="text-xs">Passage</TabsTrigger>
                                        <TabsTrigger value="question" disabled={!isEditMode} className="text-xs">Question</TabsTrigger>
                                    </TabsList>
                                    
                                    <TabsContent value="exam" className="mt-4">
                                        <div className="space-y-3">
                                            <div className="p-3 bg-amber-50 border border-amber-100 rounded-lg text-xs text-amber-800">
                                                Instructions added here will be shown for <strong>ALL</strong> questions in this exam.
                                            </div>
                                            <InstructionManager 
                                                contextType="exam" 
                                                contextId={examId as number} 
                                            />
                                        </div>
                                    </TabsContent>
                                    
                                    <TabsContent value="passage" className="mt-4">
                                        <div className="space-y-3">
                                            <div className="p-3 bg-purple-50 border border-purple-100 rounded-lg text-xs text-purple-800">
                                                Instructions added here will be shown for <strong>ONLY</strong> questions linked to this passage.
                                            </div>
                                            {isPassageBased && typeof selectedPassageId === 'number' && (
                                                <InstructionManager 
                                                    contextType="passage" 
                                                    contextId={selectedPassageId} 
                                                />
                                            )}
                                        </div>
                                    </TabsContent>
                                    
                                    <TabsContent value="question" className="mt-4">
                                        <div className="space-y-3">
                                            <div className="p-3 bg-indigo-50 border border-indigo-100 rounded-lg text-xs text-indigo-800">
                                                Instructions added here will be shown <strong>ONLY</strong> for this specific question.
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
                                    type="button"
                                    className="w-full bg-[#594fb6] hover:bg-[#4a41a0]"
                                    variant="outline"
                                    disabled={saving}
                                    onClick={handlePreview}
                                >
                                    <Eye className="mr-2 h-4 w-4" />
                                    Preview Question
                                </Button>
                                <Button
                                    type="button"
                                    className="w-full bg-green-600 hover:bg-green-700"
                                    disabled={saving}
                                    onClick={(e) => handleSubmit(e, false)}
                                >
                                    {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                                    Save & Return
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="w-full border-green-200 text-green-700 hover:bg-green-50"
                                    disabled={saving}
                                    onClick={(e) => handleSubmit(e, true)}
                                >
                                    {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
                                    Save & Add Another
                                </Button>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="w-full text-slate-500"
                                    onClick={() => {
                                        if (typeof window !== 'undefined') {
                                            router.back();
                                        }
                                    }}
                                >
                                    Cancel
                                </Button>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </form>

            {/* Preview Dialog */}
            <Dialog 
                open={isPreviewDialogOpen} 
                onOpenChange={setIsPreviewDialogOpen}
                key={`${questionType}-${matchingStep}-${matchingQuestions.length}-${globalOptions.length}-${correctAnswers.size}`}
            >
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
                                <span className="px-2 py-1 bg-purple-100 text-purple-700 rounded text-xs font-medium">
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
                                <div className="p-4 bg-purple-50 rounded-lg border border-purple-200">
                                    <p className="text-purple-800 font-medium">
                                        Answer: {options[0]?.option_text || "No answer provided"}
                                    </p>
                                </div>
                                {options[0]?.option_text && (
                                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                                        <p className="text-xs text-amber-800">
                                            <strong>Preview:</strong> "{questionText.replace(/_______/g, `<span class="font-bold text-[#594fb6]">${options[0].option_text}</span>`)}"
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
                                        <p className="text-sm text-slate-600 mb-3">
                                            Match each item in Column A with the correct corresponding item from Column B:
                                        </p>

                                        {/* Two-Column Matching Interface Preview */}
                                        <div className="border rounded-lg overflow-hidden">
                                            <div className="grid grid-cols-2 divide-x">
                                                {/* Column A - Questions */}
                                                <div className="bg-gray-50 p-4">
                                                    <h4 className="font-semibold text-sm text-gray-700 mb-3">Questions</h4>
                                                    <div className="space-y-2">
                                                        {completedQuestions.map((question, qIndex) => {
                                                            const selectedLetter = correctAnswers.get(question.id);
                                                            const selectedOption = globalOptions.find(opt => opt.letter === selectedLetter);
                                                            
                                                            return (
                                                                <div
                                                                    key={question.id}
                                                                    className={`p-3 border rounded-lg transition-colors ${
                                                                        selectedLetter ? 'bg-green-50 border-green-200' : 'bg-white border-gray-200'
                                                                    }`}
                                                                >
                                                                    <div className="flex items-start gap-2">
                                                                        <span className="font-medium text-sm">{qIndex + 1}.</span>
                                                                        <div className="flex-1">
                                                                            <p className="text-sm">{question.question_text}</p>
                                                                            {selectedOption && (
                                                                                <div className="mt-2 flex items-center gap-1 text-green-700">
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
                                                    <h4 className="font-semibold text-sm text-gray-700 mb-3">Options</h4>
                                                    <div className="space-y-2">
                                                        {globalOptions.map((option) => {
                                                            const isUsed = Array.from(correctAnswers.values()).includes(option.letter);
                                                            const questionId = Array.from(correctAnswers.entries()).find(([_, letter]) => letter === option.letter)?.[0];
                                                            const questionIndex = questionId ? completedQuestions.findIndex(q => q.id === questionId) : -1;
                                                            
                                                            return (
                                                                <div
                                                                    key={option.id}
                                                                    className={`p-3 border rounded-lg transition-colors ${
                                                                        isUsed ? 'bg-purple-50 border-purple-200' : 'bg-white border-gray-200'
                                                                    }`}
                                                                >
                                                                    <div className="flex items-center gap-3">
                                                                        <div className={`w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
                                                                            isUsed 
                                                                                ? 'bg-[#594fb6] border-[#594fb6]' 
                                                                                : 'border-gray-300'
                                                                        }`}>
                                                                            {isUsed && (
                                                                                <div className="w-2 h-2 rounded-full bg-white"></div>
                                                                            )}
                                                                        </div>
                                                                        <label className={`text-sm flex-1 ${
                                                                            isUsed ? 'text-purple-700 font-medium' : 'text-gray-700'
                                                                        }`}>
                                                                            {option.letter}. {option.option_text || `Option ${option.letter}`}
                                                                        </label>
                                                                        {isUsed && questionIndex >= 0 && (
                                                                            <Badge variant="secondary" className="text-xs">
                                                                                Q{questionIndex + 1}
                                                                            </Badge>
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
                                        <div className="mt-4 p-3 bg-purple-50 border border-purple-200 rounded-lg">
                                            <p className="text-sm font-semibold text-purple-700 mb-2">Answer Key:</p>
                                            <div className="flex flex-wrap gap-2 text-sm">
                                                {completedQuestions.map((question, qIndex) => {
                                                    const correctLetter = correctAnswers.get(question.id);
                                                    const selectedOption = globalOptions.find(opt => opt.letter === correctLetter);
                                                    return (
                                                        <span key={question.id} className="px-2 py-1 bg-white border border-purple-300 text-purple-800 rounded">
                                                            {qIndex + 1} {'->'} {selectedOption ? `${correctLetter}. ${selectedOption.option_text}` : '?'}
                                                        </span>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    </div>
                                ) : matchingStep === "options" ? (
                                    <div className="space-y-4">
                                        <div className="p-4 bg-purple-50 border border-purple-200 rounded-lg">
                                            <p className="text-purple-800 text-sm font-medium mb-2">Step 2: Global Options Pool</p>
                                            <div className="space-y-1">
                                                {globalOptions.filter(o => o.option_text.trim()).map((option) => (
                                                    <div key={option.id} className="text-sm text-purple-700">
                                                        {option.letter}. {option.option_text}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                        <div className="p-4 bg-purple-50 border border-purple-200 rounded-lg">
                                            <p className="text-purple-800 text-sm font-medium mb-2">Questions Added:</p>
                                            <div className="space-y-1">
                                                {matchingQuestions.filter(q => q.question_text.trim()).map((question, qIndex) => (
                                                    <div key={question.id} className="text-sm text-purple-700">
                                                        {qIndex + 1}. {question.question_text}
                                                    </div>
                                                ))},
                                            </div>
                                        </div>
                                        <p className="text-sm text-slate-600 italic">
                                            Proceed to Step 3 to assign correct answers and see the complete preview.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        <div className="p-4 bg-purple-50 border border-purple-200 rounded-lg">
                                            <p className="text-purple-800 text-sm font-medium mb-2">Step 1: Column A (Questions)</p>
                                            <div className="space-y-1">
                                                {matchingQuestions.filter(q => q.question_text.trim()).map((question, qIndex) => (
                                                    <div key={question.id} className="text-sm text-purple-700">
                                                        {qIndex + 1}. {question.question_text}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                        <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
                                            <p className="text-amber-800 text-sm">
                                                <strong>Current Progress:</strong> Step 1 of 3 completed
                                            </p>
                                            <ul className="text-amber-700 text-sm mt-2 space-y-1">
                                                <li>✓ Step 1: Add questions in Column A</li>
                                                <li>⏳ Step 2: Create options in Column B</li>
                                                <li>⏳ Step 3: Assign correct answers</li>
                                            </ul>
                                        </div>
                                    </div>
                                )}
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
                                <div className="p-4 bg-purple-50 rounded-lg border border-purple-200">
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
