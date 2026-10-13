import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { telegramSettingsStore } from "@/lib/telegram-settings-store";

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  delete process.env.CRON_SECRET;
  delete process.env.TELEGRAM_BOT_TOKEN;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

const BOT_TOKEN = "123456:VALID_SCHEDULE_BOT_TOKEN";

const SAMPLE_5_QUESTIONS = [
  {
    id: 101,
    question_text: "What is the time complexity of binary search?",
    options: [
      { option_text: "O(log n)", is_correct: 1 },
      { option_text: "O(n)", is_correct: 0 },
      { option_text: "O(n^2)", is_correct: 0 },
      { option_text: "O(1)", is_correct: 0 },
    ],
  },
  {
    id: 102,
    question_text: "Which data structure uses LIFO order?",
    options: [
      { option_text: "Stack", is_correct: 1 },
      { option_text: "Queue", is_correct: 0 },
      { option_text: "Array", is_correct: 0 },
    ],
  },
  {
    id: 103,
    question_text: "What does SQL stand for?",
    options: [
      { option_text: "Structured Query Language", is_correct: 1 },
      { option_text: "Simple Query Language", is_correct: 0 },
    ],
  },
  {
    id: 104,
    question_text: "Which protocol is used for secure web browsing?",
    options: [
      { option_text: "HTTPS", is_correct: 1 },
      { option_text: "HTTP", is_correct: 0 },
      { option_text: "FTP", is_correct: 0 },
    ],
  },
  {
    id: 105,
    question_text: "Which OSI layer is responsible for routing?",
    options: [
      { option_text: "Network layer", is_correct: 1 },
      { option_text: "Transport layer", is_correct: 0 },
      { option_text: "Data link layer", is_correct: 0 },
    ],
  },
];

describe("Automated Daily Quiz Schedule & 5 Question Telegram Group Dispatch", () => {
  it("dispatches exactly 5 questions per day for Computer Science (-1004376768315)", async () => {
    const { GET } = await import("../route");

    const csDepartment = {
      id: 1,
      department_id: 1,
      name: "Computer Science",
      chat_id: "-1004376768315",
      enabled: true,
      daily_quiz_enabled: true,
      send_time: "21:01:00",
      timezone: "Africa/Addis_Ababa",
      questions_per_day: 5,
      telegram_bot_token: BOT_TOKEN,
    };

    const sentPolls: any[] = [];

    fetchMock.mockImplementation(async (url: string) => {
      if (url.includes("/admin/settings")) {
        return {
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({ ok: true, data: { telegram_bot_token: BOT_TOKEN } }),
        };
      }
      if (url.includes("/telegram/departments") || url.includes("/departments")) {
        return {
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({ ok: true, data: [csDepartment] }),
        };
      }
      if (url.includes("/questions") && url.includes("department_id=1")) {
        return {
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({ ok: true, data: SAMPLE_5_QUESTIONS }),
        };
      }
      if (url.includes("/sendPoll")) {
        sentPolls.push(url);
        return {
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({ ok: true, result: { message_id: Math.floor(Math.random() * 90000) } }),
        };
      }
      return { ok: false, status: 404, json: async () => ({ error: "Not found" }) };
    });

    const req = new NextRequest("http://localhost/api/cron/telegram-quiz?dept_id=1&force=1");
    const res = await GET(req);
    const json = await res.json();

    expect(json.ok).toBe(true);
    expect(json.dispatched).toBe(1);

    const csResult = json.results.find((r: any) => r.department_id === 1);
    expect(csResult).toBeDefined();
    expect(csResult?.chat_id).toBe("-1004376768315");
    expect(csResult?.questions_sent).toBe(5);
    expect([...(csResult?.delivered_question_ids || [])].sort()).toEqual([101, 102, 103, 104, 105]);
    expect(sentPolls).toHaveLength(5);
  });

  it("handles HH:MM:SS format schedule normalization in isTimeToSend", async () => {
    const { GET } = await import("../route");

    // In Africa/Addis_Ababa, format current time
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: "Africa/Addis_Ababa",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const parts = formatter.formatToParts(new Date());
    const hour = parts.find((p) => p.type === "hour")?.value ?? "00";
    const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
    const currentSendTimeWithSeconds = `${hour}:${minute}:00`;

    const deptWithLiveSchedule = {
      id: 2,
      department_id: 2,
      name: "Civil Engineering",
      chat_id: "-1004428198402",
      enabled: true,
      daily_quiz_enabled: true,
      send_time: currentSendTimeWithSeconds,
      timezone: "Africa/Addis_Ababa",
      questions_per_day: 5,
      telegram_bot_token: BOT_TOKEN,
    };

    fetchMock.mockImplementation(async (url: string) => {
      if (url.includes("/admin/settings")) {
        return {
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({ ok: true, data: { telegram_bot_token: BOT_TOKEN } }),
        };
      }
      if (url.includes("/telegram/departments") || url.includes("/departments")) {
        return {
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({ ok: true, data: [deptWithLiveSchedule] }),
        };
      }
      if (url.includes("/questions") && url.includes("department_id=2")) {
        return {
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({ ok: true, data: SAMPLE_5_QUESTIONS }),
        };
      }
      if (url.includes("/sendPoll")) {
        return {
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({ ok: true, result: { message_id: 12345 } }),
        };
      }
      return { ok: false, status: 404, json: async () => ({ error: "Not found" }) };
    });

    // Run WITHOUT force=1 to test real schedule matching!
    const req = new NextRequest("http://localhost/api/cron/telegram-quiz?dept_id=2");
    const res = await GET(req);
    const json = await res.json();

    expect(json.ok).toBe(true);
    const civilResult = json.results.find((r: any) => r.department_id === 2);
    expect(civilResult).toBeDefined();
    expect(civilResult?.skipped).toBeUndefined();
    expect(civilResult?.questions_sent).toBe(5);
  });
});
