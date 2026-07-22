"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
    Plus,
    FileText,
    Users,
    Clock,
    TrendingUp,
    BarChart3,
    Calendar,
    Settings,
    Loader2,
    ArrowLeft,
    FileQuestion,
    FileSpreadsheet,
    Upload,
    X,
    AlertCircle,
    CheckCircle,
} from "lucide-react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { teacherApi, categoryApi, questionApi, topicApi, examApi } from "@/lib/api";
import QuestionEditor from "@/components/questions/QuestionEditor";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

interface QuestionFormData {
    question_text: string;
    question_type: "multiple_choice" | "true_false" | "essay" | "blank" | "matching";
    exam_id: number;
    topic_id: number;
    explanation: string;
    answer: string;
    points: number;
}

interface DashboardStats {
    total_exams: number;
    total_questions: number;
    monthly_participants: number;
    active_exams: number;
    recent_exams: any[];
}

export default function TeacherDashboard() {
    const router = useRouter();
    const [stats, setStats] = useState<DashboardStats>({
        total_exams: 0,
        total_questions: 0,
        monthly_participants: 0,
        active_exams: 0,
        recent_exams: []
    });
    const [loading, setLoading] = useState(true);
    const [categories, setCategories] = useState<any[]>([]);
    const [excelFile, setExcelFile] = useState<File | null>(null);
    const [excelUploading, setExcelUploading] = useState(false);
    const [uploadResults, setUploadResults] = useState<any>(null);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [showQuestionEditor, setShowQuestionEditor] = useState(false);
    const [selectedExamForQuestions, setSelectedExamForQuestions] = useState<any>(null);
    const [showQuestionOptions, setShowQuestionOptions] = useState(false); // For existing references
    const [questionForm, setQuestionForm] = useState<QuestionFormData & { topic_name?: string }>({
        question_text: "",
        question_type: "multiple_choice",
        exam_id: 0,
        topic_id: 0,
        topic_name: "",
        explanation: "",
        answer: "",
        points: 1,
    });

    useEffect(() => {
        fetchDashboardData();
        fetchCategories();
        // Topics not needed for teacher dashboard - removed fetchTopics()
    }, []);

    const fetchDashboardData = async () => {
        try {
            setLoading(true);
            
            // Fetch teacher-specific dashboard data with fallback
            let dashboardData: any = null;
            let exams: any[] = [];
            let categories: any[] = [];
            
            try {
                // Try teacher-specific dashboard first
                const dashboardRes = await teacherApi.getDashboard();
                console.log("Teacher Dashboard Response:", dashboardRes);
                console.log("Dashboard Response Type:", typeof dashboardRes);
                console.log("Dashboard Response Keys:", dashboardRes ? Object.keys(dashboardRes) : 'null');
                dashboardData = Array.isArray((dashboardRes as any)?.data) ? (dashboardRes as any).data : dashboardRes;
            } catch (dashboardError: any) {
                console.error("Teacher dashboard failed:", dashboardError);
                dashboardData = { total_questions: 0 }; // Fallback
            }
            
            try {
                // Fetch exams data with fallback
                const examsRes = await teacherApi.getExams(1, 10);
                console.log("Teacher Exams Response:", examsRes);
                console.log("Exams Response Type:", typeof examsRes);
                console.log("Exams Response Keys:", examsRes ? Object.keys(examsRes) : 'null');
                
                // Handle multiple response formats
                if (Array.isArray(examsRes)) {
                    exams = examsRes;
                } else if (examsRes && Array.isArray(examsRes.data)) {
                    exams = examsRes.data;
                } else if (examsRes && Array.isArray(examsRes.exams)) {
                    exams = examsRes.exams;
                } else if (examsRes && typeof examsRes === 'object') {
                    // Try to find any array property that might contain exams
                    const possibleArrays = Object.values(examsRes).filter(val => Array.isArray(val) && val.length > 0 && val[0]?.exam_title);
                    if (possibleArrays.length > 0) {
                        exams = possibleArrays[0] as any[];
                    }
                }
                
                console.log("Parsed exams:", exams);
            } catch (examsError: any) {
                console.error("Teacher exams failed:", examsError);
                exams = []; // Fallback
            }
            
            // Categories are fetched separately in fetchCategories()

            console.log("Processed Dashboard Data:", {
                dashboardData,
                dashboardDataType: typeof dashboardData,
                dashboardDataKeys: dashboardData ? Object.keys(dashboardData) : 'null',
                totalExams: exams?.length || 0,
                totalQuestions: dashboardData?.total_questions || 0,
                totalCategories: categories?.length || 0
            });

            // Calculate stats from real data
            const totalExams = Array.isArray(exams) ? exams.length : 0;
            const totalQuestions = dashboardData?.total_questions || 0;
            const monthlyParticipants = dashboardData?.monthly_participants || dashboardData?.total_students || 0;
            const activeExams = Array.isArray(exams) ? exams.filter((e: any) => e.is_active).length : 0;
            const recentExams = Array.isArray(exams) ? exams.slice(0, 5) : [];

            console.log("Final Stats to Set:", {
                total_exams: totalExams,
                total_questions: totalQuestions,
                monthly_participants: monthlyParticipants,
                active_exams: activeExams,
                recent_exams: recentExams
            });

            setStats({
                total_exams: totalExams,
                total_questions: totalQuestions,
                monthly_participants: monthlyParticipants,
                active_exams: activeExams,
                recent_exams: recentExams,
            });
        } catch (error: any) {
            console.error("Failed to fetch dashboard data:", error);
            console.error("Error details:", {
                message: error.message,
                status: error.status,
                statusText: error.statusText
            });
            
            // Provide specific error messages based on status code
            let errorMessage = "Failed to load dashboard data";
            if (error.status === 401) {
                errorMessage = "Authentication required. Please log in again.";
            } else if (error.status === 403) {
                errorMessage = "Permission denied. You do not have access to dashboard data.";
            } else if (error.status === 404) {
                errorMessage = "Dashboard endpoint not found. Please check API configuration.";
            } else if (error.status >= 500) {
                errorMessage = "Server error. Please contact administrator if this persists.";
            }
            
            toast.error(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const fetchCategories = async () => {
        try {
            // Use public categories endpoint since teacher endpoint doesn't support GET
            const res = await examApi.getPublicCategories();
            console.log("Categories API Response:", res);
            
            // Handle different response formats
            let allCategories: any[] = [];
            if (Array.isArray(res)) {
                allCategories = res;
            } else if (res && typeof res === 'object') {
                if (Array.isArray((res as any).data)) {
                    allCategories = (res as any).data;
                } else if (Array.isArray((res as any).categories)) {
                    allCategories = (res as any).categories;
                } else {
                    const possibleArrays = Object.values(res).filter(val => Array.isArray(val));
                    if (possibleArrays.length > 0) {
                        allCategories = possibleArrays[0] as any[];
                    }
                }
            }
            
            console.log("Parsed categories:", allCategories);
            
            // Use all available categories instead of filtering for "Real Exam" only
            if (allCategories.length > 0) {
                setCategories(allCategories);
                console.log("Setting categories from database:", allCategories);
            } else {
                console.warn("No categories found in database - please create categories in admin panel");
                setCategories([]);
            }
        } catch (error: any) {
            console.error("Failed to fetch categories:", error);
            setCategories([]);
        }
    };

    const handleQuestionSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        // Validate required fields
        if (!questionForm.question_text.trim()) {
            toast.error("Please enter question text");
            return;
        }
        if (!questionForm.question_type) {
            toast.error("Please select question type");
            return;
        }
        if (!questionForm.exam_id) {
            toast.error("Please select an exam");
            return;
        }
        if (!questionForm.answer.trim()) {
            toast.error("Please enter an answer");
            return;
        }

        try {
            setLoading(true);
            
            // Handle topic creation/selection
            let topicId = questionForm.topic_id;
            
            // If topic name is provided, try to create or find the topic
            const trimmedTopicName = questionForm.topic_name?.trim() || "";
            if (trimmedTopicName) {
                try {
                    // First check if topic exists
                    const existingTopics = await topicApi.getAll();
                    const existingTopic = existingTopics.find((t: any) => 
                        t.name?.toLowerCase() === trimmedTopicName.toLowerCase() || 
                        t.topic_name?.toLowerCase() === trimmedTopicName.toLowerCase()
                    );
                    
                    if (existingTopic) {
                        topicId = existingTopic.id;
                        console.log(`[Teacher Dashboard] Found existing topic: ${trimmedTopicName} with ID: ${topicId}`);
                    } else {
                        // Use the first available category from the fetched categories
                        const defaultCategoryId = categories.length > 0 ? categories[0].id : 1;
                        const topicRes = await topicApi.create({ 
                            name: trimmedTopicName,
                            topic_name: trimmedTopicName,
                            category_id: defaultCategoryId,
                            difficulty: "medium",
                            is_active: true
                        });
                        topicId = topicRes.id;
                        console.log(`[Teacher Dashboard] Created topic: ${trimmedTopicName} with ID: ${topicId}`);
                    }
                } catch (topicError: any) {
                    console.error("[Teacher Dashboard] Topic creation failed:", topicError);
                    toast.error(`Failed to create topic: ${topicError.message || 'Unknown error'}`);
                    return;
                }
                
                // Ensure we have a valid topic_id
                if (!topicId || topicId <= 0) {
                    toast.error("Failed to resolve topic. Please try again.");
                    return;
                }
            }

            // Ensure topicId is at least 1
            const finalTopicId = (topicId && topicId > 0) ? topicId : 1;

            const questionData: any = {
                question_text: questionForm.question_text,
                question_type: questionForm.question_type,
                explanation: questionForm.explanation,
                answer: questionForm.answer,
                points: questionForm.points,
                exam_id: Number(questionForm.exam_id),
                topic_id: finalTopicId,
            };

            console.log("[Teacher Dashboard] Creating question with data:", questionData);
            console.log("[Teacher Dashboard] Validation check:", {
                hasTopicId: !!(topicId && topicId > 0),
                topicIdValue: topicId,
                hasExamId: !!questionForm.exam_id,
                examIdValue: questionForm.exam_id,
                topicName: questionForm.topic_name
            });

            // Additional validation before API call
            if (!questionForm.exam_id || questionForm.exam_id === 0) {
                throw new Error("Please select an exam before creating the question");
            }

            // Create question using questionApi (includes exam_id in body)
            await questionApi.create(questionData);
            toast.success("Question created successfully!");
            
            // Reset form
            setQuestionForm({
                question_text: "",
                question_type: "multiple_choice",
                exam_id: 0,
                topic_id: 0,
                topic_name: "",
                explanation: "",
                answer: "",
                points: 1,
            });
            
            // Refresh dashboard data
            fetchDashboardData();
        } catch (error: any) {
            console.error("Failed to create question:", error);
            toast.error(error.message || "Failed to create question");
        } finally {
            setLoading(false);
        }
    };

    // Handle exam title click - show question options modal
    const handleExamTitleClick = (exam: any) => {
        setSelectedExamForQuestions(exam);
        setShowQuestionOptions(true);
    };

    // Handle Excel file selection
    const handleExcelFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Validation: Check file type
        const validTypes = [
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
            'application/vnd.ms-excel', // .xls
            'text/csv', // .csv
        ];
        
        if (!validTypes.includes(file.type) && !file.name.endsWith('.xlsx') && !file.name.endsWith('.xls') && !file.name.endsWith('.csv')) {
            toast.error("Invalid file type. Please upload an Excel file (.xlsx, .xls) or CSV file (.csv)");
            return;
        }

        // Validation: Check file size (max 10MB)
        const maxSize = 10 * 1024 * 1024; // 10MB
        if (file.size > maxSize) {
            toast.error("File size too large. Maximum size is 10MB");
            return;
        }

        setExcelFile(file);
        toast.success(`File "${file.name}" selected successfully`);
    };

    // Validate Excel data structure
    const validateExcelData = (data: any[]): { isValid: boolean; errors: string[]; validData: any[] } => {
        const errors: string[] = [];
        const validData: any[] = [];

        if (!Array.isArray(data) || data.length === 0) {
            return { isValid: false, errors: ["No data found in the file"], validData: [] };
        }

        // Required columns
        const requiredColumns = ['question_text', 'question_type', 'answer'];
        const firstRow = data[0];
        const missingColumns = requiredColumns.filter(col => !(col in firstRow));

        if (missingColumns.length > 0) {
            return { 
                isValid: false, 
                errors: [`Missing required columns: ${missingColumns.join(', ')}. Required columns are: ${requiredColumns.join(', ')}`],
                validData: []
            };
        }

        // Validate each row
        data.forEach((row, index) => {
            const rowErrors: string[] = [];
            const rowNum = index + 2; // +2 because index starts at 0 and we skip header

            // Check question_text
            if (!row.question_text || String(row.question_text).trim() === '') {
                rowErrors.push(`Row ${rowNum}: Question text is required`);
            }

            // Check question_type
            const validQuestionTypes = ['multiple_choice', 'essay', 'blank', 'matching', 'true_false'];
            const questionType = String(row.question_type || '').toLowerCase().trim();
            if (!questionType) {
                rowErrors.push(`Row ${rowNum}: Question type is required`);
            } else if (!validQuestionTypes.includes(questionType)) {
                rowErrors.push(`Row ${rowNum}: Invalid question type "${questionType}". Must be one of: ${validQuestionTypes.join(', ')}`);
            }

            // Check answer
            if (!row.answer || String(row.answer).trim() === '') {
                rowErrors.push(`Row ${rowNum}: Answer is required`);
            }

            // Validate multiple choice specific fields
            if (questionType === 'multiple_choice') {
                const options = ['option_a', 'option_b', 'option_c', 'option_d'];
                const hasOptions = options.some(opt => row[opt] && String(row[opt]).trim() !== '');
                if (!hasOptions) {
                    rowErrors.push(`Row ${rowNum}: Multiple choice questions require at least 2 options (option_a, option_b, etc.)`);
                }
                
                // Check if correct_option is valid
                const correctOption = String(row.correct_option || '').toUpperCase().trim();
                if (!correctOption) {
                    rowErrors.push(`Row ${rowNum}: Multiple choice questions require a correct_option (A, B, C, or D)`);
                } else if (!['A', 'B', 'C', 'D'].includes(correctOption)) {
                    rowErrors.push(`Row ${rowNum}: correct_option must be A, B, C, or D`);
                }
            }

            // Validate points (if provided)
            if (row.points !== undefined && row.points !== '') {
                const points = parseInt(row.points);
                if (isNaN(points) || points < 1) {
                    rowErrors.push(`Row ${rowNum}: Points must be a positive number`);
                }
            }

            if (rowErrors.length > 0) {
                errors.push(...rowErrors);
            } else {
                validData.push({
                    question_text: String(row.question_text).trim(),
                    question_type: questionType,
                    answer: String(row.answer).trim(),
                    explanation: row.explanation ? String(row.explanation).trim() : '',
                    topic_name: row.topic ? String(row.topic).trim() : '',
                    points: parseInt(row.points) || 1,
                    option_a: row.option_a ? String(row.option_a).trim() : '',
                    option_b: row.option_b ? String(row.option_b).trim() : '',
                    option_c: row.option_c ? String(row.option_c).trim() : '',
                    option_d: row.option_d ? String(row.option_d).trim() : '',
                    correct_option: row.correct_option ? String(row.correct_option).toUpperCase().trim() : '',
                });
            }
        });

        return {
            isValid: errors.length === 0,
            errors,
            validData
        };
    };

    // Handle Excel upload
    const handleExcelUpload = async () => {
        if (!excelFile || !selectedExamForQuestions) {
            toast.error("Please select a file and exam first");
            return;
        }

        try {
            setExcelUploading(true);
            setUploadProgress(0);
            setUploadResults(null);

            // Read the Excel file
            const reader = new FileReader();
            
            reader.onload = async (e) => {
                try {
                    const data = e.target?.result;
                    if (!data) {
                        toast.error("Failed to read file");
                        setExcelUploading(false);
                        return;
                    }

                    let parsedData: any[] = [];

                    // Parse based on file type
                    if (excelFile.name.endsWith('.csv')) {
                        // Parse CSV
                        const lines = String(data).split('\n');
                        const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
                        
                        for (let i = 1; i < lines.length; i++) {
                            if (!lines[i].trim()) continue;
                            const values = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''));
                            const row: any = {};
                            headers.forEach((header, idx) => {
                                row[header] = values[idx] || '';
                            });
                            parsedData.push(row);
                        }
                    } else {
                        // Parse Excel using XLSX library (we'll need to import it)
                        toast.error("Excel parsing requires additional library. Please use CSV format for now.");
                        setExcelUploading(false);
                        return;
                    }

                    setUploadProgress(30);

                    // Validate the data
                    const validation = validateExcelData(parsedData);
                    
                    if (!validation.isValid) {
                        toast.error(`Validation failed with ${validation.errors.length} errors`);
                        console.error("Validation errors:", validation.errors);
                        setUploadResults({
                            success: false,
                            errors: validation.errors,
                            totalRows: parsedData.length,
                            validRows: 0
                        });
                        setExcelUploading(false);
                        return;
                    }

                    setUploadProgress(50);

                    // Upload questions
                    const examId = selectedExamForQuestions.id;
                    const results = {
                        success: true,
                        created: 0,
                        failed: 0,
                        errors: [] as string[]
                    };

                    for (let i = 0; i < validation.validData.length; i++) {
                        const row = validation.validData[i];
                        let newlyCreatedTopicId: number | null = null; // Track if we created a new topic for this row
                        
                        try {
                            // Prepare question data
                            const questionData: any = {
                                question_text: row.question_text,
                                question_type: row.question_type,
                                answer: row.answer,
                                explanation: row.explanation,
                                points: row.points,
                            };

                            // Handle multiple choice options
                            if (row.question_type === 'multiple_choice') {
                                const options = [];
                                if (row.option_a) options.push({ option_text: row.option_a, is_correct: row.correct_option === 'A' });
                                if (row.option_b) options.push({ option_text: row.option_b, is_correct: row.correct_option === 'B' });
                                if (row.option_c) options.push({ option_text: row.option_c, is_correct: row.correct_option === 'C' });
                                if (row.option_d) options.push({ option_text: row.option_d, is_correct: row.correct_option === 'D' });
                                questionData.options = options;
                            }

                            // Handle topic
                            if (row.topic_name) {
                                // Try to find or create topic
                                try {
                                    const trimmedTopic = String(row.topic_name).trim();
                                    if (trimmedTopic) {
                                        const existingTopics = await topicApi.getAll();
                                        const existingTopic = existingTopics.find((t: any) => 
                                            t.name?.toLowerCase() === trimmedTopic.toLowerCase() || 
                                            t.topic_name?.toLowerCase() === trimmedTopic.toLowerCase()
                                        );
                                        
                                        if (existingTopic) {
                                            questionData.topic_id = existingTopic.id;
                                            console.log(`[Excel Upload] Found existing topic: ${trimmedTopic} with ID: ${existingTopic.id}`);
                                        } else {
                                            // Use the first available category from the fetched categories
                                            const defaultCategoryId = categories.length > 0 ? categories[0].id : 1;
                                            const topicRes = await topicApi.create({ 
                                                name: trimmedTopic,
                                                topic_name: trimmedTopic,
                                                category_id: defaultCategoryId,
                                                difficulty: "medium",
                                                is_active: true
                                            });
                                            questionData.topic_id = topicRes.id;
                                            newlyCreatedTopicId = topicRes.id; // Mark as newly created
                                            console.log(`[Excel Upload] Created topic: ${trimmedTopic} with ID: ${topicRes.id}`);
                                        }
                                    }
                                } catch (topicError: any) {
                                    console.error("[Excel Upload] Topic creation failed:", topicError);
                                }
                            }

                            // Validate required fields before creating question
                            if (!examId || examId === 0) {
                                throw new Error("Exam ID is required for question creation");
                            }

                            // Add exam_id to the question data
                            questionData.exam_id = Number(examId);

                            // Create question using questionApi
                            await questionApi.create(questionData);
                            results.created++;
                            
                        } catch (error: any) {
                            results.failed++;
                            results.errors.push(`Row ${i + 2}: ${error.message || 'Failed to create question'}`);
                            
                            // If question creation failed and we created a new topic for this row, delete it to prevent 0-question topics
                            if (newlyCreatedTopicId) {
                                try {
                                    console.log(`[Excel Upload] Question creation failed for row ${i + 2}, deleting orphaned topic ${newlyCreatedTopicId}`);
                                    await topicApi.delete(newlyCreatedTopicId);
                                    console.log(`[Excel Upload] Successfully deleted orphaned topic ${newlyCreatedTopicId}`);
                                } catch (deleteError: any) {
                                    console.error(`[Excel Upload] Failed to delete orphaned topic ${newlyCreatedTopicId}:`, deleteError);
                                }
                            }
                        }

                        // Update progress
                        setUploadProgress(50 + Math.round((i / validation.validData.length) * 50));
                    }

                    setUploadResults({
                        success: results.failed === 0,
                        created: results.created,
                        failed: results.failed,
                        errors: results.errors,
                        totalRows: validation.validData.length
                    });

                    if (results.failed === 0) {
                        toast.success(`Successfully created ${results.created} questions!`);
                        setExcelFile(null);
                        setShowQuestionOptions(false);
                        setSelectedExamForQuestions(null);
                        fetchDashboardData();
                    } else {
                        toast.error(`Created ${results.created} questions, ${results.failed} failed. Check console for details.`);
                    }

                } catch (error: any) {
                    console.error("Upload error:", error);
                    toast.error(error.message || "Failed to process Excel file");
                } finally {
                    setExcelUploading(false);
                    setUploadProgress(0);
                }
            };

            reader.onerror = () => {
                toast.error("Failed to read file");
                setExcelUploading(false);
            };

            if (excelFile.name.endsWith('.csv')) {
                reader.readAsText(excelFile);
            } else {
                reader.readAsArrayBuffer(excelFile);
            }

        } catch (error: any) {
            console.error("Upload error:", error);
            toast.error(error.message || "Failed to upload questions");
            setExcelUploading(false);
        }
    };

    // Download Excel template
    const downloadExcelTemplate = () => {
        const csvContent = `question_text,question_type,answer,explanation,topic,points,option_a,option_b,option_c,option_d,correct_option
What is the capital of France?,multiple_choice,Paris,Paris is the capital city of France,Geography,5,Paris,London,Berlin,Madrid,A
Explain photosynthesis,essay,Photosynthesis is the process by which plants convert light energy into chemical energy,The process uses sunlight to synthesize foods from carbon dioxide and water,Biology,10,,,,,
The Earth is flat.,true_false,False,The Earth is approximately spherical in shape,Geography,5,,,,,
[Blank] is the largest planet in our solar system.,blank,Jupiter,Jupiter is the largest planet in the solar system,Astronomy,5,,,,,`;

        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'question_template.csv';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        
        toast.success("Template downloaded successfully!");
    };

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center" style={{ background: 'linear-gradient(135deg, #f0f4ff 0%, #faf5ff 50%, #fff1f2 100%)' }}>
                <div className="flex flex-col items-center gap-4">
                    <div style={{
                        width: 56, height: 56, borderRadius: '16px',
                        background: 'linear-gradient(135deg, #6366F1, #8B5CF6)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        boxShadow: '0 8px 32px rgba(99,102,241,0.3)',
                        animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite'
                    }}>
                        <Loader2 className="h-7 w-7 animate-spin text-white" />
                    </div>
                    <div className="text-center">
                        <p style={{ fontSize: '15px', fontWeight: 600, color: '#1e293b' }}>Loading Dashboard</p>
                        <p style={{ fontSize: '13px', color: '#94a3b8', marginTop: 4 }}>Preparing your workspace...</p>
                    </div>
                </div>
            </div>
        );
    }

    // Dashboard stats cards
    const statCards = [
        {
            label: 'Total Exams',
            value: stats.total_exams,
            subtitle: 'Created exams',
            icon: <FileText className="h-5 w-5" />,
            gradient: 'linear-gradient(135deg, #6366F1, #818CF8)',
            bgLight: '#EEF2FF',
            color: '#4F46E5',
            shadowColor: 'rgba(99,102,241,0.2)',
        },
        {
            label: 'Active Exams',
            value: stats.active_exams,
            subtitle: 'Currently live',
            icon: <BarChart3 className="h-5 w-5" />,
            gradient: 'linear-gradient(135deg, #10B981, #34D399)',
            bgLight: '#ECFDF5',
            color: '#059669',
            shadowColor: 'rgba(16,185,129,0.2)',
        },
        {
            label: 'Total Questions',
            value: stats.total_questions,
            subtitle: 'Across all exams',
            icon: <FileQuestion className="h-5 w-5" />,
            gradient: 'linear-gradient(135deg, #F59E0B, #FBBF24)',
            bgLight: '#FFFBEB',
            color: '#D97706',
            shadowColor: 'rgba(245,158,11,0.2)',
        },
        {
            label: 'Participants',
            value: stats.monthly_participants,
            subtitle: 'This month',
            icon: <Users className="h-5 w-5" />,
            gradient: 'linear-gradient(135deg, #EC4899, #F472B6)',
            bgLight: '#FDF2F8',
            color: '#DB2777',
            shadowColor: 'rgba(236,72,153,0.2)',
        },
    ];

    return (
        <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #f8faff 0%, #faf8ff 50%, #fff8f9 100%)' }}>
            <div style={{ maxWidth: 1280, margin: '0 auto', padding: '32px 24px' }}>

                {/* ---- Header ---- */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 32, flexWrap: 'wrap', gap: 16 }}>
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 4 }}>
                            <div style={{
                                width: 44, height: 44, borderRadius: 12,
                                background: 'linear-gradient(135deg, #6366F1, #8B5CF6)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                boxShadow: '0 4px 16px rgba(99,102,241,0.25)'
                            }}>
                                <BarChart3 className="h-5 w-5 text-white" />
                            </div>
                            <div>
                                <h1 style={{ fontSize: 28, fontWeight: 800, color: '#0f172a', lineHeight: 1.2, letterSpacing: '-0.02em' }}>
                                    Teacher Dashboard
                                </h1>
                                <p style={{ fontSize: 14, color: '#64748b', marginTop: 2 }}>Manage your exams, questions, and track performance</p>
                            </div>
                        </div>
                    </div>
                    <div style={{ display: 'flex', gap: 10 }}>
                        <Button
                            onClick={() => router.push("/teacher/exams/create")}
                            style={{
                                background: 'linear-gradient(135deg, #6366F1, #8B5CF6)',
                                border: 'none', borderRadius: 12, fontWeight: 600,
                                boxShadow: '0 4px 16px rgba(99,102,241,0.3)',
                                padding: '10px 20px', fontSize: 14,
                                transition: 'all 0.2s ease',
                            }}
                            onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 6px 24px rgba(99,102,241,0.4)'; }}
                            onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 4px 16px rgba(99,102,241,0.3)'; }}
                        >
                            <Plus className="h-4 w-4 mr-2" />
                            Create Exam
                        </Button>
                        <Button
                            onClick={() => {
                                if (stats.total_exams > 0) {
                                    const defaultExam = stats.recent_exams && stats.recent_exams.length > 0 ? stats.recent_exams[0] : null;
                                    if (defaultExam) {
                                        setSelectedExamForQuestions(defaultExam);
                                        setShowQuestionEditor(true);
                                    }
                                } else {
                                    toast.error("Please create an exam first before adding questions");
                                }
                            }}
                            disabled={stats.total_exams === 0}
                            style={{
                                borderRadius: 12, fontWeight: 600, padding: '10px 20px', fontSize: 14,
                                borderColor: '#e2e8f0', background: 'white',
                                transition: 'all 0.2s ease',
                                opacity: stats.total_exams === 0 ? 0.5 : 1,
                            }}
                            onMouseEnter={(e) => { if (stats.total_exams > 0) { e.currentTarget.style.borderColor = '#6366F1'; e.currentTarget.style.color = '#6366F1'; } }}
                            onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#e2e8f0'; e.currentTarget.style.color = 'inherit'; }}
                        >
                            <Plus className="h-4 w-4 mr-2" />
                            Create Question
                        </Button>
                    </div>
                </div>

                {/* ── Stats Cards ───────────────────────────────────── */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 20, marginBottom: 32 }}>
                    {statCards.map((card, i) => (
                        <div
                            key={i}
                            style={{
                                background: 'white',
                                borderRadius: 16,
                                padding: '24px',
                                border: '1px solid rgba(0,0,0,0.04)',
                                boxShadow: `0 1px 3px rgba(0,0,0,0.04), 0 4px 16px ${card.shadowColor}`,
                                transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                                cursor: 'default',
                                position: 'relative',
                                overflow: 'hidden',
                            }}
                            onMouseEnter={(e) => {
                                e.currentTarget.style.transform = 'translateY(-4px)';
                                e.currentTarget.style.boxShadow = `0 8px 32px ${card.shadowColor}`;
                            }}
                            onMouseLeave={(e) => {
                                e.currentTarget.style.transform = 'translateY(0)';
                                e.currentTarget.style.boxShadow = `0 1px 3px rgba(0,0,0,0.04), 0 4px 16px ${card.shadowColor}`;
                            }}
                        >
                            {/* Decorative gradient strip */}
                            <div style={{
                                position: 'absolute', top: 0, left: 0, right: 0, height: 3,
                                background: card.gradient, borderRadius: '16px 16px 0 0'
                            }} />
                            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16 }}>
                                <div style={{
                                    width: 44, height: 44, borderRadius: 12,
                                    background: card.bgLight,
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    color: card.color,
                                }}>
                                    {card.icon}
                                </div>
                                <TrendingUp style={{ width: 16, height: 16, color: '#10B981', opacity: 0.6 }} />
                            </div>
                            <div style={{ fontSize: 32, fontWeight: 800, color: '#0f172a', lineHeight: 1, letterSpacing: '-0.02em' }}>
                                {card.value}
                            </div>
                            <div style={{ fontSize: 14, fontWeight: 600, color: '#475569', marginTop: 4 }}>{card.label}</div>
                            <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>{card.subtitle}</div>
                        </div>
                    ))}
                </div>

                {/* ── Recent Exams ──────────────────────────────────── */}
                <div style={{
                    background: 'white', borderRadius: 16,
                    border: '1px solid rgba(0,0,0,0.04)',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.04), 0 4px 24px rgba(0,0,0,0.03)',
                    overflow: 'hidden', marginBottom: 24,
                }}>
                    {/* Header */}
                    <div style={{
                        padding: '20px 24px',
                        borderBottom: '1px solid #f1f5f9',
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <div style={{
                                width: 36, height: 36, borderRadius: 10,
                                background: '#EEF2FF',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                color: '#6366F1'
                            }}>
                                <Calendar className="h-4 w-4" />
                            </div>
                            <div>
                                <h2 style={{ fontSize: 16, fontWeight: 700, color: '#0f172a' }}>Recent Exams</h2>
                                <p style={{ fontSize: 12, color: '#94a3b8' }}>{stats.recent_exams.length} exam{stats.recent_exams.length !== 1 ? 's' : ''} found</p>
                            </div>
                        </div>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => router.push("/teacher/exams")}
                            style={{ borderRadius: 10, fontSize: 13, fontWeight: 600, borderColor: '#e2e8f0' }}
                        >
                            View All
                        </Button>
                    </div>

                    {/* Body */}
                    <div style={{ padding: '8px 16px 16px' }}>
                        {stats.recent_exams.length > 0 ? (
                            <div>
                                {stats.recent_exams.map((exam: any, idx: number) => (
                                    <div
                                        key={exam.id}
                                        style={{
                                            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                            padding: '16px 12px',
                                            borderRadius: 12,
                                            transition: 'all 0.2s ease',
                                            borderBottom: idx < stats.recent_exams.length - 1 ? '1px solid #f8fafc' : 'none',
                                            cursor: 'pointer',
                                        }}
                                        onMouseEnter={(e) => { e.currentTarget.style.background = '#f8fafc'; }}
                                        onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                                    >
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flex: 1 }}>
                                            {/* Exam number badge */}
                                            <div style={{
                                                width: 40, height: 40, borderRadius: 10,
                                                background: exam.is_active
                                                    ? 'linear-gradient(135deg, #ECFDF5, #D1FAE5)'
                                                    : 'linear-gradient(135deg, #F8FAFC, #F1F5F9)',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                fontWeight: 700, fontSize: 14,
                                                color: exam.is_active ? '#059669' : '#94a3b8',
                                                flexShrink: 0,
                                            }}>
                                                {idx + 1}
                                            </div>
                                            <div style={{ minWidth: 0 }}>
                                                <h4
                                                    style={{
                                                        fontSize: 14, fontWeight: 600, color: '#1e293b',
                                                        cursor: 'pointer', transition: 'color 0.15s ease',
                                                        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                                                    }}
                                                    onClick={() => handleExamTitleClick(exam)}
                                                    onMouseEnter={(e) => { e.currentTarget.style.color = '#6366F1'; }}
                                                    onMouseLeave={(e) => { e.currentTarget.style.color = '#1e293b'; }}
                                                    title="Click to add questions to this exam"
                                                >
                                                    {exam.exam_title}
                                                </h4>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 3 }}>
                                                    <span style={{ fontSize: 12, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 4 }}>
                                                        <FileText style={{ width: 12, height: 12 }} />
                                                        {exam.category?.name || "Unknown"}
                                                    </span>
                                                    <span style={{ fontSize: 12, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 4 }}>
                                                        <Clock style={{ width: 12, height: 12 }} />
                                                        {exam.total_time} min
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                                            <span style={{
                                                display: 'inline-flex', alignItems: 'center', gap: 4,
                                                padding: '4px 10px', borderRadius: 8, fontSize: 12, fontWeight: 600,
                                                background: exam.is_active ? '#ECFDF5' : '#F8FAFC',
                                                color: exam.is_active ? '#059669' : '#94a3b8',
                                            }}>
                                                <span style={{
                                                    width: 6, height: 6, borderRadius: '50%',
                                                    background: exam.is_active ? '#10B981' : '#CBD5E1',
                                                    display: 'inline-block',
                                                }} />
                                                {exam.is_active ? "Active" : "Inactive"}
                                            </span>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => router.push(`/teacher/exams/${exam.id}`)}
                                                style={{ borderRadius: 8, fontSize: 12, fontWeight: 600, borderColor: '#e2e8f0', padding: '4px 12px' }}
                                            >
                                                View
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div style={{ textAlign: 'center', padding: '48px 24px' }}>
                                <div style={{
                                    width: 64, height: 64, borderRadius: 16,
                                    background: '#F8FAFC', margin: '0 auto 16px',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                }}>
                                    <FileText style={{ width: 28, height: 28, color: '#CBD5E1' }} />
                                </div>
                                <p style={{ fontSize: 16, fontWeight: 700, color: '#1e293b', marginBottom: 4 }}>No exams yet</p>
                                <p style={{ fontSize: 13, color: '#94a3b8', marginBottom: 20 }}>Create your first exam to start building questions</p>
                                <Button
                                    onClick={() => router.push("/teacher/exams/create")}
                                    style={{
                                        background: 'linear-gradient(135deg, #6366F1, #8B5CF6)',
                                        border: 'none', borderRadius: 12, fontWeight: 600,
                                        boxShadow: '0 4px 16px rgba(99,102,241,0.3)',
                                    }}
                                >
                                    <Plus className="h-4 w-4 mr-2" />
                                    Create Your First Exam
                                </Button>
                            </div>
                        )}
                    </div>
                </div>


                {/* Quick Actions */}
                <div style={{
                    display: 'flex', gap: 10, flexWrap: 'wrap',
                }}>
                    <Button
                        variant="outline"
                        onClick={() => router.push("/teacher/exams")}
                        style={{
                            borderRadius: 12, fontWeight: 600, fontSize: 13,
                            borderColor: '#e2e8f0', background: 'white',
                            padding: '10px 18px',
                            transition: 'all 0.2s ease',
                        }}
                        onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#6366F1'; e.currentTarget.style.color = '#6366F1'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#e2e8f0'; e.currentTarget.style.color = 'inherit'; }}
                    >
                        <ArrowLeft className="h-4 w-4 mr-2" />
                        Manage Exams
                    </Button>
                    <Button
                        variant="outline"
                        onClick={() => router.push("/teacher/questions")}
                        disabled={stats.total_exams === 0}
                        style={{
                            borderRadius: 12, fontWeight: 600, fontSize: 13,
                            borderColor: '#e2e8f0', background: 'white',
                            padding: '10px 18px',
                            transition: 'all 0.2s ease',
                            opacity: stats.total_exams === 0 ? 0.5 : 1,
                        }}
                        onMouseEnter={(e) => { if (stats.total_exams > 0) { e.currentTarget.style.borderColor = '#6366F1'; e.currentTarget.style.color = '#6366F1'; } }}
                        onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#e2e8f0'; e.currentTarget.style.color = 'inherit'; }}
                    >
                        <Settings className="h-4 w-4 mr-2" />
                        Manage Questions
                    </Button>
                </div>

            </div>{/* end inner container */}

            {/* Question Editor Dialog */}
            <Dialog open={showQuestionEditor} onOpenChange={setShowQuestionEditor}>
                <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border-0 shadow-2xl p-0">
                    <DialogHeader className="p-6 pb-0">
                        <DialogTitle className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                            <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
                                <Plus className="w-5 h-5" />
                            </div>
                            Add Question to {selectedExamForQuestions?.exam_title}
                        </DialogTitle>
                        <DialogDescription className="sr-only">Add a new question to the selected exam</DialogDescription>
                    </DialogHeader>
                    <div className="p-6">
                        {selectedExamForQuestions && (
                            <QuestionEditor 
                                examId={selectedExamForQuestions.id} 
                                onSuccess={() => {
                                    setShowQuestionEditor(false);
                                    fetchDashboardData();
                                }}
                                onCancel={() => setShowQuestionEditor(false)}
                            />
                        )}
                    </div>
                </DialogContent>
            </Dialog>

            {/* Question Options Modal (Legacy reference fix) */}
            <Dialog open={showQuestionOptions} onOpenChange={setShowQuestionOptions}>
                <DialogContent className="max-w-md rounded-2xl border-0 shadow-2xl">
                    <DialogHeader>
                        <DialogTitle className="text-xl font-bold text-slate-900">
                            Question Options for {selectedExamForQuestions?.exam_title}
                        </DialogTitle>
                        <DialogDescription className="sr-only">Choose how to add questions to this exam</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <Button 
                            className="w-full justify-start gap-3 h-14 rounded-xl text-left font-semibold border-slate-100" 
                            variant="outline"
                            onClick={() => {
                                setShowQuestionOptions(false);
                                setShowQuestionEditor(true);
                            }}
                        >
                            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                                <Plus className="w-4 h-4" />
                            </div>
                            <div>
                                <p>Add Question Manually</p>
                                <p className="text-xs font-normal text-slate-500">Create questions one by one</p>
                            </div>
                        </Button>
                        <Button 
                            className="w-full justify-start gap-3 h-14 rounded-xl text-left font-semibold border-slate-100" 
                            variant="outline"
                            onClick={() => {
                                setShowQuestionOptions(false);
                                // Logic for bulk upload can be added here or just redirect
                                toast.info("Bulk upload feature is available in the Full Exam View");
                            }}
                        >
                            <div className="w-8 h-8 rounded-lg bg-green-50 text-green-600 flex items-center justify-center">
                                <Upload className="w-4 h-4" />
                            </div>
                            <div>
                                <p>Bulk Upload (Excel/CSV)</p>
                                <p className="text-xs font-normal text-slate-500">Upload multiple questions at once</p>
                            </div>
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
