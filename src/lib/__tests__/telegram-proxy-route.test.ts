import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/proxy/backend-role", () => ({
  resolveBackendRole: vi.fn(async () => ({ status: "ok", role: "admin" })),
}));
import { POST } from "@/app/api/[...path]/route";

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Telegram Proxy Routes (/api/v1/admin/telegram)", () => {
  describe("Department Test Endpoint", () => {
    const TEST_PARAMS = {
      params: Promise.resolve({ path: ["v1", "admin", "telegram", "departments", "31", "test"] }),
    };

    it("returns 400 with descriptive error (not 403) when Telegram token is rejected", async () => {
      // Mock Telegram getMe returning 401 Unauthorized
      fetchMock.mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ ok: false, error_code: 401, description: "Unauthorized: invalid bot token" }),
      });

      const req = new NextRequest("http://localhost:3000/api/v1/admin/telegram/departments/31/test", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer 12|abcdefghijklmnop" },
        body: JSON.stringify({ telegram_bot_token: "123456:invalid_token_123" }),
      });

      const res = await POST(req, TEST_PARAMS);
      expect(res.status).toBe(400);

      const json = await res.json();
      expect(json.ok).toBe(false);
      expect(json.success).toBe(false);
      expect(json.error).toContain("Unauthorized: invalid bot token");
      expect(json.message).toContain("Unauthorized: invalid bot token");
    });

    it("returns 400 when bot token format is invalid (no colon)", async () => {
      const req = new NextRequest("http://localhost:3000/api/v1/admin/telegram/departments/31/test", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer 12|abcdefghijklmnop" },
        body: JSON.stringify({ telegram_bot_token: "invalid_without_colon" }),
      });

      const res = await POST(req, TEST_PARAMS);
      expect(res.status).toBe(400);

      const json = await res.json();
      expect(json.ok).toBe(false);
      expect(json.error).toContain("Invalid Telegram Bot Token format");
    });

    it("returns 200 with bot info when Telegram token is valid", async () => {
      // Mock Telegram getMe returning success
      fetchMock.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ ok: true, result: { id: 12345, username: "OfijanTestBot", first_name: "Ofijan Bot" } }),
      });

      const req = new NextRequest("http://localhost:3000/api/v1/admin/telegram/departments/31/test", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer 12|abcdefghijklmnop" },
        body: JSON.stringify({ telegram_bot_token: "123456:valid_token_123" }),
      });

      const res = await POST(req, TEST_PARAMS);
      expect(res.status).toBe(200);

      const json = await res.json();
      expect(json.ok).toBe(true);
      expect(json.bot.username).toBe("OfijanTestBot");
    });

    it("verifies chat access if chat_id is provided in test", async () => {
      // Mock getMe -> ok
      fetchMock.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ ok: true, result: { id: 12345, username: "OfijanTestBot" } }),
      });
      // Mock getChat -> ok
      fetchMock.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ ok: true, result: { id: -1001234567, title: "Engineering Channel" } }),
      });

      const req = new NextRequest("http://localhost:3000/api/v1/admin/telegram/departments/31/test", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer 12|abcdefghijklmnop" },
        body: JSON.stringify({ telegram_bot_token: "123456:valid_token_123", chat_id: "-1001234567" }),
      });

      const res = await POST(req, TEST_PARAMS);
      expect(res.status).toBe(200);

      const json = await res.json();
      expect(json.ok).toBe(true);
      expect(json.chat.title).toBe("Engineering Channel");
    });
  });

  describe("Department Send-Now Endpoint", () => {
    const SEND_PARAMS = {
      params: Promise.resolve({ path: ["v1", "admin", "telegram", "departments", "33", "send-now"] }),
    };

    it("returns 400 (not 404) with clear message when no questions are available", async () => {
      // All question candidate URLs return empty list or 404
      fetchMock.mockResolvedValue({
        ok: false,
        status: 404,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ data: [] }),
      });

      const req = new NextRequest("http://localhost:3000/api/v1/admin/telegram/departments/33/send-now", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer 12|abcdefghijklmnop" },
        body: JSON.stringify({
          telegram_bot_token: "123456:valid_token_123",
          chat_id: "-100999999",
          department_name: "Civil Engineering",
        }),
      });

      const res = await POST(req, SEND_PARAMS);
      expect(res.status).toBe(400);

      const json = await res.json();
      expect(json.ok).toBe(false);
      expect(json.error).toContain("No questions found for Civil Engineering");
      expect(json.message).toContain("No questions found for Civil Engineering");
    });

    it("successfully sends quiz poll to Telegram and returns 200", async () => {
      // 1. Question query succeeds with options
      fetchMock.mockImplementation(async (url: string) => {
        if (url.includes("/questions")) {
          return {
            ok: true,
            status: 200,
            headers: new Headers({ "content-type": "application/json" }),
            json: async () => ({
              data: [
                {
                  id: 101,
                  question_text: "What is the primary material used in reinforced concrete?",
                  options: [
                    { id: 1, option_text: "Steel and Concrete", is_correct: 1 },
                    { id: 2, option_text: "Wood and Glass", is_correct: 0 },
                    { id: 3, option_text: "Plastic and Copper", is_correct: 0 },
                  ],
                },
              ],
            }),
          };
        }
        if (url.includes("/sendPoll")) {
          return {
            ok: true,
            status: 200,
            json: async () => ({ ok: true, result: { poll: { id: "poll_999" } } }),
          };
        }
        return { ok: false, status: 404, json: async () => ({}) };
      });

      const req = new NextRequest("http://localhost:3000/api/v1/admin/telegram/departments/33/send-now", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer 12|abcdefghijklmnop" },
        body: JSON.stringify({
          telegram_bot_token: "123456:ABC-DEF",
          chat_id: "-100123456",
          department_name: "Civil Engineering",
        }),
      });

      const res = await POST(req, SEND_PARAMS);
      expect(res.status).toBe(200);

      const json = await res.json();
      expect(json.ok).toBe(true);
      expect(json.success).toBe(true);
      expect(json.question_id).toBe(101);
      expect(json.message).toContain("Question sent to Civil Engineering");
    });
  });
});
