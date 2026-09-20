"use client";

import React, { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAdminSettings } from "@/hooks/use-admin-settings";
import { RefreshCw, Save, Send, Pencil } from "lucide-react";
import { telegramApi } from "@/lib/telegram-api";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";

export default function TelegramSettingsPage() {
  const { settings, saving, saveSettings, updateSetting } = useAdminSettings();
  const [departments, setDepartments] = useState<any[]>([]);
  const [posts, setPosts] = useState<any[]>([]);
  const [editingDept, setEditingDept] = useState<any | null>(null);
  const [editForm, setEditForm] = useState<any>({});

  const [notifications, setNotifications] = useState<any[]>([]);

  const [notifications, setNotifications] = useState<any[]>([]);

  const fetchData = async () => {
    telegramApi.getDepartments().then((data) => setDepartments(Array.isArray(data) ? data : (data?.data || [])));
    telegramApi.getPosts().then((data) => setPosts(Array.isArray(data) ? data : (data?.data || [])));
    telegramApi.getNotificationHistory({ per_page: 5 }).then((data) => setNotifications(Array.isArray(data) ? data : (data?.data || [])));
  };

  const handleRetryNotification = async (notifId: string) => {
    try {
      await telegramApi.retryNotification(notifId);
      toast.success("Retry request sent");
      fetchData();
    } catch (e) {
      toast.error("Failed to retry");
    }
  };

  const handleRetryNotification = async (notifId: string) => {
    try {
      await telegramApi.retryNotification(notifId);
      toast.success("Retry request sent");
      fetchData();
    } catch (e) {
      toast.error("Failed to retry");
    }
  };

  // ... (inside JSX)

      <Card>
        <CardContent className="p-6 space-y-4">
          <h2 className="text-lg font-bold">New Question Notifications</h2>
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500 border-b">
              <tr>
                <th className="p-2">Question</th>
                <th className="p-2">Department</th>
                <th className="p-2">Status</th>
                <th className="p-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {notifications.map((n: any) => (
                <tr key={n.id} className="border-b">
                  <td className="p-2 truncate max-w-[150px]">{n.question?.question_text || "..."}</td>
                  <td className="p-2">{n.department?.name}</td>
                  <td className="p-2">{n.status}</td>
                  <td className="p-2">
                    {n.status === 'failed' && <Button variant="ghost" size="sm" onClick={() => handleRetryNotification(n.id)}>Retry</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

  useEffect(() => {
    fetchData();
  }, []);

  const handleTest = async (deptId: string) => {
    try {
      const res = await telegramApi.testConnection(deptId);
      alert(res.ok ? "✅ Test successful" : "❌ Test failed");
    } catch (e) {
      alert("❌ Test failed");
    }
  };

  const handleSaveDept = async () => {
    try {
      await telegramApi.updateSettings(editingDept.department_id, editForm);
      toast.success("Department settings updated");
      setEditingDept(null);
      fetchData();
    } catch (e) {
      toast.error("Failed to update settings");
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
                  <td className="p-2 flex gap-1">
                    <Button variant="ghost" size="sm" onClick={() => { setEditingDept(d); setEditForm(d); }}><Pencil className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="sm" onClick={() => handleTest(d.department_id)}>Test</Button>
                  </td>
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

      <Dialog open={!!editingDept} onOpenChange={() => setEditingDept(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Department Settings</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Chat ID</Label>
              <Input value={editForm.chat_id || ""} onChange={(e) => setEditForm({...editForm, chat_id: e.target.value})} />
            </div>
            <div className="space-y-2">
              <Label>Questions Per Day</Label>
              <Input type="number" value={editForm.questions_per_day || 5} onChange={(e) => setEditForm({...editForm, questions_per_day: parseInt(e.target.value)})} />
            </div>
            <div className="flex items-center justify-between">
              <Label>Enabled</Label>
              <Switch checked={editForm.enabled} onCheckedChange={(checked) => setEditForm({...editForm, enabled: checked})} />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={handleSaveDept}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Card>
        <CardContent className="p-6 space-y-4">
          <h2 className="text-lg font-bold">New Question Notifications</h2>
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500 border-b">
              <tr>
                <th className="p-2">Question</th>
                <th className="p-2">Department</th>
                <th className="p-2">Status</th>
                <th className="p-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {notifications.map((n: any) => (
                <tr key={n.id} className="border-b">
                  <td className="p-2 truncate max-w-[150px]">{n.question?.question_text || "..."}</td>
                  <td className="p-2">{n.department?.name}</td>
                  <td className="p-2">{n.status}</td>
                  <td className="p-2">
                    {n.status === 'failed' && <Button variant="ghost" size="sm" onClick={() => handleRetryNotification(n.id)}>Retry</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
