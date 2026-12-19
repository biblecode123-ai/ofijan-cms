// @vitest-environment jsdom
//
// Regression test for React error #310 — "Rendered more hooks than during the
// previous render" — on /admin/exams/:id/questions.
//
// The page had two useMemo()s declared AFTER the `if (loading) return …` and
// `if (error || !exam) return …` guards, so the first render returned early
// (N hooks) and the render that followed the fetch ran N+2 hooks. React threw
// #310 and the route error boundary replaced the page with "Something Went
// Wrong". Loading the exam successfully is exactly what triggers it, so this
// test drives that transition.

import "@testing-library/jest-dom/vitest";

import React, { type ReactNode } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import ExamQuestionsViewPage from "../page";

// ─── Mock handles (hoisted above the vi.mock factories) ─────────────────────

const h = vi.hoisted(() => ({
  getById: vi.fn(),
  getQuestionAnalytics: vi.fn(),
  fetchApi: vi.fn(),
  back: vi.fn(),
  push: vi.fn(),
}));

// ─── Module mocks ───────────────────────────────────────────────────────────

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "10480" }),
  useRouter: () => ({ back: h.back, push: h.push, replace: vi.fn(), prefetch: vi.fn() }),
}));

// next/dynamic → stub (the visualization panel is a lazy chart chunk).
vi.mock("next/dynamic", () => ({
  __esModule: true,
  default: () => function DynamicStub() {
    return null;
  },
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    fetchApi: h.fetchApi,
    examApi: {
      ...actual.examApi,
      getById: h.getById,
      getQuestionAnalytics: h.getQuestionAnalytics,
    },
  };
});

// ─── Error boundary — records a render-phase crash instead of losing it ─────

class TestErrorBoundary extends React.Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return <div data-testid="boundary-error">{this.state.error.message}</div>;
    }
    return this.props.children;
  }
}

function renderPage() {
  return render(
    <TestErrorBoundary>
      <ExamQuestionsViewPage />
    </TestErrorBoundary>
  );
}

// ─── Setup ──────────────────────────────────────────────────────────────────

beforeEach(() => {
  vi.clearAllMocks();
  // The page picks its data source from the path — take the admin branch.
  window.history.replaceState({}, "", "/admin/exams/10480/questions");

  h.getById.mockResolvedValue({
    id: 10480,
    exam_title: "Biology Exit Exam 2018",
    is_active: true,
    total_time: 60,
  });
  h.getQuestionAnalytics.mockResolvedValue({ questions: [] });
  h.fetchApi.mockResolvedValue({ exam_questions: [] });
});

afterEach(() => {
  localStorage.clear();
});

// ─── Tests ──────────────────────────────────────────────────────────────────

describe("ExamQuestionsViewPage", () => {
  it("renders the loaded exam without a hook-order crash (React #310)", async () => {
    const { container } = renderPage();

    // Loading state paints first…
    expect(container.querySelector(".animate-spin")).not.toBeNull();

    // …and the transition out of it must not add hooks.
    expect(await screen.findByText(/Manage the questions in this exam/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Biology Exit Exam 2018" })).toBeInTheDocument();

    // No render-phase error was captured by the boundary.
    expect(screen.queryByTestId("boundary-error")).toBeNull();
  });

  it("shows the error state instead of crashing when the exam cannot load", async () => {
    h.getById.mockRejectedValue(new Error("boom"));

    renderPage();

    expect(await screen.findByText(/Error loading exam/i)).toBeInTheDocument();
    expect(screen.getByText("Exam with ID 10480 not found or access denied")).toBeInTheDocument();
    expect(screen.queryByTestId("boundary-error")).toBeNull();
  });
});
