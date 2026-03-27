"use client";

import React, { useEffect, useState } from "react";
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
  AlertTriangle
} from "lucide-react";

// Types for settings
interface SystemSettings {
  // Guest Access Settings
  guest_access_enabled: boolean;
  max_guest_questions: number;
  guest_exam_access: boolean;
  guest_exam_time_limit: number;

  // User Registration Settings
  registration_enabled: boolean;
  email_verification_required: boolean;
  auto_approve_users: boolean;
  default_user_role: string;

  // Exam Settings
  default_exam_duration: number;
  max_attempts_per_exam: number;
  show_correct_answers: boolean;
  allow_exam_review: boolean;
  passing_score_threshold: number;

  // Content Settings
  auto_approve_questions: boolean;
  question_review_required: boolean;
  max_daily_questions: number;
  enable_question_categories: boolean;

  // Notification Settings
  email_notifications_enabled: boolean;
  new_user_notification: boolean;
  exam_completion_notification: boolean;
  system_maintenance_notification: boolean;

  // Security Settings
  session_timeout: number;
  max_login_attempts: number;
  password_min_length: number;
  require_strong_password: boolean;
  enable_two_factor_auth: boolean;

  // Platform Settings
  platform_name: string;
  platform_description: string;
  contact_email: string;
  timezone: string;
  maintenance_mode: boolean;
  maintenance_message: string;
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

  // Fetch settings from API
  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      // TODO: Replace with actual API call
      // const response = await adminApi.getSettings();
      // setSettings(response.data);
      
