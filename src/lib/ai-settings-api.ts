"use client";

import { fetchApi } from "./api";

// ============ TYPES ============

export interface AIProvider {
  id: string;
  name: string;
  slug: string;
  website?: string;
  category?: string;
  base_url: string;
  default_model?: string;
  priority: number;
  supports_chat: boolean;
  supports_stream: boolean;
  supports_vision: boolean;
  supports_embeddings: boolean;
  supports_audio: boolean;
  supports_image_generation: boolean;
  supports_function_calling: boolean;
  supports_json: boolean;
  enabled: boolean;
  health_status: "healthy" | "degraded" | "down" | "unknown" | "auth_error";
  description?: string;
  created_at?: string;
  updated_at?: string;
}

export interface AIApiKey {
  id: string;
  provider_id: string;
  provider?: AIProvider;
  name: string;
  encrypted_api_key?: string;
  masked_key?: string;
  priority: number;
  daily_limit: number;
  monthly_limit: number;
  used_today: number;
  used_this_month: number;
  remaining_requests?: number;
  remaining_tokens?: number;
  failure_count: number;
  last_used_at?: string;
  last_failed_at?: string;
  cooldown_until?: string;
  status: "active" | "inactive" | "expired" | "revoked";
  is_backup: boolean;
  notes?: string;
  created_by?: string;
  created_at?: string;
  updated_at?: string;
}

