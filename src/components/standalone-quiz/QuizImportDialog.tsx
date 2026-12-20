"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { QUESTION_TYPE_LABELS, type QuestionDraft } from "@/lib/standalone-quiz-api";
import { parseCsv, parsePastedQuestions, rowsToQuestions, templateCsv } from "@/lib/quiz-import";

type Parsed = { questions: QuestionDraft[]; errors: string[]; source: string };

const PASTE_EXAMPLE = `1. What is the powerhouse of the cell?
A. Nucleus
B. Mitochondria *
C. Ribosome
Explanation: Mitochondria make most of the cell's energy.

2. The heart has four chambers.
Answer: True

3. Water boils at ____ degrees Celsius at sea level.
Answer: 100

4. Put the stages of mitosis in order.
Type: ordering
A. Prophase
B. Metaphase
C. Anaphase
D. Telophase`;

async function readSheet(file: File): Promise<unknown[][]> {
  if (/\.csv$/i.test(file.name) || file.type === "text/csv") return parseCsv(await file.text());
  // Loaded only when a sheet is picked: xlsx is large.
  const XLSX = await import("xlsx");
  const workbook = XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: "array" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  return XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "", raw: false });
}

/**
 * Bulk import: a CSV or Excel sheet laid out like the template, or questions
 * pasted from Word. Shows what was understood before anything is added.
 */
export function QuizImportDialog({
  open,
  onClose,
  onImport,
}: {
  open: boolean;
  onClose: () => void;
  onImport: (questions: QuestionDraft[]) => void;
}) {
  const [mode, setMode] = useState<"sheet" | "paste">("sheet");
  const [pasted, setPasted] = useState("");
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [reading, setReading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setParsed(null);
      setPasted("");
      setReading(false);
    }
  }, [open]);

  const downloadTemplate = () => {
    const blob = new Blob(["\uFEFF" + templateCsv()], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ofijan-quiz-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setReading(true);
    try {
      const rows = await readSheet(file);
      setParsed({ ...rowsToQuestions(rows), source: file.name });
    } catch {
      setParsed({ questions: [], errors: ["The file could not be read. Use a .csv or .xlsx file."], source: file.name });
    } finally {
      setReading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const counts = parsed
    ? Object.entries(
        parsed.questions.reduce<Record<string, number>>((acc, q) => {
          acc[q.question_type] = (acc[q.question_type] ?? 0) + 1;
          return acc;
        }, {})
      )
    : [];

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden sm:max-w-2xl" data-testid="quiz-import">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-primary" />
            Import questions
          </DialogTitle>
          <DialogDescription>Add many questions at once from a sheet, or paste them from Word. You can check and edit them before saving.</DialogDescription>
        </DialogHeader>

        <div className="flex gap-2" role="tablist">
          <Button variant={mode === "sheet" ? "default" : "outline"} size="sm" role="tab" aria-selected={mode === "sheet"} onClick={() => (setMode("sheet"), setParsed(null))}>
            Excel or CSV
          </Button>
          <Button
            variant={mode === "paste" ? "default" : "outline"}
            size="sm"
            role="tab"
            aria-selected={mode === "paste"}
            onClick={() => (setMode("paste"), setParsed(null))}
            data-testid="import-paste-tab"
          >
            Paste from Word
          </Button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
          {mode === "sheet" ? (
            <div className="space-y-3 text-sm">
              <p className="text-muted-foreground">
                One question per row. Columns: type, question, option_a to option_f, correct (B, or A,C), points, explanation, difficulty,
                tags, hint and time_limit (seconds). Fill in the blank takes answers separated by |. Ordering lists items in the right
                order. Matching writes each pair as left =&gt; right.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={downloadTemplate} data-testid="import-template">
                  <Download className="mr-2 h-4 w-4" />
                  Download template
                </Button>
                <Button size="sm" onClick={() => fileInput.current?.click()} disabled={reading}>
                  <Upload className="mr-2 h-4 w-4" />
                  {reading ? "Reading…" : "Choose a file"}
                </Button>
                <input
                  ref={fileInput}
                  type="file"
                  accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                  className="hidden"
                  data-testid="import-file"
                  onChange={(e) => onFile(e.target.files?.[0])}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-2 text-sm">
              <p className="text-muted-foreground">
                Number each question. Mark the right answer with a star, or add a line &quot;Answer: B&quot;. Lines starting with
                Explanation:, Hint:, Difficulty:, Tags:, Points:, Time: or Type: are read too.
              </p>
              <Textarea
                rows={12}
                value={pasted}
                placeholder={PASTE_EXAMPLE}
                onChange={(e) => setPasted(e.target.value)}
                aria-label="Questions to import"
                data-testid="import-text"
              />
              <Button size="sm" onClick={() => setParsed({ ...parsePastedQuestions(pasted), source: "pasted text" })} disabled={!pasted.trim()} data-testid="import-read">
                Read questions
              </Button>
            </div>
          )}

          {parsed && (
            <div className="space-y-2 rounded-md border p-3 text-sm" data-testid="import-result">
              {parsed.questions.length > 0 && (
                <div className="flex items-start gap-2 text-emerald-700">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    {parsed.questions.length} {parsed.questions.length === 1 ? "question" : "questions"} ready from {parsed.source}:{" "}
                    {counts.map(([type, n]) => `${n} ${QUESTION_TYPE_LABELS[type as keyof typeof QUESTION_TYPE_LABELS].toLowerCase()}`).join(", ")}.
                  </div>
                </div>
              )}
              {parsed.errors.length > 0 && (
                <div className="space-y-1 text-amber-800">
                  <div className="flex items-center gap-2 font-medium">
                    <AlertTriangle className="h-4 w-4" />
                    {parsed.errors.length} {parsed.errors.length === 1 ? "row was" : "rows were"} skipped
                  </div>
                  <ul className="ml-6 list-disc space-y-0.5">
                    {parsed.errors.slice(0, 8).map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                    {parsed.errors.length > 8 && <li>and {parsed.errors.length - 8} more</li>}
                  </ul>
                </div>
              )}
              {parsed.questions.length > 0 && (
                <ol className="ml-5 list-decimal space-y-0.5 text-muted-foreground">
                  {parsed.questions.slice(0, 6).map((q) => (
                    <li key={q.key} className="truncate">
                      {q.question_text}
                    </li>
                  ))}
                  {parsed.questions.length > 6 && <li className="list-none">…</li>}
                </ol>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!parsed || parsed.questions.length === 0}
            onClick={() => {
              if (parsed) onImport(parsed.questions);
              onClose();
            }}
            data-testid="import-add"
          >
            Add {parsed?.questions.length ?? 0} {parsed?.questions.length === 1 ? "question" : "questions"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default QuizImportDialog;
