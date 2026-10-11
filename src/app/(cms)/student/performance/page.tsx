"use client";

import React, { useEffect, useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Trophy,
  Target,
  TrendingUp,
  BookOpen,
  Clock,
  BarChart3,
  Award,
  ChevronRight,
  Loader2,
  RefreshCw,
  Search,
  Filter,
  X,
  CheckCircle,
  XCircle,
  AlertCircle,
  Eye,
} from "lucide-react";
import { studentApi } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────
interface RealExamOverview {
  total_attempts: number;
  completed_attempts: number;
  passed_exams: number;
  failed_exams: number;
  average_score: number;
  total_correct: number;
  total_incorrect: number;
  total_unanswered: number;
}

interface RealExamAttempt {
  attempt_id: number;
  exam_name: string;
  exam_category: string;
  department: string | null;
  university: string | null;
  attempt_date: string;
  duration: number | null;
  total_questions: number;
  answered: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  score: number;
  maximum_marks: number;
  percentage: number;
  pass_mark: number;
  result: string;
  status: string;
  attempt_status: string;
}

interface RealExamHistoryResponse {
  data: RealExamAttempt[];
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
}

interface DetailedExamResult {
  exam_title: string;
  exam_category: string;
  department: string | null;
  university: string | null;
  exam_date: string;
  start_time: string;
  end_time: string | null;
  duration: number | null;
  allowed_duration: number | null;
  status: string;
  pass_mark: number;
  score: number;
  maximum_marks: number;
  percentage: number;
  passed: boolean;
  time_expired: boolean;
  total_questions: number;
  answered: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  marks_obtained: number;
  marks_lost: number;
  questions: QuestionDetail[];
  message?: string;
}

interface QuestionDetail {
  question_number: number;
  question_id: number;
  question_text: string;
  question_type: string;
  options: Array<{
    id: number;
    option_text: string;
    is_selected: boolean;
    is_correct: boolean;
  }>;
  selected_answer: number | null;
  correct_answer: number | null;
  answer_status: "correct" | "incorrect" | "unanswered";
  points_awarded: number;
  max_points: number;
  explanation: string | null;
  topic: string | null;
}

// ─── Helper Functions ─────────────────────────────────────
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

const getResultBadge = (result: string) => {
  if (result === "Passed") {
    return <Badge className="bg-emerald-100 text-emerald-700">Passed</Badge>;
  }
  if (result === "Failed") {
    return <Badge className="bg-red-100 text-red-700">Failed</Badge>;
  }
  return <Badge variant="secondary">{result}</Badge>;
};

const getStatusBadge = (status: string) => {
  switch (status) {
    case "Submitted":
      return <Badge className="bg-blue-100 text-blue-700">Submitted</Badge>;
    case "Expired":
      return <Badge className="bg-orange-100 text-orange-700">Expired</Badge>;
    case "In Progress":
      return <Badge className="bg-yellow-100 text-yellow-700">In Progress</Badge>;
    case "Locked":
      return <Badge className="bg-red-100 text-red-700">Locked</Badge>;
    default:
      return <Badge variant="secondary">{status}</Badge>;
  }
};

const formatDuration = (seconds: number | null) => {
  if (!seconds) return "N/A";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hours > 0) {
    return `${hours}h ${minutes}m ${secs}s`;
  }
  return `${minutes}m ${secs}s`;
};

