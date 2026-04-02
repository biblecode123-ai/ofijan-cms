"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
    FileText,
    Plus,
    Search,
    Loader2,
    Edit,
    Trash2,
    Eye,
    Users,
    BarChart,
} from "lucide-react";

// Types
interface Exam {
    id: number;
    title: string;
    description?: string;
    status: string;
    duration: number;
    total_questions: number;
    total_marks: number;
    attempts: number;
    avg_score: number;
    created_at: string;
    is_active: boolean;
}

export default function TeacherExamsPage() {
    const [loading, setLoading] = useState(true);
    const [exams, setExams] = useState<Exam[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [filterStatus, setFilterStatus] = useState<string>("all");

    useEffect(() => {
        async function fetchExams() {
            try {
                setLoading(true);
                // Simulate API call - replace with actual API calls
                await new Promise((resolve) => setTimeout(resolve, 1000));

                // Mock data for demonstration
                setExams([
                    {
                        id: 1,
                        title: "Mathematics Final Exam",
                        description: "Comprehensive final exam covering all topics",
                        status: "active",
                        duration: 120,
                        total_questions: 50,
                        total_marks: 100,
                        attempts: 45,
                        avg_score: 75.2,
                        created_at: new Date().toISOString(),
                        is_active: true,
                    },
                    {
                        id: 2,
                        title: "Physics Midterm",
                        description: "Midterm examination for physics course",
                        status: "active",
                        duration: 90,
                        total_questions: 40,
                        total_marks: 80,
                        attempts: 38,
                        avg_score: 68.8,
                        created_at: new Date(Date.now() - 86400000).toISOString(),
                        is_active: true,
                    },
                    {
                        id: 3,
                        title: "Chemistry Quiz",
                        description: "Quick quiz on chemical reactions",
                        status: "completed",
                        duration: 30,
                        total_questions: 20,
                        total_marks: 40,
                        attempts: 52,
                        avg_score: 81.3,
                        created_at: new Date(Date.now() - 172800000).toISOString(),
                        is_active: false,
                    },
                    {
                        id: 4,
                        title: "Biology Practice Test",
                        description: "Practice test for biology students",
                        status: "draft",
                        duration: 60,
                        total_questions: 30,
                        total_marks: 60,
                        attempts: 0,
                        avg_score: 0,
                        created_at: new Date(Date.now() - 259200000).toISOString(),
                        is_active: false,
                    },
                ]);
            } catch (err) {
                console.error("Failed to fetch exams:", err);
            } finally {
                setLoading(false);
            }
        }

        fetchExams();
    }, []);

    const filteredExams = exams.filter((exam) => {
        const matchesSearch = exam.title.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesStatus = filterStatus === "all" || exam.status === filterStatus;
        return matchesSearch && matchesStatus;
    });

    const getStatusBadge = (status: string) => {
        switch (status.toLowerCase()) {
            case "active":
                return <Badge className="bg-green-100 text-green-700">Active</Badge>;
            case "completed":
                return <Badge className="bg-blue-100 text-blue-700">Completed</Badge>;
            case "draft":
                return <Badge className="bg-gray-100 text-gray-700">Draft</Badge>;
            default:
                return <Badge variant="outline" className="capitalize">{status}</Badge>;
        }
    };

    const formatDate = (dateString: string) => {
        try {
            const date = new Date(dateString);
            return date.toLocaleDateString();
        } catch {
            return "Unknown";
        }
    };

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center bg-[#F8FAFC]">
                <div className="flex flex-col items-center gap-3">
                    <Loader2 className="h-10 w-10 animate-spin text-[#4F46E5]" />
                    <p className="text-sm font-medium text-slate-500">Loading exams...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6 p-4 md:p-6 lg:p-8 animate-in fade-in duration-500">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900">My Exams</h1>
                    <p className="text-slate-500 mt-1">Create and manage your exams</p>
                </div>
                <Button
                    className="bg-[#4F46E5] hover:bg-[#4F46E5]/90 rounded-xl font-semibold shadow-md gap-2"
                    onClick={() => (window.location.href = "/teacher/exams/create")}
                >
                    <Plus className="h-4 w-4" />
                    Create Exam
                </Button>
            </div>

            {/* Filters */}
            <Card className="border-0 shadow-sm rounded-2xl">
                <CardContent className="p-4">
                    <div className="flex flex-col md:flex-row gap-4">
                        <div className="flex-1">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
                                <Input
                                    placeholder="Search exams..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="pl-10 rounded-xl"
                                />
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <Button
                                variant={filterStatus === "all" ? "default" : "outline"}
                                size="sm"
                                onClick={() => setFilterStatus("all")}
                                className="rounded-lg"
                            >
                                All
                            </Button>
                            <Button
                                variant={filterStatus === "active" ? "default" : "outline"}
                                size="sm"
                                onClick={() => setFilterStatus("active")}
                                className="rounded-lg"
                            >
                                Active
                            </Button>
                            <Button
                                variant={filterStatus === "draft" ? "default" : "outline"}
                                size="sm"
                                onClick={() => setFilterStatus("draft")}
                                className="rounded-lg"
                            >
                                Draft
                            </Button>
                            <Button
                                variant={filterStatus === "completed" ? "default" : "outline"}
                                size="sm"
                                onClick={() => setFilterStatus("completed")}
                                className="rounded-lg"
                            >
                                Completed
                            </Button>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Exams List */}
            <Card className="border-0 shadow-sm rounded-2xl overflow-hidden">
                <CardHeader className="bg-white border-b border-slate-50">
                    <CardTitle className="text-lg font-bold text-slate-900">
                        Exams ({filteredExams.length})
                    </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                    {filteredExams.length > 0 ? (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-slate-50/50 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                                        <th className="py-4 px-6 text-left">Exam Title</th>
                                        <th className="py-4 px-6 text-left">Status</th>
                                        <th className="py-4 px-6 text-right">Questions</th>
                                        <th className="py-4 px-6 text-right">Duration</th>
                                        <th className="py-4 px-6 text-right">Attempts</th>
                                        <th className="py-4 px-6 text-right">Avg Score</th>
                                        <th className="py-4 px-6 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredExams.map((exam) => (
                                        <tr key={exam.id} className="hover:bg-slate-50/50 transition-colors group">
                                            <td className="py-4 px-6">
                                                <div>
                                                    <span className="font-semibold text-slate-900 group-hover:text-[#4F46E5] transition-colors">
                                                        {exam.title}
                                                    </span>
                                                    {exam.description && (
                                                        <p className="text-xs text-slate-400 mt-1">{exam.description}</p>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="py-4 px-6">{getStatusBadge(exam.status)}</td>
                                            <td className="py-4 px-6 text-right text-slate-500 font-medium">
                                                {exam.total_questions}
                                            </td>
                                            <td className="py-4 px-6 text-right text-slate-500 font-medium">
                                                {exam.duration} min
                                            </td>
                                            <td className="py-4 px-6 text-right text-slate-500 font-medium">
                                                {exam.attempts}
                                            </td>
                                            <td className="py-4 px-6 text-right text-slate-500 font-medium">
                                                {exam.avg_score > 0 ? `${exam.avg_score}%` : "-"}
                                            </td>
                                            <td className="py-4 px-6 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8 text-slate-400 hover:text-[#4F46E5]"
                                                        onClick={() => (window.location.href = `/teacher/exams/${exam.id}`)}
                                                    >
                                                        <Eye className="h-4 w-4" />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8 text-slate-400 hover:text-[#4F46E5]"
                                                        onClick={() => (window.location.href = `/teacher/exams/${exam.id}/edit`)}
                                                    >
                                                        <Edit className="h-4 w-4" />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8 text-slate-400 hover:text-red-500"
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="flex flex-col h-48 items-center justify-center text-slate-400 gap-2">
                            <div className="p-4 rounded-full bg-slate-50">
                                <FileText className="h-6 w-6 opacity-20" />
                            </div>
                            <p className="text-sm font-medium">No exams found.</p>
                            <p className="text-xs">
                                {searchQuery || filterStatus !== "all"
                                    ? "Try adjusting your search or filters."
                                    : "Create your first exam to get started!"}
                            </p>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
