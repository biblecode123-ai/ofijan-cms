import { fetchApi } from "@/lib/api";
import { CHART_LIMITS, type QuizChartSpec, type QuizChartType, type QuizMedia, type QuizTableSpec } from "@/lib/quiz-chart";

/**
 * Standalone quizzes (backend: /api/v1/admin/standalone-quizzes).
 * A quiz may belong to a league; its XP then counts toward that league's
 * XP, daily streak and leaderboard, with the rules on Admin > Quiz Rules.
 */

export type StandaloneQuestionType = "single_choice" | "multiple_choice" | "true_false" | "fill_blank";

export const QUESTION_TYPE_LABELS: Record<StandaloneQuestionType, string> = {
  single_choice: "One correct answer",
  multiple_choice: "Several correct answers",
  true_false: "True or false",
  fill_blank: "Fill in the blank",
};

export interface StandaloneQuizOption {
  id?: number;
  option_text: string;
  /** Stored path, e.g. "standalone-quizzes/x.png". */
  option_image?: string | null;
  is_correct: boolean;
  sort_order?: number;
}

export interface StandaloneQuizQuestion {
  id?: number;
  question_text: string;
  question_image?: string | null;
  passage_title?: string | null;
  passage?: string | null;
  media?: QuizMedia | null;
  accepted_answers?: string[] | null;
  explanation?: string | null;
  question_type: StandaloneQuestionType;
  points: number | string;
  sort_order?: number;
  options: StandaloneQuizOption[];
}

export interface StandaloneQuizLeague {
  id: number;
  name: string;
  slug?: string;
}

export interface StandaloneQuiz {
  id: number;
  title: string;
  slug: string;
  description?: string | null;
  instructions?: string | null;
  status: "draft" | "published" | "archived";
  quiz_type: string;
  league_id?: number | null;
  league?: StandaloneQuizLeague | null;
  duration_seconds?: number | null;
  max_attempts?: number | null;
  xp_reward?: number | null;
  shuffle_questions?: boolean;
  shuffle_options?: boolean;
  show_correct_answers?: boolean;
  show_explanations?: boolean;
  starts_at?: string | null;
  ends_at?: string | null;
  published_at?: string | null;
  created_at?: string;
  questions_count?: number;
  attempts_count?: number;
  questions?: StandaloneQuizQuestion[];
}

export interface StandaloneQuizPayload {
  title: string;
  description?: string | null;
  instructions?: string | null;
  league_id?: number | null;
  duration_seconds?: number | null;
  max_attempts?: number | null;
  xp_reward?: number;
  shuffle_questions?: boolean;
  shuffle_options?: boolean;
  show_correct_answers?: boolean;
  show_explanations?: boolean;
  starts_at?: string | null;
  ends_at?: string | null;
  questions?: QuestionPayload[];
}

export interface QuestionPayload {
  question_text: string;
  question_image: string | null;
  passage_title: string | null;
  passage: string | null;
  media: QuizMedia | null;
  accepted_answers: string[];
  explanation: string | null;
  question_type: StandaloneQuestionType;
  points: number;
  options: Array<{ option_text: string; option_image: string | null; is_correct: boolean }>;
}

export interface StandaloneQuizReport {
  quiz: { id: number; title: string };
  summary: { attempts: number; unique_students: number; average_score: number; average_percentage: number };
  questions: Array<{
    question_id: number;
    question_text: string;
    responses: number;
    correct_responses: number;
    accuracy_percentage: number;
  }>;
}

export interface StandaloneQuizPage {
  data: StandaloneQuiz[];
  current_page: number;
  last_page: number;
  total: number;
  per_page: number;
}

/** fetchApi already unwraps { success, data }; tolerate either shape. */
function unwrap<T>(value: unknown): T {
  if (value && typeof value === "object" && "success" in (value as Record<string, unknown>) && "data" in (value as Record<string, unknown>)) {
    return (value as { data: T }).data;
  }
  return value as T;
}

function toPage(value: unknown): StandaloneQuizPage {
  const raw = unwrap<unknown>(value);
  if (Array.isArray(raw)) {
    return { data: raw as StandaloneQuiz[], current_page: 1, last_page: 1, total: raw.length, per_page: raw.length };
  }
  const page = (raw ?? {}) as Partial<StandaloneQuizPage>;
  return {
    data: Array.isArray(page.data) ? page.data : [],
    current_page: Number(page.current_page ?? 1),
    last_page: Number(page.last_page ?? 1),
    total: Number(page.total ?? (Array.isArray(page.data) ? page.data.length : 0)),
    per_page: Number(page.per_page ?? 20),
  };
}

