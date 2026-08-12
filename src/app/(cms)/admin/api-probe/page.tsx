"use client";

import React, { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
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
  Play,
  Loader2,
  Terminal,
  Copy,
  Check,
  ShieldCheck,
  Clock,
  Server,
  Braces,
  History,
  Trash2,
  ChevronDown,
  ChevronRight,
} from "lucide-react";

interface ProbeResponse {
  ok: boolean;
  status: number | null;
  statusText: string;
  responseTimeMs: number;
  url: string;
  method: string;
  contentType: string;
  body: string;
  truncated: boolean;
  responseHeaders: Record<string, string>;
  backend: string;
  error?: string;
}

interface Preset {
  label: string;
  method: string;
  path: string;
  body?: string;
}

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];

// Quick-start probes for routes that have historically failed on the backend.
const PRESETS: Preset[] = [
  { label: "Approve payment #24", method: "POST", path: "/admin/payments/24/approve" },
  { label: "Payment requests", method: "GET", path: "/admin/payments" },
  { label: "Payment detail #24", method: "GET", path: "/admin/payments/24" },
  { label: "Universities list", method: "GET", path: "/universities" },
  { label: "BI dashboard (all)", method: "GET", path: "/admin/bi/dashboard/all" },
  { label: "Users", method: "GET", path: "/admin/users" },
  { label: "Milestones", method: "GET", path: "/milestones" },
  { label: "Health", method: "GET", path: "/health" },
];

// ─── Helpers ─────────────────────────────────────────────

const statusTone = (status: number | null) => {
  if (status === null) return "bg-red-100 text-red-700 border-red-200";
  if (status < 300) return "bg-emerald-100 text-emerald-700 border-emerald-200";
  if (status < 400) return "bg-blue-100 text-blue-700 border-blue-200";
  if (status < 500) return "bg-amber-100 text-amber-700 border-amber-200";
  return "bg-red-100 text-red-700 border-red-200";
};

/** Pretty-print JSON bodies; fall back to raw text. */
const formatBody = (body: string): string => {
  if (!body) return "(empty response body)";
  try {
    const parsed = JSON.parse(body);
    return JSON.stringify(parsed, null, 2);
  } catch {
    return body;
  }
};

const HISTORY_KEY = "ofijan_api_probe_history";

const loadHistory = (): { method: string; path: string; body: string }[] => {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const saveHistory = (items: { method: string; path: string; body: string }[]) => {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, 10)));
  } catch {
    // storage unavailable
  }
};

// ─── Page ────────────────────────────────────────────────

