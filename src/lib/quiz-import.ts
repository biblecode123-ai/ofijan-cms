import {
  DIFFICULTY_LABELS,
  QUESTION_TYPES,
  draftKey,
  emptyQuestion,
  type Difficulty,
  type OptionDraft,
  type QuestionDraft,
  type StandaloneQuestionType,
} from "@/lib/standalone-quiz-api";

/**
 * Bulk import for the quiz editor: rows from a CSV or Excel sheet, or text
 * pasted from Word. Everything here is pure so it can be tested; reading the
 * file happens in the dialog.
 */

export const IMPORT_LIMIT = 200;

export const SHEET_COLUMNS = [
  "type",
  "question",
  "option_a",
  "option_b",
  "option_c",
  "option_d",
  "option_e",
  "option_f",
  "correct",
  "points",
  "explanation",
  "difficulty",
  "tags",
  "hint",
  "time_limit",
] as const;

/** Example rows for the template, one per question type. */
export const TEMPLATE_ROWS: string[][] = [
  ["single", "What is the powerhouse of the cell?", "Nucleus", "Mitochondria", "Ribosome", "", "", "", "B", "1", "Mitochondria make ATP.", "easy", "cells", "Think about energy.", "30"],
  ["multiple", "Which are prime numbers?", "2", "4", "5", "9", "", "", "A,C", "2", "", "medium", "numbers", "", ""],
  ["true_false", "The heart has four chambers.", "", "", "", "", "", "", "True", "1", "", "easy", "", "", ""],
  ["fill_blank", "Solve $x^2 = 49$ for positive $x$.", "", "", "", "", "", "", "7|seven", "1", "", "", "algebra", "", ""],
  ["ordering", "Put the stages of mitosis in order.", "Prophase", "Metaphase", "Anaphase", "Telophase", "", "", "", "2", "List items in the right order; students see them mixed up.", "hard", "cells", "", "60"],
  ["matching", "Match each organelle with its job.", "Mitochondria => Makes energy", "Ribosome => Makes proteins", "Nucleus => Holds DNA", "", "", "", "", "3", "Write each pair as left => right.", "medium", "cells", "", ""],
];

const csvCell = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** The template as CSV text (opens in Excel and Google Sheets). */
export function templateCsv(): string {
  return [SHEET_COLUMNS as readonly string[], ...TEMPLATE_ROWS].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

const TYPE_ALIASES: Record<string, StandaloneQuestionType> = {
  single: "single_choice",
  one: "single_choice",
  mcq: "single_choice",
  choice: "single_choice",
  multiple: "multiple_choice",
  multi: "multiple_choice",
  several: "multiple_choice",
  tf: "true_false",
  truefalse: "true_false",
  "true/false": "true_false",
  "true or false": "true_false",
  blank: "fill_blank",
  fill: "fill_blank",
  "fill in the blank": "fill_blank",
  short: "fill_blank",
  order: "ordering",
  sequence: "ordering",
  sort: "ordering",
  match: "matching",
  pairs: "matching",
};

export function parseType(text: string): StandaloneQuestionType | null {
  const t = text.trim().toLowerCase().replace(/[-_]+/g, (m) => (m === "_" ? "_" : " "));
  if (!t) return null;
  if ((QUESTION_TYPES as string[]).includes(t)) return t as StandaloneQuestionType;
  return TYPE_ALIASES[t] ?? TYPE_ALIASES[t.replace(/_/g, " ")] ?? TYPE_ALIASES[t.replace(/[\s_]/g, "")] ?? null;
}

function parseDifficulty(text: string): Difficulty {
  const t = text.trim().toLowerCase();
  return t in DIFFICULTY_LABELS ? (t as Difficulty) : "";
}

/** "A", "a, c", "B C", "1,3" -> zero-based indexes. */
export function parseLetters(text: string): number[] {
  const out: number[] = [];
  for (const part of text.split(/[\s,;/&]+|\band\b/i)) {
    const p = part.trim().replace(/[).:]+$/, "");
    if (!p) continue;
    let i = -1;
    if (/^[a-h]$/i.test(p)) i = p.toUpperCase().charCodeAt(0) - 65;
    else if (/^[1-8]$/.test(p)) i = Number(p) - 1;
    if (i >= 0 && !out.includes(i)) out.push(i);
  }
  return out;
}

/** "Mitochondria => Makes energy" -> ["Mitochondria", "Makes energy"]. */
export function splitPair(text: string): [string, string] {
  const at = text.indexOf("=>");
  if (at < 0) return [text.trim(), ""];
  return [text.slice(0, at).trim(), text.slice(at + 2).trim()];
}

const opt = (option_text: string, is_correct = false, match_text = ""): OptionDraft => ({
  key: draftKey(),
  option_text,
  option_image: null,
  is_correct,
  match_text,
});

