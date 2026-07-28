"use client";

import React, { useEffect, useState, useCallback } from "react";
import { competitorApi, intelligenceApi, type Competitor, type CompetitorCategory, type CompetitorProduct, type AIInsight, type CompetitorAlert, type CompetitorSocialAccount, type IntelligenceReport, type GrowthMetricItem, type RankingItem } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { GrowthChart, GrowthSummary } from "@/components/intelligence/GrowthChart";
import { CompetitorRankingTable } from "@/components/intelligence/CompetitorRankingTable";
import {
  TrendingUp, Crosshair, BrainCircuit, AlertTriangle, RefreshCw, ExternalLink,
  Package, Radio, Globe, Bot, Settings, Users, FileText, Bell, LineChart, ShieldAlert,
  Star, Minus, Plus, ChevronUp, ChevronDown, ChevronLeft, ChevronRight
} from "lucide-react";
import Link from "next/link";

type Tab = "overview" | "competitors" | "products" | "social" | "insights" | "reports" | "alerts";

const TABS: { key: Tab; label: string; icon: any }[] = [
  { key: "overview", label: "Overview", icon: TrendingUp },
  { key: "competitors", label: "Competitors", icon: Crosshair },
  { key: "products", label: "Products", icon: Package },
  { key: "social", label: "Social", icon: Radio },
  { key: "insights", label: "Insights", icon: BrainCircuit },
  { key: "reports", label: "Reports", icon: LineChart },
  { key: "alerts", label: "Alerts", icon: Bell },
];

const PER_PAGE_OPTIONS = [10, 20, 50, 100] as const;

interface PaginationMeta {
  current_page: number;
  last_page: number;
  total: number;
  per_page: number;
}

interface SortConfig {
  key: string;
  order: "asc" | "desc";
}

