"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { competitorApi, type Competitor, type AIInsight } from "@/lib/api";
import { LineChart, RefreshCw, TrendingUp, TrendingDown, Minus } from "lucide-react";

export default function MarketReportsPage() {
  const [competitors, setCompetitors] = useState<Competitor[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try { setLoading(true); const d = await competitorApi.getAll(); setCompetitors(Array.isArray(d) ? d : []); }
    catch (err: any) { toast.error(err?.message || "Failed to load reports"); }
    finally { setLoading(false); }
  };

  const totalFunding = competitors.filter(c => c.total_funding).reduce((sum, c) => {
    const num = parseFloat(c.total_funding?.replace(/[^0-9.]/g, "") || "0");
    return sum + (c.total_funding?.includes("M") ? num * 1_000_000 : c.total_funding?.includes("B") ? num * 1_000_000_000 : num);
  }, 0);

  if (loading) return <Skeleton className="h-64 rounded-xl" />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2"><LineChart className="h-6 w-6 text-primary" /><h1 className="text-2xl font-bold text-slate-900">Market Reports</h1></div>
          <p className="text-slate-500 mt-1">Market analysis and competitive landscape overview.</p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchData}><RefreshCw className="h-4 w-4 mr-2" />Refresh</Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: "Total Competitors", value: competitors.length, icon: TrendingUp, color: "text-blue-600", bg: "bg-blue-50" },
          { label: "Avg Funding (est.)", value: competitors.length > 0 ? `$${(totalFunding / competitors.length / 1_000_000).toFixed(1)}M` : "N/A", icon: TrendingDown, color: "text-green-600", bg: "bg-green-50" },
          { label: "Active Categories", value: new Set(competitors.map(c => c.category_id).filter(Boolean)).size, icon: Minus, color: "text-purple-600", bg: "bg-purple-50" },
        ].map((s, i) => (
          <Card key={i} className="border-slate-200/60 shadow-sm">
            <CardContent className="pt-6">
              <div className="flex items-start justify-between">
                <div><p className="text-sm font-medium text-slate-500">{s.label}</p><p className="text-2xl font-bold text-slate-900 mt-1">{s.value}</p></div>
                <div className={`${s.bg} p-2.5 rounded-lg`}><s.icon className={`h-5 w-5 ${s.color}`} /></div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-slate-200/60 shadow-sm">
        <CardHeader><CardTitle className="text-base">Competitive Landscape</CardTitle></CardHeader>
        <CardContent>
          {competitors.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-8">No competitors tracked.</p>
          ) : (
            <div className="space-y-3">
              {competitors.map((c) => (
                <div key={c.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-lg bg-[#594fb6]/10 flex items-center justify-center text-[#594fb6] font-bold text-sm">{c.name?.charAt(0) || "?"}</div>
                    <div>
                      <p className="font-semibold text-sm text-slate-800">{c.name}</p>
                      <p className="text-xs text-slate-400">{c.business_model || c.target_audience || "N/A"}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    {c.funding_stage && <Badge variant="outline" className="text-[10px]">{c.funding_stage}</Badge>}
                    {c.market_share && <span>{c.market_share}</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
