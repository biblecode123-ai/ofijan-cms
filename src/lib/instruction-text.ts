/**
 * Helpers for exam instructions.
 *
 * Exam instructions are stored as rich text or plain text rows. Old imports
 * saved the same sentences many times, and the student screens join every row
 * into one block. These helpers remove repeated sentences and rows while they
 * keep the first clean copy in the original order.
 */

export interface InstructionRecord {
  id?: number;
  content: string;
  order_index?: number;
  is_active?: boolean;
  type?: string;
  [key: string]: any;
}

export interface ExamInstructionMeta {
  questionCount?: number | null;
  subject?: string | null;
  totalTimeMinutes?: number | null;
  optionCount?: number | null;
  totalMarks?: number | null;
  marksPerQuestion?: number | null;
  questionType?: string | null;
}

export interface ExamInstructionQuestion {
  question_type?: string | null;
  points?: number | null;
  options?: unknown[] | null;
}

/** Fill missing instruction details from the exam's questions. */
export function deriveExamInstructionMeta(
  base: ExamInstructionMeta,
  questions?: ExamInstructionQuestion[] | null,
): ExamInstructionMeta {
  const list = Array.isArray(questions) ? questions : [];
  const meta: ExamInstructionMeta = { ...base };
  if (list.length === 0) return meta;

  if (!(Number(meta.questionCount) > 0)) meta.questionCount = list.length;

  const types = Array.from(
    new Set(
      list
        .map((question) => String(question?.question_type || "").trim().toLowerCase())
        .filter(Boolean),
    ),
  );
  if (!meta.questionType) {
    if (types.length === 1) meta.questionType = types[0];
    else if (types.length > 1) meta.questionType = "mixed";
  }

  const points = list.map((question) => Number(question?.points));
  if (points.every((value) => Number.isFinite(value) && value > 0)) {
    if (!(Number(meta.totalMarks) > 0)) {
      meta.totalMarks = points.reduce((sum, value) => sum + value, 0);
    }
    if (!(Number(meta.marksPerQuestion) > 0) && points.every((value) => value === points[0])) {
      meta.marksPerQuestion = points[0];
    }
  }

  if (!(Number(meta.optionCount) >= 2)) {
    const counts = list.map((question) =>
      Array.isArray(question?.options) ? question.options.length : 0,
    );
    const type = String(meta.questionType || "").trim().toLowerCase();
    const isChoice = !type || type === "multiple_choice" || type === "multiple-choice" || type === "mcq";
    if (
      isChoice &&
      counts.every((count) => count >= 2) &&
      counts.every((count) => count === counts[0])
    ) {
      meta.optionCount = counts[0];
    }
  }

  return meta;
}

