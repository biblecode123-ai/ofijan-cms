import { describe, it, expect } from "vitest";
import {
  BLOOM_LEVELS,
  IMAGE_ONLY_TEXT,
  buildQuestionPayloads,
  changeQuestionType,
  createEmptyDraft,
  draftFromQuestion,
  draftsEqual,
  extractSavedId,
  optionLetter,
  validateDraft,
  type PayloadContext,
  type QuestionDraft,
} from "../model";

const ctx = (over: Partial<PayloadContext> = {}): PayloadContext => ({
  examId: 7,
  userId: 3,
  passageId: null,
  isEdit: false,
  ...over,
});

function mc(texts: string[], correctIndex: number | null): QuestionDraft {
  const d = createEmptyDraft("multiple_choice");
  d.text = "What is 2 + 2?";
  d.options = texts.map((text, i) => ({ key: `o${i}`, text, correct: i === correctIndex }));
  return d;
}

describe("loading a saved question", () => {
  it("keeps the correct answer of a True/False question", () => {
    const d = draftFromQuestion({
      question_type: "true_false",
      question_text: "The sun is a star.",
      options: [
        { option_text: "True", is_correct: true },
        { option_text: "False", is_correct: false },
      ],
    });
    expect(d.type).toBe("true_false");
    expect(d.options.map((o) => [o.text, o.correct])).toEqual([
      ["True", true],
      ["False", false],
    ]);
  });

  it("reads a fill-in-the-blank answer from answer, falling back to its option", () => {
    expect(draftFromQuestion({ question_type: "blank", answer: "Addis Ababa" }).blankAnswer).toBe("Addis Ababa");
    expect(
      draftFromQuestion({ question_type: "blank", options: [{ option_text: "Nile", is_correct: false }] }).blankAnswer,
    ).toBe("Nile");
  });

  it("loads a per-item matching question with its correct option", () => {
    const d = draftFromQuestion({
      question_type: "matching",
      question_text: "Ethiopia",
      options: [
        { option_text: "Nairobi", is_correct: false },
        { option_text: "Addis Ababa", is_correct: true },
      ],
    });
    expect(d.matchingFormat).toBe("per_item");
    expect(d.matchingItems).toHaveLength(1);
    expect(d.matchingItems[0].text).toBe("Ethiopia");
    const answer = d.matchingChoices.find((c) => c.key === d.matchingItems[0].answerKey);
    expect(answer?.text).toBe("Addis Ababa");
  });

  it("loads a pairs matching question and shares repeated right items", () => {
    const d = draftFromQuestion({
      question_type: "matching",
      question_text: "Match",
      matching_pairs: [
        { left_item: "Dog", right_item: "Mammal" },
        { left_item: "Cat", right_item: "Mammal" },
        { left_item: "Eagle", right_item: "Bird" },
      ],
    });
    expect(d.matchingFormat).toBe("pairs");
    expect(d.matchingChoices.map((c) => c.text)).toEqual(["Mammal", "Bird"]);
    expect(d.matchingItems[0].answerKey).toBe(d.matchingItems[1].answerKey);
  });

  it("only keeps bloom levels and difficulties the backend accepts", () => {
    expect(draftFromQuestion({ question_type: "essay", bloom_level: "Apply", difficulty: "HARD" })).toMatchObject({
      bloomLevel: "apply",
      difficulty: "hard",
    });
    expect(draftFromQuestion({ question_type: "essay", bloom_level: "knowledge" }).bloomLevel).toBe("");
  });

  it("marks a question with a passage as linked to that passage", () => {
    const d = draftFromQuestion({ question_type: "essay", passage_id: 12 });
    expect(d.passageMode).toBe("existing");
    expect(d.passageId).toBe(12);
  });

  it("preserves a saved question-group association", () => {
    const d = draftFromQuestion({ question_type: "essay", group_id: 27 });
    expect(d.groupId).toBe(27);
    expect(buildQuestionPayloads(d, ctx())[0].group_id).toBe(27);
  });

  it("loads multiple supporting image paths from a saved question", () => {
    const d = draftFromQuestion({
      question_type: "essay",
      images: [
        { image_url: "questions/1/diagram.png", url: "https://cdn.example/diagram.png" },
        { image_url: "questions/1/map.jpg" },
      ],
    });
    expect(d.images).toEqual(["questions/1/diagram.png", "questions/1/map.jpg"]);
  });

  it("loads structured chart and table data from a saved standard question", () => {
    const d = draftFromQuestion({
      question_type: "essay",
      visualization_data: {
        chart: { type: "bar", title: "Rainfall", labels: ["Jan", "Feb"], series: [{ name: "mm", values: [12, 18] }] },
        table: { caption: "Monthly rainfall", headers: ["Month", "mm"], rows: [["Jan", "12"], ["Feb", "18"]] },
      },
    });
    expect(d.chart).toMatchObject({ type: "bar", title: "Rainfall", labels: ["Jan", "Feb"] });
    expect(d.chart?.series[0].values).toEqual(["12", "18"]);
    expect(d.table).toMatchObject({ caption: "Monthly rainfall", headers: ["Month", "mm"] });
  });
});

