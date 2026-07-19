"use client";

import React, { useState, useCallback, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import {
  UploadDropzone,
  ImportConfigPanel,
  DEFAULT_IMPORT_CONFIG,
  type ImportConfig,
} from "@/components/ai/import";
import type { SourceDocument, AIImportDocument } from "@/lib/api";
import {
  Brain,
  Upload,
  History,
  Settings,
  FileText,
  Loader2,
  RefreshCw,
  Eye,
  Trash2,
  Clock,
  CheckCircle2,
  XCircle,
  FileQuestion,
  Sparkles,
  AlertTriangle,
  TrendingUp,
  BarChart3,
  ArrowUpRight,
  Timer,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

const STATUS_CONFIG: Record<string, { label: string; variant: string; icon: any }> = {
  uploaded: { label: "Uploaded", variant: "outline", icon: FileText },
  extracting: { label: "Extracting", variant: "secondary", icon: Loader2 },
  extracted: { label: "Extracted", variant: "secondary", icon: CheckCircle2 },
  processing: { label: "Processing", variant: "secondary", icon: Loader2 },
  processed: { label: "Ready", variant: "default", icon: CheckCircle2 },
  importing: { label: "Importing", variant: "secondary", icon: Loader2 },
  imported: { label: "Imported", variant: "default", icon: CheckCircle2 },
  failed: { label: "Failed", variant: "destructive", icon: XCircle },
};

function StatsCard({
  icon: Icon,
  value,
  label,
  trend,
  description,
  gradient,
}: {
  icon: any;
  value: string | number;
  label: string;
  trend?: { value: number; positive: boolean };
  description: string;
  gradient: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "relative overflow-hidden rounded-2xl border-0 p-5 bg-white shadow-lg shadow-slate-200/50",
        "hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 group"
      )}
    >
      <div className={cn("absolute top-0 left-0 right-0 h-1 bg-gradient-to-r", gradient)} />
      <div className={cn("absolute -top-6 -right-6 h-20 w-20 rounded-full opacity-[0.04] bg-gradient-to-br", gradient)} />
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-[0.1em]">{label}</p>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-black text-slate-900 tracking-tight">{value}</span>
          </div>
          {trend && (
            <div className={cn(
              "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-semibold",
              trend.positive ? "bg-emerald-50 text-emerald-600" : "bg-red-50 text-red-500"
            )}>
              <TrendingUp className={cn("h-3 w-3", !trend.positive && "rotate-180")} />
              {trend.positive ? "+" : ""}{trend.value}%
            </div>
          )}
          <p className="text-[11px] text-slate-400">{description}</p>
        </div>
        <div className={cn(
          "flex h-12 w-12 items-center justify-center rounded-xl shadow-sm transition-all duration-300 group-hover:scale-110 bg-gradient-to-br",
          gradient
        )}>
          <Icon className="h-5 w-5 text-white" />
        </div>
      </div>
    </motion.div>
  );
}

function FileInfoCard({ file, onRemove }: { file: File; onRemove: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="rounded-2xl border border-primary/20 bg-primary/[0.02] p-5 space-y-4"
    >
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <FileText className="h-5 w-5 text-primary" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">{file.name}</p>
            <p className="text-xs text-slate-500">{(file.size / 1024 / 1024).toFixed(1)} MB</p>
          </div>
        </div>
        <button type="button" onClick={onRemove} className="h-7 w-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50">
          <XCircle className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="text-center p-2 rounded-xl bg-slate-50">
          <p className="text-xs font-medium text-slate-400">Type</p>
          <p className="text-sm font-semibold text-slate-700">
            {file.name.split(".").pop()?.toUpperCase()}
          </p>
        </div>
        <div className="text-center p-2 rounded-xl bg-slate-50">
          <p className="text-xs font-medium text-slate-400">Pages</p>
          <p className="text-sm font-semibold text-slate-700">--</p>
        </div>
        <div className="text-center p-2 rounded-xl bg-slate-50">
          <p className="text-xs font-medium text-slate-400">Est. Questions</p>
          <p className="text-sm font-semibold text-slate-700">~50</p>
        </div>
      </div>
    </motion.div>
  );
}

