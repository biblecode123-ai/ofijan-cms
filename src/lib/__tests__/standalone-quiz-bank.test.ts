import { describe, expect, it } from "vitest";
import {
  emptyQuestion,
  isBlankQuestion,
  mergeImportedQuestions,
  previewAnswerIsCorrect,
  tableDraftToSpec,
  type QuestionDraft,
  type StandaloneQuizQuestion,
} from "../standalone-quiz-api";

function bankQuestion(source: number, text: string): StandaloneQuizQuestion & { source_question_id: number } {
  return {
    question_text: text,
    question_type: "single_choice",
    points: 1,
    question_image: `data:image/png;base64,AAAA${source}`,
    passage_title: "Cells",
    passage: "Read this first.",
    options: [
      { option_text: "Yes", is_correct: true },
      { option_text: "No", is_correct: false },
    ],
    source_question_id: source,
  } as StandaloneQuizQuestion & { source_question_id: number };
}

function written(text: string): QuestionDraft {
  return { ...emptyQuestion(), question_text: text };
}

describe("isBlankQuestion", () => {
  it("treats a fresh question as blank", () => {
    expect(isBlankQuestion(emptyQuestion())).toBe(true);
  });

  it("treats a question with only an image or a chart as started", () => {
    expect(isBlankQuestion({ ...emptyQuestion(), question_image: "data:image/png;base64,AA" })).toBe(false);
    expect(isBlankQuestion({ ...emptyQuestion(), passage: "Passage" })).toBe(false);
  });
});

describe("mergeImportedQuestions", () => {
  it("drops the empty starter question and appends the bank copies with their image and passage", () => {
    const { questions, added } = mergeImportedQuestions([emptyQuestion()], [bankQuestion(7, "Is a cell alive?")]);
    expect(added).toEqual([7]);
    expect(questions).toHaveLength(1);
    expect(questions[0].question_text).toBe("Is a cell alive?");
    expect(questions[0].question_image).toBe("data:image/png;base64,AAAA7");
    expect(questions[0].passage_title).toBe("Cells");
    expect(questions[0].options.filter((o) => o.is_correct)).toHaveLength(1);
  });

  it("keeps questions already written and skips bank questions already added", () => {
    const { questions, added } = mergeImportedQuestions(
      [written("Mine")],
      [bankQuestion(7, "Seven"), bankQuestion(8, "Eight"), bankQuestion(8, "Eight again")],
      new Set([7])
    );
    expect(added).toEqual([8]);
    expect(questions.map((q) => q.question_text)).toEqual(["Mine", "Eight"]);
  });
});

describe("previewAnswerIsCorrect", () => {
  const choice: QuestionDraft = {
    ...emptyQuestion(),
    question_text: "Pick",
    question_type: "multiple_choice",
    options: [
      { key: "a", option_text: "A", option_image: null, is_correct: true, match_text: "" },
      { key: "b", option_text: "B", option_image: null, is_correct: true, match_text: "" },
      { key: "c", option_text: "C", option_image: null, is_correct: false, match_text: "" },
    ],
  };

  it("needs every correct option and nothing else", () => {
    expect(previewAnswerIsCorrect(choice, ["a", "b"])).toBe(true);
    expect(previewAnswerIsCorrect(choice, ["a"])).toBe(false);
    expect(previewAnswerIsCorrect(choice, ["a", "b", "c"])).toBe(false);
    expect(previewAnswerIsCorrect(choice, undefined)).toBe(false);
  });

  it("matches typed answers ignoring case and spacing", () => {
    const blank: QuestionDraft = { ...emptyQuestion(), question_type: "fill_blank", accepted_answers: ["Mitochondria", "the mitochondria"] };
    expect(previewAnswerIsCorrect(blank, "  mitochondria ")).toBe(true);
    expect(previewAnswerIsCorrect(blank, "The   Mitochondria")).toBe(true);
    expect(previewAnswerIsCorrect(blank, "nucleus")).toBe(false);
    expect(previewAnswerIsCorrect(blank, "")).toBe(false);
  });
});

describe("tableDraftToSpec", () => {
  it("drops empty rows like saving does", () => {
    expect(tableDraftToSpec({ caption: " Rates ", headers: ["x", "y"], rows: [["1", "2"], ["", ""]] })).toEqual({
      caption: "Rates",
      headers: ["x", "y"],
      rows: [["1", "2"]],
    });
    expect(tableDraftToSpec(null)).toBeNull();
  });
});
