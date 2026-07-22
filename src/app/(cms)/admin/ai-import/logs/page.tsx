"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  ArrowLeft,
  Terminal,
  Search,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Download,
  RefreshCw,
  Trash2,
} from "lucide-react";

interface LogEntry {
  id: string;
  timestamp: Date;
  provider: string;
  model: string;
  chunk: number;
  tokens: number;
  duration: number;
  status: "success" | "error" | "warning";
  request_preview: string;
  response_preview: string;
  error?: string;
}

const MOCK_LOGS: LogEntry[] = Array.from({ length: 50 }, (_, i) => ({
  id: `log-${i}`,
  timestamp: new Date(Date.now() - i * 30000 - Math.random() * 60000),
  provider: ["openai", "anthropic", "google"][i % 3],
  model: ["gpt-4", "gpt-4-turbo", "claude-3-sonnet", "gemini-pro"][i % 4],
  chunk: Math.floor(i / 4) + 1,
  tokens: 200 + Math.floor(Math.random() * 800),
  duration: Number((1.2 + Math.random() * 4.8).toFixed(2)),
  status: i % 10 === 0 ? "error" : i % 7 === 0 ? "warning" : "success",
  request_preview: JSON.stringify({ prompt: `Extract questions from chunk ${Math.floor(i / 4) + 1}`, model: ["gpt-4", "gpt-4-turbo", "claude-3-sonnet", "gemini-pro"][i % 4], temperature: 0.3 }),
  response_preview: i % 10 === 0 ? JSON.stringify({ error: "Rate limit exceeded" }) : JSON.stringify({ questions: [{ type: "mcq", question: `Sample question ${i}` }] }),
  error: i % 10 === 0 ? "Rate limit exceeded. Retry in 20s." : undefined,
}));

const STATUS_CONFIG = {
  success: { icon: CheckCircle2, label: "Success", color: "text-emerald-600 bg-emerald-50 border-emerald-200" },
  warning: { icon: AlertTriangle, label: "Warning", color: "text-amber-600 bg-amber-50 border-amber-200" },
  error: { icon: XCircle, label: "Error", color: "text-red-600 bg-red-50 border-red-200" },
};

