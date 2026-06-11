"use client";

import React, { useEffect, useState, useCallback } from "react";
import { studyAdminApi } from "@/lib/api";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BarChart3,
  BookOpen,
  Target,
  CheckCircle2,
  BrainCircuit,
  TrendingUp,
  TrendingDown,
} from "lucide-react";

interface Kpi {
  total_plans: number;
  active_plans: number;
  completed_plans: number;
  total_quizzes: number;
  average_score: number;
  completion_rate: number;
}

interface TasksByDay {
  date: string;
  total: number;
  completed: number;
  missed: number;
}

interface DifficultCourse {
  course_name: string;
  average_score: number;
  failure_rate: number;
}

interface DifficultChapter {
  chapter_name: string;
  course_name: string;
  average_score: number;
}

interface WeakTopic {
  topic_name: string;
  mastery_score: number;
}

export default function AdminStudyAnalyticsPage() {
  const [kpi, setKpi] = useState<Kpi | null>(null);
  const [tasksByDay, setTasksByDay] = useState<TasksByDay[]>([]);
  const [difficultCourses, setDifficultCourses] = useState<DifficultCourse[]>([]);
  const [difficultChapters, setDifficultChapters] = useState<DifficultChapter[]>([]);
  const [weakTopics, setWeakTopics] = useState<WeakTopic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    department_id: "",
    date_from: "",
    date_to: "",
  });

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const params: Record<string, any> = {};

      if (filters.department_id && filters.department_id !== "all")
        params.department_id = filters.department_id;
      if (filters.date_from) params.date_from = filters.date_from;
      if (filters.date_to) params.date_to = filters.date_to;

      const response: any = await studyAdminApi.getAnalytics(params);

      setKpi(response?.kpi ?? null);
      setTasksByDay(Array.isArray(response?.tasks_by_day) ? response.tasks_by_day : []);
      setDifficultCourses(Array.isArray(response?.difficult_courses) ? response.difficult_courses : []);
      setDifficultChapters(Array.isArray(response?.difficult_chapters) ? response.difficult_chapters : []);
      setWeakTopics(Array.isArray(response?.weak_topics) ? response.weak_topics : []);
    } catch (err: any) {
      console.error("[StudyAnalytics] Fetch error:", err);
      setError(err.message || "Failed to load analytics data");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const handleRetry = () => {
    fetchAnalytics();
  };

  const kpiCards = kpi
    ? [
        {
          label: "Total Plans",
          value: kpi.total_plans,
          icon: BookOpen,
          bg: "bg-blue-100 text-blue-600",
        },
        {
          label: "Active Plans",
          value: kpi.active_plans,
          icon: Target,
          bg: "bg-emerald-100 text-emerald-600",
        },
        {
          label: "Completed Plans",
          value: kpi.completed_plans,
          icon: CheckCircle2,
          bg: "bg-green-100 text-green-600",
        },
        {
          label: "Total Quizzes",
          value: kpi.total_quizzes,
          icon: BrainCircuit,
          bg: "bg-purple-100 text-purple-600",
        },
        {
          label: "Average Score",
          value: kpi.average_score,
          icon: TrendingUp,
          bg: "bg-amber-100 text-amber-600",
        },
        {
          label: "Completion Rate",
          value: `${kpi.completion_rate}%`,
          icon: TrendingUp,
          bg: "bg-rose-100 text-rose-600",
        },
      ]
    : [];

  if (error) {
    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <BarChart3 className="h-6 w-6 text-[#594fb6]" />
          Study Analytics
        </h2>
        <Card className="shadow-sm border-slate-200/60">
          <CardContent className="flex flex-col items-center justify-center h-64 gap-4">
            <p className="text-red-500">{error}</p>
            <Button onClick={handleRetry} variant="outline" size="sm">
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
        <BarChart3 className="h-6 w-6 text-[#594fb6]" />
        Study Analytics
      </h2>

      <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-700 mb-2">
          <BarChart3 className="h-4 w-4" /> Filters
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              Department
            </label>
            <Select
              value={filters.department_id}
              onValueChange={(val) =>
                setFilters((prev) => ({ ...prev, department_id: val }))
              }
            >
              <SelectTrigger className="h-9">
                <SelectValue placeholder="All Departments" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Departments</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              Date From
            </label>
            <input
              type="date"
              value={filters.date_from}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  date_from: e.target.value,
                }))
              }
              className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#594fb6] disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              Date To
            </label>
            <input
              type="date"
              value={filters.date_to}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  date_to: e.target.value,
                }))
              }
              className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#594fb6] disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>
          <div className="flex items-end">
            <Button
              onClick={fetchAnalytics}
              className="h-9"
              disabled={loading}
            >
              Apply Filters
            </Button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="shadow-sm border-slate-200/60">
              <CardContent className="p-4 sm:p-6">
                <Skeleton className="h-10 w-10 rounded-full mb-3" />
                <Skeleton className="h-4 w-20 mb-2" />
                <Skeleton className="h-8 w-16" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : !kpi ? (
        <Card className="shadow-sm border-slate-200/60">
          <CardContent className="flex items-center justify-center h-64">
            <p className="text-slate-500">No analytics data available</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {kpiCards.map((card, index) => (
              <div
                key={index}
                className="bg-white rounded-xl p-4 sm:p-6 border border-slate-200 shadow-sm"
              >
                <div
                  className={`inline-flex items-center justify-center w-10 h-10 rounded-full ${card.bg} mb-3`}
                >
                  <card.icon className="h-5 w-5" />
                </div>
                <p className="text-xs sm:text-sm font-medium text-slate-500 truncate">
                  {card.label}
                </p>
                <p className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">
                  {card.value}
                </p>
              </div>
            ))}
          </div>

          <Card className="shadow-sm border-slate-200/60">
            <CardHeader>
              <CardTitle className="text-lg font-semibold text-slate-800">
                Tasks By Day
              </CardTitle>
            </CardHeader>
            <CardContent>
              {tasksByDay.length === 0 ? (
                <p className="text-slate-500 text-sm">No tasks by day data available</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200">
                        <th className="text-left py-3 px-4 font-semibold text-slate-700">
                          Date
                        </th>
                        <th className="text-left py-3 px-4 font-semibold text-slate-700">
                          Total Tasks
                        </th>
                        <th className="text-left py-3 px-4 font-semibold text-slate-700">
                          Completed
                        </th>
                        <th className="text-left py-3 px-4 font-semibold text-slate-700">
                          Missed
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {tasksByDay.map((day, index) => (
                        <tr
                          key={index}
                          className="border-b border-slate-100 hover:bg-slate-50"
                        >
                          <td className="py-3 px-4 text-slate-700">
                            {day.date
                              ? new Date(day.date).toLocaleDateString()
                              : "-"}
                          </td>
                          <td className="py-3 px-4 text-slate-700">
                            {day.total ?? 0}
                          </td>
                          <td className="py-3 px-4 text-green-600 font-medium">
                            {day.completed ?? 0}
                          </td>
                          <td className="py-3 px-4 text-red-600 font-medium">
                            {day.missed ?? 0}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="shadow-sm border-slate-200/60">
              <CardHeader>
                <CardTitle className="text-lg font-semibold text-slate-800">
                  Most Difficult Courses
                </CardTitle>
              </CardHeader>
              <CardContent>
                {difficultCourses.length === 0 ? (
                  <p className="text-slate-500 text-sm">No course data available</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-200">
                          <th className="text-left py-3 px-4 font-semibold text-slate-700">
                            Course Name
                          </th>
                          <th className="text-left py-3 px-4 font-semibold text-slate-700">
                            Avg Score
                          </th>
                          <th className="text-left py-3 px-4 font-semibold text-slate-700">
                            Failure Rate
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {difficultCourses.map((course, index) => (
                          <tr
                            key={index}
                            className="border-b border-slate-100 hover:bg-slate-50"
                          >
                            <td className="py-3 px-4 text-slate-700 font-medium">
                              {course.course_name}
                            </td>
                            <td className="py-3 px-4 text-slate-700">
                              {course.average_score.toFixed(1)}%
                            </td>
                            <td className="py-3 px-4 text-red-600 font-medium">
                              {course.failure_rate.toFixed(1)}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="shadow-sm border-slate-200/60">
              <CardHeader>
                <CardTitle className="text-lg font-semibold text-slate-800">
                  Most Difficult Chapters
                </CardTitle>
              </CardHeader>
              <CardContent>
                {difficultChapters.length === 0 ? (
                  <p className="text-slate-500 text-sm">No chapter data available</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-200">
                          <th className="text-left py-3 px-4 font-semibold text-slate-700">
                            Chapter
                          </th>
                          <th className="text-left py-3 px-4 font-semibold text-slate-700">
                            Course
                          </th>
                          <th className="text-left py-3 px-4 font-semibold text-slate-700">
                            Avg Score
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {difficultChapters.map((chapter, index) => (
                          <tr
                            key={index}
                            className="border-b border-slate-100 hover:bg-slate-50"
                          >
                            <td className="py-3 px-4 text-slate-700 font-medium">
                              {chapter.chapter_name}
                            </td>
                            <td className="py-3 px-4 text-slate-500 text-sm">
                              {chapter.course_name}
                            </td>
                            <td className="py-3 px-4 text-slate-700">
                              {chapter.average_score.toFixed(1)}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card className="shadow-sm border-slate-200/60">
            <CardHeader>
              <CardTitle className="text-lg font-semibold text-slate-800">
                Weakest Topics
              </CardTitle>
            </CardHeader>
            <CardContent>
              {weakTopics.length === 0 ? (
                <p className="text-slate-500 text-sm">No topic data available</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200">
                        <th className="text-left py-3 px-4 font-semibold text-slate-700">
                          Topic
                        </th>
                        <th className="text-left py-3 px-4 font-semibold text-slate-700">
                          Mastery Score
                        </th>
                        <th className="text-left py-3 px-4 font-semibold text-slate-700">
                          Proficiency Level
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {weakTopics.map((topic, index) => (
                        <tr
                          key={index}
                          className="border-b border-slate-100 hover:bg-slate-50"
                        >
                          <td className="py-3 px-4 text-slate-700 font-medium">
                            {topic.topic_name}
                          </td>
                          <td className="py-3 px-4 text-slate-700">
                            {topic.mastery_score.toFixed(1)}%
                          </td>
                          <td className="py-3 px-4">
                            <Badge
                              variant="outline"
                              className={
                                topic.mastery_score >= 70
                                  ? "bg-green-100 text-green-700 border-green-200"
                                  : topic.mastery_score >= 50
                                  ? "bg-yellow-100 text-yellow-700 border-yellow-200"
                                  : "bg-red-100 text-red-700 border-red-200"
                              }
                            >
                              {topic.mastery_score >= 70
                                ? "Proficient"
                                : topic.mastery_score >= 50
                                ? "Developing"
                                : "Struggling"}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="shadow-sm border-slate-200/60">
            <CardHeader>
              <CardTitle className="text-lg font-semibold text-slate-800">
                Missed Tasks Trend
              </CardTitle>
            </CardHeader>
            <CardContent>
              {tasksByDay.length === 0 ? (
                <p className="text-slate-500 text-sm">No missed tasks trend data available</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200">
                        <th className="text-left py-3 px-4 font-semibold text-slate-700">
                          Date
                        </th>
                        <th className="text-left py-3 px-4 font-semibold text-slate-700">
                          Missed Tasks
                        </th>
                        <th className="text-left py-3 px-4 font-semibold text-slate-700">
                          Trend
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {tasksByDay.map((day, index) => {
                        const prevDay = tasksByDay[index - 1];
                        const trend = prevDay
                          ? (day.missed ?? 0) - (prevDay.missed ?? 0)
                          : 0;
                        return (
                          <tr
                            key={index}
                            className="border-b border-slate-100 hover:bg-slate-50"
                          >
                            <td className="py-3 px-4 text-slate-700">
                              {day.date
                                ? new Date(day.date).toLocaleDateString()
                                : "-"}
                            </td>
                            <td className="py-3 px-4 text-red-600 font-medium">
                              {day.missed ?? 0}
                            </td>
                            <td className="py-3 px-4">
                              {trend > 0 ? (
                                <span className="text-red-600 font-medium">
                                  ↑ {trend}
                                </span>
                              ) : trend < 0 ? (
                                <span className="text-green-600 font-medium">
                                  ↓ {Math.abs(trend)}
                                </span>
                              ) : (
                                <span className="text-slate-500">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
