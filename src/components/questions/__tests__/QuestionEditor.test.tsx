// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";

const api = vi.hoisted(() => ({
  examApi: { getById: vi.fn() },
  questionApi: { getById: vi.fn(), create: vi.fn(), update: vi.fn(), getShuffleRule: vi.fn(), saveShuffleRule: vi.fn() },
  questionOptionApi: { getByQuestion: vi.fn() },
  passageApi: { getAllSimple: vi.fn(), create: vi.fn(), update: vi.fn() },
  instructionApi: { getAll: vi.fn(), getByType: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  teacherApi: { addQuestionsToExam: vi.fn() },
  questionQualityApi: { getAll: vi.fn() },
}));
const nav = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), back: vi.fn(), pathname: "/teacher/exams/9/questions/create" }));

vi.mock("@/lib/api", () => api);
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, refresh: nav.refresh, back: nav.back }),
  useParams: () => ({}),
  usePathname: () => nav.pathname,
}));
vi.mock("@/store/auth-store", () => ({ useAuthStore: () => ({ user: { id: 5, role: "teacher" } }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock("@/components/questions/BulkImageUploader", () => ({ BulkImageUploader: () => <div>bulk uploader</div> }));
vi.mock("@/components/questions/QuestionQualityPanel", () => ({ QuestionQualityPanel: () => null }));
vi.mock("@/components/ui/rich-content-editor", () => ({
  RichContentEditor: ({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) => (
    <textarea aria-label={placeholder} value={value} onChange={(event) => onChange(event.target.value)} />
  ),
}));

import QuestionEditor from "../QuestionEditor";

// jsdom has no layout, so scrolling is a no-op here.
Element.prototype.scrollIntoView = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  nav.pathname = "/teacher/exams/9/questions/create";
  api.examApi.getById.mockResolvedValue({ id: 9, exam_title: "Grade 10 Biology", course_id: 3 });
  api.passageApi.getAllSimple.mockResolvedValue([]);
  api.instructionApi.getAll.mockResolvedValue([]);
  api.instructionApi.getByType.mockResolvedValue([]);
  api.questionQualityApi.getAll.mockResolvedValue([]);
  api.questionApi.getShuffleRule.mockResolvedValue(null);
  api.questionApi.update.mockImplementation(async (id: number) => ({ id }));
  api.teacherApi.addQuestionsToExam.mockImplementation(async (_e: number, body: any) => ({ questions: body.questions.map((_: unknown, i: number) => ({ id: 300 + i })) }));
});

async function renderEditor(props: Record<string, unknown> = {}) {
  const utils = render(<QuestionEditor examId={9} {...props} />);
  await screen.findByRole("radiogroup", { name: "Question type" });
  return utils;
}

describe("QuestionEditor: editing keeps saved answers", () => {
  it("loads a True/False question with its answer still selected", async () => {
    nav.pathname = "/teacher/exams/9/questions/12/edit";
    api.questionApi.getById.mockResolvedValue({
      id: 12,
      question_text: "The heart has four chambers.",
      question_type: "true_false",
      options: [
        { id: 1, option_text: "True", is_correct: 1 },
        { id: 2, option_text: "False", is_correct: 0 },
      ],
    });
    await renderEditor({ questionId: 12 });
    const answer = screen.getByRole("radiogroup", { name: "Correct answer" });
    expect(within(answer).getByRole("radio", { name: /True/ })).toHaveAttribute("aria-checked", "true");
  });

  it("loads a fill-in-the-blank question's answer", async () => {
    nav.pathname = "/admin/exams/9/questions/13/edit";
    api.questionApi.getById.mockResolvedValue({
      id: 13,
      question_text: "The capital of Ethiopia is _____.",
      question_type: "blank",
      answer: "Addis Ababa",
      options: [],
    });
    api.questionOptionApi.getByQuestion.mockResolvedValue([]);
    await renderEditor({ questionId: 13 });
    expect(screen.getByLabelText("Correct answer")).toHaveValue("Addis Ababa");
  });

  it("loads a matching item with its options and answer", async () => {
    nav.pathname = "/admin/exams/9/questions/14/edit";
    api.questionApi.getById.mockResolvedValue({
      id: 14,
      question_text: "Kenya",
      question_type: "matching",
      options: [
        { id: 1, option_text: "Addis Ababa", is_correct: 0 },
        { id: 2, option_text: "Nairobi", is_correct: 1 },
      ],
    });
    await renderEditor({ questionId: 14 });
    expect(screen.getByLabelText("Column A item 1")).toHaveValue("Kenya");
    expect(screen.getByLabelText("Column B option B")).toHaveValue("Nairobi");
    const select = screen.getByLabelText("Matching option for item 1") as HTMLSelectElement;
    expect(select.options[select.selectedIndex].text).toBe("B");
  });

  it("saves a text change without resending unchanged options", async () => {
    nav.pathname = "/admin/exams/9/questions/15/edit";
    api.questionApi.getById.mockResolvedValue({
      id: 15,
      question_text: "Pick one",
      question_type: "multiple_choice",
      options: [
        { id: 1, option_text: "A", is_correct: 1 },
        { id: 2, option_text: "B", is_correct: 0 },
      ],
    });
    const onSuccess = vi.fn();
    await renderEditor({ questionId: 15, onSuccess });
    fireEvent.change(screen.getByRole("textbox", { name: "Write the question students will answer." }), { target: { value: "Pick the best one" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    const [id, payload] = api.questionApi.update.mock.calls[0];
    expect(id).toBe(15);
    expect(payload.question_text).toBe("Pick the best one");
    expect(payload).not.toHaveProperty("options");
  });
});

describe("QuestionEditor: creating", () => {
  it("doesn't save until a correct option is marked, and says why", async () => {
    await renderEditor();
    fireEvent.change(screen.getByRole("textbox", { name: "Write the question students will answer." }), { target: { value: "2 + 2 = ?" } });
    fireEvent.change(screen.getByLabelText("Option A"), { target: { value: "3" } });
    fireEvent.change(screen.getByLabelText("Option B"), { target: { value: "4" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect((await screen.findAllByText("Mark the correct option.")).length).toBeGreaterThan(0);
    expect(api.teacherApi.addQuestionsToExam).not.toHaveBeenCalled();
  });

  it("keeps a dialog open on 'Save and add another' and clears the question", async () => {
    const onSuccess = vi.fn();
    const onSaved = vi.fn();
    await renderEditor({ inModal: true, onSuccess, onSaved });
    fireEvent.change(screen.getByRole("textbox", { name: "Write the question students will answer." }), { target: { value: "2 + 2 = ?" } });
    fireEvent.change(screen.getByLabelText("Option A"), { target: { value: "3" } });
    fireEvent.change(screen.getByLabelText("Option B"), { target: { value: "4" } });
    fireEvent.click(screen.getByRole("radio", { name: "Mark option B as correct" }));
    fireEvent.click(screen.getByRole("button", { name: "Save and add another" }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ ids: [300], addAnother: true }));
    expect(onSuccess).not.toHaveBeenCalled();
    expect(api.teacherApi.addQuestionsToExam).toHaveBeenCalledWith(9, {
      questions: [expect.objectContaining({ question_text: "2 + 2 = ?", exam_id: 9, course_id: 3 })],
    });
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Write the question students will answer." })).toHaveValue(""));
  });

  it("asks before discarding unsaved work on Cancel", async () => {
    const onCancel = vi.fn();
    await renderEditor({ onCancel });
    fireEvent.change(screen.getByRole("textbox", { name: "Write the question students will answer." }), { target: { value: "Draft" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(await screen.findByText("Leave without saving?")).toBeInTheDocument();
    expect(onCancel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));
    expect(onCancel).toHaveBeenCalled();
  });

  it("goes back to the teacher's own list, not the admin one", async () => {
    await renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(nav.push).toHaveBeenCalledWith("/teacher/exams/9/questions");
  });

  it("keeps the options when switching type by mistake and back", async () => {
    await renderEditor();
    fireEvent.change(screen.getByLabelText("Option A"), { target: { value: "Mitochondria" } });
    fireEvent.click(screen.getByRole("radio", { name: /Essay/ }));
    fireEvent.click(screen.getByRole("radio", { name: /Multiple choice/ }));
    expect(screen.getByLabelText("Option A")).toHaveValue("Mitochondria");
  });
});