interface RawQuestion {
  type: string;
  question: string;
  options: string[];
  correct: string;
  points?: string;
  explanation?: string;
  difficulty?: string;
  tags?: string;
  hint?: string;
  time_limit?: string;
}

/** One question from raw cells, or an error message for that row. */
export function buildQuestion(raw: RawQuestion, where: string): QuestionDraft | string {
  const text = raw.question.trim();
  if (!text) return `${where}: the question is empty.`;
  const options = raw.options.map((o) => o.trim()).filter(Boolean);
  const correct = raw.correct.trim();
  let type = parseType(raw.type);
  if (raw.type.trim() && !type) return `${where}: unknown type "${raw.type.trim()}".`;

  if (!type) {
    if (options.length === 0) type = /^(true|false)$/i.test(correct) ? "true_false" : "fill_blank";
    else if (options.every((o) => o.includes("=>"))) type = "matching";
    else type = parseLetters(correct).length > 1 ? "multiple_choice" : "single_choice";
  }

  const q: QuestionDraft = {
    ...emptyQuestion(),
    question_text: text,
    question_type: type,
    explanation: raw.explanation?.trim() ?? "",
    difficulty: parseDifficulty(raw.difficulty ?? ""),
    tags: raw.tags?.trim() ?? "",
    hint: raw.hint?.trim() ?? "",
    time_limit: (raw.time_limit ?? "").trim().replace(/\s*(s|sec|secs|seconds)$/i, ""),
  };
  const points = (raw.points ?? "").trim();
  if (points) {
    const n = Number(points);
    if (!Number.isFinite(n) || n <= 0 || n > 1000) return `${where}: points must be a number from 0.01 to 1000.`;
    q.points = String(n);
  }

  switch (type) {
    case "true_false": {
      const isTrue = /^(t|true|yes|1|a)$/i.test(correct);
      const isFalse = /^(f|false|no|0|b)$/i.test(correct);
      if (!isTrue && !isFalse) return `${where}: write True or False as the answer.`;
      return { ...q, options: [opt("True", isTrue), opt("False", !isTrue)] };
    }
    case "fill_blank": {
      const accepted = correct.split("|").map((a) => a.trim()).filter(Boolean);
      if (!accepted.length) return `${where}: add the accepted answer (separate several with |).`;
      return { ...q, accepted_answers: accepted.slice(0, 10), options: [] };
    }
    case "ordering":
      if (options.length < 2) return `${where}: list at least two items, in the right order.`;
      return { ...q, options: options.map((o) => opt(o)) };
    case "matching": {
      const pairs = options.map(splitPair);
      if (pairs.length < 2) return `${where}: add at least two pairs written as left => right.`;
      if (pairs.some(([l, r]) => !l || !r)) return `${where}: write every pair as left => right.`;
      return { ...q, options: pairs.map(([l, r]) => opt(l, false, r)) };
    }
    default: {
      if (options.length < 2) return `${where}: add at least two answers.`;
      const picks = parseLetters(correct).filter((i) => i < options.length);
      if (!picks.length) {
        // The correct answer may be written out in full.
        const byText = options.findIndex((o) => o.toLowerCase() === correct.toLowerCase());
        if (byText >= 0) picks.push(byText);
      }
      if (!picks.length) return `${where}: say which answer is right, e.g. B or A,C.`;
      if (type === "single_choice" && picks.length > 1) q.question_type = "multiple_choice";
      return { ...q, options: options.map((o, i) => opt(o, picks.includes(i))) };
    }
  }
}

