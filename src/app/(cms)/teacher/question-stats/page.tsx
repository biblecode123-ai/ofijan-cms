"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
    FileQuestion,
    Search,
    Loader2,
    TrendingUp,
    TrendingDown,
    BarChart,
    Filter,
    ChevronDown,
    ChevronUp,
    Users,
    CheckCircle,
    XCircle,
    Clock,
    Brain,
} from "lucide-react";
import { teacherApi, questionApi, examApi, type Question, type Exam } from "@/lib/api";

// Types
interface QuestionAnalytics {
    id: number;
    question_text: string;
    question_type: string;
    difficulty: string;
    topic: string;
    total_attempts: number;
    correct_attempts: number;
    incorrect_attempts: number;
    success_rate: number;
    avg_time_taken: number;
    difficulty_score: number;
}

interface ExamAnalytics {
    id: number;
    exam_title: string;
    total_students_attempted: number;
    total_questions: number;
    questions: QuestionAnalytics[];
    exam_success_rate: number;
    avg_completion_time: number;
    created_at: string;
}

export default function TeacherQuestionStatsPage() {
    const [loading, setLoading] = useState(true);
    const [exams, setExams] = useState<ExamAnalytics[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [filterDifficulty, setFilterDifficulty] = useState<string>("all");
    const [filterTopic, setFilterTopic] = useState<string>("all");
    const [expandedExams, setExpandedExams] = useState<Set<number>>(new Set());

    useEffect(() => {
        async function fetchQuestionStats() {
            try {
                setLoading(true);

                // Fetch teacher's exams
                const examsData = await teacherApi.getExams();
                const teacherExams = Array.isArray((examsData as any)?.data) ? (examsData as any).data : (Array.isArray(examsData) ? examsData : []);

                // Process each exam with its questions
                const examAnalytics: ExamAnalytics[] = [];

                for (const exam of teacherExams) {
                    try {
                        // Fetch questions for this exam
                        const examQuestionsData = await examApi.getQuestions(exam.id);
                        const examQuestions = Array.isArray((examQuestionsData as any)?.data) ? (examQuestionsData as any).data : (Array.isArray(examQuestionsData) ? examQuestionsData : []);

                        // Calculate analytics for each question
                        const questionAnalytics: QuestionAnalytics[] = examQuestions.map((q: any) => {
                            const totalAttempts = q.student_attempts || 0;
                            const correctAttempts = q.correct_attempts || 0;
                            const incorrectAttempts = totalAttempts - correctAttempts;
                            const successRate = totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : 0;

                            // Calculate difficulty based on success rate
                            let difficulty = "Medium";
                            let difficultyScore = 50;
                            
                            if (successRate >= 80) {
                                difficulty = "Easy";
                                difficultyScore = 20;
                            } else if (successRate >= 60) {
                                difficulty = "Medium";
                                difficultyScore = 50;
                            } else if (successRate >= 40) {
                                difficulty = "Hard";
                                difficultyScore = 70;
                            } else {
                                difficulty = "Very Hard";
                                difficultyScore = 90;
                            }

                            return {
                                id: q.id,
                                question_text: q.question_text,
                                question_type: q.question_type,
                                difficulty,
                                topic: q.topic?.topic_name || q.topic_name || "Unknown Topic",
                                total_attempts: totalAttempts,
                                correct_attempts: correctAttempts,
                                incorrect_attempts: incorrectAttempts,
                                success_rate: successRate,
                                avg_time_taken: q.avg_time_taken || 0,
                                difficulty_score: difficultyScore,
                            };
                        });

                        // Calculate exam-level analytics
                        const totalStudentsAttempted = exam.total_students || 0;
                        const totalQuestionsCount = examQuestions.length;
                        const examSuccessRate = questionAnalytics.length > 0 
                            ? Math.round(questionAnalytics.reduce((sum, q) => sum + q.success_rate, 0) / questionAnalytics.length)
                            : 0;
                        const avgCompletionTime = exam.avg_completion_time || 0;

                        examAnalytics.push({
                            id: exam.id,
                            exam_title: exam.exam_title,
                            total_students_attempted: totalStudentsAttempted,
                            total_questions: totalQuestionsCount,
                            questions: questionAnalytics,
                            exam_success_rate: examSuccessRate,
                            avg_completion_time: avgCompletionTime,
                            created_at: exam.created_at,
                        });
                    } catch (questionError) {
                        console.error(`Failed to fetch questions for exam ${exam.id}:`, questionError);
                        // Add exam without questions
                        examAnalytics.push({
                            id: exam.id,
                            exam_title: exam.exam_title,
                            total_students_attempted: exam.total_students || 0,
                            total_questions: 0,
                            questions: [],
                            exam_success_rate: 0,
                            avg_completion_time: 0,
                            created_at: exam.created_at,
                        });
                    }
                }

                setExams(examAnalytics);
            } catch (err) {
                console.error("Failed to fetch question stats:", err);
            } finally {
                setLoading(false);
            }
        }

        fetchQuestionStats();
    }, []);

    const toggleExamExpansion = (examId: number) => {
        const newExpanded = new Set(expandedExams);
        if (newExpanded.has(examId)) {
            newExpanded.delete(examId);
        } else {
            newExpanded.add(examId);
        }
        setExpandedExams(newExpanded);
    };

    const getDifficultyBadge = (difficulty: string) => {
        switch (difficulty.toLowerCase()) {
            case "easy":
                return <Badge className="bg-green-100 text-green-700">Easy</Badge>;
            case "medium":
                return <Badge className="bg-yellow-100 text-yellow-700">Medium</Badge>;
            case "hard":
                return <Badge className="bg-orange-100 text-orange-700">Hard</Badge>;
            case "very hard":
                return <Badge className="bg-red-100 text-red-700">Very Hard</Badge>;
            default:
                return <Badge variant="outline" className="capitalize">{difficulty}</Badge>;
        }
    };

    const getSuccessRateColor = (rate: number) => {
        if (rate >= 80) return "text-green-600";
        if (rate >= 60) return "text-yellow-600";
        return "text-red-600";
    };

    const formatTime = (seconds: number) => {
        if (seconds < 60) return `${seconds}s`;
        const minutes = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${minutes}m ${secs}s`;
    };

    const getDifficultyIcon = (difficulty: string) => {
        switch (difficulty.toLowerCase()) {
            case "easy":
                return <Brain className="h-4 w-4 text-green-500" />;
            case "medium":
                return <Brain className="h-4 w-4 text-yellow-500" />;
            case "hard":
                return <Brain className="h-4 w-4 text-orange-500" />;
            case "very hard":
                return <Brain className="h-4 w-4 text-red-500" />;
            default:
                return <Brain className="h-4 w-4 text-gray-500" />;
        }
    };

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center bg-[#F8FAFC]">
                <div className="flex flex-col items-center gap-3">
                    <Loader2 className="h-10 w-10 animate-spin text-[#4F46E5]" />
                    <p className="text-sm font-medium text-slate-500">Loading question statistics...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6 p-4 md:p-6 lg:p-8 animate-in fade-in duration-500">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900">Question Statistics</h1>
                    <p className="text-slate-500 mt-1">Analyze exam performance and question difficulty</p>
                </div>
            </div>

            {/* Filters */}
            <Card className="border-0 shadow-sm rounded-2xl">
                <CardContent className="p-4">
                    <div className="flex flex-col md:flex-row gap-4">
                        <div className="flex-1">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
                                <Input
                                    placeholder="Search exams or questions..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="pl-10 rounded-xl"
                                />
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <select
                                value={filterDifficulty}
                                onChange={(e) => setFilterDifficulty(e.target.value)}
                                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
                            >
                                <option value="all">All Difficulty</option>
                                <option value="easy">Easy</option>
                                <option value="medium">Medium</option>
                                <option value="hard">Hard</option>
                                <option value="very hard">Very Hard</option>
                            </select>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Exams List */}
            <div className="space-y-4">
                {exams.length > 0 ? (
                    exams
                        .filter(exam => 
                            exam.exam_title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            exam.questions.some(q => q.question_text.toLowerCase().includes(searchQuery.toLowerCase()))
                        )
                        .map((exam) => (
                            <Card key={exam.id} className="border-0 shadow-sm rounded-2xl overflow-hidden">
                                <CardHeader className="bg-gradient-to-r from-slate-50 to-blue-50">
                                    <div className="flex items-center justify-between">
                                        <div className="flex-1">
                                            <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
                                                <BarChart className="h-5 w-5 text-blue-500" />
                                                {exam.exam_title}
                                            </CardTitle>
                                            <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-slate-600">
                                                <div className="flex items-center gap-1">
                                                    <Users className="h-4 w-4" />
                                                    <span>{exam.total_students_attempted} students</span>
                                                </div>
                                                <div className="flex items-center gap-1">
                                                    <FileQuestion className="h-4 w-4" />
                                                    <span>{exam.total_questions} questions</span>
                                                </div>
                                                <div className="flex items-center gap-1">
                                                    <TrendingUp className="h-4 w-4" />
                                                    <span className={getSuccessRateColor(exam.exam_success_rate)}>
                                                        {exam.exam_success_rate}% success rate
                                                    </span>
                                                </div>
                                                {exam.avg_completion_time > 0 && (
                                                    <div className="flex items-center gap-1">
                                                        <Clock className="h-4 w-4" />
                                                        <span>{formatTime(exam.avg_completion_time)} avg time</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => toggleExamExpansion(exam.id)}
                                            className="flex items-center gap-2"
                                        >
                                            {expandedExams.has(exam.id) ? (
                                                <ChevronUp className="h-4 w-4" />
                                            ) : (
                                                <ChevronDown className="h-4 w-4" />
                                            )}
                                            {expandedExams.has(exam.id) ? "Hide" : "Show"} Questions
                                        </Button>
                                    </div>
                                </CardHeader>

                                {/* Questions Section */}
                                {expandedExams.has(exam.id) && (
                                    <CardContent className="p-0">
                                        {exam.questions.length > 0 ? (
                                            <div className="divide-y divide-slate-100">
                                                {exam.questions
                                                    .filter(question => 
                                                        question.question_text.toLowerCase().includes(searchQuery.toLowerCase()) &&
                                                        (filterDifficulty === "all" || question.difficulty === filterDifficulty)
                                                    )
                                                    .map((question) => (
                                                        <div key={question.id} className="p-6 hover:bg-slate-50/50 transition-colors">
                                                            <div className="flex items-start justify-between mb-4">
                                                                <div className="flex-1">
                                                                    <div className="flex items-center gap-2 mb-2">
                                                                        {getDifficultyIcon(question.difficulty)}
                                                                        <h4 className="font-semibold text-slate-900">
                                                                            Question {question.id}
                                                                        </h4>
                                                                        <Badge variant="outline" className="capitalize">
                                                                            {question.question_type}
                                                                        </Badge>
                                                                        {getDifficultyBadge(question.difficulty)}
                                                                    </div>
                                                                    <p className="text-slate-700 mb-2 line-clamp-3">
                                                                        {question.question_text}
                                                                    </p>
                                                                    <div className="flex items-center gap-2 text-sm text-slate-500">
                                                                        <span>Topic: {typeof question.topic === 'object' ? (question.topic as any)?.topic_name || (question.topic as any)?.name || 'Topic' : question.topic}</span>
                                                                        <span>•</span>
                                                                        <span>Difficulty Score: {question.difficulty_score}/100</span>
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            {/* Performance Metrics */}
                                                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mt-4">
                                                                <div className="bg-blue-50 rounded-lg p-3">
                                                                    <div className="flex items-center gap-2 text-blue-700">
                                                                        <Users className="h-4 w-4" />
                                                                        <span className="text-sm font-medium">Total Attempts</span>
                                                                    </div>
                                                                    <div className="text-2xl font-bold text-blue-900 mt-1">
                                                                        {question.total_attempts}
                                                                    </div>
                                                                </div>

                                                                <div className="bg-green-50 rounded-lg p-3">
                                                                    <div className="flex items-center gap-2 text-green-700">
                                                                        <CheckCircle className="h-4 w-4" />
                                                                        <span className="text-sm font-medium">Correct</span>
                                                                    </div>
                                                                    <div className="text-2xl font-bold text-green-900 mt-1">
                                                                        {question.correct_attempts}
                                                                    </div>
                                                                    <div className="text-xs text-green-600 mt-1">
                                                                        {question.total_attempts > 0 
                                                                            ? Math.round((question.correct_attempts / question.total_attempts) * 100) 
                                                                            : 0}%
                                                                    </div>
                                                                </div>

                                                                <div className="bg-red-50 rounded-lg p-3">
                                                                    <div className="flex items-center gap-2 text-red-700">
                                                                        <XCircle className="h-4 w-4" />
                                                                        <span className="text-sm font-medium">Incorrect</span>
                                                                    </div>
                                                                    <div className="text-2xl font-bold text-red-900 mt-1">
                                                                        {question.incorrect_attempts}
                                                                    </div>
                                                                    <div className="text-xs text-red-600 mt-1">
                                                                        {question.total_attempts > 0 
                                                                            ? Math.round((question.incorrect_attempts / question.total_attempts) * 100) 
                                                                            : 0}%
                                                                    </div>
                                                                </div>

                                                                <div className="bg-purple-50 rounded-lg p-3">
                                                                    <div className="flex items-center gap-2 text-purple-700">
                                                                        <TrendingUp className="h-4 w-4" />
                                                                        <span className="text-sm font-medium">Success Rate</span>
                                                                    </div>
                                                                    <div className={`text-2xl font-bold mt-1 ${getSuccessRateColor(question.success_rate)}`}>
                                                                        {question.success_rate}%
                                                                    </div>
                                                                    {question.avg_time_taken > 0 && (
                                                                        <div className="text-xs text-purple-600 mt-1">
                                            Avg: {formatTime(question.avg_time_taken)}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="flex flex-col items-center justify-center py-12 text-slate-400">
                                            <FileQuestion className="h-12 w-12 opacity-20 mb-4" />
                                            <p className="text-sm font-medium">No questions found</p>
                                            <p className="text-xs mt-1">
                                                {searchQuery || filterDifficulty !== "all" 
                                                    ? "Try adjusting your search or filters."
                                                    : "This exam doesn't have any questions yet."}
                                            </p>
                                        </div>
                                    )}
                                </CardContent>
                                )}
                            </Card>
                        ))
                ) : (
                    <div className="flex flex-col items-center justify-center py-12 text-slate-400">
                        <BarChart className="h-12 w-12 opacity-20 mb-4" />
                        <p className="text-sm font-medium">No exams found</p>
                        <p className="text-xs mt-1">
                            {searchQuery ? "Try adjusting your search." : "Create exams to see question statistics here."}
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}
