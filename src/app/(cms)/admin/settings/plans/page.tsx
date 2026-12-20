"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { planApi, type Plan } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowLeft,
  Briefcase,
  Plus,
  RefreshCw,
  Pencil,
  Search,
  CircleDollarSign,
  CalendarClock,
} from "lucide-react";

// Matches the backend's plans.trial_type enum('time','feature')
const TRIAL_TYPES = [
  { value: "time", label: "Time-limited trial" },
  { value: "feature", label: "Feature-limited trial" },
] as const;

interface PlanFormState {
  name: string;
  price: string;
  duration_days: string;
  description: string;
  trial_type: string;
  is_active: boolean;
}

const emptyForm: PlanFormState = {
  name: "",
  price: "",
  duration_days: "30",
  description: "",
  trial_type: "time",
  is_active: true,
};

function formatPrice(plan: Plan): string {
  const price = Number(plan.price);
  if (Number.isNaN(price)) return String(plan.price);
  if (price === 0) return "Free";
  return `${price.toFixed(2)} ETB`;
}

function formatDuration(plan: Plan): string {
  const days = Number(plan.duration_days);
  if (!days || Number.isNaN(days)) return "—";
  if (days === 1) return "1 day";
  if (days % 30 === 0 && days !== 30) return `${days / 30} months`;
  if (days === 30) return "1 month";
  if (days % 365 === 0) return `${days / 365} year${days === 365 ? "" : "s"}`;
  return `${days} days`;
}

