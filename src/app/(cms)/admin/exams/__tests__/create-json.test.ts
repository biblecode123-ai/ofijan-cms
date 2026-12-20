import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import {
  handleExamValidateJson,
  handleExamCreateNew,
} from "@/lib/exams-import-export-handler";

function createMockRequest(body: any, contentType: string = "application/json"): NextRequest {
  const isFormData = contentType.includes("multipart/form-data");
  let bodyString: string;

  if (typeof body === "string") {
    bodyString = body;
  } else {
    bodyString = JSON.stringify(body);
  }

  const req = new NextRequest("http://localhost:3000/api/v1/admin/exams/validate-json", {
    method: "POST",
    headers: {
      "content-type": contentType,
    },
    body: bodyString,
  });

  return req;
}

describe("Exam JSON Import & Validation Workflow", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe("handleExamValidateJson", () => {
    it("validates a healthy exam JSON and generates correct audit and preview metrics", async () => {
      const samplePayload = {
        exam_title: "Microbiology Assessment 2026",
        description: "Comprehensive test",
        category_id: 3,
        total_time: 90,
        passing_percentage: 60,
        questions: [
          {
            question_text: "What is the primary function of mitochondria?",
            points: 2,
            difficulty: "easy",
            explanation: "Mitochondria produce ATP through cellular respiration.",
            options: [
              { option_text: "Energy production", is_correct: true },
              { option_text: "Protein synthesis", is_correct: false },
            ],
          },
          {
            question_text: "Which of the following is a prokaryote?",
            points: 1,
            difficulty: "medium",
            explanation: "Bacteria are unicellular prokaryotic microorganisms.",
            options: [
              { option_text: "Bacteria", is_correct: true },
              { option_text: "Yeast", is_correct: false },
            ],
          },
        ],
      };

      const req = createMockRequest(samplePayload);
      const res = await handleExamValidateJson(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.valid).toBe(true);
      expect(data.detected_metadata.exam_title).toBe("Microbiology Assessment 2026");
      expect(data.detected_metadata.category_id).toBe(3);
      expect(data.detected_metadata.total_time).toBe(90);
      expect(data.detected_metadata.passing_percentage).toBe(60);

      // Question Audit
      expect(data.question_audit.total_questions).toBe(2);
      expect(data.question_audit.total_marks).toBe(3); // 2 + 1
      expect(data.question_audit.missing_explanation_count).toBe(0);
      expect(data.question_audit.missing_correct_answer_count).toBe(0);
      expect(data.question_audit.empty_options_count).toBe(0);

      // Preview
      expect(data.questions_preview.length).toBe(2);
      expect(data.questions_preview[0].question_text).toBe("What is the primary function of mitochondria?");
      expect(data.questions_preview[0].options[0].is_correct).toBe(true);
    });

    it("audits question flaws: missing explanation, missing correct answer, and empty options", async () => {
      const flawedPayload = {
        exam_title: "Flawed Biology Test",
        questions: [
          {
            question_text: "Question with no correct answer and no explanation",
            options: [
              { option_text: "Option A", is_correct: false },
              { option_text: "Option B", is_correct: false },
            ],
          },
          {
            question_text: "Question with fewer than 2 options",
            explanation: "Some explanation",
            options: [
              { option_text: "Only option", is_correct: true },
            ],
          },
        ],
      };

      const req = createMockRequest(flawedPayload);
      const res = await handleExamValidateJson(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.valid).toBe(true);
      expect(data.question_audit.missing_correct_answer_count).toBe(1);
      expect(data.question_audit.missing_explanation_count).toBe(1);
      expect(data.question_audit.empty_options_count).toBe(1);
      expect(data.question_audit.issues.length).toBeGreaterThanOrEqual(2);
    });

    it("rejects payload without questions with valid=false", async () => {
      const emptyPayload = {
        exam_title: "Empty Exam",
        questions: [],
      };

      const req = createMockRequest(emptyPayload);
      const res = await handleExamValidateJson(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.valid).toBe(false);
      expect(data.errors.length).toBeGreaterThan(0);
    });
  });

  describe("handleExamCreateNew", () => {
    it("rejects creation if category_id is missing (prohibits silent default to 1)", async () => {
      const payload = {
        exam_title: "Valid Title",
        total_time: 60,
        // category_id deliberately omitted
        questions: [{ question_text: "Q1", options: [{ option_text: "A", is_correct: true }] }],
      };

      const req = createMockRequest(payload);
      const res = await handleExamCreateNew(req, "http://localhost:8000", null);
      const data = await res.json();

      expect(res.status).toBe(422);
      expect(data.error).toMatch(/category is required/i);
    });

    it("rejects creation if duration is 0 or negative", async () => {
      const payload = {
        exam_title: "Valid Title",
        category_id: 2,
        total_time: 0, // invalid duration
        questions: [{ question_text: "Q1", options: [{ option_text: "A", is_correct: true }] }],
      };

      const req = createMockRequest(payload);
      const res = await handleExamCreateNew(req, "http://localhost:8000", null);
      const data = await res.json();

      expect(res.status).toBe(422);
      expect(data.error).toMatch(/at least 1 minute/i);
    });

    it("successfully creates exam and applies admin config overrides", async () => {
      const payload = {
        exam_title: "Original Detected Title",
        category_id: 1,
        total_time: 30,
        questions: [
          {
            question_text: "Sample Q",
            points: 5,
            options: [{ option_text: "Opt 1", is_correct: true }],
          },
        ],
        config: {
          exam_title: "Admin Overridden Title",
          category_id: 4,
          total_time: 120,
          is_premium: true,
          audience: "premium",
        },
      };

      // Mock global fetch for backend calls
      const originalFetch = global.fetch;
      global.fetch = vi.fn().mockImplementation(async (url: string, init: any) => {
        if (url.includes("/api/v1/admin/exams/create-json")) {
          // Simulate atomic backend response
          const body = JSON.parse(init.body);
          expect(body.config.exam_title).toBe("Admin Overridden Title");
          expect(body.config.category_id).toBe(4);
          expect(body.config.total_time).toBe(120);

          return {
            ok: true,
            status: 201,
            json: async () => ({
              ok: true,
              exam_id: 999,
              total_questions_created: 1,
              total_marks: 5,
            }),
          };
        }
        return { ok: false, status: 404, json: async () => ({}) };
      }) as any;

      try {
        const req = createMockRequest(payload);
        const res = await handleExamCreateNew(req, "http://localhost:8000", "Bearer fake-token");
        const data = await res.json();

        expect(res.status).toBe(201);
        expect(data.exam_id).toBe(999);
        expect(data.created_exams[0].exam_title).toBe("Admin Overridden Title");
      } finally {
        global.fetch = originalFetch;
      }
    });
  });

  describe("multi-exam import", () => {
    it("validates every exam in a multi-exam file", async () => {
      const multiPayload = {
        exams: [
          {
            exam_title: "Exam One",
            category_id: 1,
            total_time: 60,
            questions: [
              {
                question_text: "Q1",
                options: [{ option_text: "A", is_correct: true }],
              },
            ],
          },
          {
            exam_title: "Exam Two",
            category_id: 2,
            total_time: 30,
            questions: [
              {
                question_text: "",
                options: [{ option_text: "B", is_correct: true }],
              },
            ],
          },
        ],
      };

      const req = createMockRequest(multiPayload);
      const res = await handleExamValidateJson(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.exams).toHaveLength(2);
      expect(data.exams[0].valid).toBe(true);
      expect(data.exams[1].valid).toBe(false);
      expect(data.errors.some((e: string) => e.includes("Exam #2"))).toBe(true);
    });

    it("does not let form config override multi-exam values", async () => {
      const multiPayload = {
        exams: [
          {
            exam_title: "Exam One",
            category_id: 1,
            total_time: 60,
            questions: [
              { question_text: "Q1", options: [{ option_text: "A", is_correct: true }] },
            ],
          },
          {
            exam_title: "Exam Two",
            category_id: 2,
            total_time: 30,
            questions: [
              { question_text: "Q2", options: [{ option_text: "B", is_correct: true }] },
            ],
          },
        ],
        config: {
          exam_title: "OVERRIDE TITLE",
          category_id: 999,
          total_time: 999,
        },
      };

      const originalFetch = global.fetch;
      global.fetch = vi.fn().mockImplementation(async (url: string, init: any) => {
        if (url.includes("/api/v1/admin/exams/create-many")) {
          const body = JSON.parse(init.body);
          expect(body.exams[0].exam_title).toBe("Exam One");
          expect(body.exams[1].exam_title).toBe("Exam Two");
          return {
            ok: true,
            status: 201,
            json: async () => ({
              success: true,
              total_exams_created: 2,
              total_questions_created: 2,
              total_marks: 2,
              exams: [
                { exam_id: 101, exam_title: "Exam One", total_questions_created: 1 },
                { exam_id: 102, exam_title: "Exam Two", total_questions_created: 1 },
              ],
            }),
          };
        }
        return { ok: false, status: 404, json: async () => ({}) };
      }) as any;

      try {
        const req = createMockRequest(multiPayload);
        const res = await handleExamCreateNew(req, "http://localhost:8000", "Bearer fake-token");
        const data = await res.json();

        expect(res.status).toBe(201);
        expect(data.total_exams_created).toBe(2);
        expect(data.created_exams[0].exam_title).toBe("Exam One");
      } finally {
        global.fetch = originalFetch;
      }
    });

    it("sends course_id for the exam", async () => {
      const payload = {
        exam_title: "Course Exam",
        category_id: 1,
        total_time: 60,
        course_id: 8547,
        questions: [
          { question_text: "Q1", options: [{ option_text: "A", is_correct: true }] },
        ],
      };

      const originalFetch = global.fetch;
      global.fetch = vi.fn().mockImplementation(async (url: string, init: any) => {
        if (url.includes("/api/v1/admin/exams/create-json")) {
          const body = JSON.parse(init.body);
          expect(body.config.course_id).toBe(8547);
          return {
            ok: true,
            status: 201,
            json: async () => ({
              ok: true,
              exam_id: 777,
              total_questions_created: 1,
              total_marks: 1,
            }),
          };
        }
        return { ok: false, status: 404, json: async () => ({}) };
      }) as any;

      try {
        const req = createMockRequest(payload);
        const res = await handleExamCreateNew(req, "http://localhost:8000", "Bearer fake-token");
        const data = await res.json();

        expect(res.status).toBe(201);
        expect(data.exam_id).toBe(777);
      } finally {
        global.fetch = originalFetch;
      }
    });
  });
});
