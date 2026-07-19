"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  PartyPopper,
} from "lucide-react";
import { ImportSummary } from "@/components/ai/import";
import type { ImportSummaryData } from "@/components/ai/import/types";

export default function AIImportSummaryPage() {
  const router = useRouter();
  const [importing, setImporting] = useState(false);
  const [imported, setImported] = useState(false);
  const [summary, setSummary] = useState<ImportSummaryData | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const importedCount = Number(params.get("imported")) || 0;
    setSummary({
      questions_found: 15,
      questions_imported: importedCount,
      duplicates: 2,
      failed: 0,
      warnings: 3,
      processing_time: 47,
      chunks: 12,
      pages: 24,
      ai_cost: 0.0247,
      chapters_distribution: [
        { name: "Chapter 1", count: 4 },
        { name: "Chapter 2", count: 3 },
        { name: "Chapter 3", count: 5 },
        { name: "Chapter 4", count: 3 },
      ],
      difficulty_distribution: [
        { name: "Easy", count: 5 },
        { name: "Medium", count: 6 },
        { name: "Hard", count: 3 },
        { name: "Expert", count: 1 },
      ],
      question_types: [
        { name: "Multiple Choice", count: 10 },
        { name: "True/False", count: 3 },
        { name: "Short Answer", count: 2 },
      ],
      bloom_levels: [
        { name: "Remember", count: 3 },
        { name: "Understand", count: 5 },
        { name: "Apply", count: 4 },
        { name: "Analyze", count: 2 },
        { name: "Evaluate", count: 1 },
      ],
    });
  }, []);

  const handleConfirm = async () => {
    setImporting(true);
    try {
      await new Promise((r) => setTimeout(r, 2500));
      setImported(true);
      toast.success("Questions imported successfully!");
    } catch {
      toast.error("Import failed. Please try again.");
    } finally {
      setImporting(false);
    }
  };

  const handleCancel = () => {
    router.back();
  };

  if (!summary) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (imported) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-6 max-w-md">
          <div className="flex justify-center">
            <div className="h-20 w-20 rounded-full bg-emerald-100 flex items-center justify-center">
              <CheckCircle2 className="h-10 w-10 text-emerald-600" />
            </div>
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Import Complete!</h1>
            <p className="text-sm text-slate-500 mt-2">
              Successfully imported {summary.questions_imported} questions into the question bank.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="p-3 rounded-xl bg-slate-50">
              <p className="text-lg font-bold text-slate-900">{summary.questions_imported}</p>
              <p className="text-[10px] text-slate-500">Imported</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50">
              <p className="text-lg font-bold text-slate-900">{summary.duplicates}</p>
              <p className="text-[10px] text-slate-500">Duplicates</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50">
              <p className="text-lg font-bold text-slate-900">{summary.processing_time}s</p>
              <p className="text-[10px] text-slate-500">Time</p>
            </div>
          </div>
          <div className="flex items-center justify-center gap-3">
            <Button variant="outline" onClick={() => router.push("/admin/ai-import")}>
              Back to Dashboard
            </Button>
            <Button onClick={() => router.push("/admin/questions")}>
              <PartyPopper className="h-4 w-4 mr-2" /> View Questions
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => router.back()}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-lg font-bold text-slate-900">Import Summary</h1>
          <p className="text-xs text-slate-500">Review the final import details before saving to the question bank.</p>
        </div>
      </div>

      <ImportSummary
        summary={summary}
        onConfirm={handleConfirm}
        onCancel={handleCancel}
        importing={importing}
      />
    </div>
  );
}
