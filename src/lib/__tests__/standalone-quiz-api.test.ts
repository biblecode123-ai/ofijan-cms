import { describe, expect, it } from "vitest";
import {
  changeQuestionType,
  chartProblems,
  draftsToPayload,
  duplicateQuestion,
  emptyChart,
  emptyTable,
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
    { key: "a", option_text: "4", option_image: null, is_correct: true, match_text: "" },
    { key: "b", option_text: "5", option_image: null, is_correct: false, match_text: "" },
    { key: "c", option_text: "", option_image: null, is_correct: false, match_text: "" },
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
      question({ options: [{ key: "x", option_text: "only", option_image: null, is_correct: true, match_text: "" }] }),
      question({
        options: [
          { key: "a", option_text: "A", option_image: null, is_correct: true, match_text: "" },
          { key: "b", option_text: "B", option_image: null, is_correct: true, match_text: "" },
        ],
      }),
      question({
        question_type: "multiple_choice",
        options: [
          { key: "a", option_text: "A", option_image: null, is_correct: false, match_text: "" },
          { key: "b", option_text: "B", option_image: null, is_correct: false, match_text: "" },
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
        { key: "a", option_text: "A", option_image: null, is_correct: false, match_text: "" },
        { key: "b", option_text: "B", option_image: null, is_correct: false, match_text: "" },
        { key: "c", option_text: "", option_image: null, is_correct: true, match_text: "" },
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
        question_image: null,
        passage_title: null,
        passage: null,
        media: null,
        accepted_answers: [],
        explanation: null,
        question_type: "single_choice",
        points: 2.5,
        difficulty: null,
        tags: [],
        hint: null,
        time_limit_seconds: null,
        options: [
          { option_text: "4", option_image: null, is_correct: true },
          { option_text: "5", option_image: null, is_correct: false },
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

describe("rich questions", () => {
  it("accepts an answer that is only an image", () => {
    const q = question({
      options: [
        { key: "a", option_text: "", option_image: "data:image/png;base64,AAAA", is_correct: true, match_text: "" },
        { key: "b", option_text: "No", option_image: null, is_correct: false, match_text: "" },
      ],
    });
    expect(validateQuestions([q])).toEqual([]);
    expect(draftsToPayload([q])[0].options[0]).toEqual({ option_text: "", option_image: "data:image/png;base64,AAAA", is_correct: true });
  });

  it("refuses SVG images, which the server will not store", () => {
    const q = question({ question_image: "data:image/svg+xml;base64,AAAA" });
    expect(validateQuestions([q])).toEqual(["Question 1 has an SVG image; use PNG, JPG, GIF or WebP."]);
  });

  it("gives true or false fixed answers and keeps the correct one when switching back and forth", () => {
    let q = changeQuestionType(question(), "true_false");
    expect(q.options.map((o) => [o.option_text, o.is_correct])).toEqual([
      ["True", true],
      ["False", false],
    ]);
    expect(validateQuestions([q])).toEqual([]);
    q = changeQuestionType(q, "single_choice");
    expect(q.options).toHaveLength(4);
    expect(q.options.filter((o) => o.is_correct)).toHaveLength(1);
  });

  it("keeps only one correct mark when switching to one correct answer", () => {
    const q = question({
      question_type: "multiple_choice",
      options: [
        { key: "a", option_text: "A", option_image: null, is_correct: true, match_text: "" },
        { key: "b", option_text: "B", option_image: null, is_correct: true, match_text: "" },
      ],
    });
    expect(changeQuestionType(q, "single_choice").options.map((o) => o.is_correct)).toEqual([true, false]);
  });

  it("checks and sends fill-in-the-blank answers without options", () => {
    const q = changeQuestionType(question(), "fill_blank");
    expect(validateQuestions([q])).toEqual(["Question 1 needs at least one accepted answer."]);
    q.accepted_answers = [" 4 ", "", "four"];
    expect(validateQuestions([q])).toEqual([]);
    const [payload] = draftsToPayload([q]);
    expect(payload.accepted_answers).toEqual(["4", "four"]);
    expect(payload.options).toEqual([]);
  });

  it("sends a chart with numbers and trailing blank labels dropped", () => {
    const chart = emptyChart();
    chart.title = " Sales ";
    chart.labels = ["Jan", "Feb", ""];
    chart.series = [{ name: "", values: ["10", " 2.5 ", "9"] }];
    const table = emptyTable();
    table.headers = ["Ward", "Beds"];
    table.rows = [["A", "12"], [" ", ""]];
    const [payload] = draftsToPayload([question({ chart, table, passage: " Read this. ", passage_title: "" })]);
    expect(payload.media).toEqual({
      chart: { type: "bar", title: "Sales", x_label: "", y_label: "", labels: ["Jan", "Feb"], series: [{ name: "Series 1", values: [10, 2.5] }] },
      table: { caption: "", headers: ["Ward", "Beds"], rows: [["A", "12"]] },
    });
    expect(payload.passage).toBe("Read this.");
    expect(payload.passage_title).toBeNull();
  });

  it("explains what is wrong with a chart", () => {
    expect(chartProblems(null)).toEqual([]);
    const chart = emptyChart();
    expect(chartProblems(chart)).toEqual(["its chart needs at least one label"]);
    chart.labels = ["A", "B"];
    chart.series = [{ name: "x", values: ["1", "ten"] }];
    expect(chartProblems(chart)).toEqual(["its chart values must be numbers"]);
    chart.type = "pie";
    chart.series = [{ name: "x", values: ["3", "-1"] }];
    expect(chartProblems(chart)).toEqual(["its pie chart needs positive values"]);
    chart.labels = Array.from({ length: 9 }, (_, i) => String(i));
    chart.series = [{ name: "x", values: chart.labels.map(() => "1") }];
    expect(chartProblems(chart)).toEqual(["its pie chart can have at most 8 slices"]);
  });

  it("round-trips images, passage, chart and table from the server", () => {
    const draft = questionToDraft({
      question_text: "Read the chart.",
      question_type: "fill_blank",
      question_image: "standalone-quizzes/a.png",
      passage_title: "Report",
      passage: "Text",
      accepted_answers: ["42"],
      media: {
        chart: { type: "line", labels: ["A", "B"], series: [{ name: "x", values: [1, 2] }] },
        table: { headers: ["H"], rows: [["1", "2"]] },
      },
      points: 2,
      options: [],
    });
    expect(draft.chart?.series[0].values).toEqual(["1", "2"]);
    expect(draft.table?.headers).toEqual(["H", ""]);
    const [payload] = draftsToPayload([draft]);
    expect(payload.question_image).toBe("standalone-quizzes/a.png");
    expect(payload.media?.chart?.series[0].values).toEqual([1, 2]);
    expect(payload.accepted_answers).toEqual(["42"]);
  });

  it("duplicates a question without sharing its chart or table", () => {
    const q = question({ chart: emptyChart(), table: emptyTable() });
    const copy = duplicateQuestion(q);
    copy.chart!.labels[0] = "changed";
    copy.table!.rows[0][0] = "changed";
    expect(q.chart!.labels[0]).toBe("");
    expect(q.table!.rows[0][0]).toBe("");
    expect(copy.key).not.toBe(q.key);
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
