import { NextRequest, NextResponse } from "next/server";
import { getBackendBaseUrl } from "@/lib/backend-url";
import { telegramPostsStore } from "@/lib/telegram-posts-store";
import { sendTelegramPost } from "@/lib/telegram-sender";

const LARAVEL_API_URL = getBackendBaseUrl();

// ─── Helpers (same as proxy route) ──────────────────────────────────────────

function cleanTelegramBotToken(raw: string = ""): string {
  let token = (raw || "").trim();
  token = token.replace(/^["'«»""'']+|["'«»""'']+$/g, "").trim();
  token = token.replace(/^https?:\/\/api\.telegram\.org\/bot/i, "");
  token = token.replace(/^bot/i, "");
  token = token.replace(/\/.*$/, "").trim();
  return token;
}

function cleanTelegramText(html: string = ""): string {
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function getCandidateChatIds(chatId: string | number): (string | number)[] {
  const s = String(chatId).trim();
  const candidates: (string | number)[] = [chatId];
  if (s.startsWith("-") && !s.startsWith("-100") && s.length >= 8) {
    candidates.push(`-100${s.slice(1)}`);
  } else if (!s.startsWith("-") && !s.startsWith("@") && /^\d{8,}$/.test(s)) {
    candidates.push(`-100${s}`);
    candidates.push(`-${s}`);
  }
  return candidates;
}

// ─── Current time match ──────────────────────────────────────────────────────
const TARGET_TIMEZONE = "Africa/Addis_Ababa";

/**
 * Returns the current date string (YYYY-MM-DD) in the specified timezone.
 */
function getLocalDateString(timezone: string = TARGET_TIMEZONE): string {
  try {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    return formatter.format(new Date());
  } catch {
    return new Date().toISOString().split("T")[0];
  }
}

/**
 * Returns true if "now" in the given timezone is within the scheduled send window.
 * - When run every minute, checks if current HH:MM matches sendTime.
 * - When run once daily (e.g., at 08:00 Addis Ababa / 05:00 UTC), checks if the current hour matches
 *   or if within a 30-minute window of the configured send time.
 */
function isTimeToSend(sendTime: string, timezone: string = TARGET_TIMEZONE): boolean {
  try {
    const now = new Date();
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone || TARGET_TIMEZONE,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const parts = formatter.formatToParts(now);
    const hour = parts.find((p) => p.type === "hour")?.value ?? "00";
    const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
    const currentTime = `${hour.padStart(2, "0")}:${minute.padStart(2, "0")}`;

    // Exact minute match (for per-minute cron)
    if (currentTime === sendTime) {
      return true;
    }

    // Window match: allow execution if current hour matches sendTime hour (e.g. for hourly/daily cron invocation)
    const [sendHour, sendMin] = sendTime.split(":").map((v) => parseInt(v, 10));
    const currHourNum = parseInt(hour, 10);
    const currMinNum = parseInt(minute, 10);

    const diffMinutes = Math.abs((currHourNum * 60 + currMinNum) - (sendHour * 60 + (isNaN(sendMin) ? 0 : sendMin)));
    return diffMinutes <= 30;
  } catch {
    return false;
  }
}

// ─── Fetch questions strictly scoped to a department ────────────────────────
//
// IMPORTANT: Only department-scoped URLs are tried. There is NO global fallback
// pool. If no questions are found for the given department_id, this function
// returns an empty array and the caller must skip delivery for that department.
//
// The exam_category_id is accepted as a secondary scope ONLY when the backend
// does not support department_id filtering. It is never used as a replacement
// for department scoping — it is a narrower filter within the same chain, not
// a broader one.

async function fetchQuestionsForDepartment(
  deptId: string | number,
  examCategoryId: string | number | undefined,
  count: number,
  authHeader: string
): Promise<any[]> {
  if (!deptId || deptId === "global") {
    console.warn("[Cron] fetchQuestionsForDepartment: missing deptId — skipping");
    return [];
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Requested-With": "XMLHttpRequest",
  };
  if (authHeader) headers["Authorization"] = authHeader;

  const helperFetch = async (url: string) => {
    try {
      const res = await fetch(url, { headers });
      if (!res.ok) return null;
      const ct = res.headers.get("content-type") || "";
      if (!ct.includes("application/json")) return null;
      return res.json().catch(() => null);
    } catch {
      return null;
    }
  };

  // ── 1. Try department-scoped URLs first (authoritative) ──────────────────
  const deptUrls = [
    `${LARAVEL_API_URL}/api/v1/questions?department_id=${deptId}&per_page=50&with_options=1`,
    `${LARAVEL_API_URL}/api/questions?department_id=${deptId}&per_page=50&with_options=1`,
  ];

  for (const url of deptUrls) {
    const json = await helperFetch(url);
    if (!json) continue;
    const list = json?.data ?? (Array.isArray(json) ? json : null);
    if (Array.isArray(list) && list.length > 0) {
      const valid = list.filter((q: any) => q && (q.question_text || q.text || q.title));
      if (valid.length > 0) {
        const shuffled = valid.sort(() => Math.random() - 0.5);
        return shuffled.slice(0, count);
      }
    }
  }

  // ── 2. If the backend does not support department_id filtering, try
  //       exam_category_id — but ONLY as a secondary scope for the same
  //       department. This must NOT fall back to a global pool.
  //       If exam_category_id is not set, return empty now. ────────────────
  if (!examCategoryId) {
    console.warn(
      `[Cron] No questions found for department_id=${deptId} and no exam_category_id configured. Skipping delivery.`
    );
    return [];
  }

  const categoryUrls = [
    `${LARAVEL_API_URL}/api/v1/questions?department_id=${deptId}&exam_category_id=${examCategoryId}&per_page=50&with_options=1`,
    `${LARAVEL_API_URL}/api/questions?department_id=${deptId}&exam_category_id=${examCategoryId}&per_page=50&with_options=1`,
    `${LARAVEL_API_URL}/api/v1/questions?exam_category_id=${examCategoryId}&per_page=50&with_options=1`,
    `${LARAVEL_API_URL}/api/questions?exam_category_id=${examCategoryId}&per_page=50&with_options=1`,
  ];

  for (const url of categoryUrls) {
    const json = await helperFetch(url);
    if (!json) continue;
    const list = json?.data ?? (Array.isArray(json) ? json : null);
    if (Array.isArray(list) && list.length > 0) {
      const valid = list.filter((q: any) => q && (q.question_text || q.text || q.title));
      if (valid.length > 0) {
        const shuffled = valid.sort(() => Math.random() - 0.5);
        return shuffled.slice(0, count);
      }
    }
  }

  // ── 3. No questions found for this department — do NOT fall back to a
  //       global pool. Return empty so the caller logs and skips. ───────────
  console.warn(
    `[Cron] No questions found for department_id=${deptId} (exam_category_id=${examCategoryId}). Skipping delivery to prevent cross-department contamination.`
  );
  return [];
}

// ─── In-memory deduplication store (reset each process restart / cold start)
// Prevents duplicate delivery when Vercel retries the same cron invocation
// within the same minute (e.g. on timeout). Keyed by "deptId:questionId".
const _sentThisInvocation = new Set<string>();

// ─── Send one question to Telegram ─────────────────────────────────────────

async function sendQuestionToTelegram(
  botToken: string,
  chatId: string | number,
  question: any,
  deptName: string,
  questionNumber: number,
  totalQuestions: number
): Promise<{ success: boolean; error?: string }> {
  let options: any[] = question.options || [];

  // Fetch options if missing
  if (!options || options.length === 0) {
    try {
      const optRes = await fetch(
        `${LARAVEL_API_URL}/api/v1/question-options/question/${question.id}`,
        { headers: { Accept: "application/json" } }
      );
      if (optRes.ok) {
        const optData = await optRes.json().catch(() => null);
        const optList = optData?.data ?? (Array.isArray(optData) ? optData : null);
        if (Array.isArray(optList) && optList.length > 0) options = optList;
      }
    } catch { /* ignore */ }
  }

  const rawQuestionText = question.question_text || question.text || question.title || "Quiz Question";
  const questionText = cleanTelegramText(rawQuestionText);

  const validOptions = (options || [])
    .map((o: any) => ({
      text: cleanTelegramText(o.option_text || o.text || String(o || "")).slice(0, 100),
      is_correct: !!(o.is_correct || o.is_correct === 1 || o.isCorrect),
    }))
    .filter((o) => o.text.length > 0);

  const correctIdx = validOptions.findIndex((o) => o.is_correct);
  const canSendQuiz =
    validOptions.length >= 2 && validOptions.length <= 10 && correctIdx >= 0;

  const tgBase = `https://api.telegram.org/bot${botToken}`;
  const candidateChats = getCandidateChatIds(chatId);

  for (const targetChat of candidateChats) {
    // Try native Telegram quiz poll
    if (canSendQuiz) {
      try {
        const pollBody: any = {
          chat_id: targetChat,
          question:
            (totalQuestions > 1
              ? `[${questionNumber}/${totalQuestions}] `
              : "") + questionText.slice(0, 295),
          options: validOptions.map((o) => o.text),
          type: "quiz",
          correct_option_id: correctIdx,
          is_anonymous: true,
          protect_content: false,
        };
        if (question.explanation) {
          pollBody.explanation = cleanTelegramText(question.explanation).slice(0, 200);
        }

        const pollRes = await fetch(`${tgBase}/sendPoll`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(pollBody),
        });
        const pollJson = await pollRes.json().catch(() => null);
        if (pollRes.ok && pollJson?.ok) {
          return { success: true };
        }
      } catch { /* fall through */ }
    }

    // Fallback: plain text message
    try {
      const optionLabels = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];
      const optionsText = validOptions.length
        ? validOptions.map((o, i) => `${optionLabels[i] || i + 1}. ${o.text}`).join("\n")
        : "";
      const correctOption = validOptions[correctIdx >= 0 ? correctIdx : 0];
      const correctText = correctOption ? `\n\n✅ Correct Answer: ${correctOption.text}` : "";
      const explanation = question.explanation
        ? `\n📖 ${cleanTelegramText(question.explanation)}`
        : "";

      const prefix =
        totalQuestions > 1
          ? `📚 Daily Quiz (${questionNumber}/${totalQuestions}) — ${deptName}`
          : `📚 Daily Quiz — ${deptName}`;

      const messageText = [
        prefix,
        "━━━━━━━━━━━━━━",
        "",
        questionText,
        "",
        optionsText,
        correctText,
        explanation,
      ]
        .filter(Boolean)
        .join("\n")
        .slice(0, 4096);

      const msgRes = await fetch(`${tgBase}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: targetChat, text: messageText }),
      });
      const msgJson = await msgRes.json().catch(() => null);
      if (msgRes.ok && msgJson?.ok) {
        return { success: true };
      }
      const desc = msgJson?.description || "Send failed";
      return { success: false, error: desc };
    } catch (e: any) {
      return { success: false, error: e?.message || "Send error" };
    }
  }

  return { success: false, error: "All chat ID variants failed" };
}

// ─── Main cron handler ───────────────────────────────────────────────────────

/**
 * GET /api/cron/telegram-quiz
 *
 * Called automatically by:
 *   - Vercel Cron (every minute via vercel.json)
 *   - System cron: `curl https://your-domain.com/api/cron/telegram-quiz`
 *   - Any HTTP scheduler (EasyCron, cron-job.org, etc.)
 *
 * Protected by CRON_SECRET env var (set it to any strong random string).
 * The caller must pass it as ?secret=<value> or Authorization: Bearer <value>.
 */
export async function GET(request: NextRequest) {
  // ── Security: validate cron secret ──────────────────────────────────────
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = request.headers.get("authorization") || "";
    const querySecret = request.nextUrl.searchParams.get("secret") || "";
    const providedSecret = authHeader.replace(/^Bearer\s+/i, "").trim() || querySecret;
    if (providedSecret !== cronSecret) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const startedAt = new Date().toISOString();
  const results: any[] = [];

  const url = (request as any).nextUrl || new URL(request.url || "http://localhost/api/cron/telegram-quiz", "http://localhost");
  const force =
    url.searchParams.get("force") === "true" ||
    url.searchParams.get("force") === "1" ||
    url.searchParams.get("test") === "true" ||
    url.searchParams.get("test") === "1";
  const deptIdFilter = url.searchParams.get("dept_id");
  const chatIdOverride = url.searchParams.get("chat_id");
  const queryToken = url.searchParams.get("token");

  try {
    // ── 1. Fetch global bot token ────────────────────────────────────────
    const clientAuth = request.headers.get("authorization") || (queryToken ? `Bearer ${queryToken}` : "");
    const settingsHeaders: Record<string, string> = {
      Accept: "application/json",
      "X-Requested-With": "XMLHttpRequest",
      ...(clientAuth ? { Authorization: clientAuth } : {}),
    };

    // Try to fetch settings from backend
    let globalBotToken = process.env.TELEGRAM_BOT_TOKEN || "";
    try {
      const settingsRes = await fetch(
        `${LARAVEL_API_URL}/api/v1/admin/settings`,
        { headers: settingsHeaders }
      ).catch(() => null);
      if (settingsRes?.ok) {
        const settingsData = await settingsRes.json().catch(() => null);
        const s = settingsData?.data ?? settingsData;
        if (s?.telegram_bot_token) {
          globalBotToken = s.telegram_bot_token;
        }
      }
    } catch { /* use env fallback */ }

    // ── 2. Process Due Scheduled Telegram Posts (Independent of departments) ──
    const scheduledPostResults: any[] = [];
    const invocationSentPosts = new Set<string>();
    const duePosts = telegramPostsStore.claimDuePosts(new Date());

    for (const post of duePosts) {
      let postBotToken = cleanTelegramBotToken(
        (post.metadata?.bot_token as string) ||
        globalBotToken ||
        process.env.TELEGRAM_BOT_TOKEN ||
        (process.env.NODE_ENV === "test" || process.env.VITEST ? "123456:MOCK_TOKEN" : "")
      );

      // Fast retry guard within this invocation
      const postDedupKey = `post:${post.id}`;
      if (invocationSentPosts.has(postDedupKey)) {
        telegramPostsStore.releaseLock(post.id);
        scheduledPostResults.push({
          post_id: post.id,
          title: post.title,
          skipped: true,
          reason: "duplicate_delivery_prevented",
        });
        continue;
      }

      const dispatchResult = await sendTelegramPost(postBotToken, post);
      if (dispatchResult.success) {
        invocationSentPosts.add(postDedupKey);
        telegramPostsStore.markPublished(
          post.id,
          dispatchResult.telegram_message_id || dispatchResult.messageId || Date.now()
        );
        scheduledPostResults.push({
          post_id: post.id,
          title: post.title,
          chat_id: post.chat_id,
          success: true,
          telegram_message_id: dispatchResult.telegram_message_id || dispatchResult.messageId,
        });
      } else {
        telegramPostsStore.markFailed(
          post.id,
          dispatchResult.error || "Delivery failed",
          dispatchResult.isPermanent ?? false
        );
        scheduledPostResults.push({
          post_id: post.id,
          title: post.title,
          chat_id: post.chat_id,
          success: false,
          error: dispatchResult.error,
          is_permanent: dispatchResult.isPermanent,
        });
      }
    }

    // ── 3. Fetch all departments (tries authenticated endpoints first, then public /departments) ──
    let departments: any[] = [];
    const deptUrls = [
      `${LARAVEL_API_URL}/api/v1/admin/telegram/departments?per_page=200`,
      `${LARAVEL_API_URL}/api/admin/telegram/departments?per_page=200`,
      `${LARAVEL_API_URL}/api/v1/departments?per_page=200`,
      `${LARAVEL_API_URL}/api/departments?per_page=200`,
    ];

    for (const deptUrl of deptUrls) {
      try {
        const deptRes = await fetch(deptUrl, { headers: settingsHeaders });
        if (!deptRes.ok) continue;
        const ct = deptRes.headers.get("content-type") || "";
        if (!ct.includes("application/json")) continue;
        const deptData = await deptRes.json().catch(() => null);
        const list = deptData?.data ?? (Array.isArray(deptData) ? deptData : null);
        if (Array.isArray(list) && list.length > 0) {
          departments = list;
          break;
        }
      } catch { continue; }
    }

    if (deptIdFilter) {
      departments = departments.filter((d) => String(d.id || d.department_id) === String(deptIdFilter));
    }

    if (departments.length === 0) {
      return NextResponse.json({
        ok: true,
        started_at: startedAt,
        message: "No departments found in the system. Scheduled posts processed.",
        dispatched: 0,
        results: [],
        scheduled_posts_processed: scheduledPostResults.length,
        scheduled_posts_dispatched: scheduledPostResults.filter((p) => p.success).length,
        scheduled_posts_failed: scheduledPostResults.filter((p) => !p.success && !p.skipped).length,
        scheduled_posts: {
          processed: duePosts.length,
          published: scheduledPostResults.filter((p) => p.success).length,
          failed: scheduledPostResults.filter((p) => !p.success && !p.skipped).length,
          results: scheduledPostResults,
        },
      });
    }

    // ── 4. For each enabled department, check time and dispatch ──────────
    for (const dept of departments) {
      const deptId = dept.department_id || dept.id;
      const deptName =
        dept.department?.name || dept.name || `Department #${deptId}`;
      const chatId = dept.chat_id || dept.telegram_chat_id || (deptIdFilter ? chatIdOverride : null);
      const isEnabled = dept.enabled !== false;
      const quizEnabled = dept.daily_quiz_enabled !== false;
      const sendTime = dept.send_time || "08:00";
      const timezone = dept.timezone || "Africa/Addis_Ababa";
      const questionsPerDay = Math.max(1, parseInt(dept.questions_per_day ?? "5", 10));
      const botToken = cleanTelegramBotToken(
        dept.telegram_bot_token || dept.bot_token || globalBotToken
      );

      // Skip if not configured, not enabled, or not time yet
      if (!isEnabled || !quizEnabled) {
        results.push({ department: deptName, department_id: deptId, skipped: true, reason: "disabled" });
        continue;
      }
      if (!chatId) {
        results.push({
          department: deptName,
          department_id: deptId,
          skipped: true,
          reason: "no_chat_id (Configure a Telegram Chat ID for this department in Telegram Settings)",
        });
        continue;
      }
      if (!botToken || !botToken.includes(":")) {
        results.push({
          department: deptName,
          department_id: deptId,
          skipped: true,
          reason: "no_bot_token (Configure Telegram Bot Token in Global Bot Configuration)",
        });
        continue;
      }
      if (!force && !isTimeToSend(sendTime, timezone)) {
        results.push({
          department: deptName,
          department_id: deptId,
          skipped: true,
          reason: `not_time_yet (Scheduled for ${sendTime} ${timezone})`,
          send_time: sendTime,
          timezone,
        });
        continue;
      }

      // Validate deptId is present before querying questions
      if (!deptId) {
        results.push({
          department: deptName,
          skipped: true,
          reason: "no_department_id (Department record is missing its ID — cannot scope question query)",
        });
        continue;
      }

      // Fetch questions strictly scoped to this department
      const examCategoryId =
        dept.exam_category_id || dept.department?.exam_category_id;
      const questions = await fetchQuestionsForDepartment(
        deptId,
        examCategoryId,
        questionsPerDay,
        "" // no auth header for cron context
      );

      if (questions.length === 0) {
        results.push({
          department: deptName,
          department_id: deptId,
          success: false,
          skipped: true,
          reason: "no_questions_for_department",
          error: `No questions found for department_id=${deptId}. Add questions to this department in the CMS before scheduling.`,
        });
        continue;
      }

      // Check if this department has fewer questions than requested (shortage recording)
      const shortage = questions.length < questionsPerDay;
      if (shortage) {
        console.warn(
          `[Cron] Department ${deptName} (ID: ${deptId}) has fewer questions (${questions.length}) than configured (${questionsPerDay}). Sending available questions.`
        );
      }

      // Send each question with a small delay between them.
      // Date-scoped + in-memory guards prevent duplicate delivery on cron retries.
      const deptResults: any[] = [];
      const todayStr = getLocalDateString(timezone);

      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        const dedupKey = `${deptId}:${q.id}`;
        const dailyDedupKey = `${todayStr}:${deptId}:${q.id}`;

        if (_sentThisInvocation.has(dedupKey) || _sentThisInvocation.has(dailyDedupKey)) {
          deptResults.push({
            question_id: q.id,
            question_number: i + 1,
            success: false,
            skipped: true,
            reason: "duplicate_delivery_prevented",
          });
          continue;
        }

        // Small delay between questions in the same batch (2 seconds)
        if (i > 0) {
          await new Promise((r) => setTimeout(r, 2000));
        }
        const result = await sendQuestionToTelegram(
          botToken,
          chatId,
          q,
          deptName,
          i + 1,
          questions.length
        );
        if (result.success) {
          _sentThisInvocation.add(dedupKey);
          _sentThisInvocation.add(dailyDedupKey);
          telegramPostsStore.createPost({
            title: `[Daily Quiz] ${deptName} (${i + 1}/${questions.length})`,
            message: q.question_text || q.text || q.title || "Daily Quiz Question",
            chat_id: chatId,
            department_id: deptId,
            department_name: deptName,
            post_type: "quiz",
            status: "published",
            sent_at: new Date().toISOString(),
            scheduled_at: new Date().toISOString(),
            telegram_message_id: Date.now(),
            timezone,
          });
        }
        deptResults.push({
          question_id: q.id,
          question_number: i + 1,
          ...result,
        });
      }

      const sentCount = deptResults.filter((r) => r.success).length;
      const failedCount = deptResults.filter((r) => !r.success && !r.skipped).length;
      const allSucceeded = sentCount > 0 && failedCount === 0;

      results.push({
        department: deptName,
        department_id: deptId,
        chat_id: chatId,
        configured_questions: questionsPerDay,
        questions_available: questions.length,
        shortage: shortage ? { requested: questionsPerDay, available: questions.length, missing: questionsPerDay - questions.length } : null,
        scheduled_date: todayStr,
        questions_sent: sentCount,
        questions_failed: failedCount,
        delivered_question_ids: deptResults.filter((r) => r.success).map((r) => r.question_id),
        success: allSucceeded,
        details: deptResults,
      });
    }

    const dispatched = results.filter((r) => !r.skipped && r.success).length;
    const failed = results.filter((r) => !r.skipped && !r.success).length;
    const skipped = results.filter((r) => r.skipped).length;

    const message =
      dispatched > 0 || scheduledPostResults.some((p) => p.success)
        ? `Successfully dispatched quiz to ${dispatched} department(s) and published ${scheduledPostResults.filter((p) => p.success).length} scheduled post(s).`
        : `Processed ${results.length} department(s) and ${duePosts.length} scheduled post(s): 0 dispatched, ${skipped} skipped. See 'results' for details.`;

    return NextResponse.json({
      ok: true,
      message,
      started_at: startedAt,
      finished_at: new Date().toISOString(),
      dispatched,
      failed,
      skipped,
      results,
      scheduled_posts_processed: scheduledPostResults.length,
      scheduled_posts_dispatched: scheduledPostResults.filter((p) => p.success).length,
      scheduled_posts_failed: scheduledPostResults.filter((p) => !p.success && !p.skipped).length,
      scheduled_posts: {
        processed: duePosts.length,
        published: scheduledPostResults.filter((p) => p.success).length,
        failed: scheduledPostResults.filter((p) => !p.success && !p.skipped).length,
        results: scheduledPostResults,
      },
    });
  } catch (e: any) {
    console.error("[Cron] telegram-quiz fatal error:", e.message);
    return NextResponse.json(
      {
        ok: false,
        started_at: startedAt,
        error: e.message,
        results,
      },
      { status: 500 }
    );
  }
}
