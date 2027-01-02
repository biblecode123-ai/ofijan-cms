"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, RefreshCw, Search, ShieldCheck, ToggleLeft } from "lucide-react";
import { toast } from "sonner";
import { featureSwitchApi } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";

interface FeatureSwitch { key: string; label: string; enabled: boolean; default: boolean; }

export default function FeatureSettingsPage() {
  const [switches, setSwitches] = useState<FeatureSwitch[]>([]);
  const [environment, setEnvironment] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSwitches = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const response: any = await featureSwitchApi.list();
      const payload = response?.data ?? response;
      setEnvironment(payload?.environment ?? "");
      setSwitches(Array.isArray(payload?.switches) ? payload.switches : []);
    } catch (err: any) { setError(err?.message || "Could not load feature switches."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void loadSwitches(); }, [loadSwitches]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return query ? switches.filter((item) => `${item.label} ${item.key}`.toLowerCase().includes(query)) : switches;
  }, [switches, search]);

  const updateSwitch = async (item: FeatureSwitch, enabled: boolean) => {
    setSavingKey(item.key);
    try {
      const response: any = await featureSwitchApi.update(item.key, enabled);
      const payload = response?.data ?? response;
      const returned = Array.isArray(payload?.switches) ? payload.switches : null;
      setSwitches(returned ?? switches.map((current) => current.key === item.key ? { ...current, enabled } : current));
      toast.success(`${item.label}: ${enabled ? "enabled" : "disabled"}`);
    } catch (err: any) { toast.error(err?.message || "Could not update this feature switch."); }
    finally { setSavingKey(null); }
  };

  const enabledCount = switches.filter((item) => item.enabled).length;
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link href="/admin/settings"><Button variant="ghost" size="icon" aria-label="Back to settings"><ArrowLeft className="h-5 w-5" /></Button></Link>
          <div>
            <div className="flex items-center gap-2"><h1 className="text-2xl font-bold text-slate-900">Feature switches</h1>{environment && <Badge variant="outline">{environment}</Badge>}</div>
            <p className="text-sm text-slate-500">Pause or enable individual platform services. Every change is audited.</p>
          </div>
        </div>
        <Button variant="outline" onClick={loadSwitches} disabled={loading} className="gap-2"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh</Button>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card><CardContent className="flex items-center gap-3 p-5"><ToggleLeft className="h-5 w-5 text-slate-500" /><div><p className="text-xs text-slate-500">Total switches</p><p className="text-2xl font-semibold">{switches.length}</p></div></CardContent></Card>
        <Card><CardContent className="flex items-center gap-3 p-5"><ShieldCheck className="h-5 w-5 text-emerald-600" /><div><p className="text-xs text-slate-500">Enabled</p><p className="text-2xl font-semibold">{enabledCount}</p></div></CardContent></Card>
        <Card><CardContent className="flex items-center gap-3 p-5"><ToggleLeft className="h-5 w-5 text-slate-400" /><div><p className="text-xs text-slate-500">Disabled</p><p className="text-2xl font-semibold">{switches.length - enabledCount}</p></div></CardContent></Card>
      </div>
      <div className="relative max-w-md"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search feature switches..." className="pl-9" /></div>
      {error && <Card className="border-red-200"><CardContent className="flex items-center justify-between gap-3 p-4"><p className="text-sm text-red-700">{error}</p><Button variant="outline" size="sm" onClick={loadSwitches}>Retry</Button></CardContent></Card>}
      {loading ? <div className="space-y-3">{[1,2,3,4].map((item) => <Skeleton key={item} className="h-20 w-full rounded-xl" />)}</div> :
        <div className="space-y-3">
          {filtered.map((item) => <Card key={item.key}><CardContent className="flex items-center justify-between gap-4 p-5">
            <div className="min-w-0"><CardTitle className="text-base">{item.label}</CardTitle><CardDescription className="mt-1 font-mono text-xs">{item.key} · default {item.default ? "on" : "off"}</CardDescription></div>
            <div className="flex shrink-0 items-center gap-3"><Badge variant={item.enabled ? "default" : "secondary"}>{item.enabled ? "Enabled" : "Disabled"}</Badge><Switch checked={item.enabled} disabled={savingKey === item.key} onCheckedChange={(checked) => void updateSwitch(item, checked)} aria-label={`Toggle ${item.label}`} /></div>
          </CardContent></Card>)}
          {filtered.length === 0 && <Card><CardContent className="p-8 text-center text-sm text-slate-500">No feature switches match your search.</CardContent></Card>}
        </div>
      }
    </div>
  );
}
