"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { aiSettingsApi, type AIAnalyticsDashboard, type AIRequestLog } from "@/lib/ai-settings-api";
import { RefreshCw, BarChart3, Activity, Zap, Clock, DollarSign, TrendingUp, CheckCircle, XCircle, AlertTriangle, Trash2, Search, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export default function AIAnalyticsTab() {
  const [dashboard, setDashboard] = useState<AIAnalyticsDashboard | null>(null);
  const [logs, setLogs] = useState<AIRequestLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [logsLoading, setLogsLoading] = useState(false);
  const [dateFrom, setDateFrom] = useState("");
  const [logFilters, setLogFilters] = useState({
    page: 1,
    status: "" as string,
    feature: "" as string,
    provider_id: "" as string,
  });
  const [activeView, setActiveView] = useState<"dashboard" | "logs">("dashboard");

  useEffect(() => {
    loadDashboard();
    loadLogs();
  }, []);

  const loadDashboard = async (filters?: { date_from?: string; date_to?: string }) => {
    try {
      setLoading(true);
      const data = await aiSettingsApi.getAnalyticsDashboard(filters);
      setDashboard(data || null);
    } catch (error: any) {
      console.error("Failed to load analytics:", error);
    } finally {
      setLoading(false);
    }
  };

  const loadLogs = async () => {
    try {
      setLogsLoading(true);
      const res = await aiSettingsApi.getAnalyticsLogs({
        page: logFilters.page,
        status: logFilters.status || undefined,
        feature: logFilters.feature || undefined,
        provider_id: logFilters.provider_id || undefined,
      });
      setLogs(Array.isArray(res) ? res : []);
    } catch (error: any) {
      console.error("Failed to load logs:", error);
    } finally {
      setLogsLoading(false);
    }
  };

  const handleClearCache = async () => {
    try {
      const result = await aiSettingsApi.clearCache();
      toast.success(result.message || "AI cache cleared");
    } catch (error: any) {
      toast.error(error?.message || "Failed to clear cache");
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "success":
        return <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 gap-1"><CheckCircle className="h-3 w-3" />Success</Badge>;
      case "error":
        return <Badge className="bg-red-100 text-red-700 border-red-200 gap-1"><XCircle className="h-3 w-3" />Error</Badge>;
      case "timeout":
        return <Badge className="bg-amber-100 text-amber-700 border-amber-200 gap-1"><AlertTriangle className="h-3 w-3" />Timeout</Badge>;
      case "cached":
        return <Badge className="bg-blue-100 text-blue-700 border-blue-200 gap-1"><Zap className="h-3 w-3" />Cached</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <Button
            variant={activeView === "dashboard" ? "default" : "outline"}
            size="sm"
            onClick={() => setActiveView("dashboard")}
            className={cn("rounded-xl", activeView === "dashboard" && "bg-purple-600")}
          >
            <BarChart3 className="h-4 w-4 mr-2" /> Dashboard
          </Button>
          <Button
            variant={activeView === "logs" ? "default" : "outline"}
            size="sm"
            onClick={() => { setActiveView("logs"); loadLogs(); }}
            className={cn("rounded-xl", activeView === "logs" && "bg-purple-600")}
          >
            <Activity className="h-4 w-4 mr-2" /> Request Logs
          </Button>
        </div>
        <div className="flex gap-2">
          <Input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              if (e.target.value) loadDashboard({ date_from: e.target.value });
              else loadDashboard();
            }}
            className="h-9 w-40 rounded-xl border-slate-200 text-xs"
          />
          <Button
            variant="outline"
            size="sm"
            onClick={handleClearCache}
            className="rounded-xl border-slate-200 text-amber-600"
          >
            <Trash2 className="h-4 w-4 mr-2" /> Clear Cache
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              loadDashboard();
              loadLogs();
            }}
            className="rounded-xl border-slate-200"
          >
            <RefreshCw className="h-4 w-4 mr-2" /> Refresh
          </Button>
        </div>
      </div>

      {activeView === "dashboard" && (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Today's Requests", value: dashboard?.today_requests ?? 0, icon: Zap, color: "text-purple-600", bg: "bg-purple-50" },
              { label: "Monthly Requests", value: dashboard?.monthly_requests ?? 0, icon: Activity, color: "text-blue-600", bg: "bg-blue-50" },
              { label: "Total Tokens", value: (dashboard?.total_tokens ?? 0).toLocaleString(), icon: TrendingUp, color: "text-emerald-600", bg: "bg-emerald-50" },
              { label: "Avg Latency", value: `${(dashboard?.avg_latency_ms ?? 0).toFixed(0)}ms`, icon: Clock, color: "text-amber-600", bg: "bg-amber-50" },
              { label: "Success Rate", value: `${((dashboard?.success_rate ?? 0) * 100).toFixed(1)}%`, icon: CheckCircle, color: "text-emerald-600", bg: "bg-emerald-50" },
              { label: "Est. Cost", value: `$${(dashboard?.estimated_cost ?? 0).toFixed(2)}`, icon: DollarSign, color: "text-red-600", bg: "bg-red-50" },
            ].map((stat, i) => (
              <Card key={i} className="border-slate-200 shadow-sm rounded-xl">
                <CardContent className="p-4 flex items-center gap-3">
                  <div className={cn("p-2 rounded-lg shrink-0", stat.bg)}>
                    <stat.icon className={cn("h-5 w-5", stat.color)} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest truncate">{stat.label}</p>
                    <p className="text-xl font-bold text-slate-900 leading-tight truncate">{stat.value}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {loading ? (
            <div className="flex items-center justify-center p-12">
              <Loader2 className="h-6 w-6 animate-spin text-purple-600" />
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              {/* Provider Usage */}
              <Card className="border-slate-200 shadow-sm rounded-2xl overflow-hidden">
                <CardHeader className="border-b border-slate-100 bg-slate-50/50 p-4">
                  <CardTitle className="text-sm font-bold text-slate-700">Provider Usage</CardTitle>
                </CardHeader>
                <CardContent className="p-4">
                  {dashboard?.provider_usage?.length ? (
                    <div className="space-y-3">
                      {dashboard.provider_usage.map((p) => (
                        <div key={p.provider_id} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-medium text-slate-700">{p.provider_name}</span>
                            <span className="text-slate-500">{p.requests} requests ({p.percentage.toFixed(1)}%)</span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-1.5">
                            <div
                              className="bg-purple-500 h-1.5 rounded-full transition-all"
                              style={{ width: `${Math.min(p.percentage, 100)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-400 text-center py-4">No usage data available</p>
                  )}
                </CardContent>
              </Card>

              {/* Feature Usage */}
              <Card className="border-slate-200 shadow-sm rounded-2xl overflow-hidden">
                <CardHeader className="border-b border-slate-100 bg-slate-50/50 p-4">
                  <CardTitle className="text-sm font-bold text-slate-700">Feature Usage</CardTitle>
                </CardHeader>
                <CardContent className="p-4">
                  {dashboard?.feature_usage?.length ? (
                    <div className="space-y-3">
                      {dashboard.feature_usage.map((f) => (
                        <div key={f.feature} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-medium text-slate-700">{f.feature}</span>
                            <span className="text-slate-500">{f.requests} ({f.percentage.toFixed(1)}%)</span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-1.5">
                            <div
                              className="bg-blue-500 h-1.5 rounded-full transition-all"
                              style={{ width: `${Math.min(f.percentage, 100)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-400 text-center py-4">No feature data available</p>
                  )}
                </CardContent>
              </Card>

              {/* Provider Health */}
              <Card className="border-slate-200 shadow-sm rounded-2xl overflow-hidden">
                <CardHeader className="border-b border-slate-100 bg-slate-50/50 p-4">
                  <CardTitle className="text-sm font-bold text-slate-700">Provider Health</CardTitle>
                </CardHeader>
                <CardContent className="p-4">
                  {dashboard?.provider_health?.length ? (
                    <div className="space-y-3">
                      {dashboard.provider_health.map((p, i) => (
                        <div key={i} className="flex items-center justify-between p-2 rounded-lg bg-slate-50">
                          <div className="flex items-center gap-2">
                            <div className={cn(
                              "h-2 w-2 rounded-full",
                              p.health_status === "healthy" ? "bg-emerald-500" :
                              p.health_status === "degraded" ? "bg-amber-500" :
                              "bg-red-500"
                            )} />
                            <span className="text-sm font-medium text-slate-700">{p.provider_name}</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <Badge variant="outline" className="text-[10px] capitalize">{p.health_status}</Badge>
                            <span className="text-xs text-slate-400">{p.latency_ms.toFixed(0)}ms</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-400 text-center py-4">No health data available</p>
                  )}
                </CardContent>
              </Card>

              {/* Daily Volume */}
              <Card className="border-slate-200 shadow-sm rounded-2xl overflow-hidden">
                <CardHeader className="border-b border-slate-100 bg-slate-50/50 p-4">
                  <CardTitle className="text-sm font-bold text-slate-700">Daily Volume</CardTitle>
                </CardHeader>
                <CardContent className="p-4">
                  {dashboard?.daily_volume?.length ? (
                    <div className="space-y-2">
                      {dashboard.daily_volume.slice(-7).reverse().map((d, i) => (
                        <div key={i} className="flex items-center justify-between text-xs">
                          <span className="text-slate-600">{new Date(d.date).toLocaleDateString()}</span>
                          <div className="flex gap-4">
                            <span className="text-slate-700 font-medium">{d.requests} req</span>
                            <span className="text-slate-400">{(d.tokens / 1000).toFixed(0)}K tokens</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-400 text-center py-4">No volume data available</p>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </>
      )}

      {activeView === "logs" && (
        <Card className="border-slate-200 shadow-sm rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-wrap items-center gap-3">
            <Select value={logFilters.status} onValueChange={(val) => setLogFilters({ ...logFilters, status: val, page: 1 })}>
              <SelectTrigger className="h-9 w-[140px] rounded-lg border-slate-200 text-xs">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="success">Success</SelectItem>
                <SelectItem value="error">Error</SelectItem>
                <SelectItem value="timeout">Timeout</SelectItem>
                <SelectItem value="cached">Cached</SelectItem>
              </SelectContent>
            </Select>
            <Button size="sm" variant="outline" onClick={loadLogs} className="rounded-lg border-slate-200 h-9">
              <Search className="h-4 w-4 mr-2" /> Apply Filters
            </Button>
          </div>

          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50/50">
                <TableRow>
                  <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Time</TableHead>
                  <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Feature</TableHead>
                  <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Provider</TableHead>
                  <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Model</TableHead>
                  <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Tokens</TableHead>
                  <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Latency</TableHead>
                  <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Status</TableHead>
                  <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Cost</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logsLoading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="h-32 text-center text-slate-400">
                      <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2" /> Loading logs...
                    </TableCell>
                  </TableRow>
                ) : logs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="h-32 text-center text-slate-400">No request logs found</TableCell>
                  </TableRow>
                ) : (
                  logs.map((log) => (
                    <TableRow key={log.id} className="hover:bg-slate-50/50">
                      <TableCell className="py-2 text-xs text-slate-500">
                        {log.created_at ? new Date(log.created_at).toLocaleString() : "—"}
                      </TableCell>
                      <TableCell className="py-2">
                        <Badge variant="outline" className="text-[10px] bg-slate-50">{log.feature}</Badge>
                      </TableCell>
                      <TableCell className="py-2 text-xs text-slate-600">{log.provider?.name || "—"}</TableCell>
                      <TableCell className="py-2 text-xs font-mono text-slate-500">{log.model || "—"}</TableCell>
                      <TableCell className="py-2 text-xs text-slate-600">{(log.total_tokens || 0).toLocaleString()}</TableCell>
                      <TableCell className="py-2 text-xs text-slate-600">{log.latency_ms ? `${log.latency_ms}ms` : "—"}</TableCell>
                      <TableCell className="py-2">{getStatusBadge(log.status)}</TableCell>
                      <TableCell className="py-2 text-xs text-slate-600">${(log.estimated_cost || 0).toFixed(4)}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}
    </div>
  );
}
