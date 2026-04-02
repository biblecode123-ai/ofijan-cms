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
} from "lucide-react";

// Types
interface QuestionStat {
    id: number;
    question_text: string;
    exam_title: string;
    topic: string;
    difficulty: string;
    total_attempts: number;
    correct_attempts: number;
    incorrect_attempts: number;
    success_rate: number;
    avg_time_taken: number;
}

interface TopicStats {
    topic: string;
    total_questions: number;
    avg_success_rate: number;
    total_attempts: number;
}

export default function TeacherQuestionStatsPage() {
    const [loading, setLoading] = useState(true);
    const [questionStats, setQuestionStats] = useState<QuestionStat[]>([]);
    const [topicStats, setTopicStats] = useState<TopicStats[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [filterDifficulty, setFilterDifficulty] = useState<string>("all");
    const [filterTopic, setFilterTopic] = useState<string>("all");

    useEffect(() => {
        async function fetchQuestionStats() {
            try {
                setLoading(true);
                // Simulate API call - replace with actual API calls
                await new Promise((resolve) => setTimeout(resolve, 1000));

                // Mock data for demonstration
                setQuestionStats([
                    {
                        id: 1,
                        question_text: "What is the derivative of x^2?",
                        exam_title: "Mathematics Final Exam",
                        topic: "Calculus",
                        difficulty: "easy",
                        total_attempts: 45,
                        correct_attempts: 38,
                        incorrect_attempts: 7,
                        success_rate: 84.4,
                        avg_time_taken: 45,
                    },
                    {
                        id: 2,
                        question_text: "Solve the integral of 2x dx",
                        exam_title: "Mathematics Final Exam",
                        topic: "Calculus",
                        difficulty: "medium",
                        total_attempts: 45,
                        correct_attempts: 32,
                        incorrect_attempts: 13,
                        success_rate: 71.1,
                        avg_time_taken: 120,
                    },
                    {
                        id: 3,
                        question_text: "What is Newton's second law of motion?",
                        exam_title: "Physics Midterm",
                        topic: "Mechanics",
                        difficulty: "easy",
                        total_attempts: 38,
                        correct_attempts: 35,
                        incorrect_attempts: 3,
                        success_rate: 92.1,
                        avg_time_taken: 30,
                    },
                    {
                        id: 4,
                        question_text: "Calculate the force required to accelerate a 5kg object at 2m/s^2",
                        exam_title: "Physics Midterm",
                        topic: "Mechanics",
                        difficulty: "medium",
                        total_attempts: 38,
                        correct_attempts: 28,
                        incorrect_attempts: 10,
                        success_rate: 73.7,
                        avg_time_taken: 90,
                    },
                    {
                        id: 5,
                        question_text: "What is the chemical formula for water?",
                        exam_title: "Chemistry Quiz",
                        topic: "Chemistry",
                        difficulty: "easy",
                        total_attempts: 52,
                        correct_attempts: 50,
                        incorrect_attempts: 2,
                        success_rate: 96.2,
                        avg_time_taken: 15,
                    },
                    {
                        id: 6,
                        question_text: "Balance the equation: H2 + O2 -> H2O",
                        exam_title: "Chemistry Quiz",
                        topic: "Chemistry",
                        difficulty: "hard",
                        total_attempts: 52,
                        correct_attempts: 35,
                        incorrect_attempts: 17,
                        success_rate: 67.3,
                        avg_time_taken: 180,
                    },
                ]);

                setTopicStats([
                    {
                        topic: "Calculus",
                        total_questions: 15,
                        avg_success_rate: 77.8,
                        total_attempts: 90,
                    },
                    {
                        topic: "Mechanics",
                        total_questions: 12,
                        avg_success_rate: 82.9,
                        total_attempts: 76,
                    },
                    {
                        topic: "Chemistry",
                        total_questions: 20,
                        avg_success_rate: 81.8,
                        total_attempts: 104,
                    },
                ]);
            } catch (err) {
                console.error("Failed to fetch question stats:", err);
            } finally {
                setLoading(false);
            }
        }

        fetchQuestionStats();
    }, []);

    const filteredQuestions = questionStats.filter((question) => {
        const matchesSearch = question.question_text.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesDifficulty = filterDifficulty === "all" || question.difficulty === filterDifficulty;
        const matchesTopic = filterTopic === "all" || question.topic === filterTopic;
        return matchesSearch && matchesDifficulty && matchesTopic;
    });

    const getDifficultyBadge = (difficulty: string) => {
        switch (difficulty.toLowerCase()) {
            case "easy":
                return <Badge className="bg-green-100 text-green-700">Easy</Badge>;
            case "medium":
                return <Badge className="bg-yellow-100 text-yellow-700">Medium</Badge>;
            case "hard":
                return <Badge className="bg-red-100 text-red-700">Hard</Badge>;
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

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center bg-[#F8FAFC]">
                <div className="flex flex-col items-center gap-3">
                    <Loader2 className="h-10 w-10 animate-spin text-[#4F46E5]" />
                    <p className="text-sm font-medium text-slate-500">Loading question stats...</p>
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
                    <p className="text-slate-500 mt-1">Analyze question performance and difficulty</p>
                </div>
            </div>

            {/* Topic Stats Cards */}
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {topicStats.map((stat, index) => (
                    <Card key={index} className="border-0 shadow-sm rounded-2xl overflow-hidden">
                        <CardContent className="p-6">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="font-semibold text-slate-900">{stat.topic}</h3>
                                <Badge className="bg-blue-100 text-blue-700">
                                    {stat.total_questions} questions
                                </Badge>
                            </div>
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-sm text-slate-500">Avg Success Rate</span>
                                    <span className={`font-semibold ${getSuccessRateColor(stat.avg_success_rate)}`}>
                                        {stat.avg_success_rate}%
                                    </span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-sm text-slate-500">Total Attempts</span>
                                    <span className="font-semibold text-slate-900">{stat.total_attempts}</span>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Filters */}
            <Card className="border-0 shadow-sm rounded-2xl">
                <CardContent className="p-4">
                    <div className="flex flex-col md:flex-row gap-4">
                        <div className="flex-1">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
                                <Input
                                    placeholder="Search questions..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="pl-10 rounded-xl"
                                />
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <select
                                value={filterTopic}
                                onChange={(e) => setFilterTopic(e.target.value)}
                                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
                            >
                                <option value="all">All Topics</option>
                                {topicStats.map((stat) => (
                                    <option key={stat.topic} value={stat.topic}>
                                        {stat.topic}
                                    </option>
                                ))}
                            </select>
                            <select
                                value={filterDifficulty}
                                onChange={(e) => setFilterDifficulty(e.target.value)}
                                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
                            >
                                <option value="all">All Difficulty</option>
                                <option value="easy">Easy</option>
                                <option value="medium">Medium</option>
                                <option value="hard">Hard</option>
                            </select>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Question Stats List */}
            <Card className="border-0 shadow-sm rounded-2xl overflow-hidden">
                <CardHeader className="bg-white border-b border-slate-50">
                    <CardTitle className="text-lg font-bold text-slate-900">
                        Questions ({filteredQuestions.length})
                    </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                    {filteredQuestions.length > 0 ? (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-slate-50/50 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                                        <th className="py-4 px-6 text-left">Question</th>
                                        <th className="py-4 px-6 text-left">Exam</th>
                                        <th className="py-4 px-6 text-left">Topic</th>
                                        <th className="py-4 px-6 text-left">Difficulty</th>
                                        <th className="py-4 px-6 text-right">Attempts</th>
                                        <th className="py-4 px-6 text-right">Success Rate</th>
                                        <th className="py-4 px-6 text-right">Avg Time</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredQuestions.map((question) => (
                                        <tr key={question.id} className="hover:bg-slate-50/50 transition-colors group">
                                            <td className="py-4 px-6">
                                                <span className="font-medium text-slate-900 group-hover:text-[#4F46E5] transition-colors line-clamp-2">
                                                    {question.question_text}
                                                </span>
                                            </td>
                                            <td className="py-4 px-6">
                                                <span className="text-slate-600">{question.exam_title}</span>
                                            </td>
                                            <td className="py-4 px-6">
                                                <Badge variant="outline">{question.topic}</Badge>
                                            </td>
                                            <td className="py-4 px-6">{getDifficultyBadge(question.difficulty)}</td>
                                            <td className="py-4 px-6 text-right text-slate-500 font-medium">
                                                {question.total_attempts}
                                            </td>
                                            <td className="py-4 px-6 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <span className={`font-semibold ${getSuccessRateColor(question.success_rate)}`}>
                                                        {question.success_rate}%
                                                    </span>
                                                    {question.success_rate >= 70 ? (
                                                        <TrendingUp className="h-4 w-4 text-green-500" />
                                                    ) : (
                                                        <TrendingDown className="h-4 w-4 text-red-500" />
                                                    )}
                                                </div>
                                            </td>
                                            <td className="py-4 px-6 text-right text-slate-500 font-medium">
                                                {formatTime(question.avg_time_taken)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="flex flex-col h-48 items-center justify-center text-slate-400 gap-2">
                            <div className="p-4 rounded-full bg-slate-50">
                                <FileQuestion className="h-6 w-6 opacity-20" />
                            </div>
                            <p className="text-sm font-medium">No questions found.</p>
                            <p className="text-xs">
                                {searchQuery || filterDifficulty !== "all" || filterTopic !== "all"
                                    ? "Try adjusting your search or filters."
                                    : "Question statistics will appear here once students attempt exams."}
                            </p>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
