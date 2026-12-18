import { fetchApi } from "@/lib/api";

export type StandaloneQuiz = {
  id: number;
  title: string;
  slug: string;
  description?: string | null;
  status: "draft" | "published" | "archived";
  quiz_type: "practice" | "competition";
  duration_seconds?: number | null;
  questions_count?: number;
  attempts_count?: number;
  xp_reward?: number;
};

export const standaloneQuizApi = {
  list: (params: { search?: string; status?: string } = {}) => {
    const query = new URLSearchParams(Object.entries(params).filter(([, value]) => Boolean(value)) as [string, string][]).toString();
    return fetchApi<any>(`/admin/standalone-quizzes${query ? `?${query}` : ""}`);
  },
  create: (payload: Record<string, unknown>) => fetchApi<any>("/admin/standalone-quizzes", { method: "POST", body: JSON.stringify(payload) }),
  publish: (id: number) => fetchApi<any>(`/admin/standalone-quizzes/${id}/publish`, { method: "POST" }),
  report: (id: number) => fetchApi<any>(`/admin/standalone-quizzes/${id}/report`),
  remove: (id: number) => fetchApi<any>(`/admin/standalone-quizzes/${id}`, { method: "DELETE" }),
};
