import { fetchApi } from "@/lib/api";

export type DiscussionStatus = "published" | "hidden" | "deleted" | "all";

export interface ManagedQuestionDiscussion {
  id: number;
  question_id: number;
  parent_id: number | null;
  body: string | null;
  is_deleted: boolean;
  category: string;
  status: "published" | "hidden";
  is_pinned: boolean;
  is_official_answer: boolean;
  helpful_count: number;
  replies_count: number;
  reports_count: number;
  author: { id: number; name: string; email: string; avatar: string | null } | null;
  question: { id: number; text: string | null };
  created_at: string | null;
  updated_at: string | null;
  deleted_at: string | null;
}

export interface DiscussionReport {
  id: number;
  discussion_id: number;
  reported_by: number;
  reason: string;
  details: string | null;
  status: "pending" | "reviewed" | "dismissed";
  admin_notes: string | null;
  reporter?: { id: number; name: string; email: string };
  reviewer?: { id: number; name: string } | null;
  created_at: string;
}

export interface DiscussionStats {
  total: number;
  published: number;
  hidden: number;
  deleted: number;
  replies: number;
  official_answers: number;
  pending_reports: number;
}

export interface DiscussionPage {
  data: ManagedQuestionDiscussion[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}

export interface DiscussionListParams {
  status: DiscussionStatus;
  search: string;
  page: number;
  questionId?: number;
}

const BASE = "/admin/question-discussions";

export const questionDiscussionsAdminApi = {
  list: (params: DiscussionListParams) => {
    const query = new URLSearchParams();
    if (params.status !== "all") query.set("status", params.status);
    if (params.search.trim()) query.set("search", params.search.trim().slice(0, 120));
    if (params.questionId) query.set("question_id", String(params.questionId));
    query.set("page", String(Math.max(1, params.page)));
    query.set("per_page", "25");
    return fetchApi<DiscussionPage>(`${BASE}?${query.toString()}`);
  },

  stats: () => fetchApi<DiscussionStats>(`${BASE}/stats`),

  update: (id: number, data: {
    status?: "published" | "hidden";
    is_pinned?: boolean;
    is_official_answer?: boolean;
    restore?: boolean;
  }) => fetchApi<ManagedQuestionDiscussion>(`${BASE}/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  }),

  reports: (id: number) => fetchApi<{ data: DiscussionReport[]; meta: DiscussionPage["meta"] }>(`${BASE}/${id}/reports`),

  updateReport: (id: number, status: DiscussionReport["status"], admin_notes?: string) =>
    fetchApi<DiscussionReport>(`/admin/question-discussion-reports/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status, admin_notes }),
    }),
};