// Shared pagination bar
function PaginationBar({ meta, onPageChange, onPerPageChange }: {
  meta: PaginationMeta;
  onPageChange: (page: number) => void;
  onPerPageChange?: (perPage: number) => void;
}) {
  if (meta.total <= meta.per_page && !onPerPageChange) return null;
  const from = (meta.current_page - 1) * meta.per_page + 1;
  const to = Math.min(meta.current_page * meta.per_page, meta.total);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <span>Showing {from}–{to} of {meta.total}</span>
        {onPerPageChange && (
          <div className="flex items-center gap-1 ml-2">
            <span className="text-slate-400">·</span>
            <span>Per page:</span>
            <select
              value={meta.per_page}
              onChange={(e) => { onPerPageChange(Number(e.target.value)); }}
              className="text-xs border border-slate-200 rounded px-1.5 py-0.5 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#594fb6]"
            >
              {PER_PAGE_OPTIONS.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </div>
        )}
      </div>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onPageChange(meta.current_page - 1)}
          disabled={meta.current_page <= 1}
          className="p-1.5 rounded border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          aria-label="Previous page"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        {Array.from({ length: meta.last_page }, (_, i) => i + 1)
          .filter((p) => p === 1 || p === meta.last_page || Math.abs(p - meta.current_page) <= 1)
          .map((p, idx, arr) => (
            <React.Fragment key={p}>
              {idx > 0 && arr[idx - 1] !== p - 1 && (
                <span className="px-1 text-slate-300 text-xs">…</span>
              )}
              <button
                onClick={() => onPageChange(p)}
                className={`min-w-[28px] h-7 text-xs font-medium rounded border transition-colors ${
                  p === meta.current_page
                    ? "bg-[#594fb6] text-white border-[#594fb6]"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                {p}
              </button>
            </React.Fragment>
          ))}
        <button
          onClick={() => onPageChange(meta.current_page + 1)}
          disabled={meta.current_page >= meta.last_page}
          className="p-1.5 rounded border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          aria-label="Next page"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

// Sortable column header
function SortHeader({ label, sortKey, currentSort, onSort }: {
  label: string;
  sortKey: string;
  currentSort: SortConfig;
  onSort: (key: string) => void;
}) {
  const active = currentSort.key === sortKey;
  return (
    <button
      onClick={() => onSort(sortKey)}
      className="flex items-center gap-1 text-xs font-semibold text-slate-500 uppercase tracking-wider hover:text-slate-800 transition-colors"
    >
      {label}
      <span className="inline-flex flex-col leading-none">
        <ChevronUp className={`h-2.5 w-2.5 -mb-0.5 ${active && currentSort.order === 'asc' ? 'text-[#594fb6]' : 'text-slate-300'}`} />
        <ChevronDown className={`h-2.5 w-2.5 ${active && currentSort.order === 'desc' ? 'text-[#594fb6]' : 'text-slate-300'}`} />
      </span>
    </button>
  );
}

export default function BusinessIntelligencePage() {
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [competitors, setCompetitors] = useState<Competitor[]>([]);
  const [categories, setCategories] = useState<CompetitorCategory[]>([]);
  const [products, setProducts] = useState<{ competitor: Competitor; products: CompetitorProduct[] }[]>([]);

  // Paginated tab data
  const [accounts, setAccounts] = useState<CompetitorSocialAccount[]>([]);
  const [accountsMeta, setAccountsMeta] = useState<PaginationMeta>({ current_page: 1, last_page: 1, total: 0, per_page: 20 });
  const [accountsSort, setAccountsSort] = useState<SortConfig>({ key: "followers", order: "desc" });

  const [insights, setInsights] = useState<AIInsight[]>([]);
  const [insightsMeta, setInsightsMeta] = useState<PaginationMeta>({ current_page: 1, last_page: 1, total: 0, per_page: 20 });
  const [insightsSort, setInsightsSort] = useState<SortConfig>({ key: "created_at", order: "desc" });

  const [alerts, setAlerts] = useState<CompetitorAlert[]>([]);
  const [alertsMeta, setAlertsMeta] = useState<PaginationMeta>({ current_page: 1, last_page: 1, total: 0, per_page: 20 });
  const [alertsSort, setAlertsSort] = useState<SortConfig>({ key: "created_at", order: "desc" });
  const [unreadAlertCount, setUnreadAlertCount] = useState(0);
  const [severityFilter, setSeverityFilter] = useState<string>("");

  const [reports, setReports] = useState<IntelligenceReport[]>([]);
  const [reportsMeta, setReportsMeta] = useState<PaginationMeta>({ current_page: 1, last_page: 1, total: 0, per_page: 20 });
  const [reportsSort, setReportsSort] = useState<SortConfig>({ key: "generated_at", order: "desc" });

  // Growth & Ranking data
  const [growthMetrics, setGrowthMetrics] = useState<GrowthMetricItem[]>([]);
  const [growthSummary, setGrowthSummary] = useState<{ total_metrics: number; average_growth: number; positive_growth_count: number; negative_growth_count: number } | null>(null);
  const [rankings, setRankings] = useState<RankingItem[]>([]);
  const [rankDistribution, setRankDistribution] = useState<Record<string, number> | undefined>(undefined);
  const [growthLoading, setGrowthLoading] = useState(true);

  const [loading, setLoading] = useState(true);

  // Helper: fetch paginated data
  const fetchPaginated = useCallback(async <T,>(
    fetcher: (params: any) => Promise<any>,
    params: any,
    setData: (data: T[]) => void,
    setMeta: (m: PaginationMeta) => void,
    onResponse?: (resp: any) => void
  ) => {
    try {
      const resp = await fetcher(params);
      if (resp && resp.data && Array.isArray(resp.data)) {
        setData(resp.data);
        setMeta({
          current_page: resp.current_page ?? 1,
          last_page: resp.last_page ?? 1,
          total: resp.total ?? 0,
          per_page: resp.per_page ?? 20,
        });
        onResponse?.(resp);
      }
    } catch {
      // safe fallback
    }
  }, []);

  const fetchPaginatedData = useCallback(() => {
    fetchPaginated(
      (p) => competitorApi.getSocialAccounts(undefined, p),
      { page: accountsMeta.current_page, per_page: accountsMeta.per_page, sort_by: accountsSort.key, sort_order: accountsSort.order },
      setAccounts, setAccountsMeta
    );
    fetchPaginated(
      (p) => competitorApi.getAIInsights(undefined, p),
      { page: insightsMeta.current_page, per_page: insightsMeta.per_page, sort_by: insightsSort.key, sort_order: insightsSort.order },
      setInsights, setInsightsMeta
    );
    fetchPaginated(
      (p) => competitorApi.getAlerts(p),
      { page: alertsMeta.current_page, per_page: alertsMeta.per_page, sort_by: alertsSort.key, sort_order: alertsSort.order, ...(severityFilter ? { filter: { severity: severityFilter } } : {}) },
      setAlerts, setAlertsMeta, (resp: any) => {
        if (resp?.unread_count !== undefined) {
          setUnreadAlertCount(resp.unread_count);
        }
      }
    );
    fetchPaginated(
      (p) => competitorApi.getReports(p),
      { page: reportsMeta.current_page, per_page: reportsMeta.per_page, sort_by: reportsSort.key, sort_order: reportsSort.order },
      setReports, setReportsMeta
    );
  }, [accountsMeta.current_page, accountsMeta.per_page, accountsSort, insightsMeta.current_page, insightsMeta.per_page, insightsSort, alertsMeta.current_page, alertsMeta.per_page, alertsSort, reportsMeta.current_page, reportsMeta.per_page, reportsSort, severityFilter, fetchPaginated]);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const safeCall = async <T,>(call: Promise<T>, fallback: T): Promise<T> => {
        try { return await call; } catch { return fallback; }
      };

      const [c, cat, p] = await Promise.all([
        safeCall(competitorApi.getAll(), []),
        safeCall(competitorApi.getCategories(), []),
        (async () => {
          try {
            const comps = await competitorApi.getAll();
            const arr = Array.isArray(comps) ? comps : [];
            const results = await Promise.all(
              arr.map(async (comp) => {
                try {
                  const prods = await competitorApi.getProducts(comp.id as string);
                  return { competitor: comp, products: Array.isArray(prods) ? prods : [] };
                } catch { return { competitor: comp, products: [] }; }
              })
            );
            return results.filter((r) => r.products.length > 0);
          } catch { return []; }
        })(),
      ]);

      setCompetitors(Array.isArray(c) ? c : []);
      setCategories(Array.isArray(cat) ? cat : []);

      // Load growth & ranking data (with error handling for missing endpoints)
      safeCall(intelligenceApi.getGrowthDashboard(), {}).then((res: any) => {
        if (res?.metrics) setGrowthMetrics(res.metrics);
        if (res?.summary) setGrowthSummary(res.summary);
      }).catch((err: any) => {
        console.log("[BI] Growth dashboard endpoint not available yet:", err.message);
        setGrowthMetrics([]);
        setGrowthSummary(null);
      }).finally(() => setGrowthLoading(false));

      safeCall(intelligenceApi.getRankings(), {}).then((res: any) => {
        if (res?.rankings) setRankings(res.rankings);
        if (res?.tier_distribution) setRankDistribution(res.tier_distribution);
      }).catch((err: any) => {
        console.log("[BI] Rankings endpoint not available yet:", err.message);
        setRankings([]);
        setRankDistribution(undefined);
      });

      // Load first page of paginated data
      fetchPaginatedData();
    } catch {
      // All errors already caught
    } finally {
      setLoading(false);
    }
  };

  const handleSort = (tab: "social" | "insights" | "alerts", sortKey: string) => {
    const setter = tab === "social" ? setAccountsSort : tab === "insights" ? setInsightsSort : setAlertsSort;
    const currentSort = tab === "social" ? accountsSort : tab === "insights" ? insightsSort : alertsSort;

    if (currentSort.key === sortKey) {
      setter({ key: sortKey, order: currentSort.order === "asc" ? "desc" : "asc" });
    } else {
      setter({ key: sortKey, order: "desc" });
    }
  };

  // Re-fetch when sort or pagination state changes (after initial mount)
  const isFirstMount = React.useRef(true);
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    if (!loading) fetchPaginatedData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountsSort, insightsSort, alertsSort, reportsSort, severityFilter, accountsMeta.current_page, accountsMeta.per_page, insightsMeta.current_page, insightsMeta.per_page, alertsMeta.current_page, alertsMeta.per_page, reportsMeta.current_page, reportsMeta.per_page]);

  const unreadAlerts = unreadAlertCount;
  const criticalAlerts = alerts.filter((a) => a.severity === "critical" || a.severity === "high").length;
  const totalFunding = competitors.reduce((sum, c) => sum + (parseFloat((c.total_funding || "").replace(/[^0-9.]/g, "")) || 0), 0);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
        </div>
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  const renderOverview = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { title: "Tracked Competitors", value: competitors.length, icon: Crosshair, color: "text-blue-600", bg: "bg-blue-50" },
          { title: "AI Insights", value: insightsMeta.total, icon: BrainCircuit, color: "text-purple-600", bg: "bg-purple-50" },
          { title: "Active Alerts", value: unreadAlerts, icon: AlertTriangle, color: "text-amber-600", bg: "bg-amber-50" },
          { title: "Categories", value: new Set(competitors.map((c) => c.category_id).filter(Boolean)).size, icon: TrendingUp, color: "text-emerald-600", bg: "bg-emerald-50" },
        ].map((stat, i) => (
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

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { title: "Competitors", href: "#competitors", click: () => setActiveTab("competitors"), icon: Crosshair, color: "text-blue-600", bg: "bg-blue-50" },
          { title: "Products & Apps", href: "#products", click: () => setActiveTab("products"), icon: Package, color: "text-purple-600", bg: "bg-purple-50" },
          { title: "Social", href: "#social", click: () => setActiveTab("social"), icon: Radio, color: "text-green-600", bg: "bg-green-50" },
          { title: "Insights", href: "#insights", click: () => setActiveTab("insights"), icon: BrainCircuit, color: "text-indigo-600", bg: "bg-indigo-50" },
        ].map((link, i) => (
          <button key={i} onClick={link.click} className="text-left">
            <Card className="border-slate-200/60 shadow-sm hover:shadow-md transition-shadow cursor-pointer">
              <CardContent className="py-4 flex items-center gap-3">
                <div className={`${link.bg} p-2 rounded-lg`}>
                  <link.icon className={`h-4 w-4 ${link.color}`} />
                </div>
                <span className="text-sm font-semibold text-slate-700">{link.title}</span>
              </CardContent>
            </Card>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-slate-200/60 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <Crosshair className="h-5 w-5 text-slate-500" />
              <CardTitle className="text-base">Tracked Competitors</CardTitle>
            </div>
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
                        <p className="text-xs text-slate-400">{c.funding_stage || c.headquarters || "N/A"}</p>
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

        <Card className="border-slate-200/60 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-amber-500" />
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

      <Card className="border-slate-200/60 shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <BrainCircuit className="h-5 w-5 text-purple-500" />
            <CardTitle className="text-base">AI-Generated Insights</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          {insights.length === 0 ? (
            <div className="text-center py-8 text-slate-400 text-sm">No insights generated yet.</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {insights.slice(0, 6).map((insight) => (
                <div key={insight.id} className="p-4 rounded-lg border border-slate-100 bg-slate-50/50">
                  <div className="flex items-start justify-between mb-2">
                    <Badge variant="outline" className="text-[10px] bg-white">{insight.insight_type || "General"}</Badge>
                  </div>
                  <p className="text-sm font-semibold text-slate-800 mb-1">{insight.title}</p>
                  <p className="text-xs text-slate-500 line-clamp-3">{insight.content}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );

  const renderCompetitors = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">Track and manage competitor intelligence.</p>
        <Link href="/admin/competitors/list">
          <Button size="sm"><Plus className="mr-2 h-4 w-4" /> Manage Competitors</Button>
        </Link>
      </div>
      <Card className="border-slate-200/60 shadow-sm">
        <CardHeader><CardTitle className="text-base">All Competitors</CardTitle></CardHeader>
        <CardContent>
          {competitors.length === 0 ? (
            <div className="text-center py-8 text-slate-400 text-sm">No competitors tracked yet.</div>
          ) : (
            <div className="space-y-3">
              {competitors.map((c) => {
                  const cat = categories.find((cat) => cat.id === Number(c.category_id));
                return (
                  <div key={c.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-lg bg-[#594fb6]/10 flex items-center justify-center text-[#594fb6] font-bold text-sm">
                        {c.name?.charAt(0) || "?"}
                      </div>
                      <div>
                        <Link href={`/admin/competitors/${c.id}`} className="font-semibold text-slate-900 hover:text-[#594fb6] text-sm">{c.name}</Link>
                        <div className="flex items-center gap-2 mt-0.5">
                          {cat && <Badge variant="outline" className="text-[10px]">{cat.name}</Badge>}
                          {c.funding_stage && <span className="text-[10px] text-slate-400">{c.funding_stage}</span>}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {c.website && (
                        <a href={c.website} target="_blank" rel="noopener noreferrer">
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                            <Globe className="h-4 w-4 text-slate-400" />
                          </Button>
                        </a>
                      )}
                      <Link href={`/admin/competitors/${c.id}`}>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                          <ExternalLink className="h-4 w-4 text-slate-400" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );

  const renderProducts = () => (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">Track competitor products and applications.</p>
      {products.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-slate-400 text-sm">No products or apps tracked yet.</CardContent></Card>
      ) : (
        <div className="space-y-6">
          {products.map(({ competitor, products: prods }) => (
            <Card key={competitor.id} className="border-slate-200/60 shadow-sm">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-lg bg-[#594fb6]/10 flex items-center justify-center text-[#594fb6] font-bold text-sm">
                      {competitor.name?.charAt(0) || "?"}
                    </div>
                    <CardTitle className="text-base">{competitor.name}</CardTitle>
                    <Badge variant="outline" className="text-[10px]">{prods.length} product{prods.length !== 1 ? "s" : ""}</Badge>
                  </div>
                  <Link href={`/admin/competitors/${competitor.id}`}>
                    <Button variant="ghost" size="sm"><ExternalLink className="h-4 w-4 mr-1" /> Details</Button>
                  </Link>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {prods.map((p) => (
                    <div key={p.id} className="p-3 rounded-lg border border-slate-100 bg-slate-50/50">
                      <p className="font-semibold text-sm text-slate-800">{p.name}</p>
                      {p.description && <p className="text-xs text-slate-500 mt-1 line-clamp-2">{p.description}</p>}
                      {p.category && <Badge variant="outline" className="text-[10px] mt-2">{p.category}</Badge>}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );

  const renderSocial = () => (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">Track competitor social media presence.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="border-slate-200/60 shadow-sm">
          <CardContent className="pt-6"><p className="text-sm font-medium text-slate-500">Total Accounts</p><p className="text-2xl font-bold text-slate-900 mt-1">{accountsMeta.total}</p></CardContent>
        </Card>
        <Card className="border-slate-200/60 shadow-sm">
          <CardContent className="pt-6"><p className="text-sm font-medium text-slate-500">Accounts This Page</p><p className="text-2xl font-bold text-slate-900 mt-1">{accounts.length}</p></CardContent>
        </Card>
      </div>
      {accounts.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-slate-400 text-sm">No social accounts tracked.</CardContent></Card>
      ) : (
        <Card className="border-slate-200/60 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50">
                  <th className="text-left py-3 px-4"><SortHeader label="Platform" sortKey="username" currentSort={accountsSort} onSort={(k) => handleSort("social", k)} /></th>
                  <th className="text-left py-3 px-4"><SortHeader label="Handle" sortKey="username" currentSort={accountsSort} onSort={(k) => handleSort("social", k)} /></th>
                  <th className="text-right py-3 px-4"><SortHeader label="Followers" sortKey="followers" currentSort={accountsSort} onSort={(k) => handleSort("social", k)} /></th>
                  <th className="text-right py-3 px-4"><SortHeader label="Created" sortKey="created_at" currentSort={accountsSort} onSort={(k) => handleSort("social", k)} /></th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((s) => (
                  <tr key={s.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                    <td className="py-3 px-4"><Badge variant="outline" className="text-xs font-bold">{s.platform}</Badge></td>
                    <td className="py-3 px-4 font-medium text-slate-800">{s.handle || s.platform}</td>
                    <td className="py-3 px-4 text-right text-slate-600">{s.followers_count?.toLocaleString() || "0"}</td>
                    <td className="py-3 px-4 text-right text-slate-400 text-xs">{s.created_at ? new Date(s.created_at).toLocaleDateString() : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 pb-3">
            <PaginationBar
              meta={accountsMeta}
              onPageChange={(p) => setAccountsMeta((prev) => ({ ...prev, current_page: p }))}
              onPerPageChange={(n) => setAccountsMeta((prev) => ({ ...prev, per_page: n, current_page: 1 }))}
            />
          </div>
        </Card>
      )}
    </div>
  );

  const renderInsights = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">AI-generated intelligence and analysis across all competitors.</p>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-400">Sort:</span>
          <select
            value={`${insightsSort.key}:${insightsSort.order}`}
            onChange={(e) => {
              const [key, order] = e.target.value.split(":");
              setInsightsSort({ key, order: order as "asc" | "desc" });
            }}
            className="text-xs border border-slate-200 rounded px-2 py-1 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#594fb6]"
          >
            <option value="created_at:desc">Newest first</option>
            <option value="created_at:asc">Oldest first</option>
            <option value="confidence_score:desc">Highest confidence</option>
            <option value="confidence_score:asc">Lowest confidence</option>
          </select>
        </div>
      </div>
      {insights.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-slate-400 text-sm">No insights generated yet.</CardContent></Card>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {insights.map((insight) => (
              <Card key={insight.id} className="border-slate-200/60 shadow-sm hover:shadow-md transition-shadow">
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between mb-3">
                    <Badge variant="outline" className="text-[10px]">{insight.insight_type || "General"}</Badge>
                  </div>
                  <h3 className="font-semibold text-slate-900 text-sm mb-1">{insight.title}</h3>
                  <p className="text-xs text-slate-500 line-clamp-4">{insight.content}</p>
                  {insight.source && <p className="text-[10px] text-slate-400 mt-2">Source: {insight.source}</p>}
                </CardContent>
              </Card>
            ))}
          </div>
          <PaginationBar
            meta={insightsMeta}
            onPageChange={(p) => setInsightsMeta((prev) => ({ ...prev, current_page: p }))}
            onPerPageChange={(n) => setInsightsMeta((prev) => ({ ...prev, per_page: n, current_page: 1 }))}
          />
        </>
      )}
    </div>
  );

  const renderReports = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">Market analysis reports generated by the intelligence engine.</p>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-400">Sort:</span>
          <select
            value={`${reportsSort.key}:${reportsSort.order}`}
            onChange={(e) => {
              const [key, order] = e.target.value.split(":");
              setReportsSort({ key, order: order as "asc" | "desc" });
            }}
            className="text-xs border border-slate-200 rounded px-2 py-1 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#594fb6]"
          >
            <option value="generated_at:desc">Newest first</option>
            <option value="generated_at:asc">Oldest first</option>
            <option value="created_at:desc">Recently created</option>
            <option value="created_at:asc">Oldest created</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: "Total Reports", value: reportsMeta.total, icon: FileText, color: "text-blue-600", bg: "bg-blue-50" },
          { label: "Avg Funding (est.)", value: competitors.length > 0 ? `$${(totalFunding / competitors.length / 1_000_000).toFixed(1)}M` : "N/A", icon: TrendingUp, color: "text-green-600", bg: "bg-green-50" },
          { label: "Tracked Competitors", value: competitors.length, icon: Crosshair, color: "text-purple-600", bg: "bg-purple-50" },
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

      {reports.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-slate-400 text-sm">No reports generated yet.</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {reports.map((r) => (
            <Card key={r.id} className="border-slate-200/60 shadow-sm hover:shadow-md transition-shadow">
              <CardContent className="py-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-slate-900 text-sm mb-1">{r.title}</h3>
                    {r.summary && <p className="text-xs text-slate-500 line-clamp-2">{r.summary}</p>}
                    <div className="flex items-center gap-3 mt-2">
                      <Badge variant="outline" className="text-[10px]">Report</Badge>
                      {r.generated_at && (
                        <span className="text-[10px] text-slate-400">
                          Generated: {new Date(r.generated_at).toLocaleDateString()}
                        </span>
                      )}
                      {r.created_at && (
                        <span className="text-[10px] text-slate-400">
                          Created: {new Date(r.created_at).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
          <PaginationBar
            meta={reportsMeta}
            onPageChange={(p) => setReportsMeta((prev) => ({ ...prev, current_page: p }))}
            onPerPageChange={(n) => setReportsMeta((prev) => ({ ...prev, per_page: n, current_page: 1 }))}
          />
        </div>
      )}
    </div>
  );

  const renderAlerts = () => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">Monitor intelligence alerts and notifications.</p>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-400">Filter:</span>
          {["", "critical", "high", "medium", "low"].map((sev) => (
            <button
              key={sev}
              onClick={() => {
                setSeverityFilter(sev);
                setAlertsMeta((prev) => ({ ...prev, current_page: 1 }));
              }}
              className={`px-2.5 py-1 rounded-full border transition-colors ${
                severityFilter === sev
                  ? sev === "critical" || sev === "high"
                    ? "bg-red-50 border-red-200 text-red-700"
                    : sev === "medium"
                    ? "bg-amber-50 border-amber-200 text-amber-700"
                    : sev === "low"
                    ? "bg-slate-50 border-slate-200 text-slate-600"
                    : "bg-[#594fb6]/10 border-[#594fb6]/30 text-[#594fb6]"
                  : "bg-white border-slate-200 text-slate-500 hover:bg-slate-50"
              }`}
            >
              {sev || "All"}
              {sev === "critical" && " 🔴"}
              {sev === "high" && " 🟠"}
              {sev === "medium" && " 🟡"}
              {sev === "low" && " ⚪"}
            </button>
          ))}
          <span className="text-slate-300 mx-1">|</span>
          <span className="text-slate-400">Sort:</span>
          <select
            value={`${alertsSort.key}:${alertsSort.order}`}
            onChange={(e) => {
              const [key, order] = e.target.value.split(":");
              setAlertsSort({ key, order: order as "asc" | "desc" });
            }}
            className="text-xs border border-slate-200 rounded px-2 py-1 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#594fb6]"
          >
            <option value="created_at:desc">Newest first</option>
            <option value="created_at:asc">Oldest first</option>
            <option value="severity:desc">Highest severity</option>
            <option value="severity:asc">Lowest severity</option>
          </select>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-slate-200/60 shadow-sm">
          <CardContent className="pt-6">
            <p className="text-sm font-medium text-slate-500">Total Alerts</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{alertsMeta.total}</p>
          </CardContent>
        </Card>
        <Card className="border-slate-200/60 shadow-sm">
          <CardContent className="pt-6">
            <p className="text-sm font-medium text-slate-500">Unread</p>
            <p className="text-2xl font-bold text-amber-600 mt-1">{unreadAlerts}</p>
          </CardContent>
        </Card>
        <Card className="border-slate-200/60 shadow-sm">
          <CardContent className="pt-6">
            <p className="text-sm font-medium text-slate-500">Critical/High</p>
            <p className="text-2xl font-bold text-red-600 mt-1">{criticalAlerts}</p>
          </CardContent>
        </Card>
      </div>
      {alerts.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-slate-400 text-sm">No alerts.</CardContent></Card>
      ) : (
        <Card className="border-slate-200/60 shadow-sm">
          <div className="divide-y divide-slate-100">
            {alerts.map((a) => (
              <div key={a.id} className="p-4 hover:bg-slate-50/50 transition-colors">
                <div className="flex items-start gap-3">
                  <div className={`mt-1 p-1.5 rounded-lg shrink-0 ${a.severity === "critical" || a.severity === "high" ? "bg-red-50" : a.severity === "medium" ? "bg-amber-50" : "bg-slate-50"}`}>
                    {a.severity === "critical" || a.severity === "high" ? <ShieldAlert className="h-4 w-4 text-red-500" /> : <AlertTriangle className="h-4 w-4 text-amber-500" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="font-semibold text-sm text-slate-800">{a.title}</p>
                      {!a.is_read && <Badge className="text-[10px] h-5 bg-blue-500">New</Badge>}
                    </div>
                    {a.description && <p className="text-xs text-slate-500 line-clamp-2">{a.description}</p>}
                    <div className="flex items-center gap-2 mt-2">
                      <Badge variant="outline" className={`text-[10px] ${a.severity === "critical" ? "border-red-300 text-red-600" : a.severity === "high" ? "border-orange-300 text-orange-600" : a.severity === "medium" ? "border-amber-300 text-amber-600" : "border-slate-300 text-slate-600"}`}>
                        {a.severity}
                      </Badge>
                      <span className="text-[10px] text-slate-400">{new Date(a.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="px-4 pb-3">
            <PaginationBar
              meta={alertsMeta}
              onPageChange={(p) => setAlertsMeta((prev) => ({ ...prev, current_page: p }))}
              onPerPageChange={(n) => setAlertsMeta((prev) => ({ ...prev, per_page: n, current_page: 1 }))}
            />
          </div>
        </Card>
      )}
    </div>
  );

  const renderTab = () => {
    switch (activeTab) {
      case "overview": return renderOverview();
      case "competitors": return renderCompetitors();
      case "products": return renderProducts();
      case "social": return renderSocial();
      case "insights": return renderInsights();
      case "reports": return renderReports();
      case "alerts": return renderAlerts();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold text-slate-900">Business Intelligence</h1>
          </div>
          <p className="text-slate-500 mt-1">Monitor competitors, track market insights, and stay ahead.</p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchData}>
          <RefreshCw className="h-4 w-4 mr-2" /> Refresh
        </Button>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-slate-200 pb-1">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-t-lg transition-colors ${
              activeTab === tab.key
                ? "bg-white text-[#594fb6] border border-b-white border-slate-200 -mb-px"
                : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"
            }`}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {renderTab()}
    </div>
  );
}
