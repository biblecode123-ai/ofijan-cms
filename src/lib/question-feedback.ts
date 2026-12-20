/**
 * Admin > Exam feedback.
 *
 * The question reports students send from an exam or practice screen on
 * ofijan.com ("wrong answer", "unclear", "typo", ...). Not the reviews of the
 * site itself, which live on Admin > Student Testimonials.
 *
 * Backend: Laravel /api/v1/admin/question-feedback (auth:sanctum, role:admin).
 * Every call goes through fetchApi, so the admin's login token is sent.
 */
import { fetchApi } from "@/lib/api";

export { describeLoadError } from "@/lib/admin-load-error";

export const FEEDBACK_TYPES = ["wrong_answer", "unclear", "typo", "difficult", "easy", "other"] as const;
export type FeedbackType = (typeof FEEDBACK_TYPES)[number];
export type FeedbackStatus = "pending" | "resolved";
export type StatusFilter = FeedbackStatus | "all";
export type TypeFilter = FeedbackType | "all";

export interface QuestionReport {
  id: number;
  feedback_type: FeedbackType | string;
  comment: string | null;
  status: FeedbackStatus;
  admin_notes: string | null;
  resolved_at: string | null;
  question: { id: number; text: string | null };
  /**
   * via "attempt": the exam the student was taking. via "question": the report
   * came from study/practice with no attempt, so this is the question's exam.
   */
  exam: { id: number; title: string | null; via?: "attempt" | "question" } | null;
  exam_attempt_id: number | null;
  user: { id: number; name: string; email?: string | null } | null;
  created_at: string | null;
}

export interface ReportPage {
  data: QuestionReport[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}

export interface ReportStats {
  total: number;
  pending: number;
  resolved: number;
  by_type: Record<string, number>;
  /** False until the backend migration that adds status has run. */
  can_resolve: boolean;
}

export interface ListParams {
  status: StatusFilter;
  type: TypeFilter;
  search: string;
  page: number;
  perPage?: number;
}

const BASE = "/admin/question-feedback";

const TYPE_LABELS: Record<string, string> = {
  wrong_answer: "Wrong answer",
  unclear: "Unclear",
  typo: "Typo",
  difficult: "Too difficult",
  easy: "Too easy",
  other: "Other",
};

export function typeLabel(type: string): string {
  return TYPE_LABELS[type] ?? (type || "Other").replace(/_/g, " ");
}

/** Query string for the list request. Empty filters are left out. */
export function buildListQuery({ status, type, search, page, perPage = 20 }: ListParams): string {
  const q = new URLSearchParams();
  if (status !== "all") q.set("status", status);
  if (type !== "all") q.set("type", type);
  const term = search.trim();
  if (term) q.set("search", term.slice(0, 100));
  q.set("page", String(Math.max(1, Math.floor(page) || 1)));
  q.set("per_page", String(perPage));
  return q.toString();
}

function unwrapPage(raw: unknown): ReportPage {
  const r = raw as Partial<ReportPage> | QuestionReport[] | null;
  if (Array.isArray(r)) {
    return { data: r, meta: { current_page: 1, last_page: 1, per_page: r.length, total: r.length } };
  }
  return {
    data: Array.isArray(r?.data) ? r!.data : [],
    meta: r?.meta ?? { current_page: 1, last_page: 1, per_page: 20, total: 0 },
  };
}

export const questionFeedbackApi = {
  list: async (params: ListParams): Promise<ReportPage> =>
    unwrapPage(await fetchApi<unknown>(`${BASE}?${buildListQuery(params)}`)),

  stats: () => fetchApi<ReportStats>(`${BASE}/stats`),

  setStatus: (id: number, status: FeedbackStatus, adminNotes?: string) =>
    fetchApi<QuestionReport>(`${BASE}/${id}`, {
      method: "PATCH",
      body: JSON.stringify(adminNotes === undefined ? { status } : { status, admin_notes: adminNotes }),
    }),

  remove: (id: number) => fetchApi<unknown>(`${BASE}/${id}`, { method: "DELETE" }),
};
