"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import { getToken } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Database,
  ExternalLink,
  RefreshCw,
  Server,
  Shield,
  Users,
  FileText,
  Calendar,
  Brain,
  BarChart,
  Building2,
  Layers,
  GraduationCap,
  Globe,
  Zap,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ─── Types ─────────────────────────────────────────────────────

interface EndpointCheck {
  id: string;
  label: string;
  endpoint: string;
  category: "core" | "academic" | "study" | "ai" | "bi" | "payment";
  icon: React.ElementType;
  status: "pending" | "healthy" | "degraded" | "error" | "unreachable";
  statusCode: number | null;
  responseTimeMs: number | null;
  error?: string;
  lastChecked: string | null;
}

type CheckResults = Record<string, EndpointCheck>;

// ─── Endpoint definitions ───────────────────────────────────────

const ENDPOINTS: Omit<EndpointCheck, "status" | "statusCode" | "responseTimeMs" | "error" | "lastChecked">[] = [
  // Core
  { id: "health", label: "Laravel Health", endpoint: "/api/health", category: "core", icon: Activity },
  { id: "users", label: "Users", endpoint: "/api/v1/users?page=1&per_page=1", category: "core", icon: Users },
  { id: "exams", label: "Exams", endpoint: "/api/v1/exams?page=1&per_page=1", category: "core", icon: FileText },
  { id: "categories", label: "Exam Categories", endpoint: "/api/v1/exam-categories", category: "core", icon: Layers },

  // Academic
  { id: "colleges", label: "Colleges", endpoint: "/api/v1/colleges", category: "academic", icon: Building2 },
  { id: "departments", label: "Departments", endpoint: "/api/v1/departments", category: "academic", icon: Building2 },
  { id: "topics", label: "Topics", endpoint: "/api/v1/topics?per_page=1", category: "academic", icon: Layers },
  { id: "universities", label: "Universities", endpoint: "/api/v1/universities?per_page=1", category: "academic", icon: GraduationCap },

  // Study
  { id: "study-plans", label: "Study Plans", endpoint: "/api/v1/admin/study/plans?page=1&per_page=1", category: "study", icon: Calendar },
  { id: "study-tasks", label: "Study Tasks", endpoint: "/api/v1/admin/study/tasks?page=1&per_page=1", category: "study", icon: Calendar },
  { id: "study-sessions", label: "Study Sessions", endpoint: "/api/v1/admin/study/sessions?page=1&per_page=1", category: "study", icon: Clock },
  { id: "study-quizzes", label: "Study Quizzes", endpoint: "/api/v1/admin/study/quizzes?page=1&per_page=1", category: "study", icon: Brain },

  // AI
  { id: "ai-providers", label: "AI Providers", endpoint: "/api/v1/admin/ai/providers", category: "ai", icon: Brain },
  { id: "ai-prompts", label: "AI Prompts", endpoint: "/api/v1/admin/ai/prompts", category: "ai", icon: Brain },
  { id: "ai-feature-routes", label: "AI Feature Routes", endpoint: "/api/v1/admin/ai/feature-routes", category: "ai", icon: Zap },

  // BI
  { id: "bi-summary", label: "BI Dashboard Summary", endpoint: "/api/v1/admin/bi/dashboard/summary", category: "bi", icon: BarChart },
  { id: "bi-users-directory", label: "BI Users Directory", endpoint: "/api/v1/admin/bi/dashboard/users/directory?page=1&per_page=1", category: "bi", icon: Users },
  { id: "bi-revenue", label: "BI Revenue", endpoint: "/api/v1/admin/bi/dashboard/revenue", category: "bi", icon: BarChart },

  // Payment
  { id: "plans", label: "Subscription Plans", endpoint: "/api/v1/plans", category: "payment", icon: Shield },
  { id: "subscription-payments", label: "Subscription Payments", endpoint: "/api/v1/subscription-payments?page=1&per_page=1", category: "payment", icon: Shield },
];

// ─── Helpers ──────────────────────────────────────────────────

