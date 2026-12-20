import { describe, expect, it } from "vitest";
import {
  changeQuestionType,
  dataUrlBytes,
  draftsToPayload,
  emptyQuestion,
  moveItem,
  parseTags,
  parseVideoUrl,
  previewAnswerIsCorrect,
  validateQuestions,
  videoEmbedUrl,
  type QuestionDraft,
} from "@/lib/standalone-quiz-api";
import {
  buildQuestion,
  parseCsv,
  parseLetters,
  parsePastedQuestions,
  parseType,
  rowsToQuestions,
  SHEET_COLUMNS,
  splitPair,
  templateCsv,
} from "@/lib/quiz-import";
import { autosaveKey, clearAutosave, loadAutosave, saveAutosave, savedAgo, type StorageLike } from "@/lib/quiz-autosave";

const opt = (key: string, option_text: string, match_text = "", is_correct = false) => ({
  key,
  option_text,
  option_image: null,
  is_correct,
  match_text,
});

const question = (patch: Partial<QuestionDraft>): QuestionDraft => ({ ...emptyQuestion(), question_text: "Q", ...patch });

const ordering = () =>
  question({ question_type: "ordering", options: [opt("a", "Prophase"), opt("b", "Metaphase"), opt("c", "Anaphase")] });

const matching = () =>
  question({
    question_type: "matching",
    options: [opt("a", "Mitochondria", "Makes energy"), opt("b", "Ribosome", "Makes proteins")],
  });

