import { describe, it, expect, vi, afterEach } from "vitest";
import { NextRequest } from "next/server";
import {
  buildCurriculumIndex,
  diffQuestion,
  findOwnershipProblems,
  placementProblems,
  recordId,
  type DepartmentSnapshot,
} from "@/lib/exam-import-checks";
import {
  handleDepartmentExamApply,
  handleDepartmentExamPreview,
  handleExamCreateNew,
  handleExamValidateJson,
} from "@/lib/exams-import-export-handler";

function jsonResponse(status: number, data: any) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
    text: async () => JSON.stringify(data),
  };
}

function jsonRequest(body: any): NextRequest {
  return new NextRequest("http://localhost:3000/api/v1/admin/test", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer test-token-123" },
    body: JSON.stringify(body),
  });
}

// Department 1: course 1 > chapter 1 > topics 1, 2 (sub-topic 1 under topic 1); course 2 > chapter 2 > topic 3.
const tree = [
  { id: 1, chapters: [{ id: 1, topics: [{ id: 1, sub_topics: [{ id: 1 }] }, { id: 2, sub_topics: [] }] }] },
  { id: 2, chapters: [{ id: 2, topics: [{ id: 3, sub_topics: [] }] }] },
];

// What GET /api/v1/admin/exams/export?department_id=1 returns (backend uses database_id).
const departmentExport = {
  exams: [
    {
      database_id: 10,
      exam_title: "Accounting exam",
      department_id: 1,
      category_id: 1,
      total_time: 60,
      questions: [
        {
          database_id: 100,
          question_text: "What is 2 + 2?",
          explanation: "",
          course_id: 1,
          chapter_id: 1,
          topic_id: 1,
          options: [
            { database_id: 1000, option_label: "A", option_text: "4", is_correct: true },
            { database_id: 1001, option_label: "B", option_text: "5", is_correct: false },
          ],
        },
      ],
    },
  ],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("exam import checks", () => {
  it("reads ids from both id and database_id", () => {
    expect(recordId({ id: 5 })).toBe(5);
    expect(recordId({ database_id: 7, external_id: "exam-7" })).toBe(7);
    expect(recordId({ external_id: "exam-7" })).toBe(null);
  });

  it("finds curriculum places that are outside the department or don't fit together", () => {
    const index = buildCurriculumIndex(tree);
    expect(placementProblems({ course_id: 1, chapter_id: 1, topic_id: 1, sub_topic_id: 1 }, index)).toEqual([]);
    expect(placementProblems({ topic_id: 99 }, index)).toEqual(["topic 99 is not in this department's curriculum"]);
    expect(placementProblems({ chapter_id: 1, topic_id: 3 }, index)).toEqual(["topic 3 does not belong to chapter 1"]);
    expect(placementProblems({ course_id: 2, chapter_id: 1 }, index)).toEqual(["chapter 1 does not belong to course 2"]);
    expect(placementProblems({ topic_id: 2, sub_topic_id: 1 }, index)).toEqual(["sub-topic 1 does not belong to topic 2"]);
    expect(placementProblems({ chapter_id: 2, sub_topic_id: 1 }, index)).toEqual([
      "sub-topic 1 does not belong to chapter 2",
    ]);
    expect(placementProblems({ course_id: 2, sub_topic_id: 1 }, index)).toEqual([
      "sub-topic 1 does not belong to course 2",
    ]);
  });

  it("lists exams and questions that are not in the department", () => {
    const snapshot: DepartmentSnapshot = {
      departmentId: 1,
      exams: new Map([[10, {}]]),
      questions: new Map([[100, { question: {}, examId: 10 }]]),
    };
    const problems = findOwnershipProblems(
      [{ id: 10, questions: [{ id: 100 }, { database_id: 200 }] }, { database_id: 20, questions: [] }],
      snapshot
    );
    expect(problems.map((p) => `${p.kind}:${p.id}`)).toEqual(["question:200", "exam:20"]);
  });

  it("treats an unchanged question as unchanged and spots a new answer", () => {
    const stored = {
      question_text: "What is 2 + 2?",
      options: [
        { option_text: "4", is_correct: true },
        { option_text: "5", is_correct: false },
      ],
    };
    expect(diffQuestion(stored, { ...stored, question_text: " What is  2 + 2? " }, {}, {}).any).toBe(false);
    const changed = diffQuestion(
      stored,
      { ...stored, options: [{ option_text: "4", is_correct: false }, { option_text: "5", is_correct: true }] },
      {},
      {}
    );
    expect(changed.answer_changed).toBe(true);
    expect(changed.options_changed).toBe(true);
  });
});

describe("department exam re-import", () => {
  it("refuses a file whose exam belongs to another department and changes nothing", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes("/api/v1/admin/exams/export?department_id=1")) return jsonResponse(200, departmentExport);
      return jsonResponse(500, { message: `unexpected ${init?.method || "GET"} ${url}` });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await handleDepartmentExamApply(
      jsonRequest({ exams: [{ database_id: 20, exam_title: "Nursing exam", questions: [{ database_id: 300, question_text: "Q" }] }] }),
      "http://backend.test/api",
      "Bearer test-token-123",
      1
    );
    const body = await res.json();
    expect(res.status).toBe(422);
    expect(body.total_foreign_records).toBe(2);
    expect(fetchMock.mock.calls.some(([, init]: any[]) => init?.method === "PUT")).toBe(false);
  });

  it("refuses to change anything when the department's exams can't be loaded", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse(500, {})));
    const res = await handleDepartmentExamApply(
      jsonRequest(departmentExport),
      "http://backend.test/api",
      "Bearer test-token-123",
      1
    );
    expect(res.status).toBe(502);
  });

  it("matches a backend-format export and only updates the question that changed, keeping option ids", async () => {
    const puts: { url: string; body: any }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.includes("/api/v1/admin/exams/export")) return jsonResponse(200, departmentExport);
        if (url.includes("/api/curriculum/tree/1")) return jsonResponse(200, { data: tree });
        if (init?.method === "PUT") {
          puts.push({ url, body: JSON.parse(String(init.body)) });
          return jsonResponse(200, { success: true });
        }
        return jsonResponse(404, {});
      })
    );

    const unchanged = await handleDepartmentExamPreview(
      jsonRequest(departmentExport),
      "http://backend.test/api",
      "Bearer test-token-123",
      1
    );
    const preview = await unchanged.json();
    expect(preview.summary.existing_questions_matched).toBe(1);
    expect(preview.summary.unchanged_questions).toBe(1);

    const edited = JSON.parse(JSON.stringify(departmentExport));
    edited.exams[0].questions[0].options[0].is_correct = false;
    edited.exams[0].questions[0].options[1].is_correct = true;
    const res = await handleDepartmentExamApply(jsonRequest(edited), "http://backend.test/api", "Bearer test-token-123", 1);
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.metrics.questions_updated).toBe(1);
    expect(body.metrics.answers_corrected).toBe(1);
    expect(puts).toHaveLength(1);
    expect(puts[0].url).toContain("/api/v1/questions/100");
    expect(puts[0].body.options.map((o: any) => o.id)).toEqual([1000, 1001]);
  });

  it("fills the curriculum parents a file leaves out before saving the question", async () => {
    const puts: any[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.includes("/api/v1/admin/exams/export")) return jsonResponse(200, departmentExport);
        if (url.includes("/api/curriculum/tree/1")) return jsonResponse(200, { data: tree });
        if (init?.method === "PUT") {
          puts.push(JSON.parse(String(init.body)));
          return jsonResponse(200, { success: true });
        }
        return jsonResponse(404, {});
      })
    );

    const edited = JSON.parse(JSON.stringify(departmentExport));
    const q = edited.exams[0].questions[0];
    q.question_text = "What is 2 + 2 in total?";
    delete q.course_id;
    delete q.chapter_id;

    const res = await handleDepartmentExamApply(jsonRequest(edited), "http://backend.test/api", "Bearer test-token-123", 1);
    expect(res.status).toBe(200);
    expect(puts).toHaveLength(1);
    expect(puts[0].course_id).toBe(1);
    expect(puts[0].chapter_id).toBe(1);
    expect(puts[0].topic_id).toBe(1);
  });
});

