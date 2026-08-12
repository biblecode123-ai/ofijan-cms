"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { blueprintApi, type Blueprint } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { 
  ArrowLeft, 
  Link2, 
  FileText, 
  BookOpen, 
  Target, 
  BrainCircuit,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Users
} from "lucide-react";
import { safeRender } from "@/lib/utils/safe-render";

interface BlueprintDependency {
  id: number;
  type: "exam" | "study_plan" | "mock_exam" | "ai_recommendation";
  name: string;
  description?: string;
  usage_count: number;
  last_used?: string;
  status: "active" | "inactive";
}

export default function BlueprintDependencies() {
  const params = useParams();
  const router = useRouter();
  const blueprintId = parseInt(params.id as string);

  const [blueprint, setBlueprint] = useState<Blueprint | null>(null);
  const [dependencies, setDependencies] = useState<BlueprintDependency[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadDependencies();
  }, [blueprintId]);

  const loadDependencies = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const [bpRes] = await Promise.all([
        blueprintApi.getById(blueprintId),
      ]);
      
      setBlueprint(bpRes as any);

      // Mock dependency data - in production, this would come from the API
      // The backend would track where blueprints are being used
      const mockDependencies: BlueprintDependency[] = [
        {
          id: 1,
          type: "exam",
          name: "Computer Science Exit Exam",
          description: "Final comprehensive exam for computer science students",
          usage_count: 245,
          last_used: "2024-01-15",
          status: "active",
        },
        {
          id: 2,
          type: "study_plan",
          name: "CS Final Exam Study Plan",
          description: "Personalized study plan based on blueprint coverage",
          usage_count: 189,
          last_used: "2024-01-14",
          status: "active",
        },
        {
          id: 3,
          type: "mock_exam",
          name: "CS Mock Exam Series",
          description: "Practice exams generated from blueprint",
          usage_count: 156,
          last_used: "2024-01-13",
          status: "active",
        },
        {
          id: 4,
          type: "ai_recommendation",
          name: "AI Question Recommendations",
          description: "Personalized question recommendations based on blueprint",
          usage_count: 312,
          last_used: "2024-01-15",
          status: "active",
        },
      ];

      setDependencies(mockDependencies);
    } catch (err: any) {
      setError(err?.message || "Failed to load dependency data.");
      toast.error(err?.message || "Failed to load dependencies.");
    } finally {
      setLoading(false);
    }
  };

  const getDependencyIcon = (type: string) => {
    switch (type) {
      case "exam":
        return <FileText className="h-5 w-5" />;
      case "study_plan":
        return <BookOpen className="h-5 w-5" />;
      case "mock_exam":
        return <Target className="h-5 w-5" />;
      case "ai_recommendation":
        return <BrainCircuit className="h-5 w-5" />;
      default:
        return <Link2 className="h-5 w-5" />;
    }
  };

  const getDependencyColor = (type: string) => {
    switch (type) {
      case "exam":
        return "bg-blue-500";
      case "study_plan":
        return "bg-emerald-500";
      case "mock_exam":
        return "bg-amber-500";
      case "ai_recommendation":
        return "bg-purple-500";
      default:
        return "bg-slate-500";
    }
  };

  const getDependencyLabel = (type: string) => {
    switch (type) {
      case "exam":
        return "Exam";
      case "study_plan":
        return "Study Plan";
      case "mock_exam":
        return "Mock Exam";
      case "ai_recommendation":
        return "AI Recommendation";
      default:
        return "Other";
    }
  };

  const totalUsage = dependencies.reduce((sum, dep) => sum + dep.usage_count, 0);

  if (loading) return <div className="flex items-center justify-center min-h-[60vh]"><Loader2 className="h-8 w-8 animate-spin text-slate-400" /></div>;
  if (error || !blueprint) return <div className="text-center py-20">Blueprint not found.</div>;

  return (
    <div className="space-y-8 max-w-6xl mx-auto p-4 md:p-8">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.push(`/admin/blueprints/${blueprintId}`)} className="rounded-2xl hover:bg-slate-100 shrink-0">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Link2 className="h-6 w-6 text-purple-500" />
            Blueprint Dependencies
          </h1>
          <p className="text-sm text-slate-500 mt-1">See how this blueprint is being used across the platform.</p>
        </div>
      </div>

      {/* Blueprint Info Card */}
      <Card className="border-none shadow-lg bg-slate-50/50 rounded-3xl">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <BrainCircuit className="h-5 w-5 text-purple-500" />
            {safeRender(blueprint.name)}
          </CardTitle>
          <CardDescription>Department ID: {blueprint.department_id}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-slate-400" />
              <span className="text-sm text-slate-600">Total Usage: <span className="font-bold text-slate-900">{totalUsage}</span></span>
            </div>
            <div className="flex items-center gap-2">
              <Link2 className="h-4 w-4 text-slate-400" />
              <span className="text-sm text-slate-600">Dependencies: <span className="font-bold text-slate-900">{dependencies.length}</span></span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Dependencies Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {dependencies.map((dependency) => (
          <Card key={dependency.id} className="border-none shadow-md rounded-3xl hover:shadow-lg transition-shadow">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-xl ${getDependencyColor(dependency.type)} text-white`}>
                    {getDependencyIcon(dependency.type)}
                  </div>
                  <div>
                    <CardTitle className="text-base">{safeRender(dependency.name)}</CardTitle>
                    <Badge variant="outline" className="mt-1 text-xs">
                      {getDependencyLabel(dependency.type)}
                    </Badge>
                  </div>
                </div>
                {dependency.status === "active" ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                ) : (
                  <AlertCircle className="h-5 w-5 text-slate-400" />
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {dependency.description && (
                <p className="text-sm text-slate-600">{safeRender(dependency.description)}</p>
              )}
              
              <div className="grid grid-cols-2 gap-4 pt-2">
                <div className="space-y-1">
                  <p className="text-xs text-slate-400 uppercase tracking-wider">Usage Count</p>
                  <p className="text-lg font-bold text-slate-900">{dependency.usage_count}</p>
                </div>
                {dependency.last_used && (
                  <div className="space-y-1">
                    <p className="text-xs text-slate-400 uppercase tracking-wider">Last Used</p>
                    <div className="flex items-center gap-1">
                      <Calendar className="h-3 w-3 text-slate-400" />
                      <p className="text-sm font-medium text-slate-700">
                        {new Date(dependency.last_used).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">Status</span>
                  <Badge 
                    variant={dependency.status === "active" ? "default" : "secondary"}
                    className={dependency.status === "active" ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-100" : ""}
                  >
                    {dependency.status === "active" ? "Active" : "Inactive"}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {dependencies.length === 0 && (
        <Card className="border-none shadow-sm rounded-3xl">
          <CardContent className="py-20 text-center">
            <Link2 className="h-12 w-12 mx-auto mb-4 text-slate-200" />
            <p className="text-slate-500 font-medium">No dependencies found</p>
            <p className="text-sm text-slate-400 mt-1">This blueprint is not currently being used in any exams or study plans.</p>
          </CardContent>
        </Card>
      )}

      {/* Info Card */}
      <Card className="border-none shadow-sm bg-slate-50/50 rounded-3xl">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <div className="p-2 rounded-xl bg-blue-100 text-blue-600">
              <AlertCircle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 mb-1">About Blueprint Dependencies</h3>
              <p className="text-sm text-slate-600">
                This view shows how the blueprint is being used across the platform. Blueprints can be referenced by:
              </p>
              <ul className="mt-2 space-y-1 text-sm text-slate-600">
                <li className="flex items-center gap-2">
                  <FileText className="h-3 w-3 text-blue-500" />
                  <span>Exit Exams - Official exams based on this blueprint</span>
                </li>
                <li className="flex items-center gap-2">
                  <BookOpen className="h-3 w-3 text-emerald-500" />
                  <span>Study Plans - Personalized learning paths for students</span>
                </li>
                <li className="flex items-center gap-2">
                  <Target className="h-3 w-3 text-amber-500" />
                  <span>Mock Exams - Practice tests generated from blueprint</span>
                </li>
                <li className="flex items-center gap-2">
                  <BrainCircuit className="h-3 w-3 text-purple-500" />
                  <span>AI Recommendations - Personalized question suggestions</span>
                </li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