export default function AIImportDashboardPage() {
  const router = useRouter();
  const [view, setView] = useState<"dashboard" | "list">("dashboard");
  const [documents, setDocuments] = useState<SourceDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [importConfig, setImportConfig] = useState<ImportConfig>(DEFAULT_IMPORT_CONFIG);
  const [search, setSearch] = useState("");
  const [pagination, setPagination] = useState({ page: 1, perPage: 10, total: 0, totalPages: 1 });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchDocuments = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const data = await api.aiImport.getAll({ page, per_page: pagination.perPage, search: search || undefined });
      setDocuments(Array.isArray(data) ? data : data.data || []);
      if (data.current_page) {
        setPagination((prev) => ({
          ...prev,
          page: data.current_page,
          total: data.total || 0,
          totalPages: data.last_page || Math.ceil((data.total || 0) / prev.perPage),
        }));
      }
    } catch { toast.error("Failed to load documents"); }
    finally { setLoading(false); }
  }, [pagination.perPage, search]);

  useEffect(() => { fetchDocuments(); }, []);

  const handleUpload = useCallback(async (file: File) => {
    setSelectedFile(file);
  }, []);

  const handleStartProcessing = useCallback(async () => {
    if (!selectedFile) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("config", JSON.stringify(importConfig));
      const doc = await api.aiImport.upload(formData);
      toast.success(`"${selectedFile.name}" uploaded.`);
      setSelectedFile(null);
      router.push(`/admin/ai-import/process?documentId=${doc.id}`);
    } catch (error: any) {
      toast.error(error?.data?.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  }, [selectedFile, importConfig, router]);

  const handleProcess = async (id: number) => {
    try { await api.aiImport.process(id); toast.success("Processing started"); fetchDocuments(); }
    catch { toast.error("Failed to start processing"); }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this document?")) return;
    try { await api.aiImport.delete(id); toast.success("Deleted"); fetchDocuments(); }
    catch { toast.error("Failed to delete"); }
  };

  const columns: Column<SourceDocument>[] = [
    {
      key: "original_name",
      header: "Document",
      render: (doc) => (
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <FileText className="h-4 w-4 text-primary" />
          </div>
          <div>
            <p className="font-medium text-sm text-slate-900 truncate max-w-[200px]">{doc.original_name}</p>
            <p className="text-xs text-slate-400">{doc.size_formatted}</p>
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
          <Badge variant={cfg.variant as any} className="gap-1.5 text-[11px]">
            <Icon className={`h-3 w-3 ${doc.status === "processing" || doc.status === "extracting" ? "animate-spin" : ""}`} />
            {cfg.label}
          </Badge>
        );
      },
    },
    {
      key: "questions_found",
      header: "Questions",
      render: (doc) => <span className="text-sm font-medium text-slate-900">{doc.questions_found || 0}</span>,
    },
    {
      key: "created_at",
      header: "Uploaded",
      render: (doc) => (
        <span className="text-sm text-slate-500">
          {new Date(doc.created_at).toLocaleDateString()}
        </span>
      ),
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
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleProcess(doc.id)} title="Process">
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          )}
          <Button variant="ghost" size="icon" className="h-7 w-7 text-red-500" onClick={() => handleDelete(doc.id)} title="Delete">
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-purple-500 to-violet-600 flex items-center justify-center shadow-sm">
              <Brain className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">AI Question Import</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Automatically extract or generate exam questions from PDF, DOCX, DOC, and TXT files.
              </p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={view === "dashboard" ? "default" : "outline"}
            size="sm"
            onClick={() => setView("dashboard")}
            className="h-8 text-xs"
          >
            <Upload className="h-3.5 w-3.5 mr-1.5" />
            Upload
          </Button>
          <Button
            variant={view === "list" ? "default" : "outline"}
            size="sm"
            onClick={() => setView("list")}
            className="h-8 text-xs"
          >
            <History className="h-3.5 w-3.5 mr-1.5" />
            Documents
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push("/admin/ai-import/settings")}
            className="h-8 text-xs"
          >
            <Settings className="h-3.5 w-3.5 mr-1.5" />
            Settings
          </Button>
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3"
      >
        <StatsCard icon={FileText} value="24" label="Documents Imported" trend={{ value: 12, positive: true }} description="Last 30 days" gradient="from-blue-500 to-indigo-500" />
        <StatsCard icon={FileQuestion} value="1,847" label="Questions Imported" trend={{ value: 8, positive: true }} description="Successfully imported" gradient="from-emerald-500 to-teal-500" />
        <StatsCard icon={Sparkles} value="523" label="Questions Generated" trend={{ value: 24, positive: true }} description="AI-generated" gradient="from-purple-500 to-violet-500" />
        <StatsCard icon={AlertTriangle} value="12" label="Failed Imports" trend={{ value: 5, positive: false }} description="Requires attention" gradient="from-red-500 to-rose-500" />
        <StatsCard icon={Clock} value="3" label="Processing Queue" description="Awaiting processing" gradient="from-amber-500 to-orange-500" />
        <StatsCard icon={Timer} value="12.4s" label="Average AI Time" description="Per chunk" gradient="from-cyan-500 to-blue-500" />
      </motion.div>

      <AnimatePresence mode="wait">
        {view === "dashboard" ? (
          <motion.div
            key="dashboard"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="grid grid-cols-1 lg:grid-cols-5 gap-6"
          >
            <div className="lg:col-span-3 space-y-6">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 mb-3">Upload Document</h3>
                <UploadDropzone onUpload={handleUpload} uploading={uploading} />
              </div>

              {selectedFile && (
                <FileInfoCard file={selectedFile} onRemove={() => setSelectedFile(null)} />
              )}
            </div>

            <div className="lg:col-span-2 space-y-6">
              <ImportConfigPanel
                config={importConfig}
                onChange={setImportConfig}
                onStart={handleStartProcessing}
                disabled={!selectedFile || uploading}
              />
              <Button
                onClick={handleStartProcessing}
                disabled={!selectedFile || uploading}
                className="w-full h-10 text-sm font-medium"
                size="lg"
              >
                {uploading ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Uploading...</>
                ) : (
                  <><Sparkles className="h-4 w-4 mr-2" /> Start Processing</>
                )}
              </Button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="list"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <Card className="border-0 bg-white shadow-lg shadow-slate-200/50">
              <div className="p-0">
                <AdminDataTable
                  title="Documents"
                  columns={columns}
                  data={documents}
                  loading={loading}
                  searchPlaceholder="Search documents..."
                  onSearch={(value) => setSearch(value)}
                  searchValue={search}
                  pagination={{
                    page: pagination.page,
                    limit: pagination.perPage,
                    total: pagination.total,
                    totalPages: pagination.totalPages,
                  }}
                  onPageChange={fetchDocuments}
                  emptyMessage="No documents uploaded yet. Switch to Upload to get started."
                />
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
