"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { adminPromoterApi } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import {
  ArrowLeft, Settings, Save, RefreshCw, RotateCcw, DollarSign, Percent, Banknote,
  ShieldCheck, ShieldAlert, AlertTriangle, Loader2, Plus, X, CheckCircle2,
} from "lucide-react";

interface PromoterSettings {
  free_commission_percentage: number;
  premium_commission_percentage: number;
  min_withdrawal_amount: number;
  max_withdrawal_amount: number;
  payment_methods: string[];
  auto_approve_withdrawals: boolean;
  rpm_value: number | null;
}

const DEFAULT_SETTINGS: PromoterSettings = {
  free_commission_percentage: 30,
  premium_commission_percentage: 40,
  min_withdrawal_amount: 100,
  max_withdrawal_amount: 100000,
  payment_methods: ["bank_transfer", "mobile_money"],
  auto_approve_withdrawals: false,
  rpm_value: null,
};

const PAYMENT_METHOD_OPTIONS = [
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "mobile_money", label: "Mobile Money" },
  { value: "paypal", label: "PayPal" },
  { value: "telebirr", label: "Telebirr" },
];

export default function PromoterSettingsPage() {
  const [settings, setSettings] = useState<PromoterSettings | null>(null);
  const [savedSettings, setSavedSettings] = useState<PromoterSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newMethod, setNewMethod] = useState("");

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data: any = await adminPromoterApi.getSettings();
      if (!data || typeof data !== "object" || Object.keys(data).length === 0) {
        throw new Error("The server returned no promoter settings.");
      }
      const next: PromoterSettings = {
        ...DEFAULT_SETTINGS,
        ...data,
        payment_methods: Array.isArray(data.payment_methods)
          ? data.payment_methods
          : DEFAULT_SETTINGS.payment_methods,
        rpm_value: data.rpm_value === null || data.rpm_value === undefined ? null : Number(data.rpm_value),
      };
      setSettings(next);
      setSavedSettings(next);
    } catch (err) {
      console.error("Failed to load promoter settings:", err);
      setError(err instanceof Error ? err.message : "Failed to load promoter settings");
      setSettings(null);
      setSavedSettings(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchSettings(); }, [fetchSettings]);

  const updateField = <K extends keyof PromoterSettings>(key: K, value: PromoterSettings[K]) => {
    setSettings((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const addPaymentMethod = () => {
    if (!settings) return;
    if (newMethod && !settings.payment_methods.includes(newMethod)) {
      updateField("payment_methods", [...settings.payment_methods, newMethod]);
      setNewMethod("");
    }
  };

  const removePaymentMethod = (method: string) => {
    if (!settings) return;
    updateField("payment_methods", settings.payment_methods.filter((m) => m !== method));
  };

  const resetSettings = () => {
    if (savedSettings) setSettings(savedSettings);
  };

  const dirty = !!settings && !!savedSettings && JSON.stringify(settings) !== JSON.stringify(savedSettings);

  const handleSave = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      await adminPromoterApi.updateSettings(settings);
      setSavedSettings(settings);
      toast.success("Promoter settings saved successfully");
    } catch (err) {
      console.error("Failed to save promoter settings:", err);
      toast.error(err instanceof Error ? err.message : "Failed to save promoter settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 max-w-3xl mx-auto">
        <div className="flex items-center gap-4">
          <Skeleton className="h-10 w-10 rounded-xl" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-4 w-80" />
          </div>
        </div>
        <Card><CardContent className="p-8"><Skeleton className="h-64 w-full rounded-xl" /></CardContent></Card>
        <p className="text-sm text-slate-500 text-center">Loading promoter settings...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <Link href="/admin/promoters">
            <Button variant="ghost" size="icon" className="rounded-xl" aria-label="Back to promoters">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-violet-50 rounded-2xl">
              <Settings className="h-6 w-6 text-[#594fb6]" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Promoter Settings</h1>
              <p className="text-slate-500 font-medium text-sm mt-0.5">
                Configure commission rates, withdrawal rules, and payment methods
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
            disabled={!dirty || saving}
            className="border-slate-200 h-9 px-4 rounded-lg font-semibold"
          >
            <RotateCcw className="h-4 w-4 mr-2" /> Reset
          </Button>
          <Button
            size="sm"
            onClick={handleSave}
            disabled={!dirty || saving}
            title={!dirty ? "No changes to save" : undefined}
            className="bg-[#594fb6] hover:bg-[#4a41a0] h-9 px-6 rounded-lg font-bold text-white border-none"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
            {saving ? "Saving..." : "Save Settings"}
          </Button>
        </div>
      </div>

      {error && (
        <Card className="rounded-2xl border-red-200 bg-red-50">
          <CardContent className="p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <ShieldAlert className="h-5 w-5 text-red-600 shrink-0" />
              <div>
                <p className="font-semibold text-red-900 text-sm">Could not load promoter settings</p>
                <p className="text-xs text-red-700">{error}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={fetchSettings} className="rounded-xl">
              <RefreshCw className="h-4 w-4 mr-1.5" /> Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {settings && (
        <>
          {/* Commission Rules */}
          <Card className="rounded-2xl border-slate-200 shadow-sm">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2 text-base font-bold">
                <Percent className="h-5 w-5 text-[#594fb6]" /> Commission Rules
              </CardTitle>
              <CardDescription>Set the commission percentages for referrals</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Free User Commission (%)</Label>
                  <div className="relative">
                    <Percent className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input type="number" value={settings.free_commission_percentage}
                      onChange={(e) => updateField("free_commission_percentage", Number(e.target.value))}
                      className="h-11 rounded-lg border-slate-200 pr-8" min="0" max="100" />
                  </div>
                  <p className="text-[10px] text-slate-400">Percentage of ad revenue earned from free user referrals</p>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Premium Commission (%)</Label>
                  <div className="relative">
                    <Percent className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input type="number" value={settings.premium_commission_percentage}
                      onChange={(e) => updateField("premium_commission_percentage", Number(e.target.value))}
                      className="h-11 rounded-lg border-slate-200 pr-8" min="0" max="100" />
                  </div>
                  <p className="text-[10px] text-slate-400">Percentage of premium purchase price earned as commission</p>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">RPM Value (ETB)</Label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input type="number" value={settings.rpm_value ?? ""}
                    onChange={(e) => updateField("rpm_value", e.target.value ? Number(e.target.value) : null)}
                    className="h-11 rounded-lg border-slate-200 pl-8" placeholder="Auto-calculated if empty" />
                </div>
                <p className="text-[10px] text-slate-400">Revenue per 1000 ad impressions. Leave empty for auto-calculation.</p>
              </div>

              <div className="bg-amber-50 border border-amber-100 rounded-xl p-3 flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-amber-800">Commission Calculation</p>
                  <p className="text-[10px] text-amber-700 mt-0.5">
                    Free users: Ad Revenue = (Impressions ÷ 1000) × RPM. Commission = Ad Revenue × Free Commission %.
                    Premium users: Commission = Premium Price × Premium Commission %.
                    Premium commission replaces ad commission for that user.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Withdrawal Rules */}
          <Card className="rounded-2xl border-slate-200 shadow-sm">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2 text-base font-bold">
                <Banknote className="h-5 w-5 text-[#594fb6]" /> Withdrawal Rules
              </CardTitle>
              <CardDescription>Set the withdrawal limits and approval rules</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Minimum Withdrawal (ETB)</Label>
                  <Input type="number" value={settings.min_withdrawal_amount}
                    onChange={(e) => updateField("min_withdrawal_amount", Number(e.target.value))}
                    className="h-11 rounded-lg border-slate-200" min="0" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Maximum Withdrawal (ETB)</Label>
                  <Input type="number" value={settings.max_withdrawal_amount}
                    onChange={(e) => updateField("max_withdrawal_amount", Number(e.target.value))}
                    className="h-11 rounded-lg border-slate-200" min="0" />
                </div>
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50">
                <div className="flex items-center gap-3">
                  <ShieldCheck className="h-5 w-5 text-slate-400" />
                  <div>
                    <p className="text-sm font-semibold text-slate-700">Auto-approve withdrawals</p>
                    <p className="text-[10px] text-slate-400">Withdrawals are automatically approved without admin review</p>
                  </div>
                </div>
                <Switch checked={settings.auto_approve_withdrawals}
                  onCheckedChange={(v) => updateField("auto_approve_withdrawals", v)} />
              </div>
            </CardContent>
          </Card>

          {/* Payment Methods */}
          <Card className="rounded-2xl border-slate-200 shadow-sm">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2 text-base font-bold">
                <DollarSign className="h-5 w-5 text-[#594fb6]" /> Supported Payment Methods
              </CardTitle>
              <CardDescription>Configure which payment methods are available for withdrawals</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {settings.payment_methods.map((method) => (
                  <Badge key={method} variant="outline"
                    className="bg-slate-50 text-slate-700 border-slate-200 text-xs font-medium px-3 py-1.5 flex items-center gap-1.5">
                    {PAYMENT_METHOD_OPTIONS.find((o) => o.value === method)?.label || method}
                    <button onClick={() => removePaymentMethod(method)} aria-label={`Remove ${method}`}
                      className="ml-0.5 text-slate-400 hover:text-red-500 transition-colors">
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <select value={newMethod} onChange={(e) => setNewMethod(e.target.value)}
                  className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm flex-1 focus:outline-none focus:ring-1 focus:ring-[#594fb6]/30">
                  <option value="">Select payment method...</option>
                  {PAYMENT_METHOD_OPTIONS.filter((m) => !settings.payment_methods.includes(m.value)).map((m) => (
                    <option key={m.value} value={m.value}>{m.label}</option>
                  ))}
                </select>
                <Button variant="outline" size="sm" onClick={addPaymentMethod} disabled={!newMethod}
                  className="h-10 px-4 rounded-lg border-slate-200 font-semibold">
                  <Plus className="h-4 w-4 mr-1" /> Add
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Summary Card */}
          <Card className="bg-gradient-to-r from-[#594fb6]/5 to-transparent border-[#594fb6]/10">
            <CardContent className="p-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                <div>
                  <p className="text-sm font-bold text-slate-700">Settings Summary</p>
                  <p className="text-xs text-slate-400">
                    {settings.free_commission_percentage}% free · {settings.premium_commission_percentage}% premium ·
                    Min {settings.min_withdrawal_amount} ETB · Max {settings.max_withdrawal_amount} ETB ·
                    {settings.payment_methods.length} payment methods
                    {settings.auto_approve_withdrawals ? " · Auto-approve ON" : ""}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
