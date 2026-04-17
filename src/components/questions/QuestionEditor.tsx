"use client";

import React, { useEffect, useState, useRef } from "react";
import { useRouter, useParams } from "next/navigation";
import { questionApi, topicApi, examApi, questionOptionApi, examQuestionApi, teacherApi, adminApi, encoderApi, type Topic, type Exam, type Question, type QuestionOption } from "@/lib/api";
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
import { toast } from "sonner";
import { ArrowLeft, Loader2, Plus, Trash2, CheckCircle2, HelpCircle, Upload, Settings, RotateCcw, Eye, Image as ImageIcon, FileText } from "lucide-react";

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
    const [exam, setExam] = useState<Exam | null>(null);
    const [existingQuestion, setExistingQuestion] = useState<Question | null>(null);
    const [topics, setTopics] = useState<Topic[]>([]);
    const [isPreviewDialogOpen, setIsPreviewDialogOpen] = useState(false);

    // Settings (Persistent for Rapid Encoding)
    const [topicName, setTopicName] = useState("");
    const [questionType, setQuestionType] = useState<"multiple_choice" | "true_false" | "essay" | "matching" | "blank">("multiple_choice");
    const [points, setPoints] = useState<number>(1);
    const [instruction, setInstruction] = useState("");

    const getInstructionDefault = (type: string) => {
        switch (type) {
            case "multiple_choice": return "Select the best answer from the given choices.";
            case "true_false": return "Determine whether the following statement is true or false.";
            case "essay": return "Write a detailed explanatory answer. Review criteria before submitting.";
            case "matching": return "Match each item in Column A with the correct corresponding item from Column B.";
            case "blank": return "Fill in the blanks with the most appropriate word or phrase.";
            default: return "";
        }
    };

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
    const [matchingStep, setMatchingStep] = useState<"questions" | "options" | "answers">("questions");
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
        setInstruction(getInstructionDefault(questionType));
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
        // Topic validation - optional for matching questions
        if (questionType !== "matching" && !topicName.trim()) {
            toast.error("Please enter a Topic name");
            return false;
        }
        if (questionType === "matching") { // test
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
        setInstruction(getInstructionDefault(questionType));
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

            if (questionType === "matching") {
                // MATCHING QUESTION HANDLING - Create multiple questions from Column A items
                const finalTopicName = topicName.trim();
                
                if (!finalTopicName) {
                    toast.error("Please enter a topic name");
                    setSaving(false);
                    return;
                }
                
                // Handle topic lookup/create for matching questions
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
                            difficulty_level: "intermediate",
                            is_active: true
                        });
                        resolvedTopicId = newTopic.id;
                    }
                } catch (topicErr) {
                    console.warn("Could not create topic:", topicErr);
                    resolvedTopicId = 0;
                }
                
                // For matching questions, create multiple questions from Column A items
                // Each Column A item becomes a separate question with global options
                const createdQuestions = [];
                const validGlobalOptions = globalOptions.filter(o => o.option_text.trim());
                
                for (const matchingQuestion of matchingQuestions) {
                    if (!matchingQuestion.question_text.trim()) continue; // Skip empty questions
                    
                    // Create a separate question for each Column A item
                    let questionData: any = {
                        question_text: matchingQuestion.question_text,
                        instruction: instruction || undefined,
                        question_type: "multiple_choice", // Store as multiple choice for compatibility
                        exam_id: examId, // CRITICAL: Backend requires exam_id
                        topic_name: matchingQuestion.topic_name?.trim() || finalTopicName,
                        created_by: user.id,
                        points: points || 1,
                        explanation: matchingQuestion.explanation?.trim() || explanation || undefined,
                        approved: true,
                    };
                    
                    // Only include topic_id if we have a valid one
                    if (resolvedTopicId && resolvedTopicId > 0) {
                        questionData.topic_id = resolvedTopicId;
                    }

                    // Use compressed image from preview (already base64)
                    if (matchingQuestion.image_preview && matchingQuestion.image_preview.startsWith('data:image')) {
                        questionData.question_image = matchingQuestion.image_preview;
                    }
                    
let savedQuestion;
                if (isEditMode && questionId) {
                    savedQuestion = await questionApi.update(questionId, questionData);
                } else {
                    // Use role-based API for creating questions
                    const userRole = user?.role;
                    const examQuestionData = { questions: [{ ...questionData }] };
                    
                    if (userRole === 'admin' || userRole === 'encoder') {
                        const result = await encoderApi.addQuestionsToExam(examId, examQuestionData);
                        savedQuestion = Array.isArray(result) ? result[0] : result;
                    } else {
                        const result = await teacherApi.addQuestionsToExam(examId, examQuestionData);
                        savedQuestion = Array.isArray(result) ? result[0] : result;
                    }
                }
                    if (!savedQuestion || !savedQuestion.id) {
                        throw new Error("Failed to create matching question");
                    }
                    
                    // Create options for this specific question using global options pool
                    if (validGlobalOptions.length > 0) {
                        const optionsPayload = validGlobalOptions.map(o => ({
                            question_id: savedQuestion.id,
                            option_text: o.option_text,
                            is_correct: correctAnswers.get(matchingQuestion.id) === o.letter
                        }));
                        
                        // Use individual creates instead of bulk (bulk endpoint returns 405)
                        for (const opt of optionsPayload) {
                            await questionOptionApi.create(opt as Partial<QuestionOption>);
                        }
                    }
                    
                    createdQuestions.push(savedQuestion.id);
                }
                
                // Backend handles linking questions to exam in store method

                const questionCount = matchingQuestions.filter(q => q.question_text.trim()).length;
                toast.success(`Successfully created ${questionCount} matching questions and linked them to the exam!`);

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
                
            } else {
                // NON-MATCHING QUESTION HANDLING - Single question creation
                const finalTopicName = topicName.trim();
                
                if (!finalTopicName) {
                    toast.error("Please enter a topic name");
                    setSaving(false);
                    return;
                }
                
                // Handle topic lookup/create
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
                        // Get category_id from exam if available
                        const categoryId = exam?.category_id || 0;
                        const newTopic = await topicApi.create({
                            topic_name: finalTopicName,
                            category_id: categoryId,
                            difficulty_level: "intermediate",
                            is_active: true
                        });
                        resolvedTopicId = newTopic.id;
                    }
                } catch (topicErr) {
                    console.warn("Could not create/find topic:", topicErr);
                    // Allow saving without topic - set to 0
                    resolvedTopicId = 0;
                }
                
                // 1. Create/Update Question
                const questionData: any = {
                    question_text: questionText,
                    instruction: instruction || undefined,
                    question_type: questionType,
                    exam_id: examId,
                    topic_name: finalTopicName,
                    created_by: user.id,
                    points: points || 1,
                    explanation: explanation || undefined,
                    approved: true,
                };
                
                // Only include topic_id if we have a valid one
                if (resolvedTopicId && resolvedTopicId > 0) {
                    questionData.topic_id = resolvedTopicId;
                }

                // Use compressed image from preview (already base64)
                if (imagePreview && imagePreview.startsWith('data:image')) {
                    questionData.question_image = imagePreview;
                }

