"use client";

import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAdminSettings } from "@/hooks/use-admin-settings";
import { RefreshCw, Save, Sparkles } from "lucide-react";
import Link from "next/link";

export default function AiSettingsPage() {
  const { settings, saving, saveSettings, updateSetting } = useAdminSettings();

  return (
    <div className="space-y-6 max-w-4xl mx-auto py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold flex items-center gap-3">
          <Sparkles className="h-8 w-8 text-violet-600" />
          AI Configuration
        </h1>
        <Button onClick={saveSettings} disabled={saving}>
          {saving ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
          Save Changes
        </Button>
      </div>

      <Card>
        <CardContent className="p-6 space-y-4">
          <div className="grid gap-4">
            <div className="space-y-2">
              <Label>AI API Base URL</Label>
              <Input
                value={settings.ai_base_url || ""}
                onChange={(e) => updateSetting("ai_base_url", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>AI API Key</Label>
              <Input
                type="password"
                value={settings.ai_api_key || ""}
                onChange={(e) => updateSetting("ai_api_key", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>AI Model</Label>
              <Input
                value={settings.ai_model || ""}
                onChange={(e) => updateSetting("ai_model", e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
