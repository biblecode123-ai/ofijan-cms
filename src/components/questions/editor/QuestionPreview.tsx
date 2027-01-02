"use client";

import React, { useState } from "react";
import MathText from "@/components/ui/math-text";
import { RichMathContent } from "@/components/ui/rich-math-content";
import { cn } from "@/lib/utils";
import { optionLetter, type QuestionDraft } from "@/lib/question-editor/model";
import { resolveQuestionImageUrl } from "@/lib/question-editor/image";
import { QuizChart } from "@/components/standalone-quiz/QuizChart";
import { QuizTable } from "@/components/standalone-quiz/QuizTable";
import { chartDraftToSpec, tableDraftToSpec } from "@/lib/standalone-quiz-api";
import { normalizeInstructionList } from "@/lib/instruction-text";

/** Split question text on blank markers (three or more underscores). */
function withBlanks(text: string): Array<{ blank: boolean; text: string }> {
  const parts = text.split(/(_{3,})/);
  return parts.filter((p) => p !== "").map((p) => ({ blank: /^_{3,}$/.test(p), text: p }));
}

/**
 * The question as a student sees it. "Show answers" marks the correct answer,
 * so the author can check the key at a glance.
 */
export function QuestionPreview({
  draft,
  passage,
  instructions = [],
}: {
  draft: QuestionDraft;
  passage?: { title?: string | null; content: string; instructions?: Array<string | { content?: string }> | null } | null;
  instructions?: string[];
}) {
  const [showAnswers, setShowAnswers] = useState(true);
  const image = resolveQuestionImageUrl(draft.image);
  const chart = chartDraftToSpec(draft.chart);
  const table = tableDraftToSpec(draft.table);
  const matchingChoices = draft.matchingChoices.filter((c) => c.text.trim());
  const matchingItems = draft.matchingItems.filter((i) => i.text.trim());
  const passageInstructionLines = normalizeInstructionList(
    (passage?.instructions ?? []).map((instruction) =>
      typeof instruction === "string" ? instruction : instruction?.content || "",
    ),
  );
  const instructionLines = normalizeInstructionList(instructions);
  const stem =
    draft.type === "matching"
      ? draft.matchingFormat === "pairs"
        ? draft.text.trim() || "Match each item with its correct option."
        : matchingItems[0]?.text || ""
      : draft.text;

  return (
    <div className="space-y-3 text-sm">
      <label className="flex items-center gap-2 text-xs text-slate-500">
        <input type="checkbox" checked={showAnswers} onChange={(e) => setShowAnswers(e.target.checked)} className="accent-[#594fb6]" />
        Show answers
      </label>

      {passage && passage.content?.trim() && (
        <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3">
          {passage.title && <p className="mb-1 font-semibold text-slate-800">{passage.title}</p>}
          <RichMathContent className="leading-relaxed text-slate-700">{passage.content}</RichMathContent>
          {passageInstructionLines.map((instruction, index) => (
            <RichMathContent key={index} className="mt-2 text-xs text-blue-900">
              {instruction}
            </RichMathContent>
          ))}
        </div>
      )}

      {instructionLines.length > 0 && (
        <div className="rounded-lg border border-blue-100 bg-blue-50/60 px-3 py-2 text-xs text-blue-900">
          {instructionLines.map((t, i) => (
            <RichMathContent key={i} className="whitespace-pre-wrap">{t}</RichMathContent>
          ))}
        </div>
      )}

      {image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="Question" className="max-h-56 w-auto rounded-lg border border-slate-200 object-contain" />
      )}
      {draft.images.map((source, index) => {
        const url = resolveQuestionImageUrl(source);
        return url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={index} src={url} alt={`Supporting image ${index + 1}`} className="max-h-56 w-auto rounded-lg border border-slate-200 object-contain" />
        ) : null;
      })}

      {chart && <QuizChart chart={chart} />}
      {table && <QuizTable table={table} />}

      <QuizChart chart={chartDraftToSpec(draft.chart)} className="rounded-lg border border-slate-200 bg-white p-3" />
      <QuizTable table={tableDraftToSpec(draft.table)} className="rounded-lg border border-slate-200 bg-white p-3" />

      {stem.trim() ? (
        <div className="whitespace-pre-wrap font-medium leading-relaxed text-slate-900">
          {draft.type === "blank"
            ? withBlanks(stem).map((p, i) =>
                p.blank ? (
                  <span key={i} className="mx-1 inline-block min-w-[5rem] border-b-2 border-slate-400 text-center text-emerald-700">
                    {showAnswers ? draft.blankAnswer || " " : " "}
                  </span>
                ) : (
                  <RichMathContent key={i}>{p.text}</RichMathContent>
                ),
              )
            : <RichMathContent>{stem}</RichMathContent>}
        </div>
      ) : (
        !image && <p className="italic text-slate-400">The question text will appear here.</p>
      )}

      {(draft.type === "multiple_choice" || draft.type === "true_false") && (
        <ul className="space-y-1.5">
          {draft.options
            .filter((o) => o.text.trim())
            .map((o, i) => (
              <li
                key={o.key}
                className={cn(
                  "flex items-start gap-2 rounded-lg border px-3 py-2",
                  showAnswers && o.correct ? "border-emerald-300 bg-emerald-50" : "border-slate-200 bg-white",
                )}
              >
                <span className="font-semibold text-slate-500">{optionLetter(i)}.</span>
                <RichMathContent className="flex-1">{o.text}</RichMathContent>
              </li>
            ))}
        </ul>
      )}

      {draft.type === "blank" && !withBlanks(draft.text).some((p) => p.blank) && (
        <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-400">
          Answer: <span className="text-emerald-700">{showAnswers ? draft.blankAnswer : ""}</span>
        </div>
      )}

      {draft.type === "essay" && (
        <div className="space-y-2">
          <div className="h-20 rounded-lg border border-dashed border-slate-300 bg-white" aria-hidden />
          {showAnswers && draft.essayAnswer.trim() && (
            <p className="text-xs text-slate-500">
              Marking guide: <MathText>{draft.essayAnswer}</MathText>
            </p>
          )}
        </div>
      )}

      {draft.type === "matching" && (
        <div className="grid grid-cols-2 gap-3">
          <ol className="space-y-1">
            {(draft.matchingFormat === "pairs" ? matchingItems : matchingItems.slice(0, 1)).map((item, i) => {
              const answerIndex = draft.matchingChoices.filter((c) => c.text.trim()).findIndex((c) => c.key === item.answerKey);
              return (
                <li key={item.key} className="flex gap-1">
                  <span className="text-slate-500">{i + 1}.</span>
                  <MathText>{item.text}</MathText>
                  {showAnswers && answerIndex >= 0 && <span className="ml-auto font-semibold text-emerald-700">{optionLetter(answerIndex)}</span>}
                </li>
              );
            })}
          </ol>
          <ul className="space-y-1">
            {matchingChoices.map((c, i) => (
              <li key={c.key} className="flex gap-1">
                <span className="font-semibold text-slate-500">{optionLetter(i)}.</span>
                <MathText>{c.text}</MathText>
              </li>
            ))}
          </ul>
          {draft.matchingFormat === "per_item" && matchingItems.length > 1 && (
            <p className="col-span-2 text-xs text-slate-500">
              Showing item 1. Each of the {matchingItems.length} items is saved as its own question with these options.
            </p>
          )}
        </div>
      )}

      {showAnswers && draft.explanation.trim() && (
        <div className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <span className="font-semibold">Explanation: </span>
          <RichMathContent>{draft.explanation}</RichMathContent>
        </div>
      )}
      <p className="text-[11px] text-slate-400">
        {draft.points} point{draft.points === 1 ? "" : "s"}
        {draft.difficulty ? ` · ${draft.difficulty}` : ""}
        {draft.bloomLevel ? ` · ${draft.bloomLevel}` : ""}
      </p>
    </div>
  );
}
