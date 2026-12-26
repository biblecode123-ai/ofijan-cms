/**
 * @file route.test.ts
 * Department-routing correctness tests for the Telegram daily-quiz cron handler.
 *
 * Acceptance criterion from the spec:
 *   "No question may be sent to a department group unless its department
 *    ownership has been verified against the intended group's department ID."
 *
 * Coverage:
 *   1. Accounting questions go only to the Accounting group.
 *   2. Computer Science questions go only to the Computer Science group.
 *   3. Global pool questions are rejected — cross-department contamination blocked.
 *   4. Questions with missing department relationship are skipped.
 *   5. Missing chat_id prevents delivery.
 *   5b. Missing bot token prevents delivery.
 *   6. Scheduler retry does not duplicate delivery.
 *   7. Both groups each receive only their own questions.
 *   7b. Disabled departments skipped, enabled ones run.
 *
 * All Telegram API calls are mocked — no messages reach real student groups.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

// ── Module-level fetch mock ────────────────────────────────────────────────
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  // Disable cron secret enforcement in tests
  delete process.env.CRON_SECRET;
  delete process.env.TELEGRAM_BOT_TOKEN;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules(); // Reset so _sentThisInvocation Set is fresh per test
});

// ── Fixtures ───────────────────────────────────────────────────────────────

const BOT_TOKEN = "123456:VALID_TOKEN";

const ACCOUNTING_DEPT = {
  id: 1,
  department_id: 10,
  name: "Accounting",
  department: { id: 10, name: "Accounting" },
  chat_id: "-1001111111111",
  enabled: true,
  daily_quiz_enabled: true,
  send_time: "08:00",
  timezone: "Africa/Addis_Ababa",
  questions_per_day: 1,
  telegram_bot_token: BOT_TOKEN,
  exam_category_id: null,
};

const CS_DEPT = {
  id: 2,
  department_id: 20,
  name: "Computer Science",
  department: { id: 20, name: "Computer Science" },
  chat_id: "-1002222222222",
  enabled: true,
  daily_quiz_enabled: true,
  send_time: "08:00",
  timezone: "Africa/Addis_Ababa",
  questions_per_day: 1,
  telegram_bot_token: BOT_TOKEN,
  exam_category_id: null,
};

const ACCOUNTING_QUESTION = {
  id: 101,
  question_text: "What is double-entry bookkeeping?",
  options: [
    { option_text: "Recording each transaction twice", is_correct: 1 },
    { option_text: "Using two ledgers", is_correct: 0 },
  ],
};

const CS_QUESTION = {
  id: 201,
  question_text: "What does CPU stand for?",
  options: [
    { option_text: "Central Processing Unit", is_correct: 1 },
    { option_text: "Computer Processing Unit", is_correct: 0 },
  ],
};

// ── Helper: build a forced-time request ───────────────────────────────────

function makeRequest(params: Record<string, string> = {}): NextRequest {
  const url = new URL("http://localhost/api/cron/telegram-quiz");
  url.searchParams.set("force", "true"); // skip time-window check
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  return new NextRequest(url.toString());
}

// ── Mock response factories ────────────────────────────────────────────────

function jsonOk(body: any): Response {
  return {
    ok: true,
    status: 200,
    headers: new Headers({ "content-type": "application/json" }),
    json: async () => body,
  } as unknown as Response;
}

function jsonEmpty(): Response {
  return jsonOk({ data: [] });
}

function jsonDepts(depts: any[]): Response {
  return jsonOk({ data: depts });
}

function jsonQuestions(questions: any[]): Response {
  return jsonOk({ data: questions });
}

function jsonSettings(token = BOT_TOKEN): Response {
  return jsonOk({ data: { telegram_bot_token: token } });
}

function telegramPollOk(): Response {
  return {
    ok: true,
    json: async () => ({ ok: true, result: { poll: { id: "poll_1" } } }),
  } as unknown as Response;
}

function notFound(): Response {
  return {
    ok: false,
    status: 404,
    headers: new Headers({ "content-type": "application/json" }),
    json: async () => ({}),
  } as unknown as Response;
}

// ── Build a complete fetch mock that routes by URL pattern ─────────────────

interface MockConfig {
  departments: any[];
  /** questions keyed by department_id */
  questionsByDept: Record<number, any[]>;
  onSendPoll?: (body: any) => void;
  botToken?: string;
}