const BASE = "/admin/standalone-quizzes";

export const standaloneQuizApi = {
  list: async (params: { search?: string; status?: string; league_id?: number | string; page?: number } = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value) !== "") query.set(key, String(value));
    });
    const qs = query.toString();
    return toPage(await fetchApi<unknown>(`${BASE}${qs ? `?${qs}` : ""}`));
  },
  get: async (id: number) => unwrap<StandaloneQuiz>(await fetchApi<unknown>(`${BASE}/${id}`)),
  create: async (payload: StandaloneQuizPayload) =>
    unwrap<StandaloneQuiz>(await fetchApi<unknown>(BASE, { method: "POST", body: JSON.stringify(payload) })),
  update: async (id: number, payload: Partial<StandaloneQuizPayload>) =>
    unwrap<StandaloneQuiz>(await fetchApi<unknown>(`${BASE}/${id}`, { method: "PUT", body: JSON.stringify(payload) })),
  publish: async (id: number) =>
    unwrap<StandaloneQuiz>(await fetchApi<unknown>(`${BASE}/${id}/publish`, { method: "POST" })),
  report: async (id: number) => unwrap<StandaloneQuizReport>(await fetchApi<unknown>(`${BASE}/${id}/report`)),
  remove: async (id: number) => {
    await fetchApi<unknown>(`${BASE}/${id}`, { method: "DELETE" });
  },
};

/* ---------- pure helpers (unit tested) ---------- */

export interface OptionDraft {
  key: string;
  option_text: string;
  /** A stored path or a new data URL from the image picker. */
  option_image: string | null;
  is_correct: boolean;
}

export interface ChartDraft {
  type: QuizChartType;
  title: string;
  x_label: string;
  y_label: string;
  labels: string[];
  /** Values stay as typed text until the quiz is saved. */
  series: Array<{ name: string; values: string[] }>;
}

export interface TableDraft {
  caption: string;
  headers: string[];
  rows: string[][];
}

export interface QuestionDraft {
  key: string;
  question_text: string;
  question_image: string | null;
  passage_title: string;
  passage: string;
  chart: ChartDraft | null;
  table: TableDraft | null;
  accepted_answers: string[];
  explanation: string;
  question_type: StandaloneQuestionType;
  points: string;
  options: OptionDraft[];
}

let draftCounter = 0;
export const draftKey = () => `d${Date.now().toString(36)}${(draftCounter++).toString(36)}`;

const option = (option_text = "", is_correct = false, option_image: string | null = null): OptionDraft => ({
  key: draftKey(),
  option_text,
  option_image,
  is_correct,
});

export function emptyQuestion(): QuestionDraft {
  return {
    key: draftKey(),
    question_text: "",
    question_image: null,
    passage_title: "",
    passage: "",
    chart: null,
    table: null,
    accepted_answers: [""],
    explanation: "",
    question_type: "single_choice",
    points: "1",
    options: [true, false, false, false].map((correct) => option("", correct)),
  };
}

export function emptyChart(): ChartDraft {
  return {
    type: "bar",
    title: "",
    x_label: "",
    y_label: "",
    labels: ["", "", ""],
    series: [{ name: "Series 1", values: ["", "", ""] }],
  };
}

export function emptyTable(): TableDraft {
  return { caption: "", headers: ["", ""], rows: [["", ""], ["", ""]] };
}

/** A copy with new keys, for "Duplicate question". */
export function duplicateQuestion(q: QuestionDraft): QuestionDraft {
  return {
    ...q,
    key: draftKey(),
    accepted_answers: [...q.accepted_answers],
    chart: q.chart ? { ...q.chart, labels: [...q.chart.labels], series: q.chart.series.map((s) => ({ ...s, values: [...s.values] })) } : null,
    table: q.table ? { ...q.table, headers: [...q.table.headers], rows: q.table.rows.map((r) => [...r]) } : null,
    options: q.options.map((o) => ({ ...o, key: draftKey() })),
  };
}

/**
 * Switch a question's type and keep what still makes sense: true or false
 * gets fixed True and False answers, one correct answer keeps only the first
 * correct mark, and choice types get blank answers back if they had none.
 */
