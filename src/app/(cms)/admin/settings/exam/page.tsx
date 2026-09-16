"use client";

import React from "react";
import Link from "next/link";
import { useAdminSettings } from "@/hooks/use-admin-settings";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ArrowLeft, BookOpen, Save, RefreshCw } from "lucide-react";

export default function ExamSettingsPage() {
  const { settings, loading, saving, saveSettings, updateSetting } = useAdminSettings();

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <RefreshCw className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center gap-4 mb-8">
        <Link href="/admin/settings">
          <Button variant="ghost" size="icon" className="rounded-xl">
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
        <div className="ml-auto">
          <Button onClick={saveSettings} disabled={saving} className="rounded-xl">
            {saving ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>

      <Card className="rounded-2xl border-slate-200">
        <CardContent className="p-8 space-y-8">
          <div className="grid gap-6 md:grid-cols-3">
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Default Duration</Label>
              <div className="relative">
                <Input
                  type="number"
                  min="5"
                  max="300"
                  value={settings.default_exam_duration || 60}
                  onChange={(e) => updateSetting("default_exam_duration", parseInt(e.target.value))}
                  className="h-14 text-2xl font-bold rounded-xl pr-14"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-sm">min</span>
              </div>
              <p className="text-xs text-slate-400">Default time limit for new exams</p>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Max Attempts</Label>
              <Input
                type="number"
                min="1"
                max="10"
                value={settings.max_attempts_per_exam || 3}
                onChange={(e) => updateSetting("max_attempts_per_exam", parseInt(e.target.value))}
                className="h-14 text-2xl font-bold rounded-xl text-center"
              />
              <p className="text-xs text-slate-400">Limit tries per exam for learners</p>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Passing Mark</Label>
              <div className="relative">
                <Input
                  type="number"
                  min="0"
                  max="100"
                  value={settings.passing_score_threshold || 70}
                  onChange={(e) => updateSetting("passing_score_threshold", parseInt(e.target.value))}
                  className="h-14 text-2xl font-bold rounded-xl text-center pr-10"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 font-bold text-primary">%</span>
              </div>
              <p className="text-xs text-slate-400">Minimum percentage to pass</p>
            </div>
          </div>

          <div className="space-y-4 pt-6 border-t border-slate-100">
            <div className="flex items-center justify-between p-5 rounded-xl bg-white border border-slate-100 shadow-sm">
              <div className="space-y-1">
                <Label className="text-lg font-bold text-slate-900">Show Correct Answers</Label>
                <p className="text-sm text-slate-500">Show explanations and correct answers after exam completion</p>
              </div>
              <Switch
                checked={settings.show_correct_answers}
                onCheckedChange={(c) => updateSetting("show_correct_answers", c)}
              />
            </div>

            <div className="flex items-center justify-between p-5 rounded-xl bg-white border border-slate-100 shadow-sm">
              <div className="space-y-1">
                <Label className="text-lg font-bold text-slate-900">Allow Exam Review</Label>
                <p className="text-sm text-slate-500">Enable learners to revisit and study their submitted responses</p>
              </div>
              <Switch
                checked={settings.allow_exam_review}
                onCheckedChange={(c) => updateSetting("allow_exam_review", c)}
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
