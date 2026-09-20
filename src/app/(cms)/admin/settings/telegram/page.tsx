"use client";

import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAdminSettings } from "@/hooks/use-admin-settings";
import { RefreshCw, Save, Send } from "lucide-react";

export default function TelegramSettingsPage() {
  const { settings, saving, saveSettings, updateSetting } = useAdminSettings();

  return (
    <div className="space-y-6 max-w-4xl mx-auto py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold flex items-center gap-3">
          <Send className="h-8 w-8 text-sky-600" />
          Telegram Configuration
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
              <Label>Bot Token</Label>
              <Input
                type="password"
                value={settings.telegram_bot_token || ""}
                onChange={(e) => updateSetting("telegram_bot_token", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Bot Username</Label>
              <Input
                value={settings.telegram_bot_username || ""}
                onChange={(e) => updateSetting("telegram_bot_username", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Default Channel ID</Label>
              <Input
                value={settings.telegram_default_channel_id || ""}
                onChange={(e) => updateSetting("telegram_default_channel_id", e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
