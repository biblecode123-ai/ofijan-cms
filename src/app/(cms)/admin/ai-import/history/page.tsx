"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import api, { type SourceDocument } from "@/lib/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import {
  ArrowLeft,
  Eye,
  RefreshCw,
  Trash2,
  Download,
  FileText,
  Loader2,
  CheckCircle2,
  XCircle,
  History,
  Clock,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";

const STATUS_MAP: Record<string, { label: string; variant: string; icon: any }> = {
  imported: { label: "Imported", variant: "default", icon: CheckCircle2 },
  failed: { label: "Failed", variant: "destructive", icon: XCircle },
  processing: { label: "Processing", variant: "secondary", icon: Loader2 },
  uploaded: { label: "Uploaded", variant: "outline", icon: Clock },
};

export default function ImportHistoryPage() {
  const router = useRouter();
  const [documents, setDocuments] = useState<SourceDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [pagination, setPagination] = useState({
    page: 1,
    perPage: 15,
    total: 0,
    totalPages: 1,
  });

  const fetchHistory = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const data = await api.aiImport.getHistory({
        page,
        per_page: pagination.perPage,
        search: search || undefined,
      });
      setDocuments(Array.isArray(data) ? data : data.data || []);
      if (data.current_page) {
        setPagination((prev) => ({
          ...prev,
          page: data.current_page,
          total: data.total || 0,
          totalPages: data.last_page || Math.ceil((data.total || 0) / prev.perPage),
        }));
      }
    } catch (err: any) { toast.error(err?.message || "Failed to load history"); }
    finally { setLoading(false); }
  }, [pagination.perPage, search]);

  useEffect(() => { fetchHistory(); }, [fetchHistory]);

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this import record?")) return;
    try { await api.aiImport.delete(id); toast.success("Deleted"); fetchHistory(); }
    catch { toast.error("Failed to delete"); }
  };

  const handleRetry = async (id: number) => {
    try {
      await api.aiImport.process(id);
      toast.success("Processing restarted");
      router.push(`/admin/ai-import/${id}`);
    } catch { toast.error("Failed to retry"); }
  };

  const columns: Column<SourceDocument>[] = [
    {
      key: "original_name",
      header: "Filename",
      render: (doc) => (
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-slate-100 flex items-center justify-center">
            <FileText className="h-4 w-4 text-slate-500" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-900 truncate max-w-[200px]">{doc.original_name}</p>
            <p className="text-xs text-slate-400">{doc.size_formatted}</p>
          </div>
        </div>
      ),
    },
    {
      key: "department",
      header: "Department",
      render: (doc) => <span className="text-sm text-slate-600">{(doc as any).department || "--"}</span>,
    },
    {
      key: "questions_found",
      header: "Questions",
      render: (doc) => (
        <div className="text-sm">
          <span className="font-medium text-slate-900">{doc.questions_found || 0}</span>
          <span className="text-slate-400"> / </span>
          <span className="text-emerald-600 font-medium">{doc.questions_imported || 0}</span>
        </div>
      ),
    },
    {
      key: "duplicates",
      header: "Duplicates",
      render: (doc) => <span className="text-sm text-amber-600">{(doc as any).duplicates || 0}</span>,
    },
    {
      key: "processing_time",
      header: "Time",
      render: (doc) => <span className="text-sm text-slate-600">{(doc as any).processing_time || "--"}s</span>,
    },
    {
      key: "uploaded_by",
      header: "Uploaded By",
      render: (doc) => (
        <span className="text-sm text-slate-600">{(doc as any).uploaded_by || "Admin"}</span>
      ),
    },
    {
      key: "created_at",
      header: "Date",
      render: (doc) => (
        <span className="text-sm text-slate-500">{new Date(doc.created_at).toLocaleDateString()}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (doc) => {
        const cfg = STATUS_MAP[doc.status] || STATUS_MAP.uploaded;
        const Icon = cfg.icon;
        return (
          <Badge variant={cfg.variant as any} className="gap-1 text-[11px]">
            <Icon className={cn("h-3 w-3", (doc.status === "processing" || doc.status === "extracting") && "animate-spin")} />
            {cfg.label}
          </Badge>
        );
      },
    },
    {
      key: "id",
      header: "Actions",
      render: (doc) => (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => router.push(`/admin/ai-import/${doc.id}`)} title="View">
            <Eye className="h-3.5 w-3.5" />
          </Button>
          {(doc.status === "uploaded" || doc.status === "failed") && (
            <Button variant="ghost" size="icon" className="h-7 w-7 text-primary" onClick={() => handleRetry(doc.id)} title="Retry">
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          )}
          <Button variant="ghost" size="icon" className="h-7 w-7" title="Download Log">
            <Download className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7 text-red-500" onClick={() => handleDelete(doc.id)} title="Delete">
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.push("/admin/ai-import")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Import History</h1>
            <p className="text-xs text-slate-500">View all past AI import sessions and their results.</p>
          </div>
        </div>
      </div>

      <Card className="border-0 bg-white shadow-lg shadow-slate-200/50">
        <div className="p-0">
          <AdminDataTable
            title="Import History"
            columns={columns}
            data={documents}
            loading={loading}
            searchPlaceholder="Search history..."
            onSearch={setSearch}
            searchValue={search}
            pagination={{
              page: pagination.page,
              limit: pagination.perPage,
              total: pagination.total,
              totalPages: pagination.totalPages,
            }}
            onPageChange={fetchHistory}
            emptyMessage="No import history found."
          />
        </div>
      </Card>
    </div>
  );
}
