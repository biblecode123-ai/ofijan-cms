"use client";

import React, { useEffect, useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Trophy,
  Target,
  TrendingUp,
  BookOpen,
  Clock,
  BarChart3,
  Award,
  Zap,
  ChevronRight,
  Loader2,
  RefreshCw,
  Target as TargetIcon,
  Crown,
} from "lucide-react";
import {
  studentApi,
  challengeApi,
  examApi,
} from "@/lib/api";
import { RealExamPopup } from "@/components/student/RealExamPopup";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";

// recharts (~500KB) lives in a separate chunk — it only loads when the chart renders.
const StudentDashboardCharts = dynamic(
  () => import("./charts").then((m) => m.StudentDashboardCharts),
  {
    ssr: false,
    loading: () => <div className="h-64 rounded-xl bg-slate-100 animate-pulse" />,
  }
);

// ─── Types ────────────────────────────────────────────────
interface PerformanceData {
  overall_score: number;
  total_attempts: number;
  average_score: number;
  improvement_rate: number;
  strongest_topic: string;
  weakest_topic: string;
  topic_performance: {
    topic_id: number;
    topic_name: string;
    correct_answers: number;
    total_questions: number;
    accuracy_rate: number;
  }[];
  recent_attempts: {
    id: number;
    exam_title: string;
    score: number;
    completed_at: string;
  }[];
}

interface ChallengeData {
  active_challenges: {
    id: number;
    name: string;
    progress: number;
    total: number;
    difficulty: string;
  }[];
  completed_challenges: number;
  total_points: number;
  rank: number;
}

// ─── Helper Functions ─────────────────────────────────────
const getDifficultyColor = (difficulty: string) => {
  switch (difficulty?.toLowerCase()) {
    case "easy":
      return "bg-green-100 text-green-700";
    case "medium":
      return "bg-yellow-100 text-yellow-700";
    case "hard":
      return "bg-orange-100 text-orange-700";
    case "expert":
      return "bg-red-100 text-red-700";
    default:
      return "bg-slate-100 text-slate-700";
  }
};

const getScoreColor = (score: number) => {
  if (score >= 80) return "text-emerald-600";
  if (score >= 60) return "text-yellow-600";
  if (score >= 40) return "text-orange-600";
  return "text-red-600";
};

const getScoreBg = (score: number) => {
  if (score >= 80) return "bg-emerald-500";
  if (score >= 60) return "bg-yellow-500";
  if (score >= 40) return "bg-orange-500";
  return "bg-red-500";
};

