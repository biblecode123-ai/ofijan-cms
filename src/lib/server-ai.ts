/**
 * Server-side AI helper that reads API settings from the Laravel backend
 * and calls the AI provider directly (OpenAI-compatible).
 */

import { getBackendBaseUrl } from "./backend-url";

export interface AISettings {
  ai_api_key: string;
  ai_api_keys: string[];
  ai_model: string;
  ai_base_url: string;
  ai_timeout: number;
  ai_extraction_prompt: string;
  ai_generation_prompt: string;
}

/**
 * Fetch AI settings from the Laravel backend admin settings endpoint.
 */
export async function fetchAISettings(): Promise<AISettings> {
  const base = getBackendBaseUrl();
  const res = await fetch(`${base}/api/admin/settings`, {
    headers: { Accept: "application/json" },
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch settings: ${res.status}`);
  }

  const data = await res.json();
  const settings = data?.settings || data || {};

  return {
    ai_api_key: settings.ai_api_key || "",
    ai_api_keys: Array.isArray(settings.ai_api_keys) ? settings.ai_api_keys : [],
    ai_model: settings.ai_model || "deepseek/deepseek-chat-v3-0324:free",
    ai_base_url: settings.ai_base_url || "https://openrouter.ai/api/v1",
    ai_timeout: settings.ai_timeout || 60,
    ai_extraction_prompt: settings.ai_extraction_prompt || "",
    ai_generation_prompt: settings.ai_generation_prompt || "",
  };
}

/**
 * Get all API keys (multi-key array + legacy single key) as a flat list.
 */
function getAllKeys(settings: AISettings): string[] {
  const keys = [
    ...(settings.ai_api_keys || []).filter((k) => k && k.trim()),
    settings.ai_api_key?.trim(),
  ].filter(Boolean);
  return keys;
}

export interface AICompletionMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

/**
 * Call the AI provider with auto-fallback across multiple API keys.
 */
export async function callAI(
  messages: AICompletionMessage[],
  options?: {
    temperature?: number;
    max_tokens?: number;
    response_format?: { type: string };
  }
): Promise<{ content: string; model: string; usage?: any }> {
  const settings = await fetchAISettings();
  const keys = getAllKeys(settings);

  if (keys.length === 0) {
    throw new Error(
      "No AI API key configured. Please add an API key in Admin Settings > AI tab."
    );
  }

  let baseUrl = settings.ai_base_url.replace(/\/+$/, "");
  let model = settings.ai_model;
  const timeout = settings.ai_timeout * 1000;

  // Auto-detect NVIDIA API keys (nvapi-...)
  const isNvidiaKey = keys.some((k) => k.startsWith("nvapi-"));
  if (isNvidiaKey) {
    if (!settings.ai_base_url || settings.ai_base_url.includes("openrouter") || settings.ai_base_url.includes("openai.com")) {
      baseUrl = "https://integrate.api.nvidia.com/v1";
    }
    if (!model || model.includes("deepseek") || model.includes("gpt-")) {
      model = "meta/llama-3.1-70b-instruct";
    }
  }

  const body: any = {
    model,
    messages,
    temperature: options?.temperature ?? 0.3,
    max_tokens: options?.max_tokens ?? 4096,
  };
  if (options?.response_format) {
    body.response_format = options.response_format;
  }

  let lastError: Error | null = null;

  for (let i = 0; i < keys.length; i++) {
    const apiKey = keys[i];
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeout);

      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        throw new Error(`AI API returned ${res.status}: ${errText.substring(0, 200)}`);
      }

      const data = await res.json();
      const choice = data?.choices?.[0];

      return {
        content: choice?.message?.content || "",
        model: data?.model || model,
        usage: data?.usage,
      };
    } catch (err: any) {
      lastError = err;
      console.warn(`[ServerAI] Key #${i + 1} failed:`, err.message);
      // Continue to next key
    }
  }

  throw new Error(
    `All AI API keys failed. Last error: ${lastError?.message || "Unknown"}`
  );
}

/**
 * Parse JSON from AI response, handling markdown code fences.
 */
export function parseAIJSON(text: string): any {
  let cleaned = text.trim();
  // Strip ```json ... ``` fences
  const fenceMatch = cleaned.match(/```(?:json)?\s*\n?([\s\S]*?)\n?\s*```/);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }
  return JSON.parse(cleaned);
}
