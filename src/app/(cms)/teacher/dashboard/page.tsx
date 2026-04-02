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
import { teacherApi } from "@/lib/api";

interface DashboardData {
    total_exams: number;
    active_exams: number;
    total_students: number;
    total_completed_attempts: number;
    average_score: number;
}

export default function TeacherDashboard() {
    const [loading, setLoading] = useState(true);
    const [dashboardData, setDashboardData] = useState<DashboardData>({
        total_exams: 0,
        active_exams: 0,
        total_students: 0,
        total_completed_attempts: 0,
        average_score: 0,
    });
    const [recentExams, setRecentExams] = useState<any[]>([]);

    useEffect(() => {
        async function fetchDashboardData() {
            try {
                setLoading(true);

                const [dashRes, examsRes] = await Promise.allSettled([
                    teacherApi.getDashboard(),
                    teacherApi.getExams(1, 5),
                ]);

                if (dashRes.status === "fulfilled") {
                    const d = dashRes.value;
                    // Filter stats to only count exams from "real exam" category
                    const realExamExams = Array.isArray(d.exams) ? d.exams.filter((exam: any) => {
                        const categoryName = exam.category?.name?.toLowerCase() || '';
                        return categoryName === 'real exam';
                    }) : [];

                    setDashboardData({
                        total_exams: realExamExams.length,
                        active_exams: realExamExams.filter((e: any) => e.is_active).length,
                        total_students: d.total_students ?? 0,
                        total_completed_attempts: d.total_completed_attempts ?? 0,
                        average_score: d.average_score ?? 0,
                    });
                }

                if (examsRes.status === "fulfilled") {
                    const ex = examsRes.value;
                    const list = ex.data ?? ex ?? [];
                    // Filter to only show exams from "real exam" category
                    const filteredList = Array.isArray(list) ? list.filter((exam: any) => {
                        const categoryName = exam.category?.name?.toLowerCase() || '';
                        return categoryName === 'real exam';
                    }) : [];
                    setRecentExams(filteredList.slice(0, 5));
                }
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
            change: `${dashboardData.active_exams} active`,
        },
        {
            title: "Total Students",
            value: dashboardData.total_students.toString(),
            icon: Users,
            iconColor: "bg-green-500",
            change: "registered",
        },
        {
            title: "Completed Attempts",
            value: dashboardData.total_completed_attempts.toString(),
            icon: CheckCircle,
            iconColor: "bg-purple-500",
            change: "across all exams",
        },
        {
            title: "Average Score",
            value: `${dashboardData.average_score}%`,
            icon: TrendingUp,
            iconColor: "bg-orange-500",
            change: "overall average",
        },
    ];

    const quickActions = [
        {
            label: "Create Exam",
            icon: Plus,
            href: "/teacher/exams",
            iconColor: "text-blue-600",
            bgColor: "bg-blue-50",
        },
        {
            label: "Import Students",
            icon: Users,
            href: "/teacher/students",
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
            return new Date(dateString).toLocaleDateString();
        } catch {
            return "Recently";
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
                    <Button
                        className="bg-[#4F46E5] hover:bg-[#4F46E5]/90 rounded-xl font-semibold shadow-md gap-2"
                        onClick={() => (window.location.href = "/teacher/exams/create")}
                    >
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
                                        <th className="py-4 px-6 text-right">Questions</th>
                                        <th className="py-4 px-6 text-right">Duration</th>
                                        <th className="py-4 px-6 text-right">Created</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {recentExams.map((exam: any) => (
                                        <tr key={exam.id} className="hover:bg-slate-50/50 transition-colors group">
                                            <td className="py-4 px-6">
                                                <span className="font-semibold text-slate-900 group-hover:text-[#4F46E5] transition-colors">
                                                    {exam.exam_title ?? exam.title}
                                                </span>
                                            </td>
                                            <td className="py-4 px-6">
                                                {exam.is_active ? (
                                                    <Badge className="bg-green-100 text-green-700">Active</Badge>
                                                ) : (
                                                    <Badge className="bg-gray-100 text-gray-700">Inactive</Badge>
                                                )}
                                            </td>
                                            <td className="py-4 px-6 text-right text-slate-500 font-medium">
                                                {exam.exam_questions_count ?? "-"}
                                            </td>
                                            <td className="py-4 px-6 text-right text-slate-500 font-medium">
                                                {exam.total_time ? `${exam.total_time} min` : "-"}
                                            </td>
                                            <td className="py-4 px-6 text-right text-slate-500 font-medium">
                                                {formatDate(exam.created_at)}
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
                            <p className="text-sm font-medium">No exams created yet.</p>
                            <p className="text-xs">Start by creating your first exam!</p>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
