"use client";

import React, { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import api, { type SourceDocument, type AIImportDocument } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  ArrowLeft,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Loader2,
  FileText,
  AlertTriangle,
  Eye,
  Database,
  Clock,
  FileQuestion,
  Sparkles,
  Layers,
  ScrollText,
  Activity,
  Terminal,
  ClipboardCheck,
} from "lucide-react";

const STATUS_MAP: Record<string, { label: string; variant: string; }> = {
  uploaded: { label: "Uploaded", variant: "outline" },
  extracting: { label: "Extracting...", variant: "secondary" },
  extracted: { label: "Extracted", variant: "secondary" },
  processing: { label: "Processing...", variant: "secondary" },
  processed: { label: "Ready to Import", variant: "default" },
  importing: { label: "Importing...", variant: "secondary" },
  imported: { label: "Imported", variant: "default" },
  failed: { label: "Failed", variant: "destructive" },
};

const TABS = [
  { id: "overview", label: "Overview", icon: ScrollText },
  { id: "questions", label: "Questions", icon: FileQuestion },
  { id: "visualizations", label: "Visualizations", icon: Sparkles },
  { id: "chunks", label: "Chunks", icon: Layers },
  { id: "logs", label: "Logs", icon: Activity },
  { id: "errors", label: "Errors", icon: AlertTriangle },
  { id: "responses", label: "AI Responses", icon: Terminal },
];

