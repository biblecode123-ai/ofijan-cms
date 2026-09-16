import { describe, it, expect } from "vitest";
import {
  normalizeQuestionText,
  questionSignature,
  areQuestionsIdentical,
  planExamMerge,
} from "../question-merge";
import type { ExamQuestionReference, QuestionOption } from "../api";

const opt = (text: string, isCorrect: boolean, order = 0): QuestionOption => ({
  id: order,
  question_id: 0,
  option_text: text,
  is_correct: isCorrect,
  order,
});

const ref = (
  question_id: number,
  question?: Partial<ExamQuestionReference["question"]>
): ExamQuestionReference => ({
  id: question_id,
  question_id,
  order_number: question_id,
  points: 1,
  question: question
    ? ({
        id: question_id,
        question_text: "",
        question_type: "multiple_choice",
        exam_id: 0,
        creator_id: 0,
        created_at: "",
        updated_at: "",
        options: [],
        ...question,
      } as ExamQuestionReference["question"])
    : undefined,
});

describe("normalizeQuestionText", () => {
  it("collapses case, punctuation, accents and whitespace", () => {
    expect(normalizeQuestionText("  What is 2 + 2? ")).toBe("what is 2 2");
    expect(normalizeQuestionText("Café — the drink")).toBe(normalizeQuestionText("cafe the drink"));
  });

  it("keeps digits so math questions stay distinguishable", () => {
    expect(normalizeQuestionText("12 x 3")).not.toBe(normalizeQuestionText("13 x 3"));
  });
});

describe("questionSignature", () => {
  it("is order-independent for options but sensitive to correctness flags", () => {
    const a = {
      question_text: "Pick one",
      question_type: "multiple_choice" as const,
      options: [opt("Paris", true, 0), opt("London", false, 1)],
    };
    const b = {
      question_text: "pick one",
      question_type: "multiple_choice" as const,
      options: [opt("London", false, 0), opt("Paris", true, 1)],
    };
    const c = {
      question_text: "Pick one",
      question_type: "multiple_choice" as const,
      options: [opt("Paris", false, 0), opt("London", true, 1)],
    };
    expect(questionSignature(a)).toBe(questionSignature(b));
    expect(questionSignature(a)).not.toBe(questionSignature(c));
  });

  it("distinguishes types, answers and matching pairs", () => {
    const base = { question_text: "Q", question_type: "essay" as const, answer: "Berlin" };
    expect(questionSignature(base)).not.toBe(
      questionSignature({ ...base, answer: "bern " })
    );
    expect(questionSignature({ ...base, question_type: "blank" })).not.toBe(
      questionSignature(base)
    );
    const m = {
      question_text: "Match",
      question_type: "matching" as const,
      matching_pairs: [
        { left_item: "A", right_item: "1" },
        { left_item: "B", right_item: "2" },
      ],
    };
    const m2 = {
      question_text: "match",
      question_type: "matching" as const,
      matching_pairs: [
        { left_item: "B", right_item: "2" },
        { left_item: "A", right_item: "1" },
      ],
    };
    expect(questionSignature(m)).toBe(questionSignature(m2));
  });
});

describe("areQuestionsIdentical", () => {
  it("matches same content across donor/keep", () => {
    const q = {
      question_text: "Capital of France?",
      question_type: "multiple_choice" as const,
      options: [opt("Paris", true), opt("Rome", false)],
    };
    expect(areQuestionsIdentical(q, { ...q, question_text: "capital of france?" })).toBe(true);
  });

  it("never treats two empty questions as identical", () => {
    const empty = { question_text: "???", question_type: "multiple_choice" as const };
    expect(areQuestionsIdentical(empty, empty)).toBe(false);
  });
});

describe("planExamMerge", () => {
  it("moves unique donor questions and drops identical ones", () => {
    const keepRefs = [
      ref(1, { question_text: "Capital of France?", options: [opt("Paris", true)] }),
      ref(2, { question_text: "2 + 2 = ?", question_type: "blank" as const, answer: "4" }),
    ];
    const donorRefs = [
      ref(1, { question_text: "capital of france?", options: [opt("Paris", true)] }), // dup
      ref(3, { question_text: "Capital of Italy?", options: [opt("Rome", true)] }), // unique
      ref(4, { question_text: "2 + 2 = ?", question_type: "blank" as const, answer: "4" }), // dup
    ];
    const plan = planExamMerge(keepRefs, donorRefs);
    expect(plan.moveQuestionIds).toEqual([3]);
    expect(plan.duplicateQuestionIds).toEqual([1, 4]);
  });

  it("moves donor questions whose payload is missing (never silently drops them)", () => {
    const keepRefs = [ref(1, { question_text: "A?", options: [opt("X", true)] })];
    const donorRefs = [ref(7), ref(8)];
    const plan = planExamMerge(keepRefs, donorRefs);
    expect(plan.moveQuestionIds).toEqual([7, 8]);
    expect(plan.duplicateQuestionIds).toEqual([]);
  });

  it("treats intra-donor duplicates as droppable after the first is moved", () => {
    const keepRefs = [ref(1, { question_text: "A?", options: [opt("X", true)] })];
    const dup = { question_text: "B?", options: [opt("Y", true)] };
    const donorRefs = [ref(5, dup), ref(6, dup), ref(7, dup)];
    const plan = planExamMerge(keepRefs, donorRefs);
    expect(plan.moveQuestionIds).toEqual([5]);
    expect(plan.duplicateQuestionIds).toEqual([6, 7]);
  });

  it("handles empty/undefined inputs", () => {
    expect(planExamMerge(undefined, [])).toEqual({ moveQuestionIds: [], duplicateQuestionIds: [] });
  });
});
