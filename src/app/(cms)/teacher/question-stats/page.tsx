"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    FileQuestion,
    Loader2,
    BarChart,
    FileText,
} from "lucide-react";
import { teacherApi } from "@/lib/api";

interface ExamOption {
    id: number;
    exam_title: string;
}

export default function TeacherQuestionStatsPage() {
    const [loading, setLoading] = useState(true);
    const [exams, setExams] = useState<ExamOption[]>([]);
    const [selectedExamId, setSelectedExamId] = useState<number | null>(null);
    const [examStats, setExamStats] = useState<any>(null);
    const [loadingStats, setLoadingStats] = useState(false);
    const [difficultyOverview, setDifficultyOverview] = useState<any>(null);

    useEffect(() => {
        async function fetchData() {
            try {
                setLoading(true);
                const [examsRes, diffRes] = await Promise.allSettled([
                    teacherApi.getExams(1, 50),
                    teacherApi.getDifficultyOverview(),
                ]);

                if (examsRes.status === "fulfilled") {
                    const list = examsRes.value.data ?? examsRes.value ?? [];
                    setExams(Array.isArray(list) ? list.map((e: any) => ({
                        id: e.id,
                        exam_title: e.exam_title,
                    })) : []);
                }

                if (diffRes.status === "fulfilled") {
                    setDifficultyOverview(diffRes.value);
                }
            } catch (err) {
                console.error("Failed to fetch data:", err);
            } finally {
                setLoading(false);
            }
        }
        fetchData();
    }, []);

    async function loadExamStats(examId: number) {
        try {
            setLoadingStats(true);
            setSelectedExamId(examId);
            const res = await teacherApi.getExamQuestionStats(examId);
            setExamStats(res);
        } catch (err) {
            console.error("Failed to fetch exam stats:", err);
            setExamStats(null);
        } finally {
            setLoadingStats(false);
        }
    }

    const getDifficultyColor = (label: string) => {
        switch (label) {
            case "very easy": return "bg-green-100 text-green-700";
            case "easy": return "bg-lime-100 text-lime-700";
            case "medium": return "bg-yellow-100 text-yellow-700";
            case "difficult": return "bg-orange-100 text-orange-700";
            case "very difficult": return "bg-red-100 text-red-700";
            default: return "bg-gray-100 text-gray-700";
        }
    };

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center bg-[#F8FAFC]">
                <div className="flex flex-col items-center gap-3">
                    <Loader2 className="h-10 w-10 animate-spin text-[#4F46E5]" />
                    <p className="text-sm font-medium text-slate-500">Loading statistics...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6 p-4 md:p-6 lg:p-8 animate-in fade-in duration-500">
            {/* Header */}
            <div>
                <h1 className="text-3xl font-bold text-slate-900">Question Statistics</h1>
                <p className="text-slate-500 mt-1">Analyze question difficulty and student performance</p>
            </div>

            {/* Difficulty Overview */}
            {difficultyOverview && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                    <Card className="border-0 shadow-sm rounded-2xl">
                        <CardContent className="p-4 text-center">
                            <p className="text-sm text-slate-500">Total Questions</p>
                            <p className="text-2xl font-bold text-slate-900">{difficultyOverview.total_questions ?? 0}</p>
                        </CardContent>
                    </Card>
                    <Card className="border-0 shadow-sm rounded-2xl">
                        <CardContent className="p-4 text-center">
                            <p className="text-sm text-green-600">Easy</p>
                            <p className="text-2xl font-bold text-green-700">
                                {(difficultyOverview.easy ?? []).length}
                            </p>
                        </CardContent>
                    </Card>
                    <Card className="border-0 shadow-sm rounded-2xl">
                        <CardContent className="p-4 text-center">
                            <p className="text-sm text-yellow-600">Medium</p>
                            <p className="text-2xl font-bold text-yellow-700">
                                {(difficultyOverview.medium ?? []).length}
                            </p>
                        </CardContent>
                    </Card>
                    <Card className="border-0 shadow-sm rounded-2xl">
                        <CardContent className="p-4 text-center">
                            <p className="text-sm text-orange-600">Difficult</p>
                            <p className="text-2xl font-bold text-orange-700">
                                {(difficultyOverview.difficult ?? []).length}
                            </p>
                        </CardContent>
                    </Card>
                    <Card className="border-0 shadow-sm rounded-2xl">
                        <CardContent className="p-4 text-center">
                            <p className="text-sm text-red-600">Very Difficult</p>
                            <p className="text-2xl font-bold text-red-700">
                                {(difficultyOverview.very_difficult ?? []).length}
                            </p>
                        </CardContent>
                    </Card>
                </div>
            )}

            {/* Exam Selector */}
            <Card className="border-0 shadow-sm rounded-2xl">
                <CardHeader>
                    <CardTitle className="text-lg font-bold text-slate-900">Select an Exam</CardTitle>
                </CardHeader>
                <CardContent>
                    {exams.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                            {exams.map((exam) => (
                                <Button
                                    key={exam.id}
                                    variant={selectedExamId === exam.id ? "default" : "outline"}
                                    className="rounded-xl justify-start h-auto py-3 px-4"
                                    onClick={() => loadExamStats(exam.id)}
                                >
                                    <div className="text-left">
                                        <p className="font-semibold">{exam.exam_title}</p>
                                    </div>
                                </Button>
                            ))}
                        </div>
                    ) : (
                        <p className="text-slate-400 text-sm">No exams found.</p>
                    )}
                </CardContent>
            </Card>

            {/* Exam Stats */}
            {loadingStats && (
                <div className="flex justify-center py-8">
                    <Loader2 className="h-8 w-8 animate-spin text-[#4F46E5]" />
                </div>
            )}

            {examStats && !loadingStats && (
                <>
                    {/* Summary */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-5">
                        <Card className="border-0 shadow-sm rounded-2xl">
                            <CardContent className="p-4 text-center">
                                <p className="text-sm text-slate-500">Total</p>
                                <p className="text-2xl font-bold">{examStats.summary?.total_questions ?? 0}</p>
                            </CardContent>
                        </Card>
                        <Card className="border-0 shadow-sm rounded-2xl">
                            <CardContent className="p-4 text-center">
                                <p className="text-sm text-green-600">Easy</p>
                                <p className="text-2xl font-bold text-green-700">{examStats.summary?.easy ?? 0}</p>
                            </CardContent>
                        </Card>
                        <Card className="border-0 shadow-sm rounded-2xl">
                            <CardContent className="p-4 text-center">
                                <p className="text-sm text-yellow-600">Medium</p>
                                <p className="text-2xl font-bold text-yellow-700">{examStats.summary?.medium ?? 0}</p>
                            </CardContent>
                        </Card>
                        <Card className="border-0 shadow-sm rounded-2xl">
                            <CardContent className="p-4 text-center">
                                <p className="text-sm text-orange-600">Difficult</p>
                                <p className="text-2xl font-bold text-orange-700">{examStats.summary?.difficult ?? 0}</p>
                            </CardContent>
                        </Card>
                        <Card className="border-0 shadow-sm rounded-2xl">
                            <CardContent className="p-4 text-center">
                                <p className="text-sm text-red-600">Very Difficult</p>
                                <p className="text-2xl font-bold text-red-700">{examStats.summary?.very_difficult ?? 0}</p>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Question Table */}
                    <Card className="border-0 shadow-sm rounded-2xl overflow-hidden">
                        <CardHeader className="bg-white border-b border-slate-50">
                            <CardTitle className="text-lg font-bold text-slate-900">
                                {examStats.exam?.exam_title ?? "Question Statistics"}
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-0">
                            {examStats.questions?.length > 0 ? (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead>
                                            <tr className="bg-slate-50/50 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                                                <th className="py-4 px-6 text-left">Question</th>
                                                <th className="py-4 px-6 text-left">Topic</th>
                                                <th className="py-4 px-6 text-right">Attempts</th>
                                                <th className="py-4 px-6 text-right">Correct</th>
                                                <th className="py-4 px-6 text-right">Wrong</th>
                                                <th className="py-4 px-6 text-right">Correct %</th>
                                                <th className="py-4 px-6 text-left">Difficulty</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {examStats.questions.map((q: any) => (
                                                <tr key={q.question_id} className="hover:bg-slate-50/50 transition-colors">
                                                    <td className="py-4 px-6 max-w-xs">
                                                        <p className="font-medium text-slate-900 truncate" title={q.question_text}>
                                                            {q.question_text}
                                                        </p>
                                                    </td>
                                                    <td className="py-4 px-6 text-slate-500">{q.topic}</td>
                                                    <td className="py-4 px-6 text-right text-slate-500">{q.total_attempts}</td>
                                                    <td className="py-4 px-6 text-right text-green-600 font-medium">{q.correct_answers}</td>
                                                    <td className="py-4 px-6 text-right text-red-600 font-medium">{q.wrong_answers}</td>
                                                    <td className="py-4 px-6 text-right font-medium">{q.correct_percentage}%</td>
                                                    <td className="py-4 px-6">
                                                        <Badge className={getDifficultyColor(q.difficulty_label)}>
                                                            {q.difficulty_label}
                                                        </Badge>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <div className="flex flex-col h-48 items-center justify-center text-slate-400 gap-2">
                                    <FileQuestion className="h-8 w-8 opacity-20" />
                                    <p className="text-sm font-medium">No statistics available yet.</p>
                                    <p className="text-xs">Statistics will appear once students start taking this exam.</p>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </>
            )}
        </div>
    );
}