// ─── Page Component ───────────────────────────────────────
export default function StudentDashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [performance, setPerformance] = useState<PerformanceData | null>(null);
  const [challengeStats, setChallengeStats] = useState<ChallengeData | null>(null);
  const [examHistory, setExamHistory] = useState<any[]>([]);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [realExamPopupOpen, setRealExamPopupOpen] = useState(false);

  const fetchAll = async () => {
    try {
      setLoading(true);
      setError(null);

      // ── Parallel fetch all student data ──
      const [
        performanceRes,
        examHistoryRes,
        challengeQuestionsRes,
      ] = await Promise.allSettled([
        studentApi.getMyPerformance().catch(() => null),
        studentApi.getMyExamHistory().catch(() => []),
        challengeApi.getChallengeQuestions({ limit: 5 }).catch(() => []),
      ]);

      // Extract results
      const perfData = performanceRes.status === "fulfilled" ? performanceRes.value : null;
      const exams = examHistoryRes.status === "fulfilled" ? examHistoryRes.value : [];
      const challenges = challengeQuestionsRes.status === "fulfilled" ? challengeQuestionsRes.value : [];

      setPerformance(perfData);
      setExamHistory(Array.isArray(exams) ? exams : []);
      
      // Build challenge stats from available data
      setChallengeStats({
        active_challenges: challenges.slice(0, 3).map((c: any, idx: number) => ({
          id: c.id || idx,
          name: c.topic_name || `Challenge ${idx + 1}`,
          progress: 0, // Real progress would come from challenge attempt data
          total: c.question_count || 10,
          difficulty: c.difficulty || "medium",
        })),
        completed_challenges: 0, // Will be populated when challenge API provides this data
        total_points: perfData?.total_points || 0,
        rank: 0, // Will be populated when leaderboard API provides this data
      });

      setLastUpdated(new Date());
    } catch (err: any) {
      console.error("Student dashboard fetch error:", err);
      setError(err?.message || "Failed to load student data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  // Check for eligible Real Exams on load (show popup once per session)
  useEffect(() => {
    const checkEligibleRealExams = async () => {
      try {
        const allExams = await examApi.getAvailable();
        const now = new Date();

        const eligible = allExams.filter((exam: any) => {
          const isRealExam =
            exam.category?.slug === "real-exam" || exam.category?.is_real_exam === true;

          if (!isRealExam) return false;
          if (exam.is_active === false) return false;
          if (exam.active_from && new Date(exam.active_from) > now) return false;
          if (exam.active_until && new Date(exam.active_until) < now) return false;
          if (exam.user_attempted) return false;

          return true;
        });

        // Show popup if there are eligible exams and user hasn't dismissed this session
        if (eligible.length > 0 && !sessionStorage.getItem('realExamPopupDismissed')) {
          setRealExamPopupOpen(true);
        }
      } catch (err) {
        console.error("Failed to check eligible Real Exams:", err);
      }
    };

    checkEligibleRealExams();
  }, []);

  // ── Computed Stats ──
  const stats = useMemo(() => {
    if (!performance) return null;
    
    return {
      overallScore: performance.overall_score || 0,
      totalAttempts: performance.total_attempts || examHistory.length || 0,
      averageScore: performance.average_score || 0,
      improvementRate: performance.improvement_rate || 0,
      strongestTopic: performance.strongest_topic || "N/A",
      weakestTopic: performance.weakest_topic || "N/A",
    };
  }, [performance, examHistory]);

  // ── Topic Performance Data for Chart ──
  const topicChartData = useMemo(() => {
    if (!performance?.topic_performance) return [];
    return performance.topic_performance.slice(0, 6).map((topic) => ({
      name: topic.topic_name.length > 15 ? topic.topic_name.substring(0, 15) + "..." : topic.topic_name,
      accuracy: Math.round(topic.accuracy_rate * 100),
      questions: topic.total_questions,
    }));
  }, [performance]);

  // ── Exam History Data for Chart ──
  const examChartData = useMemo(() => {
    return examHistory.slice(0, 6).map((exam, idx) => ({
      name: exam.exam_title || `Exam ${idx + 1}`,
      score: exam.score || exam.total_score || 0,
      fullMark: exam.full_mark || exam.total_points || 100,
    }));
  }, [examHistory]);

  // ── Loading State ──
  if (loading) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-slate-500">Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  // ── Error State ──
  if (error) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-4 max-w-md text-center">
          <div className="rounded-full bg-red-100 p-4">
            <TargetIcon className="h-8 w-8 text-red-500" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Failed to Load Dashboard</h3>
            <p className="text-sm text-slate-500 mt-2">{error}</p>
          </div>
          <Button onClick={fetchAll}>
            <RefreshCw className="mr-2 h-4 w-4" /> Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Real Exam Popup */}
      <RealExamPopup
        open={realExamPopupOpen}
        onOpenChange={(open) => {
          setRealExamPopupOpen(open);
          if (!open) {
            sessionStorage.setItem('realExamPopupDismissed', 'true');
          }
        }}
        onExamStart={(examId) => {
          router.push(`/student/exams/secure-exam/${examId}`);
        }}
      />

      {/* Page Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Trophy className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">My Performance</h1>
          </div>
          <p className="text-slate-500 mt-1">Track your progress, challenges, and achievements.</p>
        </div>
        <div className="flex items-center gap-3 mt-4 sm:mt-0">
          {lastUpdated && (
            <span className="text-sm text-slate-500">
              Updated: {lastUpdated.toLocaleTimeString()}
            </span>
          )}
          <Button variant="outline" size="sm" onClick={fetchAll} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Stats Overview */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Overall Score */}
          <Card className="shadow-sm border-slate-200/60">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-1">Overall Score</p>
                  <p className={`text-3xl font-bold ${getScoreColor(stats.overallScore)}`}>
                    {stats.overallScore}%
                  </p>
                  {stats.improvementRate > 0 && (
                    <div className="flex items-center gap-1 mt-2 text-emerald-600 text-sm">
                      <TrendingUp className="h-4 w-4" />
                      <span>+{stats.improvementRate}%</span>
                    </div>
                  )}
                </div>
                <div className={`p-3 rounded-xl ${getScoreBg(stats.overallScore)} bg-opacity-10`}>
                  <Target className="h-6 w-6 text-white" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Total Attempts */}
          <Card className="shadow-sm border-slate-200/60">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-1">Exams Taken</p>
                  <p className="text-3xl font-bold text-slate-900">{stats.totalAttempts}</p>
                </div>
                <div className="p-3 rounded-xl bg-purple-500 bg-opacity-10">
                  <BookOpen className="h-6 w-6 text-[#594fb6]" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Average Score */}
          <Card className="shadow-sm border-slate-200/60">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-1">Average Score</p>
                  <p className={`text-3xl font-bold ${getScoreColor(stats.averageScore)}`}>
                    {stats.averageScore}%
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-violet-500 bg-opacity-10">
                  <BarChart3 className="h-6 w-6 text-violet-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Challenge Stats */}
          {challengeStats && (
            <Card className="shadow-sm border-slate-200/60">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-500 mb-1">Challenge Points</p>
                    <p className="text-3xl font-bold text-slate-900">{challengeStats.total_points}</p>
                    <p className="text-xs text-slate-400 mt-1">Rank #{challengeStats.rank}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-500 bg-opacity-10">
                    <Zap className="h-6 w-6 text-amber-600" />
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Topic Performance */}
      {topicChartData.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <StudentDashboardCharts topicChartData={topicChartData} />

          {/* Strongest & Weakest Topics */}
          <Card className="shadow-sm border-slate-200/60">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg font-semibold text-slate-900">Topic Insights</CardTitle>
              <p className="text-sm text-slate-500 mt-1">Your strengths and areas to improve</p>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="p-4 bg-emerald-50 rounded-lg border border-emerald-100">
                  <div className="flex items-center gap-2 mb-2">
                    <Award className="h-5 w-5 text-emerald-600" />
                    <span className="font-semibold text-emerald-900">Strongest Topic</span>
                  </div>
                  <p className="text-lg font-medium text-emerald-800">{stats?.strongestTopic || "N/A"}</p>
                </div>
                
                <div className="p-4 bg-orange-50 rounded-lg border border-orange-100">
                  <div className="flex items-center gap-2 mb-2">
                    <TargetIcon className="h-5 w-5 text-orange-600" />
                    <span className="font-semibold text-orange-900">Focus Area</span>
                  </div>
                  <p className="text-lg font-medium text-orange-800">{stats?.weakestTopic || "N/A"}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Active Challenges */}
      {challengeStats?.active_challenges && challengeStats.active_challenges.length > 0 && (
        <Card className="shadow-sm border-slate-200/60">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg font-semibold text-slate-900">Active Challenges</CardTitle>
                <p className="text-sm text-slate-500 mt-1">Complete challenges to earn points</p>
              </div>
              <Button variant="outline" size="sm" className="text-primary border-primary">
                View All
                <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {challengeStats.active_challenges.map((challenge) => (
                <div key={challenge.id} className="p-4 border border-slate-100 rounded-lg">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-primary/10 rounded-lg">
                        <Zap className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900">{challenge.name}</p>
                        <Badge className={getDifficultyColor(challenge.difficulty)}>
                          {challenge.difficulty}
                        </Badge>
                      </div>
                    </div>
                    <span className="text-sm font-medium text-slate-600">
                      {challenge.progress} / {challenge.total}
                    </span>
                  </div>
                  <Progress value={(challenge.progress / challenge.total) * 100} className="h-2" />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recent Exam History */}
      {examHistory.length > 0 && (
        <Card className="shadow-sm border-slate-200/60">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg font-semibold text-slate-900">Recent Exam History</CardTitle>
                <p className="text-sm text-slate-500 mt-1">Your last {examHistory.length} exams</p>
              </div>
              <Button variant="outline" size="sm" className="text-primary border-primary">
                View All
                <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {examHistory.slice(0, 5).map((exam, idx) => {
                const isRealExam = exam.category?.slug === 'real-exam' || exam.category?.is_real_exam === true;
                const attempted = exam.user_attempted || exam.attempt_count > 0;

                return (
                  <div key={exam.id || idx} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold ${getScoreBg(exam.score || 0)}`}>
                        {exam.score || 0}%
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-slate-900">{exam.exam_title || `Exam ${idx + 1}`}</p>
                          {isRealExam && <Badge className="bg-purple-100 text-purple-700 text-xs">Real Exam</Badge>}
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <p className="text-sm text-slate-500">
                            {exam.completed_at ? new Date(exam.completed_at).toLocaleDateString() : "Recent"}
                          </p>
                          {isRealExam && attempted && (
                            <Badge variant="secondary" className="text-xs">Attempted — No Retakes</Badge>
                          )}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="h-5 w-5 text-slate-400" />
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
