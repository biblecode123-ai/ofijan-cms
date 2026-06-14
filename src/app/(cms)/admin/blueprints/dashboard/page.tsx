"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { StatsCard } from "@/components/dashboard/stats-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  BrainCircuit,
  BookOpen,
  Layers,
  Target,
  Loader2,
  XCircle,
  TrendingUp,
  RefreshCw,
  Calendar,
  CheckCircle2,
  FileText,
  GraduationCap,
  Building2,
} from "lucide-react";
import { blueprintApi, departmentApi, type Blueprint, type Department } from "@/lib/api";
import { toast } from "sonner";
import { safeRender } from "@/lib/utils/safe-render";

interface BlueprintDashboardData {
  totalBlueprints: number;
  activeBlueprints: number;
  departmentsCovered: number;
  coursesCovered: number;
  chaptersCovered: number;
  totalQuestions: number;
  cognitiveQuestions: number;
  affectiveQuestions: number;
  psychomotorQuestions: number;
  recentlyCreated: Blueprint[];
  recentlyUpdated: Blueprint[];
  coverageByDepartment: { department: string; count: number; color: string }[];
  questionsByDomain: { domain: string; count: number; color: string }[];
  questionsByCourse: { course: string; count: number; color: string }[];
}

interface DepartmentCoverage {
  department: string;
  count: number;
  color: string;
}

const extractArray = (res: any) => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (res.data && Array.isArray(res.data)) return res.data;
  if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
  return [];
};

const CHART_COLORS = [
  "#3B82F6", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6",
  "#EC4899", "#14B8A6", "#F97316", "#6366F1", "#84CC16", "#06B6D4",
];

function formatTimeAgo(dateString: string): string {
  if (!dateString) return "Unknown";
  const date = new Date(dateString);
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (seconds < 60) return "Just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} minutes ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hours ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)} days ago`;
  return date.toLocaleDateString();
}

