"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Eye, RotateCcw, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import MathText from "@/components/ui/math-text";
import { QuizChart } from "@/components/standalone-quiz/QuizChart";
import { QuizTable } from "@/components/standalone-quiz/QuizTable";
import { resolveQuestionImageUrl } from "@/lib/question-editor/image";
import { chartDraftToSpec, previewAnswerIsCorrect, tableDraftToSpec, type QuestionDraft } from "@/lib/standalone-quiz-api";

const letter = (i: number) => String.fromCharCode(65 + i);
/**
 * Plays the quiz as a student would see it, straight from the editor, without
 * saving or counting an attempt. "Check answers" marks each question.
 */
export function QuizPreviewDialog({
  open,
  onClose,
  title,
  instructions,
  questions,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  instructions: string;
  questions: QuestionDraft[];
}) {
  const [answers, setAnswers] = useState<Record<string, string[] | string>>({});
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!open) {
      setAnswers({});
      setChecked(false);
    }
  }, [open]);

  const shown = questions.filter((q) => q.question_text.trim() || q.question_image);
  const score = shown.reduce((sum, q) => sum + (previewAnswerIsCorrect(q, answers[q.key]) ? Number(q.points) || 1 : 0), 0);
  const total = shown.reduce((sum, q) => sum + (Number(q.points) || 1), 0);

  const choose = (q: QuestionDraft, key: string) => {
    if (checked) return;
    setAnswers((a) => {
      const prev = Array.isArray(a[q.key]) ? (a[q.key] as string[]) : [];
      if (q.question_type === "multiple_choice") {
        return { ...a, [q.key]: prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key] };
      }
      return { ...a, [q.key]: [key] };
    });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden sm:max-w-2xl" data-testid="quiz-preview">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Eye className="h-5 w-5 text-primary" />
            {title.trim() || "Untitled quiz"}
          </DialogTitle>
          <DialogDescription>Student view. Nothing is saved and no XP is given.</DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto pr-1">
          {instructions.trim() && (
            <div className="rounded-md border bg-muted/40 p-3 text-sm">
              <MathText>{instructions}</MathText>
            </div>
          )}
          {shown.length === 0 && <div className="py-10 text-center text-sm text-muted-foreground">Add a question to preview it.</div>}
          {shown.map((q, i) => {
            const answer = answers[q.key];
            const right = checked && previewAnswerIsCorrect(q, answer);
            const chart = chartDraftToSpec(q.chart);
            const table = tableDraftToSpec(q.table);
            const image = resolveQuestionImageUrl(q.question_image);
            return (
              <div key={q.key} className="space-y-3 rounded-lg border p-4" data-testid={`preview-q-${i + 1}`}>
                {(q.passage_title.trim() || q.passage.trim()) && (
                  <div className="rounded-md bg-muted/50 p-3 text-sm">
                    {q.passage_title.trim() && <div className="mb-1 font-semibold">{q.passage_title}</div>}
                    <MathText as="div" className="whitespace-pre-wrap">
                      {q.passage}
                    </MathText>
                  </div>
                )}
                <div className="flex items-start justify-between gap-3">
                  <div className="text-sm font-medium">
                    <span className="mr-1 text-muted-foreground">{i + 1}.</span>
                    <MathText>{q.question_text}</MathText>
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {Number(q.points) || 1} {Number(q.points) === 1 ? "pt" : "pts"}
                  </span>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {image && <img src={image} alt="" className="max-h-64 rounded-md border object-contain" />}
                {chart && <QuizChart chart={chart} />}
                {table && <QuizTable table={table} />}

                {q.question_type === "fill_blank" ? (
                  <Input
                    placeholder="Type your answer"
                    value={typeof answer === "string" ? answer : ""}
                    onChange={(e) => !checked && setAnswers((a) => ({ ...a, [q.key]: e.target.value }))}
                    readOnly={checked}
                  />
                ) : (
                  <div className="grid gap-2">
                    {q.question_type === "multiple_choice" && (
                      <div className="text-xs text-muted-foreground">Pick every answer that is right.</div>
                    )}
                    {q.options
                      .filter((o) => o.option_text.trim() || o.option_image)
                      .map((o, oi) => {
                        const selected = Array.isArray(answer) && answer.includes(o.key);
                        const optionImage = resolveQuestionImageUrl(o.option_image);
                        let tone = selected ? "border-primary bg-primary/5" : "hover:bg-muted/60";
                        if (checked && o.is_correct) tone = "border-emerald-500 bg-emerald-50";
                        else if (checked && selected) tone = "border-red-400 bg-red-50";
                        return (
                          <button
                            key={o.key}
                            type="button"
                            onClick={() => choose(q, o.key)}
                            className={`flex items-center gap-3 rounded-md border px-3 py-2 text-left text-sm ${tone}`}
                          >
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold">
                              {letter(oi)}
                            </span>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            {optionImage && <img src={optionImage} alt="" className="h-12 w-16 rounded border object-cover" />}
                            <MathText>{o.option_text}</MathText>
                          </button>
                        );
                      })}
                  </div>
                )}

                {checked && (
                  <div className={`flex items-start gap-2 text-sm ${right ? "text-emerald-700" : "text-red-700"}`}>
                    {right ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0" />}
                    <div>
                      {right ? "Correct" : q.question_type === "fill_blank" ? `Accepted: ${q.accepted_answers.filter(Boolean).join(", ")}` : "Not quite"}
                      {q.explanation.trim() && (
                        <div className="mt-1 text-muted-foreground">
                          <MathText>{q.explanation}</MathText>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <DialogFooter className="items-center gap-2 sm:justify-between">
          <span className="text-sm text-muted-foreground" data-testid="preview-score">
            {checked ? `Score: ${score} of ${total} points` : `${shown.length} questions, ${total} points`}
          </span>
          <div className="flex gap-2">
            {checked ? (
              <Button variant="outline" onClick={() => (setAnswers({}), setChecked(false))}>
                <RotateCcw className="mr-2 h-4 w-4" />
                Try again
              </Button>
            ) : (
              <Button onClick={() => setChecked(true)} disabled={shown.length === 0} data-testid="preview-check">
                Check answers
              </Button>
            )}
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default QuizPreviewDialog;
