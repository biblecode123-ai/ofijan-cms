// @vitest-environment jsdom
//
// Admin > Exam feedback: the page loads the question reports from one admin
// endpoint (mocked here), resolves them, and shows a clear error with a retry.

import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { ApiError } from "@/lib/api";
import AdminFeedbackPage from "../page";

const h = vi.hoisted(() => ({
  rows: [
    {
      id: 7,
      feedback_type: "wrong_answer",
      comment: "Option B is right, not C.",
      status: "pending",
      admin_notes: null,
      resolved_at: null,
      question: { id: 31, text: "<p>Which ratio measures liquidity?</p>" },
      exam: { id: 4, title: "Accounting Exit Exam 2025" },
      exam_attempt_id: 90,
      user: { id: 5, name: "Hana" },
      created_at: "2026-12-15T10:00:00Z",
    },
  ],
  stats: { total: 1, pending: 1, resolved: 0, by_type: { wrong_answer: 1 }, can_resolve: true },
  list: vi.fn(),
  statsFn: vi.fn(),
  setStatus: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("@/lib/question-feedback", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/question-feedback")>();
  return {
    ...actual,
    questionFeedbackApi: { list: h.list, stats: h.statsFn, setStatus: h.setStatus, remove: h.remove },
  };
});

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

beforeEach(() => {
  h.list.mockResolvedValue({ data: h.rows, meta: { current_page: 1, last_page: 1, per_page: 20, total: 1 } });
  h.statsFn.mockResolvedValue(h.stats);
  h.setStatus.mockResolvedValue({});
  h.remove.mockResolvedValue({});
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Exam feedback page", () => {
  it("asks only for pending reports first and shows them", async () => {
    render(<AdminFeedbackPage />);
    expect(await screen.findByText("Option B is right, not C.")).toBeInTheDocument();
    expect(screen.getByText("Which ratio measures liquidity?")).toBeInTheDocument();
    expect(screen.getByText("Hana")).toBeInTheDocument();
    expect(h.list).toHaveBeenCalledWith(expect.objectContaining({ status: "pending", type: "all", page: 1 }));
    expect(screen.getByText("Accounting Exit Exam 2025")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /open question #31/i })).toHaveAttribute("href", "/admin/questions/31");
  });

  it("marks a report resolved and reloads", async () => {
    render(<AdminFeedbackPage />);
    await screen.findByText("Option B is right, not C.");
    fireEvent.click(screen.getByRole("button", { name: /mark resolved/i }));
    await waitFor(() => expect(h.setStatus).toHaveBeenCalledWith(7, "resolved"));
    await waitFor(() => expect(h.list.mock.calls.length).toBeGreaterThanOrEqual(2));
  });

  it("explains a missing backend endpoint and offers a retry", async () => {
    h.list.mockRejectedValue(new ApiError("Endpoint does not exist on backend", { status: 404 }));
    render(<AdminFeedbackPage />);
    expect(await screen.findByText(/doesn't have the exam feedback endpoints yet/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    await waitFor(() => expect(h.list.mock.calls.length).toBeGreaterThanOrEqual(2));
  });

  it("disables resolving until the backend migration has run", async () => {
    h.statsFn.mockResolvedValue({ ...h.stats, can_resolve: false });
    render(<AdminFeedbackPage />);
    await screen.findByText("Option B is right, not C.");
    expect(await screen.findByText(/until the latest backend migration has run/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /mark resolved/i })).toBeDisabled();
  });
});
