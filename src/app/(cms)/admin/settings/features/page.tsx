"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ArrowLeft,
  Lock,
  Unlock,
  Sparkles,
  Settings2,
  RefreshCw,
  Search,
  ShieldCheck,
  ShieldAlert,
  Layers,
  Crown,
  Gift,
} from "lucide-react";
import { adminApi } from "@/lib/api";
import { toast } from "sonner";

interface FeatureSetting {
  id: number;
  feature_name: string;
  display_name: string;
  description: string;
  is_premium: boolean;
  is_active: boolean;
}

export default function FeatureSettingsPage() {
  const [features, setFeatures] = useState<FeatureSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [seeding, setSeeding] = useState(false);

  const fetchFeatures = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await adminApi.getFeatureSettings();
      setFeatures(Array.isArray(data) ? data : data?.data || []);
    } catch (err) {
      console.error("Failed to fetch features:", err);
      setError((err as Error)?.message || "Failed to load feature settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFeatures();
  }, [fetchFeatures]);

  const handleTogglePremium = async (feature: FeatureSetting) => {
    try {
      setBusyId(feature.id);
      if (feature.is_premium) {
        await adminApi.setFeatureFree(feature.id);
        toast.success(`${feature.display_name} is now FREE.`);
      } else {
        await adminApi.setFeaturePremium(feature.id);
        toast.success(`${feature.display_name} is now PREMIUM.`);
      }
      setFeatures((prev) =>
        prev.map((f) => (f.id === feature.id ? { ...f, is_premium: !f.is_premium } : f))
      );
    } catch (err) {
      console.error("Failed to update feature state:", err);
      toast.error("Failed to update feature setting.");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleActive = async (feature: FeatureSetting) => {
    try {
      setBusyId(feature.id);
      await adminApi.toggleFeature(feature.id);
      toast.success(`${feature.display_name} is now ${!feature.is_active ? "ACTIVE" : "INACTIVE"}.`);
      setFeatures((prev) =>
        prev.map((f) => (f.id === feature.id ? { ...f, is_active: !f.is_active } : f))
      );
    } catch (err) {
      console.error("Failed to toggle feature:", err);
      toast.error("Failed to update feature status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleSeedDefaults = async () => {
    try {
      setSeeding(true);
      await adminApi.seedDefaultFeatures();
      toast.success("Default features seeded successfully.");
      await fetchFeatures();
    } catch (err) {
      console.error("Failed to seed features:", err);
      toast.error("Failed to seed default features.");
    } finally {
      setSeeding(false);
    }
  };

  const q = searchQuery.trim().toLowerCase();
  const filteredFeatures = features.filter(
    (f) =>
      (f.display_name?.toLowerCase() || "").includes(q) ||
      (f.feature_name?.toLowerCase() || "").includes(q) ||
      (f.description?.toLowerCase() || "").includes(q)
  );

  const total = features.length;
  const activeCount = features.filter((f) => f.is_active).length;
  const premiumCount = features.filter((f) => f.is_premium && f.is_active).length;
  const freeCount = features.filter((f) => !f.is_premium && f.is_active).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/admin/settings">
            <Button variant="ghost" size="icon" className="rounded-xl" aria-label="Back to settings">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-fuchsia-50 rounded-2xl">
              <Settings2 className="h-6 w-6 text-fuchsia-600" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                Feature Access
              </h1>
              <p className="text-slate-500 text-sm">
                Choose which platform features are free for everyone or restricted to premium users.
              </p>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={fetchFeatures} disabled={loading} className="gap-2">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button variant="secondary" size="sm" onClick={handleSeedDefaults} disabled={seeding} className="gap-2">
            <Sparkles className="h-4 w-4" />
            {seeding ? "Seeding..." : "Seed Defaults"}
          </Button>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="cms-kpi p-4 flex items-center gap-3">
          <Layers className="h-5 w-5 text-slate-400" />
          <div>
            <p className="cms-tag">Total features</p>
            <p className="font-mono text-xl font-semibold tabular-nums text-slate-900">{total}</p>
          </div>
        </div>
        <div className="cms-kpi p-4 flex items-center gap-3">
          <ShieldCheck className="h-5 w-5 text-emerald-600" />
          <div>
            <p className="cms-tag">Active</p>
            <p className="font-mono text-xl font-semibold tabular-nums text-slate-900">{activeCount}</p>
          </div>
        </div>
        <div className="cms-kpi p-4 flex items-center gap-3">
          <Crown className="h-5 w-5 text-violet-600" />
          <div>
            <p className="cms-tag">Premium only</p>
            <p className="font-mono text-xl font-semibold tabular-nums text-slate-900">{premiumCount}</p>
          </div>
        </div>
        <div className="cms-kpi p-4 flex items-center gap-3">
          <Gift className="h-5 w-5 text-blue-600" />
          <div>
            <p className="cms-tag">Free</p>
            <p className="font-mono text-xl font-semibold tabular-nums text-slate-900">{freeCount}</p>
          </div>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
        <Input
          placeholder="Search features..."
          className="pl-9"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {error && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <ShieldAlert className="h-5 w-5 text-red-600 shrink-0" />
              <div>
                <p className="font-semibold text-red-900 text-sm">Could not load features</p>
                <p className="text-xs text-red-700">{error}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={fetchFeatures}>
              <RefreshCw className="h-4 w-4 mr-1.5" />
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {loading && features.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i} className="overflow-hidden">
              <CardHeader className="space-y-3">
                <Skeleton className="h-6 w-1/2" />
                <Skeleton className="h-4 w-full" />
              </CardHeader>
              <CardContent className="space-y-4">
                <Skeleton className="h-16 w-full rounded-lg" />
                <Skeleton className="h-8 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredFeatures.length === 0 ? (
        <Card className="flex flex-col items-center justify-center p-12 py-20 text-center border-dashed border-2">
          <div className="bg-slate-50 p-4 rounded-full mb-4">
            <Settings2 className="h-8 w-8 text-slate-400" />
          </div>
          <h3 className="text-lg font-semibold">
            {features.length === 0 ? "No features yet" : "No features found"}
          </h3>
          <p className="text-slate-500 max-w-xs mx-auto mt-2 text-sm">
            {features.length === 0
              ? "The platform features have not been initialized yet. Seed the defaults to get started."
              : "No features match your search. Try a different word."}
          </p>
          {features.length === 0 && (
            <Button variant="outline" className="mt-6" onClick={handleSeedDefaults} disabled={seeding}>
              <Sparkles className="h-4 w-4 mr-1.5" />
              Initialize Default Features
            </Button>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredFeatures.map((feature) => {
            const busy = busyId === feature.id;
            return (
              <Card
                key={feature.id}
                className={`overflow-hidden border-2 transition-all duration-200 ${
                  feature.is_premium ? "border-primary/20 shadow-primary/5" : "border-slate-100 shadow-sm"
                } ${!feature.is_active ? "opacity-70" : ""}`}
              >
                <CardHeader className="pb-4">
                  <div className="flex justify-between items-start gap-2">
                    <div className="space-y-1 min-w-0">
                      <CardTitle className="text-xl font-bold truncate">{feature.display_name}</CardTitle>
                      <code className="text-[10px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-500">
                        {feature.feature_name}
                      </code>
                    </div>
                    <Badge variant={feature.is_active ? "success" : "secondary"} className="h-6 shrink-0">
                      {feature.is_active ? "Active" : "Disabled"}
                    </Badge>
                  </div>
                  <CardDescription className="mt-3 line-clamp-2 min-h-10">
                    {feature.description || "No description."}
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-6 pt-2">
                  <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="flex items-center gap-3">
                      {feature.is_premium ? (
                        <div className="bg-primary/10 p-2 rounded-full">
                          <Lock className="h-4 w-4 text-primary" />
                        </div>
                      ) : (
                        <div className="bg-slate-200 p-2 rounded-full">
                          <Unlock className="h-4 w-4 text-slate-600" />
                        </div>
                      )}
                      <div>
                        <p className="text-sm font-semibold">
                          {feature.is_premium ? "Premium Only" : "Free Access"}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {feature.is_premium ? "Requires paid subscription" : "Available to all students"}
                        </p>
                      </div>
                    </div>
                    <Switch
                      checked={feature.is_premium}
                      disabled={busy}
                      onCheckedChange={() => handleTogglePremium(feature)}
                      aria-label={`Toggle premium for ${feature.display_name}`}
                    />
                  </div>

                  <div className="flex items-center justify-between px-3">
                    <div className="flex items-center gap-2">
                      {feature.is_active ? (
                        <ShieldCheck className="h-4 w-4 text-green-600" />
                      ) : (
                        <ShieldAlert className="h-4 w-4 text-slate-400" />
                      )}
                      <span className="text-sm font-medium">Feature Status</span>
                    </div>
                    <Button
                      variant={feature.is_active ? "ghost" : "outline"}
                      size="sm"
                      disabled={busy}
                      className={`h-8 font-bold ${
                        feature.is_active ? "text-destructive hover:bg-destructive/5" : "text-primary"
                      }`}
                      onClick={() => handleToggleActive(feature)}
                    >
                      {busy ? "Saving..." : feature.is_active ? "Disable" : "Enable"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
