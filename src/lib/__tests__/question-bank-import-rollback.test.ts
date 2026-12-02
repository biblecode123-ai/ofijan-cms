import { describe, it, expect, vi, afterEach } from "vitest";
import { runQuestionBankImport } from "@/lib/question-bank-import";

/**
 * Exercising the rollback path of runQuestionBankImport.
 *
 * The backend is stubbed at fetch level: the curriculum reads succeed, the
 * first N questions are created, then a create fails. The import must delete
 * every question it already created and report how many it removed.
 */

interface FakeQuestion {
  id: number;
  topic_id: number;
  question_text: string;
}

interface FakeOptions {
  /** 1-based index of the POST /questions call that fails */
  failOnCreate: number;
  /** ids whose DELETE call should fail (rollback cannot remove them) */
  failDeletes?: number[];
}

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
  };
}

function installBackend(options: FakeOptions) {
  const calls: Array<{ method: string; path: string; body?: any }> = [];
  const store = new Map<number, FakeQuestion>();
  let nextId = 9000;
  let createAttempts = 0;

  const fetchMock = vi.fn(async (input: any, init: any = {}) => {
    const url = String(input);
    const path = url.replace(/^https?:\/\/[^/]+\/api\/v1/, "");
    const method = (init.method || "GET").toUpperCase();
    let body: any = undefined;
    try {
      body = init.body ? JSON.parse(init.body) : undefined;
    } catch {
      body = undefined;
    }
    calls.push({ method, path, body });

    if (method === "GET" && path.startsWith("/courses")) {
      return jsonResponse({ data: [{ id: 10, name: "Anthropology", code: "Anth101", department_id: 1 }] });
    }
    if (method === "GET" && path === "/chapters/course/10") {
      return jsonResponse({ data: [{ id: 100, name: "Chapter One" }] });
    }
    if (method === "GET" && path === "/topics/chapter/100") {
      return jsonResponse({ data: [{ id: 1000, topic_name: "Topic One" }] });
    }
    if (method === "GET" && path === "/subtopics/topic/1000") {
      return jsonResponse({ data: [] });
    }
    if (method === "GET" && path === "/questions/topic/1000") {
      return jsonResponse({ data: [...store.values()] });
    }
    if (method === "POST" && path === "/questions") {
      createAttempts++;
      if (createAttempts === options.failOnCreate) {
        return jsonResponse({ message: "Simulated backend outage" }, 500);
      }
      const row: FakeQuestion = {
        id: nextId++,
        topic_id: Number(body?.topic_id),
        question_text: String(body?.question_text ?? ""),
      };
      store.set(row.id, row);
      return jsonResponse({ data: { id: row.id } }, 201);
    }
    if (method === "PUT" && path.startsWith("/questions/")) {
      return jsonResponse({ data: { id: Number(path.split("/").pop()) } });
    }
    if (method === "DELETE" && path.startsWith("/questions/")) {
      const id = Number(path.split("/").pop());
      if (options.failDeletes?.includes(id)) {
        return jsonResponse({ message: "Simulated delete failure" }, 500);
      }
      store.delete(id);
      return jsonResponse({ message: "deleted" });
    }
    return jsonResponse({ message: `unexpected ${method} ${path}` }, 404);
  });

  vi.stubGlobal("fetch", fetchMock);
  return { calls, store };
}

function makeDocument(count: number) {
  return {
    department_id: 1,
    department_name: "Freshman - Social",
    questions: Array.from({ length: count }, (_, i) => ({
      question_text: `Rollback probe question ${i + 1}: which option is correct?`,
      question_type: "multiple_choice",
      difficulty: "easy",
      explanation: "Because option A states the accepted position.",
      course_id: 10,
      chapter_id: 100,
      topic_id: 1000,
      department_id: 1,
      options: [
        { option_text: "A", is_correct: true },
        { option_text: "B", is_correct: false },
      ],
    })),
  };
}

