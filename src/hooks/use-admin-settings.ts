"use client";

import { useState, useEffect, useCallback } from "react";
import { adminApi } from "@/lib/api";
import { toast } from "sonner";

export interface SystemSettings {
  [key: string]: any;
}

const DEFAULT_SETTINGS: SystemSettings = {
  guest_access_enabled: true,
  max_guest_questions: 10,
  guest_exam_access: false,
  guest_exam_time_limit: 30,
  default_exam_duration: 60,
  max_attempts_per_exam: 3,
  show_correct_answers: true,
  allow_exam_review: true,
  passing_score_threshold: 70,
  registration_enabled: true,
  email_verification_required: true,
  auto_approve_users: false,
  default_user_role: "student",
  platform_name: "Ofijan CMS",
  contact_email: "admin@ofijan.com",
  timezone: "UTC",
  maintenance_mode: false,
  telegram_bot_token: "",
  telegram_bot_username: "",
  telegram_default_channel_id: "",
  telegram_default_channel_username: "",
  telegram_job_market_channel_id: "-1002042007865",
  telegram_job_market_channel_username: "Globaljobs12",
  ai_api_key: "",
  ai_api_keys: [] as string[],
  ai_model: "deepseek/deepseek-chat-v3-0324:free",
  ai_base_url: "https://openrouter.ai/api/v1",
  ai_timeout: 60,
  ai_extraction_prompt: "",
  ai_generation_prompt: "",
};

export function useAdminSettings() {
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [savedSettings, setSavedSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSettings = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await adminApi.getSettings();
      if (data && typeof data === "object") {
        const processed: SystemSettings = {};
        Object.entries(data).forEach(([key, value]) => {
          if (typeof value === "string" && value.startsWith("[")) {
            try {
              processed[key] = JSON.parse(value);
            } catch {
              processed[key] = value;
            }
          } else if (value === "true" || value === "1") processed[key] = true;
          else if (value === "false" || value === "0") processed[key] = false;
          else if (
            !isNaN(Number(value)) &&
            typeof value === "string" &&
            value.trim() !== ""
          )
            processed[key] = Number(value);
          else processed[key] = value;
        });
        const next = { ...DEFAULT_SETTINGS, ...processed };
        setSettings(next);
        setSavedSettings(next);
      }
    } catch (err) {
      console.error("Failed to fetch settings:", err);
      setError(err instanceof Error ? err.message : "Failed to load settings");
      toast.error("Failed to load settings");
    } finally {
      setLoading(false);
    }
  }, []);

  const saveSettings = useCallback(async () => {
    try {
      setSaving(true);
      await adminApi.updateSettings(settings);
      setSavedSettings(settings);
      toast.success("Settings saved successfully!");
    } catch (error) {
      console.error("Failed to save settings:", error);
      toast.error("Failed to save settings");
    } finally {
      setSaving(false);
    }
  }, [settings]);

  const updateSetting = useCallback((key: string, value: any) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(savedSettings);
  }, [savedSettings]);

  const dirty = JSON.stringify(settings) !== JSON.stringify(savedSettings);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  return {
    settings,
    loading,
    saving,
    error,
    dirty,
    fetchSettings,
    saveSettings,
    updateSetting,
    resetSettings,
  };
}
