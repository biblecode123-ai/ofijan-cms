"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BookOpen, ImageIcon, Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  QUESTION_TYPE_LABELS,
  standaloneQuizApi,
  type BankDrafts,
  type BankExam,
  type BankQuestion,
} from "@/lib/standalone-quiz-api";

/** The backend turns at most this many bank questions into drafts per request. */
const MAX_PICK = 50;

const plain = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

/**
 * Pick questions from existing exams (never real exams) and copy them into the
 * quiz being edited. The copies are independent: editing them never changes
 * the exam they came from.
 */
export function QuestionBankDialog({
  open,
  onClose,
  onImport,
  alreadyImported,
}: {
  open: boolean;
  onClose: () => void;
  onImport: (drafts: BankDrafts) => void;
  alreadyImported: Set<number>;
}) {
  const [search, setSearch] = useState("");
  const [exams, setExams] = useState<BankExam[]>([]);
  const [loadingExams, setLoadingExams] = useState(false);
  const [exam, setExam] = useState<BankExam | null>(null);
  const [questions, setQuestions] = useState<BankQuestion[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const t = setTimeout(() => {
      setLoadingExams(true);
      standaloneQuizApi
        .bankExams(search)
        .then((list) => !cancelled && setExams(list))
        .catch((err) => !cancelled && toast.error(err instanceof Error ? err.message : "Could not load exams."))
        .finally(() => !cancelled && setLoadingExams(false));
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [open, search]);

  useEffect(() => {
    if (!exam) return;
    let cancelled = false;
    setLoadingQuestions(true);
    setQuestions([]);
    standaloneQuizApi
      .bankQuestions(exam.id)
      .then((res) => !cancelled && setQuestions(res.questions ?? []))
      .catch((err) => !cancelled && toast.error(err instanceof Error ? err.message : "Could not load questions."))
      .finally(() => !cancelled && setLoadingQuestions(false));
    return () => {
      cancelled = true;
    };
  }, [exam]);

  useEffect(() => {
    if (!open) {
      setExam(null);
      setPicked([]);
      setQuestions([]);
    }
  }, [open]);

  const pickable = useMemo(
    () => questions.filter((q) => q.supported && !alreadyImported.has(q.id)).map((q) => q.id),
    [questions, alreadyImported]
  );

  const toggle = (id: number) =>
    setPicked((p) => {
      if (p.includes(id)) return p.filter((x) => x !== id);
      if (p.length >= MAX_PICK) {
        toast.error(`You can add up to ${MAX_PICK} questions at a time.`);
        return p;
      }
      return [...p, id];
    });

  const pickAll = () => {
    const ids = Array.from(new Set([...picked, ...pickable])).slice(0, MAX_PICK);
    setPicked(ids);
  };

  const importPicked = async () => {
    if (picked.length === 0) return;
    setImporting(true);
    try {
      const drafts = await standaloneQuizApi.bankDrafts(picked);
      onImport(drafts);
      setPicked([]);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add the questions.");
    } finally {
      setImporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[85vh] flex-col overflow-hidden sm:max-w-3xl" data-testid="question-bank">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" />
            Add from question bank
          </DialogTitle>
          <DialogDescription>
            Copy questions from your exams into this quiz, with their images and passages. Real exams are never listed. The
            copies are separate, so editing them here never changes the exam.
          </DialogDescription>
        </DialogHeader>

        {!exam ? (
          <div className="flex min-h-0 flex-1 flex-col gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search exams by title"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
                autoFocus
                data-testid="bank-search"
              />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto rounded-md border">
              {loadingExams && exams.length === 0 ? (
                <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Loading exams…
                </div>
              ) : exams.length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground">No exams match.</div>
              ) : (
                exams.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => setExam(e)}
                    className="flex w-full items-center justify-between gap-3 border-b px-4 py-3 text-left last:border-b-0 hover:bg-muted/60"
                    data-testid={`bank-exam-${e.id}`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{e.title}</div>
                      <div className="text-xs text-muted-foreground">{e.category || "No category"}</div>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">{e.questions_count} questions</span>
                  </button>
                ))
              )}
            </div>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button variant="ghost" size="sm" onClick={() => (setExam(null), setPicked([]))}>
                <ArrowLeft className="mr-1 h-4 w-4" />
                All exams
              </Button>
              <div className="min-w-0 flex-1 truncate text-sm font-semibold">{exam.title}</div>
              <Button variant="outline" size="sm" onClick={pickAll} disabled={pickable.length === 0}>
                Select all that fit
              </Button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto rounded-md border">
              {loadingQuestions ? (
                <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Loading questions…
                </div>
              ) : questions.length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground">This exam has no questions.</div>
              ) : (
                questions.map((q, i) => {
                  const added = alreadyImported.has(q.id);
                  const disabled = !q.supported || added;
                  return (
                    <label
                      key={q.id}
                      className={`flex gap-3 border-b px-4 py-3 last:border-b-0 ${disabled ? "opacity-60" : "cursor-pointer hover:bg-muted/60"}`}
                    >
                      <input
                        type="checkbox"
                        className="mt-1 h-4 w-4"
                        checked={picked.includes(q.id)}
                        disabled={disabled}
                        onChange={() => toggle(q.id)}
                        data-testid={`bank-q-${q.id}`}
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="line-clamp-2 text-sm">
                          <span className="mr-1 text-muted-foreground">{i + 1}.</span>
                          {plain(q.question_text) || "(no text)"}
                        </div>
                        <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                          {q.quiz_type && <span>{QUESTION_TYPE_LABELS[q.quiz_type]}</span>}
                          {q.options_count > 0 && <span>{q.options_count} options</span>}
                          {q.has_image && (
                            <span className="inline-flex items-center gap-1">
                              <ImageIcon className="h-3 w-3" />
                              Image
                            </span>
                          )}
                          {q.passage_title && <span>Passage: {q.passage_title}</span>}
                          {added && <span className="font-medium text-emerald-700">Already in this quiz</span>}
                          {!q.supported && <span className="text-amber-700">{q.reason || "Can't be used in a quiz"}</span>}
                        </div>
                      </div>
                    </label>
                  );
                })
              )}
            </div>
          </div>
        )}

        <DialogFooter className="items-center gap-2 sm:justify-between">
          <span className="text-sm text-muted-foreground">{picked.length} selected</span>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={importPicked} disabled={picked.length === 0 || importing} data-testid="bank-add">
              {importing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Add {picked.length || ""} {picked.length === 1 ? "question" : "questions"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default QuestionBankDialog;
