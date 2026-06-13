"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { blueprintApi, type Blueprint } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { 
  ArrowLeft, 
  BrainCircuit, 
  ChevronDown, 
  ChevronRight, 
  Printer, 
  Download, 
  Search,
  Maximize2,
  Minimize2,
  BookOpen
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export default function BlueprintExplorer() {
  const params = useParams();
  const router = useRouter();
  const blueprintId = parseInt(params.id as string);

  const [blueprint, setBlueprint] = useState<Blueprint | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedCourses, setExpandedCourses] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    loadBlueprint();
  }, [blueprintId]);

  const loadBlueprint = async () => {
    try {
      setLoading(true);
      const res = await blueprintApi.get(blueprintId);
      setBlueprint(res as any);
    } catch (err) {
      toast.error("Failed to load blueprint explorer");
    } finally {
      setLoading(false);
    }
  };

  const toggleCourse = (courseId: string) => {
    setExpandedCourses(prev => ({ ...prev, [courseId]: !prev[courseId] }));
  };

  const toggleAll = (expand: boolean) => {
    const newMap: Record<string, boolean> = {};
    blueprint?.areas?.forEach(area => {
      newMap[area.id] = expand;
    });
    setExpandedCourses(newMap);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExport = () => {
    toast.info("Exporting to PDF... (This would trigger a backend PDF generation)");
  };

  if (loading) return <div className="flex items-center justify-center min-h-[60vh]"><Loader2 className="h-8 w-8 animate-spin text-slate-400" /></div>;
  if (!blueprint) return <div className="text-center py-20">Blueprint not found.</div>;

  const filteredAreas = blueprint.areas?.filter(area => 
    area.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    area.competencies?.some(comp => comp.name.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="space-y-6 max-w-5xl mx-auto p-4 md:p-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.push(`/admin/blueprints/${blueprintId}`)} className="rounded-2xl hover:bg-slate-100 shrink-0">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <BrainCircuit className="h-6 w-6 text-purple-500" />
              Blueprint Explorer
            </h1>
            <p className="text-sm text-slate-500">Visualizing the exit exam mapping for students.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => toggleAll(true)} className="hidden sm:flex">Expand All</Button>
          <Button variant="outline" size="sm" onClick={() => toggleAll(false)} className="hidden sm:flex">Collapse All</Button>
          <Button variant="outline" size="sm" onClick={handlePrint} className="text-slate-600">
            <Printer className="h-4 w-4 mr-2" /> Print
          </Button>
          <Button variant="outline" size="sm" onClick={handleExport} className="text-slate-600">
            <Download className="h-4 w-4 mr-2" /> PDF
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <Search className="h-5 w-5 text-slate-400 shrink-0" />
        <Input 
          placeholder="Search courses or chapters..." 
          value={searchQuery} 
          onChange={(e) => setSearchQuery(e.target.value)}
          className="border-none shadow-none focus-visible:ring-0 h-9"
        />
      </div>

      <div className="space-y-4">
        {filteredAreas?.map((area) => (
          <Card key={area.id} className="border-none shadow-sm rounded-2xl overflow-hidden">
            <div 
              className="flex items-center justify-between p-4 bg-slate-50/80 cursor-pointer hover:bg-slate-50 transition-colors"
              onClick={() => toggleCourse(area.id.toString())}
            >
              <div className="flex items-center gap-3">
                {expandedCourses[area.id] ? <ChevronDown className="h-5 w-5 text-slate-400" /> : <ChevronRight className="h-5 w-5 text-slate-400" />}
                <div className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-indigo-500" />
                  <span className="font-bold text-slate-900">{safeRender(area.name)}</span>
                </div>
                <Badge variant="outline" className="ml-2 bg-white">{area.weight_percentage}%</Badge>
              </div>
              <span className="text-xs font-medium text-slate-500">
                {area.competencies?.length || 0} Chapters
              </span>
            </div>
            
            {expandedCourses[area.id] && (
              <div className="p-4 space-y-3 border-t border-slate-100 bg-white">
                {area.competencies?.map((comp) => (
                  <div key={comp.id} className="flex items-center justify-between p-3 rounded-xl border border-slate-100 hover:bg-slate-50 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="h-2 w-2 rounded-full bg-purple-400" />
                      <span className="text-sm font-medium text-slate-700">{safeRender(comp.name)}</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-slate-500">Questions:</span>
                        <span className="text-xs font-bold text-slate-900">{comp.questions_count || 0}</span>
                      </div>
                      <Badge variant="secondary" className="text-[10px] px-2 py-0 capitalize">
                        {comp.learning_domain || "Cognitive"}
                      </Badge>
                    </div>
                  </div>
                ))}
                {(!area.competencies || area.competencies.length === 0) && (
                  <p className="text-center py-4 text-xs text-slate-400 italic">No chapters mapped to this course.</p>
                )}
              </div>
            )}
          </Card>
        ))}
        {(!filteredAreas || filteredAreas.length === 0) && (
          <div className="text-center py-20 text-slate-500">
            <BrainCircuit className="h-12 w-12 mx-auto mb-4 text-slate-200" />
            <p>No courses found matching your search.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function Loader2({ className }: { className?: string }) {
  return <div className={className} />; // Simplified for brevity, usually from lucide-react
}
