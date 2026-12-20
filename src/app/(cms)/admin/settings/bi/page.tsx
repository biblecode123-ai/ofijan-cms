"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ArrowLeft,
  BarChart3,
  RefreshCw,
  Code2,
  LayoutDashboard,
  Users,
  Wallet,
  FileText,
  Crown,
  Activity,
  ShieldAlert,
  Inbox,
} from "lucide-react";
import { adminApi } from "@/lib/api";

interface CategoryRow {
  id: number;
  name: string;
  exam_count?: number;
  question_count?: number;
  student_engagement?: number;
  total_attempts?: number;
}

interface AnalyticsData {
  total_users?: number;
  total_revenue?: number;
  lifetime_revenue?: number;
  total_exams?: number;
  active_subscriptions?: number;
  attempts?: { daily?: number; weekly?: number; monthly?: number; lifetime?: number };
  categories?: CategoryRow[];
  [key: string]: any;
}

const nf = new Intl.NumberFormat();
const money = new Intl.NumberFormat("en-ET", {
  style: "currency",
  currency: "ETB",
  maximumFractionDigits: 0,
});

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export default function BiSettingsPage() {
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [raw, setRaw] = useState(false);

  const fetchAnalytics = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res: any = await adminApi.getDetailedAnalytics();
      const data: AnalyticsData =
        res && typeof res === "object" && res.data && typeof res.data === "object" ? res.data : res || {};
      setAnalytics(data);
    } catch (err) {
      console.error("Failed to load detailed analytics:", err);
      setError(err instanceof Error ? err.message : "Failed to load analytics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const categories = Array.isArray(analytics?.categories) ? analytics!.categories : [];
  const attempts = analytics?.attempts || {};
  const maxAttempts = Math.max(1, ...categories.map((c) => num(c.total_attempts)));
  const maxQuestions = Math.max(1, ...categories.map((c) => num(c.question_count)));

  const kpis = [
    { label: "Total users", value: nf.format(num(analytics?.total_users)), icon: Users, tone: "text-blue-600" },
    { label: "Total revenue", value: money.format(num(analytics?.total_revenue)), icon: Wallet, tone: "text-emerald-600" },
    { label: "Lifetime revenue", value: money.format(num(analytics?.lifetime_revenue)), icon: Wallet, tone: "text-teal-600" },
    { label: "Total exams", value: nf.format(num(analytics?.total_exams)), icon: FileText, tone: "text-violet-600" },
    { label: "Active subscriptions", value: nf.format(num(analytics?.active_subscriptions)), icon: Crown, tone: "text-amber-600" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/admin/settings">
            <Button variant="ghost" size="icon" className="rounded-xl" aria-label="Back to settings">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-teal-50 rounded-2xl">
              <BarChart3 className="h-6 w-6 text-teal-600" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                Business Intelligence
              </h1>
              <p className="text-slate-500 text-sm">
                Platform totals, exam attempts, and category performance
              </p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-slate-200 p-1">
            <Button
              size="sm"
              variant={!raw ? "secondary" : "ghost"}
              className="h-7 gap-1.5"
              onClick={() => setRaw(false)}
            >
              <LayoutDashboard className="h-3.5 w-3.5" /> Overview
            </Button>
            <Button
              size="sm"
              variant={raw ? "secondary" : "ghost"}
              className="h-7 gap-1.5"
              onClick={() => setRaw(true)}
            >
              <Code2 className="h-3.5 w-3.5" /> Raw
            </Button>
          </div>
          <Button variant="outline" size="sm" onClick={fetchAnalytics} disabled={loading} className="gap-2">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <ShieldAlert className="h-5 w-5 text-red-600 shrink-0" />
              <div>
                <p className="font-semibold text-red-900 text-sm">Could not load analytics</p>
                <p className="text-xs text-red-700">{error}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={fetchAnalytics}>
              <RefreshCw className="h-4 w-4 mr-1.5" />
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {raw ? (
        <Card className="rounded-2xl border-slate-200 overflow-hidden">
          <CardContent className="p-0">
            <pre className="text-xs bg-slate-950 text-slate-50 p-4 rounded overflow-auto max-h-[32rem]">
              {JSON.stringify(analytics, null, 2)}
            </pre>
          </CardContent>
        </Card>
      ) : loading && !analytics ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            {[1, 2, 3, 4, 5].map((i) => (
              <Card key={i}>
                <CardContent className="p-5 space-y-3">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-7 w-24" />
                </CardContent>
              </Card>
            ))}
          </div>
          <Card>
            <CardContent className="p-6 space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-8 w-full" />
              ))}
            </CardContent>
          </Card>
        </div>
      ) : (
        <>
          {/* KPI cards */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            {kpis.map((k) => {
              const Icon = k.icon;
              return (
                <div key={k.label} className="cms-kpi p-5">
                  <div className="flex items-center justify-between">
                    <p className="cms-tag">{k.label}</p>
                    <Icon className={`h-4 w-4 ${k.tone}`} />
                  </div>
                  <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-slate-900 truncate">
                    {loading ? <Skeleton className="h-6 w-20" /> : k.value}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Attempts breakdown */}
          <Card className="rounded-2xl border-slate-200">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Activity className="h-4 w-4 text-teal-600" />
                Exam attempts
              </CardTitle>
              <CardDescription>How many exam attempts happened in each period.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                {[
                  { label: "Today", value: attempts.daily },
                  { label: "This week", value: attempts.weekly },
                  { label: "This month", value: attempts.monthly },
                  { label: "Lifetime", value: attempts.lifetime },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl border border-slate-200 p-4">
                    <p className="cms-tag">{item.label}</p>
                    <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                      {nf.format(num(item.value))}
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Category performance */}
          <Card className="rounded-2xl border-slate-200 overflow-hidden">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Category performance</CardTitle>
              <CardDescription>
                Exams, questions, and attempts for each exam category.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {categories.length === 0 ? (
                <div className="p-12 text-center space-y-2">
                  <Inbox className="h-8 w-8 text-slate-400 mx-auto" />
                  <p className="font-semibold text-slate-700">No category data yet</p>
                  <p className="text-sm text-slate-500">
                    Category rows appear after exams and attempts exist.
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Exams</TableHead>
                      <TableHead className="text-right">Questions</TableHead>
                      <TableHead className="text-right">Students</TableHead>
                      <TableHead className="w-48">Attempts</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {categories.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell className="font-medium text-slate-900">{c.name}</TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {nf.format(num(c.exam_count))}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          <span>{nf.format(num(c.question_count))}</span>
                          <div className="mt-1 h-1 w-24 ml-auto rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full bg-teal-500"
                              style={{ width: `${(num(c.question_count) / maxQuestions) * 100}%` }}
                            />
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {nf.format(num(c.student_engagement))}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-2">
                            <div className="h-1.5 flex-1 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className="h-full bg-[#594fb6]"
                                style={{ width: `${(num(c.total_attempts) / maxAttempts) * 100}%` }}
                              />
                            </div>
                            <span className="font-mono text-[13px] tabular-nums w-14 text-right">
                              {nf.format(num(c.total_attempts))}
                            </span>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {Object.keys(analytics || {}).length === 0 && !loading && (
            <Card className="rounded-2xl border-dashed border-2">
              <CardContent className="p-10 text-center space-y-2">
                <Badge variant="outline">No data</Badge>
                <p className="text-sm text-slate-500">
                  The analytics endpoint returned no figures. Try Refresh.
                </p>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
