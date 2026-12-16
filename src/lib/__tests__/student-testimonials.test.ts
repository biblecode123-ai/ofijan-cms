import { describe, expect, it } from "vitest";
import {
  availableActions,
  buildListQuery,
  displayName,
  type StudentTestimonial,
  type TestimonialStats,
} from "@/lib/student-testimonials";

const base: StudentTestimonial = {
  id: 1,
  testimonial: "The Exit Exam practice tests helped me.",
  original_testimonial: null,
  rating: 5,
  student_name: "Hana",
  student_avatar: null,
  course_or_exam: "Exit Exam",
  department: "Accounting",
  status: "approved",
  is_approved: true,
  is_featured: false,
  can_be_featured: true,
  account: { id: 9, name: "Hana T" },
  created_at: null,
  reviewed_at: null,
  edited_at: null,
};

const stats = (featured: number): TestimonialStats => ({
  total: 5, pending: 1, approved: 4, rejected: 0, featured, featured_limit: 3, on_homepage: [],
});

describe("buildListQuery", () => {
  it("leaves out empty filters", () => {
    expect(buildListQuery({ status: "all", featured: "any", search: "  ", page: 1 })).toBe("page=1&per_page=20");
  });
  it("maps status, featured and search", () => {
    const q = new URLSearchParams(buildListQuery({ status: "pending", featured: "not_featured", search: " gat ", page: 3 }));
    expect(q.get("status")).toBe("pending");
    expect(q.get("featured")).toBe("0");
    expect(q.get("search")).toBe("gat");
    expect(q.get("page")).toBe("3");
  });
  it("never sends a page below 1", () => {
    expect(new URLSearchParams(buildListQuery({ status: "all", featured: "featured", search: "", page: 0 })).get("page")).toBe("1");
  });
});

describe("availableActions", () => {
  it("offers feature for an approved Exit Exam review with a free slot", () => {
    expect(availableActions(base, stats(2)).actions).toEqual(["reject", "feature"]);
  });
  it("blocks feature when three are already featured", () => {
    const r = availableActions(base, stats(3));
    expect(r.actions).not.toContain("feature");
    expect(r.featureBlockedReason).toMatch(/already has 3/);
  });
  it("blocks feature for pending and off-topic reviews", () => {
    expect(availableActions({ ...base, status: "pending", is_approved: false }, stats(0)).featureBlockedReason).toBe("Approve it first");
    expect(availableActions({ ...base, can_be_featured: false }, stats(0)).featureBlockedReason).toMatch(/Exit Exam and GAT/);
  });
  it("offers unfeature for a featured review and approve for a rejected one", () => {
    expect(availableActions({ ...base, is_featured: true }, stats(3)).actions).toContain("unfeature");
    expect(availableActions({ ...base, status: "rejected", is_approved: false }, stats(0)).actions).toEqual(["approve"]);
  });
});

describe("displayName", () => {
  it("prefers the name on the review, then the account", () => {
    expect(displayName(base)).toBe("Hana");
    expect(displayName({ ...base, student_name: " " })).toBe("Hana T");
    expect(displayName({ ...base, student_name: null, account: null })).toBe("Student");
  });
});
