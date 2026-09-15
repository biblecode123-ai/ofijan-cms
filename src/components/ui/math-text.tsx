"use client";

import React, { useMemo } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";

/**
 * Renders plain text that may contain LaTeX math delimiters ($...$,
 * $$...$$, \(...\), \[...\]) with KaTeX. Non-math text is HTML-escaped.
 * Question/option/explanation text stored by encoders frequently contains
 * raw LaTeX; this renders it instead of showing the source markup.
 */

interface Delimiter {
  start: string;
  end: string;
  display: boolean;
}

const DELIMITERS: Delimiter[] = [
  { start: "$$", end: "$$", display: true },
  { start: "\\[", end: "\\]", display: true },
  { start: "\\(", end: "\\)", display: false },
  { start: "$", end: "$", display: false },
];

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderLatex(latex: string, display: boolean, fallback: string): string {
  try {
    return katex.renderToString(latex, {
      displayMode: display,
      throwOnError: false,
      output: "html",
    });
  } catch {
    return escapeHtml(fallback);
  }
}

export function renderMathText(text: string): string {
  if (!text) return "";
  let out = "";
  let i = 0;
  const n = text.length;

  outer: while (i < n) {
    for (const d of DELIMITERS) {
      if (text.startsWith(d.start, i)) {
        const end = text.indexOf(d.end, i + d.start.length);
        if (end !== -1) {
          const latex = text.slice(i + d.start.length, end);
          const raw = text.slice(i, end + d.end.length);
          const rendered = renderLatex(latex.trim(), d.display, raw);
          out += d.display ? `<span class="math-block">${rendered}</span>` : rendered;
          i = end + d.end.length;
          continue outer;
        }
      }
    }
    out += escapeHtml(text[i]);
    i += 1;
  }
  return out;
}

/** Math-render text nodes of an HTML fragment (tags pass through). */
export function renderMathInHtml(html: string): string {
  if (!html) return "";
  return html
    .split(/(<[^>]+>)/g)
    .map((part) => (part.startsWith("<") && part.endsWith(">") ? part : renderMathText(part)))
    .join("");
}

interface MathTextProps {
  children: string | null | undefined;
  className?: string;
  as?: "span" | "p" | "div" | "h1" | "h2" | "h3" | "h4";
}

const MathText: React.FC<MathTextProps> = ({ children, className, as: Tag = "span" }) => {
  const html = useMemo(() => renderMathText(String(children ?? "")), [children]);
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: html }} />;
};

export default MathText;
