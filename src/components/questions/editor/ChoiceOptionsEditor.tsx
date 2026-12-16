"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ArrowDown, ArrowUp, Check, Plus, Trash2 } from "lucide-react";
import { MathTextarea } from "./MathTextarea";
import { newKey, optionLetter, type ChoiceOption } from "@/lib/question-editor/model";

const MAX_OPTIONS = 8;
const MIN_OPTIONS = 2;

/** Answer options for a multiple-choice question: one is marked correct. */
export function ChoiceOptionsEditor({
  options,
  onChange,
  invalid,
}: {
  options: ChoiceOption[];
  onChange: (options: ChoiceOption[]) => void;
  invalid?: boolean;
}) {
  const update = (key: string, patch: Partial<ChoiceOption>) =>
    onChange(options.map((o) => (o.key === key ? { ...o, ...patch } : o)));

  const markCorrect = (key: string) => onChange(options.map((o) => ({ ...o, correct: o.key === key })));

  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= options.length) return;
    const next = [...options];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const remove = (key: string) => {
    if (options.length <= MIN_OPTIONS) return;
    onChange(options.filter((o) => o.key !== key));
  };

  const add = () => {
    if (options.length >= MAX_OPTIONS) return;
    onChange([...options, { key: newKey("opt"), text: "", correct: false }]);
  };

  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-500">Click the letter of the correct answer. Empty options are not saved.</p>
      <ul className="space-y-2" role="radiogroup" aria-label="Correct answer">
        {options.map((o, i) => (
          <li
            key={o.key}
            className={cn(
              "group flex items-start gap-2 rounded-xl border p-2 transition-colors",
              o.correct ? "border-emerald-300 bg-emerald-50/60" : "border-slate-200 bg-white",
            )}
          >
            <button
              type="button"
              role="radio"
              aria-checked={o.correct}
              aria-label={`Mark option ${optionLetter(i)} as correct`}
              onClick={() => markCorrect(o.key)}
              className={cn(
                "mt-1 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full border text-xs font-bold transition-colors",
                o.correct
                  ? "border-emerald-500 bg-emerald-500 text-white"
                  : cn("bg-white text-slate-500 hover:border-emerald-400 hover:text-emerald-600", invalid ? "border-red-300" : "border-slate-300"),
              )}
            >
              {o.correct ? <Check className="h-4 w-4" /> : optionLetter(i)}
            </button>
            <MathTextarea
              singleLine
              compactToolbar
              value={o.text}
              onChange={(text) => update(o.key, { text })}
              placeholder={`Option ${optionLetter(i)}`}
              ariaLabel={`Option ${optionLetter(i)}`}
              className="flex-1"
            />
            <div className="mt-1 flex items-center opacity-60 group-focus-within:opacity-100 group-hover:opacity-100">
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move option ${optionLetter(i)} up`}>
                <ArrowUp className="h-3.5 w-3.5" />
              </Button>
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => move(i, 1)} disabled={i === options.length - 1} aria-label={`Move option ${optionLetter(i)} down`}>
                <ArrowDown className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-slate-400 hover:bg-red-50 hover:text-red-600"
                onClick={() => remove(o.key)}
                disabled={options.length <= MIN_OPTIONS}
                aria-label={`Remove option ${optionLetter(i)}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {options.length < MAX_OPTIONS && (
        <Button type="button" variant="outline" size="sm" onClick={add} className="border-dashed text-slate-600">
          <Plus className="mr-1 h-4 w-4" /> Add option
        </Button>
      )}
    </div>
  );
}

/** True or False: two large buttons. */
export function TrueFalseEditor({
  options,
  onChange,
  invalid,
}: {
  options: ChoiceOption[];
  onChange: (options: ChoiceOption[]) => void;
  invalid?: boolean;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-500">Choose the correct answer.</p>
      <div role="radiogroup" aria-label="Correct answer" className="grid grid-cols-2 gap-3">
        {options.map((o) => (
          <button
            key={o.key}
            type="button"
            role="radio"
            aria-checked={o.correct}
            onClick={() => onChange(options.map((x) => ({ ...x, correct: x.key === o.key })))}
            className={cn(
              "flex items-center justify-center gap-2 rounded-xl border-2 py-4 text-base font-semibold transition-colors",
              o.correct
                ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                : cn("bg-white text-slate-600 hover:border-slate-300", invalid ? "border-red-300" : "border-slate-200"),
            )}
          >
            {o.correct && <Check className="h-5 w-5" />}
            {o.text}
          </button>
        ))}
      </div>
    </div>
  );
}
