"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { blueprintApi, type Blueprint } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { 
  ArrowLeft, 
  BarChart3, 
  PieChart, 
  BookOpen, 
  Layers, 
  Target, 
  Loader2 
} from "lucide-react";
import { safeRender } from "@/lib/utils/safe-render";

export default function BlueprintAnalytics() {
  const params = useParams();
  const router = useRouter();
  const blueprintId = parseInt(params.id as string);

  const [blueprint, setBlueprint] = useState<Blueprint | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadBlueprint();
  }, [blueprintId]);

  const loadBlueprint = async () => {
    try {
      setLoading(true);
      const res = await blueprintApi.getById(blueprintId);
      setBlueprint(res as any);
    } catch (err: any) {
      setError(err?.message || "Failed to load analytics data.");
      toast.error(err?.message || "Failed to load blueprint.");
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="flex items-center justify-center min-h-[60vh]"><Loader2 className="h-8 w-8 animate-spin text-slate-400" /></div>;
  if (error || !blueprint) return <div className="text-center py-20">Blueprint not found.</div>;

  const areas = blueprint.areas || [];
  const competencies = areas.flatMap(a => a.competencies || []);
  
  const totalCourses = areas.length;
  const totalChapters = competencies.length;
  const totalQuestions = competencies.reduce((sum, c) => sum + (c.questions_count || 0), 0);

  const domainCounts: Record<string, number> = {
    cognitive: 0,
    affective: 0,
    psychomotor: 0,
  };

  competencies.forEach(c => {
    const domain = (c.learning_domain || "cognitive").toLowerCase();
    if (domainCounts.hasOwnProperty(domain)) {
      domainCounts[domain] += (c.questions_count || 0);
    }
  });

  return (
    <div className="space-y-8 max-w-6xl mx-auto p-4 md:p-8">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.push(`/admin/blueprints/${blueprintId}`)} className="rounded-2xl hover:bg-slate-100 shrink-0">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-purple-500" />
            Blueprint Analytics
          </h1>
          <p className="text-sm text-slate-500 mt-1">Distribution and coverage summary for this blueprint.</p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <AnalyticsCard 
          title="Total Courses" 
          value={totalCourses} 
          icon={BookOpen} 
          color="text-blue-600" 
          bg="bg-blue-50" 
        />
        <AnalyticsCard 
          title="Total Chapters" 
          value={totalChapters} 
          icon={Layers} 
          color="text-purple-600" 
          bg="bg-purple-50" 
        />
        <AnalyticsCard 
          title="Total Questions" 
          value={totalQuestions} 
          icon={Target} 
          color="text-emerald-600" 
          bg="bg-emerald-50" 
        />
        <AnalyticsCard 
          title="Avg Questions/Ch" 
          value={totalChapters ? (totalQuestions / totalChapters).toFixed(1) : "0"} 
          icon={PieChart} 
          color="text-amber-600" 
          bg="bg-amber-50" 
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Domain Distribution */}
        <Card className="border-none shadow-lg rounded-3xl overflow-hidden">
          <CardHeader>
            <CardTitle className="text-lg">Learning Domain Distribution</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {Object.entries(domainCounts).map(([domain, count]) => {
              const percentage = totalQuestions ? (count / totalQuestions) * 100 : 0;
              return (
                <div key={domain} className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium capitalize text-slate-700">{domain}</span>
                    <span className="font-bold text-slate-900">{count} Qs ({percentage.toFixed(1)}%)</span>
                  </div>
                  <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                    <div 
                      className={`h-full transition-all duration-500 ${
                        domain === 'cognitive' ? 'bg-blue-500' : 
                        domain === 'affective' ? 'bg-purple-500' : 'bg-emerald-500'
                      }`} 
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Course Coverage */}
        <Card className="border-none shadow-lg rounded-3xl overflow-hidden">
          <CardHeader>
            <CardTitle className="text-lg">Course Question Distribution</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {areas.map((area) => {
              const qCount = area.competencies?.reduce((sum, c) => sum + (c.questions_count || 0), 0) || 0;
              const percentage = totalQuestions ? (qCount / totalQuestions) * 100 : 0;
              return (
                <div key={area.id} className="flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium truncate">{safeRender(area.name)}</span>
                      <span className="text-slate-500">{qCount} Qs</span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-indigo-500" style={{ width: `${percentage}%` }} />
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-slate-400 w-8 text-right">{percentage.toFixed(0)}%</span>
                </div>
              );
            })}
            {areas.length === 0 && <p className="text-center py-8 text-slate-400 text-sm">No course data available.</p>}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function AnalyticsCard({ title, value, icon: Icon, color, bg }: any) {
  return (
    <Card className="border-none shadow-md rounded-3xl">
      <CardContent className="p-6 flex items-center gap-4">
        <div className={`p-3 rounded-2xl ${bg} ${color}`}>
          <Icon className="h-6 w-6" />
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">{title}</p>
          <p className="text-2xl font-bold text-slate-900">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

// Remove the local Loader2 function at the end of the file

