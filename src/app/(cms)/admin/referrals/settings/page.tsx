"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { fetchApi } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  ArrowLeft,
  Coins,
  RefreshCw,
  RotateCcw,
  Save,
  Users,
  Clock,
  Shield,
  ShieldAlert,
  Gift,
  Crown,
} from "lucide-react";

interface PointsSettings {
  referral_points_per_signup: number;
  referral_points_per_premium_conversion: number;
  learning_points_per_minute: number;
  session_points_cap: number;
  daily_points_cap: number;
  social_media_share_points: number;
  social_media_follow_points: number;
  max_referrals_per_user: number;
  points_expiry_days: number;
  premium_unlock_threshold: number;
  premium_7_days_threshold: number;
  premium_30_days_threshold: number;
  premium_90_days_threshold: number;
  premium_7_days_cost: number;
  premium_30_days_cost: number;
  premium_90_days_cost: number;
  [key: string]: any;
}

function SettingCard({
  title,
  description,
  icon: Icon,
  children,
}: {
  title: string;
  description: string;
  icon: any;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Icon className="h-5 w-5" />
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function NumberInput({
  label,
  value,
  onChange,
  min = 0,
  max,
  suffix = "",
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  suffix?: string;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="relative">
        <Input
          type="number"
          value={value ?? 0}
          onChange={(e) => {
            const num = parseInt(e.target.value) || 0;
            onChange(Math.max(min, max ? Math.min(max, num) : num));
          }}
          min={min}
          max={max}
          className={suffix ? "pr-16" : undefined}
        />
        {suffix && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}

export default function PointsSettingsPage() {
  const [settings, setSettings] = useState<PointsSettings | null>(null);
  const [savedSettings, setSavedSettings] = useState<PointsSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data: any = await fetchApi<PointsSettings>("/referrals/settings");
      const payload = data?.data ?? data;
      if (!payload || typeof payload !== "object" || Object.keys(payload).length === 0) {
        throw new Error("The server returned no points settings.");
      }
      setSettings(payload as PointsSettings);
      setSavedSettings(payload as PointsSettings);
    } catch (err) {
      console.error("Error fetching settings:", err);
      setError(err instanceof Error ? err.message : "Failed to load points settings");
      setSettings(null);
      setSavedSettings(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const updateSetting = (key: keyof PointsSettings, value: any) => {
    setSettings((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const resetSettings = () => {
    if (savedSettings) setSettings(savedSettings);
  };

  const dirty = !!settings && !!savedSettings && JSON.stringify(settings) !== JSON.stringify(savedSettings);

  const saveSettings = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      const data: any = await fetchApi<any>("/referrals/settings", {
        method: "PUT",
        body: JSON.stringify(settings),
      });
      const updated = data?.data ?? data ?? settings;
      const next = typeof updated === "object" && Object.keys(updated).length > 0 ? updated : settings;
      setSettings(next);
      setSavedSettings(next);
      toast.success("Settings saved successfully");
    } catch (err) {
      console.error("Error saving settings:", err);
      toast.error(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-3">
        <RefreshCw className="h-6 w-6 animate-spin text-primary" />
        <p className="text-sm text-slate-500">Loading points settings...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <Link href="/admin/referrals">
            <Button variant="ghost" size="icon" className="rounded-xl" aria-label="Back to referrals">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-50 rounded-2xl">
              <Coins className="h-6 w-6 text-amber-600" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Points Settings</h1>
              <p className="text-slate-500 text-sm">
                Configure point values and system-wide rules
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
            disabled={!dirty || saving}
            title={!dirty ? "No changes to save" : undefined}
            className="rounded-xl"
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

      {settings && (
        <div className="grid gap-6 md:grid-cols-2">
          {/* Referral Points */}
          <SettingCard
            title="Referral Points Rules"
            description="Configure points awarded for referral activities"
            icon={Users}
          >
            <div className="space-y-4">
              <NumberInput
                label="Points per Referral Signup"
                value={settings.referral_points_per_signup}
                onChange={(value) => updateSetting("referral_points_per_signup", value)}
                suffix="pts"
              />
              <NumberInput
                label="Points per Premium Conversion"
                value={settings.referral_points_per_premium_conversion}
                onChange={(value) => updateSetting("referral_points_per_premium_conversion", value)}
                suffix="pts"
              />
              <NumberInput
                label="Max Referrals per User"
                value={settings.max_referrals_per_user}
                onChange={(value) => updateSetting("max_referrals_per_user", value)}
                min={1}
                max={10000}
              />
            </div>
          </SettingCard>

          {/* Learning Rewards */}
          <SettingCard
            title="Learning Rewards Rules"
            description="Configure points awarded for learning activities"
            icon={Clock}
          >
            <div className="space-y-4">
              <NumberInput
                label="Points per Study Minute"
                value={settings.learning_points_per_minute}
                onChange={(value) => updateSetting("learning_points_per_minute", value)}
                suffix="pts/min"
              />
              <NumberInput
                label="Session Points Cap"
                value={settings.session_points_cap}
                onChange={(value) => updateSetting("session_points_cap", value)}
                suffix="pts"
              />
              <NumberInput
                label="Daily Points Cap"
                value={settings.daily_points_cap}
                onChange={(value) => updateSetting("daily_points_cap", value)}
                suffix="pts"
              />
            </div>
          </SettingCard>

          {/* Social Media Rewards */}
          <SettingCard
            title="Social Media Rewards"
            description="Configure points for social media engagement"
            icon={Gift}
          >
            <div className="space-y-4">
              <NumberInput
                label="Points per Social Share"
                value={settings.social_media_share_points}
                onChange={(value) => updateSetting("social_media_share_points", value)}
                suffix="pts"
              />
              <NumberInput
                label="Points per Social Follow"
                value={settings.social_media_follow_points}
                onChange={(value) => updateSetting("social_media_follow_points", value)}
                suffix="pts"
              />
            </div>
          </SettingCard>

          {/* Premium Unlock Thresholds */}
          <SettingCard
            title="Premium Auto-Unlock Thresholds"
            description="Set point thresholds for automatic premium tier unlocks"
            icon={Crown}
          >
            <div className="space-y-5">
              {/* 7 Days */}
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/50">
                <h4 className="text-sm font-bold text-slate-800 mb-3">7 Days Premium</h4>
                <div className="grid grid-cols-2 gap-3">
                  <NumberInput
                    label="Points Threshold"
                    value={settings.premium_7_days_threshold ?? settings.premium_unlock_threshold}
                    onChange={(value) => updateSetting("premium_7_days_threshold", value)}
                    suffix="pts"
                  />
                  <NumberInput
                    label="Points Cost"
                    value={settings.premium_7_days_cost}
                    onChange={(value) => updateSetting("premium_7_days_cost", value)}
                    suffix="pts"
                  />
                </div>
              </div>

              {/* 30 Days */}
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/50">
                <h4 className="text-sm font-bold text-slate-800 mb-3">30 Days Premium</h4>
                <div className="grid grid-cols-2 gap-3">
                  <NumberInput
                    label="Points Threshold"
                    value={settings.premium_30_days_threshold}
                    onChange={(value) => updateSetting("premium_30_days_threshold", value)}
                    suffix="pts"
                  />
                  <NumberInput
                    label="Points Cost"
                    value={settings.premium_30_days_cost}
                    onChange={(value) => updateSetting("premium_30_days_cost", value)}
                    suffix="pts"
                  />
                </div>
              </div>

              {/* 90 Days */}
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/50">
                <h4 className="text-sm font-bold text-slate-800 mb-3">90 Days Premium</h4>
                <div className="grid grid-cols-2 gap-3">
                  <NumberInput
                    label="Points Threshold"
                    value={settings.premium_90_days_threshold}
                    onChange={(value) => updateSetting("premium_90_days_threshold", value)}
                    suffix="pts"
                  />
                  <NumberInput
                    label="Points Cost"
                    value={settings.premium_90_days_cost}
                    onChange={(value) => updateSetting("premium_90_days_cost", value)}
                    suffix="pts"
                  />
                </div>
              </div>
            </div>
          </SettingCard>

          {/* Points Expiry */}
          <SettingCard
            title="Points Expiry & Limits"
            description="Configure point expiry duration"
            icon={Clock}
          >
            <div className="space-y-4">
              <NumberInput
                label="Points Expiry Days"
                value={settings.points_expiry_days}
                onChange={(value) => updateSetting("points_expiry_days", value)}
                suffix="days"
                min={1}
              />
            </div>
          </SettingCard>

          {/* System Information */}
          <SettingCard
            title="System Information"
            description="Important notes about point configuration"
            icon={Shield}
          >
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>• Changes to point values affect all future point transactions</p>
              <p>• Point expiry is calculated from the date points are earned</p>
              <p>• Daily caps reset at midnight server time</p>
              <p>• Premium unlock is automatic when threshold is reached</p>
              <p>• Referral limits prevent abuse of the referral system</p>
            </div>
          </SettingCard>
        </div>
      )}
    </div>
  );
}
