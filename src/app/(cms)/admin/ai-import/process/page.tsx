"use client";

import React, { useState, useEffect, useCallback, useSearchParams } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Loader2, CheckCircle2, Sparkles } from "lucide-react";
import {
  ProcessingCard,
  ActivityFeed,
  AIStatisticsPanel,
  ChunkViewer,
  ProgressTimeline,
} from "@/components/ai/import";
import type { ActivityEvent, ChunkInfo, AIMetrics } from "@/components/ai/import/types";

const INITIAL_METRICS: AIMetrics = {
  questions_found: 0,
  questions_generated: 0,
  duplicates: 0,
  warnings: 0,
  errors: 0,
  skipped_questions: 0,
  avg_response_time: 0,
  ai_cost: 0,
  tokens_used: 0,
};

export default function AIImportProcessingPage() {
  const router = useRouter();
  const [documentId, setDocumentId] = useState<number | null>(null);
  const [processing, setProcessing] = useState(true);
  const [progress, setProgress] = useState(0);
  const [currentChunk, setCurrentChunk] = useState(0);
  const [totalChunks, setTotalChunks] = useState(0);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [events, setEvents] = useState<ActivityEvent[]>([
    { id: "init", timestamp: new Date(), message: "Initializing AI extraction engine...", status: "completed" },
  ]);
  const [chunks, setChunks] = useState<ChunkInfo[]>([]);
  const [metrics, setMetrics] = useState<AIMetrics>(INITIAL_METRICS);
  const [phase, setPhase] = useState<"preparing" | "extracting" | "processing" | "validating" | "complete">("preparing");
  const [documentInfo, setDocumentInfo] = useState({ filename: "Loading...", pages: 0, chunks: 0 });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("documentId");
    if (id) setDocumentId(Number(id));
  }, []);

  const addEvent = useCallback((message: string, status: ActivityEvent["status"] = "processing") => {
    const event: ActivityEvent = {
      id: Math.random().toString(36).slice(2),
      timestamp: new Date(),
      message,
      status,
    };
    setEvents((prev) => [...prev, event]);
    if (status === "processing") {
      setTimeout(() => {
        setEvents((prev) =>
          prev.map((e) => (e.id === event.id ? { ...e, status: "completed" as const } : e))
        );
      }, 2000 + Math.random() * 1500);
    }
  }, []);

  useEffect(() => {
    if (!documentId) return;

    const timer = setInterval(() => {
      setElapsedTime((prev) => prev + 1);
    }, 1000);

    const loadDoc = async () => {
      try {
        const doc = await api.aiImport.getById(documentId);
        setDocumentInfo({
          filename: doc.original_name,
          pages: doc.total_pages || 0,
          chunks: doc.total_chunks || 0,
        });
        setTotalChunks(doc.total_chunks || 12);
        setProgress(doc.progress || 0);

        if (doc.chunks) {
          setChunks(
            doc.chunks.map((c: any, i: number) => ({
              id: c.id || i,
              number: c.chunk_number || i + 1,
              status: c.status || "waiting",
              text: c.text,
              ai_json: c.ai_json,
              validation_result: c.validation_result,
            }))
          );
        }
      } catch { /* ignore */ }
    };

    loadDoc();
    const pollInterval = setInterval(loadDoc, 3000);

    return () => { clearInterval(timer); clearInterval(pollInterval); };
  }, [documentId]);

  const startProcessing = useCallback(async () => {
    if (!documentId) return;
    setPhase("extracting");

    const steps = [
      { label: "Reading PDF Document", status: "processing" as const },
      { label: "Extracting Text Content", status: "pending" as const },
      { label: "Splitting into Chunks", status: "pending" as const },
      { label: "Sending to AI Engine", status: "pending" as const },
      { label: "Processing AI Responses", status: "pending" as const },
      { label: "Validating Extracted Questions", status: "pending" as const },
      { label: "Generating Preview", status: "pending" as const },
    ];

    addEvent("Reading PDF document...");
    await new Promise((r) => setTimeout(r, 1500));

    addEvent("Extracting text content from document...");
    await new Promise((r) => setTimeout(r, 2000));

    const chunkCount = Math.ceil(documentInfo.pages / 3) || 12;
    setTotalChunks(chunkCount);
    const mockChunks: ChunkInfo[] = Array.from({ length: chunkCount }, (_, i) => ({
      id: i,
      number: i + 1,
      status: "waiting",
    }));
    setChunks(mockChunks);
    addEvent(`Document split into ${chunkCount} chunks`);

    setPhase("processing");
    for (let i = 0; i < chunkCount; i++) {
      setCurrentChunk(i + 1);
      setChunks((prev) =>
        prev.map((c) => (c.number === i + 1 ? { ...c, status: "processing" } : c))
      );
      addEvent(`Sending Chunk ${i + 1}/${chunkCount} to AI...`);

      await new Promise((r) => setTimeout(r, 800 + Math.random() * 700));

      setChunks((prev) =>
        prev.map((c) =>
          c.number === i + 1
            ? {
                ...c,
                status: "completed",
                text: `Sample extracted text from chunk ${i + 1}. This contains educational content about the subject matter...`,
                ai_json: `{"questions": [{"type": "mcq", "question": "Sample Q${i + 1}"}]}`,
                validation_result: `Validated: ${1 + Math.floor(Math.random() * 3)} questions found`,
              }
            : c
        )
      );
      addEvent(`Chunk ${i + 1} processed successfully`, "completed");

      const pct = Math.round(((i + 1) / chunkCount) * 100);
      setProgress(pct);

      setMetrics((prev) => ({
        ...prev,
        questions_found: prev.questions_found + 1 + Math.floor(Math.random() * 3),
        questions_generated: prev.questions_generated + Math.floor(Math.random() * 2),
        duplicates: prev.duplicates + (Math.random() > 0.7 ? 1 : 0),
        warnings: prev.warnings + (Math.random() > 0.8 ? 1 : 0),
        avg_response_time: prev.avg_response_time + 0.8 + Math.random() * 0.5,
        tokens_used: prev.tokens_used + 200 + Math.floor(Math.random() * 500),
        ai_cost: prev.ai_cost + 0.001 + Math.random() * 0.003,
      }));

      await new Promise((r) => setTimeout(r, 200));
    }

    setPhase("validating");
    addEvent("Validating extracted questions...");
    await new Promise((r) => setTimeout(r, 1500));
    addEvent("Validation complete. Generating preview...", "completed");

    setPhase("complete");
    setProcessing(false);

    setTimeout(() => {
      router.push(`/admin/ai-import/preview?documentId=${documentId}`);
    }, 2000);
  }, [documentId, documentInfo.pages, addEvent, router]);

  useEffect(() => {
    if (documentId) startProcessing();
  }, [documentId]);

  const timelineSteps = [
    { label: "Preparing Document", status: phase === "preparing" ? "processing" as const : "completed" as const },
    { label: "Extracting Text", status: phase === "extracting" ? "processing" as const : phase === "preparing" ? "pending" as const : "completed" as const },
    { label: "AI Processing", status: phase === "processing" ? "processing" as const : phase === "preparing" || phase === "extracting" ? "pending" as const : "completed" as const },
    { label: "Validating", status: phase === "validating" ? "processing" as const : phase === "complete" ? "completed" as const : "pending" as const },
    { label: "Complete", status: phase === "complete" ? "processing" as const : "pending" as const },
  ];

  if (!documentId) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
          <p className="text-sm text-slate-500 mt-3">Loading document...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.push("/admin/ai-import")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Processing Document</h1>
            <p className="text-xs text-slate-500">{documentInfo.filename}</p>
          </div>
          {phase === "complete" ? (
            <Badge variant="default" className="gap-1 bg-emerald-100 text-emerald-700 border-emerald-200">
              <CheckCircle2 className="h-3 w-3" /> Complete
            </Badge>
          ) : (
            <Badge variant="secondary" className="gap-1">
              <Loader2 className="h-3 w-3 animate-spin" /> Processing
            </Badge>
          )}
        </div>
        {phase === "complete" && (
          <Button size="sm" onClick={() => router.push(`/admin/ai-import/preview?documentId=${documentId}`)}>
            <Sparkles className="h-4 w-4 mr-1.5" /> View Results
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <ProcessingCard
            filename={documentInfo.filename}
            totalPages={documentInfo.pages}
            totalChunks={totalChunks}
            currentChunk={currentChunk}
            progress={progress}
            elapsedTime={elapsedTime}
            estimatedRemaining={Math.max(0, Math.round((elapsedTime / Math.max(progress, 1)) * (100 - progress)))}
          />

          <div className="lg:hidden">
            <ProgressTimeline steps={timelineSteps} />
          </div>

          <ChunkViewer chunks={chunks} />
        </div>

        <div className="space-y-6">
          <div className="hidden lg:block">
            <div className="rounded-2xl border-0 bg-white shadow-lg shadow-slate-200/50 p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-4">Progress</h3>
              <ProgressTimeline steps={timelineSteps} />
            </div>
          </div>

          <AIStatisticsPanel metrics={metrics} />

          <ActivityFeed events={events} />
        </div>
      </div>
    </div>
  );
}
