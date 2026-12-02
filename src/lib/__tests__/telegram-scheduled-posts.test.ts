import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { telegramPostsStore, isPermanentTelegramError } from "@/lib/telegram-posts-store";
import { sendTelegramPost } from "@/lib/telegram-sender";
import { GET as runCron } from "@/app/api/cron/telegram-quiz/route";

let fetchMock: ReturnType<typeof vi.fn>;

function defaultMockImplementation(telegramResult: any = { message_id: 1042 }) {
  return async (url: string, opts?: any) => {
    if (url.includes("/admin/settings")) {
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ ok: true, data: { telegram_bot_token: "123456:VALID_BOT_TOKEN" } }),
      };
    }
    if (url.includes("/departments")) {
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ ok: true, data: [] }),
      };
    }
    if (url.includes("api.telegram.org")) {
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({
          ok: true,
          result: telegramResult,
        }),
      };
    }
    return {
      ok: false,
      status: 404,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({ message: "Not found" }),
    };
  };
}

beforeEach(() => {
  telegramPostsStore.clearAllPosts();
  fetchMock = vi.fn().mockImplementation(defaultMockImplementation());
  vi.stubGlobal("fetch", fetchMock);
  delete process.env.CRON_SECRET;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("Telegram Scheduled Posting Automation (13 Test Cases)", () => {
  // Test 1: A scheduled post is not published before its due time
  it("1. A scheduled post is not published before its due time", async () => {
    const futureTime = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hour from now

    const post = telegramPostsStore.createPost({
      title: "Future Announcement",
      message: "This should not be published yet",
      chat_id: "-1001234567890",
      post_type: "message",
      scheduled_at: futureTime,
      timezone: "Africa/Addis_Ababa",
      status: "scheduled",
    });

    // Run claimDuePosts at current time
    const duePosts = telegramPostsStore.claimDuePosts(new Date());
    expect(duePosts).toHaveLength(0);

    // Run cron request
    const req = new NextRequest("http://localhost:3000/api/cron/telegram-quiz");
    const res = await runCron(req);
    const body = await res.json();

    expect(body.scheduled_posts.processed).toBe(0);

    // Verify post status is still 'scheduled'
    const stored = telegramPostsStore.getPostById(post.id);
    expect(stored?.status).toBe("scheduled");
    expect(stored?.published_at).toBeNull();

    // Verify no Telegram API calls were made
    const telegramCalls = fetchMock.mock.calls.filter((c: any[]) =>
      String(c[0]).includes("api.telegram.org")
    );
    expect(telegramCalls).toHaveLength(0);
  });

  // Test 2: A due post is published automatically when the scheduler runs
  it("2. A due post is published automatically when the scheduler runs", async () => {
    const pastTime = new Date(Date.now() - 60 * 1000).toISOString(); // 1 minute ago

    const post = telegramPostsStore.createPost({
      title: "Due Announcement",
      message: "Automated exam alert",
      chat_id: "-100999888777",
      post_type: "message",
      scheduled_at: pastTime,
      timezone: "Africa/Addis_Ababa",
      status: "scheduled",
    });

    const req = new NextRequest("http://localhost:3000/api/cron/telegram-quiz");
    const res = await runCron(req);
    const body = await res.json();

    expect(body.ok).toBe(true);
    expect(body.scheduled_posts.processed).toBe(1);
    expect(body.scheduled_posts.published).toBe(1);

    const stored = telegramPostsStore.getPostById(post.id);
    expect(stored?.status).toBe("published");
    expect(stored?.telegram_message_id).toBe(1042);
    expect(stored?.published_at).not.toBeNull();
  });

  // Test 3: A scheduled post is published only once
  it("3. A scheduled post is published only once", async () => {
    const pastTime = new Date(Date.now() - 1000).toISOString();

    const post = telegramPostsStore.createPost({
      title: "Single Publication Test",
      message: "One-time broadcast",
      chat_id: "-100111222333",
      post_type: "message",
      scheduled_at: pastTime,
      timezone: "Africa/Addis_Ababa",
      status: "scheduled",
    });

    // Run cron first time
    await runCron(new NextRequest("http://localhost:3000/api/cron/telegram-quiz"));
    const telegramCallsAfterFirst = fetchMock.mock.calls.filter((c: any[]) =>
      String(c[0]).includes("api.telegram.org")
    );
    expect(telegramCallsAfterFirst).toHaveLength(1);

    const afterFirstRun = telegramPostsStore.getPostById(post.id);
    expect(afterFirstRun?.status).toBe("published");

    // Run cron second time
    await runCron(new NextRequest("http://localhost:3000/api/cron/telegram-quiz"));
    const telegramCallsAfterSecond = fetchMock.mock.calls.filter((c: any[]) =>
      String(c[0]).includes("api.telegram.org")
    );
    // Still exactly 1 call
    expect(telegramCallsAfterSecond).toHaveLength(1);
  });

  // Test 4: Running the scheduler repeatedly does not create duplicate Telegram messages
  it("4. Running the scheduler repeatedly does not create duplicate Telegram messages", async () => {
    telegramPostsStore.createPost({
      title: "Repeat Guard",
      message: "Should not duplicate",
      chat_id: "-100444555666",
      post_type: "message",
      scheduled_at: new Date(Date.now() - 5000).toISOString(),
      timezone: "Africa/Addis_Ababa",
      status: "scheduled",
    });

    // Run scheduler 5 times in succession
    for (let i = 0; i < 5; i++) {
      await runCron(new NextRequest("http://localhost:3000/api/cron/telegram-quiz"));
    }

    const telegramCalls = fetchMock.mock.calls.filter((c: any[]) =>
      String(c[0]).includes("api.telegram.org")
    );
    expect(telegramCalls).toHaveLength(1);
  });

  // Test 5: Two workers processing the same due-post queue do not publish the same post twice
  it("5. Two workers processing the same due-post queue do not publish the same post twice (atomic locking)", async () => {
    telegramPostsStore.createPost({
      title: "Concurrent Post",
      message: "Contended queue item",
      chat_id: "-100777888999",
      post_type: "message",
      scheduled_at: new Date(Date.now() - 2000).toISOString(),
      timezone: "Africa/Addis_Ababa",
      status: "scheduled",
    });

    const now = new Date();

    // Worker 1 claims due posts atomically
    const worker1Claims = telegramPostsStore.claimDuePosts(now);
    expect(worker1Claims).toHaveLength(1);
    expect(worker1Claims[0].status).toBe("processing");

    // Worker 2 attempts to claim at the same moment
    const worker2Claims = telegramPostsStore.claimDuePosts(now);
    expect(worker2Claims).toHaveLength(0); // Cannot claim post already in 'processing'
  });

  // Test 6: A canceled scheduled post is not published
  it("6. A canceled scheduled post is not published", async () => {
    const post = telegramPostsStore.createPost({
      title: "Post to be canceled",
      message: "Canceled event",
      chat_id: "-100123456",
      post_type: "message",
      scheduled_at: new Date(Date.now() - 10000).toISOString(),
      timezone: "Africa/Addis_Ababa",
      status: "scheduled",
    });

    // Cancel post before scheduler execution
    const canceled = telegramPostsStore.cancelPost(post.id);
    expect(canceled?.status).toBe("canceled");

    // Run cron
    const res = await runCron(new NextRequest("http://localhost:3000/api/cron/telegram-quiz"));
    const body = await res.json();

    expect(body.scheduled_posts.processed).toBe(0);

    const telegramCalls = fetchMock.mock.calls.filter((c: any[]) =>
      String(c[0]).includes("api.telegram.org")
    );
    expect(telegramCalls).toHaveLength(0);

    const stored = telegramPostsStore.getPostById(post.id);
    expect(stored?.status).toBe("canceled");
    expect(stored?.published_at).toBeNull();
  });

  // Test 7: Editing a scheduled post changes its intended publication time
  it("7. Editing a scheduled post changes its intended publication time", async () => {
    const originalDueTime = new Date(Date.now() - 1000).toISOString();
    const post = telegramPostsStore.createPost({
      title: "Initial Post",
      message: "Initial Content",
      chat_id: "-100123",
      post_type: "message",
      scheduled_at: originalDueTime,
      timezone: "Africa/Addis_Ababa",
      status: "scheduled",
    });

    // Reschedule into future
    const newFutureTime = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
    telegramPostsStore.updatePost(post.id, {
      scheduled_at: newFutureTime,
    });

    // Run scheduler now
    const res = await runCron(new NextRequest("http://localhost:3000/api/cron/telegram-quiz"));
    const body = await res.json();

    expect(body.scheduled_posts.processed).toBe(0);

    const telegramCalls = fetchMock.mock.calls.filter((c: any[]) =>
      String(c[0]).includes("api.telegram.org")
    );
    expect(telegramCalls).toHaveLength(0);

    const stored = telegramPostsStore.getPostById(post.id);
    expect(stored?.scheduled_at).toBe(newFutureTime);
    expect(stored?.status).toBe("scheduled");
  });

  // Test 8: An overdue post is handled according to the defined recovery policy
  it("8. An overdue post is handled according to the recovery policy (published once when scheduler resumes)", async () => {
    // Scheduled 4 hours ago (e.g. system downtime)
    const overdueTime = new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString();

    const post = telegramPostsStore.createPost({
      title: "Overdue Post",
      message: "Recovers automatically",
      chat_id: "-100333",
      post_type: "message",
      scheduled_at: overdueTime,
      timezone: "Africa/Addis_Ababa",
      status: "scheduled",
    });

    const res = await runCron(new NextRequest("http://localhost:3000/api/cron/telegram-quiz"));
    const body = await res.json();

    expect(body.scheduled_posts.processed).toBe(1);
    expect(body.scheduled_posts.published).toBe(1);

    const stored = telegramPostsStore.getPostById(post.id);
    expect(stored?.status).toBe("published");
    expect(stored?.telegram_message_id).toBe(1042);
  });

  // Test 9: A temporary Telegram API failure is retried appropriately
  it("9. A temporary Telegram API failure is retried appropriately with backoff", async () => {
    const post = telegramPostsStore.createPost({
      title: "Transient Failure Post",
      message: "Network glitched",
      chat_id: "-100444",
      post_type: "message",
      scheduled_at: new Date(Date.now() - 1000).toISOString(),
      timezone: "Africa/Addis_Ababa",
      status: "scheduled",
    });

    // Mock 429 Too Many Requests for telegram
    fetchMock.mockImplementation(async (url: string) => {
      if (url.includes("api.telegram.org")) {
        return {
          ok: false,
          status: 429,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({
            ok: false,
            error_code: 429,
            description: "Too Many Requests: retry after 30",
            parameters: { retry_after: 30 },
          }),
        };
      }
      return defaultMockImplementation()(url);
    });

    const res = await runCron(new NextRequest("http://localhost:3000/api/cron/telegram-quiz"));
    const body = await res.json();

    expect(body.scheduled_posts.processed).toBe(1);
    expect(body.scheduled_posts.failed).toBe(1);

    const stored = telegramPostsStore.getPostById(post.id);
    expect(stored?.status).toBe("scheduled"); // Re-queued for retry
    expect(stored?.retry_count).toBe(1);
    expect(stored?.next_retry_at).not.toBeNull();
    expect(stored?.error_message).toContain("Too Many Requests");
  });

  // Test 10: A permanent Telegram API failure is recorded correctly
  it("10. A permanent Telegram API failure is recorded correctly without infinite retries", async () => {
    const post = telegramPostsStore.createPost({
      title: "Permanent Bad Destination",
      message: "Chat does not exist",
      chat_id: "-100invalidchatid",
      post_type: "message",
      scheduled_at: new Date(Date.now() - 1000).toISOString(),
      timezone: "Africa/Addis_Ababa",
      status: "scheduled",
    });

    // Mock 400 Bad Request: chat not found for telegram
    fetchMock.mockImplementation(async (url: string) => {
      if (url.includes("api.telegram.org")) {
        return {
          ok: false,
          status: 400,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({
            ok: false,
            error_code: 400,
            description: "Bad Request: chat not found",
          }),
        };
      }
      return defaultMockImplementation()(url);
    });

    const res = await runCron(new NextRequest("http://localhost:3000/api/cron/telegram-quiz"));
    const body = await res.json();

    expect(body.scheduled_posts.processed).toBe(1);
    expect(body.scheduled_posts.failed).toBe(1);

    const stored = telegramPostsStore.getPostById(post.id);
    expect(stored?.status).toBe("failed"); // Permanent failure
    expect(stored?.error_message).toContain("Bad Request: chat not found");

    // Running cron again should NOT attempt this post again
    const callsBefore = fetchMock.mock.calls.filter((c: any[]) =>
      String(c[0]).includes("api.telegram.org")
    ).length;

    await runCron(new NextRequest("http://localhost:3000/api/cron/telegram-quiz"));

    const callsAfter = fetchMock.mock.calls.filter((c: any[]) =>
      String(c[0]).includes("api.telegram.org")
    ).length;
    expect(callsAfter).toBe(callsBefore);
  });

  // Test 11: Successful publication persists the correct status and Telegram message ID
  it("11. Successful publication persists the correct status and Telegram message ID", async () => {
    const post = telegramPostsStore.createPost({
      title: "Persistence Verification",
      message: "Poll question?",
      chat_id: "-100999",
      post_type: "quiz",
      poll_options: ["Yes", "No"],
      correct_option_id: 0,
      scheduled_at: new Date(Date.now() - 1000).toISOString(),
      timezone: "Africa/Addis_Ababa",
      status: "scheduled",
    });

    fetchMock.mockImplementation(async (url: string) => {
      if (url.includes("api.telegram.org")) {
        return {
          ok: true,
          status: 200,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({
            ok: true,
            result: {
              message_id: 77123,
              poll: { id: "poll_987", question: "Poll question?" },
            },
          }),
        };
      }
      return defaultMockImplementation()(url);
    });

    const sendRes = await sendTelegramPost(post, "test_bot_token:ABC");
    expect(sendRes.success).toBe(true);
    expect(sendRes.messageId).toBe(77123);

    telegramPostsStore.markPublished(post.id, {
      messageId: sendRes.messageId,
      botToken: "test_bot_token:ABC",
    });

    const stored = telegramPostsStore.getPostById(post.id);
    expect(stored?.status).toBe("published");
    expect(stored?.telegram_message_id).toBe(77123);
    expect(stored?.published_at).not.toBeNull();
  });

  // Test 12: Timezone conversion is correct
  it("12. Timezone conversion is correct and uses UTC epoch comparisons without double-offset", () => {
    // Current UTC time
    const now = new Date("2026-10-13T12:00:00Z");

    // Post scheduled at 15:00 East Africa Time (EAT = UTC+3) = 12:00 UTC
    const eatScheduledIso = "2026-10-13T12:00:00.000Z";

    const post = telegramPostsStore.createPost({
      title: "EAT Post",
      message: "East Africa Time test",
      chat_id: "-1001",
      post_type: "message",
      scheduled_at: eatScheduledIso,
      timezone: "Africa/Addis_Ababa",
      status: "scheduled",
    });

    // At 11:59:59 UTC, post should NOT be due
    const beforeNow = new Date("2026-10-13T11:59:59Z");
    expect(telegramPostsStore.claimDuePosts(beforeNow)).toHaveLength(0);

    // At 12:00:00 UTC, post IS due
    const exactNow = new Date("2026-10-13T12:00:00Z");
    const claimed = telegramPostsStore.claimDuePosts(exactNow);
    expect(claimed).toHaveLength(1);
    expect(claimed[0].id).toBe(post.id);
  });

  // Test 13: Existing manual publishing and other Telegram features continue to work
  it("13. Existing manual publishing and department quiz records continue to work", async () => {
    const post = telegramPostsStore.createPost({
      title: "Manual Immediate Post",
      message: "Send Now clicked by Admin",
      chat_id: "-100222",
      post_type: "message",
      scheduled_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // Tomorrow
      timezone: "Africa/Addis_Ababa",
      status: "draft",
    });

    fetchMock.mockImplementation(async (url: string) => {
      if (url.includes("api.telegram.org")) {
        return {
          ok: true,
          status: 200,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({
            ok: true,
            result: { message_id: 99001 },
          }),
        };
      }
      return defaultMockImplementation()(url);
    });

    // Publish immediately via sendTelegramPost
    const res = await sendTelegramPost(post, "test_token:XYZ");
    expect(res.success).toBe(true);

    telegramPostsStore.markPublished(post.id, {
      messageId: res.messageId,
      botToken: "test_token:XYZ",
    });

    const stored = telegramPostsStore.getPostById(post.id);
    expect(stored?.status).toBe("published");
    expect(stored?.telegram_message_id).toBe(99001);

    // Also verify hasDepartmentQuizSentToday tracks department dispatches
    expect(telegramPostsStore.hasDepartmentQuizSentToday("dept_123")).toBe(false);
    telegramPostsStore.recordDepartmentQuizSent("dept_123");
    expect(telegramPostsStore.hasDepartmentQuizSentToday("dept_123")).toBe(true);
  });
});