describe("creating exams from a file", () => {
  it("ties an exam to the one course its mapped questions share", async () => {
    const examPosts: any[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const method = init?.method || "GET";
        if (url.includes("/api/curriculum/tree/1")) return jsonResponse(200, { data: tree });
        if (url.includes("/api/v1/admin/exams/export")) return jsonResponse(200, { exams: [] });
        if (url.endsWith("/api/v1/exams") && method === "POST") {
          examPosts.push(JSON.parse(String(init?.body)));
          return jsonResponse(201, { data: { id: 70 } });
        }
        if (url.endsWith("/api/v1/questions") && method === "POST") return jsonResponse(201, { data: { id: 700 + examPosts.length } });
        if (url.includes("/api/v1/exam-questions/batch")) return jsonResponse(200, { success: true });
        return jsonResponse(404, {});
      })
    );
    const res = await handleExamCreateNew(
      jsonRequest({
        exam_title: "Derived Course Exam",
        category_id: 1,
        department_id: 1,
        total_time: 60,
        questions: [
          { question_text: "Q1", topic_id: 1, options: [{ option_text: "A", is_correct: true }, { option_text: "B" }] },
          { question_text: "Q2", topic_id: 2, options: [{ option_text: "A", is_correct: true }, { option_text: "B" }] },
        ],
      }),
      "http://backend.test/api",
      "Bearer test-token-123"
    );
    expect(res.status).toBe(201);
    expect(examPosts[0].course_id).toBe(1);
  });

  it("creates nothing when a question points outside the department's curriculum", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("/api/curriculum/tree/1")) return jsonResponse(200, { data: tree });
      if (url.includes("/api/v1/admin/exams/export")) return jsonResponse(200, { exams: [] });
      return jsonResponse(201, { data: { id: 1 } });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await handleExamCreateNew(
      jsonRequest({
        exams: [
          {
            exam_title: "Exam A",
            category_id: 1,
            department_id: 1,
            total_time: 60,
            questions: [
              { question_text: "Q1", topic_id: 99, options: [{ option_text: "A", is_correct: true }, { option_text: "B" }] },
            ],
          },
        ],
      }),
      "http://backend.test/api",
      "Bearer test-token-123"
    );
    const body = await res.json();
    expect(res.status).toBe(422);
    expect(body.error).toMatch(/topic 99 is not in this department/);
    expect(fetchMock.mock.calls.some(([, init]: any[]) => init?.method === "POST")).toBe(false);
  });

  it("refuses an exam whose title already exists in the department", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("/api/v1/admin/exams/export")) return jsonResponse(200, departmentExport);
        return jsonResponse(201, { data: { id: 1 } });
      })
    );
    const res = await handleExamCreateNew(
      jsonRequest({
        exam_title: "Accounting exam",
        category_id: 1,
        department_id: 1,
        total_time: 60,
        questions: [{ question_text: "Q1", options: [{ option_text: "A", is_correct: true }, { option_text: "B" }] }],
      }),
      "http://backend.test/api",
      "Bearer test-token-123"
    );
    expect(res.status).toBe(422);
    expect((await res.json()).error).toMatch(/already exists in this department/);
  });

  it("removes what it created when the server refuses a question", async () => {
    const deletes: string[] = [];
    let questionCalls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const method = init?.method || "GET";
        if (url.includes("/api/v1/admin/exams/export")) return jsonResponse(200, { exams: [] });
        if (url.includes("/api/v1/admin/exams/create-json")) return jsonResponse(404, {});
        if (method === "DELETE") {
          deletes.push(url.replace("http://backend.test", ""));
          return jsonResponse(200, {});
        }
        if (url.endsWith("/api/v1/exams")) return jsonResponse(201, { data: { id: 50 } });
        if (url.endsWith("/api/v1/questions")) {
          questionCalls++;
          return questionCalls === 2
            ? jsonResponse(422, { message: "The given data was invalid.", errors: { difficulty: ["The selected difficulty is invalid."] } })
            : jsonResponse(201, { data: { id: 500 + questionCalls } });
        }
        return jsonResponse(404, {});
      })
    );
    const res = await handleExamCreateNew(
      jsonRequest({
        exam_title: "Exam B",
        category_id: 1,
        department_id: 1,
        total_time: 60,
        questions: [
          { question_text: "Q1", options: [{ option_text: "A", is_correct: true }, { option_text: "B" }] },
          { question_text: "Q2", options: [{ option_text: "A", is_correct: true }, { option_text: "B" }] },
        ],
      }),
      "http://backend.test/api",
      "Bearer test-token-123"
    );
    const body = await res.json();
    expect(res.status).toBe(422);
    expect(body.error).toMatch(/difficulty is invalid/);
    expect(body.rolled_back).toBe(true);
    expect(deletes).toContain("/api/v1/exams/50");
    expect(deletes).toContain("/api/v1/questions/501");
  });
});

