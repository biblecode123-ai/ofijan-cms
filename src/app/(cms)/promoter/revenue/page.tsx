"use client";

import React from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { RefreshCw, DollarSign, TrendingUp, Gift, AlertTriangle, BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePromoterRevenue, usePromoterPerformance } from "@/lib/hooks/use-promoter-dashboard";
import { toast } from "sonner";

const fmtCurr = (v: number) => new Intl.NumberFormat("en-ET", { style: "currency", currency: "ETB", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(v);
const fmtNum = (n: number) => n >= 1000 ? (n / 1000).toFixed(1) + "K" : n.toLocaleString();

const CHART_COLORS = ["#594fb6", "#3B82F6", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6"];

function StatCard({ title, value, icon: Icon, color = "blue", subtitle }: {
  title: string; value: string | number; icon: any; color?: string; subtitle?: string;
}) {
  return (
    <Card className="group hover:shadow-md transition-all duration-200">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-1.5">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{title}</p>
            <p className="text-2xl font-extrabold text-slate-900">{value}</p>
            {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
          </div>
          <div className={cn("p-2.5 rounded-xl shrink-0 transition-transform duration-200 group-hover:scale-110", {
            "bg-blue-500/10 text-blue-600": color === "blue",
            "bg-emerald-500/10 text-emerald-600": color === "emerald",
            "bg-amber-500/10 text-amber-600": color === "amber",
            "bg-purple-500/10 text-purple-600": color === "purple",
            "bg-rose-500/10 text-rose-600": color === "rose",
            "bg-violet-500/10 text-violet-600": color === "violet",
          } as any)}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function SimpleBar({ data, xKey, yKey, height = 200 }: { data: any[]; xKey: string; yKey: string; height?: number }) {
  if (!data?.length) return <div className="flex items-center justify-center h-32 text-sm text-slate-400">No data</div>;
  const max = Math.max(...data.map(d => d[yKey] || 0), 1);
  return (
    <div style={{ height }} className="w-full">
      <div className="flex items-end gap-1.5 h-full pb-1">
        {data.map((item, i) => {
          const pct = ((item[yKey] || 0) / max) * 100;
          return (
            <div key={i} className="flex-1 flex flex-col items-center gap-1 min-w-0 group">
              <span className="text-[10px] font-bold text-slate-700 opacity-0 group-hover:opacity-100 transition-opacity">{fmtNum(item[yKey])}</span>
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

export default function PromoterRevenuePage() {
  const { data: revenue, isLoading, error, refetch } = usePromoterRevenue();
  const { data: performance } = usePromoterPerformance();

  if (isLoading) return (
    <div className="space-y-6 max-w-[1400px] mx-auto">
      <Skeleton className="h-8 w-48 mb-2" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => <Card key={i}><CardContent className="p-5"><Skeleton className="h-3 w-20 mb-3" /><Skeleton className="h-8 w-16" /></CardContent></Card>)}
      </div>
    </div>
  );

  if (error && !revenue) return (
    <div className="flex flex-col items-center justify-center h-96 gap-4">
      <AlertTriangle className="h-8 w-8 text-red-400" />
      <p className="font-bold text-slate-900">Failed to load revenue data</p>
      <Button onClick={() => refetch()} variant="outline" size="sm"><RefreshCw className="h-4 w-4 mr-2" />Retry</Button>
    </div>
  );

  if (!revenue) return null;

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <DollarSign className="h-6 w-6 text-[#594fb6]" />
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Revenue Dashboard</h1>
          </div>
          <p className="text-slate-500 font-medium text-sm mt-0.5">Your earnings, commissions, and performance metrics</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => { refetch(); toast.success("Refreshed"); }} className="border-slate-200 h-9 px-4 rounded-lg font-semibold">
          <RefreshCw className="h-4 w-4 mr-2" /> Refresh
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="Revenue Generated" value={fmtCurr(revenue.generated_revenue)} icon={DollarSign} color="purple" />
        <StatCard title="Commission Rate" value={`${revenue.commission_rate}%`} icon={TrendingUp} color="blue" subtitle="per referral" />
        <StatCard title="Earned Commission" value={fmtCurr(revenue.earned_commission)} icon={Gift} color="violet" />
        <StatCard title="Paid Amount" value={fmtCurr(revenue.paid_amount)} icon={BarChart3} color="emerald" />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="Pending Payment" value={fmtCurr(revenue.pending_payment)} icon={AlertTriangle} color="amber" />
        <StatCard title="Approved Balance" value={fmtCurr(revenue.approved_balance)} icon={TrendingUp} color="emerald" />
        <StatCard title="Total Commissions" value={revenue.total_commissions_count} icon={BarChart3} color="blue" />
        {performance && <StatCard title="Revenue Per User" value={fmtCurr(performance.revenue_per_user)} icon={DollarSign} color="rose" />}
      </div>

      {/* Monthly Earnings Chart */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-bold"><BarChart3 className="h-5 w-5 text-[#594fb6]" /> Monthly Earnings (12 Mo)</CardTitle>
          <CardDescription>Your commission earnings per month</CardDescription>
        </CardHeader>
        <CardContent>
          <SimpleBar data={revenue.monthly_earnings} xKey="label" yKey="amount" height={220} />
        </CardContent>
      </Card>

      {/* Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base font-bold">Earnings Breakdown</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-3">
              {[
                { label: "Revenue Generated", value: revenue.generated_revenue, color: "text-[#594fb6]" },
                { label: "Earned Commission", value: revenue.earned_commission, color: "text-violet-600" },
                { label: "Approved Balance", value: revenue.approved_balance, color: "text-emerald-600" },
                { label: "Pending Payment", value: revenue.pending_payment, color: "text-amber-600" },
                { label: "Paid Amount", value: revenue.paid_amount, color: "text-emerald-600" },
              ].map((item) => (
                <div key={item.label} className="flex justify-between items-center p-3 rounded-lg bg-slate-50">
                  <span className="text-sm text-slate-600">{item.label}</span>
                  <span className={cn("font-bold", item.color)}>{fmtCurr(item.value)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base font-bold">Commission Summary</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-gradient-to-r from-[#594fb6]/5 to-transparent border border-[#594fb6]/10">
                <p className="text-xs text-slate-500 mb-1">Commission Formula</p>
                <p className="text-sm font-semibold text-slate-700">
                  Payment Amount × Commission Rate ({revenue.commission_rate}%)
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Example: 200 ETB subscription × {revenue.commission_rate}% = {fmtCurr(200 * (revenue.commission_rate / 100))}
                </p>
              </div>
              {performance && (
                <div className="space-y-2">
                  <div className="flex justify-between text-sm"><span className="text-slate-600">Conversion Rate</span><span className="font-bold text-[#594fb6]">{performance.conversion_rate}%</span></div>
                  <div className="flex justify-between text-sm"><span className="text-slate-600">Premium Conversion</span><span className="font-bold text-amber-600">{performance.premium_conversion_rate}%</span></div>
                  <div className="flex justify-between text-sm"><span className="text-slate-600">Revenue Per User</span><span className="font-bold text-slate-900">{fmtCurr(performance.revenue_per_user)}</span></div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
