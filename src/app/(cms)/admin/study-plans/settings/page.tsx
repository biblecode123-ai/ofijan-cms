"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { studyAdminApi } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ArrowLeft,
  RefreshCw,
  Loader2,
  RotateCcw,
  Save,
  Settings,
  Clock,
  Target,
  Bell,
  BookOpen,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";

interface StudyPlanSettings {
  // General Settings
  min_daily_study_minutes: number;
  max_daily_study_minutes: number;
  min_session_duration: number;
  max_session_duration: number;
  default_break_duration: number;
  reminder_lead_time: number;
  default_study_plan_duration: number;

  // Quiz Rules
  quiz_after_course_completion: boolean;
  quiz_after_chapter_completion: boolean;
  quiz_after_topic_completion: boolean;
  min_quiz_questions: number;
  max_quiz_questions: number;

  // Reminder Rules
  send_study_reminder: boolean;
  send_missed_session_reminder: boolean;
  send_quiz_reminder: boolean;
  send_exit_exam_reminder: boolean;

  // Exit Exam Rules
  use_blueprint_courses: boolean;
  use_blueprint_chapters: boolean;
  prioritize_weak_areas: boolean;
  auto_include_uncovered_chapters: boolean;
}

const DEFAULT_SETTINGS: StudyPlanSettings = {
  min_daily_study_minutes: 30,
  max_daily_study_minutes: 240,
  min_session_duration: 15,
  max_session_duration: 120,
  default_break_duration: 10,
  reminder_lead_time: 30,
  default_study_plan_duration: 30,
  quiz_after_course_completion: true,
  quiz_after_chapter_completion: false,
  quiz_after_topic_completion: false,
  min_quiz_questions: 5,
  max_quiz_questions: 20,
  send_study_reminder: true,
  send_missed_session_reminder: true,
  send_quiz_reminder: false,
  send_exit_exam_reminder: true,
  use_blueprint_courses: true,
  use_blueprint_chapters: true,
  prioritize_weak_areas: true,
  auto_include_uncovered_chapters: false,
};

