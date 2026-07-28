/**
 * Server-side AI helper that reads API settings from the Laravel backend
 * and calls the AI provider directly (OpenAI-compatible).
 *
 * Key resolution order:
 *  1. Backend DB settings (via /api/admin/settings)
 *  2. Env-variable fallbacks: NVIDIA_API_KEY, AINATIVE_API_KEY, OPENROUTER_API_KEY, AI_API_KEY
 *
 * Key prefix → provider routing (auto-detected):
 *  nvapi-*  → https://integrate.api.nvidia.com/v1  (NVIDIA NIM)
 *  sk_*     → https://api.ainative.studio/v1       (AINative Studio)
 *  sk-or-*  → https://openrouter.ai/api/v1         (OpenRouter)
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
 * Collect API keys defined in environment variables as a fallback pool.
 * Priority order: NVIDIA → AINative → OpenRouter → generic AI_API_KEY.
 */
function getEnvFallbackKeys(): string[] {
  const keys: string[] = [];
  if (process.env.NVIDIA_API_KEY?.trim()) keys.push(process.env.NVIDIA_API_KEY.trim());
  if (process.env.AINATIVE_API_KEY?.trim()) keys.push(process.env.AINATIVE_API_KEY.trim());
  if (process.env.OPENROUTER_API_KEY?.trim()) keys.push(process.env.OPENROUTER_API_KEY.trim());
  if (process.env.AI_API_KEY?.trim()) keys.push(process.env.AI_API_KEY.trim());
  return keys;
}

/**
 * Fetch AI settings from the Laravel backend admin settings endpoint.
 * Falls back to env variables when backend has no keys configured.
 */
export async function fetchAISettings(): Promise<AISettings> {
  const base = getBackendBaseUrl();

  let settings: Record<string, any> = {};
  try {
    const res = await fetch(`${base}/api/admin/settings`, {
      headers: { Accept: "application/json" },
    });
    if (res.ok) {
      const data = await res.json();
      settings = data?.settings || data || {};
    }
  } catch {
    // Backend unreachable – fall through to env-variable fallback
  }

  // Merge env-variable fallback keys with backend keys
  const backendKeys: string[] = Array.isArray(settings.ai_api_keys)
    ? settings.ai_api_keys.filter((k: string) => k?.trim())
    : [];
  const envKeys = getEnvFallbackKeys();
  const mergedKeys = [
    ...backendKeys,
    ...envKeys.filter((k) => !backendKeys.includes(k)),
  ];

  // Pick the best base_url: prefer backend, then auto-detect from key prefix
  let baseUrl = settings.ai_base_url || "";
  if (!baseUrl) {
    const hasNvidia   = mergedKeys.some((k) => k.startsWith("nvapi-"));
    const hasAINative = mergedKeys.some((k) => k.startsWith("sk_"));
    if (hasNvidia) {
      baseUrl = "https://integrate.api.nvidia.com/v1";
    } else if (hasAINative) {
      baseUrl = "https://api.ainative.studio/v1";
    } else {
      baseUrl = "https://openrouter.ai/api/v1";
    }
  }

  return {
    ai_api_key: settings.ai_api_key || envKeys[0] || "",
    ai_api_keys: mergedKeys,
    ai_model: settings.ai_model || "deepseek/deepseek-chat-v3-0324:free",
    ai_base_url: baseUrl,
    ai_timeout: settings.ai_timeout || 60,
    ai_extraction_prompt: settings.ai_extraction_prompt || "",
    ai_generation_prompt: settings.ai_generation_prompt || "",
  };
}

/**
 * Get all API keys as a flat, deduplicated list ordered by provider priority:
 *  1. NVIDIA (nvapi-*)  2. AINative (sk_*)  3. OpenRouter (sk-or-*)  4. others
 */
function getAllKeys(settings: AISettings): string[] {
  const raw = [
    ...(settings.ai_api_keys || []).filter((k) => k && k.trim()),
    settings.ai_api_key?.trim(),
  ].filter(Boolean) as string[];

  const seen = new Set<string>();
  const nvidia: string[]    = [];
  const ainative: string[]  = [];
  const openrouter: string[] = [];
  const rest: string[]      = [];

  for (const k of raw) {
    if (seen.has(k)) continue;
    seen.add(k);
    if (k.startsWith("nvapi-"))  nvidia.push(k);
    else if (k.startsWith("sk_")) ainative.push(k);
    else if (k.startsWith("sk-or-")) openrouter.push(k);
    else rest.push(k);
  }
  return [...nvidia, ...ainative, ...openrouter, ...rest];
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

  // Per-key routing: pick the correct base URL for each key's provider
  // We resolve a single global base URL based on the first key's prefix.
  // (Multi-provider per-call routing would require a larger refactor.)
  const firstKey = keys[0] || "";
  if (firstKey.startsWith("nvapi-")) {
    // NVIDIA NIM
    if (!settings.ai_base_url || settings.ai_base_url.includes("openrouter") || settings.ai_base_url.includes("openai.com") || settings.ai_base_url.includes("ainative")) {
      baseUrl = "https://integrate.api.nvidia.com/v1";
    }
    if (!model || model.includes("deepseek") || model.includes("gpt-")) {
      model = "meta/llama-3.1-70b-instruct";
    }
  } else if (firstKey.startsWith("sk_")) {
    // AINative Studio
    if (!settings.ai_base_url || settings.ai_base_url.includes("openrouter") || settings.ai_base_url.includes("openai.com") || settings.ai_base_url.includes("nvidia")) {
      baseUrl = "https://api.ainative.studio/v1";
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
