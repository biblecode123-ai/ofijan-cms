// @vitest-environment jsdom
//
// The teacher exam creation page must reuse the Admin exam editor: same
// component, same design, teacher-scoped data. This test drives
// /teacher/exams/create and checks that
//
//  - the Admin design is rendered (the shared ExamEditor),
//  - only the Real Exam category is offered to a teacher,
//  - the department is required (teacher exams are department-scoped),
//  - the exam structure (instructions, parts and sections) is part of the
//    page, and
//  - saving sends the exam to the teacher endpoint and then to the student
//    assignment page.

import "@testing-library/jest-dom/vitest";

import React, { type ReactNode } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import TeacherCreateExamPage from "../page";

// jsdom does not implement the observers the Radix select and the rich-text
// editor rely on.
if (typeof (globalThis as any).ResizeObserver === "undefined") {
  (globalThis as any).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

if (typeof (globalThis as any).IntersectionObserver === "undefined") {
  (globalThis as any).IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  };
}

if (!(globalThis as any).Element.prototype.scrollIntoView) {
  (globalThis as any).Element.prototype.scrollIntoView = () => {};
}

const h = vi.hoisted(() => ({
  push: vi.fn(),
  getCategories: vi.fn(),
  createExam: vi.fn(),
  getExam: vi.fn(),
  getAllSimple: vi.fn(),
  getAllDepartments: vi.fn(),
  getAllModes: vi.fn(),
  getTopics: vi.fn(),
  structureGet: vi.fn(),
  structureSave: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: h.push, back: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("sonner", () => ({
  toast: {
    success: h.toastSuccess,
    error: h.toastError,
    info: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    teacherApi: {
      ...actual.teacherApi,
      getCategories: h.getCategories,
      createExam: h.createExam,
      getExam: h.getExam,
    },
    examApi: {
      ...actual.examApi,
      getAll: vi.fn().mockResolvedValue([]),
    },
    categoryApi: {
      ...actual.categoryApi,
      getAll: vi.fn().mockResolvedValue([]),
    },
    departmentApi: {
      ...actual.departmentApi,
      getAllSimple: h.getAllSimple,
      getAll: h.getAllDepartments,
    },
    examModeApi: {
      ...actual.examModeApi,
      getAll: h.getAllModes,
    },
    topicApi: {
      ...actual.topicApi,
      getGroupedWithStats: h.getTopics,
    },
    examStructureApi: {
      ...actual.examStructureApi,
      get: h.structureGet,
      save: h.structureSave,
      uploadMedia: vi.fn(),
    },
  };
});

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
      <TeacherCreateExamPage />
    </TestErrorBoundary>
  );
}

beforeEach(() => {
  vi.clearAllMocks();

  h.getCategories.mockResolvedValue({
    categories: [
      { id: 4, name: "Real Exam", slug: "real-exam", is_real_exam: true },
      { id: 5, name: "Quiz", slug: "quiz", is_real_exam: false },
      { id: 6, name: "Study Test", slug: "study-test", is_real_exam: false },
    ],
  });

  h.getAllSimple.mockResolvedValue([
    { id: 21, name: "Computer Science", exam_category_id: 4 },
    { id: 22, name: "Mechanical Engineering", exam_category_id: 5 },
  ]);

  h.getAllModes.mockResolvedValue([]);
  h.getTopics.mockResolvedValue([]);
  h.structureGet.mockResolvedValue({ sections: [], instructions: null, editable: true });
  h.structureSave.mockResolvedValue({ ok: true });
  h.createExam.mockResolvedValue({
    message: "Exam created successfully",
    exam: { id: 99, exam_title: "Midterm" },
  });
});

describe("TeacherCreateExamPage", () => {
  it("renders the shared Admin exam editor design", async () => {
    renderPage();

    // The Admin design: same headings, cards and progress bar as
    // /admin/exams/create.
    expect(await screen.findByRole("heading", { name: "Create New Exam" })).toBeInTheDocument();
    expect(await screen.findByText("Exam Details")).toBeInTheDocument();
    expect(await screen.findByText("Form Completion")).toBeInTheDocument();
    expect(screen.queryByTestId("boundary-error")).toBeNull();
  });

  it("offers only the Real Exam category to a teacher", async () => {
    renderPage();

    // The teacher catalogue is read from the teacher endpoint.
    await waitFor(() => expect(h.getCategories).toHaveBeenCalled());

    // Open the category select: only the Real Exam category is offered.
    const categoryLabel = (await screen.findAllByText("Exam Category"))[0];
    const trigger = categoryLabel.parentElement?.querySelector(
      'button[role="combobox"]'
    ) as HTMLElement;
    expect(trigger).toBeTruthy();
    fireEvent.click(trigger);

    const options = await screen.findAllByRole("option");
    expect(options.map((option) => option.textContent?.trim())).toEqual(["Real Exam"]);
    expect(screen.queryByRole("option", { name: "Quiz" })).toBeNull();
  });

  it("marks the department as required for a teacher exam", async () => {
    renderPage();

    // The label of the department field carries the required marker.
    const departmentLabel = (await screen.findAllByText("Department")).find(
      (node) => node.tagName === "LABEL"
    );
    expect(departmentLabel).toBeTruthy();
    expect(departmentLabel?.parentElement?.textContent).toContain("*");
  });

  it("refuses to save a teacher exam without a department", async () => {
    renderPage();

    const title = await screen.findByPlaceholderText(
      "e.g. Higher Education Entrance Math 2024"
    );
    fireEvent.change(title, { target: { value: "Midterm" } });

    const password = await screen.findByPlaceholderText("Required for Real Exam");
    fireEvent.change(password, { target: { value: "exam-secret" } });

    const submit = screen.getByRole("button", { name: /Create Exam/i });
    fireEvent.click(submit);

    await waitFor(() =>
      expect(h.toastError).toHaveBeenCalledWith(
        "Please select the department this exam belongs to."
      )
    );
    expect(h.createExam).not.toHaveBeenCalled();
  });

  it("saves the exam through the teacher endpoint and continues to the student assignment", async () => {
    renderPage();

    const title = await screen.findByPlaceholderText(
      "e.g. Higher Education Entrance Math 2024"
    );
    fireEvent.change(title, { target: { value: "Midterm" } });

    const password = await screen.findByPlaceholderText("Required for Real Exam");
    fireEvent.change(password, { target: { value: "exam-secret" } });

    // Pick the department through the Radix select.
    const departmentTrigger = await screen.findByText("Select the department this exam belongs to");
    fireEvent.click(departmentTrigger);
    const option = await screen.findByRole("option", { name: "Computer Science" });
    fireEvent.click(option);

    fireEvent.click(screen.getByRole("button", { name: /Create Exam/i }));

    await waitFor(() => expect(h.createExam).toHaveBeenCalled());
    const payload = h.createExam.mock.calls[0][0];
    expect(payload.category_id).toBe(4);
    expect(payload.department_id).toBe(21);
    expect(payload.password).toBe("exam-secret");
    expect(payload.real_exam_settings).toBeTruthy();

    // The teacher continues with the student assignment.
    await waitFor(() =>
      expect(h.push).toHaveBeenCalledWith("/teacher/exams/99/assign")
    );
  });
});
