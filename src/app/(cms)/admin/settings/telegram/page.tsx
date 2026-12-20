"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Pagination, PageSizeSelector } from "@/components/ui/pagination";
import { useAdminSettings } from "@/hooks/use-admin-settings";
import {
  RefreshCw,
  Save,
  Send,
  ArrowLeft,
  Pencil,
  Eye,
  EyeOff,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Bot,
  Search,
  MessageSquare,
  Layers,
  Bell,
  RotateCcw,
  Sparkles,
  Check,
  Calendar,
  Clock,
  Radio,
  Plus,
  Trash2,
  Play,
  X,
} from "lucide-react";
import { telegramApi } from "@/lib/telegram-api";
import { categoryApi, type ExamCategory } from "@/lib/api";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function TelegramSettingsPage() {
  const { settings, saving, saveSettings, updateSetting } = useAdminSettings();
  const [allDepartments, setAllDepartments] = useState<any[]>([]);
  const [examCategories, setExamCategories] = useState<ExamCategory[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [posts, setPosts] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [activeActivityTab, setActiveActivityTab] = useState<string>("notifications");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Bot test states
  const [showBotToken, setShowBotToken] = useState(false);
  const [testingBotToken, setTestingBotToken] = useState(false);
  const [botTestResult, setBotTestResult] = useState<{
    success: boolean;
    bot?: { username?: string; first_name?: string };
    message?: string;
  } | null>(null);

  // Row action states
  const [testingDeptId, setTestingDeptId] = useState<string | number | null>(null);
  const [sendingNowDeptId, setSendingNowDeptId] = useState<string | number | null>(null);
  const [retryingNotifId, setRetryingNotifId] = useState<string | number | null>(null);
  const [retryingPostId, setRetryingPostId] = useState<string | number | null>(null);

  // Edit Department Dialog state
  const [editingDept, setEditingDept] = useState<any | null>(null);
  const [isEditingGlobal, setIsEditingGlobal] = useState(false);
  const [editForm, setEditForm] = useState<any>({});
  const [savingDept, setSavingDept] = useState(false);

  // Scheduled Post Dialog & Action States
  const [isPostDialogOpen, setIsPostDialogOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<any | null>(null);
  const [postForm, setPostForm] = useState<any>({
    title: "",
    message: "",
    chat_id: "",
    department_id: "none",
    post_type: "message",
    poll_options: ["", ""],
    correct_option_id: 0,
    scheduled_at: "",
    timezone: "Africa/Addis_Ababa",
    status: "scheduled",
  });
  const [savingPost, setSavingPost] = useState(false);
  const [publishingPostId, setPublishingPostId] = useState<string | number | null>(null);
  const [cancelingPostId, setCancelingPostId] = useState<string | number | null>(null);

  // Keep a raw unfiltered master list so client-side tab filtering is always accurate
  const [allDepartmentsRaw, setAllDepartmentsRaw] = useState<any[]>([]);

  const fetchData = useCallback(
    async () => {
      try {
        setLoading(true);

        // Fetch categories
        categoryApi.getAll().then((data) => {
          const sorted = Array.isArray(data)
            ? [...data].sort((a, b) => (a.name || "").localeCompare(b.name || ""))
            : [];
          setExamCategories(sorted);
        }).catch((err) => {
          console.warn("Failed to fetch exam categories:", err);
        });

        // Always fetch ALL departments (no category filter) so client-side tab
        // filtering is accurate and never depends on backend query-param support.
        const deptPromise = telegramApi.getDepartments({ per_page: 500 }).then((data) => {
          const arr = Array.isArray(data) ? data : data?.data ?? [];
          const items = Array.isArray(arr) ? arr : [];
          setAllDepartmentsRaw(items);
          setAllDepartments(items); // also set this so metrics stay live
        }).catch((err) => {
          console.error("Failed to fetch departments:", err);
          setAllDepartmentsRaw([]);
          setAllDepartments([]);
        });

        // Fetch posts
        const postsPromise = telegramApi.getPosts().then((data) => {
          const arr = Array.isArray(data) ? data : data?.data ?? [];
          setPosts(Array.isArray(arr) ? arr : []);
        }).catch((err) => {
          console.warn("Failed to fetch telegram posts:", err);
          setPosts([]);
        });

        // Fetch notification history
        const notifsPromise = telegramApi.getNotificationHistory({ per_page: 10 }).then((data) => {
          const arr = Array.isArray(data) ? data : data?.data ?? [];
          setNotifications(Array.isArray(arr) ? arr : []);
        }).catch((err) => {
          console.warn("Failed to fetch notifications:", err);
          setNotifications([]);
        });

        await Promise.allSettled([deptPromise, postsPromise, notifsPromise]);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    // stable — no deps needed; always fetches everything fresh
    []
  );

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Re-fetch on pageSize change only (category change is handled client-side)
  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageSize]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    toast.success("Telegram data refreshed");
  };

  const handleTestBotToken = async () => {
    const token = settings.telegram_bot_token?.trim();
    if (!token) {
      toast.error("Please enter a Telegram Bot Token first");
      return;
    }

    try {
      setTestingBotToken(true);
      setBotTestResult(null);
      const res = await telegramApi.testBotToken(token);
      if (res?.ok || res?.success) {
        setBotTestResult({
          success: true,
          bot: res.bot,
          message: res.bot?.username
            ? `Connected as @${res.bot.username} (${res.bot.first_name || "Bot"})`
            : "Bot token verified successfully!",
        });
        toast.success(
          res.bot?.username
            ? `✅ Connected to @${res.bot.username}`
            : "✅ Telegram bot connection verified!"
        );
      } else {
        const errorMsg = res?.error || "Bot token rejected by Telegram API";
        setBotTestResult({
          success: false,
          message: errorMsg,
        });
        toast.error(`❌ Verification failed: ${errorMsg}`);
      }
    } catch (e: any) {
      const msg = e?.message || "Failed to reach Telegram API";
      setBotTestResult({
        success: false,
        message: msg,
      });
      toast.error(`❌ Connection test failed: ${msg}`);
    } finally {
      setTestingBotToken(false);
    }
  };


  const handleTestDepartment = async (dept: any) => {
    const deptId = dept?.department_id || dept?.id;
    if (!deptId) return;

    const botToken = (dept.telegram_bot_token || dept.bot_token || settings.telegram_bot_token || "").trim();
    if (!botToken) {
      toast.error("❌ No Telegram Bot Token configured. Please enter and save a bot token first.");
      return;
    }

    try {
      setTestingDeptId(deptId);
      const res = await telegramApi.testConnection(deptId, botToken);
      if (res?.ok !== false && res?.success !== false) {
        toast.success(res?.message || `✅ Test passed for ${dept.department?.name || dept.name || "Department"}`);
      } else {
        toast.error(`❌ Test failed: ${res?.error || res?.message || "Bot cannot send to specified Chat ID"}`);
      }
    } catch (e: any) {
      toast.error(`❌ Test failed: ${e?.message || "Could not reach Telegram"}`);
    } finally {
      setTestingDeptId(null);
    }
  };

  const handleSendNow = async (dept: any) => {
    const deptId = dept?.department_id || dept?.id;
    if (!deptId) return;

    const botToken = (dept.telegram_bot_token || dept.bot_token || settings.telegram_bot_token || "").trim();
    if (!botToken) {
      toast.error("❌ No Telegram Bot Token configured. Please enter and save a bot token first.");
      return;
    }
    if (!dept.chat_id) {
      toast.error("❌ No Chat ID configured for this department. Edit it and add a Chat ID first.");
      return;
    }

    try {
      setSendingNowDeptId(deptId);
      const deptName = dept.department?.name || dept.name || "Department";
      const res = await telegramApi.sendNow(deptId, {
        telegram_bot_token: botToken,
        chat_id: dept.chat_id,
        department_name: deptName,
        exam_category_id: dept.exam_category_id || dept.department?.exam_category_id,
      });
      if (res?.ok || res?.success) {
        toast.success(res?.message || `✅ Question sent to ${deptName}'s Telegram group!`);
      } else {
        toast.error(`❌ Send failed: ${res?.error || res?.message || "Could not dispatch question"}`);
      }
    } catch (e: any) {
      toast.error(`❌ Send failed: ${e?.message || "Could not reach server"}`);
    } finally {
      setSendingNowDeptId(null);
    }
  };

  const handleRetryNotification = async (notifId: string | number) => {
    try {
      setRetryingNotifId(notifId);
      await telegramApi.retryNotification(notifId);
      toast.success("Notification retry queued successfully");
      fetchData();
    } catch (e: any) {
      toast.error(`Failed to retry notification: ${e?.message || "Server error"}`);
    } finally {
      setRetryingNotifId(null);
    }
  };

  const handleRetryPost = async (postId: string | number) => {
    try {
      setRetryingPostId(postId);
      await telegramApi.retryPost(postId);
      toast.success("Post retry queued successfully");
      fetchData();
    } catch (e: any) {
      toast.error(`Failed to retry post: ${e?.message || "Server error"}`);
    } finally {
      setRetryingPostId(null);
    }
  };

  const handleOpenEdit = (dept: any) => {
    setEditingDept(dept);
    setEditForm({
      chat_id: dept.chat_id || "",
      questions_per_day: dept.questions_per_day ?? 5,
      send_time: dept.send_time || "08:00",
      timezone: dept.timezone || "Africa/Addis_Ababa",
      daily_quiz_enabled: dept.daily_quiz_enabled !== undefined ? !!dept.daily_quiz_enabled : true,
      new_question_notifications_enabled:
        dept.new_question_notifications_enabled !== undefined
          ? !!dept.new_question_notifications_enabled
          : true,
      enabled: dept.enabled !== undefined ? !!dept.enabled : true,
    });
  };

  const handleSaveDept = async () => {
    if (!editingDept) return;
    const deptId = editingDept.department_id || editingDept.id;

    try {
      setSavingDept(true);
      const res: any = await telegramApi.updateSettings(deptId, editForm);
      if (res?.backend_synced === false) {
        toast.warning("Saved in the CMS. The backend copy couldn't be updated, but the scheduler will use these settings.");
      } else {
        toast.success("Department Telegram settings updated successfully");
      }
      setEditingDept(null);
      fetchData();
    } catch (e: any) {
      toast.error(`Failed to update department: ${e?.message || "Server error"}`);
    } finally {
      setSavingDept(false);
    }
  };

  const handleOpenCreatePost = () => {
    setEditingPost(null);
    const inOneHour = new Date(Date.now() + 60 * 60 * 1000);
    const tzOffsetMs = inOneHour.getTimezoneOffset() * 60000;
    const localIso = new Date(inOneHour.getTime() - tzOffsetMs).toISOString().slice(0, 16);

    setPostForm({
      title: "",
      message: "",
      chat_id: settings.telegram_default_channel_id || "",
      department_id: "none",
      post_type: "message",
      poll_options: ["", ""],
      correct_option_id: 0,
      scheduled_at: localIso,
      timezone: "Africa/Addis_Ababa",
      status: "scheduled",
    });
    setIsPostDialogOpen(true);
  };

  const handleOpenEditPost = (p: any) => {
    setEditingPost(p);
    let formattedDate = "";
    if (p.scheduled_at) {
      try {
        const d = new Date(p.scheduled_at);
        const tzOffsetMs = d.getTimezoneOffset() * 60000;
        formattedDate = new Date(d.getTime() - tzOffsetMs).toISOString().slice(0, 16);
      } catch {
        formattedDate = p.scheduled_at;
      }
    }

    setPostForm({
      title: p.title || "",
      message: p.message || "",
      chat_id: p.chat_id || "",
      department_id: p.department_id ? String(p.department_id) : "none",
      post_type: p.post_type || "message",
      poll_options: Array.isArray(p.poll_options) && p.poll_options.length > 0 ? p.poll_options : ["", ""],
      correct_option_id: typeof p.correct_option_id === "number" ? p.correct_option_id : 0,
      scheduled_at: formattedDate,
      timezone: p.timezone || "Africa/Addis_Ababa",
      status: p.status || "scheduled",
    });
    setIsPostDialogOpen(true);
  };

  const handleSavePost = async () => {
    if (!postForm.title?.trim()) {
      toast.error("Please provide a title for the post");
      return;
    }
    if (!postForm.chat_id?.trim()) {
      toast.error("Please configure a target Telegram Chat ID or Channel");
      return;
    }
    if (!postForm.message?.trim() && postForm.post_type !== "quiz") {
      toast.error("Please enter the message content");
      return;
    }

    try {
      setSavingPost(true);
      const payload: any = {
        ...postForm,
        department_id: postForm.department_id === "none" ? null : postForm.department_id,
        scheduled_at: postForm.scheduled_at ? new Date(postForm.scheduled_at).toISOString() : new Date().toISOString(),
      };

      if (editingPost) {
        await telegramApi.updatePost(editingPost.id, payload);
        toast.success("Scheduled post updated successfully");
      } else {
        await telegramApi.createPost(payload);
        toast.success(payload.status === "scheduled" ? "Post scheduled successfully" : "Post draft saved successfully");
      }

      setIsPostDialogOpen(false);
      setEditingPost(null);
      fetchData();
    } catch (e: any) {
      toast.error(`Failed to save post: ${e?.message || "Server error"}`);
    } finally {
      setSavingPost(false);
    }
  };

  const handleCancelPost = async (postId: string | number) => {
    try {
      setCancelingPostId(postId);
      await telegramApi.cancelPost(postId);
      toast.success("Scheduled post canceled successfully");
      fetchData();
    } catch (e: any) {
      toast.error(`Failed to cancel post: ${e?.message || "Server error"}`);
    } finally {
      setCancelingPostId(null);
    }
  };

  const handlePublishNowPost = async (postId: string | number) => {
    try {
      setPublishingPostId(postId);
      const res = await telegramApi.publishNowPost(postId);
      if (res?.ok || res?.success) {
        toast.success("Post published to Telegram successfully!");
      } else {
        toast.error(`Publish failed: ${res?.error || "Error dispatching to Telegram"}`);
      }
      fetchData();
    } catch (e: any) {
      toast.error(`Publish failed: ${e?.message || "Server error"}`);
    } finally {
      setPublishingPostId(null);
    }
  };

  const handleDeletePost = async (postId: string | number) => {
    if (!confirm("Are you sure you want to delete this post?")) return;
    try {
      await telegramApi.deletePost(postId);
      toast.success("Post deleted successfully");
      fetchData();
    } catch (e: any) {
      toast.error(`Failed to delete post: ${e?.message || "Server error"}`);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case "sent":
      case "delivered":
      case "active":
      case "success":
      case "published":
        return "text-emerald-700 bg-emerald-50 border-emerald-200";
      case "failed":
      case "error":
        return "text-rose-700 bg-rose-50 border-rose-200";
      case "sending":
      case "pending":
      case "processing":
      case "queued":
        return "text-amber-700 bg-amber-50 border-amber-200";
      case "scheduled":
        return "text-sky-700 bg-sky-50 border-sky-200";
      case "draft":
        return "text-slate-600 bg-slate-100 border-slate-200";
      case "canceled":
      case "cancelled":
        return "text-slate-500 bg-slate-50 border-slate-200";
      default:
        return "text-slate-700 bg-slate-50 border-slate-200";
    }
  };

  // Filtered departments for table display based on Exam Category tab AND search query
  const filteredDepartments = useMemo(() => {
    let list = allDepartmentsRaw.length > 0 ? allDepartmentsRaw : allDepartments;

    // 1. Filter by Exam Category Tab
    if (selectedCategoryId && selectedCategoryId !== "all") {
      list = list.filter((d: any) => {
        const catId =
          d.exam_category_id ??
          d.department?.exam_category_id ??
          d.category_id ??
          d.department?.category_id;
        return String(catId) === String(selectedCategoryId);
      });
    }

    // 2. Filter by Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((d: any) => {
        const name = (d.department?.name || d.name || "").toLowerCase();
        const code = (d.department?.code || d.code || "").toLowerCase();
        const chatId = String(d.chat_id || "").toLowerCase();
        return name.includes(q) || code.includes(q) || chatId.includes(q);
      });
    }

    // Sort: Active (enabled=true) first, then Inactive (enabled=false)
    return [...list].sort((a: any, b: any) => {
      if (a.enabled === b.enabled) return 0;
      return a.enabled ? -1 : 1;
    });
  }, [allDepartmentsRaw, allDepartments, selectedCategoryId, searchQuery]);

  // Paginated departments
  const paginatedDepartments = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredDepartments.slice(start, start + pageSize);
  }, [filteredDepartments, currentPage, pageSize]);

  // Overall metric calculations
  const totalItems = filteredDepartments.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const configuredCount = allDepartments.filter((d) => d.enabled && d.chat_id).length;
  const activeQuizzesCount = allDepartments.filter((d) => d.daily_quiz_enabled && d.chat_id).length;

  return (
    <div className="space-y-8 max-w-7xl mx-auto py-8 px-4 sm:px-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <Link
            href="/admin/settings"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Settings
          </Link>
          <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-3 text-slate-900">
            <span className="p-2 rounded-xl bg-sky-50 text-sky-600 border border-sky-100 shadow-sm">
              <Send className="h-7 w-7" />
            </span>
            Telegram Settings & Automation
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Configure bot tokens, channels, daily scheduled quizzes, and new question notifications.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={handleRefresh}
            disabled={loading || refreshing}
            className="flex items-center gap-2"
          >
            <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
            <span>Refresh</span>
          </Button>
          <Button
            onClick={saveSettings}
            disabled={saving}
            className="bg-sky-600 hover:bg-sky-700 text-white shadow-sm flex items-center gap-2"
          >
            {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>Save Settings</span>
          </Button>
        </div>
      </div>

      {/* Auto-Scheduler Banner */}
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex items-center gap-2 text-emerald-700 shrink-0">
          <Radio className="h-5 w-5 animate-pulse" />
          <span className="font-bold text-sm">Auto-Scheduler Active</span>
        </div>
        <p className="text-xs text-emerald-800 leading-relaxed">
          Questions are posted <strong>automatically, once a day</strong> per department — no
          "Send Now" click needed. At each department&apos;s <strong>Send Time</strong> (in its
          <strong> Timezone</strong>) the scheduler sends <em>Questions Per Day</em> questions
          (max 20), rotating so the same questions aren&apos;t repeated. If the server was down at
          the send time, it catches up within 3 hours. This needs a server cron job calling
          <code className="mx-1">/api/cron/telegram-quiz</code> every minute with the
          <code className="mx-1">CRON_SECRET</code>. Use <em>Send Now</em> on a department to test.
        </p>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border border-slate-200 shadow-xs hover:border-slate-300 transition-colors">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Bot Connection</p>
              <div className="mt-2 flex items-center gap-2">
                {settings.telegram_bot_token ? (
                  <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 flex items-center gap-1.5 font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {settings.telegram_bot_username ? `@${settings.telegram_bot_username}` : "Token configured"}
                  </Badge>
                ) : (
                  <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 flex items-center gap-1.5 font-medium">
                    <AlertCircle className="h-3.5 w-3.5" />
                    Not Configured
                  </Badge>
                )}
              </div>
            </div>
            <div className="p-3 bg-sky-50 text-sky-600 rounded-xl">
              <Bot className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 shadow-xs hover:border-slate-300 transition-colors">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Department Targets</p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-slate-900">{configuredCount}</span>
                <span className="text-xs text-slate-500">of {filteredDepartments.length} on page</span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">{totalItems} departments total</p>
            </div>
            <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
              <Layers className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 shadow-xs hover:border-slate-300 transition-colors">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Active Daily Quizzes</p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-emerald-600">{activeQuizzesCount}</span>
                <span className="text-xs text-slate-500">channels scheduled</span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">Automated daily dispatch</p>
            </div>
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
              <Radio className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 shadow-xs hover:border-slate-300 transition-colors">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Recent Activity</p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-slate-900">{notifications.length + posts.length}</span>
                <span className="text-xs text-slate-500">events logged</span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">{notifications.length} alerts, {posts.length} posts</p>
            </div>
            <div className="p-3 bg-purple-50 text-purple-600 rounded-xl">
              <Bell className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Global Bot & Channel Configuration */}
      <Card className="border border-slate-200 shadow-sm">
        <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <CardTitle className="text-lg font-bold flex items-center gap-2 text-slate-900">
                <Bot className="h-5 w-5 text-sky-600" />
                Global Bot & Channel Configuration
              </CardTitle>
              <CardDescription className="text-xs text-slate-500 mt-0.5">
                Set the bot token and username used to dispatch automated quiz messages.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              {isEditingGlobal ? (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsEditingGlobal(false)}
                    className="text-slate-600 hover:text-slate-900"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      saveSettings();
                      setIsEditingGlobal(false);
                    }}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    <Save className="h-3.5 w-3.5 mr-1.5" />
                    Save
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditingGlobal(true)}
                  className="border-slate-300 text-slate-700 hover:bg-slate-50"
                >
                  <Pencil className="h-3.5 w-3.5 mr-1.5" />
                  Edit
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleTestBotToken}
                disabled={testingBotToken || !settings.telegram_bot_token}
                className="border-sky-200 text-sky-700 hover:bg-sky-50"
              >
                {testingBotToken ? (
                  <RefreshCw className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 mr-1.5 text-sky-500" />
                )}
                Test Bot Handshake
              </Button>
            </div>

          </div>
        </CardHeader>
        <CardContent className="p-6 space-y-6">
          {botTestResult && (
            <div
              className={cn(
                "p-3 rounded-lg border text-sm flex items-center gap-2.5",
                botTestResult.success
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                  : "bg-rose-50 text-rose-800 border-rose-200"
              )}
            >
              {botTestResult.success ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
              ) : (
                <XCircle className="h-5 w-5 text-rose-600 shrink-0" />
              )}
              <span className="font-medium">{botTestResult.message}</span>
            </div>
          )}

          <div className="grid gap-6 md:grid-cols-2">
            {/* Bot Token */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold text-slate-700 flex items-center justify-between">
                <span>Telegram Bot Token</span>
                <span className="text-[11px] font-normal text-slate-400">From @BotFather</span>
              </Label>
              <div className="relative">
                  <Input
                    type={showBotToken ? "text" : "password"}
                    placeholder="e.g. 123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ"
                    value={settings.telegram_bot_token || ""}
                    onChange={(e) => updateSetting("telegram_bot_token", e.target.value)}
                    className="pr-10 font-mono text-xs"
                    disabled={!isEditingGlobal}
                  />

                <button
                  type="button"
                  onClick={() => setShowBotToken(!showBotToken)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 transition-colors"
                  aria-label={showBotToken ? "Hide bot token" : "Show bot token"}
                >
                  {showBotToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="text-[11px] text-slate-500">
                The primary HTTP API token used by the system to dispatch automated messages.
              </p>
            </div>

            {/* Bot Username */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold text-slate-700">Bot Username</Label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-xs text-slate-400 font-mono">@</span>
                <Input
                  placeholder="OfijanBot"
                  value={(settings.telegram_bot_username || "").replace(/^@/, "")}
                  onChange={(e) => updateSetting("telegram_bot_username", e.target.value.replace(/^@/, ""))}
                  className="pl-7"
                />
              </div>
              <p className="text-[11px] text-slate-500">
                Public Telegram username of your bot (without leading @).
              </p>
            </div>


          </div>
        </CardContent>
      </Card>

      {/* Daily Department Quiz Configuration */}
      <Card className="border border-slate-200 shadow-sm">
        <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-lg font-bold flex items-center gap-2 text-slate-900">
                <Radio className="h-5 w-5 text-sky-600" />
                Department Daily Quizzes & Notifications
              </CardTitle>
              <CardDescription className="text-xs text-slate-500 mt-0.5">
                Manage automated daily quizzes and question release alerts mapped per department.
              </CardDescription>
            </div>
            <div className="relative w-full md:w-72">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search departments or chat IDs..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 text-xs"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          {/* Exam Category Tabs */}
          <Tabs
            value={selectedCategoryId}
            onValueChange={(val) => {
              setCurrentPage(1);
              setSelectedCategoryId(val);
            }}
            className="w-full"
          >
            <div className="overflow-x-auto pb-2 scrollbar-thin">
              <TabsList className="h-9 p-1 inline-flex w-max min-w-full justify-start bg-slate-100">
                <TabsTrigger value="all" className="text-xs px-3 py-1">
                  All Categories
                </TabsTrigger>
                {examCategories.map((cat: ExamCategory) => (
                  <TabsTrigger key={cat.id} value={cat.id.toString()} className="text-xs px-3 py-1">
                    {cat.name}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>

            <TabsContent value={selectedCategoryId} className="mt-4">
              <div className="border border-slate-200 rounded-lg overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <table data-testid="departments-table" className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider">
                      <tr>
                        <th className="py-3 px-4">Department</th>
                        <th className="py-3 px-4">Telegram Chat / Channel ID</th>
                        <th className="py-3 px-4">Daily Schedule</th>
                        <th className="py-3 px-4">Features</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {loading ? (
                        <tr>
                          <td colSpan={6} className="py-12 text-center text-slate-400">
                            <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2 text-sky-600" />
                            Loading department settings...
                          </td>
                        </tr>
                      ) : filteredDepartments.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-12 text-center text-slate-400">
                            <Radio className="h-8 w-8 mx-auto mb-2 text-slate-300" />
                            <p className="font-medium text-slate-600">No departments found</p>
                            <p className="text-xs text-slate-400 mt-1">
                              {searchQuery
                                ? `No departments match "${searchQuery}"`
                                : "No departments configured for this category."}
                            </p>
                          </td>
                        </tr>
                      ) : (
                        paginatedDepartments.map((d: any) => {
                          const deptName = d.department?.name || d.name || `Department #${d.department_id || d.id}`;
                          const deptId = d.department_id || d.id;
                          const isTesting = testingDeptId === deptId;

                          return (
                            <tr key={d.department_id || d.id || deptName} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-3 px-4">
                                <div className="font-medium text-slate-900">{deptName}</div>
                                {d.department?.code && (
                                  <span className="text-[11px] text-slate-400 font-mono">
                                    {d.department.code}
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4">
                                {d.chat_id ? (
                                  <code className="text-xs px-2 py-1 bg-slate-100 rounded text-slate-700 font-mono">
                                    {d.chat_id}
                                  </code>
                                ) : (
                                  <span className="text-xs text-amber-600 italic">Not configured</span>
                                )}
                              </td>
                              <td className="py-3 px-4">
                                <div className="text-xs text-slate-700 font-medium">
                                  {d.questions_per_day || 5} questions / day
                                </div>
                                <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                                  <Clock className="h-3 w-3" />
                                  <span>{d.send_time || "08:00"}</span>
                                  <span className="text-slate-400">({d.timezone || "Africa/Addis_Ababa"})</span>
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex flex-wrap gap-1">
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      "text-[10px] px-1.5 py-0.5",
                                      d.daily_quiz_enabled
                                        ? "bg-sky-50 text-sky-700 border-sky-200"
                                        : "bg-slate-50 text-slate-400 border-slate-200"
                                    )}
                                  >
                                    Daily Quiz: {d.daily_quiz_enabled ? "ON" : "OFF"}
                                  </Badge>
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      "text-[10px] px-1.5 py-0.5",
                                      d.new_question_notifications_enabled
                                        ? "bg-purple-50 text-purple-700 border-purple-200"
                                        : "bg-slate-50 text-slate-400 border-slate-200"
                                    )}
                                  >
                                    Alerts: {d.new_question_notifications_enabled ? "ON" : "OFF"}
                                  </Badge>
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    "font-medium",
                                    d.enabled
                                      ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                                      : "text-slate-500 bg-slate-50 border-slate-200"
                                  )}
                                >
                                  {d.enabled ? "Active" : "Inactive"}
                                </Badge>
                              </td>
                              <td className="py-3 px-4 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleOpenEdit(d)}
                                    className="h-8 px-2.5 text-xs"
                                  >
                                    <Pencil className="h-3.5 w-3.5 mr-1" />
                                    Edit
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleTestDepartment(d)}
                                    disabled={isTesting || !d.chat_id}
                                    className="h-8 px-2.5 text-xs text-sky-700 hover:text-sky-800 hover:bg-sky-50"
                                  >
                                    {isTesting ? (
                                      <RefreshCw className="h-3.5 w-3.5 animate-spin mr-1" />
                                    ) : (
                                      <Send className="h-3.5 w-3.5 mr-1" />
                                    )}
                                    Test
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleSendNow(d)}
                                    disabled={sendingNowDeptId === deptId || !d.chat_id}
                                    className="h-8 px-2.5 text-xs text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 disabled:opacity-40"
                                    title={!d.chat_id ? "No Chat ID configured" : "Send a quiz question to this group now"}
                                  >
                                    {sendingNowDeptId === deptId ? (
                                      <RefreshCw className="h-3.5 w-3.5 animate-spin mr-1" />
                                    ) : (
                                      <Sparkles className="h-3.5 w-3.5 mr-1" />
                                    )}
                                    Send Now
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </TabsContent>
          </Tabs>

          {/* Pagination Controls */}
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4 pt-4 border-t border-slate-100">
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
        </CardContent>
      </Card>

      {/* Broadcast Activity Tabs (New Question Notifications & Quiz Posts) */}
      <Card className="border border-slate-200 shadow-sm">
        <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-4">
          <CardTitle className="text-lg font-bold flex items-center gap-2 text-slate-900">
            <MessageSquare className="h-5 w-5 text-sky-600" />
            Recent Telegram Dispatch Activity
          </CardTitle>
          <CardDescription className="text-xs text-slate-500 mt-0.5">
            Monitor real-time delivery logs for new question notifications and scheduled channel broadcasts.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6">
          <Tabs value={activeActivityTab} onValueChange={setActiveActivityTab} className="w-full">
            <TabsList className="mb-4">
              <TabsTrigger value="notifications" className="text-xs flex items-center gap-1.5">
                <Bell className="h-3.5 w-3.5" />
                New Question Alerts ({notifications.length})
              </TabsTrigger>
              <TabsTrigger value="posts" className="text-xs flex items-center gap-1.5">
                <Send className="h-3.5 w-3.5" />
                Channel Quiz Posts ({posts.length})
              </TabsTrigger>
            </TabsList>

            {/* Tab 1: New Question Notifications */}
            <TabsContent value="notifications">
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table data-testid="notifications-table" className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Question Preview</th>
                      <th className="py-3 px-4">Department</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Timestamp</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-400 text-xs">
                          No recent question notifications recorded.
                        </td>
                      </tr>
                    ) : (
                      notifications.map((n: any) => {
                        const isRetrying = retryingNotifId === n.id;
                        const questionText =
                          n.question?.question_text || n.question?.title || n.message || "Question notification";

                        return (
                          <tr key={n.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3 px-4 max-w-xs truncate text-slate-800 font-medium text-xs">
                              {questionText}
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600">
                              {n.department?.name || "General"}
                            </td>
                            <td className="py-3 px-4">
                              <Badge variant="outline" className={cn("capitalize text-xs font-medium", getStatusColor(n.status))}>
                                {n.status || "Unknown"}
                              </Badge>
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-400 font-mono">
                              {n.created_at ? new Date(n.created_at).toLocaleString() : "Recently"}
                            </td>
                            <td className="py-3 px-4 text-right">
                              {n.status === "failed" && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleRetryNotification(n.id)}
                                  disabled={isRetrying}
                                  className="h-7 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                                >
                                  {isRetrying ? (
                                    <RefreshCw className="h-3 w-3 animate-spin mr-1" />
                                  ) : (
                                    <RotateCcw className="h-3 w-3 mr-1" />
                                  )}
                                  Retry
                                </Button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </TabsContent>

            {/* Tab 2: Channel Quiz Posts */}
            <TabsContent value="posts">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Scheduled Posts & Channel Broadcasts</h3>
                  <p className="text-xs text-slate-500">
                    Create, schedule, and automate posts to Telegram channels. Due posts publish automatically every minute.
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={handleOpenCreatePost}
                  className="bg-sky-600 hover:bg-sky-700 text-white flex items-center gap-1.5 h-8 text-xs shrink-0 shadow-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New Scheduled Post</span>
                </Button>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table data-testid="posts-table" className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Post / Quiz Title</th>
                      <th className="py-3 px-4">Department</th>
                      <th className="py-3 px-4">Target Channel</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Schedule / Publication Info</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {posts.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-400 text-xs">
                          No recent Telegram quiz posts recorded.
                        </td>
                      </tr>
                    ) : (
                      posts.map((p: any) => {
                        const isRetrying = retryingPostId === p.id;
                        const isPublishing = publishingPostId === p.id;
                        const isCanceling = cancelingPostId === p.id;
                        const postTitle = p.title || p.exam_title || p.text || `Quiz Broadcast #${p.id}`;

                        return (
                          <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3 px-4 max-w-xs text-slate-800 text-xs">
                              <div className="font-semibold text-slate-900 truncate">{postTitle}</div>
                              {p.message && (
                                <p className="text-[11px] text-slate-500 truncate mt-0.5">{p.message}</p>
                              )}
                              {p.last_error && (
                                <p className="text-[11px] text-rose-600 font-medium truncate mt-0.5 flex items-center gap-1">
                                  <AlertCircle className="h-3 w-3 inline shrink-0" />
                                  <span>{p.last_error}</span>
                                </p>
                              )}
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600">
                              {p.department?.name || p.department_name || "-"}
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-500 font-mono">
                              {p.chat_id || "-"}
                            </td>
                            <td className="py-3 px-4">
                              <Badge variant="outline" className={cn("capitalize text-xs font-medium", getStatusColor(p.status))}>
                                {p.status || "Unknown"}
                              </Badge>
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-500">
                              {p.status === "published" ? (
                                <div className="space-y-0.5">
                                  <div className="text-emerald-700 font-medium flex items-center gap-1">
                                    <CheckCircle2 className="h-3 w-3" />
                                    <span>Sent: {p.sent_at ? new Date(p.sent_at).toLocaleString() : "Recently"}</span>
                                  </div>
                                  {p.telegram_message_id && (
                                    <span className="text-[10px] text-slate-400 font-mono">
                                      Msg ID: #{p.telegram_message_id}
                                    </span>
                                  )}
                                </div>
                              ) : p.status === "scheduled" ? (
                                <div className="space-y-0.5">
                                  <div className="text-sky-700 font-medium flex items-center gap-1">
                                    <Clock className="h-3 w-3" />
                                    <span>Due: {p.scheduled_at ? new Date(p.scheduled_at).toLocaleString() : "-"}</span>
                                  </div>
                                  <span className="text-[10px] text-slate-400">({p.timezone || "Africa/Addis_Ababa"})</span>
                                </div>
                              ) : p.status === "failed" ? (
                                <div className="text-rose-700 font-medium flex items-center gap-1">
                                  <XCircle className="h-3 w-3" />
                                  <span>Failed (Retries: {p.retry_count || 0}/{p.max_retries || 3})</span>
                                </div>
                              ) : p.status === "processing" ? (
                                <div className="text-amber-700 font-medium flex items-center gap-1">
                                  <RefreshCw className="h-3 w-3 animate-spin" />
                                  <span>Publishing...</span>
                                </div>
                              ) : (
                                <span className="text-slate-400">
                                  {p.scheduled_at ? new Date(p.scheduled_at).toLocaleString() : "-"}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1">
                                {p.status === "failed" && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleRetryPost(p.id)}
                                    disabled={isRetrying}
                                    className="h-7 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                                  >
                                    {isRetrying ? (
                                      <RefreshCw className="h-3 w-3 animate-spin mr-1" />
                                    ) : (
                                      <RotateCcw className="h-3 w-3 mr-1" />
                                    )}
                                    Retry
                                  </Button>
                                )}
                                {(p.status === "scheduled" || p.status === "draft") && (
                                  <>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => handlePublishNowPost(p.id)}
                                      disabled={isPublishing}
                                      className="h-7 text-xs text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                                      title="Publish to Telegram now"
                                    >
                                      {isPublishing ? (
                                        <RefreshCw className="h-3 w-3 animate-spin mr-1" />
                                      ) : (
                                        <Send className="h-3 w-3 mr-1" />
                                      )}
                                      Send Now
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => handleOpenEditPost(p)}
                                      className="h-7 text-xs text-sky-600 hover:text-sky-700 hover:bg-sky-50"
                                    >
                                      <Pencil className="h-3 w-3 mr-1" />
                                      Edit
                                    </Button>
                                  </>
                                )}
                                {p.status === "scheduled" && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleCancelPost(p.id)}
                                    disabled={isCanceling}
                                    className="h-7 text-xs text-slate-500 hover:text-slate-700 hover:bg-slate-100"
                                    title="Cancel scheduled publication"
                                  >
                                    Cancel
                                  </Button>
                                )}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleDeletePost(p.id)}
                                  className="h-7 text-xs text-slate-400 hover:text-rose-600 hover:bg-rose-50 p-1"
                                  title="Delete post"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Edit Department Settings Dialog */}
      <Dialog open={!!editingDept} onOpenChange={(open) => !open && setEditingDept(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold flex items-center gap-2">
              <Pencil className="h-4 w-4 text-sky-600" />
              Edit Telegram Department Settings
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Configure Telegram chat targets, question volume, and broadcast flags for{" "}
              <span className="font-semibold text-slate-700">
                {editingDept?.department?.name || editingDept?.name || "this department"}
              </span>.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Telegram Chat / Channel ID</Label>
              <Input
                placeholder="e.g. -1001234567890 or @channel_handle"
                value={editForm.chat_id || ""}
                onChange={(e) => setEditForm({ ...editForm, chat_id: e.target.value })}
                className="font-mono text-xs"
              />
              <p className="text-[11px] text-slate-400">
                Channel ID (starts with -100) or public group/channel @handle where the bot is added as Admin.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Questions Per Day</Label>
                <Input
                  type="number"
                  min={1}
                  max={20}
                  value={editForm.questions_per_day || 5}
                  onChange={(e) => {
                    const parsed = parseInt(e.target.value, 10);
                    // Telegram allows ~20 messages per minute in a group.
                    setEditForm({ ...editForm, questions_per_day: isNaN(parsed) ? 1 : Math.min(20, Math.max(1, parsed)) });
                  }}
                  className="text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Send Time (24h)</Label>
                <Input
                  type="time"
                  value={editForm.send_time || "08:00"}
                  onChange={(e) => setEditForm({ ...editForm, send_time: e.target.value })}
                  className="text-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Timezone</Label>
              <Input
                placeholder="Africa/Addis_Ababa"
                value={editForm.timezone || "Africa/Addis_Ababa"}
                onChange={(e) => setEditForm({ ...editForm, timezone: e.target.value })}
                className="text-xs font-mono"
              />
            </div>

            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200/60">
                <div>
                  <Label className="text-xs font-semibold text-slate-800 cursor-pointer">
                    Daily Quiz Enabled
                  </Label>
                  <p className="text-[11px] text-slate-500">
                    Automatically dispatch scheduled quiz polls daily.
                  </p>
                </div>
                <Switch
                  checked={!!editForm.daily_quiz_enabled}
                  onCheckedChange={(checked) => setEditForm({ ...editForm, daily_quiz_enabled: checked })}
                />
              </div>

              <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200/60">
                <div>
                  <Label className="text-xs font-semibold text-slate-800 cursor-pointer">
                    New Question Notifications
                  </Label>
                  <p className="text-[11px] text-slate-500">
                    Broadcast to this channel whenever new questions are added.
                  </p>
                </div>
                <Switch
                  checked={!!editForm.new_question_notifications_enabled}
                  onCheckedChange={(checked) =>
                    setEditForm({ ...editForm, new_question_notifications_enabled: checked })
                  }
                />
              </div>

              <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200/60">
                <div>
                  <Label className="text-xs font-semibold text-slate-800 cursor-pointer">
                    Department Active Status
                  </Label>
                  <p className="text-[11px] text-slate-500">
                    Master toggle for this department's Telegram integrations.
                  </p>
                </div>
                <Switch
                  checked={!!editForm.enabled}
                  onCheckedChange={(checked) => setEditForm({ ...editForm, enabled: checked })}
                />
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditingDept(null)}
              disabled={savingDept}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleSaveDept}
              disabled={savingDept}
              className="bg-sky-600 hover:bg-sky-700 text-white"
            >
              {savingDept ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Check className="h-3.5 w-3.5 mr-1.5" />
                  Save Department
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create / Edit Scheduled Post Dialog */}
      <Dialog open={isPostDialogOpen} onOpenChange={setIsPostDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold flex items-center gap-2">
              <Calendar className="h-4 w-4 text-sky-600" />
              {editingPost ? "Edit Scheduled Post" : "Create Scheduled Post"}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Schedule announcements or quiz polls to publish automatically to your Telegram channel.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Title */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Post Title / Topic *</Label>
              <Input
                placeholder="e.g. Daily Biology Challenge or Midterm Reminder"
                value={postForm.title}
                onChange={(e) => setPostForm({ ...postForm, title: e.target.value })}
                className="text-xs"
              />
            </div>

            {/* Target Channel / Department */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Department / Channel Link</Label>
                <select
                  value={postForm.department_id}
                  onChange={(e) => {
                    const deptId = e.target.value;
                    let targetChat = postForm.chat_id;
                    if (deptId !== "none") {
                      const found = allDepartments.find((d) => String(d.department_id || d.id) === deptId);
                      if (found?.chat_id) {
                        targetChat = found.chat_id;
                      }
                    }
                    setPostForm({
                      ...postForm,
                      department_id: deptId,
                      chat_id: targetChat,
                    });
                  }}
                  className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-xs text-slate-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option value="none">Custom Channel (or specify Chat ID below)</option>
                  {allDepartments.map((d: any) => (
                    <option key={d.department_id || d.id} value={String(d.department_id || d.id)}>
                      {d.department?.name || d.name || "Dept"} {d.chat_id ? `(${d.chat_id})` : "(No chat ID)"}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Telegram Chat / Channel ID *</Label>
                <Input
                  placeholder="e.g. -1001234567890 or @channel"
                  value={postForm.chat_id}
                  onChange={(e) => setPostForm({ ...postForm, chat_id: e.target.value })}
                  className="font-mono text-xs"
                />
              </div>
            </div>

            {/* Post Type Selector */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Post Type</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPostForm({ ...postForm, post_type: "message" })}
                  className={cn(
                    "flex items-center justify-center gap-2 p-2.5 rounded-lg border text-xs font-medium transition-all",
                    postForm.post_type === "message"
                      ? "border-sky-500 bg-sky-50 text-sky-700 font-semibold shadow-xs"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  )}
                >
                  <MessageSquare className="h-4 w-4" />
                  Text / Announcement
                </button>
                <button
                  type="button"
                  onClick={() => setPostForm({ ...postForm, post_type: "quiz" })}
                  className={cn(
                    "flex items-center justify-center gap-2 p-2.5 rounded-lg border text-xs font-medium transition-all",
                    postForm.post_type === "quiz"
                      ? "border-sky-500 bg-sky-50 text-sky-700 font-semibold shadow-xs"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  )}
                >
                  <Sparkles className="h-4 w-4" />
                  Telegram Quiz Poll
                </button>
              </div>
            </div>

            {/* Content for Message */}
            {postForm.post_type === "message" ? (
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Message Content (Markdown supported) *</Label>
                <Textarea
                  placeholder="Write your announcement or question update here..."
                  rows={4}
                  value={postForm.message}
                  onChange={(e) => setPostForm({ ...postForm, message: e.target.value })}
                  className="text-xs font-sans"
                />
              </div>
            ) : (
              /* Content for Quiz Poll */
              <div className="space-y-3 p-3 bg-slate-50 rounded-lg border border-slate-200">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700">Quiz Question *</Label>
                  <Input
                    placeholder="e.g. Which organelle is known as the powerhouse of the cell?"
                    value={postForm.message}
                    onChange={(e) => setPostForm({ ...postForm, message: e.target.value })}
                    className="text-xs bg-white"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-semibold text-slate-700">Poll Options & Correct Answer</Label>
                  {(postForm.poll_options || []).map((opt: string, idx: number) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="correct_option"
                        checked={postForm.correct_option_id === idx}
                        onChange={() => setPostForm({ ...postForm, correct_option_id: idx })}
                        className="text-sky-600 focus:ring-sky-500 h-4 w-4"
                        title="Mark as correct answer"
                      />
                      <Input
                        placeholder={`Option ${idx + 1}`}
                        value={opt}
                        onChange={(e) => {
                          const newOpts = [...postForm.poll_options];
                          newOpts[idx] = e.target.value;
                          setPostForm({ ...postForm, poll_options: newOpts });
                        }}
                        className="text-xs bg-white flex-1"
                      />
                      {(postForm.poll_options.length > 2) && (
                        <button
                          type="button"
                          onClick={() => {
                            const newOpts = postForm.poll_options.filter((_opt: any, i: number) => i !== idx);
                            setPostForm({
                              ...postForm,
                              poll_options: newOpts,
                              correct_option_id: postForm.correct_option_id >= newOpts.length ? 0 : postForm.correct_option_id,
                            });
                          }}
                          className="text-slate-400 hover:text-rose-600 p-1"
                          title="Remove option"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                  {postForm.poll_options.length < 10 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setPostForm({ ...postForm, poll_options: [...postForm.poll_options, ""] })}
                      className="text-xs h-7 text-sky-600 border-dashed border-sky-300 hover:bg-sky-50 w-full"
                    >
                      <Plus className="h-3 w-3 mr-1" /> Add Option
                    </Button>
                  )}
                  <p className="text-[11px] text-slate-500">
                    Select the radio button next to the correct answer.
                  </p>
                </div>
              </div>
            )}

            {/* Schedule & Timing */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Scheduled Date & Time *</Label>
                <Input
                  type="datetime-local"
                  value={postForm.scheduled_at}
                  onChange={(e) => setPostForm({ ...postForm, scheduled_at: e.target.value })}
                  className="text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Timezone</Label>
                <Input
                  value={postForm.timezone || "Africa/Addis_Ababa"}
                  onChange={(e) => setPostForm({ ...postForm, timezone: e.target.value })}
                  className="text-xs font-mono"
                  placeholder="Africa/Addis_Ababa"
                />
              </div>
            </div>

            {/* Status Selector */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Initial State</Label>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="radio"
                    name="post_status"
                    checked={postForm.status === "scheduled"}
                    onChange={() => setPostForm({ ...postForm, status: "scheduled" })}
                    className="text-sky-600 focus:ring-sky-500"
                  />
                  <span>Schedule for Automatic Publishing</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="radio"
                    name="post_status"
                    checked={postForm.status === "draft"}
                    onChange={() => setPostForm({ ...postForm, status: "draft" })}
                    className="text-sky-600 focus:ring-sky-500"
                  />
                  <span>Save as Draft</span>
                </label>
              </div>
              <p className="text-[11px] text-slate-400">
                Scheduled posts are evaluated every minute by the background cron worker.
              </p>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsPostDialogOpen(false)}
              disabled={savingPost}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleSavePost}
              disabled={savingPost}
              className="bg-sky-600 hover:bg-sky-700 text-white"
            >
              {savingPost ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Check className="h-3.5 w-3.5 mr-1.5" />
                  {editingPost ? "Update Post" : postForm.status === "scheduled" ? "Save & Schedule" : "Save Draft"}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
