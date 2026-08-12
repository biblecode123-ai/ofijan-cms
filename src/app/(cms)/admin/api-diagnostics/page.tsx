"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  Search,
  RefreshCw,
  Activity,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  HelpCircle,
  Filter,
  Play,
  Loader2,
  Terminal,
  Beaker,
  Clock,
  AlertCircle,
} from "lucide-react";

interface RouteInfo {
  route: string;
  category: string;
  note: string;
}

interface TestResult {
  route: string;
  backend_status: 'healthy' | 'degraded' | 'error' | 'unreachable';
  status_code: number | null;
  response_time_ms: number;
  is_stale: boolean;
  data_shape: string | null;
  error: string | null;
}

// ─── Loading skeleton ──────────────────────────────────────

const RowSkeleton = () => (
  <TableRow>
    {Array.from({ length: 5 }).map((_, i) => (
      <TableCell key={i} className="py-3 px-4">
        <Skeleton className={cn("h-4", i === 0 ? "w-48" : i === 1 ? "w-20" : i === 2 ? "w-28" : i === 3 ? "w-16" : "w-24")} />
      </TableCell>
    ))}
  </TableRow>
);

// ─── Status dot ────────────────────────────────────────────

const StatusDot = ({ status }: { status?: string | null }) => {
  const dotClass = status === 'healthy'
    ? 'bg-emerald-500'
    : status === 'degraded'
    ? 'bg-amber-400'
    : status === 'error' || status === 'unreachable'
    ? 'bg-red-500'
    : 'bg-slate-300';

  return <span className={cn("inline-block h-2 w-2 rounded-full shrink-0", dotClass)} />;
};

// ─── Status badge ──────────────────────────────────────────

