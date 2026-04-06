"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
    CheckCircle,
    AlertCircle,
    FileQuestion,
} from "lucide-react";
import { teacherApi, categoryApi, questionApi, topicApi } from "@/lib/api";

interface ExamFormData {
    exam_title: string;
    description?: string;
    category_id: number;
    password?: string;
    total_time: number;
}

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
    const [showExamForm, setShowExamForm] = useState(false);
    const [showQuestionForm, setShowQuestionForm] = useState(false);
    const [categories, setCategories] = useState<any[]>([]);
    const [examForm, setExamForm] = useState<ExamFormData>({
        exam_title: "",
        description: "",
        category_id: 0,
        password: "",
        total_time: 60,
    });
    const [questionForm, setQuestionForm] = useState<QuestionFormData>({
        question_text: "",
        question_type: "multiple_choice",
        exam_id: 0,
        topic_id: 0,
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
                exams = Array.isArray((examsRes as any)?.data) ? (examsRes as any).data : (Array.isArray(examsRes) ? examsRes : []);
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
            const res = await teacherApi.getCategories();
            const allCategories = Array.isArray(res.categories) ? res.categories : (Array.isArray(res) ? res : []);
            // Filter for Real Exam category only (same as admin logic)
            const realExamCategories = allCategories.filter((c: any) => {
                const name = c.name || c.category_name || "";
                return name.toLowerCase() === "real exam";
            });
            setCategories(realExamCategories);
        } catch (error) {
            console.error("Failed to fetch categories:", error);
            toast.error("Failed to load categories");
        }
    };

    const handleExamSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!examForm.exam_title || !examForm.category_id || !examForm.total_time) {
            toast.error("Please fill in all required fields");
            return;
        }

        if (examForm.total_time < 1) {
            toast.error("Total time must be at least 1 minute");
            return;
        }

        // Verify that selected category is Real Exam (same as admin logic)
        const selectedCategory = categories.find((c: any) => c.id === examForm.category_id);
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
                category_id: examForm.category_id,
                password: examForm.password || undefined,
                total_time: examForm.total_time,
                // Teacher create-exam endpoint validates this field as required
                questions: [],
            };

            const res = await teacherApi.createExam(examData);
            toast.success("Exam created successfully!");
            setExamForm({
                exam_title: "",
                description: "",
                category_id: 0,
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

        if (!questionForm.question_text || !questionForm.exam_id) {
            toast.error("Please fill in all required fields");
            return;
        }

        if (!questionForm.topic_id) {
            toast.error("Please select a topic for this question");
            return;
        }

        if (!questionForm.answer?.trim()) {
            toast.error("Please provide an answer for this question");
            return;
        }

        if (questionForm.points <= 0) {
            toast.error("Points must be at least 1");
            return;
        }

        try {
            setLoading(true);
            const questionData = {
                question_text: questionForm.question_text,
                question_type: questionForm.question_type,
                topic_id: questionForm.topic_id,
                explanation: questionForm.explanation,
                answer: questionForm.answer,
                points: questionForm.points,
            };

            // Use teacher-specific endpoint to add questions to exam
            const payload = { questions: [questionData] };
            const res = await teacherApi.addQuestionsToExam(questionForm.exam_id, payload);
            toast.success("Question created successfully!");
            setQuestionForm({
                question_text: "",
                question_type: "multiple_choice",
                exam_id: 0,
                topic_id: 0,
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
                        onClick={() => setShowExamForm(true)}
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
                                <div key={exam.id} className="flex items-center justify-between p-3 border-b border-slate-100">
                                    <div>
                                        <h4 className="font-semibold text-slate-900">{exam.exam_title}</h4>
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
                                onClick={() => setShowExamForm(true)}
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
                                        <Label htmlFor="category">Category *</Label>
                                        <select
                                            id="category"
                                            className="w-full p-2 border rounded-md"
                                            value={examForm.category_id}
                                            onChange={(e) => setExamForm({ ...examForm, category_id: parseInt(e.target.value) })}
                                            required
                                        >
                                            <option value="">Select a category</option>
                                            {categories.map((cat: any) => (
                                                <option key={cat.id} value={cat.id}>
                                                    {cat.name || cat.category_name}
                                                </option>
                                            ))}
                                        </select>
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
                                        <select
                                            id="topic_id"
                                            className="w-full p-2 border rounded-md"
                                            value={questionForm.topic_id}
                                            onChange={(e) => setQuestionForm({ ...questionForm, topic_id: parseInt(e.target.value) })}
                                        >
                                            <option value="">Select a topic</option>
                                            {topics.map((topic: any) => (
                                                <option key={topic.id} value={topic.id}>
                                                    {topic.topic_name}
                                                </option>
                                            ))}
                                        </select>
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
