"use client";

import React from "react";
import Link from "next/link";
import { useAdminSettings } from "@/hooks/use-admin-settings";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  BookOpen,
  Save,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Timer,
  Repeat,
  Target,
} from "lucide-react";

export default function ExamSettingsPage() {
  const {
    settings,
    loading,
    saving,
    error,
    dirty,
    saveSettings,
    updateSetting,
    resetSettings,
    fetchSettings,
  } = useAdminSettings();

  const setNumber = (key: string, raw: string) => {
    const n = Number(raw);
    if (raw !== "" && !Number.isNaN(n)) updateSetting(key, n);
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-3">
        <RefreshCw className="h-6 w-6 animate-spin text-primary" />
        <p className="text-sm text-slate-500">Loading exam settings...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <Link href="/admin/settings">
            <Button variant="ghost" size="icon" className="rounded-xl" aria-label="Back to settings">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-50 rounded-2xl">
              <BookOpen className="h-6 w-6 text-emerald-600" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Exam Settings</h1>
              <p className="text-slate-500 text-sm">Configure global exam behavior and scoring rules</p>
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
            onClick={resetSettings}
            disabled={!dirty || saving}
            className="rounded-xl"
          >
            <RotateCcw className="h-4 w-4 mr-2" />
            Reset
          </Button>
          <Button
            onClick={saveSettings}
            disabled={saving || !dirty}
            className="rounded-xl"
            title={!dirty ? "No changes to save" : undefined}
          >
            {saving ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>

      {error && (
        <Card className="rounded-2xl border-red-200 bg-red-50">
          <CardContent className="p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <ShieldAlert className="h-5 w-5 text-red-600 shrink-0" />
              <div>
                <p className="font-semibold text-red-900 text-sm">Could not load settings</p>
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

      <Card className="rounded-2xl border-slate-200">
        <CardContent className="p-8 space-y-8">
          <div>
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4">
              Defaults for new exams
            </h2>
            <div className="grid gap-6 md:grid-cols-3">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <Timer className="h-3.5 w-3.5" /> Default Duration
                </Label>
                <div className="relative">
                  <Input
                    type="number"
                    min="5"
                    max="300"
                    value={settings.default_exam_duration || 60}
                    onChange={(e) => setNumber("default_exam_duration", e.target.value)}
                    className="h-14 text-2xl font-bold rounded-xl pr-14"
                    aria-label="Default exam duration in minutes"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-sm">min</span>
                </div>
                <p className="text-xs text-slate-400">Default time limit for new exams (5–300)</p>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <Repeat className="h-3.5 w-3.5" /> Max Attempts
                </Label>
                <Input
                  type="number"
                  min="1"
                  max="10"
                  value={settings.max_attempts_per_exam || 3}
                  onChange={(e) => setNumber("max_attempts_per_exam", e.target.value)}
                  className="h-14 text-2xl font-bold rounded-xl text-center"
                  aria-label="Max attempts per exam"
                />
                <p className="text-xs text-slate-400">Limit tries per exam for learners (1–10)</p>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <Target className="h-3.5 w-3.5" /> Passing Mark
                </Label>
                <div className="relative">
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    value={settings.passing_score_threshold || 70}
                    onChange={(e) => setNumber("passing_score_threshold", e.target.value)}
                    className="h-14 text-2xl font-bold rounded-xl text-center pr-10"
                    aria-label="Passing score threshold in percent"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 font-bold text-primary">%</span>
                </div>
                <p className="text-xs text-slate-400">Minimum percentage to pass (0–100)</p>
              </div>
            </div>
          </div>

          <div className="space-y-4 pt-6 border-t border-slate-100">
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              After the exam
            </h2>
            <div className="flex items-center justify-between p-5 rounded-xl bg-white border border-slate-100 shadow-sm">
              <div className="space-y-1 pr-4">
                <Label className="text-lg font-bold text-slate-900">Show Correct Answers</Label>
                <p className="text-sm text-slate-500">Show explanations and correct answers after exam completion</p>
              </div>
              <Switch
                checked={!!settings.show_correct_answers}
                onCheckedChange={(c) => updateSetting("show_correct_answers", c)}
                aria-label="Show correct answers"
              />
            </div>

            <div className="flex items-center justify-between p-5 rounded-xl bg-white border border-slate-100 shadow-sm">
              <div className="space-y-1 pr-4">
                <Label className="text-lg font-bold text-slate-900">Allow Exam Review</Label>
                <p className="text-sm text-slate-500">Enable learners to revisit and study their submitted responses</p>
              </div>
              <Switch
                checked={!!settings.allow_exam_review}
                onCheckedChange={(c) => updateSetting("allow_exam_review", c)}
                aria-label="Allow exam review"
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
