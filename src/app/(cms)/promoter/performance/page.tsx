"use client";

import React from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RefreshCw, Megaphone, Globe, TrendingUp, Target, DollarSign, BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePromoterPerformance } from "@/lib/hooks/use-promoter-dashboard";
import { toast } from "sonner";

const fmtCurr = (v: number) => new Intl.NumberFormat("en-ET", { style: "currency", currency: "ETB", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(v);
const CHIP_BG = ["bg-purple-50", "bg-blue-50", "bg-emerald-50", "bg-amber-50", "bg-violet-50", "bg-rose-50", "bg-cyan-50"];
const CHIP_TX = ["text-purple-600", "text-blue-600", "text-emerald-600", "text-amber-600", "text-violet-600", "text-rose-600", "text-cyan-600"];

export default function PromoterPerformancePage() {
  const { data, isLoading, error, refetch } = usePromoterPerformance();

  if (isLoading) return (
    <div className="space-y-6 max-w-[1400px] mx-auto">
      <Skeleton className="h-8 w-48 mb-2" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => <Card key={i}><CardContent className="p-5"><Skeleton className="h-3 w-20 mb-3" /><Skeleton className="h-8 w-16" /></CardContent></Card>)}
      </div>
    </div>
  );

  if (error && !data) return (
    <div className="flex flex-col items-center justify-center h-96 gap-4">
      <Megaphone className="h-8 w-8 text-slate-300" />
      <p className="font-bold text-slate-900">Failed to load marketing data</p>
      <Button onClick={() => refetch()} variant="outline" size="sm"><RefreshCw className="h-4 w-4 mr-2" />Retry</Button>
    </div>
  );

  if (!data) return null;

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Megaphone className="h-6 w-6 text-[#594fb6]" />
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Marketing Tools</h1>
          </div>
          <p className="text-slate-500 font-medium text-sm mt-0.5">Track your marketing performance across channels</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => { refetch(); toast.success("Refreshed"); }} className="border-slate-200 h-9 px-4 rounded-lg font-semibold">
          <RefreshCw className="h-4 w-4 mr-2" /> Refresh
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><CardContent className="p-5 text-center"><div className="p-2 rounded-xl bg-violet-500/10 text-violet-600 w-fit mx-auto mb-2"><Globe className="h-5 w-5" /></div><p className="text-2xl font-extrabold text-slate-900">{data.total_clicks.toLocaleString()}</p><p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1">Total Clicks</p></CardContent></Card>
        <Card><CardContent className="p-5 text-center"><div className="p-2 rounded-xl bg-blue-500/10 text-blue-600 w-fit mx-auto mb-2"><Target className="h-5 w-5" /></div><p className="text-2xl font-extrabold text-slate-900">{data.total_registrations.toLocaleString()}</p><p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1">Registrations</p></CardContent></Card>
        <Card><CardContent className="p-5 text-center"><div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 w-fit mx-auto mb-2"><TrendingUp className="h-5 w-5" /></div><p className="text-2xl font-extrabold text-emerald-600">{data.conversion_rate}%</p><p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1">Conversion Rate</p></CardContent></Card>
        <Card><CardContent className="p-5 text-center"><div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 w-fit mx-auto mb-2"><DollarSign className="h-5 w-5" /></div><p className="text-2xl font-extrabold text-amber-600">{data.premium_conversion_rate}%</p><p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1">Premium Conv</p></CardContent></Card>
      </div>

      {/* Source Breakdown */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-bold"><Globe className="h-5 w-5 text-[#594fb6]" /> Performance by Channel</CardTitle>
          <CardDescription>How each marketing channel is performing</CardDescription>
        </CardHeader>
        <CardContent>
          {data.by_source?.length ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.by_source.map((s, i) => (
                <div key={s.source} className="p-4 rounded-xl border border-slate-100 bg-white hover:shadow-sm transition-shadow">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div className={cn("p-1.5 rounded-lg", CHIP_BG[i % 7])}><Globe className={cn("h-4 w-4", CHIP_TX[i % 7])} /></div>
                      <h3 className="font-semibold text-slate-900 text-sm">{s.source}</h3>
                    </div>
                    <Badge variant="outline" className={cn("text-[10px] font-semibold", s.conversion_rate > 10 ? "bg-emerald-50 text-emerald-700 border-emerald-100" : "bg-amber-50 text-amber-700 border-amber-100")}>
                      {s.conversion_rate}%
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-center">
                    <div><p className="text-lg font-bold text-slate-900">{s.total_users}</p><p className="text-[10px] text-slate-400">Users</p></div>
                    <div><p className="text-lg font-bold text-amber-600">{s.premium_users}</p><p className="text-[10px] text-slate-400">Premium</p></div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 text-sm text-slate-400">
              <Megaphone className="h-10 w-10 text-slate-300 mx-auto mb-3" />
              No channel data yet. Users will be attributed to sources as they register with tracking parameters.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Summary Stats */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold">Marketing Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div className="text-center"><p className="text-2xl font-extrabold text-slate-900">{data.total_clicks.toLocaleString()}</p><p className="text-xs text-slate-500 mt-1">Total Clicks</p></div>
            <div className="text-center"><p className="text-2xl font-extrabold text-slate-900">{data.total_registrations.toLocaleString()}</p><p className="text-xs text-slate-500 mt-1">Registrations</p></div>
            <div className="text-center"><p className="text-2xl font-extrabold text-[#594fb6]">{data.conversion_rate}%</p><p className="text-xs text-slate-500 mt-1">Conversion Rate</p></div>
            <div className="text-center"><p className="text-2xl font-extrabold text-emerald-600">{fmtCurr(data.revenue_per_user)}</p><p className="text-xs text-slate-500 mt-1">Revenue / User</p></div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
