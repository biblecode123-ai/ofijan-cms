import { NextRequest, NextResponse } from "next/server";
import { getBackendBaseUrl } from "@/lib/backend-url";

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

/**
 * Returns true if "now" in the given timezone is within the same HH:MM minute
 * as the department's configured send_time.
 */
function isTimeToSend(sendTime: string, timezone: string): boolean {
  try {
    const now = new Date();
    // Get the current time in the department timezone
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const parts = formatter.formatToParts(now);
    const hour = parts.find((p) => p.type === "hour")?.value ?? "00";
    const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
    const currentTime = `${hour.padStart(2, "0")}:${minute.padStart(2, "0")}`;
    return currentTime === sendTime;
  } catch {
    return false;
  }
}

// ─── Fetch a question from the backend ──────────────────────────────────────

async function fetchQuestionsForDepartment(
  deptId: string | number,
  examCategoryId: string | number | undefined,
  count: number,
  authHeader: string
): Promise<any[]> {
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

  const candidateUrls: string[] = [];

  if (examCategoryId) {
    candidateUrls.push(
      `${LARAVEL_API_URL}/api/v1/questions?exam_category_id=${examCategoryId}&per_page=50&with_options=1`,
      `${LARAVEL_API_URL}/api/questions?exam_category_id=${examCategoryId}&per_page=50&with_options=1`
    );
  }
  if (deptId && deptId !== "global") {
    candidateUrls.push(
      `${LARAVEL_API_URL}/api/v1/questions?department_id=${deptId}&per_page=50&with_options=1`,
      `${LARAVEL_API_URL}/api/questions?department_id=${deptId}&per_page=50&with_options=1`
    );
  }
  candidateUrls.push(
    `${LARAVEL_API_URL}/api/v1/questions?per_page=50&with_options=1`,
    `${LARAVEL_API_URL}/api/questions?per_page=50&with_options=1`
  );

  for (const url of candidateUrls) {
    const json = await helperFetch(url);
    if (!json) continue;
    const list = json?.data ?? (Array.isArray(json) ? json : null);
    if (Array.isArray(list) && list.length > 0) {
      const valid = list.filter(
        (q: any) => q && (q.question_text || q.text || q.title)
      );
      if (valid.length > 0) {
        // Shuffle and pick `count` unique questions
        const shuffled = valid.sort(() => Math.random() - 0.5);
        return shuffled.slice(0, count);
      }
    }
  }
  return [];
}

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

  const force =
    request.nextUrl.searchParams.get("force") === "true" ||
    request.nextUrl.searchParams.get("force") === "1" ||
    request.nextUrl.searchParams.get("test") === "true" ||
    request.nextUrl.searchParams.get("test") === "1";
  const deptIdFilter = request.nextUrl.searchParams.get("dept_id");
  const chatIdOverride = request.nextUrl.searchParams.get("chat_id");
  const queryToken = request.nextUrl.searchParams.get("token");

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

    // ── 2. Fetch all departments (tries authenticated endpoints first, then public /departments) ──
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
        message: "No departments found in the system. Please ensure departments exist in the CMS.",
        dispatched: 0,
        results: [],
      });
    }

    // ── 3. For each enabled department, check time and dispatch ──────────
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

      // Fetch questions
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
          success: false,
          error: "No questions found",
        });
        continue;
      }

      // Send each question with a small delay between them
      const deptResults: any[] = [];
      for (let i = 0; i < questions.length; i++) {
        // Small delay between questions in the same batch (2 seconds)
        if (i > 0) {
          await new Promise((r) => setTimeout(r, 2000));
        }
        const result = await sendQuestionToTelegram(
          botToken,
          chatId,
          questions[i],
          deptName,
          i + 1,
          questions.length
        );
        deptResults.push({
          question_id: questions[i].id,
          question_number: i + 1,
          ...result,
        });
      }

      const allSucceeded = deptResults.every((r) => r.success);
      results.push({
        department: deptName,
        department_id: deptId,
        chat_id: chatId,
        questions_sent: deptResults.filter((r) => r.success).length,
        questions_failed: deptResults.filter((r) => !r.success).length,
        success: allSucceeded,
        details: deptResults,
      });
    }

    const dispatched = results.filter((r) => !r.skipped && r.success).length;
    const failed = results.filter((r) => !r.skipped && !r.success).length;
    const skipped = results.filter((r) => r.skipped).length;

    const message =
      dispatched > 0
        ? `Successfully dispatched quiz to ${dispatched} department(s).`
        : `Processed ${results.length} department(s): 0 dispatched, ${skipped} skipped. See 'results' for details per department.`;

    return NextResponse.json({
      ok: true,
      message,
      started_at: startedAt,
      finished_at: new Date().toISOString(),
      dispatched,
      failed,
      skipped,
      results,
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