describe("changing the question type", () => {
  it("keeps written options when switching away and back", () => {
    const d = mc(["3", "4", "5", "6"], 1);
    const back = changeQuestionType(changeQuestionType(d, "essay"), "multiple_choice");
    expect(back.options.map((o) => o.text)).toEqual(["3", "4", "5", "6"]);
    expect(back.text).toBe(d.text);
  });

  it("gives True/False options, and empty options when going back to multiple choice", () => {
    const tf = changeQuestionType(createEmptyDraft("multiple_choice"), "true_false");
    expect(tf.options.map((o) => o.text)).toEqual(["True", "False"]);
    const back = changeQuestionType(tf, "multiple_choice");
    expect(back.options).toHaveLength(4);
    expect(back.options.every((o) => o.text === "")).toBe(true);
  });
});

describe("validation", () => {
  it("accepts a complete multiple-choice question", () => {
    expect(validateDraft(mc(["3", "4", "5", ""], 1))).toEqual([]);
  });

  it("requires a correct option, and it must not be empty", () => {
    expect(validateDraft(mc(["3", "4"], null)).map((i) => i.field)).toContain("correct");
    expect(validateDraft(mc(["3", "4", ""], 2)).map((i) => i.field)).toContain("correct");
  });

  it("rejects duplicate options", () => {
    expect(validateDraft(mc(["4", " 4 ", "5"], 0)).map((i) => i.field)).toContain("options");
  });

  it("requires question text unless there is an image", () => {
    const d = mc(["3", "4"], 0);
    d.text = "";
    expect(validateDraft(d).map((i) => i.field)).toContain("text");
    d.image = "data:image/jpeg;base64,AAA";
    expect(validateDraft(d).map((i) => i.field)).not.toContain("text");
  });

  it("requires a chosen passage when the passage is on", () => {
    const d = mc(["3", "4"], 0);
    d.passageMode = "existing";
    expect(validateDraft(d).map((i) => i.field)).toContain("passage");
    d.passageMode = "new";
    expect(validateDraft(d).map((i) => i.field)).toContain("passage");
    d.newPassageContent = "Once upon a time";
    expect(validateDraft(d)).toEqual([]);
  });

  it("requires every matching item to have an answer", () => {
    const d = createEmptyDraft("matching");
    d.matchingChoices = [
      { key: "a", text: "Mammal" },
      { key: "b", text: "Bird" },
    ];
    d.matchingItems = [
      { key: "1", text: "Dog", answerKey: "a", explanation: "" },
      { key: "2", text: "Eagle", answerKey: null, explanation: "" },
      { key: "3", text: "", answerKey: null, explanation: "" },
    ];
    expect(validateDraft(d).map((i) => i.field)).toEqual(["matchingAnswers"]);
    d.matchingItems[1].answerKey = "b";
    expect(validateDraft(d)).toEqual([]);
  });

  it("rejects points below 1 or with decimals", () => {
    const d = mc(["3", "4"], 0);
    d.points = 0;
    expect(validateDraft(d).map((i) => i.field)).toContain("points");
    d.points = 1.5;
    expect(validateDraft(d).map((i) => i.field)).toContain("points");
  });
});

