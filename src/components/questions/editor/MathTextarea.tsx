"use client";

import React, { useRef, useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import MathText from "@/components/ui/math-text";
import { cn } from "@/lib/utils";
import { Eye, EyeOff, Sigma } from "lucide-react";
import { BLANK_MARKER } from "@/lib/question-editor/model";

/**
 * A plain-text field for question content that can hold LaTeX between $ signs.
 * The toolbar inserts common math at the cursor, and the preview shows the
 * text the way students will see it.
 */

const SNIPPETS: Array<{ label: string; title: string; text: string; caret: number }> = [
  { label: "x²", title: "Power", text: "$x^{2}$", caret: 4 },
  { label: "xᵢ", title: "Subscript", text: "$x_{i}$", caret: 4 },
  { label: "a/b", title: "Fraction", text: "$\\frac{a}{b}$", caret: 7 },
  { label: "√", title: "Square root", text: "$\\sqrt{x}$", caret: 7 },
  { label: "π", title: "Pi", text: "$\\pi$", caret: 5 },
  { label: "×", title: "Times", text: "$\\times$", caret: 8 },
  { label: "÷", title: "Divide", text: "$\\div$", caret: 6 },
  { label: "≤", title: "Less than or equal", text: "$\\le$", caret: 5 },
  { label: "≥", title: "Greater than or equal", text: "$\\ge$", caret: 5 },
  { label: "°", title: "Degrees", text: "$^{\\circ}$", caret: 10 },
];

export interface MathTextareaProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  /** One-line field instead of a textarea (for options). */
  singleLine?: boolean;
  /** Show the "Insert blank" button (fill-in-the-blank questions). */
  allowBlank?: boolean;
  /** Hide the toolbar until the field is focused (compact rows). */
  compactToolbar?: boolean;
  invalid?: boolean;
  ariaLabel?: string;
  className?: string;
  disabled?: boolean;
}

export function MathTextarea({
  id,
  value,
  onChange,
  placeholder,
  rows = 4,
  singleLine,
  allowBlank,
  compactToolbar,
  invalid,
  ariaLabel,
  className,
  disabled,
}: MathTextareaProps) {
  const ref = useRef<HTMLTextAreaElement & HTMLInputElement>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [focused, setFocused] = useState(false);
  const hasMath = /\$|\\\(|\\\[/.test(value);

  const insert = (text: string, caretFromStart = text.length) => {
    const el = ref.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const next = value.slice(0, start) + text + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      const pos = start + caretFromStart;
      el.setSelectionRange(pos, pos);
    });
  };

  const toolbarVisible = !compactToolbar || focused || showPreview;

  return (
    <div className={cn("space-y-1.5", className)}>
      {singleLine ? (
        <Input
          ref={ref as React.Ref<HTMLInputElement>}
          id={id}
          value={value}
          disabled={disabled}
          aria-label={ariaLabel}
          aria-invalid={invalid || undefined}
          placeholder={placeholder}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 150)}
          onChange={(e) => onChange(e.target.value)}
          className={cn("bg-white", invalid && "border-red-400 focus-visible:ring-red-300")}
        />
      ) : (
        <Textarea
          ref={ref as React.Ref<HTMLTextAreaElement>}
          id={id}
          value={value}
          rows={rows}
          disabled={disabled}
          aria-label={ariaLabel}
          aria-invalid={invalid || undefined}
          placeholder={placeholder}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 150)}
          onChange={(e) => onChange(e.target.value)}
          className={cn("resize-y bg-white text-[15px] leading-relaxed", invalid && "border-red-400 focus-visible:ring-red-300")}
        />
      )}

      {toolbarVisible && !disabled && (
        <div className="flex flex-wrap items-center gap-1" role="toolbar" aria-label="Insert math">
          <Sigma className="mr-0.5 h-3.5 w-3.5 text-slate-400" aria-hidden />
          {SNIPPETS.map((s) => (
            <button
              key={s.title}
              type="button"
              title={s.title}
              aria-label={`Insert ${s.title.toLowerCase()}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => insert(s.text, s.caret)}
              className="h-6 min-w-[1.75rem] rounded border border-slate-200 bg-white px-1.5 text-xs text-slate-600 hover:border-[#594fb6]/40 hover:bg-[#594fb6]/5 hover:text-[#594fb6]"
            >
              {s.label}
            </button>
          ))}
          {allowBlank && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => insert(` ${BLANK_MARKER} `)}
              className="h-6 rounded border border-amber-200 bg-amber-50 px-2 text-xs font-medium text-amber-700 hover:bg-amber-100"
            >
              Insert blank
            </button>
          )}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setShowPreview((v) => !v)}
            className="ml-auto inline-flex h-6 items-center gap-1 rounded px-1.5 text-xs text-slate-500 hover:text-[#594fb6]"
            aria-pressed={showPreview}
          >
            {showPreview ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {showPreview ? "Hide preview" : "Preview"}
          </button>
        </div>
      )}

      {(showPreview || (hasMath && focused)) && value.trim() && (
        <div className="rounded-md border border-dashed border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800">
          <MathText as="div" className="whitespace-pre-wrap">{value}</MathText>
        </div>
      )}
    </div>
  );
}
