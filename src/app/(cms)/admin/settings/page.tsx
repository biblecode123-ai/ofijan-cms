"use client";

import React, { useEffect, useState, Suspense, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { adminApi } from "@/lib/api";
import api from "@/lib/api";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { 
  Settings, 
  Save, 
  RefreshCw, 
  Users, 
  BookOpen, 
  Shield, 
  Bell,
  Mail,
  Globe,
  Clock,
  FileText,
  CheckCircle,
  AlertTriangle,
  CreditCard,
  Plus,
  Trash2,
  Pencil,
  X,
  Send,
  MessageSquare,
  Repeat,
  GraduationCap,
  Briefcase,
  Sparkles,
  Eye,
  EyeOff,
  Key,
  Image as ImageIcon,
  ShieldCheck,
  ExternalLink,
  Edit,
  XCircle,
  History,
  Terminal,
  Search,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  Loader2,
  BarChart3,
} from "lucide-react";
import { planApi, Plan } from "@/lib/api";
import {
  getAdminPayments,
  getPaymentReports,
  approvePayment,
  rejectPayment,
  requestReUpload as requestPaymentReUpload,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_COLORS,
  REJECTION_REASONS,
  type PaymentStats,
} from "@/lib/payment-api";
import { toast } from "sonner";
import { AdminDataTable, Column } from "@/components/admin/admin-data-table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";


// AI Settings sub-tab components
import AIGeneralTab from "@/components/ai/settings/ai-general-tab";
import AIProvidersTab from "@/components/ai/settings/ai-providers-tab";
import AIApiKeysTab from "@/components/ai/settings/ai-api-keys-tab";
import AIFeatureRoutingTab from "@/components/ai/settings/ai-feature-routing-tab";
import AIPromptManagementTab from "@/components/ai/settings/ai-prompt-management-tab";
import AIAnalyticsTab from "@/components/ai/settings/ai-analytics-tab";

// Types for settings
interface SystemSettings {
  [key: string]: any;
}

function AdminSettingsContent() {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const validTabs = ["guest", "exam", "payments", "plans", "ai", "telegram", "import-history", "ai-logs", "bi"];
  const [activeTab, setActiveTab] = useState(validTabs.includes(tabParam || "") ? tabParam! : "guest");
  const [aiTab, setAiTab] = useState("general");
  
  const aiSubTabs = [
    { id: "general", label: "General", icon: Sparkles },
    { id: "providers", label: "Providers", icon: Globe },
    { id: "api-keys", label: "API Keys", icon: Key },
    { id: "feature-routing", label: "Feature Routing", icon: Repeat },
    { id: "prompts", label: "Prompts", icon: FileText },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
  ];
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<SystemSettings>({
    // Guest Access Settings
    guest_access_enabled: true,
    max_guest_questions: 10,
    guest_exam_access: false,
    guest_exam_time_limit: 30,

    // Exam Settings
    default_exam_duration: 60,
    max_attempts_per_exam: 3,
    show_correct_answers: true,
    allow_exam_review: true,
    passing_score_threshold: 70,

    // Hidden/Background Settings (maintained for compatibility)
    registration_enabled: true,
    email_verification_required: true,
    auto_approve_users: false,
    default_user_role: "student",
    platform_name: "Ofijan CMS",
    contact_email: "admin@ofijan.com",
    timezone: "UTC",
    maintenance_mode: false,

    // Telegram Settings
    telegram_bot_token: "",
    telegram_bot_username: "",
    telegram_default_channel_id: "",
    telegram_default_channel_username: "",
    telegram_job_market_channel_id: "-1002042007865",
    telegram_job_market_channel_username: "Globaljobs12",

    // AI Settings
    ai_api_key: "",
    ai_api_keys: [] as string[],
    ai_model: "deepseek/deepseek-chat-v3-0324:free",
    ai_base_url: "https://openrouter.ai/api/v1",
    ai_timeout: 60,
    ai_extraction_prompt: "",
    ai_generation_prompt: "",
  });

  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  
  // Subscription plans state
  const [plans, setPlans] = useState<Plan[]>([]);
  const [isLoadingPlans, setIsLoadingPlans] = useState(false);
  const [isPlanDialogOpen, setIsPlanDialogOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<Partial<Plan> | null>(null);

  // Payment requests state
  const [payments, setPayments] = useState<any[]>([]);
  const [paymentsStats, setPaymentsStats] = useState<PaymentStats | null>(null);
  const [selectedPayment, setSelectedPayment] = useState<any | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [paidOnlyFilter, setPaidOnlyFilter] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState<any>(undefined);
  const [adminNotes, setAdminNotes] = useState("");
  const [rejectionReason, setRejectionReason] = useState("fake_receipt");
  const [reUploadReason, setReUploadReason] = useState("");
  const [showApproveConfirm, setShowApproveConfirm] = useState(false);
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [showReUploadForm, setShowReUploadForm] = useState(false);

  // Fetch initial data
  useEffect(() => {
    fetchSettings();
    fetchPlans();
    fetchPayments();
  }, []);

  const fetchPlans = async () => {
    try {
      setIsLoadingPlans(true);
      const response = await planApi.getSubscriptionPlans();
      if (response) {
        setPlans(Array.isArray(response) ? response : (response as any).plans || []);
      }
    } catch (error) {
      console.error("Failed to fetch plans:", error);
    } finally {
      setIsLoadingPlans(false);
    }
  };

  const fetchPayments = async (page = 1, status = "all") => {
    try {
      setPaymentsLoading(true);
      const [reqResult, statsData] = await Promise.all([
        getAdminPayments({ page, status: status as any }).catch(() => null),
        getPaymentReports().catch(() => null),
      ]);
      if (reqResult) {
        const list = Array.isArray(reqResult) ? reqResult : (reqResult as any).data || [];
        const meta = (reqResult as any)?.meta || reqResult || {};
        setPayments(list);
        setPagination({
          page: meta.current_page || page,
          limit: meta.per_page || 10,
          total: meta.total || list.length,
          totalPages: meta.last_page || Math.ceil((meta.total || list.length) / 10) || 1,
        });
      } else {
        setPayments([]);
        setPagination(undefined);
      }
      if (statsData) setPaymentsStats(statsData);
    } catch (error) {
      console.error("Failed to fetch payments:", error);
      setPayments([]);
    } finally {
      setPaymentsLoading(false);
    }
  };

  const handleApprovePayment = async () => {
    if (!selectedPayment) return;
    try {
      await approvePayment(selectedPayment.id);
      toast.success("Payment approved! Premium activated.");
      setIsPreviewOpen(false);
      setShowApproveConfirm(false);
      setAdminNotes("");
      fetchPayments(currentPage, statusFilter);
    } catch (error: any) {
      toast.error(error.message || "Failed to approve payment request.");
    }
  };

  const handleRejectPayment = async () => {
    if (!selectedPayment) return;
    try {
      await rejectPayment(selectedPayment.id, { admin_note: adminNotes, rejection_reason: rejectionReason });
      toast.warning("Payment request rejected.");
      setIsPreviewOpen(false);
      setShowRejectForm(false);
      setAdminNotes("");
      fetchPayments(currentPage, statusFilter);
    } catch (error: any) {
      toast.error(error.message || "Failed to reject payment request.");
    }
  };

  const handleReUploadRequest = async () => {
    if (!selectedPayment) return;
    try {
      await requestPaymentReUpload(selectedPayment.id, reUploadReason);
      toast.info("Re-upload requested. Student notified.");
      setIsPreviewOpen(false);
      setShowReUploadForm(false);
      setReUploadReason("");
      fetchPayments(currentPage, statusFilter);
    } catch (error: any) {
      toast.error(error.message || "Failed to request re-upload.");
    }
  };

  const getFullImageUrl = (path: string) => {
    if (!path) return "/placeholder-image.png";
    if (path.startsWith("http")) return path;
    const baseUrl = process.env.NEXT_PUBLIC_API_URL?.replace("/api", "") || "http://localhost:8000";
    return `${baseUrl}/storage/${path}`;
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlan) return;

    // Map features array → feature_limits (backend stores features as JSON in feature_limits column)
    const payload = {
      ...editingPlan,
      // The backend Plan model uses feature_limits (JSON column) not features
      feature_limits: Array.isArray(editingPlan.features) && editingPlan.features.length > 0
        ? editingPlan.features
        : null,
    };
    delete (payload as any).features;

    try {
      if (editingPlan.id) {
        await planApi.update(editingPlan.id, payload);
        toast.success("Plan updated successfully");
      } else {
        await planApi.create(payload);
        toast.success("Plan created successfully");
      }
      setIsPlanDialogOpen(false);
      setEditingPlan(null);
      fetchPlans();
    } catch (error: any) {
      toast.error(error.message || "Failed to save plan");
    }
  };

  const handleDeletePlan = async (id: number) => {
    if (!confirm("Are you sure you want to delete this plan?")) return;
    try {
      await planApi.delete(id);
      toast.success("Plan deleted successfully");
      fetchPlans();
    } catch (error: any) {
      toast.error(error.message || "Failed to delete plan");
    }
  };

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const data = await adminApi.getSettings();
      if (data && typeof data === 'object') {
        const processedSettings: SystemSettings = {};
        Object.entries(data).forEach(([key, value]) => {
          if (typeof value === 'string' && value.startsWith('[')) {
            try { processedSettings[key] = JSON.parse(value); } catch { processedSettings[key] = value; }
          } else if (value === 'true' || value === '1') processedSettings[key] = true;
          else if (value === 'false' || value === '0') processedSettings[key] = false;
          else if (!isNaN(Number(value)) && typeof value === 'string' && value.trim() !== '') processedSettings[key] = Number(value);
          else processedSettings[key] = value;
        });
        setSettings(prev => ({ ...prev, ...processedSettings }));
      }
    } catch (error) {
      console.error("Failed to fetch settings:", error);
      setMessage({ type: 'error', text: "Failed to load settings. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  const saveSettings = async () => {
    try {
      setSaving(true);
      await adminApi.updateSettings(settings);
      setMessage({ type: 'success', text: "Settings saved successfully!" });
      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      console.error("Failed to save settings:", error);
      setMessage({ type: 'error', text: "Failed to save settings. Please try again." });
    } finally {
      setSaving(false);
    }
  };

  const resetToDefaults = () => {
    if (confirm("Are you sure you want to reset all settings to default values?")) {
      setSettings({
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
        ai_api_keys: [],
        ai_model: "deepseek/deepseek-chat-v3-0324:free",
        ai_base_url: "https://openrouter.ai/api/v1",
        ai_timeout: 60,
      });
      setMessage({ type: 'success', text: "Settings reset to defaults!" });
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const updateSetting = (key: keyof SystemSettings, value: any) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  const tabs = [
    { id: "guest", label: "Guest Access", icon: Users, description: "Control public access" },
    { id: "exam", label: "Exam Settings", icon: BookOpen, description: "Configure exam rules" },
    { id: "payments", label: "Payments", icon: CreditCard, description: "Manage payment requests" },
    { id: "plans", label: "Subscription Plans", icon: Briefcase, description: "Premium tiers" },
    { id: "ai", label: "AI Configuration", icon: Sparkles, description: "AI provider settings" },
    { id: "telegram", label: "Telegram", icon: Send, description: "Bot integration" },
    { id: "import-history", label: "Import History", icon: History, description: "AI import logs" },
    { id: "ai-logs", label: "AI Logs", icon: Terminal, description: "System logs" },
    { id: "bi", label: "Business Intelligence", icon: BarChart3, description: "Analytics settings" },
  ];

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center p-8">
        <div className="flex items-center gap-3">
          <RefreshCw className="h-6 w-6 animate-spin text-primary" />
          <span className="text-lg font-medium">Loading settings...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-8">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 font-outfit">Admin Settings</h1>
          <p className="text-slate-500 font-inter mt-1">Modernize and manage your platform configurations</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={resetToDefaults} className="rounded-xl border-slate-200 hover:bg-slate-50 transition-all font-semibold font-inter">
            <RefreshCw className="h-4 w-4 mr-2" />
            Reset Defaults
          </Button>
          <Button onClick={saveSettings} disabled={saving} className="bg-primary hover:bg-primary/90 text-white font-bold px-6 rounded-xl transition-all shadow-lg shadow-primary/20 flex items-center font-inter">
            {saving ? (
              <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>

      {/* Message Alert */}
      {message && (
        <div className={`p-4 rounded-2xl flex items-center gap-3 mb-6 animate-in slide-in-from-top-4 duration-300 ${
          message.type === 'success' 
            ? 'bg-emerald-50 text-emerald-700 border border-emerald-100 shadow-sm shadow-emerald-100' 
            : 'bg-red-50 text-red-700 border border-red-100 shadow-sm shadow-red-100'
        }`}>
          {message.type === 'success' ? (
            <div className="bg-emerald-100 p-1 rounded-full"><CheckCircle className="h-4 w-4" /></div>
          ) : (
            <div className="bg-red-100 p-1 rounded-full"><AlertTriangle className="h-4 w-4" /></div>
          )}
          <span className="font-bold tracking-tight font-inter">{message.text}</span>
        </div>
      )}

      {/* Modern Tabs Navigation - BI Style */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 mb-8">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center gap-2 p-4 rounded-2xl border transition-all duration-300 ${
                isActive
                  ? 'bg-primary text-white border-primary shadow-lg shadow-primary/20 scale-100'
                  : 'bg-white text-slate-500 border-slate-200 hover:border-primary/30 hover:shadow-md scale-95 hover:scale-100'
              }`}
            >
              <Icon className={`h-5 w-5 ${isActive ? 'text-white' : 'text-slate-400'}`} />
              <span className="text-xs font-bold">{tab.label}</span>
              <span className="text-[9px] opacity-70">{tab.description}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content Area */}
      <div className="space-y-8 animate-in fade-in duration-500">
        {/* Guest Access Settings */}
        {activeTab === "guest" && (
          <Card className="border-slate-200 shadow-sm hover:shadow-md transition-shadow duration-300 overflow-hidden rounded-3xl">
            <CardHeader className="border-b border-slate-100 bg-slate-50/50 p-8">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-primary/10 rounded-2xl">
                  <Users className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <CardTitle className="text-2xl font-bold text-slate-900 font-outfit tracking-tight">
                    Guest Access Settings
                  </CardTitle>
                  <p className="text-slate-500 font-inter mt-1">
                    Control public availability and guest viewing limits
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-8 space-y-10">
              <div className="flex items-center justify-between p-6 rounded-2xl bg-white border border-slate-100 shadow-sm hover:border-primary/20 transition-all">
                <div className="space-y-1">
                  <Label htmlFor="guest_access_enabled" className="text-lg font-bold text-slate-900 font-inter">Enable Guest Access</Label>
                  <p className="text-sm text-slate-500 font-inter leading-relaxed max-w-md">Allow non-registered users to browse content and view question banks</p>
                </div>
                <Switch
                  id="guest_access_enabled"
                  checked={settings.guest_access_enabled}
                  onCheckedChange={(checked) => updateSetting('guest_access_enabled', checked)}
                  className="data-[state=checked]:bg-primary h-7 w-12"
                />
              </div>

              {settings.guest_access_enabled && (
                <div className="grid gap-10">
                  <div className="space-y-4 max-w-2xl">
                    <Label htmlFor="max_guest_questions" className="text-base font-bold text-slate-700 font-inter">Maximum Questions for Guests</Label>
                    <div className="flex items-center gap-4">
                      <Input
                        id="max_guest_questions"
                        type="number"
                        min="1"
                        max="500"
                        value={settings.max_guest_questions}
                        onChange={(e) => updateSetting('max_guest_questions', parseInt(e.target.value))}
                        className="h-14 text-xl font-bold border-slate-200 focus:border-primary/40 focus:ring-primary/5 rounded-2xl w-32 shadow-sm text-center"
                      />
                      <p className="text-sm text-slate-500 font-inter font-medium">Number of detailed questions a guest can view per session</p>
                    </div>
                  </div>

                  <div className="p-6 rounded-2xl bg-slate-50/50 border border-slate-200 border-dashed space-y-8">
                    <div className="flex items-center justify-between">
                      <div className="space-y-1">
                        <Label htmlFor="guest_exam_access" className="text-lg font-bold text-slate-900 font-inter">Allow Guest Exam Attempts</Label>
                        <p className="text-sm text-slate-500 font-inter font-medium">Let guests try limited practice exams without an account</p>
                      </div>
                      <Switch
                        id="guest_exam_access"
                        checked={settings.guest_exam_access}
                        onCheckedChange={(checked) => updateSetting('guest_exam_access', checked)}
                        className="data-[state=checked]:bg-primary h-7 w-12"
                      />
                    </div>

                    {settings.guest_exam_access && (
                      <div className="space-y-4 pb-2 animate-in slide-in-from-left-4 duration-300">
                        <Label htmlFor="guest_exam_time_limit" className="text-base font-bold text-slate-700 font-inter">Guest Exam Time Limit (minutes)</Label>
                        <div className="flex items-center gap-4">
                          <Input
                            id="guest_exam_time_limit"
                            type="number"
                            min="5"
                            max="120"
                            value={settings.guest_exam_time_limit}
                            onChange={(e) => updateSetting('guest_exam_time_limit', parseInt(e.target.value))}
                            className="h-14 text-xl font-bold border-slate-200 focus:border-primary/40 focus:ring-primary/5 rounded-2xl w-32 shadow-sm text-center"
                          />
                          <p className="text-sm text-slate-500 font-inter font-medium italic">Maximum duration for any guest exam session</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Exam Settings Tab */}
        {activeTab === "exam" && (
          <Card className="border-slate-200 shadow-sm transition-all duration-300 rounded-3xl overflow-hidden">
            <CardHeader className="border-b border-slate-100 bg-slate-50/30 p-8">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-primary/10 rounded-2xl">
                  <BookOpen className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <CardTitle className="text-2xl font-bold text-slate-800 font-outfit tracking-tight">
                    Platform Exam Rules
                  </CardTitle>
                  <p className="text-slate-500 font-inter mt-1">
                    Configure global exam behavior and scoring standards
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-8 space-y-10">
              <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-3">
                  <Label htmlFor="default_exam_duration" className="text-sm font-bold text-slate-500 uppercase tracking-widest font-inter">Default Duration</Label>
                  <div className="relative">
                    <Input
                      id="default_exam_duration"
                      type="number"
                      min="5"
                      max="300"
                      value={settings.default_exam_duration || 60}
                      onChange={(e) => updateSetting('default_exam_duration', parseInt(e.target.value))}
                      className="h-14 text-2xl font-black border-slate-200 focus:border-primary/50 focus:ring-primary/10 rounded-2xl font-inter pr-16 shadow-sm"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 font-bold text-slate-400">min</span>
                  </div>
                  <p className="text-xs text-slate-400 font-inter font-medium leading-relaxed">Default time limit for newly generated exams</p>
                </div>

                <div className="space-y-3">
                  <Label htmlFor="max_attempts_per_exam" className="text-sm font-bold text-slate-500 uppercase tracking-widest font-inter">Max Attempts</Label>
                  <Input
                    id="max_attempts_per_exam"
                    type="number"
                    min="1"
                    max="10"
                    value={settings.max_attempts_per_exam || 3}
                    onChange={(e) => updateSetting('max_attempts_per_exam', parseInt(e.target.value))}
                    className="h-14 text-2xl font-black border-slate-200 focus:border-primary/50 focus:ring-primary/10 rounded-2xl font-inter shadow-sm text-center"
                  />
                  <p className="text-xs text-slate-400 font-inter font-medium leading-relaxed">Limit tries per individual exam for learners</p>
                </div>

                <div className="space-y-3">
                  <Label htmlFor="passing_score_threshold" className="text-sm font-bold text-slate-500 uppercase tracking-widest font-inter">Passing Mark</Label>
                  <div className="relative">
                    <Input
                      id="passing_score_threshold"
                      type="number"
                      min="0"
                      max="100"
                      value={settings.passing_score_threshold || 70}
                      onChange={(e) => updateSetting('passing_score_threshold', parseInt(e.target.value))}
                      className="h-14 text-2xl font-black border-slate-200 focus:border-primary/50 focus:ring-primary/10 rounded-2xl font-inter pr-12 shadow-sm text-center"
                    />
                    <span className="absolute right-6 top-1/2 -translate-y-1/2 font-black text-primary text-xl">%</span>
                  </div>
                  <p className="text-xs text-slate-400 font-inter font-medium leading-relaxed">Minimum percentage required for a successful pass</p>
                </div>
              </div>

              <div className="space-y-4 pt-8 border-t border-slate-100">
                <div className="flex items-center justify-between p-6 rounded-2xl bg-white border border-slate-100 shadow-sm hover:border-primary/30 transition-all cursor-pointer group">
                  <div className="space-y-1">
                    <Label htmlFor="show_correct_answers" className="text-lg font-bold text-slate-900 font-inter group-hover:text-primary transition-colors">Post-Exam Transparency</Label>
                    <p className="text-sm text-slate-500 font-inter font-medium leading-relaxed">Show detailed explanations and correct answers immediately after completion</p>
                  </div>
                  <Switch
                    id="show_correct_answers"
                    checked={settings.show_correct_answers}
                    onCheckedChange={(checked) => updateSetting('show_correct_answers', checked)}
                    className="data-[state=checked]:bg-primary h-7 w-12"
                  />
                </div>

                <div className="flex items-center justify-between p-6 rounded-2xl bg-white border border-slate-100 shadow-sm hover:border-primary/30 transition-all cursor-pointer group">
                  <div className="space-y-1">
                    <Label htmlFor="allow_exam_review" className="text-lg font-bold text-slate-900 font-inter group-hover:text-primary transition-colors">Allow Response Review</Label>
                    <p className="text-sm text-slate-500 font-inter font-medium leading-relaxed">Enable learners to revisit and study their submitted responses in history</p>
                  </div>
                  <Switch
                    id="allow_exam_review"
                    checked={settings.allow_exam_review}
                    onCheckedChange={(checked) => updateSetting('allow_exam_review', checked)}
                    className="data-[state=checked]:bg-primary h-7 w-12"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Payments Tab */}
        {activeTab === "payments" && (
          <div className="space-y-6">
            <Card className="border-slate-200 shadow-sm hover:shadow-md transition-shadow duration-300 overflow-hidden rounded-3xl">
              <CardHeader className="border-b border-slate-100 bg-slate-50/50 p-8">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-primary/10 rounded-2xl">
                    <CreditCard className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-2xl font-bold text-slate-900 font-outfit tracking-tight">Payment Requests</CardTitle>
                    <p className="text-slate-500 font-inter mt-1">Review student payment proofs and activate premium subscriptions</p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-8 space-y-6">
                  {(() => {
                    const base = paidOnlyFilter ? payments.filter((p: any) => parseFloat(p.amount || 0) > 0) : payments;
                    const s = paymentsStats?.summary || { pending_payments: 0, approved_payments: 0, rejected_payments: 0, total_revenue: 0, monthly_revenue: 0, yearly_revenue: 0, approval_rate: 0, re_upload_requested: 0, currency: 'ETB' };
                    return (
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
                          <p className="text-sm font-medium text-amber-800">Pending Approval</p>
                          <p className="text-2xl font-bold text-amber-900 mt-1">{s.pending_payments}</p>
                        </div>
                        <div className="p-4 rounded-2xl bg-green-50 border border-green-200">
                          <p className="text-sm font-medium text-green-800">Total Approved</p>
                          <p className="text-2xl font-bold text-green-900 mt-1">{s.approved_payments}</p>
                        </div>
                        <div className="p-4 rounded-2xl bg-red-50 border border-red-200">
                          <p className="text-sm font-medium text-red-800">Total Rejected</p>
                          <p className="text-2xl font-bold text-red-900 mt-1">{s.rejected_payments}</p>
                        </div>
                        <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200">
                          <p className="text-sm font-medium text-blue-800">Revenue (Approved)</p>
                          <p className="text-2xl font-bold text-blue-900 mt-1">ETB {s.total_revenue.toLocaleString()}</p>
                        </div>
                      </div>
                    );
                  })()}

                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <Select value={statusFilter} onValueChange={(val) => { setStatusFilter(val); setCurrentPage(1); fetchPayments(1, val); }}>
                    <SelectTrigger className="w-full sm:w-[180px]">
                      <SelectValue placeholder="Filter by status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="approved">Approved</SelectItem>
                      <SelectItem value="rejected">Rejected</SelectItem>
                      <SelectItem value="re_upload_requested">Re-upload Requested</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="flex items-center gap-2">
                    <Switch
                      id="paidOnly"
                      checked={paidOnlyFilter}
                      onCheckedChange={setPaidOnlyFilter}
                    />
                    <Label htmlFor="paidOnly" className="text-sm text-slate-600 cursor-pointer">Paid Plans Only</Label>
                  </div>
                </div>

                <AdminDataTable
                  title="Payment Requests"
                  description="Verify student payment receipts to activate premium subscriptions."
                  data={paidOnlyFilter ? payments.filter((p: any) => parseFloat(p.amount || p.plan?.price || 0) > 0) : payments}
                  columns={[
                    { key: "id", header: "ID", render: (item: any) => <span className="text-slate-500 font-mono text-xs">#{item.id}</span> },
                    { key: "student", header: "Student", render: (item: any) => (
                      <div className="flex flex-col">
                        <span className="font-medium text-slate-900">{item.user?.name || "Unknown User"}</span>
                        <span className="text-xs text-slate-500">{item.user?.email || item.user_id}</span>
                      </div>
                    )},
                    { key: "plan", header: "Plan", render: (item: any) => (
                      <div className="flex flex-col">
                        <Badge variant="outline" className="bg-slate-50 text-slate-700">{item.plan_name || item.plan?.name || `Plan #${item.plan_id}`}</Badge>
                        {item.plan_name && item.plan?.name && item.plan_name !== item.plan.name && (
                          <span className="text-[9px] text-amber-500 mt-0.5">was renamed from "{item.plan_name}"</span>
                        )}
                      </div>
                    ) },
                    { key: "amount", header: "Amount", render: (item: any) => {
                      const displayAmount = item.plan_price != null ? parseFloat(item.plan_price) : parseFloat(item.amount || 0);
                      return <span className="font-bold text-slate-900">ETB {displayAmount.toLocaleString()}</span>;
                    } },
                    { key: "status", header: "Status", render: (item: any) => {
                      const variants: Record<string, string> = { pending: "warning", approved: "success", rejected: "destructive", re_upload_requested: "secondary" };
                      return <Badge variant={variants[item.status] as any} className="capitalize">{item.status.replace(/_/g, ' ')}</Badge>;
                    }},
                    { key: "created_at", header: "Date", render: (item: any) => (
                      <div className="flex items-center gap-1.5 text-slate-500 text-sm">
                        <Clock className="h-3.5 w-3.5" />
                        {new Date(item.created_at).toLocaleDateString()}
                      </div>
                    )},
                  ]}
                  actions={[{ label: "Review Proof", icon: Eye, onClick: (item: any) => { setSelectedPayment(item); setIsPreviewOpen(true); } }]}
                  loading={paymentsLoading}
                  emptyMessage="No payment requests found."
                  pagination={pagination}
                  onPageChange={(page) => { setCurrentPage(page); fetchPayments(page, statusFilter); }}
                />
              </CardContent>
            </Card>

            {/* Review Payment Dialog */}
            {/* Review Payment Dialog */}
            {isPreviewOpen && selectedPayment && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/80 backdrop-blur-xl p-4">
                <Card className="w-full max-w-2xl shadow-[0_35px_60px_-15px_rgba(0,0,0,0.3)] border-none overflow-hidden bg-white rounded-[2.5rem] max-h-[90vh] overflow-y-auto">
                  <CardHeader className="bg-slate-50 border-b border-slate-100 px-10 py-8">
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-2xl font-black text-slate-900 font-outfit">Review Payment Proof</CardTitle>
                        <p className="text-sm text-slate-400 font-bold font-inter mt-1">Verify screenshot before approving</p>
                      </div>
                      <Button variant="ghost" size="icon" className="rounded-2xl hover:bg-slate-200" onClick={() => { setIsPreviewOpen(false); setShowApproveConfirm(false); setShowRejectForm(false); setShowReUploadForm(false); }}>
                        <X className="h-6 w-6" />
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="p-8 space-y-6">
                    {/* Student & Payment Info */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100 text-sm">
                      <div>
                        <p className="text-slate-500 text-[10px] uppercase font-bold">Student</p>
                        <p className="font-semibold">{selectedPayment.user?.name || selectedPayment.student_name || "—"}</p>
                        <p className="text-xs text-slate-400">{selectedPayment.user?.email || ""}</p>
                      </div>
                      <div>
                        <p className="text-slate-500 text-[10px] uppercase font-bold">Plan</p>
                        <p className="font-semibold text-primary">{selectedPayment.subscriptionPlan?.name || selectedPayment.plan_name || selectedPayment.plan?.name || "—"}</p>
                      </div>
                      <div>
                        <p className="text-slate-500 text-[10px] uppercase font-bold">Amount</p>
                        <p className="font-bold text-lg">ETB {(selectedPayment.amount || selectedPayment.plan_price || 0).toLocaleString()}</p>
                      </div>
                      <div>
                        <p className="text-slate-500 text-[10px] uppercase font-bold">Status</p>
                        <Badge variant="outline" className={cn("mt-1 text-xs", (PAYMENT_STATUS_COLORS as any)[selectedPayment.status] || "bg-slate-100")}>
                          {(PAYMENT_STATUS_LABELS as any)[selectedPayment.status] || selectedPayment.status}
                        </Badge>
                      </div>
                      <div>
                        <p className="text-slate-500 text-[10px] uppercase font-bold">Method</p>
                        <p className="font-semibold">{selectedPayment.payment_method || "—"}</p>
                      </div>
                      <div>
                        <p className="text-slate-500 text-[10px] uppercase font-bold">Transaction ID</p>
                        <p className="font-mono font-bold text-xs">{selectedPayment.transaction_id || "—"}</p>
                      </div>
                      <div>
                        <p className="text-slate-500 text-[10px] uppercase font-bold">Payment Date</p>
                        <p className="font-semibold">{selectedPayment.payment_date ? new Date(selectedPayment.payment_date).toLocaleDateString() : "—"}</p>
                      </div>
                      <div>
                        <p className="text-slate-500 text-[10px] uppercase font-bold">Submitted</p>
                        <p className="font-semibold">{selectedPayment.created_at ? new Date(selectedPayment.created_at).toLocaleDateString() : "—"}</p>
                      </div>
                    </div>

                    {/* Student Notes */}
                    {selectedPayment.student_notes && (
                      <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 text-sm">
                        <p className="font-bold text-slate-600 text-[10px] uppercase">Student Note</p>
                        <p className="text-slate-700 mt-1">{selectedPayment.student_notes}</p>
                      </div>
                    )}

                    {/* Admin Notes */}
                    {selectedPayment.admin_notes && (
                      <div className="bg-amber-50 p-4 rounded-2xl border border-amber-200 text-sm text-amber-800">
                        <p className="font-bold">Admin Note:</p>
                        <p>{selectedPayment.admin_notes}</p>
                      </div>
                    )}

                    {/* Receipt Image */}
                    <div>
                      <p className="text-xs font-bold text-slate-400 uppercase mb-2">Payment Receipt</p>
                      <div className="relative min-h-[250px] w-full bg-slate-100 rounded-2xl overflow-hidden flex items-center justify-center border-2 border-dashed border-slate-200">
                        {selectedPayment.receipt_url || selectedPayment.screenshot ? (
                          <img
                            src={selectedPayment.receipt_url || getFullImageUrl(selectedPayment.screenshot)}
                            alt="Payment Receipt"
                            className="max-h-[350px] w-full object-contain"
                          />
                        ) : (
                          <div className="text-center p-6 text-slate-400">
                            <ImageIcon className="h-10 w-10 mx-auto mb-2 opacity-20" />
                            <p className="text-sm">No receipt uploaded</p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Premium Info */}
                    <div className="bg-blue-50 p-4 rounded-2xl flex gap-3 items-start border border-blue-100">
                      <ShieldCheck className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
                      <p className="text-xs text-blue-800 leading-relaxed">
                        <span className="font-bold">Premium Upgrade:</span> Approving will immediately activate <strong>Premium</strong> status.
                      </p>
                    </div>

                    {/* Action Forms */}
                    {selectedPayment?.status === "pending" && (
                      <div className="pt-4 border-t border-slate-100 space-y-4">
                        {/* Default Action Buttons */}
                        {!showApproveConfirm && !showRejectForm && !showReUploadForm && (
                          <div className="grid grid-cols-3 gap-3">
                            <Button
                              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-12 rounded-xl"
                              onClick={() => setShowApproveConfirm(true)}
                            >
                              <CheckCircle className="h-4 w-4 mr-2" /> Approve
                            </Button>
                            <Button
                              variant="outline"
                              className="border-red-200 text-red-700 hover:bg-red-50 font-bold h-12 rounded-xl"
                              onClick={() => setShowRejectForm(true)}
                            >
                              <XCircle className="h-4 w-4 mr-2" /> Reject
                            </Button>
                            <Button
                              variant="outline"
                              className="border-orange-200 text-orange-700 hover:bg-orange-50 font-bold h-12 rounded-xl"
                              onClick={() => setShowReUploadForm(true)}
                            >
                              <Repeat className="h-4 w-4 mr-2" /> Re-upload
                            </Button>
                          </div>
                        )}

                        {/* Approve Confirmation */}
                        {showApproveConfirm && (
                          <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 space-y-3">
                            <p className="text-sm font-bold text-emerald-900">Confirm Approval</p>
                            <p className="text-xs text-emerald-700">
                              This will activate premium for {selectedPayment.subscriptionPlan?.duration_days || 30} days.
                            </p>
                            <Textarea
                              value={adminNotes}
                              onChange={(e) => setAdminNotes(e.target.value)}
                              placeholder="Admin notes (optional)..."
                              className="h-20 text-sm rounded-xl border-slate-200"
                            />
                            <div className="flex gap-2">
                              <Button className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-11 rounded-xl" onClick={handleApprovePayment}>
                                <CheckCircle className="h-4 w-4 mr-2" /> Confirm Approve
                              </Button>
                              <Button variant="ghost" className="h-11 rounded-xl" onClick={() => setShowApproveConfirm(false)}>Cancel</Button>
                            </div>
                          </div>
                        )}

                        {/* Reject Form */}
                        {showRejectForm && (
                          <div className="p-4 bg-red-50 rounded-2xl border border-red-200 space-y-3">
                            <p className="text-sm font-bold text-red-900">Reject Payment</p>
                            <select
                              value={rejectionReason}
                              onChange={(e) => setRejectionReason(e.target.value)}
                              className="w-full h-11 rounded-xl border border-slate-200 text-sm px-3 bg-white"
                            >
                              {REJECTION_REASONS.map((r) => (
                                <option key={r.value} value={r.value}>{r.label}</option>
                              ))}
                            </select>
                            <Textarea
                              value={adminNotes}
                              onChange={(e) => setAdminNotes(e.target.value)}
                              placeholder="Admin comment..."
                              className="h-20 text-sm rounded-xl border-slate-200"
                            />
                            <div className="flex gap-2">
                              <Button className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold h-11 rounded-xl" onClick={handleRejectPayment}>
                                <XCircle className="h-4 w-4 mr-2" /> Confirm Reject
                              </Button>
                              <Button variant="ghost" className="h-11 rounded-xl" onClick={() => setShowRejectForm(false)}>Cancel</Button>
                            </div>
                          </div>
                        )}

                        {/* Re-upload Request Form */}
                        {showReUploadForm && (
                          <div className="p-4 bg-orange-50 rounded-2xl border border-orange-200 space-y-3">
                            <p className="text-sm font-bold text-orange-900">Request Re-upload</p>
                            <p className="text-xs text-orange-700">Ask the student to upload a clearer receipt.</p>
                            <Textarea
                              value={reUploadReason}
                              onChange={(e) => setReUploadReason(e.target.value)}
                              placeholder="e.g. Receipt is blurry, please upload a clearer image..."
                              className="h-24 text-sm rounded-xl border-slate-200"
                            />
                            <div className="flex gap-2">
                              <Button
                                className="flex-1 bg-orange-600 hover:bg-orange-700 text-white font-bold h-11 rounded-xl"
                                onClick={handleReUploadRequest}
                                disabled={!reUploadReason.trim()}
                              >
                                <Repeat className="h-4 w-4 mr-2" /> Request Re-upload
                              </Button>
                              <Button variant="ghost" className="h-11 rounded-xl" onClick={() => setShowReUploadForm(false)}>Cancel</Button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Already Reviewed Message */}
                    {selectedPayment?.status !== "pending" && (
                      <div className="p-4 bg-slate-50 rounded-2xl text-center">
                        <p className="text-sm text-slate-500">This request has already been reviewed.</p>
                      </div>
                    )}

                    {/* Close Button */}
                    <div className="text-center pt-2">
                      <Button variant="outline" className="rounded-xl" onClick={() => { setIsPreviewOpen(false); setShowApproveConfirm(false); setShowRejectForm(false); setShowReUploadForm(false); }}>
                        Close
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        )}

        {/* AI Settings Tab */}
        {activeTab === "ai" && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* AI Sub-tab Navigation */}
            <div className="flex flex-wrap items-center gap-2 p-1 bg-white border border-slate-200 rounded-2xl shadow-sm">
              {aiSubTabs.map((sub) => {
                const SubIcon = sub.icon;
                return (
                  <button
                    key={sub.id}
                    onClick={() => setAiTab(sub.id)}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
                      aiTab === sub.id
                        ? "bg-purple-600 text-white shadow-md shadow-purple-200"
                        : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <SubIcon className="h-4 w-4" />
                    {sub.label}
                  </button>
                );
              })}
            </div>

            {/* Render active sub-tab */}
            {aiTab === "general" && <AIGeneralTab />}
            {aiTab === "providers" && <AIProvidersTab />}
            {aiTab === "api-keys" && <AIApiKeysTab />}
            {aiTab === "feature-routing" && <AIFeatureRoutingTab />}
            {aiTab === "prompts" && <AIPromptManagementTab />}
            {aiTab === "analytics" && <AIAnalyticsTab />}
          </div>
        )}

        {/* Subscription Plans Tab */}
        {activeTab === "plans" && (
          <div className="space-y-8">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-2xl font-bold text-slate-900 font-outfit tracking-tight">Active Subscription Plans</h3>
                <p className="text-sm text-slate-500 font-inter mt-1 font-medium">Design and deploy high-converting tiers for your students</p>
              </div>
              <Button 
                onClick={() => {
                  setEditingPlan({ name: "", price: 0, duration_days: 30, description: "", is_active: true, features: [] });
                  setIsPlanDialogOpen(true);
                }}
                className="bg-primary hover:bg-primary/90 text-white font-black px-6 py-4 h-auto rounded-2xl transition-all duration-300 flex items-center gap-3 shadow-lg shadow-primary/20 hover:scale-105 active:scale-95"
              >
                <Plus className="h-5 w-5" />
                Add Premium Plan
              </Button>
            </div>

            <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
              {plans.map((plan) => (
                <Card key={plan.id} className={`group border-2 transition-all duration-500 rounded-3xl overflow-hidden relative ${
                  plan.is_active 
                    ? 'bg-white shadow-xl shadow-slate-200/50 border-slate-200 hover:border-primary/50 hover:shadow-2xl' 
                    : 'bg-red-50/30 border-red-200/60'
                }`}>
                  {/* Left accent stripe for deactivated plans */}
                  {!plan.is_active && (
                    <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-gradient-to-b from-red-500 to-red-400" />
                  )}
                  <CardHeader className="pb-4 px-8 pt-8 relative">
                    <div className="flex items-center justify-between mb-6">
                       <Badge className={`px-4 py-1.5 rounded-full text-[10px] font-black tracking-widest uppercase border-2 shadow-sm ${
                         plan.is_active 
                           ? "bg-emerald-50 text-emerald-700 border-emerald-100" 
                           : "bg-red-100 text-red-700 border-red-200"
                       }`}>
                        {plan.is_active ? "● Live" : "● Archived"}
                      </Badge>
                      <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                        <Button variant="ghost" size="icon" className="h-10 w-10 text-slate-400 hover:text-primary hover:bg-primary/5 rounded-2xl transition-all" onClick={() => {
                          setEditingPlan({
                            ...plan,
                            features: Array.isArray((plan as any).features) ? (plan as any).features : Array.isArray((plan as any).feature_limits) ? (plan as any).feature_limits : [],
                          });
                          setIsPlanDialogOpen(true);
                        }}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-10 w-10 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-2xl transition-all" onClick={() => handleDeletePlan(plan.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <CardTitle className="text-2xl font-bold text-slate-900 font-outfit tracking-tight group-hover:text-primary transition-colors">{plan.name}</CardTitle>
                    <div className="mt-6 flex items-baseline gap-2">
                      <span className="text-4xl font-black text-primary font-inter leading-none tracking-tighter">${plan.price}</span>
                      <span className="text-xs font-bold text-slate-400 font-inter uppercase tracking-[0.2em]">/ {plan.duration_days} days</span>
                    </div>
                  </CardHeader>
                  <CardContent className="px-8 pb-8 pt-4">
                    <p className="text-[15px] leading-relaxed text-slate-500 mb-8 h-12 overflow-hidden line-clamp-2 font-inter font-medium">
                      {plan.description || "Premium access to all platform features, exams, and detailed performance analytics."}
                    </p>
                    <div className="pt-6 border-t border-slate-100 flex justify-between items-center text-[12px] font-black text-slate-400 tracking-widest uppercase">
                      <span className="flex items-center gap-2 font-inter">
                        <Clock className="h-4 w-4 text-primary/40" />
                        {plan.duration_days} Days
                      </span>
                      <span className="flex items-center gap-2 font-inter">
                        <CheckCircle className="h-4 w-4 text-emerald-500" />
                        Verified
                      </span>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {plans.length === 0 && !isLoadingPlans && (
                <div className="col-span-full py-32 text-center bg-white rounded-[2rem] border-2 border-dashed border-slate-200 flex flex-col items-center shadow-inner">
                  <div className="h-24 w-24 bg-slate-50 rounded-3xl shadow-sm flex items-center justify-center mb-8 border border-slate-100 group hover:scale-110 transition-transform duration-700">
                    <CreditCard className="h-12 w-12 text-slate-200 group-hover:text-primary/30 transition-colors duration-500" />
                  </div>
                  <h4 className="text-2xl font-bold text-slate-800 font-outfit">No Plans Defined</h4>
                  <p className="text-slate-500 max-w-sm mx-auto mb-10 font-inter font-medium leading-relaxed">Start monetizing your educational content by creating professional subscription tiers.</p>
                  <Button 
                    onClick={() => {
                      setEditingPlan({ name: "", price: 0, duration_days: 30, description: "", is_active: true, features: [] });
                      setIsPlanDialogOpen(true);
                    }}
                    className="bg-primary hover:bg-primary/90 text-white font-black px-10 py-7 h-auto rounded-2xl transition-all shadow-xl shadow-primary/20 flex items-center gap-3"
                  >
                    <Plus className="h-6 w-6" />
                    Launch Your First Plan
                  </Button>
                </div>
              )}
            </div>
            
            {/* Highly Polished Plan Modal */}
            {isPlanDialogOpen && editingPlan && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/80 backdrop-blur-xl p-4 animate-in fade-in duration-500">
                <Card className="w-full max-w-lg shadow-[0_35px_60px_-15px_rgba(0,0,0,0.3)] border-none overflow-hidden animate-in zoom-in-95 duration-500 bg-white rounded-[2.5rem]">
                  <CardHeader className="bg-slate-50 border-b border-slate-100 px-10 py-8">
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-3xl font-black text-slate-900 font-outfit tracking-tighter lowercase decoration-primary underline decoration-4 underline-offset-4">
                          {editingPlan.id ? 'Edit Plan' : 'New Plan'}
                        </CardTitle>
                        <p className="text-sm text-slate-400 font-bold font-inter uppercase tracking-widest mt-2">Dynamic System Configuration</p>
                      </div>
                      <Button variant="ghost" size="icon" className="rounded-2xl hover:bg-slate-200 transition-all text-slate-400" onClick={() => setIsPlanDialogOpen(false)}>
                        <X className="h-6 w-6" />
                      </Button>
                    </div>
                  </CardHeader>
                  <form onSubmit={handleSavePlan}>
                    <CardContent className="p-10 space-y-8">
                      <div className="space-y-3">
                        <Label htmlFor="plan_name" className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] font-inter ml-1">Plan Name</Label>
                        <Input 
                          id="plan_name" 
                          value={editingPlan.name} 
                          onChange={(e) => setEditingPlan({...editingPlan, name: e.target.value})}
                          required
                          placeholder="e.g., Ultimate Access Pro"
                          className="h-16 border-slate-200 focus:border-primary/50 focus:ring-primary/10 transition-all rounded-[1.25rem] font-inter text-xl font-bold bg-slate-50/30"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-8">
                        <div className="space-y-3">
                          <Label htmlFor="plan_price" className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] font-inter ml-1">Price ($)</Label>
                          <div className="relative">
                            <span className="absolute left-5 top-1/2 -translate-y-1/2 text-primary font-black text-2xl">$</span>
                            <Input 
                              id="plan_price" 
                              type="number"
                              step="0.01"
                              value={editingPlan.price} 
                              onChange={(e) => setEditingPlan({...editingPlan, price: parseFloat(e.target.value)})}
                              required
                              className="pl-12 h-16 border-slate-200 focus:border-primary/50 focus:ring-primary/10 transition-all rounded-[1.25rem] font-inter text-2xl font-black bg-slate-50/30"
                            />
                          </div>
                        </div>
                        <div className="space-y-3">
                          <Label htmlFor="plan_duration" className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] font-inter ml-1">Duration (days)</Label>
                          <Input 
                            id="plan_duration" 
                            type="number"
                            value={editingPlan.duration_days} 
                            onChange={(e) => setEditingPlan({...editingPlan, duration_days: parseInt(e.target.value)})}
                            required
                            className="h-16 border-slate-200 focus:border-primary/50 focus:ring-primary/10 transition-all rounded-[1.25rem] font-inter text-2xl font-black bg-slate-50/30 text-center"
                          />
                        </div>
                      </div>
                      <div className="space-y-3">
                        <Label htmlFor="plan_desc" className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] font-inter ml-1">Plan Description</Label>
                        <Textarea 
                          id="plan_desc" 
                          value={editingPlan.description || ""} 
                          onChange={(e) => setEditingPlan({...editingPlan, description: e.target.value})}
                          rows={3}
                          placeholder="What makes this plan unique for students?"
                          className="border-slate-200 focus:border-primary/50 focus:ring-primary/10 transition-all rounded-[1.25rem] resize-none font-inter p-6 min-h-[140px] leading-relaxed text-slate-600 bg-slate-50/30"
                        />
                      </div>
                      <div className="space-y-3">
                        <Label htmlFor="plan_features" className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] font-inter ml-1">Plan Features</Label>
                        <Textarea 
                          id="plan_features" 
                          value={(editingPlan.features || []).join('\n')}
                          onChange={(e) => setEditingPlan({...editingPlan, features: e.target.value.split('\n').map(f => f.trim()).filter(Boolean)})}
                          rows={4}
                          placeholder={'One feature per line, e.g.:\nUnlimited Questions\nAI-Powered Features\nPremium Mock Exams\nDetailed Analytics'}
                          className="border-slate-200 focus:border-primary/50 focus:ring-primary/10 transition-all rounded-[1.25rem] resize-none font-inter p-6 min-h-[160px] leading-relaxed text-slate-600 bg-slate-50/30"
                        />
                      </div>
                      <div className="flex items-center justify-between p-7 bg-primary/[0.03] rounded-[1.5rem] border border-primary/10">
                        <div className="space-y-1">
                          <Label htmlFor="plan_active" className="text-lg font-black text-slate-800 font-inter tracking-tight">Active Deployment</Label>
                      <p className="text-[11px] text-slate-400 font-bold font-inter uppercase tracking-widest leading-normal max-w-full sm:max-w-[180px]">Enable for immediate public registration</p>
                        </div>
                        <Switch 
                          id="plan_active" 
                          checked={editingPlan.is_active} 
                          onCheckedChange={(checked) => setEditingPlan({...editingPlan, is_active: checked})}
                          className="data-[state=checked]:bg-emerald-500 h-8 w-14 scale-125 mr-2 shadow-sm"
                        />
                      </div>
                    </CardContent>
                    <div className="px-10 py-8 bg-slate-50 border-t border-slate-100 flex justify-end gap-5">
                      <Button type="button" variant="ghost" onClick={() => setIsPlanDialogOpen(false)} className="text-slate-400 font-black font-inter hover:bg-slate-200/50 px-8 h-14 rounded-2xl transition-all uppercase tracking-widest text-[10px]">Abandon</Button>
                      <Button type="submit" className="bg-primary hover:bg-primary/90 text-white font-black px-6 sm:px-10 h-14 rounded-2xl min-w-0 sm:min-w-[180px] font-inter text-lg shadow-[0_15px_30px_-10px_rgba(var(--primary-rgb),0.5)] transition-all hover:scale-[1.02] active:scale-95 flex items-center gap-3">
                        <CheckCircle className="h-5 w-5" />
                        {editingPlan.id ? 'Push Updates' : 'Deploy Plan'}
                      </Button>
                    </div>
                  </form>
                </Card>
              </div>
            )}
          </div>
        )}

        {/* Telegram Settings Tab */}
        {activeTab === "telegram" && (
          <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <Card className="border-slate-200 shadow-xl rounded-[2.5rem] overflow-hidden bg-white">
              <CardHeader className="border-b border-slate-100 bg-slate-50/50 p-10">
                <div className="flex items-center gap-6">
                  <div className="p-4 bg-sky-500/10 rounded-2xl">
                    <Send className="h-8 w-8 text-sky-500" />
                  </div>
                  <div>
                    <CardTitle className="text-3xl font-black text-slate-900 font-outfit tracking-tighter">
                      Telegram Integration
                    </CardTitle>
                    <p className="text-slate-500 font-inter mt-1 font-medium">
                      Configure your broadcast bot and default routing settings
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-10 space-y-12">
                {/* Bot Credentials Section */}
                <div className="grid gap-12 lg:grid-cols-2">
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Shield className="h-4 w-4 text-sky-500" />
                      <Label htmlFor="telegram_bot_token" className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] font-inter">Bot API Token</Label>
                    </div>
                    <Input
                      id="telegram_bot_token"
                      type="password"
                      value={settings.telegram_bot_token || ""}
                      onChange={(e) => updateSetting('telegram_bot_token', e.target.value)}
                      placeholder="123456789:ABCDefgh..."
                      className="h-16 text-lg border-slate-200 focus:border-sky-500/50 focus:ring-sky-500/10 rounded-2xl font-mono shadow-sm bg-slate-50/30"
                    />
                    <p className="text-xs text-slate-400 font-medium font-inter italic ml-1">Issued by @BotFather during bot creation</p>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Users className="h-4 w-4 text-sky-500" />
                      <Label htmlFor="telegram_bot_username" className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] font-inter">Bot Username</Label>
                    </div>
                    <div className="relative">
                      <span className="absolute left-5 top-1/2 -translate-y-1/2 text-sky-500 font-black text-xl">@</span>
                      <Input
                        id="telegram_bot_username"
                        value={settings.telegram_bot_username || ""}
                        onChange={(e) => updateSetting('telegram_bot_username', e.target.value)}
                        placeholder="YourBotName"
                        className="h-16 pl-12 text-xl font-bold border-slate-200 focus:border-sky-500/50 focus:ring-sky-500/10 rounded-2xl font-inter shadow-sm bg-slate-50/30"
                      />
                    </div>
                    <p className="text-xs text-slate-400 font-medium font-inter italic ml-1">The public handle of your automation bot</p>
                  </div>
                </div>

                <div className="pt-10 border-t border-slate-100 grid gap-10 lg:grid-cols-2">
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Globe className="h-4 w-4 text-emerald-500" />
                      <Label htmlFor="telegram_default_channel_id" className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] font-inter">Default Chat ID</Label>
                    </div>
                    <Input
                      id="telegram_default_channel_id"
                      value={settings.telegram_default_channel_id || ""}
                      onChange={(e) => updateSetting('telegram_default_channel_id', e.target.value)}
                      placeholder="-100xxxxxxxxxx"
                      className="h-16 text-xl font-black border-slate-200 focus:border-emerald-500/50 focus:ring-emerald-500/10 rounded-2xl font-mono shadow-sm bg-slate-50/30"
                    />
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center gap-2 mb-2">
                      <MessageSquare className="h-4 w-4 text-emerald-500" />
                      <Label htmlFor="telegram_default_channel_username" className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] font-inter">Default Username</Label>
                    </div>
                    <div className="relative">
                      <span className="absolute left-5 top-1/2 -translate-y-1/2 text-emerald-500 font-black text-xl">@</span>
                      <Input
                        id="telegram_default_channel_username"
                        value={settings.telegram_default_channel_username || ""}
                        onChange={(e) => updateSetting('telegram_default_channel_username', e.target.value)}
                        placeholder="channel_username"
                        className="h-16 pl-12 text-xl font-bold border-slate-200 focus:border-emerald-500/50 focus:ring-emerald-500/10 rounded-2xl font-inter shadow-sm bg-slate-50/30"
                      />
                    </div>
                  </div>
                </div>
                  
                <div className="pt-10 border-t border-slate-100 grid gap-10 lg:grid-cols-2">
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Briefcase className="h-4 w-4 text-primary" />
                      <Label htmlFor="telegram_job_market_channel_id" className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] font-inter">Job Market Chat ID</Label>
                    </div>
                    <Input
                      id="telegram_job_market_channel_id"
                      value={settings.telegram_job_market_channel_id || ""}
                      onChange={(e) => updateSetting('telegram_job_market_channel_id', e.target.value)}
                      placeholder="-100xxxxxxxxxx"
                      className="h-16 text-xl font-black border-slate-200 focus:border-primary/50 focus:ring-primary/10 rounded-2xl font-mono shadow-sm bg-slate-50/30"
                    />
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Briefcase className="h-4 w-4 text-primary" />
                      <Label htmlFor="telegram_job_market_channel_username" className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] font-inter">Job Market Username</Label>
                    </div>
                    <div className="relative">
                      <span className="absolute left-5 top-1/2 -translate-y-1/2 text-primary font-black text-xl">@</span>
                      <Input
                        id="telegram_job_market_channel_username"
                        value={settings.telegram_job_market_channel_username || ""}
                        onChange={(e) => updateSetting('telegram_job_market_channel_username', e.target.value)}
                        placeholder="job_channel"
                        className="h-16 pl-12 text-xl font-bold border-slate-200 focus:border-primary/50 focus:ring-primary/10 rounded-2xl font-inter shadow-sm bg-slate-50/30"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-10 border-t border-slate-100">
                  <p className="text-xs text-slate-400 font-medium font-inter leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <span className="font-bold text-slate-600 block mb-1">💼 Job Market Routing</span>
                    Automated job matching notifications and newly indexed hiring posts will be broadcasted to these credentials.
                  </p>
                </div>
                  
                <p className="text-xs text-slate-400 font-medium font-inter leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100 mt-4">
                  <span className="font-bold text-slate-600 block mb-1">💡 Fallback Routing</span>
                  New posts will broadcast here if they don't have a specific category-assigned channel.
                </p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Import History Tab */}
        {activeTab === "import-history" && (
          <ImportHistorySection />
        )}

        {/* AI Logs Tab */}
        {activeTab === "ai-logs" && (
          <AILogsSection />
        )}

        {/* Business Intelligence Tab */}
        {activeTab === "bi" && (
          <div className="space-y-6">
            <Card className="border-slate-200 shadow-sm rounded-3xl">
              <CardHeader className="border-b border-slate-100 bg-slate-50/50 p-8">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-primary/10 rounded-2xl">
                    <Settings className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-2xl font-bold text-slate-900">Business Intelligence Settings</CardTitle>
                    <p className="text-slate-500 mt-1">Configure business intelligence module settings.</p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="py-16 text-center text-slate-400 text-sm">
                Settings are coming soon. This feature will allow configuration of API connections, crawling schedules, and notification preferences.
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}

function ImportHistorySection() {
  const [documents, setDocuments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [pagination, setPagination] = useState({ page: 1, perPage: 15, total: 0, totalPages: 1 });
  const router = useRouter();

  const fetchHistory = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const data: any = await api.aiImport.getHistory({ page, per_page: pagination.perPage, search: search || undefined });
      setDocuments(Array.isArray(data) ? data : data.data || []);
      if (data.current_page) {
        setPagination((prev) => ({ ...prev, page: data.current_page, total: data.total || 0, totalPages: data.last_page || Math.ceil((data.total || 0) / prev.perPage) }));
      }
    } catch (err: any) { toast.error(err?.message || "Failed to load history"); }
    finally { setLoading(false); }
  }, [pagination.perPage, search]);

  useEffect(() => { fetchHistory(); }, [fetchHistory]);

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this import record?")) return;
    try { await api.aiImport.delete(id); toast.success("Deleted"); fetchHistory(); }
    catch { toast.error("Failed to delete"); }
  };

  const handleRetry = async (id: number) => {
    try { await api.aiImport.process(id); toast.success("Processing restarted"); router.push(`/admin/ai-import/${id}`); }
    catch { toast.error("Failed to retry"); }
  };

  const STATUS_MAP: Record<string, { label: string; variant: string; icon: any }> = {
    imported: { label: "Imported", variant: "default", icon: CheckCircle2 },
    failed: { label: "Failed", variant: "destructive", icon: XCircle },
    processing: { label: "Processing", variant: "secondary", icon: Loader2 },
    uploaded: { label: "Uploaded", variant: "outline", icon: Clock },
  };

  const columns: Column<any>[] = [
    { key: "original_name", header: "Filename", render: (doc) => (
      <div className="flex items-center gap-2.5">
        <div className="h-8 w-8 rounded-lg bg-slate-100 flex items-center justify-center"><FileText className="h-4 w-4 text-slate-500" /></div>
        <div>
          <p className="text-sm font-medium text-slate-900 truncate max-w-[200px]">{doc.original_name}</p>
          <p className="text-xs text-slate-400">{doc.size_formatted}</p>
        </div>
      </div>
    )},
    { key: "department", header: "Department", render: (doc) => <span className="text-sm text-slate-600">{(doc as any).department || "--"}</span> },
    { key: "questions_found", header: "Questions", render: (doc) => (
      <div className="text-sm"><span className="font-medium text-slate-900">{doc.questions_found || 0}</span><span className="text-slate-400"> / </span><span className="text-emerald-600 font-medium">{doc.questions_imported || 0}</span></div>
    )},
    { key: "created_at", header: "Date", render: (doc) => <span className="text-sm text-slate-500">{new Date(doc.created_at).toLocaleDateString()}</span> },
    { key: "status", header: "Status", render: (doc) => {
      const cfg = STATUS_MAP[doc.status] || STATUS_MAP.uploaded; const Icon = cfg.icon;
      return <Badge variant={cfg.variant as any} className="gap-1 text-[11px]"><Icon className={cn("h-3 w-3", (doc.status === "processing" || doc.status === "extracting") && "animate-spin")} />{cfg.label}</Badge>;
    }},
    { key: "id", header: "Actions", render: (doc) => (
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => router.push(`/admin/ai-import/${doc.id}`)} title="View"><Eye className="h-3.5 w-3.5" /></Button>
        {(doc.status === "uploaded" || doc.status === "failed") && (<Button variant="ghost" size="icon" className="h-7 w-7 text-primary" onClick={() => handleRetry(doc.id)} title="Retry"><RefreshCw className="h-3.5 w-3.5" /></Button>)}
        <Button variant="ghost" size="icon" className="h-7 w-7 text-red-500" onClick={() => handleDelete(doc.id)} title="Delete"><Trash2 className="h-3.5 w-3.5" /></Button>
      </div>
    )},
  ];

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <Card className="border-slate-200 shadow-xl rounded-[2.5rem] overflow-hidden bg-white">
        <CardHeader className="border-b border-slate-100 bg-slate-50/50 p-10">
          <div className="flex items-center gap-6">
            <div className="p-4 bg-indigo-500/10 rounded-2xl"><History className="h-8 w-8 text-indigo-500" /></div>
            <div>
              <CardTitle className="text-3xl font-black text-slate-900 font-outfit tracking-tighter">Import History</CardTitle>
              <p className="text-slate-500 font-inter mt-1 font-medium">View all past AI import sessions and their results.</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-8">
          <AdminDataTable
            title="Import History"
            columns={columns}
            data={documents}
            loading={loading}
            searchPlaceholder="Search history..."
            onSearch={setSearch}
            searchValue={search}
            pagination={{ page: pagination.page, limit: pagination.perPage, total: pagination.total, totalPages: pagination.totalPages }}
            onPageChange={fetchHistory}
            emptyMessage="No import history found."
          />
        </CardContent>
      </Card>
    </div>
  );
}

