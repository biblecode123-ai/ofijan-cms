"use client";

import React, { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { placementsApi } from "@/lib/ads-system/api";
import { describeLoadError } from "@/lib/admin-load-error";
import { humanize } from "@/lib/ads-system/format";
import { validatePlacementEdit, type PlacementEditValues as EditValues } from "@/lib/ads-system/schemas";
import type { Placement, PlacementInput } from "@/lib/ads-system/types";
import { EmptyState, ErrorState, Field, LoadingState, PageHeader, errorMessage } from "@/components/ads/ads-ui";

const num = (v: string) => (v.trim() === "" ? null : Number(v));

export default function PlacementsPage() {
  const [rows, setRows] = useState<Placement[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [editing, setEditing] = useState<Placement | null>(null);
  const [values, setValues] = useState<EditValues | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setRows(await placementsApi.list());
    } catch (err) {
      setLoadError(describeLoadError(err, "placement"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (p: Placement, on: boolean) => {
    setTogglingId(p.id);
    try {
      await placementsApi.update(p.id, { is_active: on });
      setRows((r) => r.map((x) => (x.id === p.id ? { ...x, is_active: on } : x)));
      toast.success(`${p.placement_name} ${on ? "turned on" : "turned off"}.`);
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't update the placement."));
    } finally {
      setTogglingId(null);
    }
  };

  const openEdit = (p: Placement) => {
    setEditing(p);
    setErrors({});
    setValues({
      placement_name: p.placement_name ?? "",
      description: p.description ?? "",
      priority: String(p.priority ?? 0),
      maximum_creatives: p.maximum_creatives === null || p.maximum_creatives === undefined ? "" : String(p.maximum_creatives),
      frequency_cap_daily: p.frequency_cap_daily === null || p.frequency_cap_daily === undefined ? "" : String(p.frequency_cap_daily),
      cooldown_seconds: p.cooldown_seconds === null || p.cooldown_seconds === undefined ? "" : String(p.cooldown_seconds),
    });
  };

  const save = async () => {
    if (!editing || !values) return;
    const e = validatePlacementEdit(values);
    if (Object.keys(e).length) {
      setErrors(e);
      return;
    }
    const input: PlacementInput = {
      placement_name: values.placement_name.trim(),
      description: values.description.trim() || null,
      priority: Number(values.priority),
      maximum_creatives: num(values.maximum_creatives),
      frequency_cap_daily: num(values.frequency_cap_daily),
      cooldown_seconds: num(values.cooldown_seconds),
    };
    setSaving(true);
    try {
      const saved = await placementsApi.update(editing.id, input);
      setRows((r) => r.map((x) => (x.id === editing.id ? { ...x, ...input, ...(saved && typeof saved === "object" ? saved : {}) } : x)));
      toast.success("Placement saved.");
      setEditing(null);
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't save the placement."));
    } finally {
      setSaving(false);
    }
  };

  const setField = (key: keyof EditValues, v: string) => {
    setValues((cur) => (cur ? { ...cur, [key]: v } : cur));
    setErrors((er) => ({ ...er, [key]: "" }));
  };

  return (
    <div className="container max-w-7xl space-y-6 py-8">
      <PageHeader
        title="Placements"
        description="Ad slots on the website and Android app. The slots are fixed by the apps; you can rename them, change limits or turn them off."
        backHref="/admin/ads"
        backLabel="Ads dashboard"
      />
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <LoadingState label="Loading placements…" />
          ) : loadError ? (
            <ErrorState message={loadError} onRetry={load} />
          ) : rows.length === 0 ? (
            <EmptyState title="No placements" description="Run the backend command that seeds the ad placements." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-6">Placement</TableHead>
                  <TableHead>Channels</TableHead>
                  <TableHead>Formats</TableHead>
                  <TableHead>Recommended size</TableHead>
                  <TableHead className="text-right">Priority</TableHead>
                  <TableHead className="text-right">Active campaigns</TableHead>
                  <TableHead>Active</TableHead>
                  <TableHead className="pr-6 text-right">Edit</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="pl-6">
                      <p className="font-medium">{p.placement_name}</p>
                      <p className="font-mono text-xs text-muted-foreground">{p.placement_key}</p>
                    </TableCell>
                    <TableCell className="text-sm">{(p.supported_channels ?? []).map(humanize).join(", ")}</TableCell>
                    <TableCell className="text-sm">{(p.supported_formats ?? []).map(humanize).join(", ") || "—"}</TableCell>
                    <TableCell className="text-sm">
                      {p.recommended_width ? `${p.recommended_width}×${p.recommended_height ?? "?"}` : "—"}
                      {p.aspect_ratio ? <span className="text-muted-foreground"> ({p.aspect_ratio})</span> : null}
                    </TableCell>
                    <TableCell className="text-right">{p.priority}</TableCell>
                    <TableCell className="text-right">{p.active_campaigns_count ?? 0}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={p.is_active}
                          disabled={togglingId === p.id}
                          onCheckedChange={(on) => toggle(p, on)}
                          aria-label={`${p.placement_name} active`}
                        />
                        {togglingId === p.id && <Loader2 className="h-4 w-4 animate-spin" />}
                      </div>
                    </TableCell>
                    <TableCell className="pr-6 text-right">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(p)} aria-label={`Edit ${p.placement_name}`}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!editing} onOpenChange={(v) => !v && !saving && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit placement</DialogTitle>
            <DialogDescription>{editing?.placement_key}</DialogDescription>
          </DialogHeader>
          {values && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Name" htmlFor="pl-name" required error={errors.placement_name} className="sm:col-span-2">
                <Input id="pl-name" value={values.placement_name} onChange={(e) => setField("placement_name", e.target.value)} />
              </Field>
              <Field label="Description" htmlFor="pl-desc" className="sm:col-span-2">
                <Textarea id="pl-desc" rows={2} value={values.description} onChange={(e) => setField("description", e.target.value)} />
              </Field>
              <Field label="Priority (0–100)" htmlFor="pl-priority" error={errors.priority}>
                <Input id="pl-priority" inputMode="numeric" value={values.priority} onChange={(e) => setField("priority", e.target.value)} />
              </Field>
              <Field label="Max creatives at once" htmlFor="pl-max" error={errors.maximum_creatives}>
                <Input id="pl-max" inputMode="numeric" value={values.maximum_creatives} onChange={(e) => setField("maximum_creatives", e.target.value)} />
              </Field>
              <Field label="Max views per viewer per day" htmlFor="pl-cap" error={errors.frequency_cap_daily}>
                <Input id="pl-cap" inputMode="numeric" value={values.frequency_cap_daily} onChange={(e) => setField("frequency_cap_daily", e.target.value)} />
              </Field>
              <Field label="Cooldown (seconds)" htmlFor="pl-cool" error={errors.cooldown_seconds}>
                <Input id="pl-cool" inputMode="numeric" value={values.cooldown_seconds} onChange={(e) => setField("cooldown_seconds", e.target.value)} />
              </Field>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={save} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
