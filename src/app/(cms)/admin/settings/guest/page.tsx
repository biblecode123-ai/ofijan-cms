"use client";

import React from "react";
import Link from "next/link";
import { useAdminSettings } from "@/hooks/use-admin-settings";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ArrowLeft, Users, Save, RefreshCw } from "lucide-react";

export default function GuestSettingsPage() {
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
          <div className="p-2.5 bg-blue-50 rounded-2xl">
            <Users className="h-6 w-6 text-blue-600" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Guest Access Settings
            </h1>
            <p className="text-slate-500 text-sm">Control public availability and guest viewing limits</p>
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
          <div className="flex items-center justify-between p-5 rounded-xl bg-white border border-slate-100 shadow-sm">
            <div className="space-y-1">
              <Label className="text-lg font-bold text-slate-900">Enable Guest Access</Label>
              <p className="text-sm text-slate-500">Allow non-registered users to browse content and view question banks</p>
            </div>
            <Switch
              checked={settings.guest_access_enabled}
              onCheckedChange={(c) => updateSetting("guest_access_enabled", c)}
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
                    onChange={(e) => updateSetting("max_guest_questions", parseInt(e.target.value))}
                    className="h-12 w-32 text-center font-bold rounded-xl"
                  />
                  <p className="text-sm text-slate-500">Questions a guest can view per session</p>
                </div>
              </div>

              <div className="p-6 rounded-xl bg-slate-50 border border-dashed border-slate-200 space-y-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <Label className="text-lg font-bold text-slate-900">Allow Guest Exam Attempts</Label>
                    <p className="text-sm text-slate-500">Let guests try limited practice exams without an account</p>
                  </div>
                  <Switch
                    checked={settings.guest_exam_access}
                    onCheckedChange={(c) => updateSetting("guest_exam_access", c)}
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
                        onChange={(e) => updateSetting("guest_exam_time_limit", parseInt(e.target.value))}
                        className="h-12 w-32 text-center font-bold rounded-xl"
                      />
                      <p className="text-sm text-slate-500">Maximum duration for any guest exam session</p>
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
