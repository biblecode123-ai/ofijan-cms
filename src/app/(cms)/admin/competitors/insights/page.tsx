"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { competitorApi, type AIInsight } from "@/lib/api";
import { BrainCircuit, RefreshCw } from "lucide-react";

export default function AIInsightsPage() {
  const [insights, setInsights] = useState<AIInsight[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try { setLoading(true); const d = await competitorApi.getAIInsights(); setInsights(Array.isArray(d) ? d : []); }
    catch (e: any) { toast.error(e?.message || "Failed to load insights"); }
    finally { setLoading(false); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2"><BrainCircuit className="h-6 w-6 text-purple-500" /><h1 className="text-2xl font-bold text-slate-900">AI Insights</h1></div>
          <p className="text-slate-500 mt-1">AI-generated intelligence and analysis across all competitors.</p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchData}><RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />Refresh</Button>
      </div>

      {loading ? <Skeleton className="h-64 rounded-xl" /> : insights.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-slate-400 text-sm">No insights generated yet.</CardContent></Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {insights.map((insight) => (
            <Card key={insight.id} className="border-slate-200/60 shadow-sm hover:shadow-md transition-shadow">
              <CardContent className="pt-6">
                <div className="flex items-start justify-between mb-3">
                  <Badge variant="outline" className="text-[10px]">{insight.insight_type || "General"}</Badge>
                  {insight.confidence_score && <span className="text-[10px] font-bold text-slate-400">{Math.round(insight.confidence_score * 100)}%</span>}
                </div>
                <h3 className="font-semibold text-slate-900 text-sm mb-1">{insight.title}</h3>
                <p className="text-xs text-slate-500 line-clamp-4">{insight.content}</p>
                {insight.source && <p className="text-[10px] text-slate-400 mt-2">Source: {insight.source}</p>}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
