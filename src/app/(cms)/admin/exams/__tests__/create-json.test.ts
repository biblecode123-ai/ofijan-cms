import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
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
      expect(data.valid).toBe(false);
      expect(data.errors.some((message: string) => message.includes("No option is marked as correct"))).toBe(true);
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

    it("preserves false booleans and instruction arrays from multipart CMS configuration", async () => {
      const form = new FormData();
      const payload = {
        exam_title: "File Title",
        category_id: 1,
        total_time: 60,
        questions: [
          {
            question_text: "A valid question?",
            options: [
              { option_text: "Correct", is_correct: true },
              { option_text: "Wrong", is_correct: false },
            ],
          },
        ],
      };
      form.append("json_file", new File([JSON.stringify(payload)], "exam.json", { type: "application/json" }));
      form.append("config", JSON.stringify({
        exam_title: "Configured Title",
        category_id: 1,
        total_time: 60,
        is_active: false,
        is_premium: false,
        instructions: ["Read carefully"],
      }));
      form.append("is_active", "false");
      form.append("is_premium", "false");
      form.append("instructions", JSON.stringify(["Read carefully"]));

      const originalFetch = global.fetch;
      global.fetch = vi.fn().mockImplementation(async (url: string, init: any) => {
        if (String(url).includes("/api/v1/admin/exams/create-json")) {
          const body = JSON.parse(init.body);
          expect(body.config.exam_title).toBe("Configured Title");
          expect(body.config.is_active).toBe(false);
          expect(body.config.is_premium).toBe(false);
          expect(body.config.instructions).toEqual([{ content: "Read carefully" }]);
          expect(body.exam.instructions).toEqual([{ content: "Read carefully" }]);
          return {
            ok: true,
            status: 201,
            json: async () => ({ exam_id: 777, total_questions_created: 1, total_marks: 1 }),
          };
        }
        throw new Error("Unexpected backend request.");
      }) as any;

      try {
        const req = new NextRequest("http://localhost:3000/api/v1/admin/exams/create-new", {
          method: "POST",
          body: form,
        });
        const res = await handleExamCreateNew(req, "http://localhost:8000", "Bearer fake-token");
        expect(res.status).toBe(201);
      } finally {
        global.fetch = originalFetch;
      }
    });

    it("sends template instructions as {content} objects to a Laravel-like backend and gets 201", async () => {
      const template = JSON.parse(
        fs.readFileSync(path.join(process.cwd(), "public/templates/ofijan-exam-import-template.json"), "utf8")
      );

      // Mimics the Laravel rule: instructions must be objects with a content string.
      const isValidInstructions = (value: any) =>
        value === undefined ||
        (Array.isArray(value) && value.every((item) => item && typeof item === "object" && typeof item.content === "string" && item.content.trim()));
      const rejectInvalidInstructions = (value: any, res: http.ServerResponse) => {
        if (isValidInstructions(value)) return false;
        res.writeHead(422, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ message: "The given data was invalid.", errors: { "instructions.0": ["The instructions.0 must be an object."] } }));
        return true;
      };

      let receivedAtomic: any = null;
      let receivedExam: any = null;
      let createdQuestions = 0;
      const server = http.createServer((req, res) => {
        let raw = "";
        req.on("data", (chunk) => (raw += chunk));
        req.on("end", () => {
          const body = raw ? JSON.parse(raw) : {};
          const url = req.url || "";
          if (url.includes("/api/v1/admin/exams/create-json")) {
            receivedAtomic = body;
            if (rejectInvalidInstructions(body.config?.instructions, res)) return;
            if (rejectInvalidInstructions(body.exam?.instructions, res)) return;
            res.writeHead(201, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ ok: true, exam_id: 4242, total_questions_created: 1, total_marks: 1 }));
            return;
          }
          if (url.endsWith("/api/v1/exams") && req.method === "POST") {
            receivedExam = body;
            if (rejectInvalidInstructions(body.instructions, res)) return;
            res.writeHead(201, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ data: { id: 555 } }));
            return;
          }
          if (url.endsWith("/api/v1/questions") && req.method === "POST") {
            createdQuestions++;
            res.writeHead(201, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ data: { id: 9001 } }));
            return;
          }
          if (url.includes("/api/v1/exam-questions/batch") && req.method === "POST") {
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: true }));
            return;
          }
          res.writeHead(404, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ message: "Not found" }));
        });
      });

      await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
      const port = (server.address() as any).port;

      try {
        const form = new FormData();
        form.append("json_file", new File([JSON.stringify(template)], "ofijan-exam-import-template.json", { type: "application/json" }));
        form.append("config", JSON.stringify({
          exam_title: "Template Import Check",
          category_id: 1,
          total_time: 120,
          is_active: false,
          is_premium: false,
          audience: "public",
          instructions: template.exam.instructions,
        }));
        form.append("instructions", JSON.stringify(template.exam.instructions));

        const req = new NextRequest("http://localhost:3000/api/v1/admin/exams/create-new", { method: "POST", body: form });
        const res = await handleExamCreateNew(req, `http://127.0.0.1:${port}`, "Bearer fake-token");
        const data = await res.json();

        expect(res.status, JSON.stringify(data)).toBe(201);
        expect(data.exam_id).toBe(555);
        expect(createdQuestions).toBe(1);
        const expectedInstructions = [
          { content: "Read each question carefully." },
          { content: "Choose the best answer for each question." },
        ];
        // The template's questions carry metadata, so it uses the sequential path.
        expect(receivedAtomic).toBeNull();
        expect(receivedExam.instructions).toEqual(expectedInstructions);
      } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    });

    it("does not retry sequential creation when the transactional endpoint returns 422", async () => {
      const payload = {
        exam_title: "Rejected Exam",
        category_id: 1,
        total_time: 60,
        questions: [
          {
            question_text: "A valid question?",
            options: [
              { option_text: "Correct", is_correct: true },
              { option_text: "Wrong", is_correct: false },
            ],
          },
        ],
      };

      const originalFetch = global.fetch;
      const requestedUrls: string[] = [];
      global.fetch = vi.fn().mockImplementation(async (url: string) => {
        requestedUrls.push(String(url));
        if (String(url).includes("/api/v1/admin/exams/create-json")) {
          return {
            ok: false,
            status: 422,
            json: async () => ({ message: "The selected category is invalid." }),
          };
        }
        throw new Error("Sequential fallback must not run after a transactional 422.");
      }) as any;

      try {
        const req = createMockRequest(payload);
        const res = await handleExamCreateNew(req, "http://localhost:8000", "Bearer fake-token");
        const data = await res.json();

        expect(res.status).toBe(422);
        expect(data.error).toContain("The selected category is invalid.");
        expect(requestedUrls.some((url) => url.includes("/api/v1/exams"))).toBe(false);
      } finally {
        global.fetch = originalFetch;
      }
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
                options: [
                  { option_text: "A", is_correct: true },
                  { option_text: "B", is_correct: false },
                ],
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

// ---------------------------------------------------------------------------
// Curriculum alignment through the import proxy
// ---------------------------------------------------------------------------

/** Department 1's curriculum: course 10 (ch 100 → topic 1000 → sub 5000), course 20 (ch 200 → topic 2000). */
const CURRICULUM_TREE = {
  data: [
    { id: 10, chapters: [{ id: 100, topics: [{ id: 1000, sub_topics: [{ id: 5000 }] }] }] },
    { id: 20, chapters: [{ id: 200, topics: [{ id: 2000, sub_topics: [] }] }] },
  ],
};

function mockBackend(onQuestion?: (body: any) => void, onValidate?: (body: any) => any) {
  return vi.fn().mockImplementation(async (url: string, init: any) => {
    const ok = (json: any, status = 200) => ({ ok: true, status, json: async () => json });
    if (url.includes("/api/curriculum/tree/1")) return ok(CURRICULUM_TREE);
    if (url.includes("/api/v1/admin/exams/validate-json")) {
      return ok(onValidate ? onValidate(JSON.parse(init.body)) : { curriculum_audit: null });
    }
    if (url.includes("/departments/1") || url.includes("department_id=1")) return ok({ data: [] });
    if (url.match(/\/api\/v1\/exams$/)) return ok({ data: { id: 900 } }, 201);
    if (url.match(/\/api\/v1\/questions$/)) {
      const body = JSON.parse(init.body);
      onQuestion?.(body);
      return ok({ data: { id: Math.floor(Math.random() * 1e6) } }, 201);
    }
    if (url.includes("/exam-questions/batch")) return ok({ success: true });
    return { ok: false, status: 404, json: async () => ({}) };
  }) as any;
}

const q = (extra: Record<string, any> = {}) => ({
  question_text: "Q " + Math.random(),
  options: [{ option_text: "A", is_correct: true }, { option_text: "B", is_correct: false }],
  ...extra,
});

describe("curriculum alignment in the import proxy", () => {
  it("refuses a question mapped to another course than the exam's", async () => {
    const original = global.fetch;
    global.fetch = mockBackend();
    try {
      const req = createMockRequest({
        exam_title: "Course-bound", category_id: 1, total_time: 60, department_id: 1, course_id: 10,
        questions: [q({ topic_id: 1000 }), q({ topic_id: 2000 })],
      });
      const res = await handleExamCreateNew(req, "http://localhost:8000", "Bearer fake-token");
      const data = await res.json();
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(JSON.stringify(data)).toContain("mapped to course 20, but the exam is assigned to course 10");
    } finally {
      global.fetch = original;
    }
  });

  it("refuses an exam course that is not in the department's curriculum", async () => {
    const original = global.fetch;
    global.fetch = mockBackend();
    try {
      const req = createMockRequest({
        exam_title: "Foreign course", category_id: 1, total_time: 60, department_id: 1, course_id: 99,
        questions: [q()],
      });
      const res = await handleExamCreateNew(req, "http://localhost:8000", "Bearer fake-token");
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(JSON.stringify(await res.json())).toContain("course 99 is not in this department's curriculum");
    } finally {
      global.fetch = original;
    }
  });

  it("fills parents from the child and gives unmapped questions the exam course", async () => {
    const original = global.fetch;
    const sent: any[] = [];
    global.fetch = mockBackend((b) => sent.push(b));
    try {
      const req = createMockRequest({
        exam_title: "Aligned", category_id: 1, total_time: 60, department_id: 1, course_id: 10,
        allow_duplicates: true,
        questions: [q({ sub_topic_id: 5000 }), q()],
      });
      const res = await handleExamCreateNew(req, "http://localhost:8000", "Bearer fake-token");
      expect(res.status).toBe(201);
      expect(sent[0]).toMatchObject({ course_id: 10, chapter_id: 100, topic_id: 1000, sub_topic_id: 5000 });
      expect(sent[1].course_id).toBe(10);
      expect(sent[1].topic_id ?? null).toBeNull();
    } finally {
      global.fetch = original;
    }
  });

  it("inspect step includes the backend's curriculum audit and its errors", async () => {
    const original = global.fetch;
    let sentToBackend: any = null;
    global.fetch = mockBackend(undefined, (body) => {
      sentToBackend = body;
      return {
        curriculum_audit: {
          valid: false,
          exam_errors: [],
          summary: { total: 1, mapped: 0, inherited: 0, unmapped: 0, invalid: 1, with_topic: 0, by_course: [] },
          issues: [{ number: 1, status: "invalid", mapping: {}, errors: ["Topic #7 does not exist in the curriculum."], warnings: [] }],
        },
      };
    });
    try {
      const req = createMockRequest({
        exam_title: "Inspect", category_id: 1, total_time: 60, department_id: 1, questions: [q({ topic_id: 7 })],
      });
      const res = await handleExamValidateJson(req, "http://localhost:8000", "Bearer fake-token");
      const data = await res.json();
      expect(sentToBackend.department_id).toBe(1);
      expect(data.curriculum_audit.summary.invalid).toBe(1);
      expect(data.valid).toBe(false);
      expect(data.errors).toContain("Question #1: Topic #7 does not exist in the curriculum.");
    } finally {
      global.fetch = original;
    }
  });
});

describe("full backend 422 text", () => {
  it("returns the untruncated backend field errors and raw backend body", async () => {
    const longMessage = "The option text field is required. " + "x".repeat(900);
    const backendBody = {
      message: "The given data was invalid.",
      errors: {
        "questions.0.options.0.option_text": [longMessage],
        "exam.category_id": ["The selected category id is invalid."],
      },
      trace_id: "abc-123",
    };

    const original = global.fetch;
    global.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes("/api/v1/admin/exams/create-json")) {
        return { ok: false, status: 422, json: async () => backendBody };
      }
      throw new Error("Unexpected backend request: " + url);
    }) as any;

    try {
      const req = createMockRequest({
        exam_title: "Long Error",
        category_id: 1,
        total_time: 60,
        questions: [q()],
      });
      const res = await handleExamCreateNew(req, "http://localhost:8000", "Bearer fake-token");
      const data = await res.json();

      expect(res.status).toBe(422);
      expect(data.errors.join("\n")).toContain("questions.0.options.0.option_text: " + longMessage);
      expect(data.errors.join("\n")).toContain("exam.category_id: The selected category id is invalid.");
      expect(data.backend_status).toBe(422);
      expect(data.backend_response).toEqual(backendBody);
    } finally {
      global.fetch = original;
    }
  });
});

