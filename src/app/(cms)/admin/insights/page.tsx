"use client";

import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, RefreshCw } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { adminInsightsApi, type FeatureSwitch, type FeatureSwitches } from "@/lib/admin-insights-api";

export default function AdminInsightsPage() {
  const [dashboard, setDashboard] = useState<any>(null);
  const [switches, setSwitches] = useState<FeatureSwitches | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [examResults, setExamResults] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [d, s, e] = await Promise.all([
        adminInsightsApi.dashboard().catch(() => null),
        adminInsightsApi.switches().catch(() => null),
        adminInsightsApi.examResults().catch(() => null),
      ]);
      setDashboard(d);
      setSwitches(s);
      setExamResults(e);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load insights");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const changeSwitch = async (item: FeatureSwitch, enabled: boolean) => {
    if (!window.confirm(`Turn ${enabled ? "on" : "off"}: ${item.label}?`)) return;
    setSaving(item.key);
    try {
      setSwitches(await adminInsightsApi.setSwitch(item.key, enabled));
      toast.success(`${item.label}: ${enabled ? "on" : "off"}`);
    } catch (err: any) {
      toast.error(err?.message || "The switch was not changed");
    } finally {
      setSaving(null);
    }
  };

  if (loading) return <div className="flex items-center justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Insights Administration</h1>
        <Button variant="outline" onClick={load}><RefreshCw className="h-4 w-4 mr-2" />Refresh</Button>
      </div>

      <Card>
        <CardHeader><CardTitle>Dashboard</CardTitle></CardHeader>
        <CardContent><pre className="text-xs overflow-auto">{JSON.stringify(dashboard, null, 2)}</pre></CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Feature switches</CardTitle>
          <CardDescription>
            {switches
              ? `Server: ${switches.environment}. ${switches.environment === "production" ? "Changes affect real students and channels." : "Only test chats can receive messages."} Every change is logged.`
              : "The switches could not be loaded."}
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y">
          {switches?.switches.map((item) => (
            <div key={item.key} className="flex min-h-14 items-center justify-between gap-4 py-2">
              <Label htmlFor={`switch-${item.key}`} className="text-base">{item.label}</Label>
              <Switch
                id={`switch-${item.key}`}
                checked={item.enabled}
                disabled={saving !== null}
                onCheckedChange={(enabled: boolean) => changeSwitch(item, enabled)}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Consented Exam Results</CardTitle></CardHeader>
        <CardContent><pre className="text-xs overflow-auto">{JSON.stringify(examResults, null, 2)}</pre></CardContent>
      </Card>
    </div>
  );
}
