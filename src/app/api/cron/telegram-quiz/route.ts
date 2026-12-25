import { NextRequest, NextResponse } from "next/server";
import { getBackendBaseUrl } from "@/lib/backend-url";
import { telegramPostsStore } from "@/lib/telegram-posts-store";
import {
  telegramSettingsStore,
  mergeDepartmentConfig,
  MAX_QUESTIONS_PER_DAY,
} from "@/lib/telegram-settings-store";
import { adminTokenStore } from "@/lib/admin-token-store";
import { sendTelegramPost } from "@/lib/telegram-sender";
import { fetchQuestionsForDepartment } from "@/lib/telegram-questions-service";
import {
  telegramDispatchLog,
  getScheduleStatus,
  getLocalClock,
  pickRotatingQuestions,
  MAX_ATTEMPTS_PER_DAY,
  DEFAULT_TIMEZONE,
} from "@/lib/telegram-dispatch-log";

export const dynamic = "force-dynamic";

const LARAVEL_API_URL = getBackendBaseUrl();

// Telegram limits
const POLL_QUESTION_MAX = 300;
const POLL_OPTION_MAX = 100;
const POLL_EXPLANATION_MAX = 200;
// Telegram allows ~20 messages/minute per group; 3.5s between questions stays under it.
const INTER_QUESTION_DELAY_MS = 3500;

// ─── Helpers ────────────────────────────────────────────────────────────────

