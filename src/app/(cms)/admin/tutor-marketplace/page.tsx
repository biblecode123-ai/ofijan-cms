"use client";

import React, { useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useQuery } from "@tanstack/react-query";
import { fetchApi } from "@/lib/api";
import { toast } from "sonner";
import {
  LayoutDashboard, FileText, Users, Send, Target, Radio,
  DollarSign, MessageSquare, BarChart3, RefreshCw,
  TrendingUp, UserPlus, CheckCircle2, Clock, AlertTriangle,
  Bot, GraduationCap, Globe, ArrowUpRight, Star,
} from "lucide-react";
import { cn } from "@/lib/utils";
import Link from "next/link";

const fmtCurr = (v: number) =>
  new Intl.NumberFormat("en-ET", { style: "currency", currency: "ETB", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(v);

const fmtNum = (n: number) =>
  n >= 1_000_000 ? (n / 1_000_000).toFixed(1) + "M" :
  n >= 1_000 ? (n / 1_000).toFixed(1) + "K" :
  n.toLocaleString();

const STAT_COLORS: Record<string, { bg: string; text: string }> = {
  purple: { bg: "bg-purple-500/10", text: "text-purple-600" },
  blue: { bg: "bg-blue-500/10", text: "text-blue-600" },
  green: { bg: "bg-green-500/10", text: "text-green-600" },
  emerald: { bg: "bg-emerald-500/10", text: "text-emerald-600" },
  amber: { bg: "bg-amber-500/10", text: "text-amber-600" },
  violet: { bg: "bg-violet-500/10", text: "text-violet-600" },
  rose: { bg: "bg-rose-500/10", text: "text-rose-600" },
  cyan: { bg: "bg-cyan-500/10", text: "text-cyan-600" },
};

function StatCard({ title, value, icon: Icon, color = "blue", subtitle, href }: {
  title: string; value: string | number; icon: any; color?: string; subtitle?: string; href?: string;
}) {
  const c = STAT_COLORS[color] || STAT_COLORS.blue;
  const content = (
    <Card className="group hover:shadow-md transition-all duration-200 cursor-pointer">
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
  return href ? <Link href={href}>{content}</Link> : content;
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Card key={i}><CardContent className="p-5"><Skeleton className="h-3 w-20 mb-3" /><Skeleton className="h-8 w-16 mb-2" /><Skeleton className="h-3 w-12" /></CardContent></Card>
        ))}
      </div>
    </div>
  );
}

