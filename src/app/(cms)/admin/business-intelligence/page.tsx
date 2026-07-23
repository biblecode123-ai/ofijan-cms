"use client";

import React, { useEffect, useState } from "react";
import { competitorApi, type Competitor, type CompetitorCategory, type CompetitorProduct, type AIInsight, type CompetitorAlert, type CompetitorSocialAccount } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  TrendingUp, Crosshair, BrainCircuit, AlertTriangle, RefreshCw, ExternalLink,
  Package, Radio, Globe, Bot, Settings, Users, FileText, Bell, LineChart, ShieldAlert,
  Star, Minus, Plus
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

export default function BusinessIntelligencePage() {
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [competitors, setCompetitors] = useState<Competitor[]>([]);
  const [categories, setCategories] = useState<CompetitorCategory[]>([]);
  const [products, setProducts] = useState<{ competitor: Competitor; products: CompetitorProduct[] }[]>([]);
  const [accounts, setAccounts] = useState<CompetitorSocialAccount[]>([]);
  const [insights, setInsights] = useState<AIInsight[]>([]);
  const [alerts, setAlerts] = useState<CompetitorAlert[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    setLoading(true);
    
    // Define helper to wrap calls with error handling
    const safeCall = async <T,>(call: Promise<T>, fallback: T): Promise<T> => {
      try {
        return await call;
      } catch (err) {
        console.error("BI Fetch Error:", err);
        return fallback;
      }
    };

    const [c, cat, p, sc, i, a] = await Promise.all([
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
              } catch (e) {
                console.error("Products Fetch Error:", e);
                return { competitor: comp, products: [] };
              }
            })
          );
          return results.filter((r) => r.products.length > 0);
        } catch (e) {
          console.error("Products List Fetch Error:", e);
          return [];
        }
      })(),
      safeCall(competitorApi.getSocialAccounts(), []),
      safeCall(competitorApi.getAIInsights(), []),
      safeCall(competitorApi.getAlerts(), []),
    ]);

    setCompetitors(Array.isArray(c) ? c : []);
    setCategories(Array.isArray(cat) ? cat : []);
    setProducts(p);
    setAccounts(Array.isArray(sc) ? sc : []);
    setInsights(Array.isArray(i) ? i : []);
    setAlerts(Array.isArray(a) ? a : []);
    setLoading(false);
  };

  const unreadAlerts = alerts.filter((a) => !a.is_read).length;
  const criticalAlerts = alerts.filter((a) => a.severity === "critical" || a.severity === "high").length;
  const totalFollowers = accounts.reduce((s, a) => s + (a.followers_count || 0), 0);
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
          { title: "AI Insights", value: insights.length, icon: BrainCircuit, color: "text-purple-600", bg: "bg-purple-50" },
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
          <CardContent className="pt-6"><p className="text-sm font-medium text-slate-500">Total Accounts</p><p className="text-2xl font-bold text-slate-900 mt-1">{accounts.length}</p></CardContent>
        </Card>
        <Card className="border-slate-200/60 shadow-sm">
          <CardContent className="pt-6"><p className="text-sm font-medium text-slate-500">Total Followers</p><p className="text-2xl font-bold text-slate-900 mt-1">{totalFollowers.toLocaleString()}</p></CardContent>
        </Card>
      </div>
      {accounts.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-slate-400 text-sm">No social accounts tracked.</CardContent></Card>
      ) : (
        <div className="space-y-2">
          {accounts.map((s) => (
            <Card key={s.id} className="border-slate-200/60 shadow-sm">
              <CardContent className="py-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Badge variant="outline" className="text-xs w-24 justify-center font-bold">{s.platform}</Badge>
                    <span className="font-semibold text-sm text-slate-800">{s.handle || s.platform}</span>
                  </div>
                  {s.followers_count !== undefined && s.followers_count !== null && (
                    <span className="text-sm text-slate-500 flex items-center gap-1"><Users className="h-3.5 w-3.5" />{s.followers_count.toLocaleString()}</span>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );

  const renderInsights = () => (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">AI-generated intelligence and analysis across all competitors.</p>
      {insights.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-slate-400 text-sm">No insights generated yet.</CardContent></Card>
      ) : (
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
      )}
    </div>
  );

  const renderReports = () => (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">Market analysis and competitive landscape overview.</p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: "Total Competitors", value: competitors.length, icon: TrendingUp, color: "text-blue-600", bg: "bg-blue-50" },
          { label: "Avg Funding (est.)", value: competitors.length > 0 ? `$${(totalFunding / competitors.length / 1_000_000).toFixed(1)}M` : "N/A", icon: Minus, color: "text-green-600", bg: "bg-green-50" },
          { label: "Active Categories", value: new Set(competitors.map((c) => c.category_id).filter(Boolean)).size, icon: Minus, color: "text-purple-600", bg: "bg-purple-50" },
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
                      <p className="text-xs text-slate-400">{c.funding_stage || c.headquarters || "N/A"}</p>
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

  const renderAlerts = () => (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">Monitor intelligence alerts and notifications.</p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-slate-200/60 shadow-sm">
          <CardContent className="pt-6">
            <p className="text-sm font-medium text-slate-500">Total Alerts</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{alerts.length}</p>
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
        <div className="space-y-2">
          {alerts.map((a) => (
            <Card key={a.id} className="border-slate-200/60 shadow-sm">
              <CardContent className="py-4">
                <div className="flex items-start gap-3">
                  <div className={`mt-1 p-1.5 rounded-lg ${a.severity === "critical" || a.severity === "high" ? "bg-red-50" : a.severity === "medium" ? "bg-amber-50" : "bg-slate-50"}`}>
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
              </CardContent>
            </Card>
          ))}
        </div>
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