describe("payloads", () => {
  it("sends trimmed, non-empty options for multiple choice", () => {
    const [p] = buildQuestionPayloads(mc([" 3 ", "4", ""], 1), ctx());
    expect(p.options).toEqual([
      { option_text: "3", is_correct: false },
      { option_text: "4", is_correct: true },
    ]);
    expect(p.created_by).toBe(3);
    expect(p.exam_id).toBe(7);
  });

  it("stores the fill-in-the-blank answer where the backend grades it", () => {
    const d = createEmptyDraft("blank");
    d.text = "The capital of Ethiopia is _____.";
    d.blankAnswer = " Addis Ababa ";
    const [p] = buildQuestionPayloads(d, ctx());
    expect(p.answer).toBe("Addis Ababa");
    expect(p.options).toEqual([{ option_text: "Addis Ababa", is_correct: true }]);
  });

  it("makes one question per item for per-item matching", () => {
    const d = createEmptyDraft("matching");
    d.matchingChoices = [
      { key: "a", text: "Mammal" },
      { key: "b", text: "Bird" },
    ];
    d.matchingItems = [
      { key: "1", text: "Dog", answerKey: "a", explanation: "" },
      { key: "2", text: "Eagle", answerKey: "b", explanation: "Has feathers" },
    ];
    const payloads = buildQuestionPayloads(d, ctx());
    expect(payloads).toHaveLength(2);
    expect(payloads[1]).toMatchObject({
      question_text: "Eagle",
      answer: "Bird",
      explanation: "Has feathers",
      options: [
        { option_text: "Mammal", is_correct: false },
        { option_text: "Bird", is_correct: true },
      ],
    });
  });

  it("makes one question with pairs for pairs matching", () => {
    const d = createEmptyDraft("matching");
    d.matchingFormat = "pairs";
    d.matchingChoices = [{ key: "a", text: "Mammal" }];
    d.matchingItems = [{ key: "1", text: "Dog", answerKey: "a", explanation: "" }];
    const payloads = buildQuestionPayloads(d, ctx());
    expect(payloads).toHaveLength(1);
    expect(payloads[0].matching_pairs).toEqual([{ left_item: "Dog", right_item: "Mammal" }]);
  });

  it("removes a saved image when the user removed it, and keeps it otherwise", () => {
    const d = mc(["3", "4"], 0);
    d.image = null;
    expect(buildQuestionPayloads(d, ctx({ isEdit: true, originalImage: "questions/a.jpg" }))[0].question_image).toBeNull();
    d.image = "questions/a.jpg";
    expect("question_image" in buildQuestionPayloads(d, ctx({ isEdit: true, originalImage: "questions/a.jpg" }))[0]).toBe(false);
    d.image = "data:image/jpeg;base64,AAA";
    expect(buildQuestionPayloads(d, ctx({ isEdit: true }))[0].question_image).toBe("data:image/jpeg;base64,AAA");
  });

  it("sends new gallery images and keeps saved image paths on edit", () => {
    const d = mc(["3", "4"], 0);
    d.images = ["questions/1/old.png", "data:image/png;base64,NEWIMAGE"];
    const [payload] = buildQuestionPayloads(d, ctx({ isEdit: true }));
    expect(payload.images_data).toEqual(["data:image/png;base64,NEWIMAGE"]);
    expect(payload.images_keep).toEqual(["questions/1/old.png"]);
    expect(payload.replace_images).toBe(true);
  });

  it("does not resend created_by when editing", () => {
    expect("created_by" in buildQuestionPayloads(mc(["3", "4"], 0), ctx({ isEdit: true }))[0]).toBe(false);
  });

  it("gives image-only questions the text the API requires", () => {
    const d = mc(["3", "4"], 0);
    d.text = "";
    d.image = "data:image/png;base64,AAA";
    expect(buildQuestionPayloads(d, ctx())[0].question_text).toBe(IMAGE_ONLY_TEXT);
  });

  it("only sends bloom levels the backend accepts", () => {
    expect(BLOOM_LEVELS).toEqual(["remember", "understand", "apply", "analyze", "evaluate", "create"]);
    const d = mc(["3", "4"], 0);
    d.bloomLevel = "apply";
    expect(buildQuestionPayloads(d, ctx())[0].bloom_level).toBe("apply");
  });

  it("sends new image gallery files and keeps saved image paths on edit", () => {
    const d = mc(["3", "4"], 0);
    d.images = ["questions/1/old.png", "data:image/png;base64,NEWIMAGE"];
    const [payload] = buildQuestionPayloads(d, ctx({ isEdit: true }));
    expect(payload.images_data).toEqual(["data:image/png;base64,NEWIMAGE"]);
    expect(payload.images_keep).toEqual(["questions/1/old.png"]);
    expect(payload.replace_images).toBe(true);
  });

  it("sends chart and table specs in the standard question visualization contract", () => {
    const d = mc(["3", "4"], 0);
    d.chart = {
      type: "line",
      title: "Growth",
      x_label: "Year",
      y_label: "Value",
      labels: ["2025", "2026"],
      series: [{ name: "Students", values: ["10", "15"] }],
    };
    d.table = {
      caption: "Results",
      headers: ["Year", "Students"],
      rows: [["2025", "10"], ["2026", "15"]],
    };
    const [payload] = buildQuestionPayloads(d, ctx());
    expect(payload.visualization_type).toBe("chart_table");
    expect(payload.visualization_data).toMatchObject({
      chart: { type: "line", labels: ["2025", "2026"], series: [{ name: "Students", values: [10, 15] }] },
      table: { caption: "Results", headers: ["Year", "Students"], rows: [["2025", "10"], ["2026", "15"]] },
    });
  });
});

describe("helpers", () => {
  it("letters options without collisions", () => {
    expect([0, 1, 25, 26, 27].map(optionLetter)).toEqual(["A", "B", "Z", "AA", "AB"]);
  });

  it("finds the saved id in the API's response shapes", () => {
    expect(extractSavedId({ id: 4 })).toBe(4);
    expect(extractSavedId({ data: { id: 5 } })).toBe(5);
    expect(extractSavedId([{ id: 6 }])).toBe(6);
    expect(extractSavedId({ questions: [{ id: 8 }] })).toBe(8);
    expect(extractSavedId({})).toBeNull();
  });

  it("compares drafts by content, not by row keys", () => {
    const a = mc(["3", "4"], 0);
    const b = { ...a, options: a.options.map((o, i) => ({ ...o, key: `x${i}` })) };
    expect(draftsEqual(a, b)).toBe(true);
    expect(draftsEqual(a, { ...a, text: "Other" })).toBe(false);
  });
});
