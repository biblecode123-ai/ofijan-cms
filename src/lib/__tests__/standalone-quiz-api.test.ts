import { describe, expect, it } from "vitest";
import {
  draftsToPayload,
  emptyQuestion,
  fromLocalInput,
  questionToDraft,
  quizWindowState,
  toLocalInput,
  validateQuestions,
  type QuestionDraft,
} from "../standalone-quiz-api";

function question(overrides: Partial<QuestionDraft> = {}): QuestionDraft {
  const q = emptyQuestion();
  q.question_text = "2 + 2?";
  q.options = [
    { key: "a", option_text: "4", is_correct: true },
    { key: "b", option_text: "5", is_correct: false },
    { key: "c", option_text: "", is_correct: false },
  ];
  return { ...q, ...overrides };
}

describe("validateQuestions", () => {
  it("needs at least one question", () => {
    expect(validateQuestions([])).toEqual(["Add at least one question."]);
  });

  it("accepts a complete single-choice question", () => {
    expect(validateQuestions([question()])).toEqual([]);
  });

  it("flags missing text, too few answers and a wrong number of correct answers", () => {
    const problems = validateQuestions([
      question({ question_text: " " }),
      question({ options: [{ key: "x", option_text: "only", is_correct: true }] }),
      question({
        options: [
          { key: "a", option_text: "A", is_correct: true },
          { key: "b", option_text: "B", is_correct: true },
        ],
      }),
      question({
        question_type: "multiple_choice",
        options: [
          { key: "a", option_text: "A", is_correct: false },
          { key: "b", option_text: "B", is_correct: false },
        ],
      }),
      question({ points: "0" }),
    ]);
    expect(problems).toEqual([
      "Question 1 has no text.",
      "Question 2 needs at least two answers.",
      "Question 3 needs exactly one correct answer.",
      "Question 4 needs at least one correct answer.",
      "Question 5 needs points between 0.01 and 1000.",
    ]);
  });

  it("ignores a correct mark on a blank answer", () => {
    const q = question({
      options: [
        { key: "a", option_text: "A", is_correct: false },
        { key: "b", option_text: "B", is_correct: false },
        { key: "c", option_text: "", is_correct: true },
      ],
    });
    expect(validateQuestions([q])).toEqual(["Question 1 needs exactly one correct answer."]);
  });
});

describe("draftsToPayload", () => {
  it("trims text, drops blank answers and sends points as numbers", () => {
    const payload = draftsToPayload([question({ question_text: "  2 + 2? ", explanation: " ", points: "2.5" })]);
    expect(payload).toEqual([
      {
        question_text: "2 + 2?",
        explanation: null,
        question_type: "single_choice",
        points: 2.5,
        options: [
          { option_text: "4", is_correct: true },
          { option_text: "5", is_correct: false },
        ],
      },
    ]);
  });

  it("round-trips a saved question", () => {
    const draft = questionToDraft({
      question_text: "Capital of Ethiopia?",
      explanation: "It is Addis Ababa.",
      question_type: "single_choice",
      points: "1.00",
      options: [
        { option_text: "Addis Ababa", is_correct: true },
        { option_text: "Gondar", is_correct: false },
      ],
    });
    expect(draft.points).toBe("1");
    expect(draftsToPayload([draft])[0].options).toHaveLength(2);
  });
});

describe("schedule helpers", () => {
  it("converts between ISO and datetime-local", () => {
    const local = "2026-12-20T09:30";
    const iso = fromLocalInput(local);
    expect(iso).not.toBeNull();
    expect(toLocalInput(iso)).toBe(local);
    expect(fromLocalInput("")).toBeNull();
    expect(toLocalInput(null)).toBe("");
  });

  it("works out where a quiz stands", () => {
    const now = new Date("2026-12-20T10:00:00Z");
    expect(quizWindowState({ status: "draft" }, now)).toBe("draft");
    expect(quizWindowState({ status: "published" }, now)).toBe("open");
    expect(quizWindowState({ status: "published", starts_at: "2026-12-21T00:00:00Z" }, now)).toBe("scheduled");
    expect(quizWindowState({ status: "published", ends_at: "2026-12-19T00:00:00Z" }, now)).toBe("closed");
    expect(quizWindowState({ status: "archived" }, now)).toBe("archived");
  });
});