describe("multi-exam JSON validation", () => {
  it("checks the curriculum of every exam in a multi-exam file", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("/api/curriculum/tree/1")) return jsonResponse(200, { data: tree });
        return jsonResponse(404, {});
      })
    );
    const options = [{ option_text: "A", is_correct: true }, { option_text: "B" }];
    const res = await handleExamValidateJson(
      jsonRequest({
        exams: [
          {
            exam_title: "Exam One",
            category_id: 1,
            department_id: 1,
            course_id: 1,
            total_time: 60,
            questions: [{ question_text: "Q1", topic_id: 1, options }],
          },
          {
            exam_title: "Exam Two",
            category_id: 1,
            department_id: 1,
            course_id: 1,
            total_time: 60,
            questions: [{ question_text: "Q2", topic_id: 3, options }],
          },
        ],
      }),
      "http://backend.test/api",
      "Bearer test-token-123"
    );
    const body = await res.json();
    expect(body.valid).toBe(false);
    expect(body.curriculum_checked).toBe(true);
    expect(body.errors.join(" ")).toMatch(/Exam #2.*mapped to course 2.*assigned to course 1/);
    expect(body.exams[0].valid).toBe(true);
    expect(body.exams[1].valid).toBe(false);
  });
});

describe("resolvePlacement", () => {
  it("fills topic, chapter and course from a sub-topic, and never invents a child", async () => {
    const { buildCurriculumIndex, resolvePlacement } = await import("@/lib/exam-import-checks");
    const index = buildCurriculumIndex([
      { id: 10, chapters: [{ id: 100, topics: [{ id: 1000, sub_topics: [{ id: 5000 }] }] }] },
    ]);
    expect(resolvePlacement({ sub_topic_id: 5000 }, index)).toEqual({ course_id: 10, chapter_id: 100, topic_id: 1000, sub_topic_id: 5000 });
    expect(resolvePlacement({ chapter_id: 100 }, index)).toEqual({ course_id: 10, chapter_id: 100, topic_id: null, sub_topic_id: null });
    expect(resolvePlacement({}, index)).toEqual({ course_id: null, chapter_id: null, topic_id: null, sub_topic_id: null });
  });
});