const HTML_TAG_RE = /<[a-z][\s\S]*>/i;
const BLOCK_RE = /<(p|div|li|h[1-6]|blockquote|tr)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
const SENTENCE_SPLIT_RE = /(?<=[.!?])\s+(?=[A-Z0-9"'(])/;

function decodeEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function collapseWhitespace(value: string): string {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function stripHtml(value: string): string {
  return decodeEntities(String(value ?? "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]*>/g, " "));
}

function sentenceKey(sentence: string): string {
  return collapseWhitespace(sentence)
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\s*([,.;:!?])\s*/g, "$1");
}

function splitSentences(value: string): string[] {
  const clean = collapseWhitespace(value);
  if (!clean) return [];
  return clean
    .split(SENTENCE_SPLIT_RE)
    .map((part) => part.trim())
    .filter(Boolean);
}

/** Plain text with unique sentences, one sentence per line. */
export function dedupeInstructionPlainText(text: string): string {
  const lines = String(text ?? "").replace(/\r\n?/g, "\n").split(/\n+/);
  const seen = new Set<string>();
  const out: string[] = [];

  for (const line of lines) {
    for (const sentence of splitSentences(line)) {
      const key = sentenceKey(sentence);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(sentence);
    }
  }

  return out.join("\n");
}

/**
 * HTML instructions with repeated blocks or repeated sentences removed.
 * Formatting of a block is kept when its text does not change.
 */
export function dedupeInstructionHtml(html: string): string {
  const raw = String(html ?? "").trim();
  if (!raw) return "";
  if (!HTML_TAG_RE.test(raw)) return dedupeInstructionPlainText(raw);

  const blocks: Array<{ full: string; tag: string; attrs: string; inner: string }> = [];
  BLOCK_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = BLOCK_RE.exec(raw))) {
    blocks.push({ full: match[0], tag: match[1], attrs: match[2] || "", inner: match[3] || "" });
  }

  if (blocks.length === 0) {
    const plain = dedupeInstructionPlainText(stripHtml(raw));
    return plain
      ? plain.split("\n").map((line) => `<p>${escapeHtml(line)}</p>`).join("")
      : "";
  }

  const seen = new Set<string>();
  const out: string[] = [];

  for (const block of blocks) {
    const plain = collapseWhitespace(stripHtml(block.inner));
    const fresh: string[] = [];

    for (const sentence of splitSentences(plain)) {
      const key = sentenceKey(sentence);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      fresh.push(sentence);
    }

    if (fresh.length === 0) continue;

    const cleaned = fresh.join(" ");
    if (cleaned !== plain) {
      out.push(`<${block.tag}${block.attrs}>${escapeHtml(cleaned)}</${block.tag}>`);
    } else {
      out.push(block.full);
    }
  }

  return out.join("\n");
}

/** Dedupe either HTML or plain instruction text. */
export function dedupeInstructionContent(content: string): string {
  const raw = String(content ?? "").trim();
  if (!raw) return "";
  return HTML_TAG_RE.test(raw) ? dedupeInstructionHtml(raw) : dedupeInstructionPlainText(raw);
}

/** Text used to compare two instructions. */
export function normalizeInstructionTextForCompare(content: string): string {
  const cleaned = dedupeInstructionContent(content);
  return collapseWhitespace(stripHtml(cleaned))
    .toLowerCase()
    .replace(/[’‘]/g, "'");
}

export function dedupeInstructions<T extends InstructionRecord>(
  items: T[],
): { items: T[]; duplicates: T[]; changed: T[] } {
  const seen = new Set<string>();
  const unique: T[] = [];
  const duplicates: T[] = [];
  const changed: T[] = [];

  for (const item of items) {
    const content = dedupeInstructionContent(item.content);
    const key = normalizeInstructionTextForCompare(content);

    if (!key || seen.has(key)) {
      duplicates.push(item);
      continue;
    }

    seen.add(key);

    if (content !== item.content) {
      const next = { ...item, content };
      changed.push(next);
      unique.push(next);
    } else {
      unique.push(item);
    }
  }

  return { items: unique, duplicates, changed };
}

/**
 * Clean an instructions value from an import file or a form field.
 * Returns a list of unique instruction entries.
 */
export function normalizeInstructionList(
  input: string[] | string | null | undefined,
): string[] {
  const entries = Array.isArray(input)
    ? input
    : typeof input === "string"
      ? [input]
      : [];
  const seen = new Set<string>();
  const out: string[] = [];

  for (const entry of entries) {
    if (typeof entry !== "string" || !entry.trim()) continue;

    if (HTML_TAG_RE.test(entry)) {
      const cleaned = dedupeInstructionHtml(entry);
      const key = normalizeInstructionTextForCompare(cleaned);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(cleaned);
      continue;
    }

    for (const line of dedupeInstructionPlainText(entry).split("\n")) {
      const key = normalizeInstructionTextForCompare(line);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(line);
    }
  }

  return out;
}

/** Build correct, short instructions from the exam metadata. */
export function buildExamInstructionLines(meta: ExamInstructionMeta): string[] {
  const lines: string[] = [];
  const questionCount = Number(meta.questionCount);

  if (Number.isFinite(questionCount) && questionCount > 0) {
    const type = String(meta.questionType || "").trim().toLowerCase();
    const kind =
      type === "essay"
        ? "essay"
        : type === "matching"
          ? "matching"
          : type === "true_false" || type === "true/false"
            ? "true-or-false"
            : type === "blank" || type === "fill_blank" || type === "fill-in-the-blank"
              ? "fill-in-the-blank"
              : type === "mixed"
                ? ""
                : "multiple-choice";
    const subject = String(meta.subject || "").trim();
    lines.push(
      `This exam contains ${questionCount} ${kind ? `${kind} ` : ""}question${questionCount === 1 ? "" : "s"}${subject ? ` on ${subject}` : ""}.`,
    );
  }

  const totalTime = Number(meta.totalTimeMinutes);
  if (Number.isFinite(totalTime) && totalTime > 0) {
    lines.push(`Total time allowed: ${totalTime} minute${totalTime === 1 ? "" : "s"}.`);
  }

  const optionCount = Number(meta.optionCount);
  if (Number.isFinite(optionCount) && optionCount >= 2) {
    const letters = Array.from({ length: Math.min(optionCount, 26) }, (_, index) =>
      String.fromCharCode(65 + index),
    ).join(", ");
    lines.push(`Each question has ${optionCount} options (${letters}). Select the best answer.`);
  }

  const totalMarks = Number(meta.totalMarks);
  if (Number.isFinite(totalMarks) && totalMarks > 0) {
    const perQuestion = Number(meta.marksPerQuestion);
    const suffix =
      Number.isFinite(perQuestion) && perQuestion > 0
        ? ` (${perQuestion} mark${perQuestion === 1 ? "" : "s"} per question)`
        : "";
    lines.push(`Total marks: ${totalMarks}${suffix}.`);
  }

  return lines;
}

export function buildExamInstructionsHtml(meta: ExamInstructionMeta): string {
  return buildExamInstructionLines(meta)
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join("");
}