export default function AILogsPage() {
  const router = useRouter();
  const [logs, setLogs] = useState<LogEntry[]>(MOCK_LOGS);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterProvider, setFilterProvider] = useState("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = logs.filter((log) => {
    if (search && !log.request_preview.toLowerCase().includes(search.toLowerCase()) && !log.response_preview.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterStatus !== "all" && log.status !== filterStatus) return false;
    if (filterProvider !== "all" && log.provider !== filterProvider) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.push("/admin/ai-import")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <Terminal className="h-5 w-5 text-primary" />
              <h1 className="text-lg font-bold text-slate-900">AI Logs</h1>
            </div>
            <p className="text-xs text-slate-500">Monitor AI processing requests, responses, and errors.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs gap-1 bg-emerald-50 border-emerald-200 text-emerald-700">
            <CheckCircle2 className="h-3 w-3" /> {logs.filter((l) => l.status === "success").length}
          </Badge>
          <Badge variant="outline" className="text-xs gap-1 bg-amber-50 border-amber-200 text-amber-700">
            <AlertTriangle className="h-3 w-3" /> {logs.filter((l) => l.status === "warning").length}
          </Badge>
          <Badge variant="outline" className="text-xs gap-1 bg-red-50 border-red-200 text-red-600">
            <XCircle className="h-3 w-3" /> {logs.filter((l) => l.status === "error").length}
          </Badge>
          <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => { setLogs([]); toast.success("Logs cleared"); }}>
            <Trash2 className="h-3.5 w-3.5 mr-1" /> Clear
          </Button>
          <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => toast.success("Logs exported")}>
            <Download className="h-3.5 w-3.5 mr-1" /> Export
          </Button>
          <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => setLogs(MOCK_LOGS)}>
            <RefreshCw className="h-3.5 w-3.5 mr-1" /> Refresh
          </Button>
        </div>
      </div>

      <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 overflow-hidden">
        <div className="p-4 border-b border-slate-100">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <div className="relative flex-1 w-full sm:w-72">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search logs..."
                className="h-9 pl-8 text-sm"
              />
            </div>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="h-9 w-28 text-xs">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="success">Success</SelectItem>
                <SelectItem value="warning">Warning</SelectItem>
                <SelectItem value="error">Error</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterProvider} onValueChange={setFilterProvider}>
              <SelectTrigger className="h-9 w-28 text-xs">
                <SelectValue placeholder="Provider" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Providers</SelectItem>
                <SelectItem value="openai">OpenAI</SelectItem>
                <SelectItem value="anthropic">Anthropic</SelectItem>
                <SelectItem value="google">Google</SelectItem>
              </SelectContent>
            </Select>
            <span className="text-xs text-slate-400">{filtered.length} of {logs.length} logs</span>
          </div>
        </div>

        <div className="divide-y divide-slate-50">
          {filtered.length === 0 ? (
            <div className="p-10 text-center">
              <Terminal className="h-10 w-10 text-slate-300 mx-auto mb-3" />
              <p className="text-sm font-medium text-slate-600">No logs found</p>
              <p className="text-xs text-slate-400 mt-1">Adjust filters to see more entries.</p>
            </div>
          ) : (
            filtered.map((log) => {
              const cfg = STATUS_CONFIG[log.status];
              const Icon = cfg.icon;
              const isExpanded = expandedId === log.id;
              return (
                <div key={log.id}>
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : log.id)}
                    className="w-full flex items-center gap-4 p-4 text-left hover:bg-slate-50/50 transition-colors"
                  >
                    <div className={cn("h-8 w-8 rounded-lg flex items-center justify-center", cfg.color)}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0 grid grid-cols-5 gap-3 text-xs">
                      <div>
                        <p className="font-medium text-slate-700">{new Date(log.timestamp).toLocaleTimeString()}</p>
                        <p className="text-slate-400">{new Date(log.timestamp).toLocaleDateString()}</p>
                      </div>
                      <div>
                        <p className="font-medium text-slate-700 capitalize">{log.provider}</p>
                        <p className="text-slate-400 truncate">{log.model}</p>
                      </div>
                      <div>
                        <p className="font-medium text-slate-700">Chunk {log.chunk}</p>
                        <p className="text-slate-400">{log.tokens} tokens</p>
                      </div>
                      <div>
                        <p className="font-medium text-slate-700">{log.duration}s</p>
                        <Badge variant="outline" className={cn("text-[10px] mt-0.5", cfg.color)}>
                          {cfg.label}
                        </Badge>
                      </div>
                      <div className="flex items-center">
                        {isExpanded ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronRight className="h-4 w-4 text-slate-400" />}
                      </div>
                    </div>
                  </button>
                  {isExpanded && (
                    <div className="px-4 pb-4 pl-16 space-y-3 ai-scale-in">
                      <div className="rounded-lg bg-slate-50 p-3">
                        <p className="text-[11px] font-medium text-slate-500 mb-1.5">Request</p>
                        <pre className="text-xs text-slate-700 font-mono whitespace-pre-wrap">{log.request_preview}</pre>
                      </div>
                      {log.error && (
                        <div className="rounded-lg bg-red-50 p-3 border border-red-100">
                          <p className="text-[11px] font-medium text-red-600 mb-1.5">Error</p>
                          <p className="text-xs text-red-700">{log.error}</p>
                        </div>
                      )}
                      <div className="rounded-lg bg-slate-50 p-3">
                        <p className="text-[11px] font-medium text-slate-500 mb-1.5">Response</p>
                        <pre className="text-xs text-slate-700 font-mono whitespace-pre-wrap">{log.response_preview}</pre>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </Card>
    </div>
  );
}
