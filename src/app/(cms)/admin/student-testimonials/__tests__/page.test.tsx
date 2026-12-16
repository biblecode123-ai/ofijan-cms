// @vitest-environment jsdom
//
// Admin > Student Testimonials: the page loads real API data (mocked here),
// shows the moderation actions that fit each review, and asks before deleting.

import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within, fireEvent, waitFor, cleanup } from "@testing-library/react";
import StudentTestimonialsPage from "../page";

const h = vi.hoisted(() => {
  const row = (over: Record<string, unknown>) => ({
    id: 1,
    testimonial: "The Exit Exam practice tests helped me prepare.",
    original_testimonial: null,
    rating: 5,
    student_name: "Hana",
    student_avatar: null,
    course_or_exam: "Exit Exam",
    department: null,
    status: "approved",
    is_approved: true,
    is_featured: false,
    can_be_featured: true,
    account: { id: 9, name: "Hana T" },
    created_at: "2026-12-01T10:00:00Z",
    reviewed_at: null,
    edited_at: null,
    ...over,
  });
  return {
    rows: [
      row({ id: 1 }),
      row({ id: 2, student_name: "Abel", status: "pending", is_approved: false }),
    ],
    stats: { total: 2, pending: 1, approved: 1, rejected: 0, featured: 0, featured_limit: 3, on_homepage: [1] },
    list: vi.fn(),
    statsFn: vi.fn(),
    act: vi.fn(),
    remove: vi.fn(),
    update: vi.fn(),
  };
});

vi.mock("@/lib/student-testimonials", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/student-testimonials")>();
  return {
    ...actual,
    studentTestimonialsApi: { list: h.list, stats: h.statsFn, act: h.act, remove: h.remove, update: h.update },
  };
});

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

beforeEach(() => {
  h.list.mockResolvedValue({ data: h.rows, meta: { current_page: 1, last_page: 1, per_page: 20, total: 2 } });
  h.statsFn.mockResolvedValue(h.stats);
  h.act.mockResolvedValue({});
  h.remove.mockResolvedValue({});
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const rowFor = (name: string) => screen.getByText(name).closest("tr") as HTMLElement;

describe("Student Testimonials page", () => {
  it("shows reviews from the API with the actions that fit each one", async () => {
    render(<StudentTestimonialsPage />);
    await screen.findByText("Hana");

    const approved = rowFor("Hana");
    expect(within(approved).getByRole("button", { name: /feature/i })).toBeInTheDocument();
    expect(within(approved).queryByRole("button", { name: /approve/i })).toBeNull();

    const pending = rowFor("Abel");
    expect(within(pending).getByRole("button", { name: /approve/i })).toBeInTheDocument();
    expect(within(pending).queryByRole("button", { name: /^feature$/i })).toBeNull();
  });

  it("approves a pending review and reloads", async () => {
    render(<StudentTestimonialsPage />);
    await screen.findByText("Abel");
    fireEvent.click(within(rowFor("Abel")).getByRole("button", { name: /approve/i }));
    await waitFor(() => expect(h.act).toHaveBeenCalledWith(2, "approve"));
    await waitFor(() => expect(h.list.mock.calls.length).toBeGreaterThanOrEqual(2));
  });

  it("asks before deleting and only deletes after confirming", async () => {
    render(<StudentTestimonialsPage />);
    await screen.findByText("Hana");
    fireEvent.click(within(rowFor("Hana")).getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog");
    expect(h.remove).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: /^delete$/i }));
    await waitFor(() => expect(h.remove).toHaveBeenCalledWith(1));
  });

  it("shows an empty state when there are no reviews", async () => {
    h.list.mockResolvedValue({ data: [], meta: { current_page: 1, last_page: 1, per_page: 20, total: 0 } });
    render(<StudentTestimonialsPage />);
    expect(await screen.findByText(/no testimonials in this view yet/i)).toBeInTheDocument();
  });

  it("shows the error and a retry button when loading fails", async () => {
    h.list.mockRejectedValue(new Error("Unauthenticated."));
    render(<StudentTestimonialsPage />);
    expect(await screen.findByText("Unauthenticated.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
  });
});
