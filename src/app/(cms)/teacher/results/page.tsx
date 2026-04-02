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
    Download,
    Filter,
    TrendingUp,
    TrendingDown,
    CheckCircle,
    Clock,
} from "lucide-react";

// Types
interface ExamResult {
    id: number;
    exam_id: number;
    exam_title: string;
    student_id: number;
    student_name: string;
    student_email: string;
    score: number;
    total_marks: number;
    percentage: number;
    status: string;
    started_at: string;
    completed_at: string;
    time_taken: number;
}

interface ExamStats {
    exam_id: number;
    exam_title: string;
    total_attempts: number;
    completed_attempts: number;
    avg_score: number;
    highest_score: number;
    lowest_score: number;
    pass_rate: number;
}

export default function TeacherResultsPage() {
    const [loading, setLoading] = useState(true);
    const [results, setResults] = useState<ExamResult[]>([]);
    const [examStats, setExamStats] = useState<ExamStats[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [filterExam, setFilterExam] = useState<string>("all");
    const [filterStatus, setFilterStatus] = useState<string>("all");

    useEffect(() => {
        async function fetchResults() {
            try {
                setLoading(true);
                // Simulate API call - replace with actual API calls
                await new Promise((resolve) => setTimeout(resolve, 1000));

                // Mock data for demonstration
                setResults([
                    {
                        id: 1,
                        exam_id: 1,
                        exam_title: "Mathematics Final Exam",
                        student_id: 1,
                        student_name: "John Smith",
                        student_email: "john.smith@example.com",
                        score: 85,
                        total_marks: 100,
                        percentage: 85,
                        status: "completed",
                        started_at: new Date(Date.now() - 7200000).toISOString(),
                        completed_at: new Date(Date.now() - 3600000).toISOString(),
                        time_taken: 95,
                    },
                    {
                        id: 2,
                        exam_id: 1,
                        exam_title: "Mathematics Final Exam",
                        student_id: 2,
                        student_name: "Sarah Johnson",
                        student_email: "sarah.j@example.com",
                        score: 72,
                        total_marks: 100,
                        percentage: 72,
                        status: "completed",
                        started_at: new Date(Date.now() - 10800000).toISOString(),
                        completed_at: new Date(Date.now() - 7200000).toISOString(),
                        time_taken: 88,
                    },
                    {
                        id: 3,
                        exam_id: 2,
                        exam_title: "Physics Midterm",
                        student_id: 1,
                        student_name: "John Smith",
                        student_email: "john.smith@example.com",
                        score: 68,
                        total_marks: 80,
                        percentage: 85,
                        status: "completed",
                        started_at: new Date(Date.now() - 86400000).toISOString(),
                        completed_at: new Date(Date.now() - 82800000).toISOString(),
                        time_taken: 75,
                    },
                    {
                        id: 4,
                        exam_id: 2,
                        exam_title: "Physics Midterm",
                        student_id: 3,
                        student_name: "Michael Brown",
                        student_email: "michael.b@example.com",
                        score: 75,
                        total_marks: 80,
                        percentage: 93.75,
                        status: "completed",
                        started_at: new Date(Date.now() - 172800000).toISOString(),
                        completed_at: new Date(Date.now() - 169200000).toISOString(),
                        time_taken: 82,
                    },
                    {
                        id: 5,
                        exam_id: 1,
                        exam_title: "Mathematics Final Exam",
                        student_id: 4,
                        student_name: "Emily Davis",
                        student_email: "emily.d@example.com",
                        score: 0,
                        total_marks: 100,
                        percentage: 0,
                        status: "in_progress",
                        started_at: new Date().toISOString(),
                        completed_at: "",
                        time_taken: 0,
                    },
                ]);

                setExamStats([
                    {
                        exam_id: 1,
                        exam_title: "Mathematics Final Exam",
                        total_attempts: 45,
                        completed_attempts: 42,
                        avg_score: 75.2,
                        highest_score: 98,
                        lowest_score: 45,
                        pass_rate: 82,
                    },
                    {
                        exam_id: 2,
                        exam_title: "Physics Midterm",
                        total_attempts: 38,
                        completed_attempts: 36,
                        avg_score: 68.8,
                        highest_score: 95,
                        lowest_score: 42,
                        pass_rate: 75,
                    },
                    {
                        exam_id: 3,
                        exam_title: "Chemistry Quiz",
                        total_attempts: 52,
                        completed_attempts: 52,
                        avg_score: 81.3,
                        highest_score: 100,
                        lowest_score: 55,
                        pass_rate: 92,
                    },
                ]);
            } catch (err) {
                console.error("Failed to fetch results:", err);
            } finally {
                setLoading(false);
            }
        }

        fetchResults();
    }, []);

    const filteredResults = results.filter((result) => {
        const matchesSearch =
            result.student_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            result.exam_title.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesExam = filterExam === "all" || result.exam_id.toString() === filterExam;
        const matchesStatus = filterStatus === "all" || result.status === filterStatus;
        return matchesSearch && matchesExam && matchesStatus;
    });

    const getStatusBadge = (status: string) => {
        switch (status.toLowerCase()) {
            case "completed":
                return <Badge className="bg-green-100 text-green-700">Completed</Badge>;
            case "in_progress":
                return <Badge className="bg-yellow-100 text-yellow-700">In Progress</Badge>;
            case "pending":
                return <Badge className="bg-gray-100 text-gray-700">Pending</Badge>;
            default:
                return <Badge variant="outline" className="capitalize">{status}</Badge>;
        }
    };

    const formatDate = (dateString: string) => {
        if (!dateString) return "-";
        try {
            const date = new Date(dateString);
            return date.toLocaleString();
        } catch {
            return "-";
        }
    };

    const formatDuration = (minutes: number) => {
        if (minutes === 0) return "-";
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;
        if (hours > 0) {
            return `${hours}h ${mins}m`;
        }
        return `${mins}m`;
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
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900">Student Results</h1>
                    <p className="text-slate-500 mt-1">View and analyze exam performance</p>
                </div>
                <Button
                    variant="outline"
                    className="rounded-xl font-semibold gap-2"
                >
                    <Download className="h-4 w-4" />
                    Export Results
                </Button>
            </div>

            {/* Exam Stats Cards */}
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {examStats.map((stat) => (
                    <Card key={stat.exam_id} className="border-0 shadow-sm rounded-2xl overflow-hidden">
                        <CardContent className="p-6">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="font-semibold text-slate-900">{stat.exam_title}</h3>
                                <Badge className="bg-blue-100 text-blue-700">
                                    {stat.completed_attempts}/{stat.total_attempts}
                                </Badge>
                            </div>
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-sm text-slate-500">Average Score</span>
                                    <span className="font-semibold text-slate-900">{stat.avg_score}%</span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-sm text-slate-500">Pass Rate</span>
                                    <span className="font-semibold text-slate-900">{stat.pass_rate}%</span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-sm text-slate-500">Highest Score</span>
                                    <span className="font-semibold text-green-600">{stat.highest_score}%</span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-sm text-slate-500">Lowest Score</span>
                                    <span className="font-semibold text-red-600">{stat.lowest_score}%</span>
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
                                    placeholder="Search by student name or exam..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="pl-10 rounded-xl"
                                />
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <select
                                value={filterExam}
                                onChange={(e) => setFilterExam(e.target.value)}
                                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
                            >
                                <option value="all">All Exams</option>
                                {examStats.map((stat) => (
                                    <option key={stat.exam_id} value={stat.exam_id.toString()}>
                                        {stat.exam_title}
                                    </option>
                                ))}
                            </select>
                            <select
                                value={filterStatus}
                                onChange={(e) => setFilterStatus(e.target.value)}
                                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
                            >
                                <option value="all">All Status</option>
                                <option value="completed">Completed</option>
                                <option value="in_progress">In Progress</option>
                            </select>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Results List */}
            <Card className="border-0 shadow-sm rounded-2xl overflow-hidden">
                <CardHeader className="bg-white border-b border-slate-50">
                    <CardTitle className="text-lg font-bold text-slate-900">
                        Results ({filteredResults.length})
                    </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                    {filteredResults.length > 0 ? (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-slate-50/50 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                                        <th className="py-4 px-6 text-left">Student</th>
                                        <th className="py-4 px-6 text-left">Exam</th>
                                        <th className="py-4 px-6 text-right">Score</th>
                                        <th className="py-4 px-6 text-right">Percentage</th>
                                        <th className="py-4 px-6 text-left">Status</th>
                                        <th className="py-4 px-6 text-right">Time Taken</th>
                                        <th className="py-4 px-6 text-right">Completed</th>
                                        <th className="py-4 px-6 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredResults.map((result) => (
                                        <tr key={result.id} className="hover:bg-slate-50/50 transition-colors group">
                                            <td className="py-4 px-6">
                                                <div>
                                                    <span className="font-semibold text-slate-900 group-hover:text-[#4F46E5] transition-colors">
                                                        {result.student_name}
                                                    </span>
                                                    <p className="text-xs text-slate-400">{result.student_email}</p>
                                                </div>
                                            </td>
                                            <td className="py-4 px-6">
                                                <span className="text-slate-700">{result.exam_title}</span>
                                            </td>
                                            <td className="py-4 px-6 text-right text-slate-500 font-medium">
                                                {result.score}/{result.total_marks}
                                            </td>
                                            <td className="py-4 px-6 text-right">
                                                <span
                                                    className={`font-semibold ${result.percentage >= 70
                                                            ? "text-green-600"
                                                            : result.percentage >= 50
                                                                ? "text-yellow-600"
                                                                : "text-red-600"
                                                        }`}
                                                >
                                                    {result.percentage}%
                                                </span>
                                            </td>
                                            <td className="py-4 px-6">{getStatusBadge(result.status)}</td>
                                            <td className="py-4 px-6 text-right text-slate-500 font-medium">
                                                {formatDuration(result.time_taken)}
                                            </td>
                                            <td className="py-4 px-6 text-right text-slate-500 font-medium">
                                                {formatDate(result.completed_at)}
                                            </td>
                                            <td className="py-4 px-6 text-right">
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-8 w-8 text-slate-400 hover:text-[#4F46E5]"
                                                    onClick={() => (window.location.href = `/teacher/results/${result.id}`)}
                                                >
                                                    <Eye className="h-4 w-4" />
                                                </Button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="flex flex-col h-48 items-center justify-center text-slate-400 gap-2">
                            <div className="p-4 rounded-full bg-slate-50">
                                <BarChart className="h-6 w-6 opacity-20" />
                            </div>
                            <p className="text-sm font-medium">No results found.</p>
                            <p className="text-xs">
                                {searchQuery || filterExam !== "all" || filterStatus !== "all"
                                    ? "Try adjusting your search or filters."
                                    : "Results will appear here once students complete exams."}
                            </p>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
