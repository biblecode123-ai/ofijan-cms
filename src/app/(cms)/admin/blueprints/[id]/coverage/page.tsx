"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { blueprintApi, type BlueprintCoverage } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  Boxes,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
} from "lucide-react";
import { safeRender } from "@/lib/utils/safe-render";

function CoverageBar({ available, required }: { available: number; required: number }) {
  const pct = required > 0 ? Math.min(100, Math.round((available / required) * 100)) : 0;
  const color = available >= required ? "bg-emerald-500" : available > 0 ? "bg-amber-500" : "bg-red-500";
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-20 rounded-full bg-slate-200 overflow-hidden">
        <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-slate-500 tabular-nums">{pct}%</span>
    </div>
  );
}

function GapBadge({ available, required }: { available: number; required: number }) {
  if (required <= 0) return <Badge variant="outline" className="text-slate-400">No requirement</Badge>;
  if (available >= required)
    return (
      <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200">
        <CheckCircle2 className="h-3 w-3 mr-1" /> Covered
      </Badge>
    );
  if (available > 0)
    return (
      <Badge className="bg-amber-100 text-amber-700 border-amber-200">
        <AlertTriangle className="h-3 w-3 mr-1" /> Short {required - available}
      </Badge>
    );
  return (
    <Badge className="bg-red-100 text-red-700 border-red-200">
      <XCircle className="h-3 w-3 mr-1" /> No questions
    </Badge>
  );
}

export default function BlueprintCoveragePage() {
  const params = useParams();
  const router = useRouter();
  const blueprintId = parseInt(params.id as string);

  const [coverage, setCoverage] = useState<BlueprintCoverage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());

  useEffect(() => {
    load();
  }, [blueprintId]);

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await blueprintApi.coverage(blueprintId);
      setCoverage(res as any);
    } catch (err) {
      setError("Failed to load coverage data.");
    } finally {
      setLoading(false);
    }
  };

  const toggleArea = (areaId: number) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(areaId)) next.delete(areaId);
      else next.add(areaId);
      return next;
    });
  };

  if (loading)
    return <div className="flex items-center justify-center min-h-[60vh]"><Loader2 className="h-8 w-8 animate-spin text-slate-400" /></div>;

  if (error || !coverage)
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <p className="text-slate-500">{error || "Blueprint not found."}</p>
        <Button onClick={load} variant="outline">Try Again</Button>
      </div>
    );

  const areas = coverage.areas || [];
  const totalRequired = areas.reduce((s, a) => s + a.required_questions, 0);
  const totalAvailable = areas.reduce((s, a) => s + a.available_questions, 0);
  const coveredCount = areas.filter(a => a.required_questions > 0 && a.available_questions >= a.required_questions).length;
  const noQuestionsCount = areas.filter(a => a.required_questions > 0 && a.available_questions === 0).length;

  return (
    <div className="space-y-8 max-w-6xl mx-auto p-4 md:p-8">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.push(`/admin/blueprints/${blueprintId}`)} className="rounded-2xl hover:bg-slate-100 shrink-0">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Boxes className="h-6 w-6 text-purple-500" />
            Question Inventory
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {safeRender(coverage.blueprint?.name)} — required vs available questions per blueprint item.
          </p>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Required Questions</p>
            <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{totalRequired}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Available in Bank</p>
            <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{totalAvailable}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Fully Covered Areas</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1 tabular-nums">{coveredCount}/{areas.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Areas With No Questions</p>
            <p className={`text-2xl font-bold mt-1 tabular-nums ${noQuestionsCount > 0 ? "text-red-600" : "text-slate-900"}`}>{noQuestionsCount}</p>
          </CardContent>
        </Card>
      </div>

      {noQuestionsCount > 0 && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <XCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>
            {noQuestionsCount} area{noQuestionsCount > 1 ? "s" : ""} require questions but the question bank has none anchored to their chapters/topics.
            Register questions against those curriculum nodes to close the gap.
          </span>
        </div>
      )}

      {/* Areas */}
      {areas.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-slate-500">
            No blueprint areas configured yet. Add areas (courses) and competencies (chapters/topics) in the blueprint builder to see inventory.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {areas.map(area => {
            const isOpen = expanded.has(area.id);
            const gap = area.available_questions - area.required_questions;
            return (
              <Card key={area.id}>
                <CardContent className="p-0">
                  <button
                    className="w-full flex items-center justify-between gap-4 px-4 py-3 text-left hover:bg-slate-50 rounded-2xl"
                    onClick={() => toggleArea(area.id)}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {isOpen ? <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" /> : <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />}
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 truncate">{safeRender(area.name)}</p>
                        <p className="text-xs text-slate-500">
                          {area.competencies.length} competenc{area.competencies.length === 1 ? "y" : "ies"}
                          {area.weight_percentage !== null && ` · ${area.weight_percentage}% weight`}
                          {!area.is_active && " · inactive"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <span className="text-sm tabular-nums text-slate-600">
                        {area.available_questions} / {area.required_questions}
                      </span>
                      <CoverageBar available={area.available_questions} required={area.required_questions} />
                      <GapBadge available={area.available_questions} required={area.required_questions} />
                    </div>
                  </button>

                  {isOpen && (
                    <div className="border-t border-slate-100">
                      {area.competencies.length === 0 ? (
                        <p className="px-12 py-4 text-sm text-slate-500">No competencies configured for this area.</p>
                      ) : (
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="text-left text-xs text-slate-500 uppercase tracking-wide">
                              <th className="px-12 py-2 font-medium">Competency</th>
                              <th className="px-3 py-2 font-medium">Domain</th>
                              <th className="px-3 py-2 font-medium text-right">Required</th>
                              <th className="px-3 py-2 font-medium text-right">Available</th>
                              <th className="px-3 py-2 font-medium text-right">Approved</th>
                              <th className="px-3 py-2 font-medium">Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {area.competencies.map(c => {
                              const gapN = c.available_questions - c.required_questions;
                              return (
                                <tr key={c.id} className="border-t border-slate-50">
                                  <td className="px-12 py-2.5 text-slate-800">{safeRender(c.name)}</td>
                                  <td className="px-3 py-2.5 text-slate-500 capitalize">{c.learning_domain || "—"}</td>
                                  <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">{c.required_questions}</td>
                                  <td className={`px-3 py-2.5 text-right tabular-nums ${gapN < 0 ? "text-amber-600" : "text-emerald-600"}`}>
                                    {c.available_questions}
                                    {gapN < 0 && <span className="text-xs text-slate-400"> ({gapN})</span>}
                                  </td>
                                  <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">{c.available_approved}</td>
                                  <td className="px-3 py-2.5"><GapBadge available={c.available_questions} required={c.required_questions} /></td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