const norm = (h: unknown) =>
  String(h ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

const HEADER_ALIASES: Record<string, string> = {
  question_text: "question",
  text: "question",
  answer: "correct",
  correct_answer: "correct",
  answers: "correct",
  question_type: "type",
  time: "time_limit",
  time_limit_seconds: "time_limit",
  seconds: "time_limit",
  tag: "tags",
};

/**
 * Rows of a sheet (first row is the header) to questions. Option columns are
 * any header starting with "option" or a single letter A to H.
 */
export function rowsToQuestions(rows: unknown[][]): { questions: QuestionDraft[]; errors: string[] } {
  const errors: string[] = [];
  const questions: QuestionDraft[] = [];
  if (!rows.length) return { questions, errors: ["The sheet is empty."] };
  const header = rows[0].map(norm).map((h) => HEADER_ALIASES[h] ?? h);
  const col = (name: string) => header.indexOf(name);
  if (col("question") < 0) return { questions, errors: ['The first row needs a "question" column. Download the template to see the layout.'] };
  const optionCols = header
    .map((h, i) => (/^option(_?[a-h1-8])?$/.test(h) || /^[a-h]$/.test(h) ? i : -1))
    .filter((i) => i >= 0);

  const cell = (row: unknown[], name: string) => {
    const i = col(name);
    return i < 0 ? "" : String(row[i] ?? "").trim();
  };

  rows.slice(1).forEach((row, r) => {
    if (!row.some((c) => String(c ?? "").trim())) return;
    if (questions.length >= IMPORT_LIMIT) {
      if (errors.length === 0 || !errors[errors.length - 1].startsWith("Only")) errors.push(`Only the first ${IMPORT_LIMIT} questions were read.`);
      return;
    }
    const built = buildQuestion(
      {
        type: cell(row, "type"),
        question: cell(row, "question"),
        options: optionCols.map((i) => String(row[i] ?? "")),
        correct: cell(row, "correct"),
        points: cell(row, "points"),
        explanation: cell(row, "explanation"),
        difficulty: cell(row, "difficulty"),
        tags: cell(row, "tags"),
        hint: cell(row, "hint"),
        time_limit: cell(row, "time_limit"),
      },
      `Row ${r + 2}`
    );
    if (typeof built === "string") errors.push(built);
    else questions.push(built);
  });
  if (!questions.length && !errors.length) errors.push("No questions were found under the header row.");
  return { questions, errors };
}

/** Split CSV text into rows, with quoted cells. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cellText = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cellText += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cellText += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cellText);
      cellText = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cellText);
      rows.push(row);
      row = [];
      cellText = "";
    } else cellText += ch;
  }
  if (cellText || row.length) {
    row.push(cellText);
    rows.push(row);
  }
  return rows;
}

const OPTION_LINE = /^\s*\(?([A-Ha-h])[.)]\s+(.*)$/;
const FIELD_LINE = /^\s*(answer|correct|explanation|hint|difficulty|tags?|points?|time|time limit|type)\s*:\s*(.*)$/i;
const NUMBER_LINE = /^\s*(?:q(?:uestion)?\s*)?(\d{1,3})\s*[.):]\s*(.*)$/i;

/**
 * Questions typed or pasted from Word, one block per question:
 *
 *   1. What is the powerhouse of the cell?
 *   A. Nucleus
 *   B. Mitochondria *
 *   Answer: B
 *   Explanation: ...
 *
 * A star before or after an answer marks it correct. "Type:" can say
 * ordering or matching; matching answers are written "left => right".
 */
export function parsePastedQuestions(text: string): { questions: QuestionDraft[]; errors: string[] } {
  const blocks: string[][] = [];
  let current: string[] = [];
  const flush = () => {
    if (current.some((l) => l.trim())) blocks.push(current);
    current = [];
  };
  for (const line of text.replace(/\r\n?/g, "\n").split("\n")) {
    if (NUMBER_LINE.test(line) && current.some((l) => l.trim())) flush();
    if (!line.trim()) {
      // A blank line ends a question once it has answers or fields.
      if (current.some((l) => OPTION_LINE.test(l) || FIELD_LINE.test(l))) flush();
      continue;
    }
    current.push(line);
  }
  flush();

  const questions: QuestionDraft[] = [];
  const errors: string[] = [];
  blocks.forEach((lines, b) => {
    if (questions.length >= IMPORT_LIMIT) return;
    const fields: Record<string, string> = {};
    const options: string[] = [];
    const starred: number[] = [];
    const questionLines: string[] = [];
    let lastField: string | null = null;
    lines.forEach((line) => {
      const option = line.match(OPTION_LINE);
      const field = line.match(FIELD_LINE);
      if (field) {
        let key = field[1].toLowerCase();
        if (key === "correct") key = "answer";
        if (key === "tag") key = "tags";
        if (key === "point") key = "points";
        if (key === "time limit") key = "time";
        fields[key] = field[2].trim();
        lastField = key;
      } else if (option && questionLines.length > 0) {
        let body = option[2].trim();
        if (/^\*/.test(body) || /\*$/.test(body)) {
          starred.push(options.length);
          body = body.replace(/^\*\s*/, "").replace(/\s*\*$/, "");
        }
        options.push(body);
        lastField = null;
      } else if (lastField && questionLines.length > 0) {
        fields[lastField] += "\n" + line.trim();
      } else if (options.length === 0) {
        const numbered = questionLines.length === 0 ? line.match(NUMBER_LINE) : null;
        questionLines.push(numbered ? numbered[2] : line.trim());
      } else {
        // A wrapped answer line continues the previous answer.
        options[options.length - 1] += " " + line.trim();
      }
    });

    const correct = fields.answer ?? starred.map((i) => String.fromCharCode(65 + i)).join(",");
    const built = buildQuestion(
      {
        type: fields.type ?? "",
        question: questionLines.join("\n"),
        options,
        correct,
        points: fields.points,
        explanation: fields.explanation,
        difficulty: fields.difficulty,
        tags: fields.tags,
        hint: fields.hint,
        time_limit: fields.time,
      },
      `Question ${b + 1}`
    );
    if (typeof built === "string") errors.push(built);
    else questions.push(built);
  });
  if (!questions.length && !errors.length) errors.push("No questions were found. Start each question with its number, like 1.");
  return { questions, errors };
}
