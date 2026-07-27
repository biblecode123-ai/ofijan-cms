"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { RefreshCw, AlertTriangle, CheckCircle, HelpCircle, Activity, Server, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";

interface ProbeResult {
  route: string;
  method: string;
  statusCode: number | null;
  exists: boolean;
  error?: string;
}

interface DiagnosticsEntry {
  route: string;
  active: boolean;
  probes: ProbeResult[];
  status: "stale" | "legit" | "unknown";
  confidence: number;
}

interface DiagnosticsResponse {
  probedAt: string;
  backend: string;
  totalEntries: number;
  summary: {
    stale: number;
    legit: number;
    unknown: number;
  };
  results: Record<string, DiagnosticsEntry>;
}

export default function ProxyDiagnosticsPage() {
  const [data, setData] = useState<DiagnosticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDiagnostics = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch("/api/admin/proxy/diagnostics");
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      const json = await res.json();
      setData(json);
    } catch (err: any) {
      setError(err.message || "Failed to run diagnostics");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDiagnostics();
  }, []);

  const sortedEntries = data
    ? Object.values(data.results).sort((a, b) => {
        const order = { stale: 0, unknown: 1, legit: 2 };
        return order[a.status] - order[b.status];
      })
    : [];

  return (
    <div className="flex flex-col space-y-6 max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Proxy Diagnostics
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Probe backend endpoints to find stale EMPTY_DATA_ROUTES entries that are silently blocking real data
          </p>
        </div>
        <Button
          onClick={fetchDiagnostics}
          disabled={loading}
          variant="outline"
          className="rounded-xl border-slate-200"
        >
          <RefreshCw className={cn("h-4 w-4 mr-2", loading && "animate-spin")} />
          Run Again
        </Button>
      </div>

      {error && (
        <Card className="border-red-200 bg-red-50 rounded-2xl">
          <CardContent className="p-6 flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 text-red-500 shrink-0" />
            <p className="text-red-700 font-medium">{error}</p>
          </CardContent>
        </Card>
      )}

      {loading && !data && (
        <div className="flex items-center justify-center p-16">
          <RefreshCw className="h-8 w-8 animate-spin text-purple-600" />
        </div>
      )}

      {data && (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="border-slate-200 shadow-sm rounded-xl">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-slate-100">
                  <Activity className="h-5 w-5 text-slate-600" />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Entries</p>
                  <p className="text-2xl font-bold text-slate-900">{data.totalEntries}</p>
                </div>
              </CardContent>
            </Card>

            <Card className="border-red-200 shadow-sm rounded-xl bg-red-50/50">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-red-100">
                  <AlertTriangle className="h-5 w-5 text-red-600" />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-red-400 uppercase tracking-widest">Stale (Blocking Data)</p>
                  <p className="text-2xl font-bold text-red-700">{data.summary.stale}</p>
                </div>
              </CardContent>
            </Card>

            <Card className="border-emerald-200 shadow-sm rounded-xl bg-emerald-50/50">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-emerald-100">
                  <CheckCircle className="h-5 w-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest">Legit (404)</p>
                  <p className="text-2xl font-bold text-emerald-700">{data.summary.legit}</p>
                </div>
              </CardContent>
            </Card>

            <Card className="border-amber-200 shadow-sm rounded-xl bg-amber-50/50">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-amber-100">
                  <HelpCircle className="h-5 w-5 text-amber-600" />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-amber-400 uppercase tracking-widest">Unknown</p>
                  <p className="text-2xl font-bold text-amber-700">{data.summary.unknown}</p>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="border-slate-200 shadow-sm rounded-2xl overflow-hidden">
            <CardHeader className="border-b border-slate-100 bg-slate-50/50 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Server className="h-4 w-4 text-slate-500" />
                  <CardTitle className="text-sm font-bold text-slate-700">Backend: {data.backend}</CardTitle>
                </div>
                <Badge variant="outline" className="text-[10px] bg-slate-50">
                  Probed: {new Date(data.probedAt).toLocaleString()}
                </Badge>
              </div>
            </CardHeader>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50/50">
                  <TableRow>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Route</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Status</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Confidence</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Probe Results</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedEntries.map((entry) => (
                    <TableRow
                      key={entry.route}
                      className={cn(
                        "hover:bg-slate-50/50",
                        entry.status === "stale" && "bg-red-50/30",
                        entry.status === "legit" && "bg-emerald-50/30"
                      )}
                    >
                      <TableCell className="py-3 font-mono text-xs font-medium">
                        {entry.route}
                      </TableCell>
                      <TableCell className="py-3">
                        {entry.status === "stale" ? (
                          <Badge className="bg-red-100 text-red-700 border-red-200 gap-1">
                            <AlertTriangle className="h-3 w-3" />
                            Stale
                          </Badge>
                        ) : entry.status === "legit" ? (
                          <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 gap-1">
                            <CheckCircle className="h-3 w-3" />
                            Legit 404
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-amber-600 gap-1">
                            <HelpCircle className="h-3 w-3" />
                            Unknown
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="py-3">
                        <div className="flex items-center gap-1">
                          <div
                            className={cn(
                              "h-2 w-16 rounded-full",
                              entry.confidence > 80
                                ? "bg-emerald-400"
                                : entry.confidence > 50
                                ? "bg-amber-400"
                                : "bg-slate-300"
                            )}
                            style={{ width: `${entry.confidence}%`, minWidth: "16px" }}
                          />
                          <span className="text-xs text-slate-500 ml-1">{entry.confidence}%</span>
                        </div>
                      </TableCell>
                      <TableCell className="py-3">
                        <div className="flex flex-wrap gap-1">
                          {entry.probes.map((probe, i) => (
                            <Badge
                              key={i}
                              variant="outline"
                              className={cn(
                                "text-[10px] font-mono",
                                probe.statusCode === 404
                                  ? "bg-slate-100 text-slate-500"
                                  : probe.statusCode && probe.statusCode < 400
                                  ? "bg-emerald-50 text-emerald-600 border-emerald-200"
                                  : probe.statusCode && probe.statusCode >= 400 && probe.statusCode < 500
                                  ? "bg-amber-50 text-amber-600 border-amber-200"
                                  : "bg-red-50 text-red-600 border-red-200"
                              )}
                            >
                              {probe.method} {probe.statusCode || "ERR"}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="py-3">
                        {entry.status === "stale" ? (
                          <Badge className="bg-red-100 text-red-700 border-red-200 whitespace-nowrap">
                            <ShieldAlert className="h-3 w-3 mr-1" />
                            Remove from EMPTY_DATA_ROUTES
                          </Badge>
                        ) : entry.status === "legit" ? (
                          <Badge variant="outline" className="text-slate-400">
                            Keep
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-amber-500">
                            Needs manual check
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>

          <Card className="border-amber-200 bg-amber-50/30 rounded-2xl">
            <CardContent className="p-6 flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
              <div className="text-sm text-amber-800 leading-relaxed">
                <p className="font-bold mb-1">How this works</p>
                <p>
                  The tool sends <code className="bg-amber-100 px-1 rounded">HEAD</code> and{" "}
                  <code className="bg-amber-100 px-1 rounded">GET</code> requests to each routed path on the backend.
                  If the backend responds (even with a 401/403 auth error), the route exists and the
                  EMPTY_DATA_ROUTES entry is <strong>stale</strong> — it's blocking real data.
                  Only routes that return 404 are genuinely missing from the backend. Entries marked
                  "Unknown" had connection errors and need manual verification.
                </p>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