      // For now, use default settings
      setTimeout(() => setLoading(false), 1000);
    } catch (error) {
      console.error("Failed to fetch settings:", error);
      setMessage({ type: 'error', text: "Failed to load settings. Please try again." });
      setLoading(false);
    }
  };

  const saveSettings = async () => {
    try {
      setSaving(true);
      // TODO: Replace with actual API call
      // await adminApi.updateSettings(settings);
      
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1500));
      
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
    { id: "registration", label: "Registration", icon: Shield },
    { id: "exam", label: "Exam Settings", icon: BookOpen },
    { id: "content", label: "Content", icon: FileText },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "security", label: "Security", icon: Shield },
    { id: "platform", label: "Platform", icon: Globe },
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

        {/* Registration Settings */}
        {activeTab === "registration" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                User Registration Settings
              </CardTitle>
              <p className="text-sm text-slate-500">
                Control how new users register and join your platform
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <Label htmlFor="registration_enabled">Enable User Registration</Label>
                  <p className="text-sm text-slate-500">Allow new users to create accounts</p>
                </div>
                <Switch
                  id="registration_enabled"
                  checked={settings.registration_enabled}
                  onCheckedChange={(checked) => updateSetting('registration_enabled', checked)}
                />
              </div>

              {settings.registration_enabled && (
                <>
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <Label htmlFor="email_verification_required">Require Email Verification</Label>
                      <p className="text-sm text-slate-500">Users must verify email before accessing</p>
                    </div>
                    <Switch
                      id="email_verification_required"
                      checked={settings.email_verification_required}
                      onCheckedChange={(checked) => updateSetting('email_verification_required', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <Label htmlFor="auto_approve_users">Auto-approve New Users</Label>
                      <p className="text-sm text-slate-500">Automatically approve new registrations</p>
                    </div>
                    <Switch
                      id="auto_approve_users"
                      checked={settings.auto_approve_users}
                      onCheckedChange={(checked) => updateSetting('auto_approve_users', checked)}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="default_user_role">Default User Role</Label>
                    <Select
                      value={settings.default_user_role}
                      onValueChange={(value) => updateSetting('default_user_role', value)}
                    >
                      <SelectTrigger className="w-full sm:w-64">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="student">Student</SelectItem>
                        <SelectItem value="encoder">Encoder</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-sm text-slate-500">Default role assigned to new users</p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        )}

        {/* Exam Settings */}
        {activeTab === "exam" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5" />
                Exam Settings
              </CardTitle>
              <p className="text-sm text-slate-500">
                Configure exam behavior and default settings
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="default_exam_duration">Default Exam Duration (minutes)</Label>
                <Input
                  id="default_exam_duration"
                  type="number"
                  min="5"
                  max="300"
                  value={settings.default_exam_duration}
                  onChange={(e) => updateSetting('default_exam_duration', parseInt(e.target.value))}
                  className="w-full sm:w-64"
                />
                <p className="text-sm text-slate-500">Default time limit for new exams</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="max_attempts_per_exam">Maximum Attempts Per Exam</Label>
                <Input
                  id="max_attempts_per_exam"
                  type="number"
                  min="1"
                  max="10"
                  value={settings.max_attempts_per_exam}
                  onChange={(e) => updateSetting('max_attempts_per_exam', parseInt(e.target.value))}
                  className="w-full sm:w-64"
                />
                <p className="text-sm text-slate-500">Maximum times a user can attempt the same exam</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="passing_score_threshold">Passing Score Threshold (%)</Label>
                <Input
                  id="passing_score_threshold"
                  type="number"
                  min="0"
                  max="100"
                  value={settings.passing_score_threshold}
                  onChange={(e) => updateSetting('passing_score_threshold', parseInt(e.target.value))}
                  className="w-full sm:w-64"
                />
                <p className="text-sm text-slate-500">Minimum score required to pass an exam</p>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <Label htmlFor="show_correct_answers">Show Correct Answers</Label>
                    <p className="text-sm text-slate-500">Display correct answers after exam completion</p>
                  </div>
                  <Switch
                    id="show_correct_answers"
                    checked={settings.show_correct_answers}
                    onCheckedChange={(checked) => updateSetting('show_correct_answers', checked)}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <Label htmlFor="allow_exam_review">Allow Exam Review</Label>
                    <p className="text-sm text-slate-500">Let users review completed exams</p>
                  </div>
                  <Switch
                    id="allow_exam_review"
                    checked={settings.allow_exam_review}
                    onCheckedChange={(checked) => updateSetting('allow_exam_review', checked)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Content Settings */}
        {activeTab === "content" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Content Settings
              </CardTitle>
              <p className="text-sm text-slate-500">
                Manage content creation and approval workflows
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <Label htmlFor="auto_approve_questions">Auto-approve Questions</Label>
                  <p className="text-sm text-slate-500">Automatically approve new questions</p>
                </div>
                <Switch
                  id="auto_approve_questions"
                  checked={settings.auto_approve_questions}
                  onCheckedChange={(checked) => updateSetting('auto_approve_questions', checked)}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <Label htmlFor="question_review_required">Require Question Review</Label>
                  <p className="text-sm text-slate-500">All questions must be reviewed before publishing</p>
                </div>
                <Switch
                  id="question_review_required"
                  checked={settings.question_review_required}
                  onCheckedChange={(checked) => updateSetting('question_review_required', checked)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="max_daily_questions">Maximum Daily Questions per Encoder</Label>
                <Input
                  id="max_daily_questions"
                  type="number"
                  min="1"
                  max="500"
                  value={settings.max_daily_questions}
                  onChange={(e) => updateSetting('max_daily_questions', parseInt(e.target.value))}
                  className="w-full sm:w-64"
                />
                <p className="text-sm text-slate-500">Limit questions an encoder can create per day</p>
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <Label htmlFor="enable_question_categories">Enable Question Categories</Label>
                  <p className="text-sm text-slate-500">Allow categorization of questions</p>
                </div>
                <Switch
                  id="enable_question_categories"
                  checked={settings.enable_question_categories}
                  onCheckedChange={(checked) => updateSetting('enable_question_categories', checked)}
                />
              </div>
            </CardContent>
          </Card>
        )}

        {/* Notification Settings */}
        {activeTab === "notifications" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-5 w-5" />
                Notification Settings
              </CardTitle>
              <p className="text-sm text-slate-500">
                Configure email notifications and alerts
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <Label htmlFor="email_notifications_enabled">Enable Email Notifications</Label>
                  <p className="text-sm text-slate-500">Send email notifications to users</p>
                </div>
                <Switch
                  id="email_notifications_enabled"
                  checked={settings.email_notifications_enabled}
                  onCheckedChange={(checked) => updateSetting('email_notifications_enabled', checked)}
                />
              </div>

              {settings.email_notifications_enabled && (
                <>
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <Label htmlFor="new_user_notification">New User Notifications</Label>
                      <p className="text-sm text-slate-500">Notify admins of new user registrations</p>
                    </div>
                    <Switch
                      id="new_user_notification"
                      checked={settings.new_user_notification}
                      onCheckedChange={(checked) => updateSetting('new_user_notification', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <Label htmlFor="exam_completion_notification">Exam Completion Notifications</Label>
                      <p className="text-sm text-slate-500">Notify users of exam completions</p>
                    </div>
                    <Switch
                      id="exam_completion_notification"
                      checked={settings.exam_completion_notification}
                      onCheckedChange={(checked) => updateSetting('exam_completion_notification', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <Label htmlFor="system_maintenance_notification">Maintenance Notifications</Label>
                      <p className="text-sm text-slate-500">Notify users of system maintenance</p>
                    </div>
                    <Switch
                      id="system_maintenance_notification"
                      checked={settings.system_maintenance_notification}
                      onCheckedChange={(checked) => updateSetting('system_maintenance_notification', checked)}
                    />
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        )}

        {/* Security Settings */}
        {activeTab === "security" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Security Settings
              </CardTitle>
              <p className="text-sm text-slate-500">
                Configure security policies and authentication
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="session_timeout">Session Timeout (minutes)</Label>
                <Input
                  id="session_timeout"
                  type="number"
                  min="5"
                  max="480"
                  value={settings.session_timeout}
                  onChange={(e) => updateSetting('session_timeout', parseInt(e.target.value))}
                  className="w-full sm:w-64"
                />
                <p className="text-sm text-slate-500">User session duration before automatic logout</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="max_login_attempts">Maximum Login Attempts</Label>
                <Input
                  id="max_login_attempts"
                  type="number"
                  min="3"
                  max="10"
                  value={settings.max_login_attempts}
                  onChange={(e) => updateSetting('max_login_attempts', parseInt(e.target.value))}
                  className="w-full sm:w-64"
                />
                <p className="text-sm text-slate-500">Maximum failed login attempts before lockout</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password_min_length">Minimum Password Length</Label>
                <Input
                  id="password_min_length"
                  type="number"
                  min="6"
                  max="50"
                  value={settings.password_min_length}
                  onChange={(e) => updateSetting('password_min_length', parseInt(e.target.value))}
                  className="w-full sm:w-64"
                />
                <p className="text-sm text-slate-500">Minimum characters required for passwords</p>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <Label htmlFor="require_strong_password">Require Strong Passwords</Label>
                    <p className="text-sm text-slate-500">Enforce password complexity requirements</p>
                  </div>
                  <Switch
                    id="require_strong_password"
                    checked={settings.require_strong_password}
                    onCheckedChange={(checked) => updateSetting('require_strong_password', checked)}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <Label htmlFor="enable_two_factor_auth">Enable Two-Factor Authentication</Label>
                    <p className="text-sm text-slate-500">Allow users to enable 2FA for added security</p>
                  </div>
                  <Switch
                    id="enable_two_factor_auth"
                    checked={settings.enable_two_factor_auth}
                  onCheckedChange={(checked) => updateSetting('enable_two_factor_auth', checked)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Platform Settings */}
        {activeTab === "platform" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Globe className="h-5 w-5" />
                Platform Settings
              </CardTitle>
              <p className="text-sm text-slate-500">
                Configure platform information and maintenance mode
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="platform_name">Platform Name</Label>
                <Input
                  id="platform_name"
                  value={settings.platform_name}
                  onChange={(e) => updateSetting('platform_name', e.target.value)}
                  className="w-full sm:w-96"
                />
                <p className="text-sm text-slate-500">Name of your platform displayed to users</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="platform_description">Platform Description</Label>
                <Textarea
                  id="platform_description"
                  value={settings.platform_description}
                  onChange={(e) => updateSetting('platform_description', e.target.value)}
                  className="w-full sm:w-96"
                  rows={3}
                />
                <p className="text-sm text-slate-500">Brief description of your platform</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="contact_email">Contact Email</Label>
                <Input
                  id="contact_email"
                  type="email"
                  value={settings.contact_email}
                  onChange={(e) => updateSetting('contact_email', e.target.value)}
                  className="w-full sm:w-96"
                />
                <p className="text-sm text-slate-500">Contact email for support and inquiries</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="timezone">Timezone</Label>
                <Select
                  value={settings.timezone}
                  onValueChange={(value) => updateSetting('timezone', value)}
                >
                  <SelectTrigger className="w-full sm:w-64">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="UTC">UTC</SelectItem>
                    <SelectItem value="America/New_York">Eastern Time (ET)</SelectItem>
                    <SelectItem value="America/Chicago">Central Time (CT)</SelectItem>
                    <SelectItem value="America/Denver">Mountain Time (MT)</SelectItem>
                    <SelectItem value="America/Los_Angeles">Pacific Time (PT)</SelectItem>
                    <SelectItem value="Europe/London">London (GMT)</SelectItem>
                    <SelectItem value="Europe/Paris">Paris (CET)</SelectItem>
                    <SelectItem value="Asia/Tokyo">Tokyo (JST)</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-sm text-slate-500">Platform default timezone</p>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <Label htmlFor="maintenance_mode">Maintenance Mode</Label>
                    <p className="text-sm text-slate-500">Put platform in maintenance mode</p>
                  </div>
                  <Switch
                    id="maintenance_mode"
                    checked={settings.maintenance_mode}
                    onCheckedChange={(checked) => updateSetting('maintenance_mode', checked)}
                  />
                </div>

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
