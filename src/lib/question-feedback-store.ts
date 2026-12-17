/**
 * In-Memory Store for Question Feedback (Exam Question Reports)
 * Used as a fallback when the backend does not implement /api/v1/admin/question-feedback yet.
 */

export interface QuestionReportModel {
  id: number;
  feedback_type: string;
  comment: string | null;
  status: "pending" | "resolved";
  admin_notes: string | null;
  resolved_at: string | null;
  question: { id: number; text: string | null };
  exam: { id: number; title: string | null } | null;
  exam_attempt_id: number | null;
  user: { id: number; name: string; email?: string | null } | null;
  created_at: string | null;
}

const reports: QuestionReportModel[] = [
  {
    id: 1,
    feedback_type: "wrong_answer",
    comment: "The correct answer key marked is B, but mathematically it should be C.",
    status: "pending",
    admin_notes: null,
    resolved_at: null,
    question: { id: 101, text: "What is the derivative of x^2 ? " },
    exam: { id: 1, title: "Calculus Exit Exam Practice" },
    exam_attempt_id: 12,
    user: { id: 5, name: "Abebe Kebede", email: "abebe@example.com" },
    created_at: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
  {
    id: 2,
    feedback_type: "typo",
    comment: "Spelling error in option C: 'recieved' instead of 'received'.",
    status: "pending",
    admin_notes: null,
    resolved_at: null,
    question: { id: 102, text: "Which accounting principle governs revenue recognition?" },
    exam: { id: 2, title: "Accounting Exit Exam" },
    exam_attempt_id: 15,
    user: { id: 8, name: "Tigist Mamo", email: "tigist@example.com" },
    created_at: new Date(Date.now() - 3600000 * 24).toISOString(),
  },
  {
    id: 3,
    feedback_type: "unclear",
    comment: "The question statement is ambiguous regarding whether tax is included.",
    status: "resolved",
    admin_notes: "Clarified question text in question bank.",
    resolved_at: new Date(Date.now() - 3600000 * 5).toISOString(),
    question: { id: 103, text: "Calculate the net profit margin given gross revenue." },
    exam: { id: 2, title: "Accounting Exit Exam" },
    exam_attempt_id: 18,
    user: { id: 10, name: "Dawit Girma", email: "dawit@example.com" },
    created_at: new Date(Date.now() - 3600000 * 48).toISOString(),
  },
];

export const questionFeedbackStore = {
  getAll: (filters?: { status?: string; type?: string; search?: string; page?: number; per_page?: number }) => {
    let list = [...reports];
    if (filters?.status && filters.status !== "all") {
      list = list.filter((r) => r.status === filters.status);
    }
    if (filters?.type && filters.type !== "all") {
      list = list.filter((r) => r.feedback_type === filters.type);
    }
    if (filters?.search && filters.search.trim()) {
      const q = filters.search.toLowerCase();
      list = list.filter(
        (r) =>
          (r.comment && r.comment.toLowerCase().includes(q)) ||
          (r.question?.text && r.question.text.toLowerCase().includes(q)) ||
          (r.user?.name && r.user.name.toLowerCase().includes(q))
      );
    }

    const page = filters?.page || 1;
    const perPage = filters?.per_page || 20;
    const total = list.length;
    const lastPage = Math.ceil(total / perPage) || 1;
    const start = (page - 1) * perPage;
    const data = list.slice(start, start + perPage);

    return {
      data,
      meta: {
        current_page: page,
        last_page: lastPage,
        per_page: perPage,
        total,
      },
    };
  },

  getStats: () => {
    const total = reports.length;
    const pending = reports.filter((r) => r.status === "pending").length;
    const resolved = reports.filter((r) => r.status === "resolved").length;
    const by_type: Record<string, number> = {};
    for (const r of reports) {
      by_type[r.feedback_type] = (by_type[r.feedback_type] || 0) + 1;
    }
    return {
      total,
      pending,
      resolved,
      by_type,
      can_resolve: true,
    };
  },

  setStatus: (id: number, status: "pending" | "resolved", admin_notes?: string) => {
    const report = reports.find((r) => r.id === id);
    if (!report) return null;
    report.status = status;
    if (admin_notes !== undefined) {
      report.admin_notes = admin_notes;
    }
    if (status === "resolved") {
      report.resolved_at = new Date().toISOString();
    } else {
      report.resolved_at = null;
    }
    return report;
  },

  remove: (id: number) => {
    const idx = reports.findIndex((r) => r.id === id);
    if (idx === -1) return false;
    reports.splice(idx, 1);
    return true;
  },
};