export default function ApiProbePage() {
  const [method, setMethod] = useState("POST");
  const [path, setPath] = useState("/admin/payments/24/approve");
  const [body, setBody] = useState("");
  const [isProbing, setIsProbing] = useState(false);
  const [result, setResult] = useState<ProbeResponse | null>(null);
  const [history, setHistory] = useState(loadHistory());
  const [copied, setCopied] = useState(false);
  const [showHeaders, setShowHeaders] = useState(false);

  // Render-time read for the header badge only. The probe itself re-reads the
  // token inside runProbe at call time (silent token-refresh safe).
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;

  const runProbe = async (opts?: { method: string; path: string; body: string }) => {
    const m = opts?.method ?? method;
    const p = opts?.path ?? path;
    const b = opts?.body ?? body;

    if (!p.trim()) {
      toast.error("Path is required — e.g. /admin/payments/24/approve");
      return;
    }
    if (!p.trim().startsWith("/")) {
      toast.error("Path must start with / — e.g. /admin/payments/24/approve");
      return;
    }

    // Read the token at call time — the silent token-refresh flow swaps it in
    // localStorage without a page reload, so a render-time capture could be stale.
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (!token) {
      toast.error("No auth token found — are you logged in?");
      return;
    }

    setIsProbing(true);
    setResult(null);
    setCopied(false);
    try {
      const res = await fetch("/api/admin/api-probe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ method: m, path: p.trim(), body: b.trim() ? b.trim() : undefined }),
      });
      const data = await res.json();

      // The probe route itself can reject the request (400 invalid path/method,
      // 401 missing token). Surface its message distinctly instead of rendering
      // a broken empty response card.
      if (!res.ok && data && (data.error || data.message)) {
        toast.error(data.message || data.error);
        setResult({
          ok: false,
          status: res.status,
          statusText: "",
          responseTimeMs: 0,
          url: `/api/v1${p.trim()}`,
          method: m,
          contentType: "",
          body: `[Probe route rejected the request]\n\n${data.message || data.error}\n\nCheck that the path starts with / and contains no .., scheme, or spaces.`,
          truncated: false,
          responseHeaders: {},
          backend: "(probe route)",
        });
        return;
      }

      setResult(data as ProbeResponse);

      const item = { method: m, path: p.trim(), body: b.trim() };
      const next = [item, ...history.filter((h) => !(h.method === m && h.path === p.trim()))];
      setHistory(next);
      saveHistory(next);

      if (data.error) {
        toast.error(data.error);
      } else if (!data.ok && data.status !== null) {
        toast.error(`Backend returned HTTP ${data.status} ${data.statusText || ""}`);
      } else if (data.ok) {
        toast.success(`HTTP ${data.status} in ${data.responseTimeMs}ms`);
      }
    } catch (err: any) {
      toast.error(err?.message || "Probe failed");
    } finally {
      setIsProbing(false);
    }
  };

  const formattedBody = useMemo(() => formatBody(result?.body || ""), [result?.body]);

  const copyBody = async () => {
    if (!result?.body) return;
    try {
      await navigator.clipboard.writeText(result.body);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Failed to copy");
    }
  };

  const applyPreset = (preset: Preset) => {
    setMethod(preset.method);
    setPath(preset.path);
    setBody(preset.body || "");
  };

  const clearHistory = () => {
    setHistory([]);
    try {
      localStorage.removeItem(HISTORY_KEY);
    } catch {
      // ignore
    }
  };

  const showBodyInput = method !== "GET";

  return (
    <div className="flex flex-col space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-1">
        <div>
          <div className="flex items-center gap-2">
            <Terminal className="h-6 w-6 text-primary" />
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">API Probe</h1>
          </div>
          <p className="text-slate-500 font-medium text-sm mt-0.5">
            Send any request to the backend with your real token and inspect the raw response
          </p>
        </div>
        <Badge
          variant="outline"
          className={cn(
            "h-8 px-3 text-xs font-bold gap-1.5",
            token ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-600 border-red-200"
          )}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          {token ? "Authenticated — token attached" : "No token — log in first"}
        </Badge>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left — Request builder */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="border-slate-200 shadow-sm">
            <CardContent className="p-5 space-y-4">
              <p className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Braces className="h-4 w-4 text-primary" /> Request
              </p>

              {/* Method + path */}
              <div className="flex gap-2">
                <Select value={method} onValueChange={setMethod}>
                  <SelectTrigger className="w-[110px] h-10 border-slate-200 bg-white rounded-lg text-xs font-bold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-slate-200">
                    {METHODS.map((m) => (
                      <SelectItem key={m} value={m} className="font-mono text-xs">
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className="relative flex-1">
                  <Server className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    value={path}
                    onChange={(e) => setPath(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && runProbe()}
                    placeholder="/admin/payments/24/approve"
                    className="pl-9 h-10 font-mono text-xs bg-white border-slate-200 rounded-lg"
                    spellCheck={false}
                  />
                </div>
              </div>

              {/* Request body */}
              {showBodyInput && (
                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    JSON Body (optional)
                  </p>
                  <textarea
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder='{"admin_note": "Verified via API probe", "rejection_reason": "..."}'
                    className="w-full h-32 rounded-lg border border-slate-200 text-xs font-mono p-3 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 resize-y"
                    spellCheck={false}
                  />
                </div>
              )}

              {/* Send */}
              <div className="flex items-center gap-2">
                <Button
                  onClick={() => runProbe()}
                  disabled={isProbing}
                  className="flex-1 h-11 rounded-xl font-bold"
                >
                  {isProbing ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <Play className="h-4 w-4 mr-2" />
                  )}
                  {isProbing ? "Probing…" : "Send Request"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Presets */}
          <Card className="border-slate-200 shadow-sm">
            <CardContent className="p-5 space-y-3">
              <p className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <History className="h-4 w-4 text-primary" /> Quick Probes
              </p>
              <div className="flex flex-wrap gap-2">
                {PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    onClick={() => applyPreset(preset)}
                    className={cn(
                      "group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-semibold transition-all",
                      method === preset.method && path === preset.path
                        ? "bg-[#594fb6] text-white border-[#594fb6]"
                        : "bg-white text-slate-600 border-slate-200 hover:border-[#594fb6]/40 hover:text-[#594fb6]"
                    )}
                  >
                    <span className="font-mono text-[9px] opacity-70">{preset.method}</span>
                    {preset.label}
                  </button>
                ))}
              </div>

              {/* History */}
              {history.length > 0 && (
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Recent Probes</p>
                    <button
                      onClick={clearHistory}
                      className="text-[10px] font-bold text-red-500 hover:text-red-600 flex items-center gap-1"
                    >
                      <Trash2 className="h-3 w-3" /> Clear
                    </button>
                  </div>
                  {history.map((h, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        setMethod(h.method);
                        setPath(h.path);
                        setBody(h.body);
                        runProbe({ method: h.method, path: h.path, body: h.body });
                      }}
                      className="w-full text-left flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-100 hover:border-slate-300 hover:bg-slate-50 transition-colors"
                    >
                      <span className={cn(
                        "font-mono text-[9px] font-bold px-1.5 py-0.5 rounded",
                        h.method === "GET" ? "bg-blue-50 text-blue-600" : "bg-amber-50 text-amber-600"
                      )}>
                        {h.method}
                      </span>
                      <span className="font-mono text-[11px] text-slate-600 truncate">{h.path}</span>
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right — Response viewer */}
        <div className="lg:col-span-3">
          <Card className="border-slate-200 shadow-sm min-h-[420px]">
            <CardContent className="p-0">
              {/* Response header */}
              <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-3">
                <p className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Terminal className="h-4 w-4 text-primary" /> Raw Backend Response
                </p>
                {result && (
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className={cn("text-[10px] font-bold px-2 py-0.5 font-mono", statusTone(result.status))}>
                      {result.status ?? "ERR"}
                    </Badge>
                    {result.statusText && (
                      <span className="text-[10px] text-slate-400 font-mono hidden sm:inline">{result.statusText}</span>
                    )}
                    <span className="flex items-center gap-1 text-[10px] text-slate-400 font-mono">
                      <Clock className="h-3 w-3" /> {result.responseTimeMs}ms
                    </span>
                  </div>
                )}
              </div>

              {!result ? (
                <div className="flex flex-col items-center justify-center h-80 gap-3 text-center px-6">
                  <div className="p-4 rounded-2xl bg-slate-50">
                    <Terminal className="h-10 w-10 text-slate-300" />
                  </div>
                  <p className="text-slate-900 font-bold">No probe sent yet</p>
                  <p className="text-slate-400 text-xs max-w-sm">
                    Configure a request on the left and hit <strong>Send Request</strong>. The raw backend body —
                    including real Laravel error messages — appears here, so backend bugs are visible without
                    reading server logs.
                  </p>
                </div>
              ) : (
                <div className="space-y-0">
                  {/* Request echo */}
                  <div className="px-5 py-2.5 bg-slate-50/60 border-b border-slate-100 flex flex-wrap items-center gap-2 text-[10px] font-mono text-slate-500">
                    <Badge variant="outline" className="bg-white text-[9px] font-bold font-mono">{result.method}</Badge>
                    <span className="truncate">{result.url}</span>
                    <span className="text-slate-300">·</span>
                    <span className="text-slate-400">backend: {result.backend}</span>
                  </div>

                  {/* Body */}
                  <div className="relative">
                    {result.body && (
                      <button
                        onClick={copyBody}
                        className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/90 backdrop-blur border border-slate-200 text-[10px] font-bold text-slate-600 hover:bg-white hover:border-slate-300 transition-all shadow-sm"
                      >
                        {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                        {copied ? "Copied" : "Copy"}
                      </button>
                    )}
                    <pre className="p-5 text-[11px] leading-relaxed font-mono whitespace-pre-wrap break-words max-h-[520px] overflow-auto text-slate-700 bg-white">
                      {formattedBody}
                    </pre>
                  </div>

                  {result.truncated && (
                    <div className="px-5 py-2 bg-amber-50 border-t border-amber-100 text-[10px] font-bold text-amber-700">
                      ⚠ Body truncated to 200KB for safety
                    </div>
                  )}

                  {/* Headers toggle */}
                  {Object.keys(result.responseHeaders).length > 0 && (
                    <div className="border-t border-slate-100">
                      <button
                        onClick={() => setShowHeaders((v) => !v)}
                        className="w-full px-5 py-3 flex items-center justify-between text-[11px] font-bold text-slate-600 hover:bg-slate-50 transition-colors"
                      >
                        <span>Response Headers ({Object.keys(result.responseHeaders).length})</span>
                        {showHeaders ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                      </button>
                      {showHeaders && (
                        <div className="px-5 pb-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5">
                          {Object.entries(result.responseHeaders).map(([k, v]) => (
                            <div key={k} className="flex items-start gap-2 text-[10px] font-mono">
                              <span className="text-slate-400 font-bold shrink-0">{k}:</span>
                              <span className="text-slate-600 break-all">{v}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