// ─── Page Component ───────────────────────────────────────
export default function StudentPerformancePage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [overview, setOverview] = useState<RealExamOverview | null>(null);
  const [history, setHistory] = useState<RealExamAttempt[]>([]);
  const [selectedAttempt, setSelectedAttempt] = useState<RealExamAttempt | null>(null);
  const [detailedResult, setDetailedResult] = useState<DetailedExamResult | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Pagination and filters
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const fetchOverview = async () => {
    try {
      const data = await studentApi.getRealExamOverview();
      setOverview(data);
    } catch (err: any) {
      console.error("Failed to fetch overview:", err);
      // Don't set error for overview - allow page to load
    }
  };

  const fetchHistory = async (page: number = 1) => {
    try {
      const params: any = { page, per_page: 15 };
      if (statusFilter) params.status = statusFilter;
      if (searchTerm) params.search = searchTerm;

      const data: RealExamHistoryResponse = await studentApi.getRealExamHistory(params);
      setHistory(data.data);
      setCurrentPage(data.current_page);
      setTotalPages(data.last_page);
      setTotal(data.total);
    } catch (err: any) {
      console.error("Failed to fetch history:", err);
      setError(err?.message || "Failed to load exam history.");
    }
  };

  const fetchAll = async () => {
    try {
      setLoading(true);
      setError(null);

      await Promise.allSettled([
        fetchOverview(),
        fetchHistory(1),
      ]);

      setLastUpdated(new Date());
    } catch (err: any) {
      console.error("Performance page fetch error:", err);
      setError(err?.message || "Failed to load performance data.");
    } finally {
      setLoading(false);
    }
  };

  const fetchDetailedResult = async (attemptId: number) => {
    try {
      setLoadingDetail(true);
      const data = await studentApi.getRealExamResult(attemptId);
      setDetailedResult(data);
    } catch (err: any) {
      console.error("Failed to fetch detailed result:", err);
      setError(err?.message || "Failed to load detailed result.");
    } finally {
      setLoadingDetail(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  useEffect(() => {
    if (!loading) {
      fetchHistory(1);
    }
  }, [statusFilter, searchTerm]);

  const handleViewDetail = (attempt: RealExamAttempt) => {
    setSelectedAttempt(attempt);
    fetchDetailedResult(attempt.attempt_id);
  };

  const handleBackToList = () => {
    setSelectedAttempt(null);
    setDetailedResult(null);
  };

  // ── Loading State ──
  if (loading) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-slate-500">Loading your performance...</p>
        </div>
      </div>
    );
  }

  // ── Error State ──
  if (error && !overview && history.length === 0) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-4 max-w-md text-center">
          <div className="rounded-full bg-red-100 p-4">
            <Target className="h-8 w-8 text-red-500" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Failed to Load Performance</h3>
            <p className="text-sm text-slate-500 mt-2">{error}</p>
          </div>
          <Button onClick={fetchAll}>
            <RefreshCw className="mr-2 h-4 w-4" /> Retry
          </Button>
        </div>
      </div>
    );
  }

  // ── Detailed Result View ──
  if (selectedAttempt && detailedResult) {
    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="outline" onClick={handleBackToList}>
            <ChevronRight className="mr-2 h-4 w-4 rotate-180" /> Back to History
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Exam Result Details</h1>
            <p className="text-slate-500 mt-1">{detailedResult.exam_title}</p>
          </div>
        </div>

        {/* In Progress Warning */}
        {detailedResult.message && (
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Exam In Progress</AlertTitle>
            <AlertDescription>{detailedResult.message}</AlertDescription>
          </Alert>
        )}

        {!detailedResult.message && (
          <>
            {/* Exam Information */}
            <Card className="shadow-sm border-slate-200/60">
              <CardHeader>
                <CardTitle className="text-lg font-semibold text-slate-900">Exam Information</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <p className="text-sm font-medium text-slate-500">Exam Title</p>
                    <p className="text-sm font-semibold text-slate-900">{detailedResult.exam_title}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-500">Category</p>
                    <p className="text-sm font-semibold text-slate-900">{detailedResult.exam_category}</p>
                  </div>
                  {detailedResult.department && (
                    <div>
                      <p className="text-sm font-medium text-slate-500">Department</p>
                      <p className="text-sm font-semibold text-slate-900">{detailedResult.department}</p>
                    </div>
                  )}
                  {detailedResult.university && (
                    <div>
                      <p className="text-sm font-medium text-slate-500">University</p>
                      <p className="text-sm font-semibold text-slate-900">{detailedResult.university}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-sm font-medium text-slate-500">Exam Date</p>
                    <p className="text-sm font-semibold text-slate-900">
                      {new Date(detailedResult.exam_date).toLocaleDateString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-500">Start Time</p>
                    <p className="text-sm font-semibold text-slate-900">
                      {new Date(detailedResult.start_time).toLocaleString()}
                    </p>
                  </div>
                  {detailedResult.end_time && (
                    <div>
                      <p className="text-sm font-medium text-slate-500">End Time</p>
                      <p className="text-sm font-semibold text-slate-900">
                        {new Date(detailedResult.end_time).toLocaleString()}
                      </p>
                    </div>
                  )}
                  <div>
                    <p className="text-sm font-medium text-slate-500">Duration</p>
                    <p className="text-sm font-semibold text-slate-900">
                      {formatDuration(detailedResult.duration)}
                    </p>
                  </div>
                  {detailedResult.allowed_duration && (
                    <div>
                      <p className="text-sm font-medium text-slate-500">Allowed Duration</p>
                      <p className="text-sm font-semibold text-slate-900">
                        {formatDuration(detailedResult.allowed_duration)}
                      </p>
                    </div>
                  )}
                  <div>
                    <p className="text-sm font-medium text-slate-500">Status</p>
                    <p className="text-sm font-semibold text-slate-900">{detailedResult.status}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-500">Pass Mark</p>
                    <p className="text-sm font-semibold text-slate-900">{detailedResult.pass_mark}%</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-500">Score</p>
                    <p className={`text-sm font-semibold ${getScoreColor(detailedResult.percentage)}`}>
                      {detailedResult.score} / {detailedResult.maximum_marks} ({detailedResult.percentage}%)
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-500">Result</p>
                    <p className="text-sm font-semibold text-slate-900">
                      {detailedResult.passed ? (
                        <span className="text-emerald-600">Passed</span>
                      ) : (
                        <span className="text-red-600">Failed</span>
                      )}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Performance Summary */}
            <Card className="shadow-sm border-slate-200/60">
              <CardHeader>
                <CardTitle className="text-lg font-semibold text-slate-900">Performance Summary</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                  <div className="p-4 bg-slate-50 rounded-lg">
                    <p className="text-sm font-medium text-slate-500">Total Questions</p>
                    <p className="text-2xl font-bold text-slate-900">{detailedResult.total_questions}</p>
                  </div>
                  <div className="p-4 bg-emerald-50 rounded-lg">
                    <p className="text-sm font-medium text-slate-500">Correct</p>
                    <p className="text-2xl font-bold text-emerald-600">{detailedResult.correct}</p>
                  </div>
                  <div className="p-4 bg-red-50 rounded-lg">
                    <p className="text-sm font-medium text-slate-500">Incorrect</p>
                    <p className="text-2xl font-bold text-red-600">{detailedResult.incorrect}</p>
                  </div>
                  <div className="p-4 bg-orange-50 rounded-lg">
                    <p className="text-sm font-medium text-slate-500">Unanswered</p>
                    <p className="text-2xl font-bold text-orange-600">{detailedResult.unanswered}</p>
                  </div>
                  <div className="p-4 bg-blue-50 rounded-lg">
                    <p className="text-sm font-medium text-slate-500">Marks Obtained</p>
                    <p className="text-2xl font-bold text-blue-600">{detailedResult.marks_obtained}</p>
                  </div>
                  <div className="p-4 bg-purple-50 rounded-lg">
                    <p className="text-sm font-medium text-slate-500">Marks Lost</p>
                    <p className="text-2xl font-bold text-purple-600">{detailedResult.marks_lost}</p>
                  </div>
                </div>

                {/* Progress visualization */}
                <div className="mt-6">
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-slate-600">Accuracy</span>
                    <span className="font-semibold text-slate-900">
                      {detailedResult.total_questions > 0
                        ? Math.round((detailedResult.correct / detailedResult.total_questions) * 100)
                        : 0}%
                    </span>
                  </div>
                  <Progress
                    value={
                      detailedResult.total_questions > 0
                        ? (detailedResult.correct / detailedResult.total_questions) * 100
                        : 0
                    }
                    className="h-2"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Question-by-Question Review */}
            <Card className="shadow-sm border-slate-200/60">
              <CardHeader>
                <CardTitle className="text-lg font-semibold text-slate-900">Question-by-Question Review</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {detailedResult.questions.map((question) => (
                    <div key={question.question_id} className="border border-slate-200 rounded-lg p-4">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-sm font-semibold text-slate-700">
                              Q{question.question_number}
                            </span>
                            {question.answer_status === "correct" && (
                              <Badge className="bg-emerald-100 text-emerald-700">
                                <CheckCircle className="h-3 w-3 mr-1" /> Correct
                              </Badge>
                            )}
                            {question.answer_status === "incorrect" && (
                              <Badge className="bg-red-100 text-red-700">
                                <XCircle className="h-3 w-3 mr-1" /> Incorrect
                              </Badge>
                            )}
                            {question.answer_status === "unanswered" && (
                              <Badge className="bg-orange-100 text-orange-700">
                                <AlertCircle className="h-3 w-3 mr-1" /> Unanswered
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-slate-900 mb-2">{question.question_text}</p>
                          {question.topic && (
                            <p className="text-xs text-slate-500">Topic: {question.topic}</p>
                          )}
                        </div>
                        <div className="text-right ml-4">
                          <p className="text-sm font-semibold text-slate-900">
                            {question.points_awarded} / {question.max_points}
                          </p>
                        </div>
                      </div>

                      {/* Options */}
                      {question.options.length > 0 && (
                        <div className="space-y-2 mt-3">
                          {question.options.map((option) => (
                            <div
                              key={option.id}
                              className={`p-2 rounded border text-sm ${
                                option.is_selected
                                  ? option.is_correct
                                    ? "bg-emerald-50 border-emerald-200"
                                    : "bg-red-50 border-red-200"
                                  : option.is_correct
                                  ? "bg-emerald-50 border-emerald-200 border-dashed"
                                  : "bg-slate-50 border-slate-200"
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                {option.is_selected && (
                                  <div className="w-2 h-2 rounded-full bg-primary" />
                                )}
                                <span className="flex-1">{option.option_text}</span>
                                {option.is_correct && !option.is_selected && (
                                  <CheckCircle className="h-4 w-4 text-emerald-600" />
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Explanation */}
                      {question.explanation && (
                        <div className="mt-3 p-3 bg-blue-50 rounded-lg border border-blue-100">
                          <p className="text-sm font-medium text-blue-900 mb-1">Explanation:</p>
                          <p className="text-sm text-blue-800">{question.explanation}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    );
  }

  // ── Main Performance View ──
  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Trophy className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Real Exam Performance</h1>
          </div>
          <p className="text-slate-500 mt-1">Track your Real Exam results and detailed performance analytics.</p>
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

      {/* Real Exam Results Overview */}
      {overview && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="shadow-sm border-slate-200/60">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-1">Total Attempts</p>
                  <p className="text-3xl font-bold text-slate-900">{overview.total_attempts}</p>
                </div>
                <div className="p-3 rounded-xl bg-purple-500 bg-opacity-10">
                  <BookOpen className="h-6 w-6 text-[#594fb6]" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-sm border-slate-200/60">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-1">Completed</p>
                  <p className="text-3xl font-bold text-slate-900">{overview.completed_attempts}</p>
                </div>
                <div className="p-3 rounded-xl bg-blue-500 bg-opacity-10">
                  <CheckCircle className="h-6 w-6 text-blue-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-sm border-slate-200/60">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-1">Passed</p>
                  <p className="text-3xl font-bold text-emerald-600">{overview.passed_exams}</p>
                </div>
                <div className="p-3 rounded-xl bg-emerald-500 bg-opacity-10">
                  <Award className="h-6 w-6 text-emerald-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-sm border-slate-200/60">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-1">Failed</p>
                  <p className="text-3xl font-bold text-red-600">{overview.failed_exams}</p>
                </div>
                <div className="p-3 rounded-xl bg-red-500 bg-opacity-10">
                  <XCircle className="h-6 w-6 text-red-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-sm border-slate-200/60">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-1">Average Score</p>
                  <p className={`text-3xl font-bold ${getScoreColor(overview.average_score)}`}>
                    {overview.average_score}%
                  </p>
                </div>
                <div className={`p-3 rounded-xl ${getScoreBg(overview.average_score)} bg-opacity-10`}>
                  <Target className="h-6 w-6 text-white" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-sm border-slate-200/60">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-1">Total Correct</p>
                  <p className="text-3xl font-bold text-emerald-600">{overview.total_correct}</p>
                </div>
                <div className="p-3 rounded-xl bg-emerald-500 bg-opacity-10">
                  <CheckCircle className="h-6 w-6 text-emerald-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-sm border-slate-200/60">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-1">Total Incorrect</p>
                  <p className="text-3xl font-bold text-red-600">{overview.total_incorrect}</p>
                </div>
                <div className="p-3 rounded-xl bg-red-500 bg-opacity-10">
                  <XCircle className="h-6 w-6 text-red-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-sm border-slate-200/60">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-1">Unanswered</p>
                  <p className="text-3xl font-bold text-orange-600">{overview.total_unanswered}</p>
                </div>
                <div className="p-3 rounded-xl bg-orange-500 bg-opacity-10">
                  <AlertCircle className="h-6 w-6 text-orange-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Empty State */}
      {overview && overview.total_attempts === 0 && (
        <Card className="shadow-sm border-slate-200/60">
          <CardContent className="p-12 text-center">
            <div className="flex flex-col items-center gap-4">
              <div className="p-4 bg-slate-100 rounded-full">
                <BookOpen className="h-8 w-8 text-slate-400" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-slate-900">No Real Exams Attempted Yet</h3>
                <p className="text-sm text-slate-500 mt-2">
                  Your Real Exam performance will appear here after you complete your first exam.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Real Exam Results History */}
      {history.length > 0 && (
        <Card className="shadow-sm border-slate-200/60">
          <CardHeader>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-lg font-semibold text-slate-900">Real Exam History</CardTitle>
                <p className="text-sm text-slate-500 mt-1">
                  {total} total attempts • Showing page {currentPage} of {totalPages}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Search exams..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-9 w-64"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-lg text-sm"
                >
                  <option value="">All Status</option>
                  <option value="submitted">Submitted</option>
                  <option value="active">In Progress</option>
                  <option value="expired">Expired</option>
                </select>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="text-left text-sm font-medium text-slate-500 pb-3">Exam Name</th>
                    <th className="text-left text-sm font-medium text-slate-500 pb-3">Date</th>
                    <th className="text-left text-sm font-medium text-slate-500 pb-3">Score</th>
                    <th className="text-left text-sm font-medium text-slate-500 pb-3">Result</th>
                    <th className="text-left text-sm font-medium text-slate-500 pb-3">Status</th>
                    <th className="text-left text-sm font-medium text-slate-500 pb-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((attempt) => (
                    <tr key={attempt.attempt_id} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="py-3">
                        <div>
                          <p className="text-sm font-medium text-slate-900">{attempt.exam_name}</p>
                          {attempt.department && (
                            <p className="text-xs text-slate-500">{attempt.department}</p>
                          )}
                        </div>
                      </td>
                      <td className="py-3">
                        <p className="text-sm text-slate-600">
                          {new Date(attempt.attempt_date).toLocaleDateString()}
                        </p>
                      </td>
                      <td className="py-3">
                        <p className={`text-sm font-semibold ${getScoreColor(attempt.percentage)}`}>
                          {attempt.percentage}%
                        </p>
                      </td>
                      <td className="py-3">{getResultBadge(attempt.result)}</td>
                      <td className="py-3">{getStatusBadge(attempt.status)}</td>
                      <td className="py-3">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleViewDetail(attempt)}
                          disabled={attempt.attempt_status === "active"}
                        >
                          <Eye className="h-4 w-4 mr-1" /> View
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between mt-4">
                <p className="text-sm text-slate-500">
                  Showing {((currentPage - 1) * 15) + 1} to {Math.min(currentPage * 15, total)} of {total}
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => fetchHistory(currentPage - 1)}
                    disabled={currentPage === 1}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => fetchHistory(currentPage + 1)}
                    disabled={currentPage === totalPages}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