export default function AIImportDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const [isMounted, setIsMounted] = useState(false);
  const [document, setDocument] = useState<SourceDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [visualizing, setVisualizing] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Hooks must run unconditionally on every render — this effect previously sat
  // below the `!isMounted` early return, making the hook count vary between
  // renders (React error 300) and tripping react-hooks/rules-of-hooks.
  useEffect(() => {
    loadDocument();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedParams.id]);

  if (!isMounted) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const loadDocument = async () => {
    setLoading(true);
    try {
      const data = await api.aiImport.getById(Number(resolvedParams.id));
      setDocument(data);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load document");
      router.push("/admin/ai-import");
    } finally {
      setLoading(false);
    }
  };

  const handleProcess = async () => {
    setProcessing(true);
    try {
      await api.aiImport.process(Number(resolvedParams.id));
      toast.success("Processing started");
      loadDocument();
    } catch { toast.error("Failed to start processing"); }
    finally { setProcessing(false); }
  };

  const handleImport = async () => {
    setImporting(true);
    try {
      const result = await api.aiImport.import(Number(resolvedParams.id));
      toast.success(`Imported ${result.imported} questions!`);
      loadDocument();
    } catch (err: any) { toast.error(err?.data?.message || "Import failed"); }
    finally { setImporting(false); }
  };

  const handleVisualizeAll = async () => {
    setVisualizing(true);
    try {
      await api.visualization.generateForImport(Number(resolvedParams.id));
      toast.success("Visualization generation queued for imported questions");
    } catch {
      toast.error("Failed to queue visualizations");
    } finally {
      setVisualizing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!document) return null;

  const statusInfo = STATUS_MAP[document.status] || STATUS_MAP.uploaded;
  const isProcessing = ["extracting", "processing", "importing"].includes(document.status);
  const canProcess = ["uploaded", "failed"].includes(document.status);
  const canImport = ["processed", "failed"].includes(document.status) && (document.questions_found || 0) > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.push("/admin/ai-import")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900 truncate max-w-[300px] sm:max-w-[400px]">
                {document.original_name}
              </h1>
              <Badge variant={statusInfo.variant as any} className="text-[11px]">
                {statusInfo.label}
              </Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Uploaded {new Date(document.created_at).toLocaleString()}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {canProcess && (
            <Button onClick={handleProcess} disabled={processing} variant="outline" size="sm" className="h-8 text-xs">
              {processing ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5 mr-1.5" />}
              Process
            </Button>
          )}
          {isProcessing && (
            <Button disabled variant="outline" size="sm" className="h-8 text-xs">
              <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> Processing...
            </Button>
          )}
          {(document.status === "processed" || document.status === "extracted") && (
            <>
              <Button onClick={() => router.push(`/admin/ai-import/review?documentId=${document.id}`)} variant="outline" size="sm" className="h-8 text-xs">
                <ClipboardCheck className="h-3.5 w-3.5 mr-1.5" /> Review questions
              </Button>
              <Button onClick={() => router.push(`/admin/ai-import/preview?documentId=${document.id}`)} variant="outline" size="sm" className="h-8 text-xs">
                <Eye className="h-3.5 w-3.5 mr-1.5" /> Preview
              </Button>
            </>
          )}
          {canImport && (
            <Button onClick={handleImport} disabled={importing} size="sm" className="h-8 text-xs">
              {importing ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Database className="h-3.5 w-3.5 mr-1.5" />}
              Import
            </Button>
          )}
          {document.status === "imported" && (
            <Button onClick={handleVisualizeAll} disabled={visualizing} variant="outline" size="sm" className="h-8 text-xs">
              {visualizing ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 mr-1.5" />}
              Generate Visualizations
            </Button>
          )}
        </div>
      </div>

      {document.status === "failed" && document.errors && document.errors.length > 0 && (
        <Card className="border border-red-200 bg-red-50">
          <CardContent className="p-4">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-red-700">Processing Errors</p>
                {document.errors.map((err, i) => (
                  <p key={i} className="text-xs text-red-600 mt-1">{err}</p>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="border-0 bg-white shadow-sm">
          <CardContent className="p-4 text-center">
            <FileText className="h-5 w-5 text-slate-400 mx-auto mb-1" />
            <p className="text-xl font-bold text-slate-900">{document.total_pages || 0}</p>
            <p className="text-[10px] text-slate-500">Pages</p>
          </CardContent>
        </Card>
        <Card className="border-0 bg-white shadow-sm">
          <CardContent className="p-4 text-center">
            <Layers className="h-5 w-5 text-slate-400 mx-auto mb-1" />
            <p className="text-xl font-bold text-slate-900">{document.total_chunks || 0}</p>
            <p className="text-[10px] text-slate-500">Chunks</p>
          </CardContent>
        </Card>
        <Card className="border-0 bg-white shadow-sm">
          <CardContent className="p-4 text-center">
            <FileQuestion className="h-5 w-5 text-primary mx-auto mb-1" />
            <p className="text-xl font-bold text-primary">{document.questions_found || 0}</p>
            <p className="text-[10px] text-slate-500">Found</p>
          </CardContent>
        </Card>
        <Card className="border-0 bg-white shadow-sm">
          <CardContent className="p-4 text-center">
            <Database className="h-5 w-5 text-emerald-500 mx-auto mb-1" />
            <p className="text-xl font-bold text-emerald-600">{document.questions_imported || 0}</p>
            <p className="text-[10px] text-slate-500">Imported</p>
          </CardContent>
        </Card>
      </div>

      {isProcessing && (
        <Card className="border-0 bg-white shadow-lg shadow-slate-200/50">
          <CardContent className="p-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Processing chunks...</span>
                <span className="font-medium text-slate-900">
                  {document.chunks?.filter((c) => c.status === "completed").length || 0} / {document.total_chunks || 0}
                </span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-primary to-violet-500 h-2.5 rounded-full transition-all duration-700 ease-out"
                  style={{ width: `${document.progress || 0}%` }}
                />
              </div>
              <p className="text-xs text-slate-400 text-right">{document.progress || 0}% complete</p>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex gap-1 border-b border-slate-100 pb-1 overflow-x-auto">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <Button
              key={tab.id}
              variant={activeTab === tab.id ? "default" : "ghost"}
              size="sm"
              onClick={() => setActiveTab(tab.id)}
              className="h-9 text-xs shrink-0"
            >
              <Icon className="h-3.5 w-3.5 mr-1.5" />
              {tab.label}
            </Button>
          );
        })}
      </div>

      {activeTab === "overview" && (
        <Card className="border-0 bg-white shadow-lg shadow-slate-200/50">
          <CardContent className="p-5 space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: "Filename", value: document.original_name },
                { label: "Status", value: statusInfo.label, badge: true },
                { label: "Total Pages", value: document.total_pages || 0 },
                { label: "Total Chunks", value: document.total_chunks || 0 },
                { label: "Questions Found", value: document.questions_found || 0 },
                { label: "Imported", value: document.questions_imported || 0 },
                { label: "Created", value: new Date(document.created_at).toLocaleDateString() },
                { label: "Updated", value: new Date(document.updated_at).toLocaleDateString() },
              ].map(({ label, value, badge }) => (
                <div key={label} className="p-3 rounded-xl bg-slate-50">
                  <p className="text-[10px] text-slate-400 mb-1">{label}</p>
                  {badge ? (
                    <Badge variant={statusInfo.variant as any} className="text-[11px]">{value}</Badge>
                  ) : (
                    <p className="text-sm font-medium text-slate-900">{value}</p>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === "chunks" && (
        <Card className="border-0 bg-white shadow-lg shadow-slate-200/50">
          <CardHeader>
            <CardTitle className="text-base">Document Chunks</CardTitle>
          </CardHeader>
          <CardContent>
            {(!document.chunks || document.chunks.length === 0) ? (
              <p className="text-sm text-slate-400 text-center py-8">No chunks generated yet.</p>
            ) : (
              <div className="space-y-2 max-h-[500px] overflow-y-auto">
                {document.chunks.map((chunk) => (
                  <div key={chunk.id} className="border border-slate-100 rounded-xl p-4 flex items-center justify-between hover:border-slate-200 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "h-8 w-8 rounded-lg flex items-center justify-center text-xs font-bold",
                        chunk.status === "completed" ? "bg-emerald-100 text-emerald-700" :
                        chunk.status === "failed" ? "bg-red-100 text-red-700" :
                        "bg-slate-100 text-slate-500"
                      )}>
                        #{chunk.chunk_number}
                      </div>
                      <div>
                        <p className="text-sm text-slate-700 truncate max-w-[300px] sm:max-w-[500px]">
                          {chunk.text?.substring(0, 120)}...
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Pages {chunk.start_page || "?"} &ndash; {chunk.end_page || "?"} &bull; {chunk.questions_generated || 0} questions
                        </p>
                      </div>
                    </div>
                    <Badge variant={
                      chunk.status === "completed" ? "default" :
                      chunk.status === "failed" ? "destructive" : "secondary"
                    } className="text-[11px] gap-1 shrink-0">
                      {chunk.status === "completed" && <CheckCircle2 className="h-3 w-3" />}
                      {chunk.status === "failed" && <XCircle className="h-3 w-3" />}
                      {chunk.status === "processing" && <Loader2 className="h-3 w-3 animate-spin" />}
                      {chunk.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === "visualizations" && (
        <div className="space-y-4">
          <Card className="border-0 bg-white shadow-lg shadow-slate-200/50">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                Educational Visualizations
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-slate-500 mb-4">
                Visualizations help students understand concepts through diagrams, flowcharts, comparison tables, and more.
                Click "Generate Visualizations" above to create visualizations for all imported questions automatically.
              </p>
              {document.status === "imported" ? (
                <div className="flex flex-col items-center gap-3 py-8">
                  <Sparkles className="h-12 w-12 text-primary/20" />
                  <p className="text-sm text-slate-500 text-center">
                    Visualizations are generated automatically when questions are imported.
                    <br />
                    Use the "Generate Visualizations" button to create them for this batch.
                  </p>
                  <Button onClick={handleVisualizeAll} disabled={visualizing} size="sm" className="h-8 text-xs">
                    {visualizing ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 mr-1.5" />}
                    Generate Visualizations
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3 py-8">
                  <Sparkles className="h-12 w-12 text-slate-200" />
                  <p className="text-sm text-slate-400 text-center">
                    Import questions first to generate visualizations.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab !== "overview" && activeTab !== "chunks" && activeTab !== "visualizations" && (
        <Card className="border-0 bg-white shadow-lg shadow-slate-200/50">
          <CardContent className="p-10 text-center">
            <div className="flex justify-center mb-3">
              <Terminal className="h-10 w-10 text-slate-300" />
            </div>
            <p className="text-sm font-medium text-slate-600">No data available</p>
            <p className="text-xs text-slate-400 mt-1">
              {activeTab === "questions" && "Process the document to extract questions."}
              {activeTab === "logs" && "Processing logs will appear here."}
              {activeTab === "errors" && "Any processing errors will be shown here."}
              {activeTab === "responses" && "AI response data will be displayed here."}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
