"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  aiImportApi,
  type SourceDocument,
} from "@/lib/api";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Upload,
  FileText,
  CheckCircle,
  Clock,
  XCircle,
  Loader2,
  RefreshCw,
  AlertTriangle,
  Trash2,
  Eye,
  History,
} from "lucide-react";
import { toast } from "sonner";

const STATUS_CONFIG: Record<string, { label: string; variant: string; icon: any }> = {
  uploaded: { label: "Uploaded", variant: "outline", icon: FileText },
  extracting: { label: "Extracting", variant: "secondary", icon: Loader2 },
  extracted: { label: "Extracted", variant: "secondary", icon: CheckCircle },
  processing: { label: "Processing", variant: "secondary", icon: Loader2 },
  processed: { label: "Ready", variant: "default", icon: CheckCircle },
  importing: { label: "Importing", variant: "secondary", icon: Loader2 },
  imported: { label: "Imported", variant: "default", icon: CheckCircle },
  failed: { label: "Failed", variant: "destructive", icon: XCircle },
};

export default function AIImportPage() {
  const router = useRouter();
  const [documents, setDocuments] = useState<SourceDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, perPage: 15, total: 0, totalPages: 1 });
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [uploading, setUploading] = useState(false);
  const [view, setView] = useState<"list" | "history">("list");
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const fetchDocuments = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      let data: any;
      if (view === "history") {
        data = await aiImportApi.getHistory({ page, per_page: pagination.perPage, search });
      } else {
        data = await aiImportApi.getAll({ page, per_page: pagination.perPage, status: statusFilter || undefined, search });
      }
      setDocuments(data.data);
      setPagination((prev) => ({
        ...prev,
        page: data.current_page,
        total: data.total,
        totalPages: data.last_page || Math.ceil(data.total / prev.perPage),
      }));
    } catch (error) {
      toast.error("Failed to load documents");
    } finally {
      setLoading(false);
    }
  }, [pagination.perPage, statusFilter, search, view]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "text/plain"];
    if (!allowedTypes.includes(file.type)) {
      toast.error("Accepted formats: PDF, DOC, DOCX, TXT");
      return;
    }

    const maxSize = 50 * 1024 * 1024;
    if (file.size > maxSize) {
      toast.error("File size exceeds 50MB limit");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const doc = await aiImportApi.upload(formData);
      toast.success(`"${file.name}" uploaded. Processing started.`);
      router.push(`/admin/ai-import/${doc.id}`);
    } catch (error: any) {
      const msg = error?.data?.message || error?.message || "Upload failed";
      toast.error(msg);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleProcess = async (id: number) => {
    try {
      await aiImportApi.process(id);
      toast.success("Processing started");
      fetchDocuments(pagination.page);
    } catch {
      toast.error("Failed to start processing");
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this document and all its data?")) return;
    try {
      await aiImportApi.delete(id);
      toast.success("Document deleted");
      fetchDocuments(pagination.page);
    } catch {
      toast.error("Failed to delete document");
    }
  };

  const columns: Column<SourceDocument>[] = [
    {
      key: "original_name",
      header: "Document",
      render: (doc) => (
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
          <div>
            <p className="font-medium text-sm truncate max-w-[250px]">{doc.original_name}</p>
            <p className="text-xs text-muted-foreground">{doc.size_formatted}</p>
          </div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (doc) => {
        const cfg = STATUS_CONFIG[doc.status] || STATUS_CONFIG.uploaded;
        const Icon = cfg.icon;
        return (
          <Badge variant={cfg.variant as any} className="gap-1">
            <Icon className={`h-3 w-3 ${doc.status === "processing" || doc.status === "extracting" ? "animate-spin" : ""}`} />
            {cfg.label}
          </Badge>
        );
      },
    },
    {
      key: "progress",
      header: "Progress",
      render: (doc) => (
        <div className="text-sm">
          <span className="font-medium">{doc.questions_found || 0}</span>
          <span className="text-muted-foreground"> / {doc.total_chunks || 0} chunks</span>
        </div>
      ),
    },
    {
      key: "created_at",
      header: "Uploaded",
      render: (doc) => (
        <span className="text-sm text-muted-foreground">
          {new Date(doc.created_at).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: "id",
      header: "Actions",
      render: (doc) => (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => router.push(`/admin/ai-import/${doc.id}`)}
            title="View Details"
          >
            <Eye className="h-4 w-4" />
          </Button>
          {(doc.status === "uploaded" || doc.status === "failed") && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => handleProcess(doc.id)}
              title="Process"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-destructive"
            onClick={() => handleDelete(doc.id)}
            title="Delete"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">AI Question Import</h1>
          <p className="text-muted-foreground mt-1">
            Upload documents and let AI extract questions automatically.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.doc,.docx,.txt"
            className="hidden"
            onChange={handleUpload}
          />
          <Button
            variant={view === "list" ? "default" : "outline"}
            size="sm"
            onClick={() => setView("list")}
          >
            Documents
          </Button>
          <Button
            variant={view === "history" ? "default" : "outline"}
            size="sm"
            onClick={() => setView("history")}
          >
            <History className="h-4 w-4 mr-1" />
            Import History
          </Button>
          <Button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            size="sm"
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Upload className="h-4 w-4 mr-2" />
            )}
            Upload Document
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <AdminDataTable
            title="AI Import Documents"
            columns={columns}
            data={documents}
            loading={loading}
            searchPlaceholder="Search documents..."
            onSearch={(value) => {
              setSearch(value);
            }}
            pagination={{
              page: pagination.page,
              limit: pagination.perPage,
              total: pagination.total,
              totalPages: pagination.totalPages,
            }}
            onPageChange={fetchDocuments}
            emptyMessage="No documents uploaded yet. Click 'Upload Document' to get started."
          />
        </CardContent>
      </Card>
    </div>
  );
}