function AILogsSection() {
  interface LogEntry { id: string; timestamp: Date; provider: string; model: string; chunk: number; tokens: number; duration: number; status: "success" | "error" | "warning"; request_preview: string; response_preview: string; error?: string; }
  const MOCK_LOGS: LogEntry[] = Array.from({ length: 50 }, (_, i) => ({
    id: `log-${i}`,
    timestamp: new Date(Date.now() - i * 30000 - Math.random() * 60000),
    provider: ["openai", "anthropic", "google"][i % 3],
    model: ["gpt-4", "gpt-4-turbo", "claude-3-sonnet", "gemini-pro"][i % 4],
    chunk: Math.floor(i / 4) + 1,
    tokens: 200 + Math.floor(Math.random() * 800),
    duration: Number((1.2 + Math.random() * 4.8).toFixed(2)),
    status: i % 10 === 0 ? "error" : i % 7 === 0 ? "warning" : "success",
    request_preview: JSON.stringify({ prompt: `Extract questions from chunk ${Math.floor(i / 4) + 1}`, model: ["gpt-4", "gpt-4-turbo", "claude-3-sonnet", "gemini-pro"][i % 4], temperature: 0.3 }),
    response_preview: i % 10 === 0 ? JSON.stringify({ error: "Rate limit exceeded" }) : JSON.stringify({ questions: [{ type: "mcq", question: `Sample question ${i}` }] }),
    error: i % 10 === 0 ? "Rate limit exceeded. Retry in 20s." : undefined,
  }));
  const [logs, setLogs] = useState<LogEntry[]>(MOCK_LOGS);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterProvider, setFilterProvider] = useState("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = logs.filter((log) => {
    if (search && !log.request_preview.toLowerCase().includes(search.toLowerCase()) && !log.response_preview.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterStatus !== "all" && log.status !== filterStatus) return false;
    if (filterProvider !== "all" && log.provider !== filterProvider) return false;
    return true;
  });

  const STATUS_CONFIG = {
    success: { icon: CheckCircle2, label: "Success", color: "text-emerald-600 bg-emerald-50 border-emerald-200" },
    warning: { icon: AlertTriangle, label: "Warning", color: "text-amber-600 bg-amber-50 border-amber-200" },
    error: { icon: XCircle, label: "Error", color: "text-red-600 bg-red-50 border-red-200" },
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <Card className="border-slate-200 shadow-xl rounded-[2.5rem] overflow-hidden bg-white">
        <CardHeader className="border-b border-slate-100 bg-slate-50/50 p-10">
          <div className="flex items-center gap-6">
            <div className="p-4 bg-purple-500/10 rounded-2xl"><Terminal className="h-8 w-8 text-purple-500" /></div>
            <div>
              <CardTitle className="text-3xl font-black text-slate-900 font-outfit tracking-tighter">AI Logs</CardTitle>
              <p className="text-slate-500 font-inter mt-1 font-medium">Monitor AI processing requests, responses, and errors.</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-8 space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <div className="relative flex-1 w-full sm:w-72">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search logs..." className="h-9 pl-8 text-sm" />
            </div>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="h-9 w-28 text-xs"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="success">Success</SelectItem>
                <SelectItem value="warning">Warning</SelectItem>
                <SelectItem value="error">Error</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterProvider} onValueChange={setFilterProvider}>
              <SelectTrigger className="h-9 w-28 text-xs"><SelectValue placeholder="Provider" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Providers</SelectItem>
                <SelectItem value="openai">OpenAI</SelectItem>
                <SelectItem value="anthropic">Anthropic</SelectItem>
                <SelectItem value="google">Google</SelectItem>
              </SelectContent>
            </Select>
            <span className="text-xs text-slate-400">{filtered.length} of {logs.length} logs</span>
          </div>

          <div className="divide-y divide-slate-50 border border-slate-100 rounded-2xl overflow-hidden">
            {filtered.length === 0 ? (
              <div className="p-10 text-center">
                <Terminal className="h-10 w-10 text-slate-300 mx-auto mb-3" />
                <p className="text-sm font-medium text-slate-600">No logs found</p>
                <p className="text-xs text-slate-400 mt-1">Adjust filters to see more entries.</p>
              </div>
            ) : (
              filtered.map((log) => {
                const cfg = STATUS_CONFIG[log.status]; const Icon = cfg.icon; const isExpanded = expandedId === log.id;
                return (
                  <div key={log.id}>
                    <button type="button" onClick={() => setExpandedId(isExpanded ? null : log.id)} className="w-full flex items-center gap-4 p-4 text-left hover:bg-slate-50/50 transition-colors">
                      <div className={cn("h-8 w-8 rounded-lg flex items-center justify-center", cfg.color)}><Icon className="h-4 w-4" /></div>
                      <div className="flex-1 min-w-0 grid grid-cols-5 gap-3 text-xs">
                        <div><p className="font-medium text-slate-700">{new Date(log.timestamp).toLocaleTimeString()}</p><p className="text-slate-400">{new Date(log.timestamp).toLocaleDateString()}</p></div>
                        <div><p className="font-medium text-slate-700 capitalize">{log.provider}</p><p className="text-slate-400 truncate">{log.model}</p></div>
                        <div><p className="font-medium text-slate-700">Chunk {log.chunk}</p><p className="text-slate-400">{log.tokens} tokens</p></div>
                        <div><p className="font-medium text-slate-700">{log.duration}s</p><Badge variant="outline" className={cn("text-[10px] mt-0.5", cfg.color)}>{cfg.label}</Badge></div>
                        <div className="flex items-center">{isExpanded ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronRight className="h-4 w-4 text-slate-400" />}</div>
                      </div>
                    </button>
                    {isExpanded && (
                      <div className="px-4 pb-4 pl-16 space-y-3">
                        <div className="rounded-lg bg-slate-50 p-3"><p className="text-[11px] font-medium text-slate-500 mb-1.5">Request</p><pre className="text-xs text-slate-700 font-mono whitespace-pre-wrap">{log.request_preview}</pre></div>
                        {log.error && (<div className="rounded-lg bg-red-50 p-3 border border-red-100"><p className="text-[11px] font-medium text-red-600 mb-1.5">Error</p><p className="text-xs text-red-700">{log.error}</p></div>)}
                        <div className="rounded-lg bg-slate-50 p-3"><p className="text-[11px] font-medium text-slate-500 mb-1.5">Response</p><pre className="text-xs text-slate-700 font-mono whitespace-pre-wrap">{log.response_preview}</pre></div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function AdminSettingsPage() {
  return (
    <Suspense fallback={<div className="flex h-[60vh] items-center justify-center p-8"><RefreshCw className="h-6 w-6 animate-spin text-primary" /></div>}>
      <AdminSettingsContent />
    </Suspense>
  );
}