class MemoryStorage implements StorageLike {
  data = new Map<string, string>();
  limit = Infinity;
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    if (v.length > this.limit) throw new Error("QuotaExceededError");
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

describe("tags, video and helpers", () => {
  it("cleans tags: lower case, no duplicates, at most 10", () => {
    expect(parseTags(" Cells, #Grade 12 ,cells,, ")).toEqual(["cells", "grade 12"]);
    expect(parseTags(Array.from({ length: 15 }, (_, i) => `t${i}`).join(","))).toHaveLength(10);
  });

  it("reads YouTube and Vimeo links and rejects others", () => {
    expect(parseVideoUrl("https://youtu.be/dQw4w9WgXcQ")).toEqual({ provider: "youtube", id: "dQw4w9WgXcQ" });
    expect(parseVideoUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10")).toEqual({ provider: "youtube", id: "dQw4w9WgXcQ" });
    expect(parseVideoUrl("https://www.youtube.com/shorts/dQw4w9WgXcQ")?.id).toBe("dQw4w9WgXcQ");
    expect(parseVideoUrl("https://vimeo.com/123456789")).toEqual({ provider: "vimeo", id: "123456789" });
    expect(parseVideoUrl("https://evil.example.com/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(parseVideoUrl("javascript:alert(1)")).toBeNull();
    expect(videoEmbedUrl({ provider: "youtube", id: "dQw4w9WgXcQ" })).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  });

  it("measures data URLs and moves items", () => {
    expect(dataUrlBytes("data:audio/mpeg;base64,AAAA")).toBe(3);
    expect(dataUrlBytes("standalone-quizzes/a.mp3")).toBe(0);
    expect(moveItem(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(moveItem(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
  });

  it("switches a choice question to ordering and back without losing the answers", () => {
    const choice = question({ options: [opt("a", "One", "", true), opt("b", "Two"), opt("c", "Three")] });
    const ord = changeQuestionType(choice, "ordering");
    expect(ord.options.map((o) => o.option_text)).toEqual(["One", "Two", "Three"]);
    expect(ord.options.every((o) => !o.is_correct)).toBe(true);
    const back = changeQuestionType(ord, "single_choice");
    expect(back.options.filter((o) => o.is_correct)).toHaveLength(1);
  });
});

describe("validateQuestions for the new types and settings", () => {
  it("accepts a good ordering and matching question", () => {
    expect(validateQuestions([ordering(), matching()])).toEqual([]);
  });

  it("needs two items to order and complete, distinct pairs", () => {
    const shortOrder = question({ question_type: "ordering", options: [opt("a", "Only")] });
    const halfPair = question({ question_type: "matching", options: [opt("a", "Left", ""), opt("b", "", "Right")] });
    const samePair = question({ question_type: "matching", options: [opt("a", "x", "Same"), opt("b", "y", "same.")] });
    const problems = validateQuestions([shortOrder, halfPair, samePair]);
    expect(problems).toContain("Question 1 needs at least two items to put in order.");
    expect(problems).toContain("Question 2 has a pair with nothing on the left.");
    expect(problems).toContain("Question 2 has a pair with nothing on the right.");
    expect(problems).toContain("Question 3 uses the same right-hand answer twice.");
  });

  it("checks time limit, video, audio size and hint length", () => {
    const big = "data:audio/mpeg;base64," + "A".repeat(Math.ceil((8 * 1024 * 1024 + 10) / 3) * 4);
    const problems = validateQuestions([
      { ...ordering(), time_limit: "2" },
      { ...ordering(), video_url: "https://example.com/v" },
      { ...ordering(), audio: big },
      { ...ordering(), hint: "h".repeat(1001) },
      { ...ordering(), time_limit: "45", video_url: "https://youtu.be/dQw4w9WgXcQ" },
    ]);
    expect(problems).toEqual([
      "Question 1 time limit must be 5 to 3600 seconds, or empty.",
      "Question 2 video must be a YouTube or Vimeo link.",
      "Question 3 audio is larger than 8 MB.",
      "Question 4 hint is longer than 1000 characters.",
    ]);
  });
});

describe("draftsToPayload with the new fields", () => {
  it("sends order items in order and pairs with their match, never marked correct", () => {
    const [ord, match] = draftsToPayload([
      { ...ordering(), difficulty: "hard", tags: "Cells, biology", hint: " Start with P ", time_limit: "60" },
      { ...matching(), video_url: "https://youtu.be/dQw4w9WgXcQ", audio: "data:audio/mpeg;base64,AAAA" },
    ]);
    expect(ord.options.map((o) => o.option_text)).toEqual(["Prophase", "Metaphase", "Anaphase"]);
    expect(ord.options.every((o) => o.is_correct === false)).toBe(true);
    expect(ord).toMatchObject({ difficulty: "hard", tags: ["cells", "biology"], hint: "Start with P", time_limit_seconds: 60 });
    expect(match.options).toEqual([
      { option_text: "Mitochondria", option_image: null, is_correct: false, match_text: "Makes energy" },
      { option_text: "Ribosome", option_image: null, is_correct: false, match_text: "Makes proteins" },
    ]);
    expect(match.media).toEqual({ video: "https://youtu.be/dQw4w9WgXcQ", audio: "data:audio/mpeg;base64,AAAA" });
    expect(match).toMatchObject({ difficulty: null, tags: [], hint: null, time_limit_seconds: null });
  });
});

describe("previewAnswerIsCorrect for the new types", () => {
  it("grades ordering by exact order", () => {
    expect(previewAnswerIsCorrect(ordering(), ["a", "b", "c"])).toBe(true);
    expect(previewAnswerIsCorrect(ordering(), ["b", "a", "c"])).toBe(false);
    expect(previewAnswerIsCorrect(ordering(), undefined)).toBe(false);
  });

  it("grades matching by every pair, ignoring case and spaces", () => {
    expect(previewAnswerIsCorrect(matching(), ["a=makes  energy", "b=Makes proteins"])).toBe(true);
    expect(previewAnswerIsCorrect(matching(), ["a=Makes proteins", "b=Makes energy"])).toBe(false);
    expect(previewAnswerIsCorrect(matching(), ["a=Makes energy"])).toBe(false);
  });
});

describe("quiz import", () => {
  it("reads type names and answer letters", () => {
    expect(parseType("MCQ")).toBe("single_choice");
    expect(parseType("multiple")).toBe("multiple_choice");
    expect(parseType("True/False")).toBe("true_false");
    expect(parseType("ordering")).toBe("ordering");
    expect(parseType("match")).toBe("matching");
    expect(parseType("essay")).toBeNull();
    expect(parseLetters("a, C")).toEqual([0, 2]);
    expect(parseLetters("B and D")).toEqual([1, 3]);
    expect(splitPair("Ribosome => Makes proteins")).toEqual(["Ribosome", "Makes proteins"]);
  });

  it("turns the template into one question of each type", () => {
    const { questions, errors } = rowsToQuestions(parseCsv(templateCsv()));
    expect(errors).toEqual([]);
    expect(questions.map((q) => q.question_type)).toEqual([
      "single_choice",
      "multiple_choice",
      "true_false",
      "fill_blank",
      "ordering",
      "matching",
    ]);
    expect(validateQuestions(questions)).toEqual([]);
    const [first, , , blank, ord, match] = questions;
    expect(first.options.find((o) => o.is_correct)?.option_text).toBe("Mitochondria");
    expect(first).toMatchObject({ difficulty: "easy", tags: "cells", hint: "Think about energy.", time_limit: "30" });
    expect(blank.accepted_answers).toEqual(["7", "seven"]);
    expect(ord.options.map((o) => o.option_text)).toEqual(["Prophase", "Metaphase", "Anaphase", "Telophase"]);
    expect(match.options.map((o) => [o.option_text, o.match_text])).toContainEqual(["Nucleus", "Holds DNA"]);
    expect(SHEET_COLUMNS[0]).toBe("type");
  });

  it("reads quoted CSV cells with commas and quotes", () => {
    expect(parseCsv('a,"b, c","say ""hi"""\r\n1,2,3')).toEqual([
      ["a", "b, c", 'say "hi"'],
      ["1", "2", "3"],
    ]);
  });

  it("reports rows it cannot use, with the row number", () => {
    const { questions, errors } = rowsToQuestions([
      ["Question", "A", "B", "Answer"],
      ["Capital of Ethiopia?", "Addis Ababa", "Nairobi", "A"],
      ["", "x", "y", "A"],
      ["No answer marked", "x", "y", ""],
      ["Written-out answer", "Red", "Blue", "blue"],
    ]);
    expect(questions).toHaveLength(2);
    expect(questions[1].options.find((o) => o.is_correct)?.option_text).toBe("Blue");
    expect(errors).toEqual(["Row 3: the question is empty.", "Row 4: say which answer is right, e.g. B or A,C."]);
    expect(rowsToQuestions([["text", "answer"], ["x", "y"]]).questions[0]).toMatchObject({ question_text: "x", accepted_answers: ["y"] });
    expect(rowsToQuestions([["nothing"], ["x"]]).errors[0]).toMatch(/question/);
  });

  it("rejects an unknown type and a bad points value", () => {
    expect(buildQuestion({ type: "essay", question: "Q", options: [], correct: "" }, "Row 2")).toBe('Row 2: unknown type "essay".');
    expect(buildQuestion({ type: "", question: "Q", options: ["a", "b"], correct: "A", points: "-1" }, "Row 2")).toMatch(/points/);
  });

  it("reads questions pasted from Word", () => {
    const text = [
      "1. What is the powerhouse of the cell?",
      "A. Nucleus",
      "B. Mitochondria *",
      "C) Ribosome",
      "Explanation: Mitochondria make ATP",
      "for the cell.",
      "Difficulty: Easy",
      "",
      "2. Which are prime?",
      "A. 2",
      "B. 4",
      "C. 5",
      "Answer: A, C",
      "Points: 2",
      "",
      "3) Put these in order.",
      "Type: ordering",
      "A. One",
      "B. Two",
      "C. Three",
      "Time: 45 seconds",
      "",
      "4. Match them.",
      "Type: matching",
      "A. Cat => Meow",
      "B. Dog => Woof",
      "",
      "5. The sky is green.",
      "Answer: False",
    ].join("\n");
    const { questions, errors } = parsePastedQuestions(text);
    expect(errors).toEqual([]);
    expect(questions.map((q) => q.question_type)).toEqual(["single_choice", "multiple_choice", "ordering", "matching", "true_false"]);
    expect(questions[0].options.find((o) => o.is_correct)?.option_text).toBe("Mitochondria");
    expect(questions[0].explanation).toBe("Mitochondria make ATP\nfor the cell.");
    expect(questions[0].difficulty).toBe("easy");
    expect(questions[1].options.filter((o) => o.is_correct).map((o) => o.option_text)).toEqual(["2", "5"]);
    expect(questions[1].points).toBe("2");
    expect(questions[2].time_limit).toBe("45");
    expect(questions[3].options.map((o) => o.match_text)).toEqual(["Meow", "Woof"]);
    expect(questions[4].options.find((o) => o.is_correct)?.option_text).toBe("False");
    expect(validateQuestions(questions)).toEqual([]);
  });

  it("says when nothing was found", () => {
    expect(parsePastedQuestions("   ").errors[0]).toMatch(/No questions/);
  });
});

describe("autosave", () => {
  const form = { title: "Cells sprint" };

  it("saves, loads and clears per quiz", () => {
    const storage = new MemoryStorage();
    const now = new Date("2026-12-20T10:00:00Z");
    expect(saveAutosave(storage, 7, form, [ordering()], now)).toBe("saved");
    expect(storage.data.has(autosaveKey(7))).toBe(true);
    expect(autosaveKey(null)).toBe("ofijan-quiz-draft:new");
    const entry = loadAutosave(storage, 7, { title: "", description: "" });
    expect(entry?.form).toEqual({ title: "Cells sprint", description: "" });
    expect(entry?.questions[0].options.map((o) => o.option_text)).toEqual(["Prophase", "Metaphase", "Anaphase"]);
    expect(entry?.savedAt).toBe(now.toISOString());
    expect(loadAutosave(storage, 8, form)).toBeNull();
    clearAutosave(storage, 7);
    expect(loadAutosave(storage, 7, form)).toBeNull();
  });

  it("fills out entries saved by an older editor", () => {
    const storage = new MemoryStorage();
    storage.setItem(
      autosaveKey(1),
      JSON.stringify({ version: 1, savedAt: "2026-12-20T10:00:00Z", form, questions: [{ question_text: "Old", options: [{ key: "a", option_text: "x" }] }] })
    );
    const entry = loadAutosave(storage, 1, form);
    expect(entry?.questions[0]).toMatchObject({ question_text: "Old", difficulty: "", hint: "", video_url: "" });
    expect(entry?.questions[0].options[0]).toMatchObject({ option_text: "x", match_text: "", is_correct: false, option_image: null });
  });

  it("ignores broken entries", () => {
    const storage = new MemoryStorage();
    storage.setItem(autosaveKey(1), "{not json");
    expect(loadAutosave(storage, 1, form)).toBeNull();
    storage.setItem(autosaveKey(1), JSON.stringify({ version: 2 }));
    expect(loadAutosave(storage, 1, form)).toBeNull();
  });

  it("drops new images and audio when the browser is out of room", () => {
    const storage = new MemoryStorage();
    const withMedia = { ...ordering(), audio: "data:audio/mpeg;base64," + "A".repeat(5000), question_image: "standalone-quizzes/kept.png" };
    storage.limit = 4000;
    expect(saveAutosave(storage, 1, form, [withMedia])).toBe("saved-without-media");
    const entry = loadAutosave(storage, 1, form);
    expect(entry?.mediaDropped).toBe(true);
    expect(entry?.questions[0].audio).toBeNull();
    expect(entry?.questions[0].question_image).toBe("standalone-quizzes/kept.png");
    storage.limit = 10;
    expect(saveAutosave(storage, 2, form, [withMedia])).toBe("failed");
  });

  it("says how long ago it saved", () => {
    const now = new Date("2026-12-20T10:00:00Z");
    expect(savedAgo("2026-12-20T09:59:30Z", now)).toBe("just now");
    expect(savedAgo("2026-12-20T09:55:00Z", now)).toBe("5 minutes ago");
    expect(savedAgo("2026-12-20T09:00:00Z", now)).toBe("1 hour ago");
  });
});
