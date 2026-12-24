/**
 * Question editor model.
 *
 * Pure functions behind the exam question editor: the draft shape, how a
 * saved question is loaded into a draft, how the question type is switched
 * without losing work, validation, and the payload sent to the Laravel API.
 *
 * The payloads keep the backend contract unchanged (QuestionController
 * store/update in ofijan-backend). Two fields are now filled where they were
 * empty before, because the backend grades from them:
 *  - fill-in-the-blank: `answer` (StudentAnswerController compares the
 *    student's text with question.answer),
 *  - matching, one question per item: `answer` holds the correct option text.
 */

import type { ChartDraft, TableDraft } from "@/lib/standalone-quiz-api";

export type QuestionType = "multiple_choice" | "true_false" | "blank" | "essay" | "matching";

export const QUESTION_TYPES: Array<{ value: QuestionType; label: string; hint: string }> = [
  { value: "multiple_choice", label: "Multiple choice", hint: "One correct option" },
  { value: "true_false", label: "True / False", hint: "Pick True or False" },
  { value: "blank", label: "Fill in the blank", hint: "Typed short answer" },
  { value: "matching", label: "Matching", hint: "Match items to options" },
  { value: "essay", label: "Essay", hint: "Written, marked by hand" },
];

/** The only values the backend accepts for bloom_level. */
export const BLOOM_LEVELS = ["remember", "understand", "apply", "analyze", "evaluate", "create"] as const;
export type BloomLevel = (typeof BLOOM_LEVELS)[number];

/** The only values the backend accepts for difficulty. */
export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

/** Where a blank in a fill-in-the-blank question goes. */
export const BLANK_MARKER = "_____";

export interface ChoiceOption {
  key: string;
  text: string;
  correct: boolean;
}

/** A Column A item of a matching question. answerKey points at a MatchingChoice. */
export interface MatchingItem {
  key: string;
  text: string;
  answerKey: string | null;
  explanation: string;
}

/** A Column B option of a matching question. Its letter is its position. */
export interface MatchingChoice {
  key: string;
  text: string;
}

/**
 * per_item: each Column A item becomes its own question with all Column B
 * options (the CMS's long-standing behaviour).
 * pairs: one question that stores matching_pairs.
 */
export type MatchingFormat = "per_item" | "pairs";

export type PassageMode = "none" | "existing" | "new";

export interface QuestionDraft {
  type: QuestionType;
  text: string;
  options: ChoiceOption[];
  blankAnswer: string;
  essayAnswer: string;
  matchingFormat: MatchingFormat;
  matchingItems: MatchingItem[];
  matchingChoices: MatchingChoice[];
  explanation: string;
  points: number;
  bloomLevel: BloomLevel | "";
  difficulty: Difficulty | "";
  /** The image as the editor holds it: a data: URL (new), a stored path or URL (saved), or null. */
  image: string | null;
  images: string[];
  groupId: number | null;
  /** Structured visual data shared with the standalone-quiz chart/table renderers. */
  chart: ChartDraft | null;
  table: TableDraft | null;
  passageMode: PassageMode;
  passageId: number | null;
  newPassageTitle: string;
  newPassageContent: string;
}

let keySeed = 0;
/** A stable React key for a new row. */
export function newKey(prefix = "k"): string {
  keySeed += 1;
  return `${prefix}-${Date.now().toString(36)}-${keySeed}`;
}

