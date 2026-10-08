"use client";

import React, { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Pagination, PageSizeSelector } from "@/components/ui/pagination";
import { useAdminSettings } from "@/hooks/use-admin-settings";
import { RefreshCw, Save, Send, Pencil } from "lucide-react";
import { telegramApi } from "@/lib/telegram-api";
import { categoryApi, type ExamCategory } from "@/lib/api";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function TelegramSettingsPage() {
  const { settings, saving, saveSettings, updateSetting } = useAdminSettings();
  const [departments, setDepartments] = useState<any[]>([]);
  const [examCategories, setExamCategories] = useState<ExamCategory[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalItems, setTotalItems] = useState(0);
  const [posts, setPosts] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [editingDept, setEditingDept] = useState<any | null>(null);
  const [editForm, setEditForm] = useState<any>({});

  const fetchData = async (page: number = 1, categoryId: string = "all", limit: number = pageSize) => {
    // Fetch categories first
    categoryApi.getAll().then((data) => {
      const sorted = Array.isArray(data) ? [...data].sort((a, b) => (a.name || "").localeCompare(b.name || "")) : [];
      setExamCategories(sorted);
    });

    // Fetch departments, passing exam_category_id if not "all". The backend
    // returns the full collection with meta; we then slice to the current
    // page+size so the pagination controls show only that page's records.
    const params: any = { page, per_page: limit };
    if (categoryId !== "all") {
      params.exam_category_id = categoryId;
    }

    telegramApi.getDepartments(params).then((data) => {
      const arr = Array.isArray(data) ? data : (data?.data ?? []);
      const items = Array.isArray(arr) ? arr : [];
      const total = typeof (data?.meta?.total) === "number" ? data.meta.total : items.length;
      const lastPage = typeof (data?.meta?.last_page) === "number" ? data.meta.last_page : Math.ceil(total / limit) || 1;
      const pageItems = items.slice((page - 1) * limit, page * limit);
      setDepartments(pageItems);
      setTotalPages(lastPage);
      setTotalItems(total);
    });
    
    telegramApi.getPosts().then((data) => {
      const arr = Array.isArray(data) ? data : (data?.data ?? []);
      setPosts(Array.isArray(arr) ? arr : []);
    });
    telegramApi.getNotificationHistory({ per_page: 5 }).then((data) => {
      const arr = Array.isArray(data) ? data : (data?.data ?? []);
      setNotifications(Array.isArray(arr) ? arr : []);
    });
  };

  useEffect(() => {
    fetchData(currentPage, selectedCategoryId, pageSize);
  }, [currentPage, selectedCategoryId, pageSize]);

  const handleTest = async (deptId: string) => {
    try {
      const res = await telegramApi.testConnection(deptId);
      toast.success(res.ok ? "✅ Test successful" : "❌ Test failed");
    } catch (e) {
      toast.error("❌ Test failed");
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

  const handleSaveDept = async () => {
    try {
      await telegramApi.updateSettings(editingDept.department_id, editForm);
      toast.success("Department settings updated");
      setEditingDept(null);
      fetchData(currentPage, selectedCategoryId);
    } catch (e) {
      toast.error("Failed to update settings");
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'sent': return "text-emerald-600 bg-emerald-50 border-emerald-200";
      case 'failed': return "text-rose-600 bg-rose-50 border-rose-200";
      case 'sending': return "text-amber-600 bg-amber-50 border-amber-200";
      default: return "text-slate-600 bg-slate-50 border-slate-200";
    }
  };

  const configuredCount = departments.filter((d) => d.enabled).length;
  const totalCount = departments.length;

  return (
    <div className="space-y-8 max-w-7xl mx-auto py-8 px-4">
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
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-4 border-l-4 border-l-sky-500">
          <p className="text-sm text-slate-500">Configured Departments</p>
          <p className="text-2xl font-bold">{configuredCount} / {totalCount}</p>
        </Card>
      </div>

      <Card>
        <CardContent className="p-6 space-y-4">
          <h2 className="text-lg font-bold">Daily Department Quiz</h2>
          <Tabs value={selectedCategoryId} onValueChange={(val) => { setCurrentPage(1); setSelectedCategoryId(val); }} className="w-full">
            <TabsList className="mb-4">
              <TabsTrigger value="all">All</TabsTrigger>
              {examCategories.map((cat: ExamCategory) => (
                <TabsTrigger key={cat.id} value={cat.id.toString()}>
                  {cat.name}
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value={selectedCategoryId}>
              <table className="w-full text-sm">
                <thead className="text-left text-slate-500 border-b">
                  <tr>
                    <th className="p-2">Department</th>
                    <th className="p-2">Chat ID</th>
                    <th className="p-2">Questions/Day</th>
                    <th className="p-2">Send Time</th>
                    <th className="p-2">Status</th>
                    <th className="p-2">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {departments.map((d: any) => (
                    <tr key={d.id} className="border-b">
                      <td className="p-2">{d.department?.name}</td>
                      <td className="p-2 font-mono text-xs text-slate-500">{d.chat_id || "Not set"}</td>
                      <td className="p-2">{d.questions_per_day || 5}</td>
                      <td className="p-2 font-mono text-xs text-slate-500">{d.send_time || "N/A"}</td>
                      <td className="p-2">
                        <Badge variant="outline" className={d.enabled ? "text-emerald-700 bg-emerald-50" : "text-slate-500 bg-slate-50"}>
                          {d.enabled ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="p-2 flex gap-1">
                        <Button variant="ghost" size="sm" onClick={() => { setEditingDept(d); setEditForm(d); }}><Pencil className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="sm" onClick={() => handleTest(d.department_id)}>Test</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <div className="flex justify-between items-center mt-4">
        <PageSizeSelector
          value={pageSize}
          onChange={(size) => {
            setPageSize(size);
            setCurrentPage(1);
          }}
        />
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
          totalItems={totalItems}
          pageSize={pageSize}
        />
      </div>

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
                  <td className="p-2">
                    <Badge variant="outline" className={getStatusColor(n.status)}>{n.status}</Badge>
                  </td>
                  <td className="p-2">
                    {n.status === 'failed' && <Button variant="ghost" size="sm" onClick={() => handleRetryNotification(n.id)}>Retry</Button>}
                  </td>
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
          <div className="sr-only">
            Edit details for the selected department.
          </div>
          </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Chat ID</Label>
                <Input value={editForm.chat_id || ""} onChange={(e) => setEditForm({...editForm, chat_id: e.target.value})} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Questions Per Day</Label>
                  <Input type="number" value={editForm.questions_per_day || 5} onChange={(e) => setEditForm({...editForm, questions_per_day: parseInt(e.target.value)})} />
                </div>
                <div className="space-y-2">
                  <Label>Send Time</Label>
                  <Input type="time" value={editForm.send_time || ""} onChange={(e) => setEditForm({...editForm, send_time: e.target.value})} />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Timezone</Label>
                <Input value={editForm.timezone || "Africa/Addis_Ababa"} onChange={(e) => setEditForm({...editForm, timezone: e.target.value})} />
              </div>
              <div className="flex items-center justify-between">
                <Label>Daily Quiz Enabled</Label>
                <Switch 
                  checked={!!editForm.daily_quiz_enabled} 
                  onCheckedChange={(checked) => setEditForm({...editForm, daily_quiz_enabled: checked})} 
                />
              </div>
              <div className="flex items-center justify-between">
                <Label>New Question Notifications Enabled</Label>
                <Switch 
                  checked={!!editForm.new_question_notifications_enabled} 
                  onCheckedChange={(checked) => setEditForm({...editForm, new_question_notifications_enabled: checked})} 
                />
              </div>
              <div className="flex items-center justify-between">
                <Label>Department Configuration Enabled</Label>
                <Switch 
                  checked={!!editForm.enabled} 
                  onCheckedChange={(checked) => setEditForm({...editForm, enabled: checked})} 
                />
              </div>
            </div>
          <DialogFooter>
            <Button onClick={handleSaveDept}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
