/**
 * Admin > Student Testimonials.
 *
 * The reviews students write on ofijan.com ("What our students say"). This is
 * not exam feedback (problems students report on exam questions), which lives
 * on the Exam feedback page and uses src/lib/question-feedback.ts.
 *
 * Backend: Laravel /api/v1/admin/student-testimonials (role:admin).
 */
import { fetchApi } from "@/lib/api";

export type TestimonialStatus = "pending" | "approved" | "rejected";
export type StatusFilter = TestimonialStatus | "all";
export type FeaturedFilter = "any" | "featured" | "not_featured";

export interface StudentTestimonial {
  id: number;
  testimonial: string;
  original_testimonial: string | null;
  rating: number | null;
  student_name: string | null;
  student_avatar: string | null;
  course_or_exam: string | null;
  department: string | null;
  status: TestimonialStatus;
  is_approved: boolean;
  is_featured: boolean;
  can_be_featured: boolean;
  account: { id: number; name: string } | null;
  created_at: string | null;
  reviewed_at: string | null;
  edited_at: string | null;
}

export interface TestimonialStats {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  featured: number;
  featured_limit: number;
  on_homepage: number[];
}

export interface TestimonialPage {
  data: StudentTestimonial[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}

export interface ListParams {
  status: StatusFilter;
  featured: FeaturedFilter;
  search: string;
  page: number;
  perPage?: number;
}

export type TestimonialAction = "approve" | "reject" | "feature" | "unfeature";

export interface EditableFields {
  testimonial?: string;
  student_name?: string | null;
  course_or_exam?: string | null;
  rating?: number;
}

const BASE = "/admin/student-testimonials";

/** Query string for the list request. Empty filters are left out. */
export function buildListQuery({ status, featured, search, page, perPage = 20 }: ListParams): string {
  const q = new URLSearchParams();
  if (status !== "all") q.set("status", status);
  if (featured === "featured") q.set("featured", "1");
  if (featured === "not_featured") q.set("featured", "0");
  const term = search.trim();
  if (term) q.set("search", term.slice(0, 100));
  q.set("page", String(Math.max(1, Math.floor(page) || 1)));
  q.set("per_page", String(perPage));
  return q.toString();
}

/**
 * Which row actions make sense for a review. Feature is offered only for
 * approved Exit Exam / GAT reviews while there is a free homepage slot.
 */
export function availableActions(t: StudentTestimonial, stats: TestimonialStats | null): {
  actions: TestimonialAction[];
  featureBlockedReason: string | null;
} {
  const actions: TestimonialAction[] = [];
  if (t.status !== "approved") actions.push("approve");
  if (t.status !== "rejected") actions.push("reject");

  let featureBlockedReason: string | null = null;
  if (t.is_featured) {
    actions.push("unfeature");
  } else if (t.status !== "approved") {
    featureBlockedReason = "Approve it first";
  } else if (!t.can_be_featured) {
    featureBlockedReason = "Only Exit Exam and GAT reviews can be on the homepage";
  } else if (stats && stats.featured >= stats.featured_limit) {
    featureBlockedReason = `The homepage already has ${stats.featured_limit} featured reviews`;
  } else {
    actions.push("feature");
  }
  return { actions, featureBlockedReason };
}

export function statusLabel(status: TestimonialStatus): string {
  return { pending: "Pending", approved: "Approved", rejected: "Rejected" }[status];
}

/** The name to show for a review: the name on the review, else the account's. */
export function displayName(t: StudentTestimonial): string {
  return (t.student_name && t.student_name.trim()) || t.account?.name || "Student";
}

function unwrapPage(raw: unknown): TestimonialPage {
  const r = raw as Partial<TestimonialPage> | StudentTestimonial[] | null;
  if (Array.isArray(r)) {
    return { data: r, meta: { current_page: 1, last_page: 1, per_page: r.length, total: r.length } };
  }
  return {
    data: Array.isArray(r?.data) ? r!.data : [],
    meta: r?.meta ?? { current_page: 1, last_page: 1, per_page: 20, total: 0 },
  };
}

export const studentTestimonialsApi = {
  list: async (params: ListParams): Promise<TestimonialPage> =>
    unwrapPage(await fetchApi<unknown>(`${BASE}?${buildListQuery(params)}`)),

  stats: () => fetchApi<TestimonialStats>(`${BASE}/stats`),

  act: (id: number, action: TestimonialAction) =>
    fetchApi<StudentTestimonial>(`${BASE}/${id}/${action}`, { method: "POST" }),

  update: (id: number, fields: EditableFields) =>
    fetchApi<StudentTestimonial>(`${BASE}/${id}`, { method: "PATCH", body: JSON.stringify(fields) }),

  remove: (id: number) => fetchApi<unknown>(`${BASE}/${id}`, { method: "DELETE" }),
};