const ctx = {
  token: "test-token",
  departmentId: 1,
  departmentName: "Freshman - Social",
  strategy: "create_only" as const,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("runQuestionBankImport rollback", () => {
  let backend: ReturnType<typeof installBackend>;

  it("deletes every created question when a later create fails, and reports it", async () => {
    backend = installBackend({ failOnCreate: 4 });

    const error: any = await runQuestionBankImport(makeDocument(6), ctx).then(
      () => null,
      (e) => e
    );

    expect(error).toBeTruthy();
    expect(error.status).toBe(500);
    expect(error.message).toContain("rolled back");
    expect(error.message).toContain("Simulated backend outage");
    expect(error.message).toContain("3 of 3 created question(s) were removed");

    // exactly three creates succeeded, then the fourth was attempted
    const posts = backend.calls.filter((c) => c.method === "POST" && c.path === "/questions");
    expect(posts).toHaveLength(4);
    // the import stopped after the failure — questions 5 and 6 were never attempted
    expect(posts).toHaveLength(4);

    const deletes = backend.calls.filter((c) => c.method === "DELETE");
    expect(deletes.map((c) => c.path)).toEqual([
      "/questions/9002",
      "/questions/9001",
      "/questions/9000",
    ]);
    expect(backend.store.size).toBe(0);

    const result = error.importResult;
    expect(result.imported).toBe(0);
    expect(result.created_ids).toEqual([]);
    expect(result.rolled_back).toBe(3);
    expect(result.failed).toBe(1);
    expect(result.errors[0].message).toBe("Simulated backend outage");

  });

  it("leaves nothing behind, so re-running the same file imports all of it", async () => {
    backend = installBackend({ failOnCreate: 4 });

    const failed: any = await runQuestionBankImport(makeDocument(6), ctx).then(
      () => null,
      (e) => e
    );
    expect(failed).toBeTruthy();
    expect(backend.store.size).toBe(0);

    // the retry sees an empty topic again, so every question is new
    const result = await runQuestionBankImport(makeDocument(6), ctx);
    expect(result.imported).toBe(6);
    expect(result.skipped).toBe(0);
    expect(result.failed).toBe(0);
    expect(result.created_ids).toHaveLength(6);
    expect(backend.store.size).toBe(6);

    // and a third pass recognises them as existing instead of duplicating
    const again = await runQuestionBankImport(makeDocument(6), ctx);
    expect(again.imported).toBe(0);
    expect(again.skipped).toBe(6);
    expect(backend.store.size).toBe(6);
  });

  it("counts only the questions it could actually remove", async () => {
    backend = installBackend({ failOnCreate: 4, failDeletes: [9002] });

    const error: any = await runQuestionBankImport(makeDocument(5), ctx).then(
      () => null,
      (e) => e
    );

    const deletes = backend.calls.filter((c) => c.method === "DELETE").map((c) => c.path);
    // every created id is attempted, even after a delete fails
    expect(deletes).toEqual(["/questions/9002", "/questions/9001", "/questions/9000"]);

    expect(error.message).toContain("2 of 3 created question(s) were removed");
    expect(error.importResult.rolled_back).toBe(2);
    // the un-deletable question is still there, so the report stays honest
    expect(backend.store.has(9002)).toBe(true);
    expect(backend.store.size).toBe(1);
  });

  it("reports 0 removed when the very first create fails", async () => {
    backend = installBackend({ failOnCreate: 1 });

    const error: any = await runQuestionBankImport(makeDocument(2), ctx).then(
      () => null,
      (e) => e
    );

    expect(backend.calls.filter((c) => c.method === "DELETE")).toHaveLength(0);
    expect(backend.store.size).toBe(0);
    expect(error.importResult.rolled_back).toBe(0);
    expect(error.importResult.imported).toBe(0);
    expect(error.message).toContain("0 of 0 created question(s) were removed");
  });
});