export default function StudyPlanSettingsPage() {
  const [settings, setSettings] = useState<StudyPlanSettings | null>(null);
  const [savedSettings, setSavedSettings] = useState<StudyPlanSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSettings = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response: any = await studyAdminApi.getSettings();
      const fetchedSettings = response?.settings ?? response?.data ?? response;
      if (
        !fetchedSettings ||
        typeof fetchedSettings !== "object" ||
        Object.keys(fetchedSettings).length === 0
      ) {
        throw new Error("The server returned no study plan settings.");
      }
      const next: StudyPlanSettings = { ...DEFAULT_SETTINGS, ...fetchedSettings };
      setSettings(next);
      setSavedSettings(next);
    } catch (err) {
      console.error("[StudyPlanSettings] Error:", err);
      setError(err instanceof Error ? err.message : "Failed to load settings");
      setSettings(null);
      setSavedSettings(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const updateField = <K extends keyof StudyPlanSettings>(key: K, value: StudyPlanSettings[K]) => {
    setSettings((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const resetSettings = () => {
    if (savedSettings) setSettings(savedSettings);
  };

  const dirty =
    !!settings && !!savedSettings && JSON.stringify(settings) !== JSON.stringify(savedSettings);

  const handleSave = async () => {
    if (!settings) return;
    setIsSaving(true);
    try {
      await studyAdminApi.updateSettings(settings);
      setSavedSettings(settings);
      toast.success("Settings saved successfully");
    } catch (err) {
      console.error("[StudyPlanSettings] Save error:", err);
      toast.error(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto p-4 md:p-8">
        <div className="flex items-center gap-4">
          <Skeleton className="h-10 w-10 rounded-xl" />
          <div className="space-y-2">
            <Skeleton className="h-9 w-64" />
            <Skeleton className="h-4 w-80" />
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-64 rounded-3xl" />)}
        </div>
        <p className="text-sm text-slate-500 text-center">Loading study plan settings...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-4 md:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <Link href="/admin/study-plans">
            <Button variant="ghost" size="icon" className="rounded-xl" aria-label="Back to study plans">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-violet-50 rounded-2xl">
              <Settings className="h-6 w-6 text-[#594fb6]" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">
                Study Plan Settings
              </h1>
              <p className="text-slate-600 font-normal text-sm mt-0.5">
                Configure study plan generation rules and parameters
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
          <Button
            variant="outline"
            size="sm"
            onClick={resetSettings}
            disabled={!dirty || isSaving}
            className="border-slate-200 text-slate-600 bg-white h-9 px-4 rounded-lg font-semibold hover:bg-slate-50"
          >
            <RotateCcw className="h-4 w-4 mr-2" />
            Reset
          </Button>
          <Button
            size="sm"
            onClick={handleSave}
            disabled={!dirty || isSaving}
            title={!dirty ? "No changes to save" : undefined}
            className="bg-[#594fb6] hover:bg-[#4a3f9a] text-white h-9 px-4 rounded-lg font-semibold"
          >
            {isSaving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
            {isSaving ? "Saving..." : "Save Settings"}
          </Button>
        </div>
      </div>

      {error && (
        <Card className="rounded-2xl border-red-200 bg-red-50">
          <CardContent className="p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <ShieldAlert className="h-5 w-5 text-red-600 shrink-0" />
              <div>
                <p className="font-semibold text-red-900 text-sm">Could not load study plan settings</p>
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

      {settings && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* General Settings */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-xl font-semibold">
                <Clock className="h-5 w-5 text-[#594fb6]" />
                General Settings
              </CardTitle>
              <CardDescription className="text-base">Configure study time parameters</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="min_daily_study_minutes" className="text-sm font-medium">Minimum Daily Study Minutes</Label>
                <Input
                  id="min_daily_study_minutes"
                  type="number"
                  value={settings.min_daily_study_minutes}
                  onChange={(e) => updateField("min_daily_study_minutes", parseInt(e.target.value) || 0)}
                  className="border-slate-200 h-11 text-base"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="max_daily_study_minutes" className="text-sm font-medium">Maximum Daily Study Minutes</Label>
                <Input
                  id="max_daily_study_minutes"
                  type="number"
                  value={settings.max_daily_study_minutes}
                  onChange={(e) => updateField("max_daily_study_minutes", parseInt(e.target.value) || 0)}
                  className="border-slate-200 h-11 text-base"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="min_session_duration" className="text-sm font-medium">Minimum Session Duration (minutes)</Label>
                <Input
                  id="min_session_duration"
                  type="number"
                  value={settings.min_session_duration}
                  onChange={(e) => updateField("min_session_duration", parseInt(e.target.value) || 0)}
                  className="border-slate-200 h-11 text-base"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="max_session_duration" className="text-sm font-medium">Maximum Session Duration (minutes)</Label>
                <Input
                  id="max_session_duration"
                  type="number"
                  value={settings.max_session_duration}
                  onChange={(e) => updateField("max_session_duration", parseInt(e.target.value) || 0)}
                  className="border-slate-200 h-11 text-base"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="default_break_duration" className="text-sm font-medium">Default Break Duration (minutes)</Label>
                <Input
                  id="default_break_duration"
                  type="number"
                  value={settings.default_break_duration}
                  onChange={(e) => updateField("default_break_duration", parseInt(e.target.value) || 0)}
                  className="border-slate-200 h-11 text-base"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="reminder_lead_time" className="text-sm font-medium">Reminder Lead Time (minutes)</Label>
                <Input
                  id="reminder_lead_time"
                  type="number"
                  value={settings.reminder_lead_time}
                  onChange={(e) => updateField("reminder_lead_time", parseInt(e.target.value) || 0)}
                  className="border-slate-200 h-11 text-base"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="default_study_plan_duration" className="text-sm font-medium">Default Study Plan Duration (days)</Label>
                <Input
                  id="default_study_plan_duration"
                  type="number"
                  value={settings.default_study_plan_duration}
                  onChange={(e) => updateField("default_study_plan_duration", parseInt(e.target.value) || 0)}
                  className="border-slate-200 h-11 text-base"
                />
              </div>
            </CardContent>
          </Card>

          {/* Quiz Rules */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-xl font-semibold">
                <Target className="h-5 w-5 text-[#594fb6]" />
                Quiz Rules
              </CardTitle>
              <CardDescription className="text-base">Configure automatic quiz generation</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex items-center justify-between">
                <Label htmlFor="quiz_after_course_completion" className="cursor-pointer">Quiz After Course Completion</Label>
                <Switch
                  id="quiz_after_course_completion"
                  checked={settings.quiz_after_course_completion}
                  onCheckedChange={(checked) => updateField("quiz_after_course_completion", checked)}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="quiz_after_chapter_completion" className="cursor-pointer">Quiz After Chapter Completion</Label>
                <Switch
                  id="quiz_after_chapter_completion"
                  checked={settings.quiz_after_chapter_completion}
                  onCheckedChange={(checked) => updateField("quiz_after_chapter_completion", checked)}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="quiz_after_topic_completion" className="cursor-pointer">Quiz After Topic Completion</Label>
                <Switch
                  id="quiz_after_topic_completion"
                  checked={settings.quiz_after_topic_completion}
                  onCheckedChange={(checked) => updateField("quiz_after_topic_completion", checked)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="min_quiz_questions" className="text-sm font-medium">Minimum Quiz Questions</Label>
                <Input
                  id="min_quiz_questions"
                  type="number"
                  value={settings.min_quiz_questions}
                  onChange={(e) => updateField("min_quiz_questions", parseInt(e.target.value) || 0)}
                  className="border-slate-200 h-11 text-base"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="max_quiz_questions" className="text-sm font-medium">Maximum Quiz Questions</Label>
                <Input
                  id="max_quiz_questions"
                  type="number"
                  value={settings.max_quiz_questions}
                  onChange={(e) => updateField("max_quiz_questions", parseInt(e.target.value) || 0)}
                  className="border-slate-200 h-11 text-base"
                />
              </div>
            </CardContent>
          </Card>

          {/* Reminder Rules */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-xl font-semibold">
                <Bell className="h-5 w-5 text-[#594fb6]" />
                Reminder Rules
              </CardTitle>
              <CardDescription className="text-base">Configure study reminders</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex items-center justify-between">
                <Label htmlFor="send_study_reminder" className="cursor-pointer">Send Study Reminder</Label>
                <Switch
                  id="send_study_reminder"
                  checked={settings.send_study_reminder}
                  onCheckedChange={(checked) => updateField("send_study_reminder", checked)}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="send_missed_session_reminder" className="cursor-pointer">Send Missed Session Reminder</Label>
                <Switch
                  id="send_missed_session_reminder"
                  checked={settings.send_missed_session_reminder}
                  onCheckedChange={(checked) => updateField("send_missed_session_reminder", checked)}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="send_quiz_reminder" className="cursor-pointer">Send Quiz Reminder</Label>
                <Switch
                  id="send_quiz_reminder"
                  checked={settings.send_quiz_reminder}
                  onCheckedChange={(checked) => updateField("send_quiz_reminder", checked)}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="send_exit_exam_reminder" className="cursor-pointer">Send Exit Exam Reminder</Label>
                <Switch
                  id="send_exit_exam_reminder"
                  checked={settings.send_exit_exam_reminder}
                  onCheckedChange={(checked) => updateField("send_exit_exam_reminder", checked)}
                />
              </div>
            </CardContent>
          </Card>

          {/* Exit Exam Rules */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-xl font-semibold">
                <BookOpen className="h-5 w-5 text-[#594fb6]" />
                Exit Exam Rules
              </CardTitle>
              <CardDescription className="text-base">Configure Exit Exam preparation</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex items-center justify-between">
                <Label htmlFor="use_blueprint_courses" className="cursor-pointer">Use Blueprint Courses</Label>
                <Switch
                  id="use_blueprint_courses"
                  checked={settings.use_blueprint_courses}
                  onCheckedChange={(checked) => updateField("use_blueprint_courses", checked)}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="use_blueprint_chapters" className="cursor-pointer">Use Blueprint Chapters</Label>
                <Switch
                  id="use_blueprint_chapters"
                  checked={settings.use_blueprint_chapters}
                  onCheckedChange={(checked) => updateField("use_blueprint_chapters", checked)}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="prioritize_weak_areas" className="cursor-pointer">Prioritize Weak Areas</Label>
                <Switch
                  id="prioritize_weak_areas"
                  checked={settings.prioritize_weak_areas}
                  onCheckedChange={(checked) => updateField("prioritize_weak_areas", checked)}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="auto_include_uncovered_chapters" className="cursor-pointer">Auto Include Uncovered Chapters</Label>
                <Switch
                  id="auto_include_uncovered_chapters"
                  checked={settings.auto_include_uncovered_chapters}
                  onCheckedChange={(checked) => updateField("auto_include_uncovered_chapters", checked)}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
