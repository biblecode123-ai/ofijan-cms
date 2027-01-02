import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/proxy/backend-role", () => ({
  resolveBackendRole: vi.fn(async () => ({ status: "ok", role: "admin" })),
}));
import { GET, POST } from "@/app/api/[...path]/route";

function createMockResponse(status: number, data: any) {
  const headers = new Headers();
  headers.set("content-type", "application/json");
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? "OK" : status === 201 ? "Created" : "Error",
    headers,
    text: async () => JSON.stringify(data),
    json: async () => data,
  };
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Exams Import/Export API Endpoints", () => {
  describe("GET /api/v1/admin/exams/export", () => {
    it("exports exam and its questions successfully (status 200)", async () => {
      fetchMock.mockImplementation(async (url: string) => {
        if (url.includes("/api/v1/admin/exams/export")) {
          return createMockResponse(200, {
            schema_version: "1.0",
            total_exams: 1,
            exams: [
              {
                id: 10861,
                exam_title: "Software Engineering Model Exit Exam",
                category_id: 5,
                department_id: 844,
                total_time: 180,
                passing_percentage: 50,
                audience: "public",
                is_active: 1,
                questions: [
                  {
                    id: 501,
                    question_text: "What is an architectural pattern in software engineering?",
                    explanation: "An architectural pattern is a general, reusable solution.",
                    points: 2,
                    difficulty: "medium",
                    question_type: "multiple_choice",
                    options: [
                      { id: 1001, option_text: "MVC", is_correct: 1 },
                      { id: 1002, option_text: "Random loop", is_correct: 0 },
                    ],
                  },
                ],
              },
            ],
          });
        }
        return createMockResponse(404, { message: "Not found" });
      });

      const req = new NextRequest(
        "http://localhost:3000/api/v1/admin/exams/export?exam_ids[]=10861",
        {
          method: "GET",
          headers: {
            authorization: "Bearer dummy-token",
          },
        }
      );

      const params = Promise.resolve({ path: ["v1", "admin", "exams", "export"] });
      const res = await GET(req, { params });

      expect(res.status).toBe(200);
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/api/v1/admin/exams/export?exam_ids%5B%5D=10861"),
        expect.objectContaining({ method: "GET" })
      );
      const json = await res.json();
      expect(json.version).toBe("1.0");
      expect(json.total_exams).toBe(1);
      expect(json.exams[0].id).toBe(10861);
      expect(json.exams[0].exam_title).toBe("Software Engineering Model Exit Exam");
      expect(json.exams[0].questions).toHaveLength(1);
      expect(json.exams[0].questions[0].question_text).toContain("architectural pattern");
      expect(json.exams[0].questions[0].options).toHaveLength(2);
      expect(json.exams[0].questions[0].options[0].option_text).toBe("MVC");
      expect(json.exams[0].questions[0].options[0].is_correct).toBe(true);
    });

    it("returns 401 when no authorization token is provided", async () => {
      const req = new NextRequest(
        "http://localhost:3000/api/v1/admin/exams/export?exam_ids[]=10861",
        {
          method: "GET",
        }
      );

      const params = Promise.resolve({ path: ["v1", "admin", "exams", "export"] });
      const res = await GET(req, { params });

      expect(res.status).toBe(401);
      const json = await res.json();
      expect(json.error).toBe("Authentication required");
    });
  });

  describe("POST /api/v1/admin/exams/create-new", () => {
    it("creates exam and questions from uploaded JSON file (status 201)", async () => {
      fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
        if (url.includes("/api/v1/exams") && init?.method === "POST") {
          return createMockResponse(201, {
            data: {
              id: 9999,
              exam_title: "Imported Software Architecture Exam",
            },
          });
        }
        if (url.includes("/api/v1/questions") && init?.method === "POST") {
          return createMockResponse(201, {
            data: {
              id: 8881,
              question_text: "Explain Microservices.",
            },
          });
        }
        if (url.includes("/api/v1/exam-questions/batch") && init?.method === "POST") {
          return createMockResponse(200, { success: true });
        }
        return createMockResponse(404, { message: "Not found" });
      });

      const examPayload = {
        exam_title: "Imported Software Architecture Exam",
        category_id: 5,
        department_id: 844,
        total_time: 120,
        questions: [
          {
            question_text: "Explain Microservices.",
            options: [
              { option_text: "Decentralized architecture", is_correct: true },
              { option_text: "Monolithic single binary", is_correct: false },
            ],
          },
        ],
      };

      const formData = new FormData();
      const blob = new Blob([JSON.stringify(examPayload)], { type: "application/json" });
      formData.append("json_file", blob, "test_exam.json");

      const req = new NextRequest(
        "http://localhost:3000/api/v1/admin/exams/create-new",
        {
          method: "POST",
          headers: {
            authorization: "Bearer dummy-token",
          },
          body: formData,
        }
      );

      const params = Promise.resolve({ path: ["v1", "admin", "exams", "create-new"] });
      const res = await POST(req, { params });

      expect(res.status).toBe(201);
      const json = await res.json();
      expect(json.ok).toBe(true);
      expect(json.total_exams_created).toBe(1);
      expect(json.created_exams[0].id).toBe(9999);
      expect(json.total_questions_created).toBe(1);
    });

    it("returns 400 when uploaded JSON is invalid", async () => {
      const formData = new FormData();
      const blob = new Blob(["not valid json{"], { type: "application/json" });
      formData.append("json_file", blob, "invalid.json");

      const req = new NextRequest(
        "http://localhost:3000/api/v1/admin/exams/create-new",
        {
          method: "POST",
          headers: {
            authorization: "Bearer dummy-token",
          },
          body: formData,
        }
      );

      const params = Promise.resolve({ path: ["v1", "admin", "exams", "create-new"] });
      const res = await POST(req, { params });

      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.ok).toBe(false);
      expect(json.error).toContain("Failed to create exam from JSON");
    });
  });

  describe("POST /api/v1/admin/exams/preview-update and apply-update", () => {
    it("previews updates from JSON file", async () => {
      const examData = {
        id: 10861,
        exam_title: "Software Engineering Model Exit Exam",
        questions: [{ question_text: "Q1", options: [] }],
      };

      const formData = new FormData();
      const blob = new Blob([JSON.stringify(examData)], { type: "application/json" });
      formData.append("json_file", blob, "update.json");

      const req = new NextRequest(
        "http://localhost:3000/api/v1/admin/exams/preview-update",
        {
          method: "POST",
          headers: {
            authorization: "Bearer dummy-token",
          },
          body: formData,
        }
      );

      const params = Promise.resolve({ path: ["v1", "admin", "exams", "preview-update"] });
      const res = await POST(req, { params });

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.ok).toBe(true);
      expect(json.total_exams).toBe(1);
      expect(json.total_questions).toBe(1);
    });

    it("applies updates to existing exams", async () => {
      fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
        if (url.includes("/api/v1/exams/10861")) {
          const method = (init?.method || "GET").toUpperCase();
          // handleExamApplyUpdate verifies the exam exists (GET) before PUTting it.
          if (method === "GET") {
            return createMockResponse(200, { data: { id: 10861, exam_title: "Software Engineering Model Exit Exam" } });
          }
          if (method === "PUT") {
            return createMockResponse(200, { success: true });
          }
        }
        return createMockResponse(404, { message: "Not found" });
      });

      const examData = {
        id: 10861,
        exam_title: "Updated Software Engineering Model Exit Exam",
      };

      const formData = new FormData();
      const blob = new Blob([JSON.stringify(examData)], { type: "application/json" });
      formData.append("json_file", blob, "update.json");

      const req = new NextRequest(
        "http://localhost:3000/api/v1/admin/exams/apply-update",
        {
          method: "POST",
          headers: {
            authorization: "Bearer dummy-token",
          },
          body: formData,
        }
      );

      const params = Promise.resolve({ path: ["v1", "admin", "exams", "apply-update"] });
      const res = await POST(req, { params });

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.ok).toBe(true);
      expect(json.updated_exams).toBe(1);
    });
  });
});
