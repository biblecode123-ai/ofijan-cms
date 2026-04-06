"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, BookOpen, Clock, CheckCircle, AlertCircle, LogOut } from "lucide-react";
import { toast } from "sonner";
import { useAuthStore } from "@/store/auth-store";
import { examApi } from "@/lib/api";

export default function StudentDashboard() {
    const router = useRouter();
    const { user, logout, isAuthenticated } = useAuthStore();
    const [loading, setLoading] = useState(true);
    const [availableExams, setAvailableExams] = useState<any[]>([]);
    const [myResults, setMyResults] = useState<any[]>([]);

    useEffect(() => {
        if (!isAuthenticated) {
            router.push("/login");
            return;
        }

        if (user?.role !== "student") {
            toast.error("Access denied");
            router.push("/");
            return;
        }

        fetchStudentData();
    }, [isAuthenticated, user, router]);

    const fetchStudentData = async () => {
        try {
            setLoading(true);
            // Fetch available exams for students
            const examsRes = await examApi.getPublicExams();
            setAvailableExams(Array.isArray(examsRes) ? examsRes : []);

            // TODO: Fetch student's exam results
            // This would be implemented when the API endpoint is available
            setMyResults([]);
        } catch (error) {
            console.error("Failed to fetch student data:", error);
            toast.error("Failed to load dashboard data");
        } finally {
            setLoading(false);
        }
    };

    const handleLogout = () => {
        logout();
        router.push("/login");
        toast.success("Logged out successfully");
    };

    const startExam = (examId: number) => {
        router.push(`/exams/${examId}/start`);
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#F8FAFC]">
            {/* Header */}
            <header className="bg-white shadow-sm border-b border-slate-200">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <h1 className="text-2xl font-bold text-slate-900">Student Dashboard</h1>
                            <p className="text-sm text-slate-500">Welcome back, {user?.name || "Student"}</p>
                        </div>
                        <div className="flex items-center gap-4">
                            {!user?.email_verified_at && (
                                <Badge variant="outline" className="text-yellow-600 border-yellow-300">
                                    <AlertCircle className="h-3 w-3 mr-1" />
                                    Email not verified
                                </Badge>
                            )}
                            <Button variant="ghost" size="sm" onClick={handleLogout}>
                                <LogOut className="h-4 w-4 mr-2" />
                                Logout
                            </Button>
                        </div>
                    </div>
                </div>
            </header>

            {/* Main Content */}
            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Email Verification Banner */}
                {!user?.email_verified_at && (
                    <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-xl">
                        <div className="flex items-start gap-3">
                            <AlertCircle className="h-5 w-5 text-yellow-600 mt-0.5" />
                            <div>
                                <h3 className="font-semibold text-yellow-800">Verify Your Email</h3>
                                <p className="text-sm text-yellow-700 mt-1">
                                    Please check your email and click the verification link to access all features.
                                </p>
                                <Button 
                                    variant="outline" 
                                    size="sm" 
                                    className="mt-2"
                                    onClick={() => toast.info("Resend verification email functionality coming soon")}
                                >
                                    Resend Email
                                </Button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Stats Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium text-slate-500 flex items-center gap-2">
                                <BookOpen className="h-4 w-4" />
                                Available Exams
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-3xl font-bold text-slate-900">{availableExams.length}</div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium text-slate-500 flex items-center gap-2">
                                <CheckCircle className="h-4 w-4" />
                                Completed Exams
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-3xl font-bold text-slate-900">{myResults.length}</div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium text-slate-500 flex items-center gap-2">
                                <Clock className="h-4 w-4" />
                                Average Score
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-3xl font-bold text-slate-900">--</div>
                        </CardContent>
                    </Card>
                </div>

                {/* Available Exams */}
                <Card className="mb-8">
                    <CardHeader>
                        <CardTitle>Available Exams</CardTitle>
                    </CardHeader>
                    <CardContent>
                        {availableExams.length > 0 ? (
                            <div className="space-y-4">
                                {availableExams.map((exam) => (
                                    <div 
                                        key={exam.id} 
                                        className="flex items-center justify-between p-4 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                                    >
                                        <div>
                                            <h3 className="font-semibold text-slate-900">{exam.exam_title}</h3>
                                            <p className="text-sm text-slate-500">
                                                Duration: {exam.total_time} minutes | 
                                                Questions: {exam.total_questions || "N/A"}
                                            </p>
                                        </div>
                                        <Button 
                                            onClick={() => startExam(exam.id)}
                                            disabled={!user?.email_verified_at}
                                        >
                                            Start Exam
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-8 text-slate-500">
                                <BookOpen className="h-12 w-12 mx-auto mb-4 opacity-20" />
                                <p>No exams available at the moment.</p>
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* My Results */}
                <Card>
                    <CardHeader>
                        <CardTitle>My Results</CardTitle>
                    </CardHeader>
                    <CardContent>
                        {myResults.length > 0 ? (
                            <div className="space-y-4">
                                {/* Results would be mapped here */}
                            </div>
                        ) : (
                            <div className="text-center py-8 text-slate-500">
                                <CheckCircle className="h-12 w-12 mx-auto mb-4 opacity-20" />
                                <p>You haven't completed any exams yet.</p>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </main>
        </div>
    );
}
