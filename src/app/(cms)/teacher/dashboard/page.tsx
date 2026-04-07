"use client";

import React, { useEffect, useState } from "react";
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

interface QuestionFormData {
    question_text: string;
    question_type: "multiple_choice" | "essay" | "blank" | "matching";
    exam_id: number;
    topic_id: number;
    explanation: string;
    answer: string;
    points: number;
}

interface DashboardStats {
    total_exams: number;
    total_questions: number;
    total_categories: number;
    active_exams: number;
    recent_exams: any[];
}

export default function TeacherDashboard() {
    const [stats, setStats] = useState<DashboardStats>({
        total_exams: 0,
        total_questions: 0,
        total_categories: 0,
        active_exams: 0,
        recent_exams: []
    });
    const [loading, setLoading] = useState(true);
    const [showQuestionForm, setShowQuestionForm] = useState(false);
    const [categories, setCategories] = useState<any[]>([]);
    const [showQuestionOptions, setShowQuestionOptions] = useState(false);
    const [selectedExamForQuestions, setSelectedExamForQuestions] = useState<any>(null);
    const [excelFile, setExcelFile] = useState<File | null>(null);
    const [excelUploading, setExcelUploading] = useState(false);
    const [uploadResults, setUploadResults] = useState<any>(null);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [showExamForm, setShowExamForm] = useState(false);
    const [examForm, setExamForm] = useState({
        exam_title: "",
        description: "",
        category_id: 0,
        password: "",
        total_time: 60,
    });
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
            const totalCategories = Array.isArray(categories) ? categories.length : 0;
            const activeExams = Array.isArray(exams) ? exams.filter((e: any) => e.is_active).length : 0;
            const recentExams = Array.isArray(exams) ? exams.slice(0, 5) : [];

            console.log("Final Stats to Set:", {
                total_exams: totalExams,
                total_questions: totalQuestions,
                total_categories: totalCategories,
                active_exams: activeExams,
                recent_exams: recentExams
            });

            setStats({
                total_exams: totalExams,
                total_questions: totalQuestions,
                total_categories: totalCategories,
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
            
            // Filter for Real Exam category only
            const realExamCategories = allCategories.filter((c: any) => {
                const name = c.name || c.category_name || "";
                return name.toLowerCase() === "real exam";
            });
            
            console.log("Filtered Real Exam categories:", realExamCategories);
            setCategories(realExamCategories);
            
            // Set Real Exam category as default if available
            if (realExamCategories.length > 0 && examForm.category_id === 0) {
                setExamForm(prev => ({ ...prev, category_id: realExamCategories[0].id }));
            }
        } catch (error: any) {
            console.error("Failed to fetch categories:", error);
            // Silently fail and set empty categories - the UI will show "Real Exam (Default)"
            setCategories([]);
        }
    };

    const handleExamSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        // Check if we have the Real Exam category ID, otherwise try to get it from the categories array
        let realExamCategoryId = examForm.category_id;
        if ((!realExamCategoryId || realExamCategoryId === 0) && categories.length > 0) {
            realExamCategoryId = categories[0].id;
        }
        
        // Log for debugging
        console.log("Exam submission values:", {
            exam_title: examForm.exam_title,
            category_id: realExamCategoryId,
            total_time: examForm.total_time,
            categories_loaded: categories.length,
            form_category_id: examForm.category_id
        });
        
        if (!examForm.exam_title || !realExamCategoryId || realExamCategoryId === 0 || !examForm.total_time) {
            toast.error("Please fill in all required fields (including category)");
            console.log("Missing fields:", {
                exam_title: examForm.exam_title,
                category_id: realExamCategoryId,
                total_time: examForm.total_time
            });
            return;
        }

        if (examForm.total_time < 1) {
            toast.error("Total time must be at least 1 minute");
            return;
        }

        // Verify that selected category is Real Exam (same as admin logic)
        const selectedCategory = categories.find((c: any) => c.id === realExamCategoryId);
        if (!selectedCategory) {
            toast.error("Please select a valid category");
            return;
        }

        const categoryName = selectedCategory?.name || selectedCategory?.category_name || "";
        if (categoryName.toLowerCase() !== "real exam") {
            toast.error("Teachers can only create Real Exams");
            return;
        }

        if (categoryName.toLowerCase() === "real exam" && !examForm.password?.trim()) {
            toast.error("Password is required for Real Exam category");
            return;
        }

        try {
            setLoading(true);
            
            const examData = {
                exam_title: examForm.exam_title,
                description: examForm.description,
                category_id: realExamCategoryId,
                password: examForm.password || undefined,
                total_time: examForm.total_time,
                questions: [],
            };

            const res = await examApi.create(examData);
            toast.success("Exam created successfully!");
            
            // Reset form but keep Real Exam category as default
            setExamForm({
                exam_title: "",
                description: "",
                category_id: realExamCategoryId,
                password: "",
                total_time: 60,
            });
            setShowExamForm(false);
            
            // Refresh dashboard data
            fetchDashboardData();
        } catch (error: any) {
            console.error("Failed to create exam:", error);
            toast.error(error.message || "Failed to create exam");
        } finally {
            setLoading(false);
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
            if (questionForm.topic_name && questionForm.topic_name.trim()) {
                try {
                    const topicRes = await topicApi.create({ 
                        topic_name: questionForm.topic_name.trim(),
                        category_id: 1 // Default category, can be made configurable
                    });
                    topicId = topicRes.id;
                    console.log(`[Teacher Dashboard] Created topic: ${questionForm.topic_name} with ID: ${topicId}`);
                } catch (topicError: any) {
                    console.error("[Teacher Dashboard] Topic creation failed:", topicError);
                    toast.error(`Failed to create topic: ${topicError.message || 'Unknown error'}`);
                    return;
                }
            }

            const questionData: any = {
                question_text: questionForm.question_text,
                question_type: questionForm.question_type,
                explanation: questionForm.explanation,
                answer: questionForm.answer,
                points: questionForm.points,
                exam_id: Number(questionForm.exam_id),
            };

            // Only include topic_id if it's a valid value (> 0)
            if (topicId && topicId > 0) {
                questionData.topic_id = topicId;
            }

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
            setShowQuestionForm(false);
            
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
                                // Try to create or use existing topic
                                try {
                                    const topicRes = await topicApi.create({ 
                                        topic_name: row.topic_name,
                                        category_id: 1 // Default category
                                    });
                                    questionData.topic_id = topicRes.id;
                                    console.log(`[Excel Upload] Created topic: ${row.topic_name} with ID: ${topicRes.id}`);
                                } catch (topicError: any) {
                                    console.error("[Excel Upload] Topic creation failed:", topicError);
                                    // Don't set topic_id if it fails - leave it undefined
                                }
                            }
                            // Note: We don't set topic_id if it fails since the backend validates it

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
            <div className="flex h-screen items-center justify-center bg-[#F8FAFC]">
                <div className="flex flex-col items-center gap-3">
                    <Loader2 className="h-10 w-10 animate-spin text-[#4F46E5]" />
                    <p className="text-sm font-medium text-slate-500">Loading dashboard...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6 p-4 md:p-6 lg:p-8 animate-in fade-in duration-500">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900">Teacher Dashboard</h1>
                    <p className="text-slate-500 mt-1">Manage your exams and questions</p>
                </div>
                <div className="flex gap-2">
                    <Button
                        onClick={() => window.location.href = "/teacher/exams/create"}
                        className="bg-[#4F46E5] hover:bg-[#4F46E5]/90 rounded-xl font-semibold shadow-md"
                    >
                        <Plus className="h-4 w-4 mr-2" />
                        Create Exam
                    </Button>
                    <Button
                        onClick={() => {
                            if (stats.total_exams > 0) {
                                setShowQuestionForm(true);
                            } else {
                                toast.error("Please create an exam first before adding questions");
                            }
                        }}
                        variant="outline"
                        className="rounded-xl"
                        disabled={stats.total_exams === 0}
                    >
                        <Plus className="h-4 w-4 mr-2" />
                        Create Question
                        {stats.total_exams === 0 && (
                            <span className="ml-2 text-xs text-red-500">(Create exam first)</span>
                        )}
                    </Button>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <Card className="border-0 shadow-sm rounded-xl">
                    <CardHeader className="pb-4">
                        <CardTitle className="flex items-center gap-2">
                            <FileText className="h-5 w-5" />
                            Total Exams
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-6">
                        <div className="text-3xl font-bold text-slate-900">{stats.total_exams}</div>
                        <p className="text-sm text-slate-500">Created exams</p>
                    </CardContent>
                </Card>

                <Card className="border-0 shadow-sm rounded-xl">
                    <CardHeader className="pb-4">
                        <CardTitle className="flex items-center gap-2">
                            <BarChart3 className="h-5 w-5" />
                            Active Exams
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-6">
                        <div className="text-3xl font-bold text-slate-900">{stats.active_exams}</div>
                        <p className="text-sm text-slate-500">Currently active</p>
                    </CardContent>
                </Card>

                <Card className="border-0 shadow-sm rounded-xl">
                    <CardHeader className="pb-4">
                        <CardTitle className="flex items-center gap-2">
                            <Users className="h-5 w-5" />
                            Total Questions
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-6">
                        <div className="text-3xl font-bold text-slate-900">{stats.total_questions}</div>
                        <p className="text-sm text-slate-500">Created questions</p>
                    </CardContent>
                </Card>

                <Card className="border-0 shadow-sm rounded-xl">
                    <CardHeader className="pb-4">
                        <CardTitle className="flex items-center gap-2">
                            <TrendingUp className="h-5 w-5" />
                            Categories
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-6">
                        <div className="text-3xl font-bold text-slate-900">{stats.total_categories}</div>
                        <p className="text-sm text-slate-500">Available categories</p>
                    </CardContent>
                </Card>
            </div>

            {/* Recent Exams */}
            <Card className="border-0 shadow-sm rounded-xl">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Calendar className="h-5 w-5" />
                        Recent Exams
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    {stats.recent_exams.length > 0 ? (
                        <div className="space-y-3">
                            {stats.recent_exams.map((exam: any) => (
                                <div key={exam.id} className="flex items-center justify-between p-3 border-b border-slate-100 hover:bg-slate-50 transition-colors rounded-lg">
                                    <div className="flex-1">
                                        <h4 
                                            className="font-semibold text-slate-900 cursor-pointer hover:text-blue-600 hover:underline transition-colors"
                                            onClick={() => handleExamTitleClick(exam)}
                                            title="Click to add questions to this exam"
                                        >
                                            {exam.exam_title}
                                        </h4>
                                        <p className="text-sm text-slate-500">
                                            Category: {exam.category?.name || "Unknown"} | 
                                            Duration: {exam.total_time}min | 
                                            Status: {exam.is_active ? "Active" : "Inactive"}
                                        </p>
                                    </div>
                                    <div className="flex gap-2">
                                        <Badge className={exam.is_active ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-700"}>
                                            {exam.is_active ? "Active" : "Inactive"}
                                        </Badge>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => window.location.href = `/teacher/exams/${exam.id}`}
                                        >
                                            View
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="text-center py-8 text-slate-500">
                            <FileText className="h-12 w-12 mx-auto mb-4 opacity-20" />
                            <p className="font-semibold">No exams created yet</p>
                            <p className="text-sm mb-4">Create your first exam to start adding questions</p>
                            <Button
                                onClick={() => window.location.href = "/teacher/exams/create"}
                                className="mt-2"
                            >
                                <Plus className="h-4 w-4 mr-2" />
                                Create Your First Exam
                            </Button>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Create Exam Modal */}
            {showExamForm && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
                        <div className="p-6">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-xl font-bold text-slate-900">Create New Exam</h2>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => setShowExamForm(false)}
                                >
                                    <AlertCircle className="h-4 w-4" />
                                </Button>
                            </div>
                            <form onSubmit={handleExamSubmit} className="space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <Label htmlFor="exam_title">Exam Title *</Label>
                                        <Input
                                            id="exam_title"
                                            value={examForm.exam_title}
                                            onChange={(e) => setExamForm({ ...examForm, exam_title: e.target.value })}
                                            placeholder="e.g., Mathematics Final Exam"
                                            required
                                        />
                                    </div>
                                    <div>
                                        <Label htmlFor="category">Category</Label>
                                        <select
                                            id="category"
                                            className="w-full p-2 border rounded-md bg-slate-100"
                                            value={examForm.category_id}
                                            onChange={(e) => setExamForm({ ...examForm, category_id: parseInt(e.target.value) })}
                                            disabled={categories.length === 1}
                                        >
                                            {categories.length === 0 ? (
                                                <option value="0">Real Exam (Default)</option>
                                            ) : categories.length === 1 ? (
                                                <option value={categories[0].id}>
                                                    {categories[0].name || categories[0].category_name}
                                                </option>
                                            ) : (
                                                categories.map((cat: any) => (
                                                    <option key={cat.id} value={cat.id}>
                                                        {cat.name || cat.category_name}
                                                        {cat.name?.toLowerCase() === 'real exam' ? ' (Default)' : ''}
                                                    </option>
                                                ))
                                            )}
                                        </select>
                                        <p className="text-xs text-slate-500 mt-1">
                                            Only "Real Exam" category is available for teachers
                                        </p>
                                    </div>
                                </div>
                                <div>
                                    <Label htmlFor="description">Description</Label>
                                    <Textarea
                                        id="description"
                                        value={examForm.description}
                                        onChange={(e) => setExamForm({ ...examForm, description: e.target.value })}
                                        placeholder="Enter exam description..."
                                        rows={3}
                                    />
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <Label htmlFor="total_time">Total Time (minutes) *</Label>
                                        <Input
                                            id="total_time"
                                            type="number"
                                            min="1"
                                            max="180"
                                            value={examForm.total_time}
                                            onChange={(e) => setExamForm({ ...examForm, total_time: parseInt(e.target.value) })}
                                            required
                                        />
                                    </div>
                                    <div>
                                        <Label htmlFor="password">Password</Label>
                                        <Input
                                            id="password"
                                            type="password"
                                            value={examForm.password}
                                            onChange={(e) => setExamForm({ ...examForm, password: e.target.value })}
                                            placeholder="Required for Real Exam category"
                                        />
                                    </div>
                                </div>
                                <div className="flex gap-2 pt-4">
                                    <Button type="submit" disabled={loading} className="flex-1">
                                        {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <CheckCircle className="h-4 w-4 mr-2" />}
                                        {loading ? "Creating..." : "Create Exam"}
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setShowExamForm(false)}
                                    >
                                        Cancel
                                    </Button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {/* Create Question Modal */}
            {showQuestionForm && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
                        <div className="p-6">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-xl font-bold text-slate-900">Create New Question</h2>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => setShowQuestionForm(false)}
                                >
                                    <AlertCircle className="h-4 w-4" />
                                </Button>
                            </div>
                            <form onSubmit={handleQuestionSubmit} className="space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <Label htmlFor="question_text">Question Text *</Label>
                                        <Textarea
                                            id="question_text"
                                            value={questionForm.question_text}
                                            onChange={(e) => setQuestionForm({ ...questionForm, question_text: e.target.value })}
                                            placeholder="Enter your question here..."
                                            rows={4}
                                            required
                                        />
                                    </div>
                                    <div>
                                        <Label htmlFor="question_type">Question Type *</Label>
                                        <select
                                            id="question_type"
                                            className="w-full p-2 border rounded-md"
                                            value={questionForm.question_type}
                                            onChange={(e) => setQuestionForm({ ...questionForm, question_type: e.target.value as any })}
                                            required
                                        >
                                            <option value="multiple_choice">Multiple Choice</option>
                                            <option value="essay">Essay</option>
                                            <option value="blank">Fill in the Blank</option>
                                            <option value="matching">Matching</option>
                                        </select>
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <Label htmlFor="exam_id">Exam *</Label>
                                        <select
                                            id="exam_id"
                                            className="w-full p-2 border rounded-md"
                                            value={questionForm.exam_id}
                                            onChange={(e) => setQuestionForm({ ...questionForm, exam_id: parseInt(e.target.value) })}
                                            required
                                        >
                                            <option value="">Select an exam</option>
                                            {stats.recent_exams.map((exam: any) => (
                                                <option key={exam.id} value={exam.id}>
                                                    {exam.exam_title}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <Label htmlFor="topic_id">Topic</Label>
                                        <Input
                                            id="topic_id"
                                            type="text"
                                            placeholder="Enter topic name..."
                                            value={questionForm.topic_name || ""}
                                            onChange={(e) => setQuestionForm({ ...questionForm, topic_name: e.target.value })}
                                        />
                                        <p className="text-xs text-slate-500 mt-1">Enter topic name (will be created if doesn't exist)</p>
                                    </div>
                                </div>
                                <div>
                                    <Label htmlFor="explanation">Explanation</Label>
                                    <Textarea
                                        id="explanation"
                                        value={questionForm.explanation}
                                        onChange={(e) => setQuestionForm({ ...questionForm, explanation: e.target.value })}
                                        placeholder="Enter explanation for the answer..."
                                        rows={3}
                                    />
                                </div>
                                <div>
                                    <Label htmlFor="answer">Answer *</Label>
                                    <Textarea
                                        id="answer"
                                        value={questionForm.answer}
                                        onChange={(e) => setQuestionForm({ ...questionForm, answer: e.target.value })}
                                        placeholder="Enter the correct answer..."
                                        rows={2}
                                        required
                                    />
                                </div>
                                <div className="flex gap-2 pt-4">
                                    <Button type="submit" disabled={loading} className="flex-1">
                                        {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <CheckCircle className="h-4 w-4 mr-2" />}
                                        {loading ? "Creating..." : "Create Question"}
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setShowQuestionForm(false)}
                                    >
                                        Cancel
                                    </Button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {/* Question Options Modal - Choose between single question or Excel upload */}
            {showQuestionOptions && selectedExamForQuestions && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-hidden">
                        <div className="p-6">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-xl font-bold text-slate-900">
                                    Add Questions to: {selectedExamForQuestions.exam_title}
                                </h2>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => {
                                        setShowQuestionOptions(false);
                                        setSelectedExamForQuestions(null);
                                        setExcelFile(null);
                                        setUploadResults(null);
                                    }}
                                >
                                    <X className="h-4 w-4" />
                                </Button>
                            </div>

                            {!excelFile ? (
                                <div className="space-y-4">
                                    {/* Option 1: Single Question */}
                                    <div className="p-4 border-2 border-blue-100 rounded-xl hover:border-blue-300 transition-colors">
                                        <div className="flex items-start gap-4">
                                            <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center flex-shrink-0">
                                                <Plus className="h-6 w-6 text-blue-600" />
                                            </div>
                                            <div className="flex-1">
                                                <h3 className="font-semibold text-slate-900 mb-1">Add Single Question</h3>
                                                <p className="text-sm text-slate-500 mb-3">
                                                    Create a single question manually with all details and options.
                                                </p>
                                                <Button 
                                                    onClick={() => {
                                                        setQuestionForm({ ...questionForm, exam_id: selectedExamForQuestions.id });
                                                        setShowQuestionOptions(false);
                                                        setShowQuestionForm(true);
                                                    }}
                                                    className="w-full"
                                                >
                                                    <Plus className="h-4 w-4 mr-2" />
                                                    Create Single Question
                                                </Button>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Option 2: Bulk Upload via Excel */}
                                    <div className="p-4 border-2 border-green-100 rounded-xl hover:border-green-300 transition-colors">
                                        <div className="flex items-start gap-4">
                                            <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center flex-shrink-0">
                                                <FileSpreadsheet className="h-6 w-6 text-green-600" />
                                            </div>
                                            <div className="flex-1">
                                                <h3 className="font-semibold text-slate-900 mb-1">Bulk Upload (Excel/CSV)</h3>
                                                <p className="text-sm text-slate-500 mb-3">
                                                    Upload multiple questions at once using an Excel or CSV file.
                                                </p>
                                                
                                                {/* Download Template Button */}
                                                <Button 
                                                    variant="outline"
                                                    onClick={downloadExcelTemplate}
                                                    className="w-full mb-3"
                                                >
                                                    <FileText className="h-4 w-4 mr-2" />
                                                    Download Template
                                                </Button>

                                                {/* File Upload Area */}
                                                <div className="relative">
                                                    <input
                                                        type="file"
                                                        accept=".xlsx,.xls,.csv"
                                                        onChange={handleExcelFileChange}
                                                        className="hidden"
                                                        id="excel-upload"
                                                    />
                                                    <label
                                                        htmlFor="excel-upload"
                                                        className="flex items-center justify-center w-full h-24 border-2 border-dashed border-slate-300 rounded-xl cursor-pointer hover:border-blue-500 hover:bg-slate-50 transition-colors"
                                                    >
                                                        <div className="text-center">
                                                            <Upload className="h-8 w-8 text-slate-400 mx-auto mb-2" />
                                                            <p className="text-sm text-slate-600">Click to upload Excel/CSV file</p>
                                                            <p className="text-xs text-slate-400">.xlsx, .xls, or .csv (max 10MB)</p>
                                                        </div>
                                                    </label>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Supported Question Types */}
                                    <div className="bg-slate-50 rounded-lg p-3">
                                        <h4 className="text-xs font-semibold text-slate-700 mb-2">Supported Question Types:</h4>
                                        <div className="flex flex-wrap gap-2">
                                            <Badge variant="outline" className="text-xs">Multiple Choice</Badge>
                                            <Badge variant="outline" className="text-xs">Essay</Badge>
                                            <Badge variant="outline" className="text-xs">True/False</Badge>
                                            <Badge variant="outline" className="text-xs">Fill in Blank</Badge>
                                            <Badge variant="outline" className="text-xs">Matching</Badge>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                /* Excel File Selected - Show Upload Progress */
                                <div className="space-y-4">
                                    <div className="flex items-center gap-3 p-4 bg-green-50 rounded-xl">
                                        <FileSpreadsheet className="h-8 w-8 text-green-600" />
                                        <div className="flex-1 min-w-0">
                                            <p className="font-medium text-slate-900 truncate">{excelFile.name}</p>
                                            <p className="text-sm text-slate-500">{(excelFile.size / 1024).toFixed(1)} KB</p>
                                        </div>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => setExcelFile(null)}
                                            disabled={excelUploading}
                                        >
                                            <X className="h-4 w-4" />
                                        </Button>
                                    </div>

                                    {/* Progress Bar */}
                                    {excelUploading && (
                                        <div className="space-y-2">
                                            <div className="flex justify-between text-sm">
                                                <span className="text-slate-600">Uploading...</span>
                                                <span className="font-medium text-slate-900">{uploadProgress}%</span>
                                            </div>
                                            <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                                                <div 
                                                    className="h-full bg-blue-500 transition-all duration-300"
                                                    style={{ width: `${uploadProgress}%` }}
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {/* Results */}
                                    {uploadResults && (
                                        <div className={`p-4 rounded-xl ${uploadResults.success ? 'bg-green-50 border border-green-200' : 'bg-yellow-50 border border-yellow-200'}`}>
                                            <h4 className="font-semibold mb-2">
                                                {uploadResults.success ? 'Upload Complete!' : 'Upload Completed with Errors'}
                                            </h4>
                                            <div className="space-y-1 text-sm">
                                                <p className="text-slate-700">
                                                    <span className="font-medium">Total rows:</span> {uploadResults.totalRows}
                                                </p>
                                                <p className="text-green-700">
                                                    <span className="font-medium">Created:</span> {uploadResults.created} questions
                                                </p>
                                                {uploadResults.failed > 0 && (
                                                    <p className="text-red-700">
                                                        <span className="font-medium">Failed:</span> {uploadResults.failed} questions
                                                    </p>
                                                )}
                                            </div>
                                            {uploadResults.errors && uploadResults.errors.length > 0 && (
                                                <div className="mt-3">
                                                    <p className="text-xs font-semibold text-slate-700 mb-1">Errors:</p>
                                                    <div className="max-h-32 overflow-y-auto text-xs space-y-1">
                                                        {uploadResults.errors.slice(0, 5).map((error: string, idx: number) => (
                                                            <p key={idx} className="text-red-600">{error}</p>
                                                        ))}
                                                        {uploadResults.errors.length > 5 && (
                                                            <p className="text-slate-500">
                                                                ...and {uploadResults.errors.length - 5} more errors
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    <div className="flex gap-2">
                                        <Button
                                            onClick={handleExcelUpload}
                                            disabled={excelUploading}
                                            className="flex-1"
                                        >
                                            {excelUploading ? (
                                                <>
                                                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                                    Uploading...
                                                </>
                                            ) : (
                                                <>
                                                    <Upload className="h-4 w-4 mr-2" />
                                                    Upload Questions
                                                </>
                                            )}
                                        </Button>
                                        <Button
                                            variant="outline"
                                            onClick={() => setExcelFile(null)}
                                            disabled={excelUploading}
                                        >
                                            Change File
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Quick Actions */}
            <div className="flex gap-2">
                <Button
                    variant="outline"
                    onClick={() => window.location.href = "/teacher/exams"}
                >
                    <ArrowLeft className="h-4 w-4 mr-2" />
                    Manage Exams
                </Button>
                <Button
                    variant="outline"
                    onClick={() => window.location.href = "/teacher/questions"}
                    disabled={stats.total_exams === 0}
                    className={stats.total_exams === 0 ? "opacity-50 cursor-not-allowed" : ""}
                >
                    <Settings className="h-4 w-4 mr-2" />
                    Manage Questions
                    {stats.total_exams === 0 && (
                        <span className="ml-2 text-xs text-red-500">(Create exam first)</span>
                    )}
                </Button>
            </div>
        </div>
    );
}