export default function TutorMarketplaceDashboardPage() {
  const [refreshing, setRefreshing] = useState(false);

  const { data: stats, isLoading, error, refetch } = useQuery({
    queryKey: ["tutor-marketplace", "dashboard"],
    queryFn: () => fetchApi<any>("/admin/tutor-marketplace/dashboard"),
    staleTime: 5 * 60 * 1000,
  });

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
    toast.success("Dashboard refreshed");
  }, [refetch]);

  if (isLoading) return <LoadingSkeleton />;

  const s = stats || {};

  const quickLinks = [
    { title: "Dashboard", href: "/admin/tutor-marketplace", icon: LayoutDashboard, color: "blue", desc: "Overview & metrics" },
    { title: "Applications", href: "/admin/tutor-marketplace/applications", icon: FileText, color: "purple", desc: "Review pending applications" },
    { title: "Approved Tutors", href: "/admin/tutor-marketplace/tutors", icon: Users, color: "green", desc: "Manage active tutors" },
    { title: "Requests", href: "/admin/tutor-marketplace/requests", icon: Send, color: "blue", desc: "View incoming requests" },
    { title: "Smart Matching", href: "/admin/tutor-marketplace/matching", icon: Bot, color: "violet", desc: "AI tutor recommendations" },
    { title: "Assignments", href: "/admin/tutor-marketplace/assignments", icon: Target, color: "amber", desc: "Manage assignments" },
    { title: "Active Sessions", href: "/admin/tutor-marketplace/sessions", icon: Radio, color: "emerald", desc: "Ongoing sessions" },
    { title: "Payments", href: "/admin/tutor-marketplace/payments", icon: DollarSign, color: "cyan", desc: "Payment tracking" },
    { title: "Reviews", href: "/admin/tutor-marketplace/reviews", icon: Star, color: "rose", desc: "Tutor reviews" },
    { title: "Reports", href: "/admin/tutor-marketplace/reports", icon: BarChart3, color: "blue", desc: "Analytics & reports" },
  ];

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <GraduationCap className="h-6 w-6 text-[#594fb6]" />
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Tutor Marketplace</h1>
          </div>
          <p className="text-slate-500 font-medium text-sm mt-0.5">
            Manage tutor applications, requests, assignments, and sessions
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={handleRefresh} disabled={refreshing} className="border-slate-200 h-9 px-4 rounded-lg font-semibold">
            <RefreshCw className={cn("h-4 w-4 mr-2", refreshing && "animate-spin")} /> Refresh
          </Button>
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="Total Applications" value={fmtNum(s.total_applications || 0)} icon={FileText} color="purple"
          subtitle={`${fmtNum(s.pending_applications || 0)} pending`} href="/admin/tutor-marketplace/applications" />
        <StatCard title="Approved Tutors" value={fmtNum(s.approved_tutors || 0)} icon={Users} color="green"
          subtitle="Active tutors" href="/admin/tutor-marketplace/tutors" />
        <StatCard title="Total Requests" value={fmtNum(s.total_requests || 0)} icon={Send} color="blue"
          subtitle={`${fmtNum(s.pending_requests || 0)} pending`} href="/admin/tutor-marketplace/requests" />
        <StatCard title="Active Assignments" value={fmtNum(s.active_assignments || 0)} icon={Target} color="amber"
          subtitle={s.completed_sessions ? `${s.completed_sessions} completed sessions` : undefined} href="/admin/tutor-marketplace/assignments" />
      </div>

      {/* QUICK LINKS */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-bold">
            <LayoutDashboard className="h-5 w-5 text-[#594fb6]" /> Quick Access
          </CardTitle>
          <CardDescription>Navigate to each section of the Tutor Marketplace</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
            {quickLinks.map((link, i) => {
              const c = STAT_COLORS[link.color] || STAT_COLORS.blue;
              return (
                <Link key={i} href={link.href}>
                  <div className="flex flex-col items-center gap-2 p-4 rounded-xl border border-slate-100 hover:border-[#594fb6]/30 hover:shadow-md transition-all duration-200 group cursor-pointer">
                    <div className={cn("p-2.5 rounded-xl transition-transform duration-200 group-hover:scale-110", c.bg, c.text)}>
                      <link.icon className="h-5 w-5" />
                    </div>
                    <p className="text-xs font-bold text-slate-700 text-center">{link.title}</p>
                    <p className="text-[9px] text-slate-400 text-center leading-tight">{link.desc}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* STATUS OVERVIEW */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-bold">
              <FileText className="h-4 w-4 text-[#594fb6]" /> Application Pipeline
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-lg bg-amber-50">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-amber-600" />
                  <span className="text-sm font-medium text-amber-700">Pending Review</span>
                </div>
                <span className="text-lg font-bold text-amber-700">{fmtNum(s.pending_applications || 0)}</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-emerald-50">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span className="text-sm font-medium text-emerald-700">Approved</span>
                </div>
                <span className="text-lg font-bold text-emerald-700">{fmtNum((s.total_applications || 0) - (s.pending_applications || 0))}</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-slate-600" />
                  <span className="text-sm font-medium text-slate-700">Active Tutors</span>
                </div>
                <span className="text-lg font-bold text-slate-700">{fmtNum(s.approved_tutors || 0)}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-bold">
              <TrendingUp className="h-4 w-4 text-[#594fb6]" /> Request Pipeline
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-lg bg-blue-50">
                <div className="flex items-center gap-2">
                  <Send className="h-4 w-4 text-blue-600" />
                  <span className="text-sm font-medium text-blue-700">New Requests</span>
                </div>
                <span className="text-lg font-bold text-blue-700">{fmtNum(s.pending_requests || 0)}</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-violet-50">
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-violet-600" />
                  <span className="text-sm font-medium text-violet-700">Active Assignments</span>
                </div>
                <span className="text-lg font-bold text-violet-700">{fmtNum(s.active_assignments || 0)}</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-emerald-50">
                <div className="flex items-center gap-2">
                  <Radio className="h-4 w-4 text-emerald-600" />
                  <span className="text-sm font-medium text-emerald-700">Completed Sessions</span>
                </div>
                <span className="text-lg font-bold text-emerald-700">{fmtNum(s.completed_sessions || 0)}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-bold">
              <GraduationCap className="h-4 w-4 text-[#594fb6]" /> Quick Actions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Link href="/admin/tutor-marketplace/applications">
              <Button variant="outline" className="w-full justify-start h-10 rounded-lg border-slate-200 hover:border-[#594fb6]/30">
                <FileText className="h-4 w-4 mr-2 text-[#594fb6]" /> Review Applications
              </Button>
            </Link>
            <Link href="/admin/tutor-marketplace/requests">
              <Button variant="outline" className="w-full justify-start h-10 rounded-lg border-slate-200 hover:border-[#594fb6]/30">
                <Send className="h-4 w-4 mr-2 text-blue-600" /> View Requests
              </Button>
            </Link>
            <Link href="/admin/tutor-marketplace/assignments">
              <Button variant="outline" className="w-full justify-start h-10 rounded-lg border-slate-200 hover:border-[#594fb6]/30">
                <Target className="h-4 w-4 mr-2 text-amber-600" /> Manage Assignments
              </Button>
            </Link>
            <Link href="/admin/tutor-marketplace/tutors">
              <Button variant="outline" className="w-full justify-start h-10 rounded-lg border-slate-200 hover:border-[#594fb6]/30">
                <Users className="h-4 w-4 mr-2 text-emerald-600" /> View Tutors
              </Button>
            </Link>
            <Link href="/admin/tutor-marketplace/payments">
              <Button variant="outline" className="w-full justify-start h-10 rounded-lg border-slate-200 hover:border-[#594fb6]/30">
                <DollarSign className="h-4 w-4 mr-2 text-cyan-600" /> View Payments
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
