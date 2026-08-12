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
  BrainCircuit, 
  BookOpen, 
  Layers, 
  Hash,
  Eye
} from "lucide-react";
import { safeRender } from "@/lib/utils/safe-render";

export default function StudentBlueprintPreview() {
  const params = useParams();
  const router = useRouter();
  const blueprintId = parseInt(params.id as string);

  const [blueprint, setBlueprint] = useState<Blueprint | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadBlueprint();
  }, [blueprintId]);

  const loadBlueprint = async () => {
    try {
      setLoading(true);
      const res = await blueprintApi.getById(blueprintId);
      setBlueprint(res as any);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load preview");
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="flex items-center justify-center min-h-[60vh]"><Loader2 className="h-8 w-8 animate-spin text-slate-400" /></div>;
  if (!blueprint) return <div className="text-center py-20">Blueprint not found.</div>;

  return (
    <div className="space-y-8 max-w-4xl mx-auto p-4 md:p-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.push(`/admin/blueprints/${blueprintId}`)} className="rounded-2xl hover:bg-slate-100 shrink-0">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-purple-500 uppercase tracking-widest mb-1">
              <Eye className="h-3 w-3" />
              Student Preview Mode
            </div>
            <h1 className="text-2xl font-bold text-slate-900">
              {safeRender(blueprint.name)}
            </h1>
          </div>
        </div>
        <Badge variant="outline" className="bg-slate-50 text-slate-600 border-slate-200">
          Department ID: {blueprint.department_id}
        </Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 space-y-6">
          <Card className="border-none shadow-sm rounded-3xl bg-slate-50/50">
            <CardHeader>
              <CardTitle className="text-sm font-bold text-slate-500 uppercase">Overview</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm text-slate-600">Courses</span>
                <span className="font-bold text-slate-900">{blueprint.areas?.length || 0}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-slate-600">Chapters</span>
                <span className="font-bold text-slate-900">
                  {blueprint.areas?.reduce((sum, a) => sum + (a.competencies?.length || 0), 0) || 0}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-slate-600">Total Questions</span>
                <span className="font-bold text-slate-900">
                  {blueprint.areas?.reduce((sum, a) => sum + (a.competencies?.reduce((s, c) => s + (c.questions_count || 0), 0) || 0), 0) || 0}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="md:col-span-2 space-y-6">
          {blueprint.areas?.map((area) => (
            <Card key={area.id} className="border-none shadow-sm rounded-3xl overflow-hidden">
              <CardHeader className="bg-slate-50/80 border-b border-slate-100 py-4 px-6">
                <CardTitle className="text-lg flex items-center gap-2">
                  <BookOpen className="h-5 w-5 text-indigo-500" />
                  {safeRender(area.name)}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {area.competencies?.map((comp) => (
                    <div key={comp.id} className="p-4 rounded-2xl border border-slate-100 bg-white shadow-sm flex justify-between items-center">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{safeRender(comp.name)}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="secondary" className="text-[10px] px-2 py-0 capitalize">
                            {comp.learning_domain || "Cognitive"}
                          </Badge>
                          <span className="text-xs text-slate-400">{comp.questions_count || 0} Questions</span>
                        </div>
                      </div>
                      <div className="h-8 w-8 rounded-full bg-slate-50 flex items-center justify-center text-slate-400">
                        <Hash className="h-4 w-4" />
                      </div>
                    </div>
                  ))}
                </div>
                {(!area.competencies || area.competencies.length === 0) && (
                  <p className="text-center py-6 text-sm text-slate-400 italic">No chapters mapped to this course.</p>
                )}
              </CardContent>
            </Card>
          ))}
          {(!blueprint.areas || blueprint.areas.length === 0) && (
            <div className="text-center py-20 text-slate-500">
              <BrainCircuit className="h-12 w-12 mx-auto mb-4 text-slate-200" />
              <p>No courses mapped to this blueprint.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Loader2({ className }: { className: string }) {
  return <div className={className} />;
}
