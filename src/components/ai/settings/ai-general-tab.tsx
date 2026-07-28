"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Save, RefreshCw, Globe, Zap, Activity, Bug } from "lucide-react";
import { toast } from "sonner";
import { adminApi } from "@/lib/api";

interface AIGeneralSettings {
  ai_enabled: boolean;
  ai_default_provider?: string;
  ai_default_model: string;
  ai_cache_enabled: boolean;
  ai_cache_time: number;
  ai_retry_attempts: number;
  ai_timeout: number;
  ai_auto_fallback: boolean;
  ai_health_check_interval: number;
  ai_debug_mode: boolean;
  ai_base_url: string;
  ai_api_key: string;
  ai_extraction_prompt: string;
  ai_generation_prompt: string;
}

const PRESET_PROVIDERS = [
  { slug: "gemini", name: "Google Gemini" },
  { slug: "openrouter", name: "OpenRouter" },
  { slug: "openai", name: "OpenAI" },
  { slug: "deepseek", name: "DeepSeek" },
  { slug: "groq", name: "Groq" },
  { slug: "nvidia", name: "NVIDIA NIM" },
  { slug: "claude", name: "Anthropic Claude" },
];

const PRESET_MODELS = [
  { value: "gemini-3.6-flash", label: "Gemini 3.6 Flash (Google)" },
  { value: "gemini-2.0-flash", label: "Gemini 2.0 Flash (Google)" },
  { value: "gpt-oss-120b", label: "GPT-OSS 120B (Open-Source)" },
  { value: "gpt-4o-mini", label: "GPT-4o Mini (OpenAI)" },
  { value: "gpt-4o", label: "GPT-4o (OpenAI)" },
  { value: "deepseek/deepseek-chat-v3-0324:free", label: "DeepSeek V3 (OpenRouter Free)" },
  { value: "deepseek-chat", label: "DeepSeek Chat" },
];