function buildFetchMock(cfg: MockConfig) {
  return async (url: string, opts?: RequestInit): Promise<Response> => {
    // Settings
    if (url.includes("/admin/settings")) {
      return jsonSettings(cfg.botToken ?? BOT_TOKEN);
    }

    // Department list — any of the 4 candidate URLs
    if (
      url.includes("/telegram/departments") ||
      (url.includes("/departments") && url.includes("per_page=200"))
    ) {
      return jsonDepts(cfg.departments);
    }

    // Department-scoped question queries
    for (const [deptId, questions] of Object.entries(cfg.questionsByDept)) {
      if (url.includes(`department_id=${deptId}`) && url.includes("questions")) {
        return questions.length > 0 ? jsonQuestions(questions) : jsonEmpty();
      }
    }

    // Any unscoped (global) question URL — should NEVER be hit after the fix
    if (url.includes("/questions") && !url.includes("department_id=") && !url.includes("exam_category_id=")) {
      // Return empty to simulate global pool being unavailable
      return jsonEmpty();
    }

    // Telegram sendPoll
    if (url.includes("/sendPoll")) {
      const body = opts?.body ? JSON.parse(opts.body as string) : {};
      cfg.onSendPoll?.(body);
      return telegramPollOk();
    }

    // Telegram sendMessage (fallback when no poll options)
    if (url.includes("/sendMessage")) {
      const body = opts?.body ? JSON.parse(opts.body as string) : {};
      cfg.onSendPoll?.(body);
      return telegramPollOk();
    }

    return notFound();
  };
}

// ── Tests ──────────────────────────────────────────────────────────────────