const StatusBadge = ({ status }: { status?: string | null }) => {
  if (!status) {
    return <Badge variant="outline" className="bg-slate-50 text-slate-400 border-slate-200 text-[10px] font-bold px-2 py-0">UNTESTED</Badge>;
  }

  const config: Record<string, { label: string; className: string }> = {
    healthy:    { label: 'HEALTHY',    className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    degraded:   { label: 'DEGRADED',   className: 'bg-amber-50 text-amber-700 border-amber-200' },
    error:      { label: 'ERROR',      className: 'bg-red-50 text-red-700 border-red-200' },
    unreachable:{ label: 'UNREACHABLE',className: 'bg-red-50 text-red-700 border-red-200' },
  };

  const c = config[status] || config.error;

  return (
    <Badge variant="outline" className={cn("text-[10px] font-bold px-2 py-0", c.className)}>
      {c.label}
    </Badge>
  );
};

// ─── Main page ─────────────────────────────────────────────

export default function ApiDiagnosticsPage() {
  const [routes, setRoutes] = useState<RouteInfo[]>([]);
  const [results, setResults] = useState<Record<string, TestResult>>({});
  const [isLoadingRoutes, setIsLoadingRoutes] = useState(true);
  const [testingRoutes, setTestingRoutes] = useState<Set<string>>(new Set());
  const [isTestingAll, setIsTestingAll] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // Fetch route list on mount
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/v1/proxy/diagnose');
        const data = await res.json();
        setRoutes(data.routes || []);
      } catch (err: any) {
        toast.error(err?.message || "Failed to load route list");
      } finally {
        setIsLoadingRoutes(false);
      }
    })();
  }, []);

  // Filtered routes
  const filtered = useMemo(() => {
    return routes.filter(r => {
      const matchesSearch = !searchQuery || r.route.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = categoryFilter === 'all' || r.category === categoryFilter;
      const result = results[r.route];
      const matchesStatus = statusFilter === 'all'
        || (statusFilter === 'untested' && !result)
        || (statusFilter === 'healthy' && result?.backend_status === 'healthy')
        || (statusFilter === 'degraded' && result?.backend_status === 'degraded')
        || (statusFilter === 'error' && (result?.backend_status === 'error' || result?.backend_status === 'unreachable'))
        || (statusFilter === 'stale' && result?.is_stale);
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [routes, searchQuery, categoryFilter, statusFilter, results]);

  // Unique categories
  const categories = useMemo(() => {
    const set = new Set(routes.map(r => r.category));
    return Array.from(set).sort();
  }, [routes]);

  // Test a single route
  const testRoute = useCallback(async (route: string) => {
    setTestingRoutes(prev => new Set(prev).add(route));
    try {
      const res = await fetch('/api/v1/proxy/diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ route }),
      });
      const data = await res.json();
      setResults(prev => ({
        ...prev,
        [route]: {
          route,
          backend_status: data.backend_status,
          status_code: data.status_code,
          response_time_ms: data.response_time_ms,
          is_stale: data.is_stale,
          data_shape: data.data_shape,
          error: data.error,
        },
      }));
      if (data.is_stale) {
        toast.success(`🎉 Stale fallback detected: ${route} — backend now works!`);
      } else if (data.backend_status === 'healthy') {
        toast.info(`${route} — backend healthy (not stale, mock expected)`);
      } else {
        toast.error(`${route} — ${data.backend_status} (${data.error || data.status_code})`);
      }
    } catch {
      toast.error(`Failed to test ${route}`);
    } finally {
      setTestingRoutes(prev => {
        const next = new Set(prev);
        next.delete(route);
        return next;
      });
    }
  }, []);

  // Test all routes
  const testAll = useCallback(async () => {
    setIsTestingAll(true);
    setResults({});
    try {
      const res = await fetch('/api/v1/proxy/diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ batch: true }),
      });
      const data = await res.json();
      const resultMap: Record<string, TestResult> = {};
      for (const r of (data.results || [])) {
        resultMap[r.route] = r;
      }
      setResults(resultMap);

      const stale = (data.results || []).filter((r: TestResult) => r.is_stale);
      if (stale.length > 0) {
        toast.success(`🎉 Found ${stale.length} stale fallback${stale.length > 1 ? 's' : ''}! Ready to remove from EMPTY_DATA_ROUTES.`);
      } else {
        toast.info('No stale fallbacks found — all EMPTY_DATA_ROUTES are still needed.');
      }
    } catch {
      toast.error("Batch test failed");
    } finally {
      setIsTestingAll(false);
    }
  }, []);

  // Stats
  const stats = useMemo(() => {
    const tested = Object.values(results);
    return {
      total: routes.length,
      tested: tested.length,
      stale: tested.filter(r => r.is_stale).length,
      healthy: tested.filter(r => r.backend_status === 'healthy').length,
      degraded: tested.filter(r => r.backend_status === 'degraded').length,
      error: tested.filter(r => r.backend_status === 'error' || r.backend_status === 'unreachable').length,
      mock: routes.filter(r => r.note.startsWith('Mock')).length,
      fallback: routes.filter(r => r.note.startsWith('Fallback')).length,
    };
  }, [routes, results]);

  return (
    <div className="flex flex-col space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-1">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">API Diagnostics</h1>
          <p className="text-slate-500 font-medium text-sm mt-0.5">
            Test EMPTY_DATA_ROUTES against the real backend to find stale fallbacks
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={testAll}
            disabled={isTestingAll || isLoadingRoutes}
            className="border-emerald-200 text-emerald-700 bg-white hover:bg-emerald-50 h-9 px-4 rounded-lg font-semibold"
          >
            {isTestingAll ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Play className="h-4 w-4 mr-2" />
            )}
            Test All
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.location.reload()}
            className="border-slate-200 text-slate-600 bg-white h-9 px-4 rounded-lg font-semibold hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-slate-50 shrink-0">
              <Terminal className="h-5 w-5 text-slate-500" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Routes</p>
              <p className="text-xl font-bold text-slate-900">{stats.total}</p>
              <p className="text-[10px] text-slate-400">{stats.mock} Mock · {stats.fallback} Fallback</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-50 shrink-0">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Tested</p>
              <p className="text-xl font-bold text-slate-900">{stats.tested}</p>
              <p className="text-[10px] text-slate-400">{stats.stale} stale fallbacks</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-50 shrink-0">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Degraded</p>
              <p className="text-xl font-bold text-slate-900">{stats.degraded}</p>
              <p className="text-[10px] text-slate-400">404/405 from backend</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-red-50 shrink-0">
              <XCircle className="h-5 w-5 text-red-600" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Error</p>
              <p className="text-xl font-bold text-slate-900">{stats.error}</p>
              <p className="text-[10px] text-slate-400">500/unreachable</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Status Legend */}
      <div className="bg-white border border-slate-100 rounded-xl px-4 py-3 flex flex-wrap items-center gap-4 text-xs font-medium text-slate-500">
        <span className="font-bold text-slate-700 uppercase tracking-wider text-[10px]">Legend:</span>
        <span className="flex items-center gap-1.5">
          <StatusDot status="healthy" /> <span className="text-emerald-700">Stale</span> — backend works, remove fallback
        </span>
        <span className="flex items-center gap-1.5">
          <StatusDot status="degraded" /> <span className="text-amber-700">Degraded</span> — endpoint missing on backend
        </span>
        <span className="flex items-center gap-1.5">
          <StatusDot status="error" /> <span className="text-red-700">Error</span> — backend still failing
        </span>
        <span className="flex items-center gap-1.5">
          <StatusDot /> <span className="text-slate-500">Untested</span> — not yet probed
        </span>
      </div>

      {/* Filter bar */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-2 flex flex-col md:flex-row items-center gap-2">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search routes by path..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-10 border-transparent bg-slate-50 focus-visible:bg-white focus-visible:ring-1 focus-visible:ring-emerald-500/30 focus-visible:border-emerald-500/50 rounded-lg text-sm"
          />
        </div>
        <div className="flex items-center gap-2 w-full md:w-auto">
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="h-10 w-[140px] border-slate-100 bg-slate-50 rounded-lg text-xs font-medium focus:ring-emerald-500/20">
              <div className="flex items-center gap-2">
                <Filter className="h-3.5 w-3.5 text-slate-400" />
                <SelectValue placeholder="Category" />
              </div>
            </SelectTrigger>
            <SelectContent className="rounded-xl border-slate-200">
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map(cat => (
                <SelectItem key={cat} value={cat}>{cat}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-10 w-[130px] border-slate-100 bg-slate-50 rounded-lg text-xs font-medium focus:ring-emerald-500/20">
              <div className="flex items-center gap-2">
                <Activity className="h-3.5 w-3.5 text-slate-400" />
                <SelectValue placeholder="Status" />
              </div>
            </SelectTrigger>
            <SelectContent className="rounded-xl border-slate-200">
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="untested">Untested</SelectItem>
              <SelectItem value="stale">Stale Fallback</SelectItem>
              <SelectItem value="healthy">Healthy</SelectItem>
              <SelectItem value="degraded">Degraded</SelectItem>
              <SelectItem value="error">Error</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto relative">
          <Table className="min-w-[700px]">
            <TableHeader className="bg-slate-50/50">
              <TableRow className="hover:bg-transparent border-b-slate-100">
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4 w-[40%]">Route</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Category</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Note</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Status</TableHead>
                <TableHead className="text-center text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoadingRoutes ? (
                Array.from({ length: 8 }).map((_, i) => <RowSkeleton key={i} />)
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-48 text-center">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <Beaker className="h-8 w-8 text-slate-300" />
                      <p className="text-slate-900 font-bold">No routes match your filters</p>
                      <p className="text-slate-500 text-xs">Try a different search or category.</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((r) => {
                  const result = results[r.route];
                  const isTesting = testingRoutes.has(r.route);
                  const isStale = result?.is_stale;

                  return (
                    <TableRow
                      key={r.route}
                      className={cn(
                        "group transition-colors",
                        isStale ? "bg-emerald-50/30 hover:bg-emerald-50/60" : "hover:bg-slate-50/50"
                      )}
                    >
                      <TableCell className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className={cn(
                            "font-mono text-xs font-semibold truncate",
                            isStale ? "text-emerald-800" : "text-slate-800"
                          )}>
                            {r.route}
                          </span>
                          {isStale && (
                            <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 text-[9px] font-bold px-1.5 py-0">
                              STALE
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="py-3 px-4">
                        <Badge variant="outline" className={cn(
                          "text-[10px] font-bold px-2 py-0",
                          r.category === 'Study' && 'bg-blue-50 text-blue-700 border-blue-200',
                          r.category === 'AI' && 'bg-purple-50 text-purple-700 border-purple-200',
                          r.category === 'Admin' && 'bg-slate-50 text-slate-700 border-slate-200',
                          r.category === 'Feedback' && 'bg-teal-50 text-teal-700 border-teal-200',
                          r.category === 'Ads' && 'bg-orange-50 text-orange-700 border-orange-200',
                          r.category === 'Payments' && 'bg-amber-50 text-amber-700 border-amber-200',
                          r.category === 'Users' && 'bg-cyan-50 text-cyan-700 border-cyan-200',
                          r.category === 'Intelligence' && 'bg-pink-50 text-pink-700 border-pink-200',
                          !['Study','AI','Admin','Feedback','Ads','Payments','Users','Intelligence'].includes(r.category) && 'bg-slate-50 text-slate-600 border-slate-200',
                        )}>
                          {r.category}
                        </Badge>
                      </TableCell>
                      <TableCell className="py-3 px-4 max-w-[200px]">
                        <span className="text-xs text-slate-500 truncate block" title={r.note}>
                          {r.note}
                        </span>
                      </TableCell>
                      <TableCell className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <StatusDot status={result?.backend_status} />
                          <StatusBadge status={result?.backend_status} />
                          {result && (
                            <span className="text-[10px] text-slate-400 font-mono ml-1">
                              {result.response_time_ms}ms
                            </span>
                          )}
                          {result?.error && (
                            <span className="text-[10px] text-red-500 font-medium truncate max-w-[120px]" title={result.error}>
                              ⚠️ {result.error}
                            </span>
                          )}
                          {result?.data_shape && (
                            <span className="text-[10px] text-emerald-600 font-medium truncate max-w-[100px]">
                              📦 {result.data_shape}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="py-3 px-4 text-center">
                        <Button
                          variant={isStale ? "default" : "outline"}
                          size="sm"
                          disabled={isTesting}
                          onClick={() => testRoute(r.route)}
                          className={cn(
                            "h-8 px-3 rounded-lg text-[11px] font-bold transition-all",
                            isStale
                              ? "bg-emerald-600 hover:bg-emerald-700 text-white border-none"
                              : "border-slate-200 text-slate-600 hover:bg-slate-50"
                          )}
                        >
                          {isTesting ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                          ) : result ? (
                            <RefreshCw className="h-3.5 w-3.5 mr-1" />
                          ) : (
                            <Play className="h-3.5 w-3.5 mr-1" />
                          )}
                          {isTesting ? "Testing..." : result ? "Re-test" : "Test"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Info footer */}
      <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 flex items-start gap-3 text-xs text-slate-500">
        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-slate-400" />
        <div>
          <p className="font-bold text-slate-700 mb-1">How this works</p>
          <p>Each route is probed <strong>directly against the Laravel backend</strong>, bypassing the proxy. If the backend returns <strong>200 with real data</strong>, the EMPTY_DATA_ROUTES entry is <strong>stale</strong> — the proxy should forward instead of returning mock data. If the backend returns 500/404, the fallback is still needed.</p>
        </div>
      </div>
    </div>
  );
}
