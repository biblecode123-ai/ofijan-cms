"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useAdminSettings } from "@/hooks/use-admin-settings";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  RotateCcw,
  RefreshCw,
  Save,
  Sparkles,
  ShieldAlert,
  Link2,
  MessageSquareText,
} from "lucide-react";

export default function AiSettingsPage() {
  const {
    settings,
    loading,
    saving,
    error,
    dirty,
    saveSettings,
    updateSetting,
    resetSettings,
    fetchSettings,
  } = useAdminSettings();
  const [showKey, setShowKey] = useState(false);

  if (loading) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-3">
        <RefreshCw className="h-6 w-6 animate-spin text-primary" />
        <p className="text-sm text-slate-500">Loading AI settings...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <Link href="/admin/settings">
            <Button variant="ghost" size="icon" className="rounded-xl" aria-label="Back to settings">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-violet-50 rounded-2xl">
              <Sparkles className="h-6 w-6 text-violet-600" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">AI Configuration</h1>
              <p className="text-slate-500 text-sm">
                Connect an AI provider and set the prompts used for imports
              </p>
            </div>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {dirty && (
            <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800">
              Unsaved changes
            </Badge>
          )}
          <Button variant="outline" onClick={resetSettings} disabled={!dirty || saving} className="rounded-xl">
            <RotateCcw className="h-4 w-4 mr-2" />
            Reset
          </Button>
          <Button onClick={saveSettings} disabled={saving || !dirty} className="rounded-xl">
            {saving ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>

      {error && (
        <Card className="rounded-2xl border-red-200 bg-red-50">
          <CardContent className="p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <ShieldAlert className="h-5 w-5 text-red-600 shrink-0" />
              <div>
                <p className="font-semibold text-red-900 text-sm">Could not load settings</p>
                <p className="text-xs text-red-700">{error}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={fetchSettings} className="rounded-xl">
              <RefreshCw className="h-4 w-4 mr-1.5" />
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      <Card className="rounded-2xl border-slate-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Link2 className="h-4 w-4 text-violet-600" />
            Provider connection
          </CardTitle>
          <CardDescription>
            OpenAI-compatible endpoint used for document extraction and question generation.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">API Base URL</Label>
            <Input
              value={settings.ai_base_url || ""}
              onChange={(e) => updateSetting("ai_base_url", e.target.value)}
              placeholder="https://openrouter.ai/api/v1"
              className="font-mono text-sm"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">API Key</Label>
            <div className="relative">
              <Input
                type={showKey ? "text" : "password"}
                value={settings.ai_api_key || ""}
                onChange={(e) => updateSetting("ai_api_key", e.target.value)}
                placeholder="sk-..."
                className="pr-11 font-mono text-sm"
                autoComplete="off"
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                aria-label={showKey ? "Hide API key" : "Show API key"}
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="text-xs text-slate-400">Stored in system settings. Never shown to students.</p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Model</Label>
              <Input
                value={settings.ai_model || ""}
                onChange={(e) => updateSetting("ai_model", e.target.value)}
                placeholder="deepseek/deepseek-chat"
                className="font-mono text-sm"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Timeout (s)</Label>
              <Input
                type="number"
                min="5"
                max="600"
                value={settings.ai_timeout ?? 60}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (e.target.value !== "" && !Number.isNaN(n)) updateSetting("ai_timeout", n);
                }}
                className="font-mono text-sm"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl border-slate-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <MessageSquareText className="h-4 w-4 text-violet-600" />
            Import prompts
          </CardTitle>
          <CardDescription>
            Instructions sent with import requests. Leave a prompt empty to use the built-in default.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Extraction prompt
            </Label>
            <Textarea
              rows={5}
              value={settings.ai_extraction_prompt || ""}
              onChange={(e) => updateSetting("ai_extraction_prompt", e.target.value)}
              placeholder="Extract every question, its options, and the correct answer from the document..."
            />
          </div>
          <div className="space-y-2">
            <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Generation prompt
            </Label>
            <Textarea
              rows={5}
              value={settings.ai_generation_prompt || ""}
              onChange={(e) => updateSetting("ai_generation_prompt", e.target.value)}
              placeholder="Write clear multiple-choice questions in the exam style..."
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