export function optionLetter(index: number): string {
  // A..Z, then AA, AB... (matching rarely goes past Z, but never collide).
  let n = index;
  let out = "";
  do {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return out;
}

export function emptyChoiceOptions(count = 4): ChoiceOption[] {
  return Array.from({ length: count }, () => ({ key: newKey("opt"), text: "", correct: false }));
}

export function trueFalseOptions(correct: "true" | "false" | null = null): ChoiceOption[] {
  return [
    { key: newKey("opt"), text: "True", correct: correct === "true" },
    { key: newKey("opt"), text: "False", correct: correct === "false" },
  ];
}

export function emptyMatchingItems(count = 3): MatchingItem[] {
  return Array.from({ length: count }, () => ({ key: newKey("item"), text: "", answerKey: null, explanation: "" }));
}

export function emptyMatchingChoices(count = 4): MatchingChoice[] {
  return Array.from({ length: count }, () => ({ key: newKey("choice"), text: "" }));
}

export function createEmptyDraft(type: QuestionType = "multiple_choice", points = 1): QuestionDraft {
  return {
    type,
    text: "",
    options: type === "true_false" ? trueFalseOptions() : emptyChoiceOptions(),
    blankAnswer: "",
    essayAnswer: "",
    matchingFormat: "per_item",
    matchingItems: emptyMatchingItems(),
    matchingChoices: emptyMatchingChoices(),
    explanation: "",
    points: points > 0 ? Math.floor(points) : 1,
    bloomLevel: "",
    difficulty: "",
    image: null,
    images: [],
    groupId: null,
    chart: null,
    table: null,
    passageMode: "none",
    passageId: null,
    newPassageTitle: "",
    newPassageContent: "",
  };
}

function isTrueFalseText(text: string): "true" | "false" | null {
  const t = text.trim().toLowerCase();
  if (t === "true") return "true";
  if (t === "false") return "false";
  return null;
}

/**
 * Switch the question type, keeping everything that still applies.
 * The question text, explanation, settings and passage always stay. Choice
 * options are kept when moving between multiple choice and other types, so a
 * misclick on the type picker never throws work away.
 */
export function changeQuestionType(draft: QuestionDraft, type: QuestionType): QuestionDraft {
  if (draft.type === type) return draft;
  const next: QuestionDraft = { ...draft, type };

  if (type === "true_false") {
    // Carry a True/False pick over if the options already were True/False.
    const picked = draft.options.find((o) => o.correct);
    const pickedTf = picked ? isTrueFalseText(picked.text) : null;
    next.options = trueFalseOptions(pickedTf);
  } else if (type === "multiple_choice") {
    const wasTrueFalse =
      draft.options.length === 2 &&
      isTrueFalseText(draft.options[0].text) === "true" &&
      isTrueFalseText(draft.options[1].text) === "false";
    const hasContent = draft.options.some((o) => o.text.trim());
    if (wasTrueFalse || !hasContent) {
      next.options = emptyChoiceOptions();
    }
  }
  return next;
}

// ---------------------------------------------------------------------------
// Loading a saved question
// ---------------------------------------------------------------------------

export interface SavedQuestionLike {
  question_text?: string | null;
  question_type?: string | null;
  options?: Array<{ id?: number; option_text?: string | null; is_correct?: boolean | number | null }> | null;
  matching_pairs?: Array<{ left_item?: string | null; right_item?: string | null }> | null;
  answer?: string | null;
  explanation?: string | null;
  points?: number | null;
  bloom_level?: string | null;
  difficulty?: string | null;
  question_image?: string | null;
  images?: Array<{ image_url?: string | null; url?: string | null }>;
  group_id?: number | null;
  visualization_data?: { chart?: any; table?: any } | null;
  passage_id?: number | null;
}

const VALID_TYPES: QuestionType[] = ["multiple_choice", "true_false", "blank", "essay", "matching"];

function normaliseType(raw: string | null | undefined): QuestionType {
  const t = (raw || "").toLowerCase();
  if (t === "mcq") return "multiple_choice";
  return (VALID_TYPES as string[]).includes(t) ? (t as QuestionType) : "multiple_choice";
}

function truthy(v: unknown): boolean {
  return v === true || v === 1 || v === "1" || v === "true";
}

/** Turn a question from the API into an editor draft, losing nothing. */
export function draftFromQuestion(q: SavedQuestionLike): QuestionDraft {
  const type = normaliseType(q.question_type);
  const draft = createEmptyDraft(type, Number(q.points) || 1);
  draft.text = q.question_text || "";
  draft.explanation = q.explanation || "";
  draft.bloomLevel = (BLOOM_LEVELS as readonly string[]).includes((q.bloom_level || "").toLowerCase())
    ? ((q.bloom_level || "").toLowerCase() as BloomLevel)
    : "";
  draft.difficulty = (DIFFICULTIES as readonly string[]).includes((q.difficulty || "").toLowerCase())
    ? ((q.difficulty || "").toLowerCase() as Difficulty)
    : "";
  draft.image = q.question_image || null;
  draft.images = Array.isArray(q.images) ? q.images.map((image) => image.image_url || image.url || "").filter(Boolean) : [];
  draft.groupId = q.group_id ?? null;
  const visual = q.visualization_data || {};
  if (visual.chart && Array.isArray(visual.chart.labels) && Array.isArray(visual.chart.series)) {
    draft.chart = {
      type: visual.chart.type || "bar",
      title: visual.chart.title || "",
      x_label: visual.chart.x_label || "",
      y_label: visual.chart.y_label || "",
      labels: visual.chart.labels.map((value: unknown) => String(value ?? "")),
      series: visual.chart.series.map((series: any, index: number) => ({
        name: String(series?.name || `Series ${index + 1}`),
        values: Array.isArray(series?.values) ? series.values.map((value: unknown) => String(value ?? "")) : [],
      })),
    };
  }
  if (visual.table && (Array.isArray(visual.table.headers) || Array.isArray(visual.table.rows))) {
    draft.table = {
      caption: visual.table.caption || "",
      headers: Array.isArray(visual.table.headers) ? visual.table.headers.map((value: unknown) => String(value ?? "")) : [],
      rows: Array.isArray(visual.table.rows) ? visual.table.rows.map((row: unknown[]) => row.map((value) => String(value ?? ""))) : [],
    };
  }
  if (q.passage_id) {
    draft.passageMode = "existing";
    draft.passageId = Number(q.passage_id);
  }

  const savedOptions = (q.options || []).map((o) => ({
    key: newKey("opt"),
    text: o.option_text || "",
    correct: truthy(o.is_correct),
  }));

  switch (type) {
    case "multiple_choice":
      draft.options = savedOptions.length > 0 ? savedOptions : emptyChoiceOptions();
      break;
    case "true_false": {
      const picked = savedOptions.find((o) => o.correct);
      let tf = picked ? isTrueFalseText(picked.text) : null;
      if (!tf && q.answer) tf = isTrueFalseText(q.answer);
      draft.options = trueFalseOptions(tf);
      break;
    }
    case "blank":
      draft.blankAnswer =
        (q.answer || "").trim() ||
        savedOptions.find((o) => o.correct && o.text.trim())?.text ||
        savedOptions.find((o) => o.text.trim())?.text ||
        "";
      break;
    case "essay":
      draft.essayAnswer = q.answer || "";
      break;
    case "matching": {
      const pairs = (q.matching_pairs || []).filter((p) => (p.left_item || "").trim());
      if (pairs.length > 0) {
        // One question holding pairs.
        draft.matchingFormat = "pairs";
        const choices: MatchingChoice[] = [];
        const items: MatchingItem[] = pairs.map((p) => {
          const right = (p.right_item || "").trim();
          let choice = choices.find((c) => c.text.trim() === right);
          if (!choice && right) {
            choice = { key: newKey("choice"), text: right };
            choices.push(choice);
          }
          return { key: newKey("item"), text: p.left_item || "", answerKey: choice?.key ?? null, explanation: "" };
        });
        draft.matchingItems = items;
        draft.matchingChoices = choices.length > 0 ? choices : emptyMatchingChoices();
      } else {
        // One Column A item saved as its own question with all options.
        draft.matchingFormat = "per_item";
        const choices: MatchingChoice[] = savedOptions.length
          ? savedOptions.map((o) => ({ key: o.key, text: o.text }))
          : emptyMatchingChoices();
        const correct = savedOptions.find((o) => o.correct);
        draft.matchingChoices = choices;
        draft.matchingItems = [
          {
            key: newKey("item"),
            text: q.question_text || "",
            answerKey: correct ? correct.key : null,
            explanation: q.explanation || "",
          },
        ];
      }
      break;
    }
  }
  return draft;
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

export type DraftField =
  | "text"
  | "options"
  | "correct"
  | "blankAnswer"
  | "matchingItems"
  | "matchingChoices"
  | "matchingAnswers"
  | "points"
  | "passage";

export interface DraftIssue {
  field: DraftField;
  message: string;
}

function norm(s: string): string {
  return s.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Everything that must be fixed before the draft can be saved. */
export function validateDraft(draft: QuestionDraft): DraftIssue[] {
  const issues: DraftIssue[] = [];

  if (draft.type !== "matching" && !draft.text.trim() && !draft.image) {
    issues.push({ field: "text", message: "Write the question, or add a question image." });
  }

  if (!Number.isFinite(draft.points) || draft.points < 1 || !Number.isInteger(draft.points)) {
    issues.push({ field: "points", message: "Points must be a whole number of 1 or more." });
  }

  if (draft.passageMode === "existing" && !draft.passageId) {
    issues.push({ field: "passage", message: "Choose a passage, or set the passage to None." });
  }
  if (draft.passageMode === "new" && !draft.newPassageContent.trim()) {
    issues.push({ field: "passage", message: "Write the new passage's text." });
  }

  if (draft.type === "multiple_choice") {
    const filled = draft.options.filter((o) => o.text.trim());
    if (filled.length < 2) {
      issues.push({ field: "options", message: "Add at least two answer options." });
    }
    const seen = new Set<string>();
    for (const o of filled) {
      const n = norm(o.text);
      if (seen.has(n)) {
        issues.push({ field: "options", message: `Two options say "${o.text.trim()}". Each option must be different.` });
        break;
      }
      seen.add(n);
    }
    const correct = draft.options.filter((o) => o.correct);
    if (correct.length === 0) {
      issues.push({ field: "correct", message: "Mark the correct option." });
    } else if (correct.some((o) => !o.text.trim())) {
      issues.push({ field: "correct", message: "The option marked correct is empty." });
    }
  }

  if (draft.type === "true_false" && !draft.options.some((o) => o.correct)) {
    issues.push({ field: "correct", message: "Choose whether the answer is True or False." });
  }

  if (draft.type === "blank") {
    if (!draft.blankAnswer.trim()) {
      issues.push({ field: "blankAnswer", message: "Write the correct answer for the blank." });
    }
  }

  if (draft.type === "matching") {
    const items = draft.matchingItems.filter((i) => i.text.trim());
    const choices = draft.matchingChoices.filter((c) => c.text.trim());
    if (items.length === 0) {
      issues.push({ field: "matchingItems", message: "Add at least one item to match (Column A)." });
    }
    if (choices.length < 2) {
      issues.push({ field: "matchingChoices", message: "Add at least two options (Column B)." });
    }
    const seen = new Set<string>();
    for (const c of choices) {
      const n = norm(c.text);
      if (seen.has(n)) {
        issues.push({ field: "matchingChoices", message: `Two options say "${c.text.trim()}". Each option must be different.` });
        break;
      }
      seen.add(n);
    }
    const filledChoiceKeys = new Set(choices.map((c) => c.key));
    const unanswered = items.filter((i) => !i.answerKey || !filledChoiceKeys.has(i.answerKey));
    if (items.length > 0 && unanswered.length > 0) {
      issues.push({
        field: "matchingAnswers",
        message:
          unanswered.length === 1
            ? "Pick the matching option for every item. One item has none."
            : `Pick the matching option for every item. ${unanswered.length} items have none.`,
      });
    }
  }

  return issues;
}

// ---------------------------------------------------------------------------
// Payloads
// ---------------------------------------------------------------------------

export interface PayloadContext {
  examId: number;
  userId?: number | string | null;
  passageId: number | null;
  /** Curriculum the question inherits from its exam. */
  courseId?: number | null;
  chapterId?: number | null;
  topicId?: number | null;
  /** The image the question had when it was loaded (edit mode). */
  originalImage?: string | null;
  isEdit: boolean;
}

export type QuestionPayload = Record<string, unknown>;

function base(draft: QuestionDraft, ctx: PayloadContext): QuestionPayload {
  const payload: QuestionPayload = {
    question_type: draft.type,
    exam_id: ctx.examId,
    points: draft.points > 0 ? Math.floor(draft.points) : 1,
    explanation: draft.explanation.trim() || null,
    bloom_level: draft.bloomLevel || null,
    difficulty: draft.difficulty || null,
    approved: true,
    passage_id: ctx.passageId,
  };
  if (!ctx.isEdit && ctx.userId) payload.created_by = ctx.userId;
  if (ctx.courseId) payload.course_id = ctx.courseId;
  if (ctx.chapterId) payload.chapter_id = ctx.chapterId;
  if (ctx.topicId) payload.topic_id = ctx.topicId;
  if (draft.groupId) payload.group_id = draft.groupId;

  const chart = chartDraftToSpec(draft.chart);
  const table = tableDraftToSpec(draft.table);
  if (chart || table) {
    payload.visualization_type = chart && table ? "chart_table" : chart ? "chart" : "table";
    payload.visualization_data = { chart, table };
  } else if (ctx.isEdit) {
    payload.visualization_type = null;
    payload.visualization_data = null;
  }

  const imagesData = draft.images.filter((image) => image.startsWith("data:image/"));
  const imagesKeep = draft.images.filter((image) => !image.startsWith("data:"));
  if (imagesData.length > 0 || ctx.isEdit) {
    payload.images_data = imagesData;
    payload.images_keep = imagesKeep;
    payload.replace_images = true;
  }

  // Image: send a new upload; send null to remove a saved one; otherwise leave it.
  if (draft.image && draft.image.startsWith("data:image")) {
    payload.question_image = draft.image;
  } else if (!draft.image && ctx.isEdit && ctx.originalImage) {
    payload.question_image = null;
  }

  // Standard exam questions use the same chart/table specifications as
  // standalone quizzes, stored in Question.visualization_data.
  const chart = draft.chart ? {
    ...draft.chart,
    labels: draft.chart.labels.map((label) => label.trim()).filter(Boolean),
    series: draft.chart.series.map((series) => ({
      name: series.name.trim(),
      values: series.values.map((value) => {
        const number = Number(value);
        return Number.isFinite(number) ? number : 0;
      }),
    })),
  } : null;
  const table = draft.table ? {
    caption: draft.table.caption.trim(),
    headers: draft.table.headers.map((header) => header.trim()),
    rows: draft.table.rows.map((row) => row.map((cell) => cell.trim())).filter((row) => row.some(Boolean)),
  } : null;
  payload.visualization_type = chart && table ? "chart_table" : chart ? "chart" : table ? "table" : null;
  payload.visualization_data = chart || table ? { ...(chart ? { chart } : {}), ...(table ? { table } : {}) } : null;

  const imagesData = draft.images.filter((image) => image.startsWith("data:image/"));
  const imagesKeep = draft.images.filter((image) => !image.startsWith("data:"));
  if (imagesData.length > 0 || ctx.isEdit) {
    payload.images_data = imagesData;
    payload.images_keep = imagesKeep;
    payload.replace_images = true;
  }
  return payload;
}

/** The text sent for a question with an image but no words (the API requires question_text). */
export const IMAGE_ONLY_TEXT = "Image-based question";

/**
 * The payloads to send. Every type gives one payload except matching in
 * per_item format, which gives one question per Column A item.
 */
export function buildQuestionPayloads(draft: QuestionDraft, ctx: PayloadContext): QuestionPayload[] {
  const payload = base(draft, ctx);
  const text = draft.text.trim() || (draft.image ? IMAGE_ONLY_TEXT : "");

  switch (draft.type) {
    case "multiple_choice":
    case "true_false":
      return [
        {
          ...payload,
          question_text: text,
          options: draft.options
            .filter((o) => o.text.trim())
            .map((o) => ({ option_text: o.text.trim(), is_correct: !!o.correct })),
          answer: null,
        },
      ];
    case "blank": {
      const answer = draft.blankAnswer.trim();
      return [
        {
          ...payload,
          question_text: text,
          answer,
          options: [{ option_text: answer, is_correct: true }],
        },
      ];
    }
    case "essay":
      return [{ ...payload, question_text: text, answer: draft.essayAnswer.trim() || null }];
    case "matching": {
      const choices = draft.matchingChoices.filter((c) => c.text.trim());
      const items = draft.matchingItems.filter((i) => i.text.trim());
      if (draft.matchingFormat === "pairs") {
        const pairs = items
          .map((i) => ({
            left_item: i.text.trim(),
            right_item: choices.find((c) => c.key === i.answerKey)?.text.trim() || "",
          }))
          .filter((p) => p.left_item && p.right_item);
        return [
          {
            ...payload,
            question_text: text || "Match each item with its correct option.",
            matching_pairs: pairs,
          },
        ];
      }
      return items.map((item) => {
        const correct = choices.find((c) => c.key === item.answerKey);
        return {
          ...payload,
          question_text: item.text.trim(),
          explanation: item.explanation.trim() || payload.explanation,
          options: choices.map((c) => ({ option_text: c.text.trim(), is_correct: c.key === item.answerKey })),
          answer: correct ? correct.text.trim() : null,
        };
      });
    }
  }
}

/** True when two drafts hold the same content (used for the unsaved-changes guard). */
export function draftsEqual(a: QuestionDraft, b: QuestionDraft): boolean {
  const strip = (d: QuestionDraft) =>
    JSON.stringify({
      ...d,
      options: d.options.map((o) => [o.text, o.correct]),
      matchingItems: d.matchingItems.map((i) => [i.text, d.matchingChoices.findIndex((c) => c.key === i.answerKey), i.explanation]),
      matchingChoices: d.matchingChoices.map((c) => c.text),
    });
  return strip(a) === strip(b);
}

/** Pull the id out of the many response shapes the question endpoints use. */
export function extractSavedId(response: unknown): number | null {
  const r: any = response;
  if (!r) return null;
  if (Array.isArray(r)) return extractSavedId(r[0]);
  const id = r.id ?? r.data?.id ?? r.question?.id ?? r.questions?.[0]?.id ?? r.data?.[0]?.id;
  const n = Number(id);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * True when the answer part of two drafts is the same. On edit the editor
 * leaves options and matching pairs out of the update when they haven't
 * changed, because the backend deletes and recreates them on every update,
 * which gives the options new ids and breaks any shuffle rule that points
 * at them.
 */
export function answersEqual(a: QuestionDraft, b: QuestionDraft): boolean {
  if (a.type !== b.type) return false;
  const opts = (d: QuestionDraft) => d.options.filter((o) => o.text.trim()).map((o) => [o.text.trim(), !!o.correct]);
  const matching = (d: QuestionDraft) => ({
    format: d.matchingFormat,
    choices: d.matchingChoices.filter((c) => c.text.trim()).map((c) => c.text.trim()),
    items: d.matchingItems
      .filter((i) => i.text.trim())
      .map((i) => [i.text.trim(), d.matchingChoices.find((c) => c.key === i.answerKey)?.text.trim() ?? null]),
  });
  switch (a.type) {
    case "multiple_choice":
    case "true_false":
      return JSON.stringify(opts(a)) === JSON.stringify(opts(b));
    case "blank":
      return a.blankAnswer.trim() === b.blankAnswer.trim();
    case "matching":
      return JSON.stringify(matching(a)) === JSON.stringify(matching(b));
    default:
      return true;
  }
}