describe("Telegram cron — authentication hardening", () => {
  it("fails closed in production when CRON_SECRET is missing", async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    delete process.env.CRON_SECRET;
    process.env.NODE_ENV = "production";

    try {
      const { GET } = await import("../route");
      const response = await GET(new NextRequest("http://localhost/api/cron/telegram-quiz"));

      expect(response.status).toBe(503);
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      process.env.NODE_ENV = previousNodeEnv;
    }
  });

  it("rejects cron secrets and backend tokens in query parameters", async () => {
    process.env.CRON_SECRET = "test-cron-secret";
    const { GET } = await import("../route");

    const secretUrl = new URL("http://localhost/api/cron/telegram-quiz");
    secretUrl.searchParams.set("secret", "test-cron-secret");
    const secretResponse = await GET(new NextRequest(secretUrl.toString(), {
      headers: { authorization: "Bearer test-cron-secret" },
    }));
    expect(secretResponse.status).toBe(400);

    const tokenUrl = new URL("http://localhost/api/cron/telegram-quiz");
    tokenUrl.searchParams.set("token", "backend-admin-token");
    const tokenResponse = await GET(new NextRequest(tokenUrl.toString(), {
      headers: { authorization: "Bearer test-cron-secret" },
    }));
    expect(tokenResponse.status).toBe(400);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects an incorrect cron authorization header", async () => {
    process.env.CRON_SECRET = "expected-secret";
    const { GET } = await import("../route");
    const response = await GET(new NextRequest("http://localhost/api/cron/telegram-quiz", {
      headers: { authorization: "Bearer wrong-secret" },
    }));

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("Telegram cron — department routing correctness", () => {
  it("1. Accounting questions are sent ONLY to the Accounting group", async () => {
    const { GET } = await import("../route");

    const pollsSent: Array<{ chat_id: string }> = [];
    fetchMock.mockImplementation(
      buildFetchMock({
        departments: [ACCOUNTING_DEPT],
        questionsByDept: { 10: [ACCOUNTING_QUESTION] },
        onSendPoll: (body) => pollsSent.push({ chat_id: body.chat_id }),
      })
    );

    const res = await GET(makeRequest());
    const json = await res.json();

    expect(json.ok).toBe(true);
    expect(pollsSent).toHaveLength(1);
    expect(pollsSent[0].chat_id).toBe(ACCOUNTING_DEPT.chat_id);

    const deptResult = json.results.find((r: any) => r.department_id === 10);
    expect(deptResult?.success).toBe(true);
    expect(deptResult?.questions_sent).toBe(1);
  }, 15000);

  it("2. Computer Science questions are sent ONLY to the CS group", async () => {
    const { GET } = await import("../route");

    const pollsSent: Array<{ chat_id: string }> = [];
    fetchMock.mockImplementation(
      buildFetchMock({
        departments: [CS_DEPT],
        questionsByDept: { 20: [CS_QUESTION] },
        onSendPoll: (body) => pollsSent.push({ chat_id: body.chat_id }),
      })
    );

    const res = await GET(makeRequest());
    await res.json();

    expect(pollsSent).toHaveLength(1);
    expect(pollsSent[0].chat_id).toBe(CS_DEPT.chat_id);
  });

  it("3. Global pool questions are NEVER delivered — cross-department contamination blocked", async () => {
    const { GET } = await import("../route");

    let globalFetchHit = false;
    const pollsSent: any[] = [];

    fetchMock.mockImplementation(async (url: string, opts?: RequestInit) => {
      if (url.includes("/admin/settings")) return jsonSettings();
      if (url.includes("/telegram/departments") || (url.includes("/departments") && url.includes("per_page=200"))) {
        return jsonDepts([ACCOUNTING_DEPT]);
      }
      // Department-scoped — returns empty (simulates dept has no questions)
      if (url.includes("department_id=10") && url.includes("questions")) {
        return jsonEmpty();
      }
      // Global unscoped — must NOT be hit after the fix
      if (url.includes("/questions") && !url.includes("department_id=") && !url.includes("exam_category_id=")) {
        globalFetchHit = true;
        return jsonEmpty(); // even if hit, return empty
      }
      if (url.includes("/sendPoll") || url.includes("/sendMessage")) {
        pollsSent.push({});
        return telegramPollOk();
      }
      return notFound();
    });

    const res = await GET(makeRequest());
    const json = await res.json();

    expect(globalFetchHit).toBe(false);
    expect(pollsSent).toHaveLength(0);
    expect(json.ok).toBe(true);

    const deptResult = json.results.find((r: any) => r.department_id === 10);
    expect(deptResult?.skipped).toBe(true);
    expect(deptResult?.reason).toContain("no_questions_for_department");
  });

  it("4. Questions with missing department_id are skipped without delivering", async () => {
    const { GET } = await import("../route");

    // Department with no id fields
    const malformed = {
      ...ACCOUNTING_DEPT,
      id: undefined,
      department_id: undefined,
    };

    const pollsSent: any[] = [];
    fetchMock.mockImplementation(async (url: string, opts?: RequestInit) => {
      if (url.includes("/admin/settings")) return jsonSettings();
      if (url.includes("/telegram/departments") || (url.includes("/departments") && url.includes("per_page=200"))) {
        return jsonDepts([malformed]);
      }
      if (url.includes("/sendPoll") || url.includes("/sendMessage")) {
        pollsSent.push({});
        return telegramPollOk();
      }
      return notFound();
    });

    const res = await GET(makeRequest());
    const json = await res.json();

    expect(pollsSent).toHaveLength(0);
    expect(json.dispatched).toBe(0);
    // Should be skipped — either due to missing dept id or no questions
    const result = json.results[0];
    expect(result?.skipped).toBe(true);
  });

  it("5. Missing chat_id prevents delivery to that group", async () => {
    const { GET } = await import("../route");

    const deptNoChatId = { ...ACCOUNTING_DEPT, chat_id: null };
    const pollsSent: any[] = [];

    fetchMock.mockImplementation(async (url: string, opts?: RequestInit) => {
      if (url.includes("/admin/settings")) return jsonSettings();
      if (url.includes("/telegram/departments") || (url.includes("/departments") && url.includes("per_page=200"))) {
        return jsonDepts([deptNoChatId]);
      }
      if (url.includes("/sendPoll") || url.includes("/sendMessage")) {
        pollsSent.push({});
        return telegramPollOk();
      }
      return notFound();
    });

    const res = await GET(makeRequest());
    const json = await res.json();

    expect(pollsSent).toHaveLength(0);
    expect(json.dispatched).toBe(0);
    const result = json.results.find((r: any) => r.skipped);
    expect(result).toBeDefined();
    expect(result?.reason).toContain("no_chat_id");
  });

  it("5b. Missing bot token prevents delivery", async () => {
    const { GET } = await import("../route");

    const deptNoToken = {
      ...ACCOUNTING_DEPT,
      telegram_bot_token: "",
      bot_token: "",
    };

    const pollsSent: any[] = [];

    fetchMock.mockImplementation(async (url: string, opts?: RequestInit) => {
      if (url.includes("/admin/settings")) {
        return jsonSettings(""); // No global token either
      }
      if (url.includes("/telegram/departments") || (url.includes("/departments") && url.includes("per_page=200"))) {
        return jsonDepts([deptNoToken]);
      }
      if (url.includes("/sendPoll") || url.includes("/sendMessage")) {
        pollsSent.push({});
        return telegramPollOk();
      }
      return notFound();
    });

    const res = await GET(makeRequest());
    const json = await res.json();

    expect(pollsSent).toHaveLength(0);
    const result = json.results.find((r: any) => r.skipped);
    expect(result).toBeDefined();
    expect(result?.reason).toContain("no_bot_token");
  });

  it("6. Scheduler retry does NOT send the same question twice (dedup guard)", async () => {
    // Import ONCE — same module instance = same _sentThisInvocation Set
    const { GET } = await import("../route");

    let pollCallCount = 0;

    fetchMock.mockImplementation(
      buildFetchMock({
        departments: [ACCOUNTING_DEPT],
        questionsByDept: { 10: [ACCOUNTING_QUESTION] },
        onSendPoll: () => { pollCallCount++; },
      })
    );

    // First invocation — question is sent
    const res1 = await GET(makeRequest());
    const json1 = await res1.json();
    expect(json1.ok).toBe(true);
    expect(pollCallCount).toBe(1);

    // Second invocation (same process, same Set) — same question must NOT be resent
    await GET(makeRequest());
    expect(pollCallCount).toBe(1); // unchanged
  });

  it("7. Both groups each receive ONLY their own department's questions", async () => {
    const { GET } = await import("../route");

    const pollsSent: Array<{ chat_id: string; question: string }> = [];

    fetchMock.mockImplementation(
      buildFetchMock({
        departments: [ACCOUNTING_DEPT, CS_DEPT],
        questionsByDept: {
          10: [ACCOUNTING_QUESTION],
          20: [CS_QUESTION],
        },
        onSendPoll: (body) =>
          pollsSent.push({ chat_id: body.chat_id, question: body.question }),
      })
    );

    const res = await GET(makeRequest());
    const json = await res.json();

    expect(json.ok).toBe(true);
    expect(json.dispatched).toBe(2);

    const accountingPolls = pollsSent.filter((p) => p.chat_id === ACCOUNTING_DEPT.chat_id);
    const csPolls = pollsSent.filter((p) => p.chat_id === CS_DEPT.chat_id);

    // Each group gets exactly one message
    expect(accountingPolls).toHaveLength(1);
    expect(csPolls).toHaveLength(1);

    // Accounting receives accounting question
    expect(accountingPolls[0].question).toContain("bookkeeping");
    // CS receives CS question
    expect(csPolls[0].question).toContain("CPU");

    // Cross-contamination check
    expect(accountingPolls[0].question).not.toContain("CPU");
    expect(csPolls[0].question).not.toContain("bookkeeping");
  });

  it("7b. Disabled departments are skipped, enabled ones still run", async () => {
    const { GET } = await import("../route");

    const disabledCS = { ...CS_DEPT, daily_quiz_enabled: false };
    const pollsSent: Array<{ chat_id: string }> = [];

    fetchMock.mockImplementation(
      buildFetchMock({
        departments: [ACCOUNTING_DEPT, disabledCS],
        questionsByDept: {
          10: [ACCOUNTING_QUESTION],
          20: [CS_QUESTION],
        },
        onSendPoll: (body) => pollsSent.push({ chat_id: body.chat_id }),
      })
    );

    const res = await GET(makeRequest());
    const json = await res.json();

    // Only accounting (enabled) receives a question
    expect(pollsSent).toHaveLength(1);
    expect(pollsSent[0].chat_id).toBe(ACCOUNTING_DEPT.chat_id);

    const csResult = json.results.find((r: any) => r.department_id === 20);
    expect(csResult?.skipped).toBe(true);
    expect(csResult?.reason).toContain("disabled");
  });

  it("8. Respects configurable questions_per_day (default 5, configurable per department)", async () => {
    const { GET } = await import("../route");

    const customDept = { ...ACCOUNTING_DEPT, questions_per_day: 3 };
    const threeQuestions = [
      { id: 101, question_text: "Q1 bookkeeping", options: [{ option_text: "A", is_correct: 1 }, { option_text: "B", is_correct: 0 }] },
      { id: 102, question_text: "Q2 ledgers", options: [{ option_text: "A", is_correct: 1 }, { option_text: "B", is_correct: 0 }] },
      { id: 103, question_text: "Q3 balance sheet", options: [{ option_text: "A", is_correct: 1 }, { option_text: "B", is_correct: 0 }] },
      { id: 104, question_text: "Q4 income statement", options: [{ option_text: "A", is_correct: 1 }, { option_text: "B", is_correct: 0 }] },
      { id: 105, question_text: "Q5 cash flow", options: [{ option_text: "A", is_correct: 1 }, { option_text: "B", is_correct: 0 }] },
    ];

    const pollsSent: any[] = [];
    fetchMock.mockImplementation(
      buildFetchMock({
        departments: [customDept],
        questionsByDept: { 10: threeQuestions },
        onSendPoll: (body) => pollsSent.push(body),
      })
    );

    const res = await GET(makeRequest());
    const json = await res.json();

    expect(json.ok).toBe(true);
    expect(pollsSent).toHaveLength(3); // Requested 3, so only 3 sent
    const deptRes = json.results.find((r: any) => r.department_id === 10);
    expect(deptRes?.configured_questions).toBe(3);
    expect(deptRes?.questions_sent).toBe(3);
  });

  it("9. Handles insufficient questions by sending available count and recording shortage", async () => {
    const { GET } = await import("../route");

    // Dept configured for 5, but only 2 questions exist in DB
    const deptWantingFive = { ...ACCOUNTING_DEPT, questions_per_day: 5 };
    const onlyTwoQuestions = [
      { id: 101, question_text: "Q1 bookkeeping", options: [{ option_text: "A", is_correct: 1 }, { option_text: "B", is_correct: 0 }] },
      { id: 102, question_text: "Q2 ledgers", options: [{ option_text: "A", is_correct: 1 }, { option_text: "B", is_correct: 0 }] },
    ];

    const pollsSent: any[] = [];
    fetchMock.mockImplementation(
      buildFetchMock({
        departments: [deptWantingFive],
        questionsByDept: { 10: onlyTwoQuestions },
        onSendPoll: (body) => pollsSent.push(body),
      })
    );

    const res = await GET(makeRequest());
    const json = await res.json();

    expect(json.ok).toBe(true);
    expect(pollsSent).toHaveLength(2); // Only 2 available were sent
    const deptRes = json.results.find((r: any) => r.department_id === 10);
    expect(deptRes?.questions_sent).toBe(2);
    expect(deptRes?.shortage).toBeDefined();
    expect(deptRes?.shortage?.requested).toBe(5);
    expect(deptRes?.shortage?.available).toBe(2);
    expect(deptRes?.shortage?.missing).toBe(3);
  });

  it("10. Records delivered question IDs and scheduled date in delivery result", async () => {
    const { GET } = await import("../route");

    fetchMock.mockImplementation(
      buildFetchMock({
        departments: [ACCOUNTING_DEPT],
        questionsByDept: { 10: [ACCOUNTING_QUESTION] },
      })
    );

    const res = await GET(makeRequest());
    const json = await res.json();

    expect(json.ok).toBe(true);
    const deptRes = json.results.find((r: any) => r.department_id === 10);
    expect(deptRes?.delivered_question_ids).toContain(101);
    expect(deptRes?.scheduled_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
