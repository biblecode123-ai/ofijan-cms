"use client";

import React, { useEffect, useState } from "react";
import { studyPlanApi, type StudyPlanAnalytics } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, AlertTriangle } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "@/lib/charts";

export default function StudyPlanAnalyticsPage() {
  const [stats, setStats] = useState<StudyPlanAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await studyPlanApi.getStatistics();
      setStats(data);
    } catch (err: any) {
      console.error("Failed to fetch study plan analytics:", err);
      setError(err?.message || "Failed to load analytics.");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col h-[400px] items-center justify-center gap-3">
        <AlertTriangle className="h-8 w-8 text-red-400" />
        <p className="text-red-500">{error}</p>
      </div>
    );
  }

  if (!stats) return null;

  const mostStudiedData = (stats.most_studied_courses || []).map(c => ({
    name: c.name,
    value: c.count,
  }));

  const mostSkippedData = (stats.most_skipped_topics || []).map(t => ({
    name: t.name,
    value: t.count,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Study Plan Analytics</h1>
        <p className="text-sm text-slate-500">Learning content quality and study plan overview</p>
      </div>

      {/* Plan Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-violet-500 to-violet-600 text-white border-0">
          <CardContent className="p-4">
            <p className="text-violet-100 text-xs font-medium">Active Study Plans</p>
            <p className="text-2xl font-bold">{stats.active_plans}</p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-blue-500 to-blue-600 text-white border-0">
          <CardContent className="p-4">
            <p className="text-blue-100 text-xs font-medium">Completed Plans</p>
            <p className="text-2xl font-bold">{stats.completed_plans}</p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-emerald-500 to-emerald-600 text-white border-0">
          <CardContent className="p-4">
            <p className="text-emerald-100 text-xs font-medium">Students Studying</p>
            <p className="text-2xl font-bold">{stats.students_studying}</p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-amber-500 to-amber-600 text-white border-0">
          <CardContent className="p-4">
            <p className="text-amber-100 text-xs font-medium">Avg Completion Rate</p>
            <p className="text-2xl font-bold">{Math.round(stats.average_completion_rate)}%</p>
          </CardContent>
        </Card>
      </div>

      {/* Content Quality Metrics */}
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-3 border-b border-slate-100">
          <CardTitle className="text-sm font-semibold text-slate-700">Content Quality Overview</CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-500">Total Topics</p>
              <p className="text-xl font-bold text-slate-900">{stats.total_topics}</p>
            </div>
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
              <p className="text-xs text-emerald-600">Topics with Study Notes</p>
              <p className="text-xl font-bold text-emerald-700">{stats.topics_with_study_notes}</p>
            </div>
            <div className="p-3 rounded-lg bg-red-50 border border-red-200">
              <p className="text-xs text-red-600">Missing Study Notes</p>
              <p className="text-xl font-bold text-red-700">{stats.topics_missing_study_notes}</p>
            </div>
            <div className="p-3 rounded-lg bg-orange-50 border border-orange-200">
              <p className="text-xs text-orange-600">Topics Without Questions</p>
              <p className="text-xl font-bold text-orange-700">{stats.topics_without_questions}</p>
            </div>
            <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200">
              <p className="text-xs text-indigo-600">Total Study Materials</p>
              <p className="text-xl font-bold text-indigo-700">{stats.total_study_materials}</p>
            </div>
            <div className="p-3 rounded-lg bg-sky-50 border border-sky-200">
              <p className="text-xs text-sky-600">Total Questions</p>
              <p className="text-xl font-bold text-sky-700">{stats.total_questions}</p>
            </div>
            <div className="p-3 rounded-lg bg-purple-50 border border-purple-200">
              <p className="text-xs text-purple-600">Avg Questions/Topic</p>
              <p className="text-xl font-bold text-purple-700">{stats.average_questions_per_topic}</p>
            </div>
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200">
              <p className="text-xs text-rose-600">Topics Missing Content</p>
              <p className="text-xl font-bold text-rose-700">{stats.topics_missing_content}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Learning Time */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-slate-700">Average Daily Study Time</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-center py-6">
              <span className="text-4xl font-bold text-[#594fb6]">
                {Math.round(stats.average_daily_study_time)} min
              </span>
              <p className="text-sm text-slate-500 mt-2">per student per day</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-slate-700">Completion Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-center py-6">
              <span className="text-4xl font-bold text-emerald-600">
                {Math.round(stats.average_completion_rate)}%
              </span>
              <p className="text-sm text-slate-500 mt-2">average plan completion</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Most Studied Courses */}
      {mostStudiedData.length > 0 && (
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-slate-700">Most Studied Courses</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={mostStudiedData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 12 }} />
                  <YAxis dataKey="name" type="category" tick={{ fontSize: 12 }} width={120} />
                  <Tooltip />
                  <Bar dataKey="value" fill="#594fb6" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Most Skipped Topics */}
      {mostSkippedData.length > 0 && (
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-slate-700">Most Skipped Topics</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={mostSkippedData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 12 }} />
                  <YAxis dataKey="name" type="category" tick={{ fontSize: 12 }} width={140} />
                  <Tooltip />
                  <Bar dataKey="value" fill="#ef4444" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
