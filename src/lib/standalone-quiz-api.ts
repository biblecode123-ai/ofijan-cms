import { fetchApi } from "@/lib/api";

/**
 * Standalone quizzes (backend: /api/v1/admin/standalone-quizzes).
 * A quiz may belong to a league; its XP then counts toward that league's
 * XP, daily streak and leaderboard, with the rules on Admin > Quiz Rules.
 */

export type StandaloneQuestionType = "single_choice" | "multiple_choice";

export interface StandaloneQuizOption {
  id?: number;
  option_text: string;
  is_correct: boolean;
  sort_order?: number;
}

export interface StandaloneQuizQuestion {
  id?: number;
  question_text: string;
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
  questions?: Array<{
    question_text: string;
    explanation?: string | null;
    question_type: StandaloneQuestionType;
    points: number;
    options: Array<{ option_text: string; is_correct: boolean }>;
  }>;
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

export interface QuestionDraft {
  key: string;
  question_text: string;
  explanation: string;
  question_type: StandaloneQuestionType;
  points: string;
  options: Array<{ key: string; option_text: string; is_correct: boolean }>;
}

let draftCounter = 0;
export const draftKey = () => `d${Date.now().toString(36)}${(draftCounter++).toString(36)}`;

export function emptyQuestion(): QuestionDraft {
  return {
    key: draftKey(),
    question_text: "",
    explanation: "",
    question_type: "single_choice",
    points: "1",
    options: [true, false, false, false].map((is_correct) => ({ key: draftKey(), option_text: "", is_correct })),
  };
}

export function questionToDraft(q: StandaloneQuizQuestion): QuestionDraft {
  return {
    key: draftKey(),
    question_text: q.question_text ?? "",
    explanation: q.explanation ?? "",
    question_type: q.question_type === "multiple_choice" ? "multiple_choice" : "single_choice",
    points: String(Number(q.points ?? 1) || 1),
    options: (q.options ?? []).map((o) => ({ key: draftKey(), option_text: o.option_text ?? "", is_correct: !!o.is_correct })),
  };
}

/** Problems that would stop the quiz from being published, per question (1-based). */
export function validateQuestions(questions: QuestionDraft[]): string[] {
  const problems: string[] = [];
  if (questions.length === 0) problems.push("Add at least one question.");
  questions.forEach((q, i) => {
    const n = i + 1;
    if (!q.question_text.trim()) problems.push(`Question ${n} has no text.`);
    const filled = q.options.filter((o) => o.option_text.trim());
    if (filled.length < 2) problems.push(`Question ${n} needs at least two answers.`);
    const correct = filled.filter((o) => o.is_correct).length;
    if (q.question_type === "single_choice" && correct !== 1) problems.push(`Question ${n} needs exactly one correct answer.`);
    if (q.question_type === "multiple_choice" && correct < 1) problems.push(`Question ${n} needs at least one correct answer.`);
    const points = Number(q.points);
    if (!Number.isFinite(points) || points <= 0 || points > 1000) problems.push(`Question ${n} needs points between 0.01 and 1000.`);
  });
  return problems;
}

/** Drafts to the API shape: blank answers dropped, points as numbers. */
export function draftsToPayload(questions: QuestionDraft[]): NonNullable<StandaloneQuizPayload["questions"]> {
  return questions.map((q) => ({
    question_text: q.question_text.trim(),
    explanation: q.explanation.trim() || null,
    question_type: q.question_type,
    points: Number(q.points) || 1,
    options: q.options
      .filter((o) => o.option_text.trim())
      .map((o) => ({ option_text: o.option_text.trim(), is_correct: o.is_correct })),
  }));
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