function cleanTelegramBotToken(raw: string = ""): string {
  let token = (raw || "").trim();
  token = token.replace(/^["'«»""'']+|["'«»""'']+$/g, "").trim();
  token = token.replace(/^https?:\/\/api\.telegram\.org\/bot/i, "");
  token = token.replace(/^bot/i, "");
  token = token.replace(/\/.*$/, "").trim();
  return token;
}

function cleanTelegramText(html: string = ""): string {
  return String(html ?? "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function truncate(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}

/** Backend flags arrive as true/1/"1"/"true" — but "0" and "false" must stay false. */
function isTruthyFlag(v: any): boolean {
  return v === true || v === 1 || v === "1" || (typeof v === "string" && v.toLowerCase() === "true");
}

function getCandidateChatIds(chatId: string | number): (string | number)[] {
  const s = String(chatId).trim();
  const candidates: (string | number)[] = [s];
  if (s.startsWith("-") && !s.startsWith("-100") && s.length >= 8) {
    candidates.push(`-100${s.slice(1)}`);
  } else if (!s.startsWith("-") && !s.startsWith("@") && /^\d{8,}$/.test(s)) {
    candidates.push(`-100${s}`);
    candidates.push(`-${s}`);
  }
  return candidates;
}

function isTestEnv(): boolean {
  return process.env.NODE_ENV === "test" || !!process.env.VITEST;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

// ─── Send one question to Telegram ─────────────────────────────────────────

async function sendQuestionToTelegram(
  botToken: string,
  chatId: string | number,
  question: any,
  deptName: string,
  questionNumber: number,
  totalQuestions: number
): Promise<{ success: boolean; error?: string; telegram_message_id?: number | string }> {
  let options: any[] = question.options || [];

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

  const questionText = cleanTelegramText(
    question.question_text || question.text || question.title || "Quiz Question"
  );

  const validOptions = (options || [])
    .map((o: any) => ({
      text: truncate(
        cleanTelegramText(typeof o === "string" ? o : o?.option_text || o?.text || ""),
        POLL_OPTION_MAX
      ),
      is_correct: typeof o === "object" && o !== null && (isTruthyFlag(o.is_correct) || isTruthyFlag(o.isCorrect)),
    }))
    .filter((o: { text: string }) => o.text.length > 0);

  const correctIdx = validOptions.findIndex((o: { is_correct: boolean }) => o.is_correct);
  const distinctTexts = new Set(validOptions.map((o: { text: string }) => o.text)).size === validOptions.length;
  const canSendQuiz =
    validOptions.length >= 2 && validOptions.length <= 10 && correctIdx >= 0 && distinctTexts;

  const prefix = totalQuestions > 1 ? `[${questionNumber}/${totalQuestions}] ` : "";
  const pollQuestion = truncate(prefix + questionText, POLL_QUESTION_MAX);
  // A poll can only show 300 characters; long questions go out as a text message instead.
  const questionFitsPoll = (prefix + questionText).length <= POLL_QUESTION_MAX;

  const tgBase = `https://api.telegram.org/bot${botToken}`;
  let lastError = "All chat ID variants failed";

  for (const targetChat of getCandidateChatIds(chatId)) {
    if (canSendQuiz && questionFitsPoll) {
      try {
        const pollBody: any = {
          chat_id: targetChat,
          question: pollQuestion,
          options: validOptions.map((o: { text: string }) => o.text),
          type: "quiz",
          correct_option_id: correctIdx,
          is_anonymous: true,
        };
        if (question.explanation) {
          const explanation = cleanTelegramText(question.explanation);
          if (explanation) pollBody.explanation = truncate(explanation, POLL_EXPLANATION_MAX);
        }

        const pollRes = await fetch(`${tgBase}/sendPoll`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(pollBody),
        });
        const pollJson = await pollRes.json().catch(() => null);
        if (pollRes.ok && pollJson?.ok) {
          return { success: true, telegram_message_id: pollJson.result?.message_id };
        }
        lastError = pollJson?.description || `sendPoll failed (${pollRes.status})`;
        // Wrong chat ID → try the next ID variant rather than falling back to text here.
        if (/chat not found|chat_id is empty/i.test(lastError)) continue;
      } catch (e: any) {
        lastError = e?.message || "sendPoll network error";
      }
    }

    // Text message (used when a poll isn't possible, or the poll was rejected)
    try {
      const optionLabels = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];
      const optionsText = validOptions
        .map((o: { text: string }, i: number) => `${optionLabels[i] || i + 1}. ${o.text}`)
        .join("\n");
      const header =
        totalQuestions > 1
          ? `📚 Daily Quiz (${questionNumber}/${totalQuestions}) — ${deptName}`
          : `📚 Daily Quiz — ${deptName}`;
      const correctOption = correctIdx >= 0 ? validOptions[correctIdx] : null;
      // Hide the answer behind a spoiler so readers can try first.
      const answer = correctOption ? `\n\n✅ Answer: ||${correctOption.text}||` : "";
      const explanation = question.explanation
        ? `\n📖 ${cleanTelegramText(question.explanation)}`
        : "";

      const plainText = [header, "━━━━━━━━━━━━━━", "", questionText, "", optionsText]
        .filter((line) => line !== undefined)
        .join("\n");

      // Spoiler formatting needs MarkdownV2 escaping; send plain text if that fails.
      const escapeMd = (t: string) => t.replace(/([_*\[\]()~`>#+\-=|{}.!\\])/g, "\\$1");
      const mdText = truncate(
        escapeMd(plainText) +
          (correctOption ? `\n\n✅ Answer: ||${escapeMd(correctOption.text)}||` : "") +
          (explanation ? escapeMd(explanation) : ""),
        4096
      );

      let msgRes = await fetch(`${tgBase}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: targetChat, text: mdText, parse_mode: "MarkdownV2" }),
      });
      let msgJson = await msgRes.json().catch(() => null);
      if (!(msgRes.ok && msgJson?.ok) && /can't parse entities/i.test(msgJson?.description || "")) {
        msgRes = await fetch(`${tgBase}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: targetChat,
            text: truncate(plainText + answer.replace(/\|\|/g, "") + explanation, 4096),
          }),
        });
        msgJson = await msgRes.json().catch(() => null);
      }
      if (msgRes.ok && msgJson?.ok) {
        return { success: true, telegram_message_id: msgJson.result?.message_id };
      }
      lastError = msgJson?.description || `sendMessage failed (${msgRes.status})`;
    } catch (e: any) {
      lastError = e?.message || "Send error";
    }
    // try next candidate chat ID
  }

  return { success: false, error: lastError };
}

// ─── Main cron handler ───────────────────────────────────────────────────────

/**
 * GET /api/cron/telegram-quiz
 *
 * Call it every minute from a scheduler (cPanel cron, Vercel Cron, cron-job.org):
 *   curl -s -H "Authorization: Bearer $CRON_SECRET" https://cms.ofijan.com/api/cron/telegram-quiz
 *
 * Each department gets its daily batch ONCE per local day, at or after its
 * configured send time (up to 3 hours late if the server was down). The
 * delivery record is stored on disk, so restarts and repeated calls never
 * re-post. Questions rotate so the same ones aren't repeated day after day.
 *
 * Security: set CRON_SECRET. Without it, in production, only the normal
 * scheduled run is allowed — the manual options (force, dept_id, chat_id,
 * token) are refused so nobody can make the bot post on demand.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization") || "";
  const providedSecret = authHeader.replace(/^Bearer\\s+/i, "").trim();
  const isProduction = process.env.NODE_ENV === "production";

  // A production cron endpoint must never be anonymously triggerable.
  // Configure CRON_SECRET in the deployment environment and let Vercel send
  // it through the Authorization header; never accept secrets in query strings.
  if (isProduction && !cronSecret) {
    return NextResponse.json(
      { error: "Cron endpoint is not configured securely." },
      { status: 503 },
    );
  }
  if (cronSecret && providedSecret !== cronSecret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const trustedCaller = Boolean(cronSecret) || !isProduction;

  if (url.searchParams.has("secret") || url.searchParams.has("token")) {
    return NextResponse.json(
      { error: "Secrets and backend tokens must not be supplied in query parameters." },
      { status: 400 },
    );
  }

  const manualParams = ["force", "test", "dept_id", "chat_id"].filter((p) => url.searchParams.has(p));
  const force = ["true", "1"].includes(url.searchParams.get("force") || "") ||
    ["true", "1"].includes(url.searchParams.get("test") || "");
  const deptIdFilter = url.searchParams.get("dept_id");
  const chatIdOverride = url.searchParams.get("chat_id");
  // Never forward the cron caller's Authorization header (it is the CRON_SECRET,
  // not a Laravel token). Use only the server-side stored admin token.
  const backendAuth =
    (!cronSecret && authHeader && !isProduction ? authHeader : "") ||
    adminTokenStore.getAuthHeader();

  if (!telegramDispatchLog.acquireLock()) {
    return NextResponse.json({
      ok: true,
      skipped: true,
      message: "Another scheduler run is still in progress. Skipped this run.",
    });
  }

  const startedAt = new Date().toISOString();
  const results: any[] = [];

  try {
    telegramDispatchLog.reload();
    telegramSettingsStore.reload();

    const settingsHeaders: Record<string, string> = {
      Accept: "application/json",
      "X-Requested-With": "XMLHttpRequest",
      ...(backendAuth ? { Authorization: backendAuth } : {}),
    };

    // ── 1. Global bot token ───────────────────────────────────────────────
    let globalBotToken = process.env.TELEGRAM_BOT_TOKEN || telegramSettingsStore.getBotToken() || "";
    try {
      const settingsRes = await fetch(`${LARAVEL_API_URL}/api/v1/admin/settings`, { headers: settingsHeaders }).catch(() => null);
      if (settingsRes?.ok) {
        const settingsData = await settingsRes.json().catch(() => null);
        const s = settingsData?.data ?? settingsData;
        if (s?.telegram_bot_token) {
          globalBotToken = s.telegram_bot_token;
          telegramSettingsStore.setBotToken(s.telegram_bot_token);
        }
      }
    } catch { /* use fallback */ }

    // ── 2. Scheduled one-off posts ────────────────────────────────────────
    const scheduledPostResults: any[] = [];
    const duePosts = telegramPostsStore.claimDuePosts(new Date());

    for (const post of duePosts) {
      const postBotToken = cleanTelegramBotToken(
        (post.metadata?.bot_token as string) ||
          globalBotToken ||
          process.env.TELEGRAM_BOT_TOKEN ||
          (isTestEnv() ? "123456:MOCK_TOKEN" : "")
      );

      const dispatchResult = await sendTelegramPost(postBotToken, post);
      if (dispatchResult.success) {
        telegramPostsStore.markPublished(
          post.id,
          dispatchResult.telegram_message_id || dispatchResult.messageId || null
        );
        scheduledPostResults.push({
          post_id: post.id,
          title: post.title,
          chat_id: post.chat_id,
          success: true,
          telegram_message_id: dispatchResult.telegram_message_id || dispatchResult.messageId,
        });
      } else {
        telegramPostsStore.markFailed(post.id, dispatchResult.error || "Delivery failed", dispatchResult.isPermanent ?? false);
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

    const scheduledSummary = {
      scheduled_posts_processed: scheduledPostResults.length,
      scheduled_posts_dispatched: scheduledPostResults.filter((p) => p.success).length,
      scheduled_posts_failed: scheduledPostResults.filter((p) => !p.success && !p.skipped).length,
      scheduled_posts: {
        processed: duePosts.length,
        published: scheduledPostResults.filter((p) => p.success).length,
        failed: scheduledPostResults.filter((p) => !p.success && !p.skipped).length,
        results: scheduledPostResults,
      },
    };

    // ── 3. Departments (backend rows merged with settings saved in this CMS) ──
    let departments: any[] = [];
    for (const deptUrl of [
      `${LARAVEL_API_URL}/api/v1/admin/telegram/departments?per_page=500`,
      `${LARAVEL_API_URL}/api/admin/telegram/departments?per_page=500`,
    ]) {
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

    const storeDepts = isTestEnv() ? [] : telegramSettingsStore.getAllDepartments();
    if (departments.length === 0) {
      departments = storeDepts;
    } else if (!isTestEnv()) {
      departments = departments.map((d: any) =>
        mergeDepartmentConfig(d, telegramSettingsStore.getDepartment(d.id || d.department_id))
      );
      for (const s of storeDepts) {
        if (!departments.some((d: any) => String(d.id || d.department_id) === String(s.department_id))) {
          departments.push(s);
        }
      }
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
        ...scheduledSummary,
      });
    }

    // ── 4. Daily quiz per department ──────────────────────────────────────
    for (const dept of departments) {
      const deptId = dept.department_id || dept.id;
      const deptName = dept.department?.name || dept.name || `Department #${deptId}`;
      const chatId = dept.chat_id || dept.telegram_chat_id || (deptIdFilter ? chatIdOverride : null);
      const isEnabled = dept.enabled !== false && dept.enabled !== 0 && dept.enabled !== "0";
      const quizEnabled = dept.daily_quiz_enabled !== false && dept.daily_quiz_enabled !== 0 && dept.daily_quiz_enabled !== "0";
      const sendTime = dept.send_time || "08:00:00";
      const timezone = dept.timezone || DEFAULT_TIMEZONE;
      const parsedCount = parseInt(String(dept.questions_per_day ?? "5"), 10);
      const questionsPerDay = Math.min(MAX_QUESTIONS_PER_DAY, Math.max(1, Number.isFinite(parsedCount) ? parsedCount : 5));
      const botToken = cleanTelegramBotToken(dept.telegram_bot_token || dept.bot_token || globalBotToken);

      if (!isEnabled || !quizEnabled) {
        results.push({ department: deptName, department_id: deptId, skipped: true, reason: "disabled" });
        continue;
      }
      if (!deptId) {
        results.push({
          department: deptName,
          skipped: true,
          reason: "no_department_id (Department record is missing its ID — cannot scope question query)",
        });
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

      const schedule = getScheduleStatus(sendTime, timezone);
      const todayStr = force ? getLocalClock(timezone).date : schedule.localDate;
      const dayRecord = telegramDispatchLog.getDay(deptId, todayStr);

      if (!force) {
        if (!schedule.due) {
          results.push({
            department: deptName,
            department_id: deptId,
            skipped: true,
            reason:
              schedule.minutesLate < 0
                ? `not_time_yet (Scheduled for ${schedule.sendTime} ${timezone})`
                : `missed_window (Send time ${schedule.sendTime} ${timezone} passed more than 3 hours ago)`,
            send_time: schedule.sendTime,
            timezone,
          });
          continue;
        }
        if (dayRecord?.completed) {
          results.push({
            department: deptName,
            department_id: deptId,
            skipped: true,
            reason: `already_sent_today (${todayStr})`,
            scheduled_date: todayStr,
          });
          continue;
        }
        if ((dayRecord?.attempts ?? 0) >= MAX_ATTEMPTS_PER_DAY) {
          results.push({
            department: deptName,
            department_id: deptId,
            skipped: true,
            reason: `gave_up_today (${MAX_ATTEMPTS_PER_DAY} failed attempts — check chat ID and bot permissions)`,
            scheduled_date: todayStr,
          });
          continue;
        }
      }

      const alreadySentToday = telegramDispatchLog.sentOn(deptId, todayStr);
      const remaining = force ? questionsPerDay : Math.max(0, questionsPerDay - alreadySentToday.size);
      if (remaining === 0) {
        telegramDispatchLog.markCompleted(deptId, todayStr);
        results.push({ department: deptName, department_id: deptId, skipped: true, reason: `already_sent_today (${todayStr})` });
        continue;
      }

      telegramDispatchLog.recordAttempt(deptId, todayStr);

      // Fetch a larger pool, then rotate so recently sent questions are used last.
      const examCategoryId = dept.exam_category_id || dept.department?.exam_category_id;
      const pool = await fetchQuestionsForDepartment(
        deptId,
        examCategoryId,
        Math.max(remaining * 4, 20),
        backendAuth || undefined
      );
      const questions = pickRotatingQuestions(
        pool,
        remaining,
        alreadySentToday,
        telegramDispatchLog.history(deptId)
      );

      if (questions.length === 0) {
        results.push({
          department: deptName,
          department_id: deptId,
          success: false,
          skipped: true,
          reason: pool.length > 0 ? "duplicate_delivery_prevented" : "no_questions_for_department",
          error:
            pool.length > 0
              ? `All available questions for department_id=${deptId} were already sent today.`
              : `No questions found for department_id=${deptId}. Add questions to this department in the CMS before scheduling.`,
        });
        continue;
      }

      const shortage = questions.length < remaining;
      if (shortage) {
        console.warn(
          `[Cron] Department ${deptName} (ID: ${deptId}) has fewer questions (${questions.length}) than configured (${remaining}). Sending available questions.`
        );
      }

      const deptResults: any[] = [];
      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        if (i > 0 && !isTestEnv()) await sleep(INTER_QUESTION_DELAY_MS);

        const result = await sendQuestionToTelegram(botToken, chatId, q, deptName, i + 1, questions.length);
        if (result.success) {
          telegramDispatchLog.recordSent(deptId, todayStr, Number(q.id));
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
            telegram_message_id: result.telegram_message_id ?? null,
            timezone,
          });
        }
        deptResults.push({ question_id: q.id, question_number: i + 1, ...result });
      }

      const sentCount = deptResults.filter((r) => r.success).length;
      const failedCount = deptResults.filter((r) => !r.success && !r.skipped).length;
      const sentSoFar = telegramDispatchLog.sentOn(deptId, todayStr).size;
      if (sentSoFar >= questionsPerDay || (sentCount > 0 && failedCount === 0)) {
        // Done for today (also when the pool simply had fewer questions than configured).
        telegramDispatchLog.markCompleted(deptId, todayStr);
      }

      results.push({
        department: deptName,
        department_id: deptId,
        chat_id: chatId,
        configured_questions: questionsPerDay,
        questions_available: questions.length,
        shortage: shortage
          ? { requested: remaining, available: questions.length, missing: remaining - questions.length }
          : null,
        scheduled_date: todayStr,
        questions_sent: sentCount,
        questions_failed: failedCount,
        delivered_question_ids: deptResults.filter((r) => r.success).map((r) => r.question_id),
        success: sentCount > 0 && failedCount === 0,
        details: deptResults,
      });
    }

    const dispatched = results.filter((r) => !r.skipped && r.success).length;
    const failed = results.filter((r) => !r.skipped && !r.success).length;
    const skipped = results.filter((r) => r.skipped).length;

    return NextResponse.json({
      ok: true,
      message:
        dispatched > 0 || scheduledPostResults.some((p) => p.success)
          ? `Successfully dispatched quiz to ${dispatched} department(s) and published ${scheduledPostResults.filter((p) => p.success).length} scheduled post(s).`
          : `Processed ${results.length} department(s) and ${duePosts.length} scheduled post(s): 0 dispatched, ${skipped} skipped. See 'results' for details.`,
      started_at: startedAt,
      finished_at: new Date().toISOString(),
      dispatched,
      failed,
      skipped,
      results,
      ...scheduledSummary,
    });
  } catch (e: any) {
    console.error("[Cron] telegram-quiz fatal error:", e?.message);
    return NextResponse.json({ ok: false, started_at: startedAt, error: e?.message, results }, { status: 500 });
  } finally {
    telegramDispatchLog.releaseLock();
  }
}