export function changeQuestionType(q: QuestionDraft, type: StandaloneQuestionType): QuestionDraft {
  if (type === q.question_type) return q;
  if (type === "true_false") {
    const wasTrue = q.question_type === "true_false" ? q.options[0]?.is_correct ?? true : true;
    return { ...q, question_type: type, options: [option("True", wasTrue), option("False", !wasTrue)] };
  }
  if (type === "fill_blank") {
    return { ...q, question_type: type, accepted_answers: q.accepted_answers.length ? q.accepted_answers : [""] };
  }
  let options = q.options;
  if (q.question_type === "true_false" || options.length < 2) {
    options = [true, false, false, false].map((correct) => option("", correct));
  }
  if (type === "single_choice") {
    let seen = false;
    options = options.map((o) => {
      const keep = o.is_correct && !seen;
      if (keep) seen = true;
      return { ...o, is_correct: keep };
    });
    if (!seen && options[0]) options = options.map((o, i) => ({ ...o, is_correct: i === 0 }));
  }
  return { ...q, question_type: type, options };
}

function chartToDraft(chart: QuizChartSpec | null | undefined): ChartDraft | null {
  if (!chart) return null;
  const labels = (chart.labels ?? []).map(String);
  return {
    type: chart.type === "line" || chart.type === "pie" ? chart.type : "bar",
    title: chart.title ?? "",
    x_label: chart.x_label ?? "",
    y_label: chart.y_label ?? "",
    labels,
    series: (chart.series ?? []).map((s) => ({
      name: s.name ?? "",
      values: labels.map((_, i) => (s.values?.[i] === undefined || s.values?.[i] === null ? "" : String(s.values[i]))),
    })),
  };
}

function tableToDraft(table: QuizTableSpec | null | undefined): TableDraft | null {
  if (!table) return null;
  const rows = (table.rows ?? []).map((r) => r.map(String));
  const columns = Math.max(table.headers?.length ?? 0, ...rows.map((r) => r.length), 1);
  const fit = (cells: string[]) => Array.from({ length: columns }, (_, i) => cells[i] ?? "");
  return { caption: table.caption ?? "", headers: fit((table.headers ?? []).map(String)), rows: rows.map(fit) };
}

export function questionToDraft(q: StandaloneQuizQuestion): QuestionDraft {
  const type: StandaloneQuestionType = (["single_choice", "multiple_choice", "true_false", "fill_blank"] as const).includes(
    q.question_type
  )
    ? q.question_type
    : "single_choice";
  return {
    key: draftKey(),
    question_text: q.question_text ?? "",
    question_image: q.question_image || null,
    passage_title: q.passage_title ?? "",
    passage: q.passage ?? "",
    chart: chartToDraft(q.media?.chart),
    table: tableToDraft(q.media?.table),
    accepted_answers: q.accepted_answers?.length ? [...q.accepted_answers] : [""],
    explanation: q.explanation ?? "",
    question_type: type,
    points: String(Number(q.points ?? 1) || 1),
    options: (q.options ?? []).map((o) => option(o.option_text ?? "", !!o.is_correct, o.option_image || null)),
  };
}

const filledOption = (o: OptionDraft) => !!o.option_text.trim() || !!o.option_image;
const isNumber = (v: string) => v.trim() !== "" && Number.isFinite(Number(v.trim()));
const badImage = (value: string | null) => !!value && /^data:image\/svg/i.test(value);

/** Problems with a chart, or [] when it is complete (null chart: none). */
export function chartProblems(chart: ChartDraft | null): string[] {
  if (!chart) return [];
  const problems: string[] = [];
  const labels = chart.labels.filter((l) => l.trim());
  if (labels.length === 0) problems.push("its chart needs at least one label");
  if (chart.labels.length > CHART_LIMITS.labels) problems.push(`its chart can have at most ${CHART_LIMITS.labels} labels`);
  if (chart.series.length === 0) problems.push("its chart needs a data series");
  const values = chart.series.flatMap((s) => chart.labels.map((_, i) => s.values[i] ?? ""));
  if (values.some((v) => v.trim() !== "" && !isNumber(v))) problems.push("its chart values must be numbers");
  if (chart.type === "pie") {
    if (chart.labels.length > CHART_LIMITS.pieSlices) problems.push(`its pie chart can have at most ${CHART_LIMITS.pieSlices} slices`);
    const first = chart.series[0]?.values.slice(0, chart.labels.length).map((v) => Number(v || 0)) ?? [];
    if (first.some((v) => v < 0) || first.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0) <= 0) {
      problems.push("its pie chart needs positive values");
    }
  }
  return problems;
}