let savedQuestion;
                if (isEditMode && questionId) {
                    savedQuestion = await questionApi.update(questionId, questionData);
                } else {
                    // Use role-based API for creating questions
                    const userRole = user?.role;
                    if (userRole === 'admin' || userRole === 'encoder') {
                        // Admin and encoder use admin API
                        const result = await adminApi.addQuestionsToExam(examId, {
                            questions: [{ ...questionData }]
                        });
                        savedQuestion = Array.isArray(result) ? result[0] : result;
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
                let savedQuestionId: number | undefined;
                if (Array.isArray(savedQuestion)) {
                    savedQuestionId = savedQuestion[0]?.id;
                } else {
                    savedQuestionId = savedQuestion?.id || (savedQuestion as any)?.data?.id;
                }
                
                if (!savedQuestionId) {
                    throw new Error(isEditMode ? "Failed to update the question record" : "Failed to create the question record");
                }

                // 2. Create/Update Options (delete existing and create new for edit mode)
                if (isEditMode && questionId) {
                    // Delete existing options before creating new ones
                    try {
                        const existingOptions = await questionOptionApi.getByQuestion(questionId);
                        if (existingOptions && existingOptions.length > 0) {
                            // Use individual deletes instead of bulk (bulk endpoint returns 405)
                            for (const opt of existingOptions) {
                                try {
                                    await questionOptionApi.delete(opt.id);
                                } catch (delErr) {
                                    console.warn("Could not delete option:", opt.id, delErr);
                                }
                            }
                        }
                    } catch (optErr) {
                        console.warn("Could not fetch existing options:", optErr);
                    }
                }

                if (questionType === "multiple_choice" || questionType === "true_false") {
                    const optionsPayload = options
                        .filter((o) => o.option_text && o.option_text.trim())
                        .map((o) => ({
                            question_id: savedQuestionId,
                            option_text: o.option_text,
                            is_correct: o.is_correct
                        }));

                    if (optionsPayload.length > 0) {
                        for (const opt of optionsPayload) {
                            await questionOptionApi.create(opt as Partial<QuestionOption>);
                        }
                    }
                } else if (questionType === "blank") {
                    const blankOptions = options
                        .filter((o) => o.option_text && o.option_text.trim())
                        .map((o) => ({
                            question_id: savedQuestionId,
                            option_text: o.option_text,
                            is_correct: true
                        }));

                    if (blankOptions.length > 0) {
                        for (const opt of blankOptions) {
                            await questionOptionApi.create(opt as Partial<QuestionOption>);
                        }
                    }
                }

                // 3. Link Question to Exam (Backend now handles this in store)
                // await examQuestionApi.batchAddQuestions(examId, [savedQuestionId]);

                toast.success(isEditMode ? "Question updated successfully!" : "Question created and linked to exam!");
                
                if (addAnother) {
                    resetFormFields();
                    if (typeof window !== 'undefined') {
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                    if (onSuccess) onSuccess();
                } else if (typeof window !== 'undefined' && examId) {
                    const pathParts = typeof window !== 'undefined' ? window.location.pathname.split('/') : [];
                    const isAdmin = pathParts.includes('admin');
                    const baseUrl = isAdmin ? '/admin' : '/teacher';
                    router.push(`${baseUrl}/exams/${examId}/questions`);
                    router.refresh();
                }
            }
        } catch (err: any) {
            console.error(isEditMode ? "Failed to update exam question:" : "Failed to create exam question:", err);
            // Sanitize error message to prevent binary/base64 data from being displayed
            const sanitizeMessage = (msg: string): string => {
                if (!msg) return isEditMode ? "Failed to update question" : "Failed to create question";
                // Remove base64-like strings and binary data
                return msg
                    .replace(/[A-Za-z0-9+/]{50,}[A-Za-z0-9+/=]*/g, '[DATA]')
                    .replace(/[a-f0-9]{40,}/gi, '[DATA]')
                    .replace(/0x[0-9a-f]+/gi, '[BIN]')
                    .slice(0, 200);
            };
            const safeMessage = sanitizeMessage(err.message);
            toast.error(safeMessage || (isEditMode ? "Failed to update question" : "Failed to create question"));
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
            {/* Exam Info Header */}
            {exam && (
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-4 border border-blue-100 shadow-sm">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                                <FileText className="h-6 w-6 text-blue-600" />
                            </div>
                            <div>
                                <h2 className="text-lg font-bold text-slate-900">{exam.exam_title}</h2>
                                <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                                    <span>Category: {exam.category?.name || "N/A"}</span>
                                    <span className="hidden md:inline">•</span>
                                    <span>Duration: {exam.total_time}min</span>
                                    <span className="hidden md:inline">•</span>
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

                        {/* 1. CORE DETAILS: TOPIC, QUESTION, EXPLANATION & ANSWER */}
                        <Card className="border-blue-100 shadow-sm">
                            <CardHeader className="pb-3 border-b border-indigo-50 bg-indigo-50/50">
                                <CardTitle className="flex items-center gap-2 text-indigo-900 text-base font-bold">
                                    <HelpCircle className="h-5 w-5 text-indigo-600" />
                                    Step 1: Question Core
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="pt-4 space-y-6">

                                {/* Instruction / Guidelines */}
                                <div className="space-y-3">
                                    <Label htmlFor="instruction" className="text-sm font-semibold text-slate-700">
                                        Instruction (Optional)
                                    </Label>
                                    <Textarea
                                        id="instruction"
                                        placeholder="Enter guidelines or instructions for this question type..."
                                        value={instruction}
                                        onChange={(e) => setInstruction(e.target.value)}
                                        rows={2}
                                        className="text-sm border-slate-200 focus-visible:ring-slate-400 bg-slate-50"
                                    />
                                    <p className="text-xs text-slate-500">Provide any specific instructions for the student before they answer.</p>
                                </div>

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
                                                1. Matching Questions *
                                            </Label>
                                            {matchingStep === "questions" && (
                                                <Button type="button" variant="outline" size="sm" onClick={addMatchingQuestion} className="h-8 text-xs bg-white hover:bg-slate-50">
                                                    <Plus className="h-3 w-3 mr-1" /> Add Question
                                                </Button>
                                            )}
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
                                            <>
                                                <p className="text-xs text-slate-500 mb-2">
                                                    Enter all your questions in Column A first. Each question will become a separate multiple-choice question.
                                                </p>

                                                <div className="space-y-4">
                                                    {matchingQuestions.map((question, qIndex) => (
                                                        <div key={question.id} className="p-4 bg-purple-50/30 rounded-lg border border-purple-200">
                                                            <div className="flex items-center justify-between mb-3">
                                                                <div className="flex items-center gap-2">
                                                                    <div className="w-6 h-6 rounded-full bg-purple-500 text-white flex items-center justify-center text-xs font-medium">
                                                                        {qIndex + 1}
                                                                    </div>
                                                                    <h4 className="text-sm font-medium text-purple-700">Column A - Item {qIndex + 1}</h4>
                                                                </div>
                                                                {matchingQuestions.length > 1 && (
                                                                    <Button 
                                                                        type="button" 
                                                                        variant="ghost" 
                                                                        size="sm" 
                                                                        onClick={() => removeMatchingQuestion(question.id)}
                                                                        className="text-red-500 hover:text-red-700 h-6 w-6 p-0"
                                                                    >
                                                                        <Trash2 className="h-3 w-3" />
                                                                    </Button>
                                                                )}
                                                            </div>

                                                            <div className="space-y-3">
                                                                <Label className="text-xs font-medium text-purple-600 mb-1 block">Column A - Item {qIndex + 1}</Label>
                                                                <Input
                                                                    placeholder={`Enter Column A item ${qIndex + 1}...`}
                                                                    value={question.question_text}
                                                                    onChange={(e) => updateMatchingQuestion(question.id, e.target.value)}
                                                                    className="border-purple-200 bg-purple-50/30"
                                                                />
                                                                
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
                                            </>
                                        )}

                                        {matchingStep === "options" && (
                                            <>
                                                <p className="text-xs text-slate-500 mb-2">
                                                    Add all possible options that will be available for all questions. These options will be used for every question.
                                                </p>

                                                <div className="space-y-4">
                                                    <div className="p-4 bg-blue-50/30 rounded-lg border border-blue-200">
                                                        <div className="flex items-center justify-between mb-3">
                                                            <h4 className="text-sm font-medium text-blue-700">Global Options Pool</h4>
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
                                                                    <div className="w-6 h-6 rounded-full bg-blue-500 text-white flex items-center justify-center text-xs font-medium">
                                                                        {String.fromCharCode(65 + oIndex)}
                                                                    </div>
                                                                    <div className="flex-1">
                                                                        <Label className="text-xs font-medium text-blue-600 mb-1 block">Column B - Option {String.fromCharCode(65 + oIndex)}</Label>
                                                                        <Input
                                                                            placeholder={`Enter Column B option ${String.fromCharCode(65 + oIndex)}...`}
                                                                            value={option.option_text}
                                                                            onChange={(e) => updateGlobalOption(option.id, e.target.value)}
                                                                            className="border-blue-200 bg-blue-50/30"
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
                                                        className="bg-blue-600 hover:bg-blue-700"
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
                                                    Match each Column A item with the correct answer from Column B.
                                                </p>

                                                <div className="space-y-6">
                                                    {completedQuestions.map((question, qIndex) => (
                                                        <div key={question.id} className="p-4 bg-green-50/30 rounded-lg border border-green-200">
                                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                                {/* Column A */}
                                                                <div className="space-y-3">
                                                                    <div className="flex items-center gap-2">
                                                                        <div className="w-6 h-6 rounded-full bg-purple-500 text-white flex items-center justify-center text-xs font-medium">
                                                                            {qIndex + 1}
                                                                        </div>
                                                                        <h4 className="text-sm font-medium text-purple-700">Column A</h4>
                                                                    </div>
                                                                    <div className="p-3 bg-purple-50 rounded-lg border border-purple-200">
                                                                        <div className="space-y-2">
                                                                            <div className="text-sm font-medium text-purple-800">
                                                                                {qIndex + 1}. {question.question_text}
                                                                            </div>
                                                                            {question.image_preview && (
                                                                                <div className="mt-2">
                                                                                    <img 
                                                                                        src={question.image_preview} 
                                                                                        alt={`Column A item ${qIndex + 1}`}
                                                                                        className="h-16 w-16 object-cover rounded border border-purple-200"
                                                                                    />
                                                                                </div>
                                                                            )}
                                                                            {question.explanation && (
                                                                                <div className="mt-2 p-2 bg-purple-100 rounded border border-purple-200">
                                                                                    <div className="text-xs text-purple-700">
                                                                                        <strong>Explanation:</strong> {question.explanation}
                                                                                    </div>
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                </div>

                                                                {/* Column B */}
                                                                <div className="space-y-3">
                                                                    <div className="flex items-center gap-2">
                                                                        <div className="w-6 h-6 rounded-full bg-blue-500 text-white flex items-center justify-center text-xs font-medium">
                                                                            B
                                                                        </div>
                                                                        <h4 className="text-sm font-medium text-blue-700">Column B</h4>
                                                                    </div>
                                                                    <div className="space-y-2">
                                                                        {globalOptions.map((option, oIndex) => (
                                                                            <button
                                                                                key={option.id}
                                                                                type="button"
                                                                                onClick={() => setCorrectAnswer(question.id, option.letter)}
                                                                                className={`flex items-center gap-3 p-2 rounded-lg border-2 transition-colors text-left w-full ${
                                                                                    correctAnswers.get(question.id) === option.letter
                                                                                        ? "bg-emerald-50 border-emerald-500"
                                                                                        : "bg-white border-slate-200 hover:border-blue-300"
                                                                                }`}
                                                                            >
                                                                                <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                                                                                    correctAnswers.get(question.id) === option.letter
                                                                                        ? "bg-emerald-500 border-emerald-500"
                                                                                        : "border-slate-300"
                                                                                }`}>
                                                                                    {correctAnswers.get(question.id) === option.letter && (
                                                                                        <div className="w-2 h-2 rounded-full bg-white"></div>
                                                                                    )}
                                                                                </div>
                                                                                <div className="flex-1">
                                                                                    <div className="font-medium text-sm">
                                                                                        {option.letter}. {option.option_text || `Option ${option.letter}`}
                                                                                    </div>
                                                                                    {correctAnswers.get(question.id) === option.letter && (
                                                                                        <div className="text-xs text-emerald-600 font-medium">Correct Answer</div>
                                                                                    )}
                                                                                </div>
                                                                            </button>
                                                                        ))}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>

                                                <div className="flex justify-between mt-6">
                                                    <Button 
                                                        type="button" 
                                                        variant="outline"
                                                        onClick={backToOptionsStep}
                                                        className="border-blue-200 text-blue-700 hover:bg-blue-50"
                                                    >
                                                        ← Back to Column B
                                                    </Button>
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

                                <div className="space-y-3 pt-6 border-t border-slate-100">
                                    <Label htmlFor="explanation" className="text-sm font-semibold flex items-center gap-2">
                                        <div className="w-5 h-5 rounded-md bg-emerald-100 flex items-center justify-center">
                                            <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                                        </div>
                                        {questionType === "matching" ? "3. Explanation (Optional)" : "3. Explanation / Solution *"}
                                    </Label>
                                    <Textarea
                                        id="explanation"
                                        placeholder={questionType === "matching" ? "Optional explanation for this matching set..." : "Provide a detailed explanation of the correct answer..."}
                                        value={explanation}
                                        onChange={(e) => setExplanation(e.target.value)}
                                        rows={3}
                                        className="border-slate-200 focus-visible:ring-indigo-500 bg-white rounded-xl shadow-sm"
                                    />
                                    <p className="text-xs text-slate-500">Explain why this answer is correct. This is shown to students during review.</p>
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
                                    type="button"
                                    className="w-full bg-blue-600 hover:bg-blue-700"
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
                            <div className="space-y-4">
                                <h3 className="font-semibold text-lg">Matching Questions Preview:</h3>

                                        {/* Show side-by-side matching table */}
                                        {matchingStep === "answers" && completedQuestions.length > 0 ? (
                                            <div className="space-y-4">
                                                <p className="text-sm text-slate-600 mb-3">
                                                    Match the items in Column A with the correct definition or partner in Column B:
                                                </p>

                                                {/* Matching Table - Two Column Format */}
                                                <div className="overflow-x-auto">
                                                    <table className="w-full border-collapse text-sm">
                                                        <thead>
                                                            <tr className="bg-slate-100">
                                                                <th className="border border-slate-300 px-3 py-2 text-left font-semibold text-slate-700 w-1/2">Column A (Premises)</th>
                                                                <th className="border border-slate-300 px-3 py-2 text-left font-semibold text-slate-700 w-1/2">Column B (Responses)</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {Math.max(completedQuestions.length, globalOptions.filter(o => o.option_text.trim()).length) > 0 ? (
                                                                Array.from({ length: Math.max(completedQuestions.length, globalOptions.filter(o => o.option_text.trim()).length) }).map((_, index) => {
                                                                    const question = completedQuestions[index];
                                                                    const option = globalOptions.filter(o => o.option_text.trim())[index];
                                                                    const correctLetter = question ? correctAnswers.get(question.id) : null;
                                                                    const isCorrect = option && correctLetter === option.letter;

                                                                    return (
                                                                        <tr key={index}>
                                                                            <td className="border border-slate-300 px-3 py-2 align-top">
                                                                                {question ? (
                                                                                    <div className="flex items-start gap-2">
                                                                                        <span className="font-medium">{index + 1}.</span>
                                                                                        <div className="flex-1">
                                                                                            <span>{question.question_text}</span>
                                                                                            {question.image_preview && (
                                                                                                <img
                                                                                                    src={question.image_preview}
                                                                                                    alt={`Item ${index + 1}`}
                                                                                                    className="mt-1 h-12 w-12 object-cover rounded border border-purple-200"
                                                                                                />
                                                                                            )}
                                                                                        </div>
                                                                                    </div>
                                                                                ) : (
                                                                                    <div className="h-6"></div>
                                                                                )}
                                                                            </td>
                                                                            <td className="border border-slate-300 px-3 py-2 align-top">
                                                                                {option ? (
                                                                                    <div className={`p-1 rounded ${isCorrect ? "bg-green-100 border border-green-300 font-medium text-green-800" : "text-slate-700"}`}>
                                                                                        {option.letter}. {option.option_text}
                                                                                    </div>
                                                                                ) : (
                                                                                    <div className="h-6"></div>
                                                                                )}
                                                                            </td>
                                                                        </tr>
                                                                    );
                                                                })
                                                            ) : (
                                                                <tr>
                                                                    <td colSpan={2} className="border border-slate-300 px-3 py-4 text-center text-slate-500">
                                                                        No questions or options added yet
                                                                    </td>
                                                                </tr>
                                                            )}
                                                        </tbody>
                                                    </table>
                                                </div>

                                                {/* Answer Key */}
                                                <div className="mt-4 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                                                    <p className="text-sm font-semibold text-slate-700 mb-2">Answer Key:</p>
                                                    <div className="flex flex-wrap gap-2 text-sm">
                                                        {completedQuestions.map((question, qIndex) => {
                                                            const correctLetter = correctAnswers.get(question.id);
                                                            return (
                                                                <span key={question.id} className="px-2 py-1 bg-blue-100 text-blue-800 rounded">
                                                                    {qIndex + 1} → {correctLetter || "?"}
                                                                </span>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            </div>
                                        ) : matchingStep === "options" ? (
                                    <div className="space-y-4">
                                        <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                                            <p className="text-blue-800 text-sm font-medium mb-2">Step 2: Global Options Pool</p>
                                            <div className="space-y-1">
                                                {globalOptions.filter(o => o.option_text.trim()).map((option) => (
                                                    <div key={option.id} className="text-sm text-blue-700">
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
                                                ))}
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
