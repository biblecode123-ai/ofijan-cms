import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fetchQuestionsForDepartment, fetchQuestionForDepartment } from "@/lib/telegram-questions-service";
import { telegramSettingsStore } from "@/lib/telegram-settings-store";

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  telegramSettingsStore.resetForTest();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Strict Department Question Isolation", () => {
  const CS_EXAM = { id: 10870, exam_title: "Object-Oriented Programming model exam", department_id: 1 };
  const CIVIL_EXAM = { id: 10850, exam_title: "Civil Engineering Model Training Exam", department_id: 2 };
  const NURSING_EXAM = { id: 10829, exam_title: "2017 Nursing Exit Exam", department_id: 31 };

  const CS_QUESTION = {
    id: 9001,
    question_text: "Which OOP principle protects an object's internal data?",
    options: [
      { option_text: "Encapsulation", is_correct: 1 },
      { option_text: "Inheritance", is_correct: 0 },
    ],
    department_id: 1,
    exam: CS_EXAM,
  };

  const CIVIL_QUESTION = {
    id: 9002,
    question_text: "Calculate bending moment of a simply supported beam with point load.",
    options: [
      { option_text: "PL/4", is_correct: 1 },
      { option_text: "PL/2", is_correct: 0 },
    ],
    department_id: 2,
    exam: CIVIL_EXAM,
  };

  const NURSING_QUESTION = {
    id: 9003,
    question_text: "A patient is prescribed sublingual nitroglycerin. What is the priority nursing assessment?",
    options: [
      { option_text: "Blood pressure", is_correct: 1 },
      { option_text: "Respiratory rate", is_correct: 0 },
    ],
    department_id: 31,
    exam: NURSING_EXAM,
  };

  it("fetches Civil Engineering questions via department exams and NEVER leaks CS questions", async () => {
    fetchMock.mockImplementation(async (url: string) => {
      // 1. Department 2 lookup
      if (url.includes("/departments/2")) {
        return {
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({
            data: {
              id: 2,
              name: "Civil Engineering",
              exams: [CIVIL_EXAM],
            },
          }),
        };
      }
      // 2. Exam questions lookup
      if (url.includes(`/exams/${CIVIL_EXAM.id}/questions`)) {
        return {
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({
            data: {
              questions: [CIVIL_QUESTION],
            },
          }),
        };
      }
      return { ok: false, status: 404, json: async () => ({ error: "Not found" }) };
    });

    const questions = await fetchQuestionsForDepartment(2, 5);
    expect(questions.length).toBe(1);
    expect(questions[0].id).toBe(CIVIL_QUESTION.id);
    expect(questions[0].question_text).toContain("bending moment");
    expect(questions[0].department_id).toBe(2);
  });

  it("fetches Nursing questions via department exams and NEVER leaks CS questions", async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url.includes("/departments/31")) {
        return {
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({
            data: {
              id: 31,
              name: "Nursing",
              exams: [NURSING_EXAM],
            },
          }),
        };
      }
      if (url.includes(`/exams/${NURSING_EXAM.id}/questions`)) {
        return {
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({
            data: {
              questions: [NURSING_QUESTION],
            },
          }),
        };
      }
      return { ok: false, status: 404, json: async () => ({ error: "Not found" }) };
    });

    const q = await fetchQuestionForDepartment(31);
    expect(q).not.toBeNull();
    expect(q?.id).toBe(NURSING_QUESTION.id);
    expect(q?.question_text).toContain("nitroglycerin");
    expect(q?.department_id).toBe(31);
  });

  it("strictly rejects and discards Computer Science questions if backend returns cross-department data", async () => {
    // Simulate flawed backend returning CS question when dept 2 is requested via /questions
    fetchMock.mockImplementation(async (url: string) => {
      if (url.includes("/departments/2")) {
        return { ok: false, status: 404, json: async () => ({}) };
      }
      if (url.includes("/exams?per_page=100")) {
        return { ok: true, headers: new Headers({ "content-type": "application/json" }), json: async () => ({ data: [] }) };
      }
      if (url.includes("/questions") && url.includes("department_id=2")) {
        // Returns CS question (dept_id = 1)
        return {
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({
            data: [CS_QUESTION],
          }),
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    const questions = await fetchQuestionsForDepartment(2, 5);
    // Should be rejected because CS question does NOT belong to department 2!
    expect(questions.length).toBe(0);
  });
});