export interface AIFeatureRoute {
  id: string;
  feature: string;
  primary_provider_id: string;
  primary_provider?: AIProvider;
  primary_model?: string;
  fallback_provider_id?: string;
  fallback_provider?: AIProvider;
  fallback_model?: string;
  temperature?: number;
  top_p?: number;
  max_tokens?: number;
  cache_enabled: boolean;
  cache_minutes: number;
  enabled: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface AIPromptTemplate {
  id: string;
  feature: string;
  title: string;
  system_prompt: string;
  user_prompt: string;
  variables?: string[];
  version: number;
  enabled: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface AIRequestLog {
  id: string;
  user_id?: string;
  user?: { name: string; email: string };
  feature: string;
  provider_id?: string;
  provider?: AIProvider;
  api_key_id?: string;
  model?: string;
  request_tokens?: number;
  response_tokens?: number;
  total_tokens?: number;
  latency_ms?: number;
  status: "success" | "error" | "timeout" | "cached";
  error_message?: string;
  cached: boolean;
  estimated_cost?: number;
  created_at: string;
}

export interface AIAnalyticsDashboard {
  today_requests: number;
  monthly_requests: number;
  total_tokens: number;
  avg_latency_ms: number;
  success_rate: number;
  estimated_cost: number;
  provider_usage: { provider_id: string; provider_name: string; requests: number; percentage: number }[];
  feature_usage: { feature: string; requests: number; percentage: number }[];
  daily_volume: { date: string; requests: number; tokens: number }[];
  provider_health: { provider_name: string; health_status: string; latency_ms: number }[];
}

// ============ API CLIENT ============

export const aiSettingsApi = {
  // === Providers ===
  listProviders: () =>
    fetchApi<AIProvider[]>("/admin/ai/providers"),

  getProvider: (id: string) =>
    fetchApi<AIProvider>(`/admin/ai/providers/${id}`),

  updateProvider: (id: string, data: Partial<AIProvider>) =>
    fetchApi<AIProvider>(`/admin/ai/providers/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  toggleProvider: (id: string) =>
    fetchApi<AIProvider>(`/admin/ai/providers/${id}/toggle`, {
      method: "POST",
    }),

  testProviderConnection: (id: string) =>
    fetchApi<{ success: boolean; message: string }>(
      `/admin/ai/providers/${id}/test-connection`,
      { method: "POST" }
    ),

  healthCheckProvider: (id: string) =>
    fetchApi<AIProvider>(`/admin/ai/providers/${id}/health-check`, {
      method: "POST",
    }),

  healthCheckAllProviders: () =>
    fetchApi<{ results: { provider_id: string; status: string }[] }>(
      "/admin/ai/providers/health-check-all",
      { method: "POST" }
    ),

  // === API Keys ===
  listProviderKeys: (providerId: string) =>
    fetchApi<AIApiKey[]>(
      `/admin/ai/providers/${providerId}/keys`
    ),

  createKey: (data: {
    provider_id: string;
    name: string;
    api_key: string;
    priority?: number;
    daily_limit?: number;
    monthly_limit?: number;
    is_backup?: boolean;
    notes?: string;
  }) =>
    fetchApi<AIApiKey>("/admin/ai/keys", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  updateKey: (id: string, data: Partial<AIApiKey>) =>
    fetchApi<AIApiKey>(`/admin/ai/keys/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  deleteKey: (id: string) =>
    fetchApi<void>(`/admin/ai/keys/${id}`, { method: "DELETE" }),

  toggleKey: (id: string) =>
    fetchApi<AIApiKey>(`/admin/ai/keys/${id}/toggle`, {
      method: "POST",
    }),

  testKey: (id: string) =>
    fetchApi<{ success: boolean; message: string }>(
      `/admin/ai/keys/${id}/test`,
      { method: "POST" }
    ),

  // === Feature Routes ===
  listFeatureRoutes: () =>
    fetchApi<AIFeatureRoute[]>("/admin/ai/feature-routes"),

  getFeatureRoute: (id: string) =>
    fetchApi<AIFeatureRoute>(
      `/admin/ai/feature-routes/${id}`
    ),

  createFeatureRoute: (data: Partial<AIFeatureRoute>) =>
    fetchApi<AIFeatureRoute>("/admin/ai/feature-routes", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  updateFeatureRoute: (id: string, data: Partial<AIFeatureRoute>) =>
    fetchApi<AIFeatureRoute>(
      `/admin/ai/feature-routes/${id}`,
      {
        method: "PUT",
        body: JSON.stringify(data),
      }
    ),

  deleteFeatureRoute: (id: string) =>
    fetchApi<void>(`/admin/ai/feature-routes/${id}`, {
      method: "DELETE",
    }),

  toggleFeatureRoute: (id: string) =>
    fetchApi<AIFeatureRoute>(
      `/admin/ai/feature-routes/${id}/toggle`,
      { method: "POST" }
    ),

  // === Prompt Templates ===
  listPrompts: () =>
    fetchApi<AIPromptTemplate[]>("/admin/ai/prompts"),

  getPrompt: (id: string) =>
    fetchApi<AIPromptTemplate>(`/admin/ai/prompts/${id}`),

  createPrompt: (data: Partial<AIPromptTemplate>) =>
    fetchApi<AIPromptTemplate>("/admin/ai/prompts", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  updatePrompt: (id: string, data: Partial<AIPromptTemplate>) =>
    fetchApi<AIPromptTemplate>(`/admin/ai/prompts/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  deletePrompt: (id: string) =>
    fetchApi<void>(`/admin/ai/prompts/${id}`, { method: "DELETE" }),

  togglePrompt: (id: string) =>
    fetchApi<AIPromptTemplate>(
      `/admin/ai/prompts/${id}/toggle`,
      { method: "POST" }
    ),

  // === Analytics ===
  getAnalyticsDashboard: (filters?: {
    date_from?: string;
    date_to?: string;
  }) => {
    const params = new URLSearchParams();
    if (filters?.date_from) params.append("date_from", filters.date_from);
    if (filters?.date_to) params.append("date_to", filters.date_to);
    const qs = params.toString();
    return fetchApi<AIAnalyticsDashboard>(
      `/admin/ai/analytics/dashboard${qs ? `?${qs}` : ""}`
    );
  },

  getAnalyticsLogs: (filters?: {
    page?: number;
    per_page?: number;
    status?: string;
    feature?: string;
    provider_id?: string;
    date_from?: string;
    date_to?: string;
  }) => {
    const params = new URLSearchParams();
    if (filters?.page) params.append("page", filters.page.toString());
    if (filters?.per_page)
      params.append("per_page", filters.per_page.toString());
    if (filters?.status) params.append("status", filters.status);
    if (filters?.feature) params.append("feature", filters.feature);
    if (filters?.provider_id)
      params.append("provider_id", filters.provider_id);
    if (filters?.date_from)
      params.append("date_from", filters.date_from);
    if (filters?.date_to) params.append("date_to", filters.date_to);
    const qs = params.toString();
    return fetchApi<AIRequestLog[]>(
      `/admin/ai/analytics/logs${qs ? `?${qs}` : ""}`
    );
  },

  clearCache: () =>
    fetchApi<{ success: boolean; message: string }>(
      "/admin/ai/cache/clear",
      { method: "POST" }
    ),
};
