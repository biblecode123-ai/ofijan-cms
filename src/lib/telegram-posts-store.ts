import fs from "fs";
import path from "path";

/**
 * Telegram Scheduled Posts Data Store & State Machine
 *
 * Manages scheduled, processing, published, failed, and canceled Telegram posts.
 * Provides atomic claim/locking mechanisms to prevent duplicate delivery across
 * concurrent scheduler invocations or background workers.
 */

export type TelegramPostStatus =
  | "draft"
  | "scheduled"
  | "processing"
  | "published"
  | "failed"
  | "canceled";

export type TelegramPostType = "message" | "quiz" | "announcement";

export interface TelegramPost {
  id: number;
  title: string;
  message: string;
  chat_id: string | number;
  department_id?: number | string | null;
  department_name?: string | null;
  post_type: TelegramPostType;
  poll_options?: string[] | null;
  correct_option_id?: number | null;
  status: TelegramPostStatus;
  scheduled_at: string; // ISO 8601 string
  timezone: string; // Default: Africa/Addis_Ababa
  sent_at?: string | null;
  published_at?: string | null;
  telegram_message_id?: number | string | null;
  last_error?: string | null;
  error_message?: string | null;
  retry_count: number;
  max_retries: number;
  next_retry_at?: string | null;
  metadata?: Record<string, any> | null;
  created_at: string;
  updated_at: string;
}

const MAX_STORED_POSTS = 1000;
const STUCK_PROCESSING_MS = 10 * 60 * 1000;

function isTestEnv(): boolean {
  return process.env.NODE_ENV === "test" || !!process.env.VITEST;
}

/**
 * Posts are saved to a JSON file (TELEGRAM_DATA_DIR or the app folder) so that
 * scheduled posts survive restarts and are visible to every server process.
 * Previously they lived only in memory: a restart silently dropped every
 * scheduled post, and fake demo posts were re-created on each start.
 */
class TelegramPostsStore {
  private posts: Map<number, TelegramPost> = new Map();
  private nextId = 1;
  // In-memory set of post IDs actively being dispatched in the current process
  private activeLocks: Set<number> = new Set();
  private departmentSentToday: Set<string> = new Set();

  constructor() {
    this.sync();
  }

  private get filePath(): string {
    return path.join(process.env.TELEGRAM_DATA_DIR || process.cwd(), ".telegram-posts-cache.json");
  }

  /** Load the latest saved posts (another process may have changed them). */
  private sync(): void {
    if (isTestEnv()) return;
    try {
      if (!fs.existsSync(this.filePath)) return;
      const parsed = JSON.parse(fs.readFileSync(this.filePath, "utf-8"));
      if (parsed && Array.isArray(parsed.posts)) {
        this.posts = new Map(parsed.posts.map((p: TelegramPost) => [Number(p.id), p]));
        this.nextId = Math.max(Number(parsed.nextId) || 1, ...parsed.posts.map((p: TelegramPost) => Number(p.id) + 1), 1);
      }
    } catch (e: any) {
      console.warn("[TelegramPostsStore] could not read posts file:", e?.message);
    }
  }

