import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { NextRequest } from "next/server";
import {
  getScheduleStatus,
  pickRotatingQuestions,
  normalizeSendTime,
  telegramDispatchLog,
} from "@/lib/telegram-dispatch-log";

// 2026-12-13 05:00 UTC = 08:00 in Addis Ababa (UTC+3)
const AT_0800_ADDIS = new Date("2026-12-13T05:00:00Z");

describe("getScheduleStatus", () => {
  it("is not due before the send time (previously sent up to 30 minutes early)", () => {
    const s = getScheduleStatus("08:30", "Africa/Addis_Ababa", AT_0800_ADDIS);
    expect(s.due).toBe(false);
    expect(s.minutesLate).toBe(-30);
  });

  it("is due exactly at the send time, including HH:MM:SS values", () => {
    expect(getScheduleStatus("08:00:00", "Africa/Addis_Ababa", AT_0800_ADDIS).due).toBe(true);
  });

  it("allows catching up within 3 hours, but not later", () => {
    expect(getScheduleStatus("05:00", "Africa/Addis_Ababa", AT_0800_ADDIS).due).toBe(true); // 180 min late
    expect(getScheduleStatus("04:59", "Africa/Addis_Ababa", AT_0800_ADDIS).due).toBe(false); // 181 min late
  });

  it("uses the department's local date", () => {
    expect(getScheduleStatus("08:00", "Africa/Addis_Ababa", AT_0800_ADDIS).localDate).toBe("2026-12-13");
  });

  it("falls back safely for bad times and time zones", () => {
    expect(normalizeSendTime("99:99").label).toBe("08:00");
    expect(getScheduleStatus("08:00", "Not/AZone", AT_0800_ADDIS).due).toBe(true);
  });
});

describe("pickRotatingQuestions", () => {
  const pool = [1, 2, 3, 4, 5, 6].map((id) => ({ id }));

  it("never repeats a question already sent today", () => {
    const picked = pickRotatingQuestions(pool, 6, new Set([1, 2]), []);
    expect(picked.map((q) => q.id).sort()).toEqual([3, 4, 5, 6]);
  });

  it("prefers questions never sent before, then the least recently sent", () => {
    const picked = pickRotatingQuestions(pool, 4, new Set(), [3, 1, 2, 4]);
    // 5 and 6 were never sent; then 3 (oldest) and 1
    expect(picked.slice(0, 2).map((q) => q.id).sort()).toEqual([5, 6]);
    expect(picked.slice(2).map((q) => q.id)).toEqual([3, 1]);
  });

  it("removes duplicate IDs from the pool", () => {
    const picked = pickRotatingQuestions([{ id: 1 }, { id: 1 }, { id: 2 }], 5, new Set(), []);
    expect(picked).toHaveLength(2);
  });
});

describe("cron endpoint: once per day and security", () => {
  const fetchMock = vi.fn();
  const BOT = "123456:ABC";
  const DEPT = {
    id: 7,
    department_id: 7,
    name: "Accounting",
    chat_id: "-1001234567890",
    enabled: true,
    daily_quiz_enabled: true,
    send_time: "08:00:00",
    timezone: "Africa/Addis_Ababa",
    questions_per_day: 2,
    telegram_bot_token: BOT,
  };
  const QUESTIONS = [1, 2, 3, 4].map((id) => ({
    id,
    question_text: `Question ${id}?`,
    department_id: 7,
    options: [
      { option_text: "Right", is_correct: 1 },
      { option_text: "Wrong", is_correct: "0" },
    ],
  }));
  let polls: any[] = [];

  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-13T05:05:00Z")); // 08:05 Addis
    delete process.env.CRON_SECRET;
    telegramDispatchLog.resetForTest();
    polls = [];
    fetchMock.mockImplementation(async (url: string, init?: any) => {
      const json = (body: any) => ({ ok: true, status: 200, headers: new Headers({ "content-type": "application/json" }), json: async () => body });
      if (url.includes("/admin/settings")) return json({ data: { telegram_bot_token: BOT } });
      if (url.includes("/telegram/departments")) return json({ data: [DEPT] });
      if (url.includes("/questions") && url.includes("department_id=7")) return json({ data: QUESTIONS });
      if (url.includes("/sendPoll")) {
        polls.push(JSON.parse(init.body));
        return json({ ok: true, result: { message_id: 500 + polls.length } });
      }
      return { ok: false, status: 404, headers: new Headers(), json: async () => ({}) };
    });
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    delete process.env.CRON_SECRET;
  });

  it("sends the daily batch once, even when called every minute", async () => {
    const { GET } = await import("@/app/api/cron/telegram-quiz/route");
    await GET(new NextRequest("http://localhost/api/cron/telegram-quiz"));
    expect(polls).toHaveLength(2);

    for (let m = 6; m <= 40; m++) {
      vi.setSystemTime(new Date(`2026-12-13T05:${String(m).padStart(2, "0")}:00Z`));
      const res = await GET(new NextRequest("http://localhost/api/cron/telegram-quiz"));
      const body = await res.json();
      expect(body.results[0].reason).toContain("already_sent_today");
    }
    expect(polls).toHaveLength(2);
  });

  it("does not treat the string '0' as the correct answer", async () => {
    const { GET } = await import("@/app/api/cron/telegram-quiz/route");
    await GET(new NextRequest("http://localhost/api/cron/telegram-quiz"));
    for (const p of polls) expect(p.correct_option_id).toBe(0);
  });

  it("sends different questions the next day", async () => {
    const { GET } = await import("@/app/api/cron/telegram-quiz/route");
    await GET(new NextRequest("http://localhost/api/cron/telegram-quiz"));
    const day1 = polls.map((p) => p.question);
    vi.setSystemTime(new Date("2026-12-14T05:05:00Z"));
    await GET(new NextRequest("http://localhost/api/cron/telegram-quiz"));
    const day2 = polls.slice(2).map((p) => p.question);
    expect(day2).toHaveLength(2);
    for (const q of day2) expect(day1).not.toContain(q);
  });

  it("does not forward the CRON_SECRET to the backend as a login token", async () => {
    process.env.CRON_SECRET = "s3cret";
    const { GET } = await import("@/app/api/cron/telegram-quiz/route");
    await GET(new NextRequest("http://localhost/api/cron/telegram-quiz", { headers: { authorization: "Bearer s3cret" } }));
    const backendCalls = fetchMock.mock.calls.filter(([u]) => String(u).includes("/admin/"));
    for (const [, init] of backendCalls) {
      expect(init?.headers?.Authorization).not.toBe("Bearer s3cret");
    }
  });

  it("rejects a wrong secret", async () => {
    process.env.CRON_SECRET = "s3cret";
    const { GET } = await import("@/app/api/cron/telegram-quiz/route");
    const res = await GET(new NextRequest("http://localhost/api/cron/telegram-quiz?secret=nope"));
    expect(res.status).toBe(401);
    expect(polls).toHaveLength(0);
  });

  it("in production without CRON_SECRET, refuses manual options like force and chat_id", async () => {
    vi.stubEnv("NODE_ENV", "production");
    try {
      const { GET } = await import("@/app/api/cron/telegram-quiz/route");
      const res = await GET(new NextRequest("http://localhost/api/cron/telegram-quiz?force=1&chat_id=@spam"));
      expect(res.status).toBe(503);
      expect(polls).toHaveLength(0);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
