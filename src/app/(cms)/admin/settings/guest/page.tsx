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
  Users,
  Save,
  RefreshCw,
  RotateCcw,
  CheckCircle2,
  XCircle,
  ShieldAlert,
} from "lucide-react";

export default function GuestSettingsPage() {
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
        <p className="text-sm text-slate-500">Loading guest access settings...</p>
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
            <div className="p-2.5 bg-blue-50 rounded-2xl">
              <Users className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                Guest Access Settings
              </h1>
              <p className="text-slate-500 text-sm">
                Control public availability and guest viewing limits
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

      {/* Status summary */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="cms-kpi p-4 flex items-center gap-3">
          {settings.guest_access_enabled ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          ) : (
            <XCircle className="h-5 w-5 text-slate-400" />
          )}
          <div>
            <p className="cms-tag">Guest access</p>
            <p className="text-sm font-semibold text-slate-900">
              {settings.guest_access_enabled ? "Enabled" : "Disabled"}
            </p>
          </div>
        </div>
        <div className="cms-kpi p-4">
          <p className="cms-tag">Questions per guest</p>
          <p className="text-sm font-semibold text-slate-900">
            {settings.max_guest_questions} per session
          </p>
        </div>
        <div className="cms-kpi p-4">
          <p className="cms-tag">Guest exams</p>
          <p className="text-sm font-semibold text-slate-900">
            {settings.guest_exam_access
              ? `Allowed (${settings.guest_exam_time_limit} min)`
              : "Not allowed"}
          </p>
        </div>
      </div>

      <Card className="rounded-2xl border-slate-200">
        <CardContent className="p-8 space-y-8">
          <div className="flex items-center justify-between p-5 rounded-xl bg-white border border-slate-100 shadow-sm">
            <div className="space-y-1">
              <Label className="text-lg font-bold text-slate-900">Enable Guest Access</Label>
              <p className="text-sm text-slate-500">Allow non-registered users to browse content and view question banks</p>
            </div>
            <Switch
              checked={!!settings.guest_access_enabled}
              onCheckedChange={(c) => updateSetting("guest_access_enabled", c)}
              aria-label="Enable guest access"
            />
          </div>

          {settings.guest_access_enabled && (
            <div className="space-y-8">
              <div className="space-y-3 max-w-md">
                <Label className="text-sm font-bold text-slate-700">Maximum Questions for Guests</Label>
                <div className="flex items-center gap-4">
                  <Input
                    type="number"
                    min="1"
                    max="500"
                    value={settings.max_guest_questions}
                    onChange={(e) => setNumber("max_guest_questions", e.target.value)}
                    className="h-12 w-32 text-center font-bold rounded-xl"
                    aria-label="Maximum questions for guests"
                  />
                  <p className="text-sm text-slate-500">Questions a guest can view per session (1–500)</p>
                </div>
              </div>

              <div className="p-6 rounded-xl bg-slate-50 border border-dashed border-slate-200 space-y-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <Label className="text-lg font-bold text-slate-900">Allow Guest Exam Attempts</Label>
                    <p className="text-sm text-slate-500">Let guests try limited practice exams without an account</p>
                  </div>
                  <Switch
                    checked={!!settings.guest_exam_access}
                    onCheckedChange={(c) => updateSetting("guest_exam_access", c)}
                    aria-label="Allow guest exam attempts"
                  />
                </div>

                {settings.guest_exam_access && (
                  <div className="space-y-3">
                    <Label className="text-sm font-bold text-slate-700">Guest Exam Time Limit (minutes)</Label>
                    <div className="flex items-center gap-4">
                      <Input
                        type="number"
                        min="5"
                        max="120"
                        value={settings.guest_exam_time_limit}
                        onChange={(e) => setNumber("guest_exam_time_limit", e.target.value)}
                        className="h-12 w-32 text-center font-bold rounded-xl"
                        aria-label="Guest exam time limit in minutes"
                      />
                      <p className="text-sm text-slate-500">Maximum duration for any guest exam session (5–120)</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