  private commit(): void {
    if (isTestEnv()) return;
    try {
      if (this.posts.size > MAX_STORED_POSTS) {
        // Drop the oldest finished posts first; never drop pending ones.
        const finished = Array.from(this.posts.values())
          .filter((p) => p.status === "published" || p.status === "failed" || p.status === "canceled")
          .sort((a, b) => new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime());
        for (const p of finished) {
          if (this.posts.size <= MAX_STORED_POSTS) break;
          this.posts.delete(p.id);
        }
      }
      const tmp = `${this.filePath}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify({ nextId: this.nextId, posts: Array.from(this.posts.values()) }), "utf-8");
      fs.renameSync(tmp, this.filePath);
    } catch (e: any) {
      console.error("[TelegramPostsStore] could not save posts file:", e?.message);
    }
  }

  private seedDefaultPosts() {
    // Seed sample posts for initial admin view
    const initialPosts: Partial<TelegramPost>[] = [
      {
        title: "Daily Engineering Quiz Broadcast #101",
        message: "What is the primary factor in determining concrete compressive strength?",
        chat_id: "-1001234567890",
        department_id: 101,
        department_name: "Civil Engineering",
        post_type: "quiz",
        poll_options: ["Water-cement ratio", "Aggregate color", "Formwork material", "Ambient humidity"],
        correct_option_id: 0,
        status: "published",
        scheduled_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        sent_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        telegram_message_id: 42100,
        timezone: "Africa/Addis_Ababa",
        retry_count: 0,
        max_retries: 3,
      },
      {
        title: "Medicine & Health Exit Exam Reminder",
        message: "Attention all final-year Medical students: Mock Exit Exam starts this Friday at 09:00 AM.",
        chat_id: "-1009876543210",
        department_id: 102,
        department_name: "Medicine & Health",
        post_type: "announcement",
        status: "scheduled",
        scheduled_at: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
        timezone: "Africa/Addis_Ababa",
        retry_count: 0,
        max_retries: 3,
      },
      {
        title: "Accounting Daily Practice Q42",
        message: "Which financial statement reports a company's financial position at a specific point in time?",
        chat_id: "-1001111111111",
        department_id: 10,
        department_name: "Accounting",
        post_type: "quiz",
        poll_options: ["Balance Sheet", "Income Statement", "Cash Flow Statement", "Retained Earnings"],
        correct_option_id: 0,
        status: "failed",
        scheduled_at: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
        last_error: "Chat not found: Verify bot is member and admin of -1001111111111",
        timezone: "Africa/Addis_Ababa",
        retry_count: 3,
        max_retries: 3,
      },
    ];

    for (const p of initialPosts) {
      this.createPost(p);
    }
  }

  public getAllPosts(filter?: {
    status?: TelegramPostStatus;
    department_id?: string | number;
  }): TelegramPost[] {
    this.sync();
    let list = Array.from(this.posts.values());

    if (filter?.status) {
      list = list.filter((p) => p.status === filter.status);
    }
    if (filter?.department_id) {
      list = list.filter((p) => String(p.department_id) === String(filter.department_id));
    }

    // Sort by scheduled_at ascending, then created_at desc
    return list.sort((a, b) => {
      const timeA = new Date(a.scheduled_at || a.created_at).getTime();
      const timeB = new Date(b.scheduled_at || b.created_at).getTime();
      return timeB - timeA;
    });
  }

  public getPostById(id: number): TelegramPost | undefined {
    this.sync();
    return this.posts.get(Number(id));
  }

  public createPost(data: Partial<TelegramPost>): TelegramPost {
    this.sync();
    const id = this.nextId++;
    const now = new Date().toISOString();
    const scheduledAt = data.scheduled_at || now;

    const post: TelegramPost = {
      id,
      title: (data.title || `Post #${id}`).trim(),
      message: (data.message || "").trim(),
      chat_id: data.chat_id || "",
      department_id: data.department_id ?? null,
      department_name: data.department_name ?? null,
      post_type: data.post_type || "message",
      poll_options: Array.isArray(data.poll_options) ? data.poll_options : null,
      correct_option_id:
        typeof data.correct_option_id === "number" ? data.correct_option_id : null,
      status: (data.status as TelegramPostStatus) || "scheduled",
      scheduled_at: scheduledAt,
      timezone: data.timezone || "Africa/Addis_Ababa",
      sent_at: data.sent_at || data.published_at || null,
      published_at: data.published_at || data.sent_at || null,
      telegram_message_id: data.telegram_message_id || null,
      last_error: data.last_error || data.error_message || null,
      error_message: data.error_message || data.last_error || null,
      retry_count: data.retry_count ?? 0,
      max_retries: data.max_retries ?? 3,
      next_retry_at: data.next_retry_at || null,
      metadata: data.metadata || null,
      created_at: data.created_at || now,
      updated_at: now,
    };

    this.posts.set(id, post);
    this.commit();
    return post;
  }

  public updatePost(id: number, data: Partial<TelegramPost>): TelegramPost | null {
    this.sync();
    const existing = this.posts.get(Number(id));
    if (!existing) return null;

    const updated: TelegramPost = {
      ...existing,
      ...data,
      id: existing.id, // Immutable ID
      updated_at: new Date().toISOString(),
    };

    // If changing scheduled_at on a failed or canceled post, set back to scheduled
    if (
      data.scheduled_at &&
      data.scheduled_at !== existing.scheduled_at &&
      (existing.status === "failed" || existing.status === "canceled")
    ) {
      updated.status = "scheduled";
      updated.last_error = null;
      updated.retry_count = 0;
    }

    this.posts.set(existing.id, updated);
    this.commit();
    return updated;
  }

  public deletePost(id: number): boolean {
    this.sync();
    const numId = Number(id);
    this.activeLocks.delete(numId);
    const deleted = this.posts.delete(numId);
    this.commit();
    return deleted;
  }

  public cancelPost(id: number): TelegramPost | null {
    this.sync();
    const post = this.posts.get(Number(id));
    if (!post) return null;
    if (post.status === "published") {
      throw new Error("Cannot cancel a post that has already been published");
    }

    post.status = "canceled";
    post.updated_at = new Date().toISOString();
    this.activeLocks.delete(post.id);
    this.posts.set(post.id, post);
    this.commit();
    return post;
  }

  public retryPost(id: number): TelegramPost | null {
    this.sync();
    const post = this.posts.get(Number(id));
    if (!post) return null;
    if (post.status === "published") {
      throw new Error("Post is already published to Telegram");
    }

    post.status = "scheduled";
    post.scheduled_at = new Date().toISOString(); // Reset scheduled time to now so it is due immediately
    post.last_error = null;
    post.retry_count = 0;
    post.updated_at = new Date().toISOString();
    this.activeLocks.delete(post.id);
    this.posts.set(post.id, post);
    this.commit();
    return post;
  }

