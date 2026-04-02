"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    FileText,
    Users,
    BarChart,
    FileQuestion,
    Plus,
    Loader2,
    TrendingUp,
    CheckCircle,
    Clock,
} from "lucide-react";

// Types for teacher's dashboard
interface DashboardData {
    total_exams: number;
    total_students: number;
    total_attempts: number;
    completed_attempts: number;
    average_score: number;
    pending_results: number;
}

interface RecentExam {
    id: number;
    title: string;
    status: string;
    attempts: number;
    avg_score: number;
    created_at: string;
}

interface RecentStudent {
    id: number;
    name: string;
    email: string;
    exams_taken: number;
    avg_score: number;
    last_activity: string;
}

export default function TeacherDashboard() {
    const [loading, setLoading] = useState(true);
    const [dashboardData, setDashboardData] = useState<DashboardData>({
        total_exams: 0,
        total_students: 0,
        total_attempts: 0,
        completed_attempts: 0,
        average_score: 0,
        pending_results: 0,
    });
    const [recentExams, setRecentExams] = useState<RecentExam[]>([]);
    const [recentStudents, setRecentStudents] = useState<RecentStudent[]>([]);

    useEffect(() => {
        async function fetchDashboardData() {
            try {
                setLoading(true);
                // Simulate API call - replace with actual API calls
                await new Promise((resolve) => setTimeout(resolve, 1000));

                // Mock data for demonstration
                setDashboardData({
                    total_exams: 12,
                    total_students: 156,
                    total_attempts: 423,
                    completed_attempts: 398,
                    average_score: 72.5,
                    pending_results: 25,
                });

                setRecentExams([
                    {
                        id: 1,
                        title: "Mathematics Final Exam",
                        status: "active",
                        attempts: 45,
                        avg_score: 75.2,
                        created_at: new Date().toISOString(),
                    },
                    {
                        id: 2,
                        title: "Physics Midterm",
                        status: "active",
                        attempts: 38,
                        avg_score: 68.8,
                        created_at: new Date(Date.now() - 86400000).toISOString(),
                    },
                    {
                        id: 3,
                        title: "Chemistry Quiz",
                        status: "completed",
                        attempts: 52,
                        avg_score: 81.3,
                        created_at: new Date(Date.now() - 172800000).toISOString(),
                    },
                ]);

                setRecentStudents([
                    {
                        id: 1,
                        name: "John Smith",
                        email: "john.smith@example.com",
                        exams_taken: 5,
                        avg_score: 85.2,
                        last_activity: new Date().toISOString(),
                    },
                    {
                        id: 2,
                        name: "Sarah Johnson",
                        email: "sarah.j@example.com",
                        exams_taken: 4,
                        avg_score: 78.9,
                        last_activity: new Date(Date.now() - 3600000).toISOString(),
                    },
                    {
                        id: 3,
                        name: "Michael Brown",
                        email: "michael.b@example.com",
                        exams_taken: 6,
                        avg_score: 92.1,
                        last_activity: new Date(Date.now() - 7200000).toISOString(),
                    },
                ]);
            } catch (err) {
                console.error("Failed to fetch dashboard data:", err);
            } finally {
                setLoading(false);
            }
        }

        fetchDashboardData();
    }, []);

    const stats = [
        {
            title: "Total Exams",
            value: dashboardData.total_exams.toString(),
            icon: FileText,
            iconColor: "bg-blue-500",
            change: "+2 this month",
        },
        {
            title: "Total Students",
            value: dashboardData.total_students.toString(),
            icon: Users,
            iconColor: "bg-green-500",
            change: "+12 this week",
        },
        {
            title: "Completed Attempts",
            value: dashboardData.completed_attempts.toString(),
            icon: CheckCircle,
            iconColor: "bg-purple-500",
            change: `${Math.round((dashboardData.completed_attempts / dashboardData.total_attempts) * 100)}% completion rate`,
        },
        {
            title: "Average Score",
            value: `${dashboardData.average_score}%`,
            icon: TrendingUp,
            iconColor: "bg-orange-500",
            change: "+3.2% vs last month",
        },
    ];

    const quickActions = [
        {
            label: "Create Exam",
            icon: Plus,
            href: "/teacher/exams/create",
            iconColor: "text-blue-600",
            bgColor: "bg-blue-50",
        },
        {
            label: "Import Students",
            icon: Users,
            href: "/teacher/students/import",
            iconColor: "text-green-600",
            bgColor: "bg-green-50",
        },
        {
            label: "View Results",
            icon: BarChart,
            href: "/teacher/results",
            iconColor: "text-purple-600",
            bgColor: "bg-purple-50",
        },
        {
            label: "Question Stats",
            icon: FileQuestion,
            href: "/teacher/question-stats",
            iconColor: "text-orange-600",
            bgColor: "bg-orange-50",
        },
    ];

    const formatDate = (dateString?: string) => {
        if (!dateString) return "Recently";
        try {
            const date = new Date(dateString);
            return date.toLocaleDateString();
        } catch {
            return "Recently";
        }
    };

    const getStatusBadge = (status?: string) => {
        if (!status) return <Badge variant="outline">Unknown</Badge>;
        switch (status.toLowerCase()) {
            case "active":
            case "published":
                return <Badge className="bg-green-100 text-green-700">Active</Badge>;
            case "completed":
                return <Badge className="bg-blue-100 text-blue-700">Completed</Badge>;
            case "draft":
                return <Badge className="bg-gray-100 text-gray-700">Draft</Badge>;
            default:
                return <Badge variant="outline" className="capitalize">{status}</Badge>;
        }
    };

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center bg-[#F8FAFC]">
                <div className="flex flex-col items-center gap-3">
                    <Loader2 className="h-10 w-10 animate-spin text-[#4F46E5]" />
                    <p className="text-sm font-medium text-slate-500">Loading your dashboard...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-8 p-4 md:p-6 lg:p-8 animate-in fade-in duration-500">
            {/* Welcome Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900">Teacher Dashboard</h1>
                    <p className="text-slate-500 mt-1">Manage your exams, students, and track performance</p>
                </div>
                <div className="flex items-center gap-3">
                    <Button className="bg-[#4F46E5] hover:bg-[#4F46E5]/90 rounded-xl font-semibold shadow-md gap-2">
                        <Plus className="h-4 w-4" />
                        New Exam
                    </Button>
                </div>
            </div>

            {/* Quick Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {quickActions.map((action, index) => (
                    <Button
                        key={index}
                        variant="outline"
                        className={`h-24 flex flex-col items-center justify-center gap-2 rounded-2xl border-0 shadow-sm hover:shadow-md transition-all duration-300 ${action.bgColor} border border-transparent hover:border-slate-200`}
                        onClick={() => (window.location.href = action.href)}
                    >
                        <div className={`p-2 rounded-xl bg-white shadow-sm ${action.iconColor}`}>
                            <action.icon className="h-6 w-6" />
                        </div>
                        <span className="font-semibold text-slate-700">{action.label}</span>
                    </Button>
                ))}
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {stats.map((stat, index) => (
                    <Card key={index} className="border-0 shadow-sm rounded-2xl overflow-hidden hover:shadow-md transition-shadow">
                        <CardContent className="p-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm font-medium text-slate-500 mb-1">{stat.title}</p>
                                    <p className="text-3xl font-bold text-slate-900">{stat.value}</p>
                                    <p className="text-xs text-slate-400 mt-1">{stat.change}</p>
                                </div>
                                <div className={`p-3 rounded-xl ${stat.iconColor} text-white`}>
                                    <stat.icon className="h-6 w-6" />
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Recent Exams and Students */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Recent Exams */}
                <Card className="border-0 shadow-sm rounded-2xl overflow-hidden">
                    <CardHeader className="bg-white border-b border-slate-50">
                        <div className="flex items-center justify-between">
                            <CardTitle className="text-lg font-bold text-slate-900">Recent Exams</CardTitle>
                            <Button variant="ghost" size="sm" className="text-[#4F46E5]" onClick={() => (window.location.href = "/teacher/exams")}>
                                View All
                            </Button>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        {recentExams.length > 0 ? (
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="bg-slate-50/50 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                                            <th className="py-4 px-6 text-left">Title</th>
                                            <th className="py-4 px-6 text-left">Status</th>
                                            <th className="py-4 px-6 text-right">Attempts</th>
                                            <th className="py-4 px-6 text-right">Avg Score</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {recentExams.map((exam) => (
                                            <tr key={exam.id} className="hover:bg-slate-50/50 transition-colors group">
                                                <td className="py-4 px-6">
                                                    <span className="font-semibold text-slate-900 group-hover:text-[#4F46E5] transition-colors">
                                                        {exam.title}
                                                    </span>
                                                </td>
                                                <td className="py-4 px-6">{getStatusBadge(exam.status)}</td>
                                                <td className="py-4 px-6 text-right text-slate-500 font-medium">{exam.attempts}</td>
                                                <td className="py-4 px-6 text-right text-slate-500 font-medium">{exam.avg_score}%</td>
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
                                <p className="text-sm font-medium">No exams created yet.</p>
                                <p className="text-xs">Start by creating your first exam!</p>
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* Recent Students */}
                <Card className="border-0 shadow-sm rounded-2xl overflow-hidden">
                    <CardHeader className="bg-white border-b border-slate-50">
                        <div className="flex items-center justify-between">
                            <CardTitle className="text-lg font-bold text-slate-900">Recent Students</CardTitle>
                            <Button variant="ghost" size="sm" className="text-[#4F46E5]" onClick={() => (window.location.href = "/teacher/students")}>
                                View All
                            </Button>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        {recentStudents.length > 0 ? (
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="bg-slate-50/50 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                                            <th className="py-4 px-6 text-left">Name</th>
                                            <th className="py-4 px-6 text-right">Exams Taken</th>
                                            <th className="py-4 px-6 text-right">Avg Score</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {recentStudents.map((student) => (
                                            <tr key={student.id} className="hover:bg-slate-50/50 transition-colors group">
                                                <td className="py-4 px-6">
                                                    <div>
                                                        <span className="font-semibold text-slate-900 group-hover:text-[#4F46E5] transition-colors">
                                                            {student.name}
                                                        </span>
                                                        <p className="text-xs text-slate-400">{student.email}</p>
                                                    </div>
                                                </td>
                                                <td className="py-4 px-6 text-right text-slate-500 font-medium">{student.exams_taken}</td>
                                                <td className="py-4 px-6 text-right text-slate-500 font-medium">{student.avg_score}%</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <div className="flex flex-col h-48 items-center justify-center text-slate-400 gap-2">
                                <div className="p-4 rounded-full bg-slate-50">
                                    <Users className="h-6 w-6 opacity-20" />
                                </div>
                                <p className="text-sm font-medium">No students yet.</p>
                                <p className="text-xs">Import students to get started!</p>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* Pending Results Alert */}
            {dashboardData.pending_results > 0 && (
                <Card className="border-0 shadow-sm rounded-2xl overflow-hidden bg-gradient-to-r from-amber-50 to-orange-50 border-l-4 border-amber-400">
                    <CardContent className="p-6">
                        <div className="flex items-center gap-4">
                            <div className="p-3 rounded-xl bg-amber-100">
                                <Clock className="h-6 w-6 text-amber-600" />
                            </div>
                            <div className="flex-1">
                                <h3 className="font-semibold text-slate-900">Pending Results</h3>
                                <p className="text-sm text-slate-500">
                                    You have {dashboardData.pending_results} exam attempts waiting for review
                                </p>
                            </div>
                            <Button
                                variant="outline"
                                className="border-amber-300 text-amber-700 hover:bg-amber-50"
                                onClick={() => (window.location.href = "/teacher/results")}
                            >
                                Review Now
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
