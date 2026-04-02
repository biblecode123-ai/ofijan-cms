"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
    Users,
    Plus,
    Search,
    Loader2,
    Upload,
    Download,
    Mail,
    BarChart,
} from "lucide-react";

// Types
interface Student {
    id: number;
    name: string;
    email: string;
    status: string;
    exams_taken: number;
    avg_score: number;
    last_activity: string;
    enrolled_at: string;
}

export default function TeacherStudentsPage() {
    const [loading, setLoading] = useState(true);
    const [students, setStudents] = useState<Student[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [filterStatus, setFilterStatus] = useState<string>("all");

    useEffect(() => {
        async function fetchStudents() {
            try {
                setLoading(true);
                // Simulate API call - replace with actual API calls
                await new Promise((resolve) => setTimeout(resolve, 1000));

                // Mock data for demonstration
                setStudents([
                    {
                        id: 1,
                        name: "John Smith",
                        email: "john.smith@example.com",
                        status: "active",
                        exams_taken: 5,
                        avg_score: 85.2,
                        last_activity: new Date().toISOString(),
                        enrolled_at: new Date(Date.now() - 2592000000).toISOString(),
                    },
                    {
                        id: 2,
                        name: "Sarah Johnson",
                        email: "sarah.j@example.com",
                        status: "active",
                        exams_taken: 4,
                        avg_score: 78.9,
                        last_activity: new Date(Date.now() - 3600000).toISOString(),
                        enrolled_at: new Date(Date.now() - 2592000000).toISOString(),
                    },
                    {
                        id: 3,
                        name: "Michael Brown",
                        email: "michael.b@example.com",
                        status: "active",
                        exams_taken: 6,
                        avg_score: 92.1,
                        last_activity: new Date(Date.now() - 7200000).toISOString(),
                        enrolled_at: new Date(Date.now() - 5184000000).toISOString(),
                    },
                    {
                        id: 4,
                        name: "Emily Davis",
                        email: "emily.d@example.com",
                        status: "inactive",
                        exams_taken: 2,
                        avg_score: 65.4,
                        last_activity: new Date(Date.now() - 604800000).toISOString(),
                        enrolled_at: new Date(Date.now() - 7776000000).toISOString(),
                    },
                    {
                        id: 5,
                        name: "David Wilson",
                        email: "david.w@example.com",
                        status: "active",
                        exams_taken: 3,
                        avg_score: 88.7,
                        last_activity: new Date(Date.now() - 86400000).toISOString(),
                        enrolled_at: new Date(Date.now() - 15552000000).toISOString(),
                    },
                ]);
            } catch (err) {
                console.error("Failed to fetch students:", err);
            } finally {
                setLoading(false);
            }
        }

        fetchStudents();
    }, []);

    const filteredStudents = students.filter((student) => {
        const matchesSearch =
            student.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            student.email.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesStatus = filterStatus === "all" || student.status === filterStatus;
        return matchesSearch && matchesStatus;
    });

    const getStatusBadge = (status: string) => {
        switch (status.toLowerCase()) {
            case "active":
                return <Badge className="bg-green-100 text-green-700">Active</Badge>;
            case "inactive":
                return <Badge className="bg-gray-100 text-gray-700">Inactive</Badge>;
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

    const formatTimeAgo = (dateString: string) => {
        try {
            const date = new Date(dateString);
            const now = new Date();
            const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

            if (seconds < 60) return "Just now";
            if (seconds < 3600) return `${Math.floor(seconds / 60)} mins ago`;
            if (seconds < 86400) return `${Math.floor(seconds / 3600)} hours ago`;
            if (seconds < 604800) return `${Math.floor(seconds / 86400)} days ago`;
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
                    <p className="text-sm font-medium text-slate-500">Loading students...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6 p-4 md:p-6 lg:p-8 animate-in fade-in duration-500">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900">My Students</h1>
                    <p className="text-slate-500 mt-1">Manage and track your students</p>
                </div>
                <div className="flex gap-2">
                    <Button
                        variant="outline"
                        className="rounded-xl font-semibold gap-2"
                        onClick={() => (window.location.href = "/teacher/students/import")}
                    >
                        <Upload className="h-4 w-4" />
                        Import Students
                    </Button>
                    <Button
                        className="bg-[#4F46E5] hover:bg-[#4F46E5]/90 rounded-xl font-semibold shadow-md gap-2"
                    >
                        <Download className="h-4 w-4" />
                        Export
                    </Button>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
                <Card className="border-0 shadow-sm rounded-2xl overflow-hidden">
                    <CardContent className="p-6">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-slate-500 mb-1">Total Students</p>
                                <p className="text-3xl font-bold text-slate-900">{students.length}</p>
                            </div>
                            <div className="p-3 rounded-xl bg-blue-500 text-white">
                                <Users className="h-6 w-6" />
                            </div>
                        </div>
                    </CardContent>
                </Card>
                <Card className="border-0 shadow-sm rounded-2xl overflow-hidden">
                    <CardContent className="p-6">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-slate-500 mb-1">Active Students</p>
                                <p className="text-3xl font-bold text-slate-900">
                                    {students.filter((s) => s.status === "active").length}
                                </p>
                            </div>
                            <div className="p-3 rounded-xl bg-green-500 text-white">
                                <Users className="h-6 w-6" />
                            </div>
                        </div>
                    </CardContent>
                </Card>
                <Card className="border-0 shadow-sm rounded-2xl overflow-hidden">
                    <CardContent className="p-6">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-slate-500 mb-1">Average Score</p>
                                <p className="text-3xl font-bold text-slate-900">
                                    {students.length > 0
                                        ? `${Math.round(
                                            students.reduce((sum, s) => sum + s.avg_score, 0) / students.length
                                        )}%`
                                        : "0%"}
                                </p>
                            </div>
                            <div className="p-3 rounded-xl bg-purple-500 text-white">
                                <BarChart className="h-6 w-6" />
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Filters */}
            <Card className="border-0 shadow-sm rounded-2xl">
                <CardContent className="p-4">
                    <div className="flex flex-col md:flex-row gap-4">
                        <div className="flex-1">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
                                <Input
                                    placeholder="Search students by name or email..."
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
                                variant={filterStatus === "inactive" ? "default" : "outline"}
                                size="sm"
                                onClick={() => setFilterStatus("inactive")}
                                className="rounded-lg"
                            >
                                Inactive
                            </Button>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Students List */}
            <Card className="border-0 shadow-sm rounded-2xl overflow-hidden">
                <CardHeader className="bg-white border-b border-slate-50">
                    <CardTitle className="text-lg font-bold text-slate-900">
                        Students ({filteredStudents.length})
                    </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                    {filteredStudents.length > 0 ? (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-slate-50/50 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                                        <th className="py-4 px-6 text-left">Student</th>
                                        <th className="py-4 px-6 text-left">Status</th>
                                        <th className="py-4 px-6 text-right">Exams Taken</th>
                                        <th className="py-4 px-6 text-right">Avg Score</th>
                                        <th className="py-4 px-6 text-right">Last Activity</th>
                                        <th className="py-4 px-6 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredStudents.map((student) => (
                                        <tr key={student.id} className="hover:bg-slate-50/50 transition-colors group">
                                            <td className="py-4 px-6">
                                                <div>
                                                    <span className="font-semibold text-slate-900 group-hover:text-[#4F46E5] transition-colors">
                                                        {student.name}
                                                    </span>
                                                    <p className="text-xs text-slate-400">{student.email}</p>
                                                </div>
                                            </td>
                                            <td className="py-4 px-6">{getStatusBadge(student.status)}</td>
                                            <td className="py-4 px-6 text-right text-slate-500 font-medium">
                                                {student.exams_taken}
                                            </td>
                                            <td className="py-4 px-6 text-right text-slate-500 font-medium">
                                                {student.avg_score}%
                                            </td>
                                            <td className="py-4 px-6 text-right text-slate-500 font-medium">
                                                {formatTimeAgo(student.last_activity)}
                                            </td>
                                            <td className="py-4 px-6 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8 text-slate-400 hover:text-[#4F46E5]"
                                                        onClick={() => (window.location.href = `/teacher/students/${student.id}`)}
                                                    >
                                                        <BarChart className="h-4 w-4" />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8 text-slate-400 hover:text-[#4F46E5]"
                                                    >
                                                        <Mail className="h-4 w-4" />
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
                                <Users className="h-6 w-6 opacity-20" />
                            </div>
                            <p className="text-sm font-medium">No students found.</p>
                            <p className="text-xs">
                                {searchQuery || filterStatus !== "all"
                                    ? "Try adjusting your search or filters."
                                    : "Import students to get started!"}
                            </p>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
