"use client";

import React, { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import {
  aiImportApi,
  type SourceDocument,
  type DocumentChunk,
  type ImportPreview,
} from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  ArrowLeft,
  RefreshCw,
  CheckCircle,
  XCircle,
  Clock,
  Loader2,
  FileText,
  AlertTriangle,
  Download,
  Eye,
  Database,
  Upload,
} from "lucide-react";

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  uploaded: { label: "Uploaded", color: "bg-gray-100 text-gray-700" },
  extracting: { label: "Extracting...", color: "bg-blue-100 text-blue-700" },
  extracted: { label: "Extracted", color: "bg-blue-100 text-blue-700" },
  processing: { label: "Processing...", color: "bg-yellow-100 text-yellow-700" },
  processed: { label: "Ready to Import", color: "bg-green-100 text-green-700" },
  importing: { label: "Importing...", color: "bg-purple-100 text-purple-700" },
  imported: { label: "Imported", color: "bg-green-100 text-green-700" },
  failed: { label: "Failed", color: "bg-red-100 text-red-700" },
};

export default function AIImportDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const [document, setDocument] = useState<SourceDocument | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [activeTab, setActiveTab] = useState<"details" | "preview">("details");

  useEffect(() => {
    loadDocument();
  }, [resolvedParams.id]);

  const loadDocument = async () => {
    setLoading(true);
    try {
      const data = await aiImportApi.getById(Number(resolvedParams.id));
      setDocument(data);
    } catch {
      toast.error("Failed to load document");
      router.push("/admin/ai-import");
    } finally {
      setLoading(false);
    }
  };

  const handleProcess = async () => {
    setProcessing(true);
    try {
      await aiImportApi.process(Number(resolvedParams.id));
      toast.success("Processing started");
      loadDocument();
    } catch {
      toast.error("Failed to start processing");
    } finally {
      setProcessing(false);
    }
  };

  const handlePreview = async () => {
    setPreviewLoading(true);
    try {
      const data = await aiImportApi.preview(Number(resolvedParams.id));
      setPreview(data);
      setActiveTab("preview");
    } catch {
      toast.error("Failed to generate preview");
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleImport = async () => {
    if (!confirm("Import all validated questions into the question bank?")) return;
    setImporting(true);
    try {
      const result = await aiImportApi.import(Number(resolvedParams.id));
      toast.success(`Imported ${result.imported} questions!`);
      loadDocument();
    } catch (err: any) {
      toast.error(err?.data?.message || "Import failed");
    } finally {
      setImporting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!document) return null;

  const statusInfo = STATUS_MAP[document.status] || STATUS_MAP.uploaded;
  const isProcessing = ["extracting", "processing", "importing"].includes(document.status);
  const canProcess = ["uploaded", "failed"].includes(document.status);
  const canImport = ["processed", "failed"].includes(document.status) && document.questions_found > 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.push("/admin/ai-import")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-xl font-bold truncate max-w-[400px]">{document.original_name}</h1>
            <p className="text-sm text-muted-foreground">
              Uploaded {new Date(document.created_at).toLocaleString()}
            </p>
          </div>
          <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${statusInfo.color}`}>
            {statusInfo.label}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {canProcess && (
            <Button onClick={handleProcess} disabled={processing} variant="outline" size="sm">
              {processing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
              Process
            </Button>
          )}
          {isProcessing && (
            <Button disabled variant="outline" size="sm">
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Processing...
            </Button>
          )}
          {(document.status === "processed" || document.status === "extracted") && (
            <Button onClick={handlePreview} disabled={previewLoading} variant="outline" size="sm">
              {previewLoading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Eye className="h-4 w-4 mr-2" />}
              Preview
            </Button>
          )}
          {canImport && (
            <Button onClick={handleImport} disabled={importing} size="sm">
              {importing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Database className="h-4 w-4 mr-2" />}
              Import to Question Bank
            </Button>
          )}
        </div>
      </div>

      {document.status === "failed" && document.errors && document.errors.length > 0 && (
        <Card className="border-destructive">
          <CardContent className="p-4">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-destructive">Processing Errors</p>
                {document.errors.map((err, i) => (
                  <p key={i} className="text-sm text-muted-foreground mt-1">{err}</p>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold">{document.total_pages || 0}</p>
            <p className="text-xs text-muted-foreground">Pages</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold">{document.total_chunks || 0}</p>
            <p className="text-xs text-muted-foreground">Chunks</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-green-600">{document.questions_found || 0}</p>
            <p className="text-xs text-muted-foreground">Questions Found</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-blue-600">{document.questions_imported || 0}</p>
            <p className="text-xs text-muted-foreground">Imported</p>
          </CardContent>
        </Card>
      </div>

      {isProcessing && (
        <Card>
          <CardContent className="p-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Processing chunks...</span>
                <span className="font-medium">
                  {document.chunks?.filter((c) => c.status === "completed").length || 0} / {document.total_chunks || 0}
                </span>
              </div>
              <div className="w-full bg-secondary rounded-full h-2">
                <div
                  className="bg-primary h-2 rounded-full transition-all duration-500"
                  style={{
                    width: `${document.progress || 0}%`,
                  }}
                />
              </div>
              <p className="text-xs text-muted-foreground text-right">{document.progress || 0}% complete</p>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex gap-2 border-b pb-2">
        <Button
          variant={activeTab === "details" ? "default" : "ghost"}
          size="sm"
          onClick={() => setActiveTab("details")}
        >
          Chunks
        </Button>
        <Button
          variant={activeTab === "preview" ? "default" : "ghost"}
          size="sm"
          onClick={handlePreview}
          disabled={previewLoading || document.status === "uploaded"}
        >
          {previewLoading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Eye className="h-4 w-4 mr-2" />}
          Preview Questions
        </Button>
      </div>

      {activeTab === "details" && document.chunks && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Document Chunks</CardTitle>
          </CardHeader>
          <CardContent>
            {document.chunks.length === 0 ? (
              <p className="text-muted-foreground text-sm">No chunks generated yet.</p>
            ) : (
              <div className="space-y-2 max-h-[400px] overflow-y-auto">
                {document.chunks.map((chunk) => (
                  <div key={chunk.id} className="border rounded-lg p-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-mono text-muted-foreground w-8">#{chunk.chunk_number}</span>
                      <div>
                        <p className="text-sm truncate max-w-[400px]">
                          {chunk.text.substring(0, 120)}...
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Pages {chunk.start_page || "?"}–{chunk.end_page || "?"} • {chunk.questions_generated || 0} questions
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant={
                        chunk.status === "completed"
                          ? "default"
                          : chunk.status === "failed"
                          ? "destructive"
                          : "secondary"
                      }
                      className="text-xs"
                    >
                      {chunk.status === "completed" && <CheckCircle className="h-3 w-3 mr-1" />}
                      {chunk.status === "failed" && <XCircle className="h-3 w-3 mr-1" />}
                      {chunk.status === "processing" && <Loader2 className="h-3 w-3 mr-1 animate-spin" />}
                      {chunk.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === "preview" && preview && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center justify-between">
              <span>Preview — {preview.summary.total} questions</span>
              <div className="flex gap-2 text-xs font-normal">
                <Badge variant="default">{preview.summary.valid} valid</Badge>
                <Badge variant="destructive">{preview.summary.duplicates} duplicates</Badge>
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {preview.questions.length === 0 ? (
              <p className="text-muted-foreground text-sm">No questions extracted.</p>
            ) : (
              <div className="space-y-3 max-h-[500px] overflow-y-auto">
                {preview.questions.map((q: any, i: number) => (
                  <div key={i} className="border rounded-lg p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <p className="text-sm font-medium">
                          {i + 1}. {q.question_text?.substring(0, 200)}
                        </p>
                        {q.options && q.options.length > 0 && (
                          <div className="mt-2 grid grid-cols-2 gap-1">
                            {q.options.map((opt: any, j: number) => (
                              <p key={j} className={`text-xs ${opt.is_correct ? "text-green-600 font-medium" : "text-muted-foreground"}`}>
                                {opt.label || String.fromCharCode(65 + j)}. {opt.option_text?.substring(0, 80)}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="flex gap-1 shrink-0">
                        {q.is_duplicate && (
                          <Badge variant="destructive" className="text-xs">Duplicate</Badge>
                        )}
                        <Badge variant="outline" className="text-xs">
                          {q.question_type || "MCQ"}
                        </Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
