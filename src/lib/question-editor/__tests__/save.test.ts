import { describe, it, expect, vi } from "vitest";
import { saveQuestionDraft, saveErrorMessage, PartialSaveError, type SaveApis } from "../save";
import { createEmptyDraft, draftFromQuestion, type QuestionDraft } from "../model";

function apis(overrides: Partial<Record<keyof SaveApis, ReturnType<typeof vi.fn>>> = {}) {
  let next = 100;
  const base = {
    createQuestion: vi.fn(async () => ({ id: next++ })),
    updateQuestion: vi.fn(async (id: number) => ({ id })),
    teacherAddQuestions: vi.fn(async (_examId: number, body: { questions: unknown[] }) => ({
      message: "ok",
      questions: body.questions.map(() => ({ id: next++ })),
    })),
    createPassage: vi.fn(async () => ({ id: 55 })),
    deletePassage: vi.fn(async () => undefined),
  };
  return { ...base, ...overrides } as typeof base;
}

function mcDraft(): QuestionDraft {
  const d = createEmptyDraft("multiple_choice", 2);
  d.text = "2 + 2 = ?";
  d.options = d.options.map((o, i) => ({ ...o, text: ["3", "4", "5", ""][i], correct: i === 1 }));
  return d;
}

describe("saveQuestionDraft", () => {
  it("creates through the question API for admins", async () => {
    const a = apis();
    const result = await saveQuestionDraft({ draft: mcDraft(), original: null, role: "admin", examId: 9, questionId: null, userId: 1 }, a);
    expect(result.ids).toEqual([100]);
    expect(a.createQuestion).toHaveBeenCalledTimes(1);
    const payload = (a.createQuestion.mock.calls as any)[0][0];
    expect(payload.exam_id).toBe(9);
    expect(payload.options).toEqual([
      { option_text: "3", is_correct: false },
      { option_text: "4", is_correct: true },
      { option_text: "5", is_correct: false },
    ]);
    expect(a.teacherAddQuestions).not.toHaveBeenCalled();
  });

  it("creates a new passage first and links the question to it", async () => {
    const a = apis();
    const d = mcDraft();
    d.passageMode = "new";
    d.newPassageTitle = "  Rivers ";
    d.newPassageContent = "The Abay flows north.";
    const result = await saveQuestionDraft({ draft: d, original: null, role: "encoder", examId: 9, questionId: null }, a);
    expect(a.createPassage).toHaveBeenCalledWith({ title: "Rivers", content: "The Abay flows north." });
    expect((a.createQuestion.mock.calls as any)[0][0].passage_id).toBe(55);
    expect(result.createdPassageId).toBe(55);
  });

  it("deletes a newly created passage when question creation fails", async () => {
    const a = apis({
      createQuestion: vi.fn(async () => { throw new Error("question save failed"); }),
      deletePassage: vi.fn(async () => undefined),
    });
    const d = mcDraft();
    d.passageMode = "new";
    d.newPassageContent = "Reading passage";
    await expect(saveQuestionDraft({ draft: d, original: null, role: "admin", examId: 9, questionId: null }, a)).rejects.toThrow("question save failed");
    expect(a.deletePassage).toHaveBeenCalledWith(55);
  });

  it("stops before saving the question when the passage isn't confirmed", async () => {
    const a = apis({ createPassage: vi.fn(async () => ({})) });
    const d = mcDraft();
    d.passageMode = "new";
    d.newPassageContent = "Text";
    await expect(saveQuestionDraft({ draft: d, original: null, role: "admin", examId: 9, questionId: null }, a)).rejects.toThrow(/passage was not saved/);
    expect(a.createQuestion).not.toHaveBeenCalled();
  });

  it("uses the teacher endpoint and then sets the fields it ignores", async () => {
    const a = apis();
    const d = mcDraft();
    d.bloomLevel = "apply";
    d.difficulty = "hard";
    d.image = "data:image/png;base64,AAAA";
    const result = await saveQuestionDraft(
      { draft: d, original: null, role: "teacher", examId: 9, questionId: null, courseId: 3, topicId: 4 },
      a,
    );
    expect(a.teacherAddQuestions).toHaveBeenCalledTimes(1);
    expect(a.createQuestion).not.toHaveBeenCalled();
    expect(result.ids).toEqual([100]);
    expect(a.updateQuestion).toHaveBeenCalledWith(100, {
      question_image: "data:image/png;base64,AAAA",
      bloom_level: "apply",
      difficulty: "hard",
      course_id: 3,
    });
  });

  it("sends multiple image gallery fields through the teacher follow-up", async () => {
    const a = apis();
    const d = mcDraft();
    d.images = ["data:image/png;base64,AAAA"];
    await saveQuestionDraft({ draft: d, original: null, role: "teacher", examId: 9, questionId: null }, a);
    expect(a.updateQuestion).toHaveBeenCalledWith(100, expect.objectContaining({
      images_data: ["data:image/png;base64,AAAA"],
      images_keep: [],
      replace_images: true,
    }));
  });

  it("skips the teacher follow-up when nothing was dropped", async () => {
    const a = apis();
    await saveQuestionDraft({ draft: mcDraft(), original: null, role: "teacher", examId: 9, questionId: null }, a);
    expect(a.updateQuestion).not.toHaveBeenCalled();
  });

  it("reports a teacher save whose follow-up failed as saved, with a warning", async () => {
    const a = apis({ updateQuestion: vi.fn(async () => Promise.reject(new Error("nope"))) });
    const d = mcDraft();
    d.difficulty = "easy";
    const err = await saveQuestionDraft({ draft: d, original: null, role: "teacher", examId: 9, questionId: null }, a).catch((e) => e);
    expect(err).toBeInstanceOf(PartialSaveError);
    expect(err.kind).toBe("extras");
    expect(err.savedIds).toEqual([100]);
  });

  it("saves one question per matching item and reports a part-way failure", async () => {
    let calls = 0;
    const a = apis({
      createQuestion: vi.fn(async () => {
        calls += 1;
        if (calls === 2) throw new Error("server down");
        return { data: { id: 200 + calls } };
      }),
    });
    const d = createEmptyDraft("matching");
    d.matchingChoices = d.matchingChoices.map((c, i) => ({ ...c, text: ["Addis Ababa", "Nairobi", "Cairo", ""][i] }));
    d.matchingItems = d.matchingItems.map((it, i) => ({ ...it, text: ["Ethiopia", "Kenya", "Egypt"][i], answerKey: d.matchingChoices[i].key }));
    const err = await saveQuestionDraft({ draft: d, original: null, role: "admin", examId: 9, questionId: null }, a).catch((e) => e);
    expect(err).toBeInstanceOf(PartialSaveError);
    expect(err.kind).toBe("items");
    expect(err.savedIds).toEqual([201]);
    expect(err.message).toMatch(/1 of 3/);
  });

  it("leaves unchanged options out of an update so their ids survive", async () => {
    const a = apis();
    const saved = {
      question_text: "Capital of Ethiopia?",
      question_type: "multiple_choice",
      options: [
        { id: 1, option_text: "Addis Ababa", is_correct: 1 },
        { id: 2, option_text: "Gondar", is_correct: 0 },
      ],
    };
    const original = draftFromQuestion(saved);
    const edited = { ...original, text: "What is the capital of Ethiopia?" };
    await saveQuestionDraft({ draft: edited, original, role: "teacher", examId: 9, questionId: 77 }, a);
    const [id, payload] = a.updateQuestion.mock.calls[0] as any;
    expect(id).toBe(77);
    expect(payload.question_text).toBe("What is the capital of Ethiopia?");
    expect(payload).not.toHaveProperty("options");
    expect(payload).not.toHaveProperty("created_by");
  });

  it("sends options on update when they changed", async () => {
    const a = apis();
    const original = draftFromQuestion({
      question_text: "Q",
      question_type: "multiple_choice",
      options: [
        { option_text: "A", is_correct: true },
        { option_text: "B", is_correct: false },
      ],
    });
    const edited = { ...original, options: original.options.map((o) => ({ ...o, correct: !o.correct })) };
    await saveQuestionDraft({ draft: edited, original, role: "admin", examId: 9, questionId: 5 }, a);
    expect((a.updateQuestion.mock.calls[0] as any)[1].options).toEqual([
      { option_text: "A", is_correct: false },
      { option_text: "B", is_correct: true },
    ]);
  });

  it("sends question_image null when a saved image is removed", async () => {
    const a = apis();
    const original = draftFromQuestion({ question_text: "Q", question_type: "essay", question_image: "questions/a.png" });
    await saveQuestionDraft(
      { draft: { ...original, image: null }, original, role: "admin", examId: 9, questionId: 5, originalImage: "questions/a.png" },
      a,
    );
    expect((a.updateQuestion.mock.calls[0] as any)[1].question_image).toBeNull();
  });
});

describe("saveErrorMessage", () => {
  it("joins Laravel field errors", () => {
    expect(saveErrorMessage({ errors: { bloom_level: ["The selected bloom level is invalid."] } }, false)).toBe(
      "The server rejected the question: The selected bloom level is invalid.",
    );
  });
  it("explains common statuses", () => {
    expect(saveErrorMessage({ status: 403 }, false)).toMatch(/permission/);
    expect(saveErrorMessage({ status: 500 }, true)).toMatch(/server had a problem/);
  });
});
