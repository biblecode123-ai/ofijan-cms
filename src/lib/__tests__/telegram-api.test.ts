import { describe, it, expect, vi, beforeEach } from "vitest";
import { telegramApi } from "@/lib/telegram-api";

// Hoisted mock for fetchApi
const h = vi.hoisted(() => {
  return {
    fetchApi: vi.fn(),
  };
});

vi.mock("@/lib/api", () => ({
  fetchApi: (...args: any[]) => h.fetchApi(...args),
}));

describe("telegramApi Client", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches departments with query params", async () => {
    h.fetchApi.mockResolvedValueOnce({ data: [], meta: { total: 0 } });

    await telegramApi.getDepartments({ page: 2, per_page: 25, exam_category_id: "3" });

    expect(h.fetchApi).toHaveBeenCalledWith(
      "/admin/telegram/departments?page=2&per_page=25&exam_category_id=3"
    );
  });

  it("updates department settings via POST", async () => {
    h.fetchApi.mockResolvedValueOnce({ ok: true });

    const settings = {
      chat_id: "-1001234567890",
      questions_per_day: 8,
      daily_quiz_enabled: true,
    };

    await telegramApi.updateSettings(42, settings);

    expect(h.fetchApi).toHaveBeenCalledWith(
      "/admin/telegram/departments/42/settings",
      {
        method: "POST",
        body: JSON.stringify(settings),
      }
    );
  });

  it("tests department connection with optional token", async () => {
    h.fetchApi.mockResolvedValueOnce({ ok: true });

    await telegramApi.testConnection("dept_99", "custom_bot_token_123");

    expect(h.fetchApi).toHaveBeenCalledWith(
      "/admin/telegram/departments/dept_99/test",
      {
        method: "POST",
        body: JSON.stringify({ telegram_bot_token: "custom_bot_token_123" }),
      }
    );
  });

  it("tests global bot token via /admin/telegram/test-bot", async () => {
    h.fetchApi.mockResolvedValueOnce({ ok: true, bot: { username: "OfijanBot" } });

    await telegramApi.testBotToken("global_token_xyz");

    expect(h.fetchApi).toHaveBeenCalledWith("/admin/telegram/test-bot", {
      method: "POST",
      body: JSON.stringify({ token: "global_token_xyz" }),
    });
  });

  it("retrieves posts and retries a failed post", async () => {
    h.fetchApi.mockResolvedValueOnce([{ id: 10 }]);
    await telegramApi.getPosts();
    expect(h.fetchApi).toHaveBeenCalledWith("/admin/telegram/posts");

    h.fetchApi.mockResolvedValueOnce({ ok: true });
    await telegramApi.retryPost(10);
    expect(h.fetchApi).toHaveBeenCalledWith("/admin/telegram/posts/10/retry", {
      method: "POST",
    });
  });

  it("retrieves notifications and retries a failed notification", async () => {
    h.fetchApi.mockResolvedValueOnce({ data: [] });
    await telegramApi.getNotificationHistory({ page: 1, per_page: 5 });
    expect(h.fetchApi).toHaveBeenCalledWith("/admin/telegram/notifications?page=1&per_page=5");

    h.fetchApi.mockResolvedValueOnce({ ok: true });
    await telegramApi.retryNotification(88);
    expect(h.fetchApi).toHaveBeenCalledWith("/admin/telegram/notifications/88/retry", {
      method: "POST",
    });
  });
});