  /**
   * Atomically claims all posts that are due for publication.
   *
   * Eligibility Criteria:
   * 1. Status is 'scheduled'
   * 2. scheduled_at is less than or equal to currentTime
   * 3. Post is not already locked/processing by another worker
   *
   * Transitions claimed posts to 'processing' to guarantee single-execution.
   */
  public claimDuePosts(currentTime: Date = new Date()): TelegramPost[] {
    this.sync();
    const currentMs = currentTime.getTime();
    const claimed: TelegramPost[] = [];

    // Recover posts left in "processing" by a crashed run.
    for (const post of this.posts.values()) {
      if (
        post.status === "processing" &&
        !this.activeLocks.has(post.id) &&
        Date.now() - new Date(post.updated_at).getTime() > STUCK_PROCESSING_MS
      ) {
        post.status = "scheduled";
      }
    }

    for (const post of this.posts.values()) {
      if (post.status !== "scheduled") {
        continue;
      }

      if (this.activeLocks.has(post.id)) {
        continue;
      }

      const scheduledMs = new Date(post.scheduled_at).getTime();
      if (isNaN(scheduledMs)) {
        continue;
      }

      // Check if due (current time >= scheduled time)
      if (currentMs >= scheduledMs) {
        // Atomic claim
        this.activeLocks.add(post.id);
        post.status = "processing";
        post.updated_at = new Date().toISOString();
        this.posts.set(post.id, post);
        claimed.push({ ...post });
      }
    }

    if (claimed.length > 0) this.commit();
    return claimed;
  }

  /**
   * Release active lock and record successful publication.
   */
  public markPublished(id: number | string, telegramMessageId?: any): TelegramPost | null {
    this.sync();
    const numId = Number(id);
    this.activeLocks.delete(numId);
    const post = this.posts.get(numId);
    if (!post) return null;

    const msgId = typeof telegramMessageId === "object" && telegramMessageId !== null
      ? (telegramMessageId.messageId ?? telegramMessageId.telegram_message_id ?? null)
      : telegramMessageId;

    const now = new Date().toISOString();
    post.status = "published";
    post.sent_at = now;
    post.published_at = now;
    post.telegram_message_id = msgId;
    post.last_error = null;
    post.error_message = null;
    post.updated_at = now;
    this.posts.set(numId, post);
    this.commit();
    return post;
  }

  /**
   * Release active lock and record failure or retry backoff.
   */
  public markFailed(
    id: number | string,
    errorMessage: string,
    isPermanent: boolean = false
  ): TelegramPost | null {
    this.sync();
    const numId = Number(id);
    this.activeLocks.delete(numId);
    const post = this.posts.get(numId);
    if (!post) return null;

    post.retry_count += 1;
    post.last_error = errorMessage;
    post.error_message = errorMessage;
    post.updated_at = new Date().toISOString();

    if (isPermanent || post.retry_count >= post.max_retries) {
      post.status = "failed";
      post.next_retry_at = null;
    } else {
      // Temporary recoverable failure: reschedule with exponential backoff (2 min, 5 min, etc.)
      const backoffMinutes = post.retry_count * 2;
      const nextTime = new Date(Date.now() + backoffMinutes * 60 * 1000).toISOString();
      post.scheduled_at = nextTime;
      post.next_retry_at = nextTime;
      post.status = "scheduled";
    }

    this.posts.set(numId, post);
    this.commit();
    return post;
  }

  public releaseLock(id: number | string) {
    this.activeLocks.delete(Number(id));
  }

  public recordDepartmentQuizSent(deptId: string | number) {
    this.departmentSentToday.add(String(deptId));
  }

  public hasDepartmentQuizSentToday(deptId: string | number): boolean {
    return this.departmentSentToday.has(String(deptId));
  }

  public resetAll() {
    this.posts.clear();
    this.activeLocks.clear();
    this.departmentSentToday.clear();
    this.nextId = 1;
    this.seedDefaultPosts();
  }

  public clearAll() {
    this.posts.clear();
    this.activeLocks.clear();
    this.departmentSentToday.clear();
    this.nextId = 1;
  }

  public clearAllPosts() {
    this.clearAll();
  }
}

// Global singleton
export const telegramPostsStore = new TelegramPostsStore();

/**
 * Determines whether a Telegram API error description constitutes a permanent failure
 * that should NOT be retried automatically.
 */
export function isPermanentTelegramError(rawError: string = ""): boolean {
  const err = (rawError || "").toLowerCase();
  return (
    err.includes("chat not found") ||
    err.includes("bot was kicked") ||
    err.includes("bot was blocked") ||
    err.includes("not enough rights") ||
    err.includes("have no rights to send") ||
    err.includes("user is deactivated") ||
    err.includes("wrong type of chat") ||
    err.includes("chat_id is empty") ||
    err.includes("poll options must be between 2 and 10") ||
    err.includes("message is too long") ||
    err.includes("invalid token") ||
    err.includes("unauthorized")
  );
}
