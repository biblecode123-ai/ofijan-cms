"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import api, { type SourceDocument } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  RefreshCw,
  Search,
  History,
  FileText,
  Eye,
  ShieldAlert,
  Inbox,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

const PAGE_SIZE = 15;

const STATUS_MAP: Record<string, { label: string; className: string; icon: React.ElementType }> = {
  imported: {
    label: "Imported",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
    icon: CheckCircle2,
  },
  completed: {
    label: "Completed",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
    icon: CheckCircle2,
  },
  failed: {
    label: "Failed",
    className: "border-red-200 bg-red-50 text-red-700",
    icon: XCircle,
  },
  processing: {
    label: "Processing",
    className: "border-blue-200 bg-blue-50 text-blue-700",
    icon: Loader2,
  },
  uploaded: {
    label: "Uploaded",
    className: "border-slate-200 bg-slate-50 text-slate-700",
    icon: Clock,
  },
};

function formatDate(value?: string): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString();
}

export default function ImportHistoryPage() {
  const [history, setHistory] = useState<SourceDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const fetchHistory = useCallback(async (nextPage: number, nextQuery: string) => {
    try {
      setLoading(true);
      setError(null);
      const res: any = await api.aiImport.getHistory({
        page: nextPage,
        per_page: PAGE_SIZE,
        search: nextQuery.trim() || undefined,
      });
      const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
      setHistory(list);
      const meta = res?.meta || res || {};
      const current = Number(meta.current_page || nextPage) || 1;
      const last = Number(meta.last_page || 1) || 1;
      const totalCount = Number(meta.total || list.length) || 0;
      setPage(current);
      setTotalPages(last);
      setTotal(totalCount);
    } catch (err) {
      console.error("Failed to load import history:", err);
      setError(err instanceof Error ? err.message : "Failed to load import history.");
      setHistory([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHistory(1, "");
  }, [fetchHistory]);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setQuery(search);
    fetchHistory(1, search);
  };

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
            <div className="p-2.5 bg-indigo-50 rounded-2xl">
              <History className="h-6 w-6 text-indigo-600" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                Import History
              </h1>
              <p className="text-slate-500 text-sm">
                All past AI import sessions and their results
              </p>
            </div>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => fetchHistory(page, query)}
          disabled={loading}
          className="gap-2"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center justify-between">
        <form onSubmit={submitSearch} className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by file name..."
            className="pl-9 rounded-xl"
          />
        </form>
        <span className="font-mono text-xs text-slate-400">
          {total} {total === 1 ? "session" : "sessions"}
        </span>
      </div>

      {error && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <ShieldAlert className="h-5 w-5 text-red-600 shrink-0" />
              <div>
                <p className="font-semibold text-red-900 text-sm">Could not load import history</p>
                <p className="text-xs text-red-700">{error}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => fetchHistory(page, query)}>
              <RefreshCw className="h-4 w-4 mr-1.5" />
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      <Card className="rounded-2xl border-slate-200 overflow-hidden">
        <CardContent className="p-0">
          {loading && history.length === 0 ? (
            <div className="p-5 space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center gap-4">
                  <Skeleton className="h-9 w-9 rounded-lg" />
                  <Skeleton className="h-4 w-56" />
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-4 w-16" />
                  <Skeleton className="h-6 w-20 rounded-full ml-auto" />
                </div>
              ))}
            </div>
          ) : history.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <Inbox className="h-8 w-8 text-slate-400 mx-auto" />
              <p className="font-semibold text-slate-700">
                {query ? "No imports match your search" : "No import history yet"}
              </p>
              <p className="text-sm text-slate-500">
                {query
                  ? "Try a different file name."
                  : "Upload a document in AI Import to see sessions here."}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>File</TableHead>
                  <TableHead>Questions</TableHead>
                  <TableHead className="hidden md:table-cell">Pages</TableHead>
                  <TableHead className="hidden sm:table-cell">Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Open</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((doc) => {
                  const status = STATUS_MAP[doc.status] || STATUS_MAP.uploaded;
                  const StatusIcon = status.icon;
                  return (
                    <TableRow key={doc.id}>
                      <TableCell>
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="h-8 w-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                            <FileText className="h-4 w-4 text-slate-500" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 truncate max-w-[220px]">
                              {doc.original_name || `Document #${doc.id}`}
                            </p>
                            {doc.size_formatted && (
                              <p className="text-xs text-slate-400">{doc.size_formatted}</p>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="font-mono text-sm tabular-nums text-slate-900">
                          {doc.questions_imported ?? 0}
                        </span>
                        <span className="text-slate-400"> / </span>
                        <span className="font-mono text-sm tabular-nums text-slate-500">
                          {doc.questions_found ?? 0}
                        </span>
                      </TableCell>
                      <TableCell className="hidden md:table-cell font-mono text-sm tabular-nums text-slate-600">
                        {doc.total_pages ?? "—"}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-xs text-slate-500 whitespace-nowrap">
                        {formatDate(doc.created_at)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`gap-1 ${status.className}`}>
                          <StatusIcon
                            className={`h-3 w-3 ${doc.status === "processing" ? "animate-spin" : ""}`}
                          />
                          {status.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" asChild>
                          <Link href={`/admin/ai-import/${doc.id}`}>
                            <Eye className="h-3.5 w-3.5 mr-1.5" />
                            View
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-slate-500 font-mono">
            Page {page} of {totalPages}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1 || loading}
              onClick={() => fetchHistory(page - 1, query)}
            >
              <ChevronLeft className="h-4 w-4 mr-1" />
              Prev
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages || loading}
              onClick={() => fetchHistory(page + 1, query)}
            >
              Next
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
