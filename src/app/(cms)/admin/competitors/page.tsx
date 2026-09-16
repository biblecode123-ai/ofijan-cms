"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { competitorApi, type Competitor, type AIInsight, type CompetitorAlert } from "@/lib/api";
import { TrendingUp, Crosshair, BrainCircuit, AlertTriangle, RefreshCw, ExternalLink, DollarSign, Star, Newspaper } from "lucide-react";
import Link from "next/link";

export default function CompetitorDashboardPage() {
  const [competitors, setCompetitors] = useState<Competitor[]>([]);
  const [insights, setInsights] = useState<AIInsight[]>([]);
  const [alerts, setAlerts] = useState<CompetitorAlert[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [compData, insightData, alertData] = await Promise.all([
        competitorApi.getAll().catch(() => [] as Competitor[]),
        competitorApi.getAIInsights().catch(() => [] as AIInsight[]),
        competitorApi.getAlerts().catch(() => [] as CompetitorAlert[]),
      ]);
      setCompetitors(Array.isArray(compData) ? compData : []);
      setInsights(Array.isArray(insightData) ? insightData : []);
      setAlerts(Array.isArray(alertData) ? alertData : []);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load competitor data");
    } finally {
      setLoading(false);
    }
  };

  const unreadAlerts = alerts.filter(a => !a.is_read).length;

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
        </div>
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  const statsCards = [
    { title: "Tracked Competitors", value: competitors.length, icon: Crosshair, color: "text-blue-600", bg: "bg-blue-50" },
    { title: "AI Insights", value: insights.length, icon: BrainCircuit, color: "text-purple-600", bg: "bg-purple-50" },
    { title: "Active Alerts", value: unreadAlerts, icon: AlertTriangle, color: "text-amber-600", bg: "bg-amber-50" },
    { title: "Categories", value: new Set(competitors.map(c => c.category_id).filter(Boolean)).size, icon: TrendingUp, color: "text-emerald-600", bg: "bg-emerald-50" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold text-slate-900">Competitor Intelligence</h1>
          </div>
          <p className="text-slate-500 mt-1">Monitor competitors, track insights, and stay ahead.</p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchData}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statsCards.map((stat, i) => (
          <Card key={i} className="border-slate-200/60 shadow-sm">
            <CardContent className="pt-6">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500">{stat.title}</p>
                  <p className="text-2xl font-bold text-slate-900 mt-1">{stat.value}</p>
                </div>
                <div className={`${stat.bg} p-2.5 rounded-lg`}>
                  <stat.icon className={`h-5 w-5 ${stat.color}`} />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Competitors List */}
        <Card className="lg:col-span-2 border-slate-200/60 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div className="flex items-center gap-2">
              <Crosshair className="h-5 w-5 text-slate-500" />
              <CardTitle className="text-base">Tracked Competitors</CardTitle>
            </div>
            <Link href="/admin/competitors/list">
              <Button variant="ghost" size="sm" className="text-xs font-bold text-[#594fb6]">
                View All
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {competitors.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-sm">No competitors tracked yet.</div>
            ) : (
              <div className="space-y-3">
                {competitors.slice(0, 5).map((c) => (
                  <div key={c.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-lg bg-[#594fb6]/10 flex items-center justify-center text-[#594fb6] font-bold text-sm">
                        {c.name?.charAt(0) || "?"}
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900 text-sm">{c.name}</p>
                        <p className="text-xs text-slate-400">{c.target_audience || c.business_model || "N/A"}</p>
                      </div>
                    </div>
                    <Link href={`/admin/competitors/${c.id}`}>
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                        <ExternalLink className="h-4 w-4 text-slate-400" />
                      </Button>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Alerts */}
        <Card className="border-slate-200/60 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              <CardTitle className="text-base">Recent Alerts</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            {alerts.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-sm">No alerts.</div>
            ) : (
              <div className="space-y-2">
                {alerts.slice(0, 5).map((a) => (
                  <div key={a.id} className="p-2.5 rounded-lg border border-slate-100 bg-white">
                    <div className="flex items-start gap-2">
                      <div className={`mt-0.5 h-2 w-2 rounded-full shrink-0 ${a.severity === "high" || a.severity === "critical" ? "bg-red-500" : a.severity === "medium" ? "bg-amber-500" : "bg-slate-300"}`} />
                      <div>
                        <p className="text-xs font-semibold text-slate-800">{a.title}</p>
                        {a.description && <p className="text-[10px] text-slate-400 mt-0.5 line-clamp-2">{a.description}</p>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Key Insights */}
      <Card className="border-slate-200/60 shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <div className="flex items-center gap-2">
            <BrainCircuit className="h-5 w-5 text-purple-500" />
            <CardTitle className="text-base">AI-Generated Insights</CardTitle>
          </div>
          <Link href="/admin/competitors/insights">
            <Button variant="ghost" size="sm" className="text-xs font-bold text-[#594fb6]">
              View All
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {insights.length === 0 ? (
            <div className="text-center py-8 text-slate-400 text-sm">No insights generated yet.</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {insights.slice(0, 6).map((insight) => (
                <div key={insight.id} className="p-4 rounded-lg border border-slate-100 bg-slate-50/50">
                  <div className="flex items-start justify-between mb-2">
                    <Badge variant="outline" className="text-[10px] bg-white">{insight.insight_type || "General"}</Badge>
                    {insight.confidence_score && (
                      <span className="text-[10px] font-bold text-slate-400">{Math.round(insight.confidence_score * 100)}% confidence</span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-slate-800 mb-1">{insight.title}</p>
                  <p className="text-xs text-slate-500 line-clamp-3">{insight.content}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quick Links */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { title: "Pricing Plans", href: "/admin/competitors/pricing", icon: DollarSign, color: "text-green-600", bg: "bg-green-50" },
          { title: "Features", href: "/admin/competitors/features", icon: TrendingUp, color: "text-blue-600", bg: "bg-blue-50" },
          { title: "Reviews", href: "/admin/competitors/reviews", icon: Star, color: "text-yellow-600", bg: "bg-yellow-50" },
          { title: "Content Monitor", href: "/admin/competitors/content", icon: Newspaper, color: "text-purple-600", bg: "bg-purple-50" },
        ].map((link, i) => (
          <Link key={i} href={link.href}>
            <Card className="border-slate-200/60 shadow-sm hover:shadow-md transition-shadow cursor-pointer">
              <CardContent className="py-4 flex items-center gap-3">
                <div className={`${link.bg} p-2 rounded-lg`}>
                  <link.icon className={`h-4 w-4 ${link.color}`} />
                </div>
                <span className="text-sm font-semibold text-slate-700">{link.title}</span>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