export default function BlueprintDashboard() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<BlueprintDashboardData | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const fetchAll = async () => {
    try {
      setLoading(true);
      setError(null);

      const [blueprintsRes, departmentsRes] = await Promise.allSettled([
        // Try to get all blueprints across all departments
        departmentApi.getAllSimple(),
        departmentApi.getAllSimple(),
      ]);

      const departments = extractArray(
        departmentsRes.status === "fulfilled" ? departmentsRes.value : []
      );

      // Fetch blueprints for each department
      const allBlueprints: Blueprint[] = [];
      const departmentNames: Record<number, string> = {};
      
      for (const dept of departments) {
        departmentNames[dept.id] = dept.name;
        try {
          const deptBlueprints = await blueprintApi.getByDepartment(dept.id);
          allBlueprints.push(...extractArray(deptBlueprints));
        } catch (e) {
          console.error(`Failed to load blueprints for department ${dept.id}:`, e);
        }
      }

      // Calculate statistics
      const activeBlueprints = allBlueprints.filter(bp => bp.is_active).length;
      const totalBlueprints = allBlueprints.length;

      // Calculate coverage
      const uniqueDepartments = new Set(allBlueprints.map(bp => bp.department_id)).size;
      const allAreas = allBlueprints.flatMap(bp => bp.areas || []);
      const uniqueCourses = new Set(allAreas.map(area => area.name)).size;
      const allCompetencies = allAreas.flatMap(area => area.competencies || []);
      const uniqueChapters = new Set(allCompetencies.map(comp => comp.name)).size;

      // Calculate questions
      const totalQuestions = allCompetencies.reduce((sum, comp) => sum + (comp.questions_count || 0), 0);
      
      const domainCounts = {
        cognitive: 0,
        affective: 0,
        psychomotor: 0,
      };
      
      allCompetencies.forEach(comp => {
        const domain = (comp.learning_domain || "cognitive").toLowerCase();
        if (domainCounts.hasOwnProperty(domain)) {
          domainCounts[domain as keyof typeof domainCounts] += (comp.questions_count || 0);
        }
      });

      // Recently created and updated
      const recentlyCreated = [...allBlueprints]
        .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
        .slice(0, 5);
      
      const recentlyUpdated = [...allBlueprints]
        .sort((a, b) => new Date(b.updated_at || 0).getTime() - new Date(a.updated_at || 0).getTime())
        .slice(0, 5);

      // Coverage by department
      const coverageByDepartment = departments.map((dept: Department, i: number) => ({
        department: dept.name,
        count: allBlueprints.filter(bp => bp.department_id === dept.id).length,
        color: CHART_COLORS[i % CHART_COLORS.length],
      })).filter((d: { department: string; count: number; color: string }) => d.count > 0);

      // Questions by domain
      const questionsByDomain = [
        { domain: "Cognitive", count: domainCounts.cognitive, color: "#3B82F6" },
        { domain: "Affective", count: domainCounts.affective, color: "#10B981" },
        { domain: "Psychomotor", count: domainCounts.psychomotor, color: "#F59E0B" },
      ].filter((d: { domain: string; count: number; color: string }) => d.count > 0);

      // Questions by course (top 10)
      const courseQuestionCounts: Record<string, number> = {};
      allAreas.forEach(area => {
        const qCount = area.competencies?.reduce((sum, comp) => sum + (comp.questions_count || 0), 0) || 0;
        courseQuestionCounts[area.name] = (courseQuestionCounts[area.name] || 0) + qCount;
      });

      const questionsByCourse = Object.entries(courseQuestionCounts)
        .map(([course, count], i: number) => ({
          course,
          count,
          color: CHART_COLORS[i % CHART_COLORS.length],
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

      const dashboardData: BlueprintDashboardData = {
        totalBlueprints,
        activeBlueprints,
        departmentsCovered: uniqueDepartments,
        coursesCovered: uniqueCourses,
        chaptersCovered: uniqueChapters,
        totalQuestions,
        cognitiveQuestions: domainCounts.cognitive,
        affectiveQuestions: domainCounts.affective,
        psychomotorQuestions: domainCounts.psychomotor,
        recentlyCreated,
        recentlyUpdated,
        coverageByDepartment,
        questionsByDomain,
        questionsByCourse,
      };

      setData(dashboardData);
      setLastUpdated(new Date());
    } catch (err: any) {
      console.error("Blueprint dashboard fetch error:", err);
      setError("Failed to load blueprint dashboard data.");
      toast.error("Failed to load dashboard data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const statsCards = useMemo(() => {
    if (!data) return [];
    
    return [
      { title: "Total Blueprints", value: data.totalBlueprints.toString(), icon: BrainCircuit, gradient: "from-purple-600 to-indigo-500" },
      { title: "Active Blueprints", value: data.activeBlueprints.toString(), icon: CheckCircle2, gradient: "from-emerald-500 to-teal-500" },
      { title: "Departments Covered", value: data.departmentsCovered.toString(), icon: Building2, gradient: "from-blue-500 to-cyan-500" },
      { title: "Courses Covered", value: data.coursesCovered.toString(), icon: BookOpen, gradient: "from-indigo-500 to-purple-600" },
      { title: "Chapters Covered", value: data.chaptersCovered.toString(), icon: Layers, gradient: "from-violet-500 to-purple-600" },
      { title: "Total Questions", value: data.totalQuestions.toString(), icon: Target, gradient: "from-amber-500 to-orange-500" },
      { title: "Cognitive", value: data.cognitiveQuestions.toString(), icon: GraduationCap, gradient: "from-blue-500 to-indigo-500" },
      { title: "Affective", value: data.affectiveQuestions.toString(), icon: FileText, gradient: "from-emerald-500 to-green-500" },
      { title: "Psychomotor", value: data.psychomotorQuestions.toString(), icon: Target, gradient: "from-rose-500 to-pink-500" },
    ];
  }, [data]);

  if (loading) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-slate-500">Loading blueprint dashboard...</p>
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-4 max-w-md text-center">
          <div className="rounded-full bg-red-100 p-4">
            <XCircle className="h-8 w-8 text-red-500" />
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
      {/* Page Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <BrainCircuit className="h-6 w-6 text-purple-600" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Blueprint Dashboard</h1>
          </div>
          <p className="text-slate-500 mt-1">Overview of exit exam blueprint coverage and analytics.</p>
        </div>
        <div className="flex items-center gap-3 mt-4 sm:mt-0">
          {lastUpdated && (
            <span className="text-sm text-slate-500 flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              Updated: {lastUpdated.toLocaleTimeString()}
            </span>
          )}
          <Button variant="outline" size="sm" onClick={fetchAll} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button onClick={() => router.push("/admin/blueprints")}>
            <BrainCircuit className="mr-2 h-4 w-4" />
            Manage Blueprints
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {statsCards.map((stat, i: number) => (
          <StatsCard
            key={i}
            title={stat.title}
            value={stat.value}
            icon={stat.icon}
            gradient={stat.gradient}
          />
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Coverage by Department */}
        <Card className="shadow-sm border-slate-200/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-semibold text-slate-900">Blueprint Coverage by Department</CardTitle>
            <p className="text-sm text-slate-500 mt-1">Number of blueprints per department</p>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {data?.coverageByDepartment.map((item) => (
                <div key={item.department} className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-700">{safeRender(item.department)}</span>
                    <span className="font-bold text-slate-900">{item.count} Blueprints</span>
                  </div>
                  <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                    <div 
                      className="h-full transition-all duration-500"
                      style={{ width: `${(item.count / (data.totalBlueprints || 1)) * 100}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              ))}
              {data?.coverageByDepartment.length === 0 && (
                <p className="text-center py-8 text-sm text-slate-400">No blueprint data available</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Questions by Learning Domain */}
        <Card className="shadow-sm border-slate-200/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-semibold text-slate-900">Questions by Learning Domain</CardTitle>
            <p className="text-sm text-slate-500 mt-1">Distribution of questions across learning domains</p>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {data?.questionsByDomain.map((item) => {
                const percentage = data.totalQuestions ? (item.count / data.totalQuestions) * 100 : 0;
                return (
                  <div key={item.domain} className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-700">{item.domain}</span>
                      <span className="font-bold text-slate-900">{item.count} Qs ({percentage.toFixed(1)}%)</span>
                    </div>
                    <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                      <div 
                        className="h-full transition-all duration-500"
                        style={{ width: `${percentage}%`, backgroundColor: item.color }}
                      />
                    </div>
                  </div>
                );
              })}
              {data?.questionsByDomain.length === 0 && (
                <p className="text-center py-8 text-sm text-slate-400">No question data available</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Questions by Course */}
      <Card className="shadow-sm border-slate-200/60">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg font-semibold text-slate-900">Questions by Course</CardTitle>
          <p className="text-sm text-slate-500 mt-1">Top 10 courses by question count</p>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {data?.questionsByCourse.map((item) => {
              const percentage = data.totalQuestions ? (item.count / data.totalQuestions) * 100 : 0;
              return (
                <div key={item.course} className="flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium truncate">{safeRender(item.course)}</span>
                      <span className="text-slate-500">{item.count} Qs</span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full" style={{ width: `${percentage}%`, backgroundColor: item.color }} />
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-slate-400 w-8 text-right">{percentage.toFixed(0)}%</span>
                </div>
              );
            })}
            {data?.questionsByCourse.length === 0 && (
              <p className="text-center py-8 text-sm text-slate-400">No course data available</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recently Created */}
        <Card className="shadow-sm border-slate-200/60">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-semibold text-slate-900">Recently Created Blueprints</CardTitle>
            <p className="text-sm text-slate-500 mt-1">Latest blueprint additions</p>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {data?.recentlyCreated.map((blueprint) => (
                <div
                  key={blueprint.id}
                  className="flex items-center gap-3 p-3 rounded-lg border border-slate-100 bg-white/50 hover:bg-slate-50 hover:border-slate-200 transition-all duration-200 cursor-pointer"
                  onClick={() => router.push(`/admin/blueprints/${blueprint.id}`)}
                >
                  <div className="flex-shrink-0">
                    <BrainCircuit className="h-4 w-4 text-purple-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{safeRender(blueprint.name)}</p>
                    <p className="text-xs text-slate-400">{formatTimeAgo(blueprint.created_at || "")}</p>
                  </div>
                </div>
              ))}
              {data?.recentlyCreated.length === 0 && (
                <p className="text-center py-8 text-sm text-slate-400">No recently created blueprints</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recently Updated */}
        <Card className="shadow-sm border-slate-200/60">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-semibold text-slate-900">Recently Updated Blueprints</CardTitle>
            <p className="text-sm text-slate-500 mt-1">Latest blueprint modifications</p>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {data?.recentlyUpdated.map((blueprint) => (
                <div
                  key={blueprint.id}
                  className="flex items-center gap-3 p-3 rounded-lg border border-slate-100 bg-white/50 hover:bg-slate-50 hover:border-slate-200 transition-all duration-200 cursor-pointer"
                  onClick={() => router.push(`/admin/blueprints/${blueprint.id}`)}
                >
                  <div className="flex-shrink-0">
                    <RefreshCw className="h-4 w-4 text-blue-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{safeRender(blueprint.name)}</p>
                    <p className="text-xs text-slate-400">{formatTimeAgo(blueprint.updated_at || "")}</p>
                  </div>
                </div>
              ))}
              {data?.recentlyUpdated.length === 0 && (
                <p className="text-center py-8 text-sm text-slate-400">No recently updated blueprints</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