/** Problems that would stop the quiz from being published, per question (1-based). */
export function validateQuestions(questions: QuestionDraft[]): string[] {
  const problems: string[] = [];
  if (questions.length === 0) problems.push("Add at least one question.");
  questions.forEach((q, i) => {
    const n = i + 1;
    if (!q.question_text.trim()) problems.push(`Question ${n} has no text.`);
    if (q.question_type === "fill_blank") {
      if (!q.accepted_answers.some((a) => a.trim())) problems.push(`Question ${n} needs at least one accepted answer.`);
    } else {
      const filled = q.options.filter(filledOption);
      const correct = filled.filter((o) => o.is_correct).length;
      if (filled.length < 2) problems.push(`Question ${n} needs at least two answers.`);
      if ((q.question_type === "single_choice" || q.question_type === "true_false") && correct !== 1) {
        problems.push(`Question ${n} needs exactly one correct answer.`);
      }
      if (q.question_type === "multiple_choice" && correct < 1) problems.push(`Question ${n} needs at least one correct answer.`);
    }
    if (badImage(q.question_image) || q.options.some((o) => badImage(o.option_image))) {
      problems.push(`Question ${n} has an SVG image; use PNG, JPG, GIF or WebP.`);
    }
    chartProblems(q.chart).forEach((p) => problems.push(`Question ${n}: ${p}.`));
    const points = Number(q.points);
    if (!Number.isFinite(points) || points <= 0 || points > 1000) problems.push(`Question ${n} needs points between 0.01 and 1000.`);
  });
  return problems;
}

export function chartDraftToSpec(chart: ChartDraft | null): QuizChartSpec | null {
  if (!chart) return null;
  // Drop trailing blank labels (with their values), keep the rest in place.
  let count = chart.labels.length;
  while (count > 0 && !chart.labels[count - 1].trim()) count--;
  if (count === 0) return null;
  return {
    type: chart.type,
    title: chart.title.trim(),
    x_label: chart.x_label.trim(),
    y_label: chart.y_label.trim(),
    labels: chart.labels.slice(0, count).map((l) => l.trim()),
    series: chart.series.map((s, i) => ({
      name: s.name.trim() || `Series ${i + 1}`,
      values: chart.labels.slice(0, count).map((_, j) => (isNumber(s.values[j] ?? "") ? Number(s.values[j]) : 0)),
    })),
  };
}

function tableToPayload(table: TableDraft | null): QuizTableSpec | null {
  if (!table) return null;
  const rows = table.rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some(Boolean));
  const headers = table.headers.map((h) => h.trim());
  if (rows.length === 0 && !headers.some(Boolean)) return null;
  return { caption: table.caption.trim(), headers: headers.some(Boolean) ? headers : [], rows };
}

/** Drafts to the API shape: blank answers dropped, points as numbers. */
export function draftsToPayload(questions: QuestionDraft[]): QuestionPayload[] {
  return questions.map((q) => {
    const chart = chartDraftToSpec(q.chart);
    const table = tableToPayload(q.table);
    const media = chart || table ? { ...(chart ? { chart } : {}), ...(table ? { table } : {}) } : null;
    const blank = q.question_type === "fill_blank";
    return {
      question_text: q.question_text.trim(),
      question_image: q.question_image || null,
      passage_title: q.passage_title.trim() || null,
      passage: q.passage.trim() || null,
      media,
      accepted_answers: blank ? q.accepted_answers.map((a) => a.trim()).filter(Boolean) : [],
      explanation: q.explanation.trim() || null,
      question_type: q.question_type,
      points: Number(q.points) || 1,
      options: blank
        ? []
        : q.options
            .filter(filledOption)
            .map((o) => ({ option_text: o.option_text.trim(), option_image: o.option_image || null, is_correct: o.is_correct })),
    };
  });
}

/** "2026-12-20T09:00:00.000000Z" -> value for <input type="datetime-local"> in local time. */
export function toLocalInput(value?: string | null): string {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** datetime-local value -> ISO string (or null when empty). */
export function fromLocalInput(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Where a published quiz stands right now, from its window. */
export function quizWindowState(quiz: Pick<StandaloneQuiz, "status" | "starts_at" | "ends_at">, now = new Date()): "draft" | "scheduled" | "open" | "closed" | "archived" {
  if (quiz.status === "draft") return "draft";
  if (quiz.status === "archived") return "archived";
  if (quiz.starts_at && new Date(quiz.starts_at) > now) return "scheduled";
  if (quiz.ends_at && new Date(quiz.ends_at) < now) return "closed";
  return "open";
}
