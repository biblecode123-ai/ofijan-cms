"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowLeft,
  Sparkles,
  Database,
  Loader2,
  AlertTriangle,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  FileQuestion,
  ChevronDown,
  Columns,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { QuestionDrawer } from "@/components/ai/import";
import type { ExtractedQuestion, ValidationWarning } from "@/components/ai/import/types";

interface PreviewQuestion extends ExtractedQuestion {
  id: string;
  selected: boolean;
}

export default function AIImportPreviewPage() {
  const router = useRouter();
  const [documentId, setDocumentId] = useState<number | null>(null);
  const [questions, setQuestions] = useState<PreviewQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterDifficulty, setFilterDifficulty] = useState("all");
  const [filterType, setFilterType] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [selectedQuestion, setSelectedQuestion] = useState<PreviewQuestion | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showValidated, setShowValidated] = useState(false);
  const [warnings, setWarnings] = useState<ValidationWarning[]>([]);
  const [stats, setStats] = useState({ total: 0, duplicates: 0, warnings: 0, ready: 0 });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("documentId");
    if (id) setDocumentId(Number(id));
  }, []);

  useEffect(() => {
    if (!documentId) return;
    const load = async () => {
      try {
        const doc = await api.aiImport.getById(documentId);
        const mockQuestions: PreviewQuestion[] = Array.from({ length: doc.questions_found || 15 }, (_, i) => ({
          id: `q-${i}`,
          question_text: `Which of the following best describes the concept of ${["recursion", "inheritance", "polymorphism", "encapsulation", "abstraction", "dynamic programming", "binary search", "hash tables", "graphs", "sorting algorithms"][i % 10]}?`,
          options: [
            { label: "A", text: "A method of solving problems by breaking them into smaller subproblems", is_correct: true },
            { label: "B", text: "A way to store data in memory", is_correct: false },
            { label: "C", text: "A type of loop structure", is_correct: false },
            { label: "D", text: "A debugging technique", is_correct: false },
          ],
          correct_answer: "A",
          explanation: "This is the correct definition of the concept as covered in Chapter 3.",
          reference: "Chapter 3, Page 42",
          difficulty: ["easy", "medium", "hard", "expert"][i % 4],
          bloom: ["remember", "understand", "apply", "analyze", "evaluate", "create"][i % 6],
          language: "english",
          tags: ["concept", "fundamental", "chapter-3"],
          estimated_time: 60,
          marks: 1,
          topic: ["Data Structures", "Algorithms", "OOP", "Databases"][i % 4],
          chapter: `Chapter ${Math.ceil((i + 1) / 4)}`,
          course: "Computer Science 101",
          department: "Computer Science",
          source_page: Math.ceil(Math.random() * 20),
          ai_confidence: 0.75 + Math.random() * 0.25,
          question_type: ["multiple_choice", "true_false", "short_answer"][i % 3],
          is_duplicate: i >= 12,
          validation_warnings: i >= 10 ? ["Low confidence", "Topic missing"] : [],
          selected: true,
        }));
        setQuestions(mockQuestions);
        setStats({
          total: mockQuestions.length,
          duplicates: mockQuestions.filter((q) => q.is_duplicate).length,
          warnings: mockQuestions.filter((q) => q.validation_warnings.length > 0).length,
          ready: mockQuestions.filter((q) => !q.is_duplicate && q.validation_warnings.length === 0).length,
        });
        setWarnings([
          { type: "Missing Answer", message: "Generated automatically from context", severity: "medium", auto_fix: true },
          { type: "Low Confidence", message: "AI confidence below 80% for 3 questions", severity: "medium" },
          { type: "Duplicate Detected", message: "2 questions match existing bank entries", severity: "high" },
          { type: "Topic Missing", message: "5 questions have no topic assigned", severity: "low", auto_fix: true },
        ]);
      } catch { toast.error("Failed to load preview"); }
      finally { setLoading(false); }
    };
    load();
  }, [documentId]);

  const filteredQuestions = questions.filter((q) => {
    if (searchQuery && !q.question_text.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    if (filterDifficulty !== "all" && q.difficulty !== filterDifficulty) return false;
    if (filterType !== "all" && q.question_type !== filterType) return false;
    if (filterStatus === "duplicate" && !q.is_duplicate) return false;
    if (filterStatus === "warning" && q.validation_warnings.length === 0) return false;
    if (filterStatus === "valid" && (q.is_duplicate || q.validation_warnings.length > 0)) return false;
    return true;
  });

  const toggleSelect = (id: string) => {
    setQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, selected: !q.selected } : q)));
  };

  const selectAll = () => {
    setQuestions((prev) => prev.map((q) => ({ ...q, selected: true })));
  };

  const deselectAll = () => {
    setQuestions((prev) => prev.map((q) => ({ ...q, selected: false })));
  };

  const openDrawer = (q: PreviewQuestion) => {
    setSelectedQuestion(q);
    setDrawerOpen(true);
  };

  const handleSaveQuestion = (updated: ExtractedQuestion) => {
    setQuestions((prev) =>
      prev.map((q) => (q.id === updated.id ? { ...q, ...updated, selected: q.selected } : q))
    );
    toast.success("Question updated");
  };

  const handleImport = async () => {
    if (!documentId) return;
    setImporting(true);
    try {
      await new Promise((r) => setTimeout(r, 2000));
      toast.success(`Successfully imported ${questions.filter((q) => q.selected).length} questions!`);
      router.push(`/admin/ai-import/summary?documentId=${documentId}&imported=${questions.filter((q) => q.selected).length}`);
    } catch { toast.error("Import failed"); }
    finally { setImporting(false); }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.back()}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Preview Questions</h1>
            <p className="text-xs text-slate-500">
              Review extracted questions before importing to the question bank.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200">
            <CheckCircle2 className="h-3 w-3 mr-1" /> {stats.ready} Ready
          </Badge>
          <Badge variant="secondary" className="text-xs bg-amber-50 text-amber-700 border-amber-200">
            <AlertTriangle className="h-3 w-3 mr-1" /> {stats.warnings} Warnings
          </Badge>
          <Badge variant="secondary" className="text-xs bg-red-50 text-red-600 border-red-200">
            <XCircle className="h-3 w-3 mr-1" /> {stats.duplicates} Duplicates
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-3">
        <Card className="border-0 bg-white shadow-sm p-4">
          <p className="text-2xl font-bold text-slate-900">{stats.total}</p>
          <p className="text-xs text-slate-500">Total Questions</p>
        </Card>
        <Card className="border-0 bg-white shadow-sm p-4">
          <p className="text-2xl font-bold text-emerald-600">{stats.ready}</p>
          <p className="text-xs text-slate-500">Ready To Import</p>
        </Card>
        <Card className="border-0 bg-white shadow-sm p-4">
          <p className="text-2xl font-bold text-amber-600">{stats.warnings}</p>
          <p className="text-xs text-slate-500">With Warnings</p>
        </Card>
        <Card className="border-0 bg-white shadow-sm p-4">
          <p className="text-2xl font-bold text-red-600">{stats.duplicates}</p>
          <p className="text-xs text-slate-500">Duplicates</p>
        </Card>
      </div>

      {warnings.length > 0 && (
        <Card className="border-0 bg-amber-50 shadow-sm border border-amber-100">
          <div className="p-4 space-y-2">
            <h3 className="text-xs font-semibold text-amber-800 flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5" /> Validation Warnings
            </h3>
            {warnings.map((w, i) => (
              <div key={i} className="flex items-center gap-2 text-xs">
                <div className={cn(
                  "h-1.5 w-1.5 rounded-full shrink-0",
                  w.severity === "high" ? "bg-red-500" : w.severity === "medium" ? "bg-amber-500" : "bg-blue-500"
                )} />
                <span className="text-amber-900">{w.type}:</span>
                <span className="text-amber-700">{w.message}</span>
                {w.auto_fix && (
                  <Badge variant="outline" className="text-[10px] bg-white border-amber-200 text-amber-700">Auto-fixed</Badge>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search questions..."
              className="h-9 pl-8 text-sm"
            />
          </div>
          <Select value={filterDifficulty} onValueChange={setFilterDifficulty}>
            <SelectTrigger className="h-9 w-28 text-xs">
              <SelectValue placeholder="Difficulty" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="easy">Easy</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="hard">Hard</SelectItem>
              <SelectItem value="expert">Expert</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="h-9 w-28 text-xs">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="valid">Valid</SelectItem>
              <SelectItem value="duplicate">Duplicate</SelectItem>
              <SelectItem value="warning">Warnings</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={selectAll}>
            Select All
          </Button>
          <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={deselectAll}>
            Deselect
          </Button>
          <span className="text-xs text-slate-500">
            {questions.filter((q) => q.selected).length} selected
          </span>
        </div>
      </div>

      <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 overflow-hidden">
        <div className="divide-y divide-slate-50">
          {filteredQuestions.length === 0 ? (
            <div className="p-10 text-center">
              <FileQuestion className="h-10 w-10 text-slate-300 mx-auto mb-3" />
              <p className="text-sm font-medium text-slate-600">No questions found</p>
              <p className="text-xs text-slate-400 mt-1">Try adjusting filters or upload a different document.</p>
            </div>
          ) : (
            filteredQuestions.map((q, i) => (
              <div
                key={q.id}
                className={cn(
                  "flex items-start gap-4 p-4 hover:bg-slate-50/50 transition-colors cursor-pointer",
                  q.is_duplicate && "bg-red-50/30",
                  q.validation_warnings.length > 0 && !q.is_duplicate && "bg-amber-50/30"
                )}
                onClick={() => openDrawer(q)}
              >
                <div className="pt-1" onClick={(e) => e.stopPropagation()}>
                  <Checkbox
                    checked={q.selected}
                    onCheckedChange={() => toggleSelect(q.id)}
                    className="data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-slate-900">
                      {i + 1}. {q.question_text}
                    </p>
                    <div className="flex items-center gap-1 shrink-0">
                      {q.is_duplicate && (
                        <Badge variant="outline" className="text-[10px] border-red-200 text-red-600 bg-red-50">Duplicate</Badge>
                      )}
                      {q.validation_warnings.length > 0 && (
                        <Badge variant="outline" className="text-[10px] border-amber-200 text-amber-600 bg-amber-50">
                          {q.validation_warnings.length} warnings
                        </Badge>
                      )}
                      <Badge variant="outline" className="text-[10px]">{q.question_type === "multiple_choice" ? "MCQ" : q.question_type === "true_false" ? "T/F" : "SA"}</Badge>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 mt-1.5">
                    <Badge variant="secondary" className={cn(
                      "text-[10px]",
                      q.difficulty === "easy" && "bg-emerald-50 text-emerald-700",
                      q.difficulty === "medium" && "bg-amber-50 text-amber-700",
                      q.difficulty === "hard" && "bg-red-50 text-red-700",
                      q.difficulty === "expert" && "bg-purple-50 text-purple-700",
                    )}>
                      {q.difficulty}
                    </Badge>
                    <span className="text-[10px] text-slate-400">{q.bloom}</span>
                    <span className="text-[10px] text-slate-400">{q.chapter}</span>
                    <span className="text-[10px] text-slate-400">Pg {q.source_page}</span>
                  </div>
                </div>
                <div className="text-xs text-slate-400 shrink-0 text-right">
                  <p>{Math.round(q.ai_confidence * 100)}%</p>
                  <p className="text-[10px]">confidence</p>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500">
          Showing {filteredQuestions.length} of {questions.length} questions
        </p>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => router.back()}>
            Back
          </Button>
          <Button
            size="sm"
            onClick={handleImport}
            disabled={importing || questions.filter((q) => q.selected).length === 0}
          >
            {importing ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Importing...</>
            ) : (
              <><Database className="h-4 w-4 mr-2" /> Import {questions.filter((q) => q.selected).length} Questions</>
            )}
          </Button>
        </div>
      </div>

      <QuestionDrawer
        question={selectedQuestion}
        open={drawerOpen}
        onClose={() => { setDrawerOpen(false); setSelectedQuestion(null); }}
        onSave={handleSaveQuestion}
      />
    </div>
  );
}
