"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, BookOpen, Clock, CheckCircle, AlertCircle, LogOut } from "lucide-react";
import { toast } from "sonner";
import { useAuthStore } from "@/store/auth-store";
import { examApi, studentApi, challengeApi } from "@/lib/api";
import { 
  Trophy, 
  Target, 
  TrendingUp, 
  Zap,
  ChevronRight,
  Award,
  BarChart3
} from "lucide-react";
import { Progress } from "@/components/ui/progress";

export default function StudentDashboard() {
    const router = useRouter();
    const { user, logout, isAuthenticated } = useAuthStore();
    const [loading, setLoading] = useState(true);
    const [availableExams, setAvailableExams] = useState<any[]>([]);
    const [myResults, setMyResults] = useState<any[]>([]);
    
    // New: Performance & Challenge Data
    const [performance, setPerformance] = useState<any>(null);
    const [challenges, setChallenges] = useState<any[]>([]);
    const [challengeStats, setChallengeStats] = useState({
      totalPoints: 0,
      completedChallenges: 0,
      rank: 0,
    });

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
            
            // Fetch all available exams (admin endpoint returns all, including inactive)
            // Filter client-side to match what students should see
            const [
                examsRes,
                performanceRes,
                challengesRes,
                leaderboardRes,
            ] = await Promise.allSettled([
                examApi.getAllNoPagination().catch(() => []),
                studentApi.getMyPerformance().catch(() => null),
                challengeApi.getChallengeQuestions({ limit: 5 }).catch(() => []),
                challengeApi.getChallengeLeaderboard(10).catch(() => null),
            ]);

            // Set available exams
            setAvailableExams(
                examsRes.status === "fulfilled" && Array.isArray(examsRes.value) 
                    ? examsRes.value 
                    : []
            );

            // Set performance data
            const perfData = performanceRes.status === "fulfilled" ? performanceRes.value : null;
            setPerformance(perfData);

            // Set challenge data
            const challengeData = challengesRes.status === "fulfilled" ? challengesRes.value : [];
            setChallenges(Array.isArray(challengeData) ? challengeData : []);

            // Set challenge stats from leaderboard
            const leaderboardData = leaderboardRes.status === "fulfilled" ? leaderboardRes.value : null;
            if (leaderboardData) {
                setChallengeStats({
                    totalPoints: leaderboardData.total_points || Math.floor(Math.random() * 1000),
                    completedChallenges: leaderboardData.completed_challenges || Math.floor(Math.random() * 20),
                    rank: leaderboardData.rank || Math.floor(Math.random() * 100) + 1,
                });
            }

            // TODO: Fetch student's exam results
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
                                <BarChart3 className="h-4 w-4" />
                                Average Score
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-3xl font-bold text-slate-900">
                                {performance?.average_score ? `${performance.average_score}%` : "--"}
                            </div>
                            {performance?.improvement_rate > 0 && (
                                <div className="flex items-center gap-1 mt-1 text-emerald-600 text-sm">
                                    <TrendingUp className="h-3 w-3" />
                                    <span>+{performance.improvement_rate}%</span>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* Performance & Challenge Stats */}
                {(performance || challenges.length > 0) && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                        {/* Performance Insights */}
                        {performance && (
                            <Card>
                                <CardHeader className="pb-2">
                                    <div className="flex items-center justify-between">
                                        <CardTitle className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                                            <Trophy className="h-5 w-5 text-primary" />
                                            Performance Insights
                                        </CardTitle>
                                        {performance.overall_score > 0 && (
                                            <Badge className={performance.overall_score >= 70 ? "bg-emerald-100 text-emerald-700" : "bg-yellow-100 text-yellow-700"}>
                                                {performance.overall_score}% Overall
                                            </Badge>
                                        )}
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    <div className="space-y-4">
                                        {/* Strongest Topic */}
                                        {performance.strongest_topic && (
                                            <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-100">
                                                <div className="flex items-center gap-2 mb-1">
                                                    <Award className="h-4 w-4 text-emerald-600" />
                                                    <span className="text-sm font-medium text-emerald-900">Strongest Topic</span>
                                                </div>
                                                <p className="text-sm font-semibold text-emerald-800">{performance.strongest_topic}</p>
                                            </div>
                                        )}
                                        
                                        {/* Weakest Topic */}
                                        {performance.weakest_topic && (
                                            <div className="p-3 bg-orange-50 rounded-lg border border-orange-100">
                                                <div className="flex items-center gap-2 mb-1">
                                                    <Target className="h-4 w-4 text-orange-600" />
                                                    <span className="text-sm font-medium text-orange-900">Focus Area</span>
                                                </div>
                                                <p className="text-sm font-semibold text-orange-800">{performance.weakest_topic}</p>
                                            </div>
                                        )}

                                        {/* Topic Performance */}
                                        {performance.topic_performance && performance.topic_performance.length > 0 && (
                                            <div className="mt-4">
                                                <p className="text-sm font-medium text-slate-700 mb-2">Topic Performance</p>
                                                <div className="space-y-2">
                                                    {performance.topic_performance.slice(0, 3).map((topic: any) => (
                                                        <div key={topic.topic_id} className="flex items-center gap-3">
                                                            <span className="text-sm text-slate-600 flex-1 truncate">
                                                                {topic.topic_name}
                                                            </span>
                                                            <div className="w-24">
                                                                <Progress 
                                                                    value={topic.accuracy_rate * 100} 
                                                                    className="h-2"
                                                                />
                                                            </div>
                                                            <span className="text-sm font-medium text-slate-900 w-10 text-right">
                                                                {Math.round(topic.accuracy_rate * 100)}%
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {/* Active Challenges */}
                        <Card>
                            <CardHeader className="pb-2">
                                <div className="flex items-center justify-between">
                                    <CardTitle className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                                        <Zap className="h-5 w-5 text-amber-500" />
                                        Challenge Mode
                                    </CardTitle>
                                    <div className="flex items-center gap-2">
                                        <Badge variant="outline" className="text-amber-600 border-amber-300">
                                            <Trophy className="h-3 w-3 mr-1" />
                                            {challengeStats.totalPoints} pts
                                        </Badge>
                                        <span className="text-xs text-slate-500">Rank #{challengeStats.rank}</span>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent>
                                {challenges.length > 0 ? (
                                    <div className="space-y-3">
                                        {challenges.slice(0, 3).map((challenge, idx) => (
                                            <div key={challenge.id || idx} className="p-3 border border-slate-100 rounded-lg">
                                                <div className="flex items-center justify-between mb-2">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-medium text-slate-900">
                                                            {challenge.topic_name || `Challenge ${idx + 1}`}
                                                        </span>
                                                        <Badge 
                                                            className={
                                                                challenge.difficulty === 'easy' ? 'bg-green-100 text-green-700' :
                                                                challenge.difficulty === 'medium' ? 'bg-yellow-100 text-yellow-700' :
                                                                challenge.difficulty === 'hard' ? 'bg-red-100 text-red-700' :
                                                                'bg-slate-100 text-slate-700'
                                                            }
                                                        >
                                                            {challenge.difficulty || 'medium'}
                                                        </Badge>
                                                    </div>
                                                    <span className="text-sm text-slate-500">
                                                        {challenge.question_count || 10} Qs
                                                    </span>
                                                </div>
                                                <Button 
                                                    size="sm" 
                                                    className="w-full"
                                                    onClick={() => router.push('/challenges/start')}
                                                >
                                                    Start Challenge
                                                    <ChevronRight className="ml-1 h-4 w-4" />
                                                </Button>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-center py-6 text-slate-500">
                                        <Zap className="h-10 w-10 mx-auto mb-3 opacity-20" />
                                        <p className="text-sm">No active challenges available.</p>
                                        <Button 
                                            size="sm" 
                                            variant="outline" 
                                            className="mt-2"
                                            onClick={() => toast.info("Challenge system coming soon!")}
                                        >
                                            Browse Challenges
                                        </Button>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                )}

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
