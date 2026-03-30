"use client";

import React, { useEffect, useState } from "react";
import { adminApi } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
  X
} from "lucide-react";
import { planApi, Plan } from "@/lib/api";
import { toast } from "sonner";

// Types for settings
interface SystemSettings {
  [key: string]: any;
}

export default function AdminSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<SystemSettings>({
    // Guest Access Settings
    guest_access_enabled: true,
    max_guest_questions: 10,
    guest_exam_access: false,
    guest_exam_time_limit: 30,

    // User Registration Settings
    registration_enabled: true,
    email_verification_required: true,
    auto_approve_users: false,
    default_user_role: "student",

    // Exam Settings
    default_exam_duration: 60,
    max_attempts_per_exam: 3,
    show_correct_answers: true,
    allow_exam_review: true,
    passing_score_threshold: 70,

    // Content Settings
    auto_approve_questions: false,
    question_review_required: true,
    max_daily_questions: 50,
    enable_question_categories: true,

    // Notification Settings
    email_notifications_enabled: true,
    new_user_notification: true,
    exam_completion_notification: true,
    system_maintenance_notification: true,

    // Security Settings
    session_timeout: 120,
    max_login_attempts: 5,
    password_min_length: 8,
    require_strong_password: true,
    enable_two_factor_auth: false,

    // Platform Settings
    platform_name: "Ofijan CMS",
    platform_description: "Comprehensive Exam Management System",
    contact_email: "admin@ofijan.com",
    timezone: "UTC",
    maintenance_mode: false,
    maintenance_message: "System is currently under maintenance. Please check back later.",
  });

  const [activeTab, setActiveTab] = useState("guest");
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  
  // Subscription plans state
  const [plans, setPlans] = useState<Plan[]>([]);
  const [isLoadingPlans, setIsLoadingPlans] = useState(false);
  const [isPlanDialogOpen, setIsPlanDialogOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<Partial<Plan> | null>(null);

  // Fetch initial data
  useEffect(() => {
    fetchSettings();
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    try {
      setIsLoadingPlans(true);
      const response = await planApi.getAdminAll();
      if (response && response.plans) {
        setPlans(response.plans);
      }
    } catch (error) {
      console.error("Failed to fetch plans:", error);
    } finally {
      setIsLoadingPlans(false);
    }
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlan) return;

    try {
      if (editingPlan.id) {
        await planApi.update(editingPlan.id, editingPlan);
        toast.success("Plan updated successfully");
      } else {
        await planApi.create(editingPlan);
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
        // Convert string values to appropriate types if needed
        const processedSettings: SystemSettings = {};
        Object.entries(data).forEach(([key, value]) => {
          if (value === 'true' || value === '1') processedSettings[key] = true;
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
    if (confirm("Are you sure you want to reset all settings to default values? This action cannot be undone.")) {
      // Reset to default values
      setSettings({
        guest_access_enabled: true,
        max_guest_questions: 10,
        guest_exam_access: false,
        guest_exam_time_limit: 30,
        registration_enabled: true,
        email_verification_required: true,
        auto_approve_users: false,
        default_user_role: "student",
        default_exam_duration: 60,
        max_attempts_per_exam: 3,
        show_correct_answers: true,
        allow_exam_review: true,
        passing_score_threshold: 70,
        auto_approve_questions: false,
        question_review_required: true,
        max_daily_questions: 50,
        enable_question_categories: true,
        email_notifications_enabled: true,
        new_user_notification: true,
        exam_completion_notification: true,
        system_maintenance_notification: true,
        session_timeout: 120,
        max_login_attempts: 5,
        password_min_length: 8,
        require_strong_password: true,
        enable_two_factor_auth: false,
        platform_name: "Ofijan CMS",
        platform_description: "Comprehensive Exam Management System",
        contact_email: "admin@ofijan.com",
        timezone: "UTC",
        maintenance_mode: false,
        maintenance_message: "System is currently under maintenance. Please check back later.",
      });
      setMessage({ type: 'success', text: "Settings reset to defaults!" });
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const updateSetting = (key: keyof SystemSettings, value: any) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  const tabs = [
    { id: "guest", label: "Guest Access", icon: Users },
    { id: "exam", label: "Exam Settings", icon: BookOpen },
    { id: "plans", label: "Subscription Plans", icon: CreditCard },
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">System Settings</h1>
          <p className="text-slate-500">Configure platform settings and preferences</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={resetToDefaults}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Reset to Defaults
          </Button>
          <Button onClick={saveSettings} disabled={saving}>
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
        <div className={`p-4 rounded-lg flex items-center gap-3 ${
          message.type === 'success' 
            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
            : 'bg-red-50 text-red-700 border border-red-200'
        }`}>
          {message.type === 'success' ? (
            <CheckCircle className="h-5 w-5" />
          ) : (
            <AlertTriangle className="h-5 w-5" />
          )}
          <span className="font-medium">{message.text}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-slate-200">
        <nav className="flex space-x-8">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                  activeTab === tab.id
                    ? 'border-primary text-primary'
                    : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Tab Content */}
      <div className="space-y-6">
        {/* Guest Access Settings */}
        {activeTab === "guest" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Guest Access Settings
              </CardTitle>
              <p className="text-sm text-slate-500">
                Configure what non-logged-in users can access on your platform
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <Label htmlFor="guest_access_enabled">Enable Guest Access</Label>
                  <p className="text-sm text-slate-500">Allow users to browse content without logging in</p>
                </div>
                <Switch
                  id="guest_access_enabled"
                  checked={settings.guest_access_enabled}
                  onCheckedChange={(checked) => updateSetting('guest_access_enabled', checked)}
                />
              </div>

              {settings.guest_access_enabled && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="max_guest_questions">Maximum Questions for Guests</Label>
                    <Input
                      id="max_guest_questions"
                      type="number"
                      min="1"
                      max="100"
                      value={settings.max_guest_questions}
                      onChange={(e) => updateSetting('max_guest_questions', parseInt(e.target.value))}
                      className="w-full sm:w-64"
                    />
                    <p className="text-sm text-slate-500">Number of questions guests can view without registration</p>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <Label htmlFor="guest_exam_access">Allow Guest Exam Access</Label>
                      <p className="text-sm text-slate-500">Let guests attempt practice exams</p>
                    </div>
                    <Switch
                      id="guest_exam_access"
                      checked={settings.guest_exam_access}
                      onCheckedChange={(checked) => updateSetting('guest_exam_access', checked)}
                    />
                  </div>

                  {settings.guest_exam_access && (
                    <div className="space-y-2">
                      <Label htmlFor="guest_exam_time_limit">Guest Exam Time Limit (minutes)</Label>
                      <Input
                        id="guest_exam_time_limit"
                        type="number"
                        min="5"
                        max="120"
                        value={settings.guest_exam_time_limit}
                        onChange={(e) => updateSetting('guest_exam_time_limit', parseInt(e.target.value))}
                        className="w-full sm:w-64"
                      />
                      <p className="text-sm text-slate-500">Time limit for guest exam attempts</p>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        )}

        {/* Subscription Plans Tab */}
        {activeTab === "plans" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-medium text-slate-900 font-inter">Manage Subscription Plans</h3>
                <p className="text-sm text-slate-500 font-inter">Create and modify payment plans for students</p>
              </div>
              <Button 
                onClick={() => {
                  setEditingPlan({ name: "", price: 0, duration_days: 30, description: "", is_active: true });
                  setIsPlanDialogOpen(true);
                }}
                className="bg-primary hover:bg-primary/90 text-white font-medium px-4 py-2 rounded-lg transition-all duration-200 flex items-center gap-2 shadow-sm"
              >
                <Plus className="h-4 w-4" />
                Add New Plan
              </Button>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {plans.map((plan) => (
                <Card key={plan.id} className={`group border-slate-200 hover:border-primary/30 hover:shadow-md transition-all duration-300 ${!plan.is_active ? 'opacity-70 bg-slate-50' : 'bg-white'}`}>
                  <CardHeader className="pb-3 px-6 pt-6">
                    <div className="flex items-center justify-between mb-3">
                       <Badge className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wide uppercase ${
                         plan.is_active 
                           ? "bg-emerald-100 text-emerald-700 border-emerald-200" 
                           : "bg-slate-100 text-slate-600 border-slate-200"
                       }`}>
                        {plan.is_active ? "Active" : "Inactive"}
                      </Badge>
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500 hover:text-primary hover:bg-primary/5 rounded-full" onClick={() => {
                          setEditingPlan(plan);
                          setIsPlanDialogOpen(true);
                        }}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-full" onClick={() => handleDeletePlan(plan.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                    <CardTitle className="text-xl font-bold text-slate-900 font-outfit">{plan.name}</CardTitle>
                    <div className="mt-2 flex items-baseline gap-1.5">
                      <span className="text-3xl font-extrabold text-primary font-inter leading-none">${plan.price}</span>
                      <span className="text-sm font-medium text-slate-500 font-inter">/ {plan.duration_days} days</span>
                    </div>
                  </CardHeader>
                  <CardContent className="px-6 pb-6 pt-0">
                    <p className="text-sm leading-relaxed text-slate-600 mb-6 h-12 overflow-hidden line-clamp-2 font-inter">
                      {plan.description || "Premium access to all platform features and exams."}
                    </p>
                    <div className="pt-4 border-t border-slate-100 flex justify-between items-center text-[13px] font-medium text-slate-500">
                      <span className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5" />
                        {plan.duration_days} Days
                      </span>
                      <span className="flex items-center gap-1.5">
                        <CheckCircle className="h-3.5 w-3.5 text-emerald-500" />
                        Full Access
                      </span>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {plans.length === 0 && !isLoadingPlans && (
                <div className="col-span-full py-20 text-center bg-slate-50/50 rounded-xl border-2 border-dashed border-slate-200 flex flex-col items-center">
                  <div className="h-16 w-16 bg-white rounded-full shadow-sm flex items-center justify-center mb-4 border border-slate-100">
                    <CreditCard className="h-8 w-8 text-slate-300" />
                  </div>
                  <h4 className="text-lg font-semibold text-slate-800 font-outfit">No Subscription Plans</h4>
                  <p className="text-slate-500 max-w-xs mx-auto mb-6 font-inter">Get started by creating your first subscription tier for students.</p>
                  <Button 
                    onClick={() => {
                      setEditingPlan({ name: "", price: 0, duration_days: 30, description: "", is_active: true });
                      setIsPlanDialogOpen(true);
                    }}
                    variant="outline"
                    className="border-primary/20 hover:border-primary/40 text-primary"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Create Plan
                  </Button>
                </div>
              )}
            </div>
            
            {/* Plan Modal Overlay */}
            {isPlanDialogOpen && editingPlan && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                <Card className="w-full max-w-lg shadow-2xl border-none overflow-hidden animate-in zoom-in-95 duration-200">
                  <CardHeader className="bg-slate-50 border-b border-slate-100 px-6 py-4">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-xl font-bold text-slate-900 font-outfit">
                        {editingPlan.id ? 'Edit Plan' : 'Create New Plan'}
                      </CardTitle>
                      <Button variant="ghost" size="icon" className="rounded-full hover:bg-slate-200" onClick={() => setIsPlanDialogOpen(false)}>
                        <X className="h-4 w-4 text-slate-500" />
                      </Button>
                    </div>
                  </CardHeader>
                  <form onSubmit={handleSavePlan}>
                    <CardContent className="p-6 space-y-5">
                      <div className="space-y-2">
                        <Label htmlFor="plan_name" className="text-sm font-semibold text-slate-700">Plan Name</Label>
                        <Input 
                          id="plan_name" 
                          value={editingPlan.name} 
                          onChange={(e) => setEditingPlan({...editingPlan, name: e.target.value})}
                          required
                          placeholder="e.g., Ultimate Pro"
                          className="h-11 border-slate-200 focus:border-primary/40 focus:ring-primary/10 transition-all rounded-lg"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="plan_price" className="text-sm font-semibold text-slate-700">Price ($)</Label>
                          <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">$</span>
                            <Input 
                              id="plan_price" 
                              type="number"
                              step="0.01"
                              value={editingPlan.price} 
                              onChange={(e) => setEditingPlan({...editingPlan, price: parseFloat(e.target.value)})}
                              required
                              className="pl-7 h-11 border-slate-200 focus:border-primary/40 focus:ring-primary/10 transition-all rounded-lg"
                            />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="plan_duration" className="text-sm font-semibold text-slate-700">Duration (days)</Label>
                          <Input 
                            id="plan_duration" 
                            type="number"
                            value={editingPlan.duration_days} 
                            onChange={(e) => setEditingPlan({...editingPlan, duration_days: parseInt(e.target.value)})}
                            required
                            className="h-11 border-slate-200 focus:border-primary/40 focus:ring-primary/10 transition-all rounded-lg"
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="plan_desc" className="text-sm font-semibold text-slate-700">Description</Label>
                        <Textarea 
                          id="plan_desc" 
                          value={editingPlan.description} 
                          onChange={(e) => setEditingPlan({...editingPlan, description: e.target.value})}
                          rows={3}
                          placeholder="List features included in this plan..."
                          className="border-slate-200 focus:border-primary/40 focus:ring-primary/10 transition-all rounded-lg resize-none"
                        />
                      </div>
                      <div className="flex items-center justify-between pt-2 px-1">
                        <div className="space-y-0.5">
                          <Label htmlFor="plan_active" className="text-sm font-semibold text-slate-900">Active Status</Label>
                          <p className="text-xs text-slate-500">Enable or disable this plan for new registrations</p>
                        </div>
                        <Switch 
                          id="plan_active" 
                          checked={editingPlan.is_active} 
                          onCheckedChange={(checked) => setEditingPlan({...editingPlan, is_active: checked})}
                          className="data-[state=checked]:bg-emerald-500"
                        />
                      </div>
                    </CardContent>
                    <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
                      <Button type="button" variant="ghost" onClick={() => setIsPlanDialogOpen(false)} className="text-slate-600 font-medium">Cancel</Button>
                      <Button type="submit" className="bg-primary hover:bg-primary/90 text-white font-semibold px-6 rounded-lg min-w-[100px]">
                        {editingPlan.id ? 'Save Changes' : 'Create Plan'}
                      </Button>
                    </div>
                  </form>
                </Card>
              </div>
            )}
          </div>
        )}

                {settings.maintenance_mode && (
                  <div className="space-y-2">
                    <Label htmlFor="maintenance_message">Maintenance Message</Label>
                    <Textarea
                      id="maintenance_message"
                      value={settings.maintenance_message}
                      onChange={(e) => updateSetting('maintenance_message', e.target.value)}
                      className="w-full sm:w-96"
                      rows={3}
                    />
                    <p className="text-sm text-slate-500">Message displayed to users during maintenance</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
