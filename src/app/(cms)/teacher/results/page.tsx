"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
    BarChart,
    Search,
    Loader2,
    Eye,
    TrendingUp,
    TrendingDown,
    CheckCircle,
    Clock,
    FileText,
    Download,
} from "lucide-react";
import { teacherApi } from "@/lib/api";

interface ExamOption {
    id: number;
    exam_title: string;
    total_time: number;
}

export default function TeacherResultsPage() {
    const [loading, setLoading] = useState(true);
    const [exams, setExams] = useState<ExamOption[]>([]);
    const [selectedExamId, setSelectedExamId] = useState<number | null>(null);
    const [examResults, setExamResults] = useState<any>(null);
    const [loadingResults, setLoadingResults] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");

    useEffect(() => {
        async function fetchExams() {
            try {
                setLoading(true);
                const res = await teacherApi.getExams(1, 50);
                const list = res.data ?? res ?? [];
                const examList = Array.isArray(list) 
                    ? list
                        .filter((e: any) => (e.category?.name?.toLowerCase() || '') === 'real exam')
                        .map((e: any) => ({
                            id: e.id,
                            exam_title: e.exam_title,
                            total_time: e.total_time,
                        })) 
                    : [];
                setExams(examList);
            } catch (err) {
                console.error("Failed to fetch exams:", err);
            } finally {
                setLoading(false);
            }
        }
        fetchExams();
    }, []);

    async function loadExamResults(examId: number) {
        try {
            setLoadingResults(true);
            setSelectedExamId(examId);
            const res = await teacherApi.getExamResults(examId);
            setExamResults(res);
        } catch (err) {
            console.error("Failed to fetch results:", err);
            setExamResults(null);
        } finally {
            setLoadingResults(false);
        }
    }

    const formatDate = (d?: string) => {
        if (!d) return "-";
        try { return new Date(d).toLocaleDateString(); } catch { return "-"; }
    };

    const formatTime = (seconds?: number) => {
        if (!seconds) return "-";
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}m ${secs}s`;
    };

    const filteredResults = React.useMemo(() => {
        if (!examResults?.results) return [];
        return examResults.results.filter((r: any) =>
            r.student_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            r.rank?.toString().includes(searchQuery)
        );
    }, [examResults, searchQuery]);

    const downloadCSV = () => {
        if (!filteredResults.length) return;

        const headers = ["Rank", "Student Name", "Student Email", "Score (%)", "Correct", "Wrong", "Time Taken", "Completed At"];
        const rows = filteredResults.map((r: any) => [
            `#${r.rank}`,
            r.student_name,
            r.student_email,
            `${r.score}%`,
            r.correct_answers,
            r.wrong_answers,
            formatTime(r.time_taken),
            formatDate(r.completed_at)
        ]);

        const csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `${examResults.exam?.exam_title || "results"}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center bg-[#F8FAFC]">
                <div className="flex flex-col items-center gap-3">
                    <Loader2 className="h-10 w-10 animate-spin text-[#4F46E5]" />
                    <p className="text-sm font-medium text-slate-500">Loading results...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6 p-4 md:p-6 lg:p-8 animate-in fade-in duration-500">
            {/* Header */}
            <div>
                <h1 className="text-3xl font-bold text-slate-900">Student Results</h1>
                <p className="text-slate-500 mt-1">View exam results and student performance</p>
            </div>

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
                                    onClick={() => loadExamResults(exam.id)}
                                >
                                    <div className="text-left">
                                        <p className="font-semibold">{exam.exam_title}</p>
                                        <p className="text-xs opacity-70">{exam.total_time} min</p>
                                    </div>
                                </Button>
                            ))}
                        </div>
                    ) : (
                        <p className="text-slate-400 text-sm">No exams found. Create an exam first.</p>
                    )}
                </CardContent>
            </Card>

            {/* Results */}
            {loadingResults && (
                <div className="flex justify-center py-8">
                    <Loader2 className="h-8 w-8 animate-spin text-[#4F46E5]" />
                </div>
            )}

            {examResults && !loadingResults && (
                <>
                    {/* Summary Cards */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <Card className="border-0 shadow-sm rounded-2xl">
                            <CardContent className="p-6">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-sm text-slate-500">Total Assigned</p>
                                        <p className="text-2xl font-bold text-slate-900">{examResults.summary?.total_students_assigned ?? 0}</p>
                                    </div>
                                    <div className="p-3 rounded-xl bg-blue-500 text-white">
                                        <FileText className="h-5 w-5" />
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                        <Card className="border-0 shadow-sm rounded-2xl">
                            <CardContent className="p-6">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-sm text-slate-500">Completed</p>
                                        <p className="text-2xl font-bold text-slate-900">{examResults.summary?.total_completed ?? 0}</p>
                                    </div>
                                    <div className="p-3 rounded-xl bg-green-500 text-white">
                                        <CheckCircle className="h-5 w-5" />
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                        <Card className="border-0 shadow-sm rounded-2xl">
                            <CardContent className="p-6">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-sm text-slate-500">Average Score</p>
                                        <p className="text-2xl font-bold text-slate-900">{examResults.summary?.average_score ?? 0}%</p>
                                    </div>
                                    <div className="p-3 rounded-xl bg-purple-500 text-white">
                                        <TrendingUp className="h-5 w-5" />
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                        <Card className="border-0 shadow-sm rounded-2xl">
                            <CardContent className="p-6">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-sm text-slate-500">Pass Rate</p>
                                        <p className="text-2xl font-bold text-slate-900">{examResults.summary?.pass_rate ?? 0}%</p>
                                    </div>
                                    <div className="p-3 rounded-xl bg-orange-500 text-white">
                                        <BarChart className="h-5 w-5" />
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Results Table */}
                    <Card className="border-0 shadow-sm rounded-2xl overflow-hidden">
                        <CardHeader className="bg-white border-b border-slate-50 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between space-y-0">
                            <CardTitle className="text-lg font-bold text-slate-900">
                                {examResults.exam?.exam_title ?? "Exam Results"} - Rankings
                            </CardTitle>
                            <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full sm:w-auto">
                                <div className="relative">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                                    <Input
                                        placeholder="Search student..."
                                        className="pl-9 h-9 w-full sm:w-[260px] lg:w-[300px] bg-slate-50 border-slate-100 rounded-xl"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                    />
                                </div>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="rounded-xl h-9 gap-2 border-slate-200"
                                    onClick={downloadCSV}
                                >
                                    <Download className="h-4 w-4" />
                                    Export CSV
                                </Button>
                            </div>
                        </CardHeader>
                        <CardContent className="p-0">
                            {filteredResults.length > 0 ? (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead>
                                            <tr className="bg-slate-50/50 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                                                <th className="py-4 px-6 text-left">Rank</th>
                                                <th className="py-4 px-6 text-left">Student</th>
                                                <th className="py-4 px-6 text-right">Score</th>
                                                <th className="py-4 px-6 text-right">Correct</th>
                                                <th className="py-4 px-6 text-right">Wrong</th>
                                                <th className="py-4 px-6 text-right">Time</th>
                                                <th className="py-4 px-6 text-right">Completed</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {filteredResults.map((r: any, idx: number) => (
                                                <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                                                    <td className="py-4 px-6 font-bold text-slate-900">#{r.rank}</td>
                                                    <td className="py-4 px-6">
                                                        <div>
                                                            <span className="font-semibold text-slate-900">{r.student_name}</span>
                                                            <p className="text-xs text-slate-400">{r.student_email}</p>
                                                        </div>
                                                    </td>
                                                    <td className="py-4 px-6 text-right">
                                                        <Badge className={r.score >= 50 ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}>
                                                            {r.score}%
                                                        </Badge>
                                                    </td>
                                                    <td className="py-4 px-6 text-right text-green-600 font-medium">{r.correct_answers}</td>
                                                    <td className="py-4 px-6 text-right text-red-600 font-medium">{r.wrong_answers}</td>
                                                    <td className="py-4 px-6 text-right text-slate-500">{formatTime(r.time_taken)}</td>
                                                    <td className="py-4 px-6 text-right text-slate-500">{formatDate(r.completed_at)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <div className="flex flex-col h-48 items-center justify-center text-slate-400 gap-2">
                                    <p className="text-sm font-medium">No completed attempts yet.</p>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </>
            )}
        </div>
    );
}
