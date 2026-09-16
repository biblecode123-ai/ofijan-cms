"use client";

import React, { useState, useCallback } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  BarChart3, MousePointerClick, UserPlus, Users, Crown, TrendingUp,
  RefreshCw, DollarSign, Activity, Globe, Send, Gift, Target,
  ArrowUpRight, ArrowDownRight, AlertTriangle, Rocket, Link2, Copy, Check,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { usePromoterAllMetrics } from "@/lib/hooks/use-promoter-dashboard";

const fmtCurr = (v: number) => new Intl.NumberFormat("en-ET", { style: "currency", currency: "ETB", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(v);
const fmtNum = (n: number) => n >= 1000000 ? (n / 1000000).toFixed(1) + "M" : n >= 1000 ? (n / 1000).toFixed(1) + "K" : n.toLocaleString();

const STAT_COLORS: Record<string, { bg: string; text: string }> = {
  violet: { bg: "bg-violet-500/10", text: "text-violet-600" },
  blue: { bg: "bg-blue-500/10", text: "text-blue-600" },
  emerald: { bg: "bg-emerald-500/10", text: "text-emerald-600" },
  amber: { bg: "bg-amber-500/10", text: "text-amber-600" },
  purple: { bg: "bg-purple-500/10", text: "text-purple-600" },
  rose: { bg: "bg-rose-500/10", text: "text-rose-600" },
};

const CHART_COLORS = ["#594fb6", "#3B82F6", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6"];

function StatCard({ title, value, icon: Icon, color = "blue", subtitle }: {
  title: string; value: string | number; icon: any; color?: string; subtitle?: string;
}) {
  const c = STAT_COLORS[color] || STAT_COLORS.blue;
  return (
    <Card className="group hover:shadow-md transition-all duration-200">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-1.5">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{title}</p>
            <p className="text-2xl font-extrabold text-slate-900">{value}</p>
            {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
          </div>
          <div className={cn("p-2.5 rounded-xl shrink-0 transition-transform duration-200 group-hover:scale-110", c.bg, c.text)}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function HorizontalBar({ data, xKey, yKey, height = 200 }: { data: any[]; xKey: string; yKey: string; height?: number }) {
  if (!data?.length) return <div className="flex items-center justify-center h-32 text-sm text-slate-400">No data</div>;
  const max = Math.max(...data.map(d => d[yKey] || 0), 1);
  return (
    <div style={{ height }} className="w-full space-y-2">
      {data.slice(0, 10).map((item, i) => {
        const pct = ((item[yKey] || 0) / max) * 100;
        return (
          <div key={i} className="flex items-center gap-2 group">
            <span className="text-[10px] text-slate-500 w-16 truncate text-right shrink-0">{item[xKey]}</span>
            <div className="flex-1 bg-slate-100 rounded-full h-5 overflow-hidden">
              <div className="h-full rounded-full transition-all duration-500 flex items-center justify-end pr-2"
                style={{ width: `${Math.max(pct, 2)}%`, backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}>
                <span className="text-[9px] text-white font-bold drop-shadow-sm">{item[yKey]}</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function SimpleBar({ data, xKey, yKey, height = 160 }: { data: any[]; xKey: string; yKey: string; height?: number }) {
  if (!data?.length) return <div className="flex items-center justify-center h-32 text-sm text-slate-400">No data</div>;
  const max = Math.max(...data.map(d => d[yKey] || 0), 1);
  return (
    <div style={{ height }} className="w-full">
      <div className="flex items-end gap-1.5 h-full pb-1">
        {data.map((item, i) => {
          const pct = ((item[yKey] || 0) / max) * 100;
          return (
            <div key={i} className="flex-1 flex flex-col items-center gap-1 min-w-0 group">
              <span className="text-[10px] font-bold text-slate-700 opacity-0 group-hover:opacity-100 transition-opacity">{item[yKey]}</span>
              <div className="w-full rounded-t-md transition-all duration-300 hover:opacity-80 cursor-pointer"
                style={{ height: `${Math.max(pct, 0.5)}%`, backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}
                title={`${item[xKey]}: ${item[yKey]}`} />
              <span className="text-[9px] text-slate-500 truncate w-full text-center leading-tight">{item[xKey]}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <Card key={i}><CardContent className="p-5"><Skeleton className="h-3 w-20 mb-3" /><Skeleton className="h-8 w-16 mb-2" /><Skeleton className="h-3 w-12" /></CardContent></Card>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="h-64"><CardContent className="p-6"><Skeleton className="h-full w-full rounded-xl" /></CardContent></Card>
        <Card className="h-64"><CardContent className="p-6"><Skeleton className="h-full w-full rounded-xl" /></CardContent></Card>
      </div>
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center h-96 gap-4">
      <div className="p-4 bg-red-50 rounded-full"><AlertTriangle className="h-8 w-8 text-red-400" /></div>
      <p className="text-slate-900 font-bold">Failed to load dashboard</p>
      <p className="text-slate-500 text-sm max-w-md text-center">{message}</p>
      <Button onClick={onRetry} variant="outline" size="sm"><RefreshCw className="h-4 w-4 mr-2" />Retry</Button>
    </div>
  );
}

/**
 * True when every meaningful metric is zero — i.e. a brand-new promoter
 * (or the graceful-empty fallback served when the backend endpoint isn't
 * deployed yet). In that case the dashboard is meaningless, so we surface
 * an onboarding banner instead of a wall of zeroes.
 */
function hasAnyActivity(metrics: {
  summary: any; referrals: any; revenue: any; performance: any;
}): boolean {
  const { summary, referrals, revenue } = metrics;
  return [
    summary?.total_clicks,
    summary?.total_registrations,
    summary?.converted_users,
    referrals?.total_clicks,
    referrals?.registered_users,
    referrals?.premium_users,
    revenue?.generated_revenue,
    revenue?.earned_commission,
    revenue?.total_commissions_count,
  ].some((v) => Number(v) > 0);
}

function OnboardingBanner({ referralCode }: { referralCode?: string }) {
  const [copied, setCopied] = useState(false);

  const copyReferralCode = async () => {
    try {
      // Must include ?ref=CODE or the signup is never credited to this promoter
      const code = referralCode || "";
      const url = `${window.location.origin}/register${code ? `?ref=${encodeURIComponent(code)}` : ""}`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Registration link copied!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy link");
    }
  };

  const hasCode = !!referralCode;

  return (
    <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#594fb6] via-[#4a41a0] to-[#3d3578] text-white shadow-xl shadow-[#594fb6]/20">
      {/* Decorative glow blobs */}
      <div className="absolute -top-16 -right-16 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
      <div className="absolute -bottom-20 -left-10 h-72 w-72 rounded-full bg-[#8B5CF6]/20 blur-3xl" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-40 w-40 rounded-full bg-white/5 blur-2xl" />

      <div className="relative p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center gap-6">
        <div className="flex items-start gap-4 flex-1">
          <div className="shrink-0 h-14 w-14 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center">
            <Rocket className="h-7 w-7" />
          </div>
          <div className="space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-widest text-white/60">Get Started</p>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Share your referral link to start earning
            </h2>
            <p className="text-sm text-white/70 leading-relaxed max-w-xl">
              You haven&apos;t referred anyone yet. Share your unique link with friends — you&apos;ll earn a
              commission on every signup and premium purchase they make.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/promoter/links"
                className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-white text-[#594fb6] text-sm font-bold shadow-sm hover:bg-white/90 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
              >
                <Link2 className="h-4 w-4" />
                Get My Referral Links
              </Link>
              {hasCode && (
                <button
                  onClick={copyReferralCode}
                  className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-white/10 border border-white/20 text-white text-sm font-semibold hover:bg-white/20 transition-all duration-200"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? "Copied!" : "Copy Signup Link"}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── PAGE ─────────────────────────────────────────────

export default function PromoterDashboardPage() {
  const { data: metrics, isLoading, error, refetch, dataUpdatedAt } = usePromoterAllMetrics();
  const [activeTab, setActiveTab] = useState("overview");

  const handleRefresh = useCallback(() => { refetch(); toast.success("Dashboard refreshed"); }, [refetch]);

  if (isLoading) return <LoadingSkeleton />;
  if (error && !metrics) return <ErrorState message={error.message} onRetry={handleRefresh} />;
  if (!metrics) return <LoadingSkeleton />;

  const { summary, referrals, revenue, performance } = metrics;
  const updatedAt = dataUpdatedAt ? new Date(dataUpdatedAt).toLocaleTimeString() : null;
  const showOnboarding = !hasAnyActivity(metrics);

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      {/* ONBOARDING BANNER — shown when the promoter has no activity yet (or
          the backend gracefully returned an empty dashboard) */}
      {showOnboarding && <OnboardingBanner referralCode={summary?.promoter?.code} />}

      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Gift className="h-6 w-6 text-[#594fb6]" />
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Promoter Dashboard</h1>
          </div>
          <p className="text-slate-500 font-medium text-sm mt-0.5">Track your referral performance, commissions, and earnings</p>
          {summary?.promoter && (
            <div className="flex items-center gap-3 mt-1.5">
              <Badge variant="outline" className="bg-[#594fb6]/5 text-[#594fb6] border-[#594fb6]/20 text-[10px] font-semibold">
                Code: {summary.promoter.code}
              </Badge>
              <Badge variant="outline" className={cn(
                "text-[10px] font-semibold",
                summary.promoter.status === "active" ? "bg-emerald-50 text-emerald-700 border-emerald-100" : "bg-amber-50 text-amber-700 border-amber-100"
              )}>{summary.promoter.status}</Badge>
            </div>
          )}
        </div>
        <div className="flex items-center gap-3">
          {updatedAt && <span className="text-xs text-slate-400"><Activity className="h-3 w-3 inline mr-1" />{updatedAt}</span>}
          <Button variant="outline" size="sm" onClick={handleRefresh} className="border-slate-200 h-9 px-4 rounded-lg font-semibold">
            <RefreshCw className="h-4 w-4 mr-2" /> Refresh
          </Button>
        </div>
      </div>

      {/* ─── KPI CARDS ─── */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard title="Total Clicks" value={fmtNum(summary.total_clicks)} icon={MousePointerClick} color="violet" />
        <StatCard title="Total Signups" value={fmtNum(summary.total_registrations)} icon={UserPlus} color="blue" />
        <StatCard title="Converted Users" value={fmtNum(summary.converted_users)} icon={Users} subtitle={`${referrals.conversion_rate}% conversion`} color="emerald" />
        <StatCard title="Premium Users" value={fmtNum(referrals.premium_users)} icon={Crown} subtitle={`${referrals.premium_conversion_rate}% premium`} color="amber" />
        <StatCard title="Revenue Generated" value={fmtCurr(revenue.generated_revenue)} icon={DollarSign} color="purple" />
        <StatCard title="Commission Earned" value={fmtCurr(revenue.earned_commission)} icon={Gift} subtitle={`${fmtCurr(revenue.pending_payment)} pending`} color="rose" />
      </div>

      {/* ─── TABS ─── */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="bg-white border border-slate-200 rounded-xl p-1 shadow-sm overflow-x-auto">
          <TabsTrigger value="overview" className="rounded-lg data-[state=active]:bg-[#594fb6] data-[state=active]:text-white text-slate-600 font-semibold text-xs px-4 py-2">
            <Activity className="h-3.5 w-3.5 mr-1.5" /> Performance
          </TabsTrigger>
          <TabsTrigger value="revenue" className="rounded-lg data-[state=active]:bg-[#594fb6] data-[state=active]:text-white text-slate-600 font-semibold text-xs px-4 py-2">
            <DollarSign className="h-3.5 w-3.5 mr-1.5" /> Revenue
          </TabsTrigger>
          <TabsTrigger value="funnel" className="rounded-lg data-[state=active]:bg-[#594fb6] data-[state=active]:text-white text-slate-600 font-semibold text-xs px-4 py-2">
            <Target className="h-3.5 w-3.5 mr-1.5" /> Conversion Funnel
          </TabsTrigger>
        </TabsList>

        {/* TAB: Overview / Performance */}
        <TabsContent value="overview" className="space-y-6 mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base font-bold"><BarChart3 className="h-5 w-5 text-[#594fb6]" /> Registration Trend (6 Mo)</CardTitle>
                <CardDescription>Monthly new user registrations from your referrals</CardDescription>
              </CardHeader>
              <CardContent>
                <SimpleBar data={summary.registration_trend} xKey="label" yKey="count" height={180} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base font-bold"><MousePointerClick className="h-5 w-5 text-[#594fb6]" /> Click Trend (6 Mo)</CardTitle>
                <CardDescription>Monthly referral link clicks</CardDescription>
              </CardHeader>
              <CardContent>
                <SimpleBar data={referrals.click_trend} xKey="label" yKey="count" height={180} />
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base font-bold"><Send className="h-5 w-5 text-[#594fb6]" /> Marketing Performance by Source</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {performance.by_source?.length
                  ? performance.by_source.map((s, i) => (
                      <div key={s.source} className="flex items-center justify-between p-3 rounded-lg bg-slate-50 hover:bg-slate-100 transition-colors">
                        <div className="flex items-center gap-3">
                          <div className="p-1.5 rounded-lg bg-[#594fb6]/10"><Globe className="h-3.5 w-3.5 text-[#594fb6]" /></div>
                          <div><p className="text-sm font-semibold text-slate-900">{s.source}</p><p className="text-[10px] text-slate-400">{s.total_users} users</p></div>
                        </div>
                        <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-100 text-[10px]">{s.conversion_rate}%</Badge>
                      </div>
                    ))
                  : <div className="text-center py-8 text-sm text-slate-400">No source data yet. Start sharing your referral links!</div>}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB: Revenue */}
        <TabsContent value="revenue" className="space-y-6 mt-0">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard title="Revenue Generated" value={fmtCurr(revenue.generated_revenue)} icon={DollarSign} color="purple" />
            <StatCard title="Commission Rate" value={`${revenue.commission_rate}%`} icon={TrendingUp} color="blue" />
            <StatCard title="Pending Payment" value={fmtCurr(revenue.pending_payment)} icon={AlertTriangle} color="amber" />
            <StatCard title="Paid Amount" value={fmtCurr(revenue.paid_amount)} icon={Gift} color="emerald" />
          </div>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base font-bold"><BarChart3 className="h-5 w-5 text-[#594fb6]" /> Monthly Earnings (12 Mo)</CardTitle>
              <CardDescription>Commission earned per month</CardDescription>
            </CardHeader>
            <CardContent>
              <SimpleBar data={revenue.monthly_earnings} xKey="label" yKey="amount" height={200} />
            </CardContent>
          </Card>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-bold">Earnings Breakdown</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex justify-between items-center p-3 rounded-lg bg-slate-50">
                    <span className="text-sm text-slate-600">Earned Commission</span>
                    <span className="font-bold text-slate-900">{fmtCurr(revenue.earned_commission)}</span>
                  </div>
                  <div className="flex justify-between items-center p-3 rounded-lg bg-slate-50">
                    <span className="text-sm text-slate-600">Approved Balance</span>
                    <span className="font-bold text-emerald-600">{fmtCurr(revenue.approved_balance)}</span>
                  </div>
                  <div className="flex justify-between items-center p-3 rounded-lg bg-slate-50">
                    <span className="text-sm text-slate-600">Pending Payment</span>
                    <span className="font-bold text-amber-600">{fmtCurr(revenue.pending_payment)}</span>
                  </div>
                  <div className="flex justify-between items-center p-3 rounded-lg bg-slate-50">
                    <span className="text-sm text-slate-600">Paid Amount</span>
                    <span className="font-bold text-emerald-600">{fmtCurr(revenue.paid_amount)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-bold">Performance Summary</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex justify-between items-center p-3 rounded-lg bg-slate-50">
                    <span className="text-sm text-slate-600">Total Commissions</span>
                    <span className="font-bold text-slate-900">{revenue.total_commissions_count}</span>
                  </div>
                  <div className="flex justify-between items-center p-3 rounded-lg bg-slate-50">
                    <span className="text-sm text-slate-600">Conversion Rate</span>
                    <span className="font-bold text-[#594fb6]">{performance.conversion_rate}%</span>
                  </div>
                  <div className="flex justify-between items-center p-3 rounded-lg bg-slate-50">
                    <span className="text-sm text-slate-600">Premium Conversion</span>
                    <span className="font-bold text-amber-600">{performance.premium_conversion_rate}%</span>
                  </div>
                  <div className="flex justify-between items-center p-3 rounded-lg bg-slate-50">
                    <span className="text-sm text-slate-600">Revenue Per User</span>
                    <span className="font-bold text-slate-900">{fmtCurr(performance.revenue_per_user)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* TAB: Conversion Funnel */}
        <TabsContent value="funnel" className="space-y-6 mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-3">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base font-bold"><Target className="h-5 w-5 text-[#594fb6]" /> Conversion Funnel</CardTitle>
                <CardDescription>From clicks to premium users</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-center gap-4 py-6">
                  {/* Clicks */}
                  <div className="flex flex-col items-center gap-2">
                    <div className="h-20 w-20 rounded-full bg-violet-100 flex items-center justify-center border-4 border-violet-300">
                      <MousePointerClick className="h-8 w-8 text-violet-600" />
                    </div>
                    <p className="text-2xl font-extrabold text-slate-900">{fmtNum(referrals.total_clicks)}</p>
                    <p className="text-xs text-slate-500">Clicks</p>
                  </div>
                  <TrendingUp className="h-6 w-6 text-slate-300" />
                  {/* Visitors / Registered */}
                  <div className="flex flex-col items-center gap-2">
                    <div className="h-20 w-20 rounded-full bg-blue-100 flex items-center justify-center border-4 border-blue-300">
                      <UserPlus className="h-8 w-8 text-blue-600" />
                    </div>
                    <p className="text-2xl font-extrabold text-slate-900">{fmtNum(referrals.registered_users)}</p>
                    <p className="text-xs text-slate-500">Registered</p>
                  </div>
                  <TrendingUp className="h-6 w-6 text-slate-300" />
                  {/* Premium Users */}
                  <div className="flex flex-col items-center gap-2">
                    <div className="h-20 w-20 rounded-full bg-amber-100 flex items-center justify-center border-4 border-amber-300">
                      <Crown className="h-8 w-8 text-amber-600" />
                    </div>
                    <p className="text-2xl font-extrabold text-slate-900">{fmtNum(referrals.premium_users)}</p>
                    <p className="text-xs text-slate-500">Premium</p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4 mt-4">
                  <div className="text-center p-3 rounded-lg bg-slate-50">
                    <p className="text-lg font-extrabold text-violet-600">{referrals.conversion_rate}%</p>
                    <p className="text-[10px] text-slate-500">Click → Register</p>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-slate-50">
                    <p className="text-lg font-extrabold text-blue-600">{referrals.premium_conversion_rate}%</p>
                    <p className="text-[10px] text-slate-500">Register → Premium</p>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-slate-50">
                    <p className="text-lg font-extrabold text-emerald-600">{fmtCurr(performance.revenue_per_user)}</p>
                    <p className="text-[10px] text-slate-500">Revenue / User</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