describe("missing exam category (template category_id 0)", () => {
  it("ships the template without a 0 placeholder category", () => {
    const template = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "public/templates/ofijan-exam-import-template.json"), "utf8")
    );
    expect(Number(template.exam.category_id)).not.toBeGreaterThan(0);
    expect(template.exam.category_id).not.toBe(0);
  });

  it("inspect passes a single-exam template but warns that the form category will be used", async () => {
    const template = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "public/templates/ofijan-exam-import-template.json"), "utf8")
    );
    const original = global.fetch;
    global.fetch = mockBackend();
    try {
      const req = createMockRequest(template);
      const res = await handleExamValidateJson(req, "http://localhost:8000", "Bearer fake-token");
      const data = await res.json();
      expect(res.status).toBe(200);
      expect(data.valid).toBe(true);
      expect(data.warnings.some((w: string) => /no exam category/i.test(w) && /Configure step/i.test(w))).toBe(true);
    } finally {
      global.fetch = original;
    }
  });

  it("inspect rejects a multi-exam file where an exam has no category_id", async () => {
    const original = global.fetch;
    global.fetch = mockBackend();
    try {
      const payload = {
        exams: [
          { exam_title: "Exam One", category_id: 1, total_time: 60, questions: [q()] },
          { exam_title: "Exam Two", category_id: 0, total_time: 60, questions: [q()] },
        ],
      };
      const req = createMockRequest(payload);
      const res = await handleExamValidateJson(req, "http://localhost:8000", "Bearer fake-token");
      const data = await res.json();
      expect(data.valid).toBe(false);
      expect(data.errors.some((e: string) => /Exam #2.*no valid exam category/i.test(e))).toBe(true);
    } finally {
      global.fetch = original;
    }
  });

  it("create explains that a multi-exam file needs a category_id on each exam", async () => {
    const original = global.fetch;
    global.fetch = mockBackend();
    try {
      const payload = {
        exams: [
          { exam_title: "Exam One", category_id: 1, total_time: 60, questions: [q()] },
          { exam_title: "Exam Two", category_id: 0, total_time: 60, questions: [q()] },
        ],
      };
      const req = createMockRequest(payload);
      const res = await handleExamCreateNew(req, "http://localhost:8000", "Bearer fake-token");
      const data = await res.json();
      expect(res.status).toBe(422);
      expect(data.error).toContain("multi-exam file must give each exam its own category_id");
    } finally {
      global.fetch = original;
    }
  });
});