export default function AIGeneralTab() {
  const [settings, setSettings] = useState<AIGeneralSettings>({
    ai_enabled: true,
    ai_default_model: "deepseek/deepseek-chat-v3-0324:free",
    ai_cache_enabled: true,
    ai_cache_time: 60,
    ai_retry_attempts: 3,
    ai_timeout: 60,
    ai_auto_fallback: true,
    ai_health_check_interval: 5,
    ai_debug_mode: false,
    ai_base_url: "https://openrouter.ai/api/v1",
    ai_api_key: "",
    ai_extraction_prompt: "",
    ai_generation_prompt: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const data = await adminApi.getSettings();
      if (data && typeof data === "object") {
        setSettings((prev) => {
          const merged = { ...prev };
          Object.entries(data).forEach(([key, value]) => {
            if (key in merged) {
              if (value === "true" || value === "1") (merged as any)[key] = true;
              else if (value === "false" || value === "0") (merged as any)[key] = false;
              else if (!isNaN(Number(value)) && typeof value === "string" && value.trim() !== "")
                (merged as any)[key] = Number(value);
              else (merged as any)[key] = value;
            }
          });
          return merged;
        });
      }
    } catch (error) {
      console.error("Failed to load AI settings:", error);
    } finally {
      setLoading(false);
    }
  };

  const saveSettings = async () => {
    try {
      setSaving(true);
      await adminApi.updateSettings(settings);
      toast.success("AI settings saved successfully!");
    } catch (error: any) {
      toast.error(error?.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const updateSetting = (key: keyof AIGeneralSettings, value: any) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <RefreshCw className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Enable AI */}
      <Card className="border-slate-200 shadow-sm rounded-2xl overflow-hidden">
        <CardContent className="p-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-purple-100 rounded-xl">
                <Zap className="h-6 w-6 text-purple-600" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">Enable AI Features</h3>
                <p className="text-sm text-slate-500">Globally enable or disable all AI-powered functionality</p>
              </div>
            </div>
            <Switch
              checked={settings.ai_enabled}
              onCheckedChange={(checked) => updateSetting("ai_enabled", checked)}
              className="data-[state=checked]:bg-purple-600 h-7 w-12"
            />
          </div>
        </CardContent>
      </Card>

      {/* Provider & Model */}
      <Card className="border-slate-200 shadow-sm rounded-2xl overflow-hidden">
        <CardHeader className="border-b border-slate-100 bg-slate-50/50 p-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-100 rounded-xl">
              <Globe className="h-5 w-5 text-purple-600" />
            </div>
            <div>
              <CardTitle className="text-lg font-bold text-slate-900">Provider & Model</CardTitle>
              <p className="text-sm text-slate-500">Default AI provider and model configuration</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-6 grid gap-6 md:grid-cols-2">
          {/* Default Provider */}
          <div className="space-y-2">
            <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Default Provider</Label>
            <Select
              value={settings.ai_default_provider || "gemini"}
              onValueChange={(val) => updateSetting("ai_default_provider", val)}
            >
              <SelectTrigger className="h-12 text-base border-slate-200 rounded-xl bg-white">
                <SelectValue placeholder="Select Provider" />
              </SelectTrigger>
              <SelectContent>
                {PRESET_PROVIDERS.map((p) => (
                  <SelectItem key={p.slug} value={p.slug}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-slate-400">Primary AI provider used by default</p>
          </div>

          {/* Default Model Select & Custom Input */}
          <div className="space-y-2">
            <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Default Model</Label>
            <Select
              value={PRESET_MODELS.some(m => m.value === settings.ai_default_model) ? settings.ai_default_model : "custom"}
              onValueChange={(val) => {
                if (val !== "custom") {
                  updateSetting("ai_default_model", val);
                }
              }}
            >
              <SelectTrigger className="h-12 text-base border-slate-200 rounded-xl bg-white">
                <SelectValue placeholder="Select Model" />
              </SelectTrigger>
              <SelectContent>
                {PRESET_MODELS.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
                <SelectItem value="custom">Custom Model Name...</SelectItem>
              </SelectContent>
            </Select>
            <Input
              value={settings.ai_default_model}
              onChange={(e) => updateSetting("ai_default_model", e.target.value)}
              placeholder="e.g. gemini-3.6-flash, gpt-4o-mini"
              className="h-10 text-sm font-mono border-slate-200 rounded-xl mt-1"
            />
            <p className="text-xs text-slate-400">Model name used when no feature-specific model is configured</p>
          </div>

          {/* API Base URL */}
          <div className="space-y-2 md:col-span-2">
            <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">API Base URL</Label>
            <Input
              value={settings.ai_base_url}
              onChange={(e) => updateSetting("ai_base_url", e.target.value)}
              placeholder="https://api.openai.com/v1"
              className="h-12 text-base font-mono border-slate-200 rounded-xl"
            />
            <p className="text-xs text-slate-400">OpenAI-compatible endpoint URL</p>
          </div>
        </CardContent>
      </Card>

      {/* Performance & Reliability */}
      <Card className="border-slate-200 shadow-sm rounded-2xl overflow-hidden">
        <CardHeader className="border-b border-slate-100 bg-slate-50/50 p-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-100 rounded-xl">
              <Activity className="h-5 w-5 text-purple-600" />
            </div>
            <div>
              <CardTitle className="text-lg font-bold text-slate-900">Performance & Reliability</CardTitle>
              <p className="text-sm text-slate-500">Cache, timeout, retry, and fallback behavior</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-6 space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <div className="flex items-center justify-between p-4 bg-white border border-slate-100 rounded-xl">
              <div className="space-y-1">
                <Label className="text-sm font-bold text-slate-700">Enable Cache</Label>
                <p className="text-xs text-slate-400">Cache identical AI requests for faster responses</p>
              </div>
              <Switch
                checked={settings.ai_cache_enabled}
                onCheckedChange={(checked) => updateSetting("ai_cache_enabled", checked)}
                className="data-[state=checked]:bg-purple-600"
              />
            </div>
            <div className="flex items-center justify-between p-4 bg-white border border-slate-100 rounded-xl">
              <div className="space-y-1">
                <Label className="text-sm font-bold text-slate-700">Auto Fallback</Label>
                <p className="text-xs text-slate-400">Auto-switch to fallback provider on failure</p>
              </div>
              <Switch
                checked={settings.ai_auto_fallback}
                onCheckedChange={(checked) => updateSetting("ai_auto_fallback", checked)}
                className="data-[state=checked]:bg-purple-600"
              />
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Cache Time (min)</Label>
              <Input
                type="number"
                min={1}
                max={1440}
                value={settings.ai_cache_time}
                onChange={(e) => updateSetting("ai_cache_time", parseInt(e.target.value) || 60)}
                className="h-12 text-xl font-bold border-slate-200 rounded-xl text-center"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Retry Attempts</Label>
              <Input
                type="number"
                min={0}
                max={10}
                value={settings.ai_retry_attempts}
                onChange={(e) => updateSetting("ai_retry_attempts", parseInt(e.target.value) || 3)}
                className="h-12 text-xl font-bold border-slate-200 rounded-xl text-center"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Timeout (sec)</Label>
              <Input
                type="number"
                min={10}
                max={300}
                value={settings.ai_timeout}
                onChange={(e) => updateSetting("ai_timeout", parseInt(e.target.value) || 60)}
                className="h-12 text-xl font-bold border-slate-200 rounded-xl text-center"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Health Check (min)</Label>
              <Input
                type="number"
                min={1}
                max={60}
                value={settings.ai_health_check_interval}
                onChange={(e) => updateSetting("ai_health_check_interval", parseInt(e.target.value) || 5)}
                className="h-12 text-xl font-bold border-slate-200 rounded-xl text-center"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Debug & Advanced */}
      <Card className="border-slate-200 shadow-sm rounded-2xl overflow-hidden">
        <CardHeader className="border-b border-slate-100 bg-slate-50/50 p-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-100 rounded-xl">
              <Bug className="h-5 w-5 text-purple-600" />
            </div>
            <div>
              <CardTitle className="text-lg font-bold text-slate-900">Debug & Advanced</CardTitle>
              <p className="text-sm text-slate-500">Developer options and legacy settings</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-6 space-y-6">
          <div className="flex items-center justify-between p-4 bg-white border border-slate-100 rounded-xl">
            <div className="space-y-1">
              <Label className="text-sm font-bold text-slate-700">Debug Mode</Label>
              <p className="text-xs text-slate-400">Enable verbose logging for AI requests</p>
            </div>
            <Switch
              checked={settings.ai_debug_mode}
              onCheckedChange={(checked) => updateSetting("ai_debug_mode", checked)}
              className="data-[state=checked]:bg-amber-500"
            />
          </div>

          <div className="space-y-3">
            <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Legacy API Key</Label>
            <Input
              type="password"
              value={settings.ai_api_key}
              onChange={(e) => updateSetting("ai_api_key", e.target.value)}
              placeholder="sk-... (fallback key)"
              className="h-12 font-mono border-slate-200 rounded-xl bg-slate-50/30"
            />
            <p className="text-xs text-slate-400 italic">Used as fallback when no provider-specific keys are configured</p>
          </div>

          {/* Prompt Templates */}
          <div className="pt-4 border-t border-slate-100 space-y-4">
            <h4 className="text-sm font-bold text-slate-700">Default Prompt Templates</h4>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Extraction Prompt</Label>
                <textarea
                  className="w-full min-h-[120px] rounded-xl border border-slate-200 p-3 text-xs font-mono text-slate-700 resize-y focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500/50 bg-white"
                  value={settings.ai_extraction_prompt}
                  onChange={(e) => updateSetting("ai_extraction_prompt", e.target.value)}
                  placeholder="Extract all exam questions from the following text..."
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Generation Prompt</Label>
                <textarea
                  className="w-full min-h-[120px] rounded-xl border border-slate-200 p-3 text-xs font-mono text-slate-700 resize-y focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500/50 bg-white"
                  value={settings.ai_generation_prompt}
                  onChange={(e) => updateSetting("ai_generation_prompt", e.target.value)}
                  placeholder="Based on the following educational content, generate exam questions..."
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Save */}
      <div className="flex justify-end">
        <Button
          onClick={saveSettings}
          disabled={saving}
          className="bg-purple-600 hover:bg-purple-700 text-white font-bold px-8 h-12 rounded-xl shadow-lg shadow-purple-200"
        >
          {saving ? (
            <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Save className="h-4 w-4 mr-2" />
          )}
          {saving ? "Saving..." : "Save General Settings"}
        </Button>
      </div>
    </div>
  );
}