export default function PlansSettingsPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [togglingId, setTogglingId] = useState<number | null>(null);

  // Create / edit dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
  const [form, setForm] = useState<PlanFormState>(emptyForm);
  const [saving, setSaving] = useState(false);

  const fetchPlans = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await planApi.getSubscriptionPlans();
      setPlans(Array.isArray(data) ? data : []);
    } catch {
      setError("Failed to load subscription plans. Check the connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  const filteredPlans = useMemo(() => {
    const q = search.trim().toLowerCase();
    return plans.filter((plan) => {
      if (statusFilter === "active" && !plan.is_active) return false;
      if (statusFilter === "inactive" && plan.is_active) return false;
      if (!q) return true;
      return (
        plan.name.toLowerCase().includes(q) ||
        (plan.slug ?? "").toLowerCase().includes(q) ||
        (plan.description ?? "").toLowerCase().includes(q)
      );
    });
  }, [plans, search, statusFilter]);

  const openCreate = () => {
    setEditingPlan(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = (plan: Plan) => {
    setEditingPlan(plan);
    setForm({
      name: plan.name ?? "",
      price: String(plan.price ?? ""),
      duration_days: String(plan.duration_days ?? ""),
      description: plan.description ?? "",
      trial_type: plan.trial_type || "time",
      is_active: plan.is_active,
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast.error("Plan name is required.");
      return;
    }
    const price = Number(form.price);
    if (form.price === "" || Number.isNaN(price) || price < 0) {
      toast.error("Enter a valid price (0 or more).");
      return;
    }
    const days = Number(form.duration_days);
    if (form.duration_days === "" || Number.isNaN(days) || days < 1) {
      toast.error("Duration must be at least 1 day.");
      return;
    }

    setSaving(true);
    // Only send trial_type when it's a value the backend validates
    // (none/day/week/month); unknown legacy values are left untouched.
    const trialType = TRIAL_TYPES.some((t) => t.value === form.trial_type)
      ? form.trial_type
      : undefined;
    const payload = {
      name: form.name.trim(),
      price,
      duration_days: Math.round(days),
      description: form.description.trim() || null,
      trial_type: trialType,
      is_active: form.is_active,
    };
    try {
      if (editingPlan) {
        await planApi.update(editingPlan.id, payload);
        toast.success(`Plan "${payload.name}" saved.`);
      } else {
        await planApi.create(payload);
        toast.success(`Plan "${payload.name}" created.`);
      }
      setDialogOpen(false);
      await fetchPlans();
    } catch {
      toast.error(editingPlan ? "Could not save the plan. Try again." : "Could not create the plan. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (plan: Plan) => {
    setTogglingId(plan.id);
    try {
      await planApi.update(plan.id, { is_active: !plan.is_active });
      setPlans((prev) => prev.map((p) => (p.id === plan.id ? { ...p, is_active: !plan.is_active } : p)));
      toast.success(plan.is_active ? `"${plan.name}" deactivated.` : `"${plan.name}" activated.`);
    } catch {
      toast.error("Could not change the plan status. Try again.");
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <Link href="/admin/settings">
          <Button variant="ghost" size="icon" className="rounded-xl">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-purple-50 rounded-2xl">
            <Briefcase className="h-6 w-6 text-purple-600" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Subscription Plans</h1>
            <p className="text-slate-500 text-sm">Design and manage premium subscription tiers</p>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={fetchPlans} disabled={loading} className="rounded-xl" title="Refresh plans">
            <RefreshCw className={`h-5 w-5 ${loading ? "animate-spin" : ""}`} />
          </Button>
          <Button onClick={openCreate} className="rounded-xl">
            <Plus className="h-4 w-4 mr-2" />
            New Plan
          </Button>
        </div>
      </div>

      {/* Summary */}
      {!loading && !error && plans.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="cms-kpi p-4">
            <p className="cms-tag">Total plans</p>
            <p className="font-mono text-xl font-semibold tabular-nums text-slate-900">{plans.length}</p>
          </div>
          <div className="cms-kpi p-4">
            <p className="cms-tag">Active</p>
            <p className="font-mono text-xl font-semibold tabular-nums text-slate-900">
              {plans.filter((p) => p.is_active).length}
            </p>
          </div>
          <div className="cms-kpi p-4">
            <p className="cms-tag">Hidden</p>
            <p className="font-mono text-xl font-semibold tabular-nums text-slate-900">
              {plans.filter((p) => !p.is_active).length}
            </p>
          </div>
          <div className="cms-kpi p-4">
            <p className="cms-tag">Unlimited access</p>
            <p className="font-mono text-xl font-semibold tabular-nums text-slate-900">
              {plans.filter((p) => p.has_unlimited_access).length}
            </p>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search plans by name or description..."
            className="pl-10 rounded-xl"
          />
        </div>
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
          <SelectTrigger className="w-full sm:w-44 rounded-xl">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="active">Active only</SelectItem>
            <SelectItem value="inactive">Inactive only</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Content */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="rounded-2xl border-slate-200">
              <CardContent className="p-6 flex items-center gap-4">
                <Skeleton className="h-12 w-12 rounded-2xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-5 w-1/3" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
                <Skeleton className="h-9 w-24 rounded-xl" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : error ? (
        <Card className="rounded-2xl border-slate-200">
          <CardContent className="p-10 text-center space-y-3">
            <p className="text-slate-700 font-medium">{error}</p>
            <Button variant="outline" onClick={fetchPlans} className="rounded-xl">
              <RefreshCw className="h-4 w-4 mr-2" />
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : filteredPlans.length === 0 ? (
        <Card className="rounded-2xl border-slate-200">
          <CardContent className="p-10 text-center space-y-4">
            <div className="mx-auto p-3 bg-purple-50 rounded-2xl w-fit">
              <Briefcase className="h-7 w-7 text-purple-500" />
            </div>
            {plans.length === 0 ? (
              <>
                <p className="text-slate-700 font-medium">No subscription plans yet.</p>
                <p className="text-slate-500 text-sm">Create the first plan so students can upgrade to premium.</p>
                <Button onClick={openCreate} className="rounded-xl">
                  <Plus className="h-4 w-4 mr-2" />
                  Create Plan
                </Button>
              </>
            ) : (
              <>
                <p className="text-slate-700 font-medium">No plans match your filters.</p>
                <p className="text-slate-500 text-sm">Try a different search or status filter.</p>
              </>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredPlans.map((plan) => (
            <Card key={plan.id} className="rounded-2xl border-slate-200">
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row md:items-center gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 flex-wrap">
                      <h3 className="font-bold text-slate-900 text-lg">{plan.name}</h3>
                      {plan.is_active ? (
                        <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-50">Active</Badge>
                      ) : (
                        <Badge className="bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-100">Inactive</Badge>
                      )}
                      {plan.has_unlimited_access && (
                        <Badge className="bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-50">Unlimited access</Badge>
                      )}
                    </div>
                    {plan.description && (
                      <p className="text-slate-500 text-sm mt-1 line-clamp-2">{plan.description}</p>
                    )}
                    <div className="flex items-center gap-4 mt-3 flex-wrap text-sm text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <CircleDollarSign className="h-4 w-4 text-slate-400" />
                        <span className="font-semibold text-slate-900">{formatPrice(plan)}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarClock className="h-4 w-4 text-slate-400" />
                        {formatDuration(plan)}
                      </span>
                      {plan.trial_type && plan.trial_type !== "none" && (
                        <span className="text-slate-500">
                          Trial: {TRIAL_TYPES.find((t) => t.value === plan.trial_type)?.label ?? plan.trial_type}
                        </span>
                      )}
                      {plan.slug && <span className="text-slate-400 font-mono text-xs">{plan.slug}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 md:ml-4">
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={plan.is_active}
                        disabled={togglingId === plan.id}
                        onCheckedChange={() => toggleActive(plan)}
                      />
                      <span className="text-xs text-slate-500 w-14">{plan.is_active ? "Visible" : "Hidden"}</span>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => openEdit(plan)} className="rounded-xl">
                      <Pencil className="h-4 w-4 mr-1.5" />
                      Edit
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="rounded-2xl max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingPlan ? `Edit ${editingPlan.name}` : "Create Plan"}</DialogTitle>
            <DialogDescription>
              {editingPlan
                ? "Update the plan details students see on the subscription page."
                : "New plans become available to students once they are active."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Plan Name</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Monthly Premium"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Price (ETB)</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.price}
                  onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                  placeholder="0.00"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Duration (days)</Label>
                <Input
                  type="number"
                  min="1"
                  value={form.duration_days}
                  onChange={(e) => setForm((f) => ({ ...f, duration_days: e.target.value }))}
                  placeholder="30"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Trial</Label>
              <Select value={form.trial_type} onValueChange={(v) => setForm((f) => ({ ...f, trial_type: v }))}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {!TRIAL_TYPES.some((t) => t.value === form.trial_type) && (
                    <SelectItem value={form.trial_type}>Current: {form.trial_type}</SelectItem>
                  )}
                  {TRIAL_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Description</Label>
              <Textarea
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="What does this plan include?"
                rows={3}
              />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-4">
              <div>
                <p className="font-medium text-slate-900 text-sm">Plan is active</p>
                <p className="text-xs text-slate-500">Active plans appear on the student subscription page.</p>
              </div>
              <Switch
                checked={form.is_active}
                onCheckedChange={(checked) => setForm((f) => ({ ...f, is_active: checked }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving} className="rounded-xl">
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving} className="rounded-xl">
              {saving && <RefreshCw className="h-4 w-4 mr-2 animate-spin" />}
              {editingPlan ? "Save Changes" : "Create Plan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
