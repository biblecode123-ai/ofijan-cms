"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Coins,
  RefreshCw,
  Save,
  Users,
  Clock,
  Shield,
  Gift,
  Crown,
  CheckCircle,
  XCircle,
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
}

export default function PointsSettingsPage() {
  const [settings, setSettings] = useState<PointsSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error', message: string } | null>(null);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/referrals/settings");
      const result = await response.json();
      
      if (result.success) {
        setSettings(result.data);
      }
    } catch (err) {
      console.error("Error fetching settings:", err);
    } finally {
      setLoading(false);
    }
  };

  const saveSettings = async () => {
    if (!settings) return;
    
    try {
      setSaving(true);
      const response = await fetch("/api/referrals/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      
      const result = await response.json();
      
      if (result.success) {
        setNotification({ type: 'success', message: 'Settings saved successfully' });
        setTimeout(() => setNotification(null), 3000);
      } else {
        setNotification({ type: 'error', message: result.message || 'Failed to save settings' });
        setTimeout(() => setNotification(null), 3000);
      }
    } catch (err) {
      console.error("Error saving settings:", err);
      setNotification({ type: 'error', message: 'An error occurred while saving' });
      setTimeout(() => setNotification(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const SettingCard = ({
    title,
    description,
    icon: Icon,
    children,
  }: {
    title: string;
    description: string;
    icon: any;
    children: React.ReactNode;
  }) => (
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

  const NumberInput = ({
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
  }) => (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="relative">
        <Input
          type="number"
          value={value}
          onChange={(e) => {
            const num = parseInt(e.target.value) || 0;
            onChange(Math.max(min, max ? Math.min(max, num) : num));
          }}
          min={min}
          max={max}
          className="pr-12"
        />
        {suffix && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
            {suffix}
          </span>
        )}
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!settings) return null;

  return (
    <>
      {notification && (
        <div className={`fixed top-4 right-4 p-4 rounded-lg shadow-lg flex items-center gap-2 ${
          notification.type === 'success' ? 'bg-green-500 text-white' : 'bg-red-500 text-white'
        }`}>
          {notification.type === 'success' ? (
            <CheckCircle className="h-5 w-5" />
          ) : (
            <XCircle className="h-5 w-5" />
          )}
          <span>{notification.message}</span>
        </div>
      )}
      
      <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Points Settings</h1>
          <p className="text-muted-foreground mt-1">
            Configure point values and system-wide rules
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={fetchSettings} variant="outline" size="sm">
            <RefreshCw className="h-4 w-4 mr-2" />
            Reset
          </Button>
          <Button onClick={saveSettings} disabled={saving} size="sm">
            <Save className="h-4 w-4 mr-2" />
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>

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
              onChange={(value) =>
                setSettings({ ...settings, referral_points_per_signup: value })
              }
              suffix="pts"
            />
            <NumberInput
              label="Points per Premium Conversion"
              value={settings.referral_points_per_premium_conversion}
              onChange={(value) =>
                setSettings({ ...settings, referral_points_per_premium_conversion: value })
              }
              suffix="pts"
            />
            <NumberInput
              label="Max Referrals per User"
              value={settings.max_referrals_per_user}
              onChange={(value) =>
                setSettings({ ...settings, max_referrals_per_user: value })
              }
              min={1}
              max={1000}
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
              onChange={(value) =>
                setSettings({ ...settings, learning_points_per_minute: value })
              }
              suffix="pts/min"
            />
            <NumberInput
              label="Session Points Cap"
              value={settings.session_points_cap}
              onChange={(value) =>
                setSettings({ ...settings, session_points_cap: value })
              }
              suffix="pts"
            />
            <NumberInput
              label="Daily Points Cap"
              value={settings.daily_points_cap}
              onChange={(value) =>
                setSettings({ ...settings, daily_points_cap: value })
              }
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
              onChange={(value) =>
                setSettings({ ...settings, social_media_share_points: value })
              }
              suffix="pts"
            />
            <NumberInput
              label="Points per Social Follow"
              value={settings.social_media_follow_points}
              onChange={(value) =>
                setSettings({ ...settings, social_media_follow_points: value })
              }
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
                  onChange={(value) =>
                    setSettings({ ...settings, premium_7_days_threshold: value })
                  }
                  suffix="pts"
                />
                <NumberInput
                  label="Points Cost"
                  value={settings.premium_7_days_cost}
                  onChange={(value) =>
                    setSettings({ ...settings, premium_7_days_cost: value })
                  }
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
                  onChange={(value) =>
                    setSettings({ ...settings, premium_30_days_threshold: value })
                  }
                  suffix="pts"
                />
                <NumberInput
                  label="Points Cost"
                  value={settings.premium_30_days_cost}
                  onChange={(value) =>
                    setSettings({ ...settings, premium_30_days_cost: value })
                  }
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
                  onChange={(value) =>
                    setSettings({ ...settings, premium_90_days_threshold: value })
                  }
                  suffix="pts"
                />
                <NumberInput
                  label="Points Cost"
                  value={settings.premium_90_days_cost}
                  onChange={(value) =>
                    setSettings({ ...settings, premium_90_days_cost: value })
                  }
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
              onChange={(value) =>
                setSettings({ ...settings, points_expiry_days: value })
              }
              suffix="days"
              min={1}
            />
          </div>
        </SettingCard>
      </div>

      {/* System Information */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            System Information
          </CardTitle>
          <CardDescription>
            Important notes about point configuration
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>• Changes to point values affect all future point transactions</p>
          <p>• Point expiry is calculated from the date points are earned</p>
          <p>• Daily caps reset at midnight server time</p>
          <p>• Premium unlock is automatic when threshold is reached</p>
          <p>• Referral limits prevent abuse of the referral system</p>
        </CardContent>
      </Card>
    </div>
    </>
  );
}
