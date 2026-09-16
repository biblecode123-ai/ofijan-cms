"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { studyAdminApi, studentApi } from "@/lib/api";
import {
  ArrowLeft, User, BookOpen, CheckCircle, Clock, Brain, Target, XCircle,
  BarChart3, Zap, Award, Calendar
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

const StatCard = ({ icon: Icon, label, value, color }: {
  icon: any; label: string; value: string | number; color: string;
}) => (
  <Card className="border-0 shadow-sm rounded-2xl">
    <CardContent className="p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500 mb-1">{label}</p>
          <p className="text-3xl font-bold text-slate-900">{value}</p>
        </div>
        <div className={`p-3 rounded-xl ${color} text-white`}>
          <Icon className="h-6 w-6" />
        </div>
      </div>
    </CardContent>
  </Card>
);

export default function StudentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const studentId = Number(params.id);

  const [insights, setInsights] = useState<any>(null);
  const [examPerformance, setExamPerformance] = useState<any>(null);
  const [performanceLoading, setPerformanceLoading] = useState(false);
  const [performanceError, setPerformanceError] = useState("");
  const [loading, setLoading] = useState(true);

  const loadExamPerformance = async () => {
    if (!studentId) return;
    try {
      setPerformanceLoading(true);
      setPerformanceError("");
      const response: any = await studentApi.getStudentPerformance(studentId);
      setExamPerformance(response?.data ?? response);
    } catch (err: any) {
      setPerformanceError(err.message || "Failed to load exam performance");
    } finally {
      setPerformanceLoading(false);
    }
  };

  useEffect(() => {
    const fetchInsights = async () => {
      if (!studentId) return;
      try {
        setLoading(true);
        const response: any = await studyAdminApi.getStudentInsights(studentId);
        setInsights(response?.data ?? response);
      } catch (err: any) {
        toast.error(err.message || "Failed to load student insights");
      } finally {
        setLoading(false);
      }
    };
    fetchInsights();
  }, [studentId]);

  if (loading) {
    return (
      <div className="space-y-6 max-w-5xl mx-auto p-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-10 w-full max-w-xs" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-28 w-full rounded-2xl" />)}
        </div>
        <Skeleton className="h-64 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  const stats = {
    activePlans: insights?.active_plans ?? insights?.active_plans_count ?? 0,
    tasksCompleted: insights?.total_tasks_completed ?? insights?.completed_tasks ?? 0,
    missedTasks: insights?.missed_tasks ?? 0,
    totalHours: insights?.total_study_hours ?? insights?.study_hours ?? 0,
    quizAvgScore: insights?.quiz_avg_score ?? insights?.average_score ?? 0,
  };

  const upcomingTasks: any[] = insights?.upcoming_tasks ?? [];
  const recentQuizzes: any[] = insights?.recent_quizzes ?? [];
  const strongestTopics: any[] = insights?.strongest_topics ?? [];
  const weakestTopics: any[] = insights?.weakest_topics ?? [];

  return (
    <div className="space-y-6 max-w-5xl mx-auto p-4">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => router.push("/admin/students")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <User className="h-6 w-6 text-[#594fb6]" />
            Student Detail
          </h2>
          <p className="text-sm text-slate-500">Student ID: #{studentId}</p>
        </div>
      </div>

      <Tabs defaultValue="insights" className="space-y-6" onValueChange={(v) => { if (v === "performance" && !examPerformance && !performanceLoading) loadExamPerformance(); }}>
        <TabsList>
          <TabsTrigger value="insights" className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            Profile Insights
          </TabsTrigger>
          <TabsTrigger value="performance" className="flex items-center gap-2">
            <Target className="h-4 w-4" />
            Exam Performance
          </TabsTrigger>
        </TabsList>

        <TabsContent value="performance" className="space-y-6">
          {performanceLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-28 w-full rounded-2xl" />
              <Skeleton className="h-64 w-full rounded-2xl" />
            </div>
          ) : performanceError ? (
            <Card className="border-0 shadow-sm rounded-2xl">
              <CardContent className="py-12 text-center">
                <p className="text-red-500 mb-3">{performanceError}</p>
                <Button variant="outline" onClick={loadExamPerformance}>Try Again</Button>
              </CardContent>
            </Card>
          ) : !examPerformance || !examPerformance.overall_performance ? (
            <Card className="border-0 shadow-sm rounded-2xl">
              <CardContent className="py-12 text-center text-slate-400">
                <p>No exam performance data available for this student yet.</p>
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard icon={Target} label="Questions Attempted" value={examPerformance.overall_performance.total_questions_attempted ?? 0} color="bg-blue-500" />
                <StatCard icon={CheckCircle} label="Correct" value={examPerformance.overall_performance.correct_answers ?? 0} color="bg-emerald-500" />
                <StatCard icon={XCircle} label="Wrong" value={examPerformance.overall_performance.wrong_answers ?? 0} color="bg-red-500" />
                <StatCard icon={BarChart3} label="Accuracy" value={`${examPerformance.overall_performance.accuracy_percentage ?? 0}%`} color="bg-violet-500" />
              </div>

              <Card className="border-0 shadow-sm rounded-2xl">
                <CardHeader>
                  <CardTitle className="text-base">Topic Performance</CardTitle>
                </CardHeader>
                <CardContent>
                  {Array.isArray(examPerformance.topic_analysis) && examPerformance.topic_analysis.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
                            <th className="py-2 pr-4">Topic</th>
                            <th className="py-2 pr-4">Questions</th>
                            <th className="py-2 pr-4">Correct</th>
                            <th className="py-2">Accuracy</th>
                          </tr>
                        </thead>
                        <tbody>
                          {examPerformance.topic_analysis.map((t: any, i: number) => (
                            <tr key={i} className="border-b border-slate-50">
                              <td className="py-2 pr-4 font-medium text-slate-700">{t.topic ?? "Not Specified"}</td>
                              <td className="py-2 pr-4 text-slate-500">{t.total_attempted ?? 0}</td>
                              <td className="py-2 pr-4 text-emerald-600">{t.correct_count ?? 0}</td>
                              <td className="py-2 font-medium">{t.accuracy_percentage ?? 0}%</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-400 py-4 text-center">No topic performance data available yet.</p>
                  )}
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card className="border-0 shadow-sm rounded-2xl">
                  <CardHeader><CardTitle className="text-base text-emerald-700">Strong Topics</CardTitle></CardHeader>
                  <CardContent className="space-y-2">
                    {Array.isArray(examPerformance.strong_topics) && examPerformance.strong_topics.length > 0 ? (
                      examPerformance.strong_topics.slice(0, 8).map((t: any, i: number) => (
                        <div key={i} className="flex items-center justify-between text-sm">
                          <span className="text-slate-700">{t.topic ?? "Not Specified"}</span>
                          <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">{t.accuracy_percentage ?? 0}%</Badge>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-slate-400">Not enough data yet.</p>
                    )}
                  </CardContent>
                </Card>

                <Card className="border-0 shadow-sm rounded-2xl">
                  <CardHeader><CardTitle className="text-base text-red-700">Needs Improvement</CardTitle></CardHeader>
                  <CardContent className="space-y-2">
                    {Array.isArray(examPerformance.weak_topics) && examPerformance.weak_topics.length > 0 ? (
                      examPerformance.weak_topics.slice(0, 8).map((t: any, i: number) => (
                        <div key={i} className="flex items-center justify-between text-sm">
                          <span className="text-slate-700">{t.topic ?? "Not Specified"}</span>
                          <Badge className="bg-red-100 text-red-700 hover:bg-red-100">{t.accuracy_percentage ?? 0}%</Badge>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-slate-400">Not enough data yet.</p>
                    )}
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </TabsContent>

        <TabsContent value="insights" className="space-y-6">
          {insights ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <StatCard
                  icon={BookOpen}
                  label="Active Study Plans"
                  value={stats.activePlans}
                  color="bg-blue-500"
                />
                <StatCard
                  icon={CheckCircle}
                  label="Tasks Completed"
                  value={stats.tasksCompleted}
                  color="bg-emerald-500"
                />
                <StatCard
                  icon={Clock}
                  label="Missed Tasks"
                  value={stats.missedTasks}
                  color="bg-red-500"
                />
                <StatCard
                  icon={Clock}
                  label="Study Hours"
                  value={Number(stats.totalHours).toFixed(1)}
                  color="bg-violet-500"
                />
                <StatCard
                  icon={Award}
                  label="Quiz Avg Score"
                  value={`${Number(stats.quizAvgScore).toFixed(0)}%`}
                  color="bg-amber-500"
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="border-0 shadow-sm rounded-2xl">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
                      <Target className="h-5 w-5 text-[#594fb6]" />
                      Upcoming Tasks
                    </CardTitle>
                    <CardDescription>Next 5 scheduled tasks</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {upcomingTasks.length > 0 ? (
                      <div className="space-y-3">
                        {upcomingTasks.slice(0, 5).map((task: any, i: number) => (
                          <div key={task.id ?? i} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="p-2 rounded-lg bg-white border border-slate-200 shrink-0">
                                <Calendar className="h-4 w-4 text-slate-500" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-slate-900 truncate">
                                  {task.title ?? `Task #${task.id}`}
                                </p>
                                {task.scheduled_date && (
                                  <p className="text-xs text-slate-500">
                                    {new Date(task.scheduled_date).toLocaleDateString()}
                                  </p>
                                )}
                              </div>
                            </div>
                            {task.status && (
                              <Badge variant="outline" className="shrink-0 capitalize">
                                {task.status.replace(/_/g, " ")}
                              </Badge>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="py-8 text-center text-sm text-slate-400">
                        No upcoming tasks
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card className="border-0 shadow-sm rounded-2xl">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
                      <Brain className="h-5 w-5 text-[#594fb6]" />
                      Recent Quiz Results
                    </CardTitle>
                    <CardDescription>Last 5 quiz attempts</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {recentQuizzes.length > 0 ? (
                      <div className="space-y-3">
                        {recentQuizzes.slice(0, 5).map((quiz: any, i: number) => {
                          const score = quiz.score ?? 0;
                          const total = quiz.total ?? quiz.size ?? 0;
                          const percentage = quiz.percentage ?? (total > 0 ? Math.round((score / total) * 100) : 0);
                          return (
                            <div key={quiz.id ?? i} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="p-2 rounded-lg bg-white border border-slate-200 shrink-0">
                                  <Zap className="h-4 w-4 text-amber-500" />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-slate-900 truncate">
                                    {quiz.title ?? quiz.quiz_title ?? `Quiz #${quiz.id}`}
                                  </p>
                                  <p className="text-xs text-slate-500">
                                    Score: {score}/{total}
                                  </p>
                                </div>
                              </div>
                              <Badge className={`shrink-0 ${percentage >= 70 ? "bg-green-100 text-green-700" : percentage >= 40 ? "bg-yellow-100 text-yellow-700" : "bg-red-100 text-red-700"}`}>
                                {percentage}%
                              </Badge>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="py-8 text-center text-sm text-slate-400">
                        No quiz results yet
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="border-0 shadow-sm rounded-2xl">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
                      <Zap className="h-5 w-5 text-green-500" />
                      Strongest Topics
                    </CardTitle>
                    <CardDescription>Topics with highest mastery scores</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {strongestTopics.length > 0 ? (
                      <div className="space-y-3">
                        {strongestTopics.slice(0, 5).map((topic: any, i: number) => (
                          <div key={topic.id ?? i} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="p-2 rounded-lg bg-white border border-slate-200 shrink-0">
                                <Zap className="h-4 w-4 text-green-500" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-slate-900 truncate">
                                  {topic.topic_name ?? topic.name ?? `Topic #${topic.id}`}
                                </p>
                                {topic.course_name && (
                                  <p className="text-xs text-slate-500">
                                    {topic.course_name}
                                  </p>
                                )}
                              </div>
                            </div>
                            <Badge className="shrink-0 bg-green-100 text-green-700 border-green-200">
                              {topic.mastery_score ?? topic.score ?? 0}%
                            </Badge>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="py-8 text-center text-sm text-slate-400">
                        No topic mastery data available
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card className="border-0 shadow-sm rounded-2xl">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
                      <Target className="h-5 w-5 text-red-500" />
                      Weakest Topics
                    </CardTitle>
                    <CardDescription>Topics needing improvement</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {weakestTopics.length > 0 ? (
                      <div className="space-y-3">
                        {weakestTopics.slice(0, 5).map((topic: any, i: number) => (
                          <div key={topic.id ?? i} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="p-2 rounded-lg bg-white border border-slate-200 shrink-0">
                                <Target className="h-4 w-4 text-red-500" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-slate-900 truncate">
                                  {topic.topic_name ?? topic.name ?? `Topic #${topic.id}`}
                                </p>
                                {topic.course_name && (
                                  <p className="text-xs text-slate-500">
                                    {topic.course_name}
                                  </p>
                                )}
                              </div>
                            </div>
                            <Badge className="shrink-0 bg-red-100 text-red-700 border-red-200">
                              {topic.mastery_score ?? topic.score ?? 0}%
                            </Badge>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="py-8 text-center text-sm text-slate-400">
                        No topic mastery data available
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </>
          ) : (
            <Card className="border-0 shadow-sm rounded-2xl">
              <CardContent className="py-12 text-center text-slate-400">
                <p>No insights data available for this student.</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
