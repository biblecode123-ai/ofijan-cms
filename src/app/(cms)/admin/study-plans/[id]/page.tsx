"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { studyAdminApi, type StudyPlan } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  ArrowLeft, 
  User, 
  BookOpen, 
  Calendar, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  TrendingUp,
  GraduationCap,
  MapPin,
  Trophy
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function StudyPlanDetail() {
  const params = useParams();
  const router = useRouter();
  const planId = parseInt(params.id as string);
  
  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadPlan = async () => {
      try {
        setLoading(true);
        const data = await studyAdminApi.getPlanDetail(planId);
        setPlan(data);
      } catch (err) {
        console.error("[StudyPlanDetail] Error:", err);
        setError("Failed to load study plan details.");
      } finally {
        setLoading(false);
      }
    };
    loadPlan();
  }, [planId]);

  if (loading) {
    return (
      <div className="space-y-6 max-w-5xl mx-auto p-4 md:p-8">
        <div className="flex items-center gap-4 mb-8">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-4 w-40" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Skeleton className="h-48 rounded-3xl" />
          <Skeleton className="h-48 rounded-3xl" />
          <Skeleton className="h-48 rounded-3xl" />
        </div>
        <Skeleton className="h-96 rounded-3xl" />
      </div>
    );
  }

  if (error || !plan) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-8 text-center">
        <AlertCircle className="h-12 w-12 text-rose-500 mb-4" />
        <h2 className="text-xl font-bold text-slate-900">{error || "Plan not found"}</h2>
        <p className="text-slate-500 mb-6">The requested study plan could not be retrieved.</p>
        <Button onClick={() => router.push("/admin/study-plans")} variant="outline">
          Return to Plans List
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-5xl mx-auto p-4 md:p-8">
      {/* Top Navigation */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => router.push("/admin/study-plans")} 
            className="rounded-2xl hover:bg-slate-100 shrink-0"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <BookOpen className="h-6 w-6 text-[#594fb6]" />
              Study Plan Details
            </h1>
            <p className="text-sm text-slate-500">Detailed overview of student's academic journey</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            onClick={() => router.push(\`/admin/study-tasks?plan_id=\${plan.id}\`)}
            className="rounded-xl font-semibold"
          >
            View Tasks
          </Button>
          <Button 
            className="bg-[#594fb6] hover:bg-[#4a41a0] text-white rounded-xl font-semibold"
            onClick={() => router.push(\`/admin/student/\${plan.student_id}/performance\`)}
          >
            View Full Profile
          </Button>
        </div>
      </div>

      {/* Core Info Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Student Profile Card */}
        <Card className="border-none shadow-md rounded-3xl overflow-hidden bg-white">
          <CardHeader className="bg-slate-50/50 border-b border-slate-100">
            <CardTitle className="text-lg flex items-center gap-2">
              <User className="h-5 w-5 text-slate-400" />
              Student Information
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center gap-4 mb-6">
              <div className="h-16 w-16 rounded-2xl bg-[#594fb6]/10 flex items-center justify-center text-[#594fb6] font-bold text-xl">
                {plan.student?.name?.charAt(0).toUpperCase() || "S"}
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">{safeRender(plan.student?.name)}</h3>
                <p className="text-sm text-slate-500">{safeRender(plan.student?.email)}</p>
              </div>
            </div>
            <div className="space-y-3">
              <div className="flex justify-between items-center py-2 border-b border-slate-50">
                <span className="text-xs font-bold text-slate-400 uppercase">Department</span>
                <span className="text-sm font-medium text-slate-700">{safeRender(plan.department?.name || "N/A")}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-slate-50">
                <span className="text-xs font-bold text-slate-400 uppercase">University</span>
                <span className="text-sm font-medium text-slate-700">{safeRender(plan.student?.university || "N/A")}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-slate-50">
                <span className="text-xs font-bold text-slate-400 uppercase">Academic Year</span>
                <span className="text-sm font-medium text-slate-700">{safeRender(plan.student?.academic_year || "N/A")}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Plan Configuration Card */}
        <Card className="border-none shadow-md rounded-3xl overflow-hidden bg-white">
          <CardHeader className="bg-slate-50/50 border-b border-slate-100">
            <CardTitle className="text-lg flex items-center gap-2">
              <Calendar className="h-5 w-5 text-slate-400" />
              Plan Details
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            <div className="flex justify-between items-start mb-6">
              <div className="space-y-1">
                <span className="text-xs font-bold text-slate-400 uppercase">Purpose</span>
                <div className="flex items-center gap-2">
                  <Badge className="bg-[#594fb6] text-white border-none font-bold">
                    {safeRender(plan.purpose)}
                  </Badge>
                </div>
              </div>
              <Badge 
                variant="outline" 
                className={cn(
                  "font-bold px-3 py-1 rounded-full",
                  plan.status === 'active' ? "bg-blue-50 text-blue-700 border-blue-100" : 
                  plan.status === 'completed' ? "bg-emerald-50 text-emerald-700 border-emerald-100" : 
                  "bg-rose-50 text-rose-700 border-rose-100"
                )}
              >
                {safeRender(plan.status)}
              </Badge>
            </div>
            <div className="space-y-3">
              <div className="flex justify-between items-center py-2 border-b border-slate-50">
                <span className="text-xs font-bold text-slate-400 uppercase">Exam Date</span>
                <span className="text-sm font-medium text-slate-700">{plan.exam_date ? new Date(plan.exam_date).toLocaleDateString() : "Not set"}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-slate-50">
                <span className="text-xs font-bold text-slate-400 uppercase">Created Date</span>
                <span className="text-sm font-medium text-slate-700">{new Date(plan.created_at).toLocaleDateString()}</span>
              </div>
              <div className="flex justify-between items-center py-2">
                <span className="text-xs font-bold text-slate-400 uppercase">Department ID</span>
                <span className="text-sm font-medium text-slate-700">{plan.department_id}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Availability Card */}
        <Card className="border-none shadow-md rounded-3xl overflow-hidden bg-white">
          <CardHeader className="bg-slate-50/50 border-b border-slate-100">
            <CardTitle className="text-lg flex items-center gap-2">
              <Clock className="h-5 w-5 text-slate-400" />
              Availability
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="space-y-3">
              {plan.availabilities && plan.availabilities.length > 0 ? (
                plan.availabilities.map((avail, idx) => {
                  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
                  return (
                    <div key={idx} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
                      <span className="text-sm font-bold text-slate-700">{days[avail.day_of_week]}</span>
                      <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2 py-1 rounded-md">
                        {avail.start_time} - {avail.end_time}
                      </span>
                    </div>
                  );
                })
              ) : (
                <p className="text-sm text-slate-400 italic text-center py-4">No availability set</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* curriculum targets section */}
      <Card className="border-none shadow-md rounded-3xl overflow-hidden bg-white">
        <CardHeader className="bg-slate-50/50 border-b border-slate-100">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-slate-400" />
              Curriculum Targets
            </CardTitle>
            <Badge variant="outline" className="text-slate-500 font-bold">
              {plan.targets?.length || 0} Targets Total
            </Badge>
          </div>
          <CardDescription>Hierarchical mapping of courses, chapters, and topics included in this plan.</CardDescription>
        </CardHeader>
        <CardContent className="p-6">
          {plan.targets && plan.targets.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {plan.targets.map((target, idx) => (
                <div key={idx} className="p-4 rounded-2xl border border-slate-100 bg-slate-50/30 hover:bg-slate-50 transition-colors space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-2 rounded-full bg-[#594fb6]" />
                    <span className="text-xs font-black text-slate-400 uppercase tracking-wider">Target #{idx + 1}</span>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <BookOpen className="h-3 w-3 text-slate-400" />
                      <span className="text-sm font-bold text-slate-900">{safeRender(target.course?.name || "N/A")}</span>
                    </div>
                    <div className="flex items-center gap-2 pl-4 border-l-2 border-slate-100">
                      <div className="h-1 w-1 rounded-full bg-slate-300" />
                      <span className="text-xs font-medium text-slate-600">{safeRender(target.chapter?.name || "N/A")}</span>
                    </div>
                    <div className="flex items-center gap-2 pl-8 border-l-2 border-slate-100">
                      <div className="h-1 w-1 rounded-full bg-slate-300" />
                      <span className="text-xs font-medium text-slate-500">{safeRender(target.topic?.name || target.topic?.topic_name || "N/A")}</span>
                    </div>
                    <div className="flex items-center gap-2 pl-12 border-l-2 border-slate-100">
                      <div className="h-1 w-1 rounded-full bg-slate-300" />
                      <span className="text-[11px] font-medium text-slate-400 italic">{safeRender(target.sub_topic?.name || "No subtopic")}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-20 text-center space-y-3">
              <div className="mx-auto w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                <AlertCircle className="h-8 w-8" />
              </div>
              <p className="text-slate-500 font-medium">No curriculum targets mapped to this plan.</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Summary stats bar */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          { label: "Total Tasks", value: (plan as any).total_tasks || 0, icon: ClipboardList, color: "text-slate-600", bg: "bg-slate-50" },
          { label: "Completed", value: (plan as any).completed_tasks || 0, icon: CheckCircle2, color: "text-emerald-600", bg: "bg-emerald-50" },
          { label: "Missed", value: (plan as any).missed_tasks || 0, icon: XCircle, color: "text-rose-600", bg: "bg-rose-50" },
          { label: "Quiz Avg", value: \`\${(plan as any).quiz_average || 0}%\`, icon: Trophy, color: "text-amber-600", bg: "bg-amber-50" },
          { label: "Progress", value: \`\${(plan as any).progress || 0}%\`, icon: TrendingUp, color: "text-purple-600", bg: "bg-purple-50" },
        ].map((stat, i) => (
          <div key={i} className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm flex flex-col items-center text-center space-y-2">
            <div className={cn("p-2 rounded-xl", stat.bg)}>
              <stat.icon className={cn("h-5 w-5", stat.color)} />
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{stat.label}</p>
              <p className="text-lg font-bold text-slate-900">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