function getStatusIndicator(status: EndpointCheck["status"]) {
  switch (status) {
    case "healthy":    return { color: "bg-emerald-500",   icon: CheckCircle2, label: "Healthy" };
    case "degraded":   return { color: "bg-amber-500",    icon: AlertTriangle, label: "Degraded" };
    case "error":      return { color: "bg-red-500",      icon: XCircle,      label: "Error" };
    case "unreachable":return { color: "bg-slate-400",    icon: XCircle,      label: "Unreachable" };
    default:           return { color: "bg-slate-200",    icon: Clock,        label: "Checking…" };
  }
}

function formatResponseTime(ms: number | null): string {
  if (ms === null) return "—";
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function getResponseTimeColor(ms: number | null): string {
  if (ms === null) return "text-slate-400";
  if (ms < 200) return "text-emerald-600";
  if (ms < 500) return "text-amber-600";
  return "text-red-600";
}

// ─── Component ─────────────────────────────────────────────────

export default function AdminHealthPage() {
  const [checks, setChecks] = useState<CheckResults>({});
  const [isRunning, setIsRunning] = useState(false);
  const [lastFullRun, setLastFullRun] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Initialize endpoints
  useEffect(() => {
    const initial: CheckResults = {};
    for (const ep of ENDPOINTS) {
      initial[ep.id] = { ...ep, status: "pending", statusCode: null, responseTimeMs: null, lastChecked: null };
    }
    setChecks(initial);
  }, []);

  // Check a single endpoint
  const checkEndpoint = useCallback(async (ep: Omit<EndpointCheck, "status" | "statusCode" | "responseTimeMs" | "error" | "lastChecked">) => {
    const startTime = performance.now();
    const token = getToken();

    try {
      const headers: Record<string, string> = {
        "Accept": "application/json",
        "X-Requested-With": "XMLHttpRequest",
      };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const response = await fetch(ep.endpoint, {
        headers,
        signal: AbortSignal.timeout(8000),
      });

      const responseTime = Math.round(performance.now() - startTime);

      let status: EndpointCheck["status"];
      if (response.ok) {
        status = "healthy";
      } else if (response.status >= 500) {
        status = "error";
      } else if (response.status === 404 || response.status === 405) {
        status = "degraded";
      } else {
        status = "degraded";
      }

      setChecks(prev => ({
        ...prev,
        [ep.id]: {
          ...prev[ep.id],
          status,
          statusCode: response.status,
          responseTimeMs: responseTime,
          error: response.ok ? undefined : `HTTP ${response.status}`,
          lastChecked: new Date().toISOString(),
        },
      }));
    } catch (err: any) {
      const responseTime = Math.round(performance.now() - startTime);
      const isTimeout = err.name === "AbortError" || err.message?.includes("timed out");
      const isNetworkError = err.message?.includes("fetch") || err.message?.includes("network");

      setChecks(prev => ({
        ...prev,
        [ep.id]: {
          ...prev[ep.id],
          status: isTimeout ? "unreachable" : "error",
          statusCode: null,
          responseTimeMs: responseTime,
          error: isTimeout ? "Timeout (8s)" : isNetworkError ? "Network error" : err.message?.slice(0, 80) || "Unknown error",
          lastChecked: new Date().toISOString(),
        },
      }));
    }
  }, []);

  // Run all checks
  const runAllChecks = useCallback(async () => {
    setIsRunning(true);
    const promises = ENDPOINTS.map(ep => checkEndpoint(ep));
    await Promise.allSettled(promises);
    setLastFullRun(new Date().toISOString());
    setIsRunning(false);
  }, [checkEndpoint]);

  // Auto-refresh
  useEffect(() => {
    if (autoRefresh) {
      runAllChecks();
      intervalRef.current = setInterval(runAllChecks, 30000);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [autoRefresh, runAllChecks]);

  // Stats
  const totalHealthy = Object.values(checks).filter(c => c.status === "healthy").length;
  const totalDegraded = Object.values(checks).filter(c => c.status === "degraded").length;
  const totalError = Object.values(checks).filter(c => c.status === "error" || c.status === "unreachable").length;
  const totalChecked = Object.values(checks).filter(c => c.status !== "pending").length;
  const totalEndpoints = ENDPOINTS.length;

  // Group by category
  const categories: { key: string; label: string; icon: React.ElementType }[] = [
    { key: "core", label: "Core API", icon: Server },
    { key: "academic", label: "Academic Data", icon: Building2 },
    { key: "study", label: "Study Management", icon: Calendar },
    { key: "ai", label: "AI Services", icon: Brain },
    { key: "bi", label: "Business Intelligence", icon: BarChart },
    { key: "payment", label: "Payments & Subscriptions", icon: Shield },
  ];

  return (
    <div className="flex flex-col space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-1">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">API Health</h1>
          <p className="text-slate-500 font-medium text-sm mt-0.5">
            Live status of all backend endpoints — auto-refreshes every 30s
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 cursor-pointer">
            <div className="relative">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={e => setAutoRefresh(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-slate-200 peer-checked:bg-emerald-500 rounded-full transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-4" />
            </div>
            <span className="text-xs font-semibold text-slate-500">Auto-refresh</span>
          </label>
          <Button
            variant="outline"
            size="sm"
            onClick={runAllChecks}
            disabled={isRunning}
            className="border-slate-200 text-slate-600 bg-white h-9 px-4 rounded-lg font-semibold hover:bg-slate-50"
          >
            <RefreshCw className={cn("h-4 w-4 mr-2", isRunning && "animate-spin")} />
            {isRunning ? "Checking…" : "Refresh All"}
          </Button>
        </div>
      </div>

      {/* Summary Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Total Endpoints", value: `${totalChecked}/${totalEndpoints}`, color: "text-slate-600", bg: "bg-slate-50", icon: Server },
          { label: "Healthy", value: totalHealthy, color: "text-emerald-600", bg: "bg-emerald-50", icon: CheckCircle2 },
          { label: "Degraded", value: totalDegraded, color: "text-amber-600", bg: "bg-amber-50", icon: AlertTriangle },
          { label: "Errors", value: totalError, color: "text-red-600", bg: "bg-red-50", icon: XCircle },
        ].map((stat, i) => (
          <div key={i} className="bg-white border border-slate-100 rounded-xl p-4 shadow-sm flex items-center gap-4 transition-all hover:shadow-md">
            <div className={cn("p-2 rounded-lg shrink-0", stat.bg)}>
              <stat.icon className={cn("h-5 w-5", stat.color)} />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest truncate">{stat.label}</p>
              <p className={cn("text-xl font-bold leading-tight truncate", stat.color)}>
                {typeof stat.value === "number" ? stat.value.toLocaleString() : stat.value}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Last checked timestamp */}
      {lastFullRun && (
        <div className="flex items-center gap-2 text-xs text-slate-400 font-medium px-1">
          <Clock className="h-3.5 w-3.5" />
          Last checked: {new Date(lastFullRun).toLocaleTimeString()}
          {isRunning && (
            <span className="flex items-center gap-1 text-[#594fb6]">
              <span className="animate-pulse">●</span> Running checks…
            </span>
          )}
        </div>
      )}

      {/* Endpoint Cards by Category */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {categories.map(cat => {
          const catEndpoints = Object.values(checks).filter(c => c.category === cat.key);
          if (catEndpoints.length === 0) return null;
          const catHealthy = catEndpoints.filter(c => c.status === "healthy").length;

          return (
            <div key={cat.key} className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <cat.icon className="h-4 w-4 text-slate-500" />
                  <h2 className="text-sm font-bold text-slate-700 uppercase tracking-wider">{cat.label}</h2>
                </div>
                <Badge variant="outline" className={cn(
                  "text-[10px] font-bold px-2 py-0",
                  catHealthy === catEndpoints.length
                    ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                    : "bg-amber-50 text-amber-700 border-amber-100"
                )}>
                  {catHealthy}/{catEndpoints.length} healthy
                </Badge>
              </div>

              <div className="space-y-1.5">
                {catEndpoints.map(ep => {
                  const indicator = getStatusIndicator(ep.status);
                  return (
                    <div
                      key={ep.id}
                      className={cn(
                        "bg-white border rounded-xl p-3.5 shadow-sm transition-all hover:shadow-md flex items-center justify-between gap-3",
                        ep.status === "pending" ? "border-slate-100" :
                        ep.status === "healthy" ? "border-emerald-100" :
                        ep.status === "degraded" ? "border-amber-100" :
                        "border-red-100"
                      )}
                    >
                      {/* Left: Status dot + icon + label */}
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="relative shrink-0">
                          <div className={cn("h-2.5 w-2.5 rounded-full", indicator.color)} />
                          {ep.status === "pending" && (
                            <div className="absolute inset-0 h-2.5 w-2.5 rounded-full bg-slate-200 animate-ping" />
                          )}
                        </div>
                        <ep.icon className="h-4 w-4 text-slate-400 shrink-0 hidden sm:block" />
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-slate-900 truncate">{ep.label}</p>
                          <p className="text-[10px] text-slate-400 font-mono truncate">
                            {ep.endpoint}
                          </p>
                        </div>
                      </div>

                      {/* Right: status badge + response time */}
                      <div className="flex items-center gap-3 shrink-0">
                        {ep.lastChecked && (
                          <div className="hidden md:flex items-center gap-1 text-[10px] text-slate-400">
                            <Clock className="h-3 w-3" />
                            {new Date(ep.lastChecked).toLocaleTimeString()}
                          </div>
                        )}
                        {ep.responseTimeMs !== null && (
                          <span className={cn("text-xs font-bold tabular-nums", getResponseTimeColor(ep.responseTimeMs))}>
                            {formatResponseTime(ep.responseTimeMs)}
                          </span>
                        )}
                        <Badge className={cn(
                          "text-[10px] font-bold px-2 py-0 uppercase tracking-wider border",
                          ep.status === "pending" ? "bg-slate-50 text-slate-400 border-slate-100" :
                          ep.status === "healthy" ? "bg-emerald-50 text-emerald-700 border-emerald-100" :
                          ep.status === "degraded" ? "bg-amber-50 text-amber-700 border-amber-100" :
                          ep.status === "error" ? "bg-red-50 text-red-700 border-red-100" :
                          "bg-slate-100 text-slate-500 border-slate-200"
                        )}>
                          {indicator.label}
                        </Badge>
                      </div>

                      {/* Error detail tooltip */}
                      {ep.error && (
                        <div className="group relative shrink-0">
                          <AlertTriangle className="h-4 w-4 text-amber-500 cursor-help" />
                          <div className="absolute bottom-full right-0 mb-2 w-64 p-3 bg-slate-900 text-white text-xs rounded-xl shadow-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
                            <p className="font-bold mb-1">Error Detail</p>
                            <p className="text-slate-300 break-words">{ep.error}</p>
                            <div className="absolute top-full right-3 w-2 h-2 bg-slate-900 rotate-45 -mt-1" />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">Status Legend</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { color: "bg-emerald-500", label: "Healthy", desc: "200 OK response", bg: "bg-emerald-50 text-emerald-700" },
            { color: "bg-amber-500", label: "Degraded", desc: "4xx or fallback route", bg: "bg-amber-50 text-amber-700" },
            { color: "bg-red-500", label: "Error", desc: "5xx server error", bg: "bg-red-50 text-red-700" },
            { color: "bg-slate-400", label: "Unreachable", desc: "Timeout or network error", bg: "bg-slate-50 text-slate-500" },
          ].map((item, i) => (
            <div key={i} className="flex items-center gap-3">
              <div className={cn("h-2.5 w-2.5 rounded-full shrink-0", item.color)} />
              <div>
                <Badge className={cn("text-[10px] font-bold px-2 py-0 border-0", item.bg)}>
                  {item.label}
                </Badge>
                <p className="text-[10px] text-slate-400 mt-0.5">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="text-center text-[10px] text-slate-400 font-medium pb-4">
        Endpoints are checked via the Next.js proxy (<code className="font-mono bg-slate-100 px-1 py-0.5 rounded">/api/v1/*</code>).
        Response times include proxy overhead.
        <span className="mx-1">·</span>
        <code className="font-mono bg-slate-100 px-1 py-0.5 rounded">EMPITY_DATA_ROUTES</code> entries return fast 200 responses.
      </div>
    </div>
  );
}
