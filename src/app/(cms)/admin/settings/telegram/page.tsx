"use client";

import React, { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAdminSettings } from "@/hooks/use-admin-settings";
import { RefreshCw, Save, Send, BookOpen, Clock, AlertCircle } from "lucide-react";
import { telegramApi } from "@/lib/telegram-api";

export default function TelegramSettingsPage() {
  const { settings, saving, saveSettings, updateSetting } = useAdminSettings();
  const [departments, setDepartments] = useState<any[]>([]);
  const [posts, setPosts] = useState<any[]>([]);

  useEffect(() => {
    telegramApi.getDepartments().then((data) => setDepartments(Array.isArray(data) ? data : (data?.data || [])));
    telegramApi.getPosts().then((data) => setPosts(Array.isArray(data) ? data : (data?.data || [])));
  }, []);

  const handleTest = async (deptId: string) => {
    try {
      const res = await telegramApi.testConnection(deptId);
      alert(res.ok ? "✅ Test successful" : "❌ Test failed");
    } catch (e) {
      alert("❌ Test failed");
    }
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto py-8 px-4">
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
          <h2 className="text-lg font-bold">Bot Configuration</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Bot Username</Label>
              <Input
                value={settings.telegram_bot_username || ""}
                onChange={(e) => updateSetting("telegram_bot_username", e.target.value)}
              />
            </div>
            {/* Bot token is omitted for security */}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-bold">Daily Department Quiz</h2>
            <Button variant="outline" size="sm">Manage Department Groups</Button>
          </div>
          
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500 border-b">
              <tr>
                <th className="p-2">Department</th>
                <th className="p-2">Chat ID</th>
                <th className="p-2">Questions/Day</th>
                <th className="p-2">Status</th>
                <th className="p-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {departments.map((d: any) => (
                <tr key={d.id} className="border-b">
                  <td className="p-2">{d.department?.name}</td>
                  <td className="p-2 font-mono text-xs">{d.chat_id}</td>
                  <td className="p-2">{d.questions_per_day || 5}</td>
                  <td className="p-2">{d.enabled ? '✅' : '❌'}</td>
                  <td className="p-2"><Button variant="ghost" size="sm" onClick={() => handleTest(d.department_id)}>Test</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6 space-y-4">
          <h2 className="text-lg font-bold">Delivery History</h2>
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500 border-b">
              <tr>
                <th className="p-2">Department</th>
                <th className="p-2">Date</th>
                <th className="p-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {posts.slice(0, 5).map((p: any) => (
                <tr key={p.id} className="border-b">
                  <td className="p-2">{p.department?.name}</td>
                  <td className="p-2">{new Date(p.scheduled_for).toLocaleDateString()}</td>
                  <td className="p-2">{p.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
