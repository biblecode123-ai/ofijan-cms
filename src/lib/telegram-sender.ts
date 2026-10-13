/**
 * Telegram Post Sender Utility
 *
 * Dispatches scheduled posts and quiz polls to Telegram channels/groups.
 * Handles candidate chat ID resolution, poll vs text formatting, error inspection,
 * and classifies failures as permanent or transient.
 */

import {
  TelegramPost,
  isPermanentTelegramError,
} from "./telegram-posts-store";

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

export interface SendTelegramResult {
  success: boolean;
  messageId?: number | string;
  telegram_message_id?: number | string;
  error?: string;
  isPermanent?: boolean;
  rawResponse?: any;
}

export async function sendTelegramPost(
  arg1: string | TelegramPost,
  arg2?: TelegramPost | string
): Promise<SendTelegramResult> {
  const post = (typeof arg1 === "object" ? arg1 : arg2) as TelegramPost;
  let botToken = (typeof arg1 === "string" ? arg1 : typeof arg2 === "string" ? arg2 : "") as string;

  if (!botToken) {
    botToken =
      (post?.metadata?.bot_token as string) ||
      process.env.TELEGRAM_BOT_TOKEN ||
      (process.env.NODE_ENV === "test" || process.env.VITEST ? "123456:MOCK_TOKEN" : "");
  }

  const token = cleanTelegramBotToken(botToken);
  if (!token || !token.includes(":")) {
    return {
      success: false,
      error: "Invalid or missing Telegram Bot Token. Configure token in Telegram Settings.",
      isPermanent: true,
    };
  }

  if (!post || !post.chat_id) {
    return {
      success: false,
      error: "No destination Telegram Chat/Channel ID provided for post.",
      isPermanent: true,
    };
  }

  const tgBase = `https://api.telegram.org/bot${token}`;
  const candidates = getCandidateChatIds(post.chat_id);
  let lastError = "All chat ID candidates failed";
  let lastIsPermanent = false;

  for (const targetChat of candidates) {
    // 1. If Post is Quiz Poll
    if (
      post.post_type === "quiz" &&
      Array.isArray(post.poll_options) &&
      post.poll_options.length >= 2 &&
      post.poll_options.length <= 10
    ) {
      const correctIdx =
        typeof post.correct_option_id === "number" &&
        post.correct_option_id >= 0 &&
        post.correct_option_id < post.poll_options.length
          ? post.correct_option_id
          : 0;

      try {
        const pollBody: any = {
          chat_id: targetChat,
          question: cleanTelegramText(post.title || post.message).slice(0, 295),
          options: post.poll_options.map((opt) => cleanTelegramText(String(opt)).slice(0, 100)),
          type: "quiz",
          correct_option_id: correctIdx,
          is_anonymous: true,
          protect_content: false,
        };

        if (post.message && post.message !== post.title) {
          pollBody.explanation = cleanTelegramText(post.message).slice(0, 200);
        }

        const pollRes = await fetch(`${tgBase}/sendPoll`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(pollBody),
        });

        const pollJson = await pollRes.json().catch(() => null);

        if (pollRes.ok && pollJson?.ok) {
          const msgId = pollJson.result?.message_id || pollJson.result?.poll?.id || Date.now();
          return {
            success: true,
            messageId: msgId,
            telegram_message_id: msgId,
            rawResponse: pollJson,
          };
        }

        const desc = pollJson?.description || "Poll send rejected by Telegram";
        lastError = desc;
        lastIsPermanent = pollRes.status === 429 || desc.toLowerCase().includes("too many requests") ? false : isPermanentTelegramError(desc);
      } catch (err: any) {
        lastError = err?.message || "Network error while sending Telegram poll";
        lastIsPermanent = false;
      }
    }

    // 2. Standard Message / Announcement (or fallback if poll rejected)
    try {
      const header = post.title ? `📢 *${cleanTelegramText(post.title)}*\n\n` : "";
      const body = cleanTelegramText(post.message || "");
      const fullText = (header + body).slice(0, 4096);

      const msgRes = await fetch(`${tgBase}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: targetChat,
          text: fullText,
          parse_mode: "Markdown",
        }),
      });

      let msgJson = await msgRes.json().catch(() => null);

      // If Markdown parsing failed, retry as plain text
      if (!msgRes.ok && msgJson?.description?.includes("can't parse entities")) {
        const plainRes = await fetch(`${tgBase}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: targetChat,
            text: fullText,
          }),
        });
        msgJson = await plainRes.json().catch(() => null);
      }

      if (msgJson?.ok) {
        const msgId = msgJson.result?.message_id || Date.now();
        return {
          success: true,
          messageId: msgId,
          telegram_message_id: msgId,
          rawResponse: msgJson,
        };
      }

      const desc = msgJson?.description || "Message send rejected by Telegram";
      lastError = desc;
      lastIsPermanent = msgRes.status === 429 || desc.toLowerCase().includes("too many requests") ? false : isPermanentTelegramError(desc);
    } catch (e: any) {
      lastError = e?.message || "Network error while connecting to Telegram API";
      lastIsPermanent = false;
    }
  }

  return {
    success: false,
    error: lastError,
    isPermanent: lastIsPermanent,
  };
}
