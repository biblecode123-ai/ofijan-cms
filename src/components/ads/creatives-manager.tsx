"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Archive, Check, Pencil, Plus, Repeat, Send, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { campaignsApi, creativesApi } from "@/lib/ads-system/api";
import { formatDateTime } from "@/lib/ads-system/format";
import type { Campaign, Creative, Placement } from "@/lib/ads-system/types";
import { EmptyState, ErrorState, LoadingState, StatusBadge, errorMessage } from "./ads-ui";
import { CreativeFormDialog } from "./creative-form-dialog";
import { CreativePreview } from "./creative-preview";
import { ReasonDialog } from "./reason-dialog";

/** Pick the website and Android placements the campaign uses, for preview sizes. */
export function previewPlacements(campaign: Pick<Campaign, "placements"> | null, placements: Placement[]) {
  const byKey = new Map(placements.map((p) => [p.placement_key, p]));
  const rows = campaign?.placements ?? [];
  const web = rows.find((r) => r.channel === "website" && byKey.has(r.placement_key));
  const android = rows.find((r) => r.channel === "android" && byKey.has(r.placement_key));
  return {
    website: web ? byKey.get(web.placement_key) ?? null : null,
    android: android ? byKey.get(android.placement_key) ?? null : null,
    /** Channels the campaign's placements run on; empty previews both. */
    channels: Array.from(new Set(rows.map((r) => r.channel))),
  };
}

export function CreativesManager({
  campaign,
  placements,
  allowReview = true,
  onChanged,
}: {
  campaign: Campaign;
  placements: Placement[];
  allowReview?: boolean;
  onChanged?: () => void;
}) {
  const [items, setItems] = useState<Creative[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [dialog, setDialog] = useState<{ mode: "create" | "edit" | "replace"; creative: Creative | null } | null>(null);
  const [rejecting, setRejecting] = useState<Creative | null>(null);

  const { website, android, channels } = useMemo(() => previewPlacements(campaign, placements), [campaign, placements]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setItems(await campaignsApi.creatives(campaign.id));
    } catch (err) {
      setLoadError(errorMessage(err, "Couldn't load creatives."));
    } finally {
      setLoading(false);
    }
  }, [campaign.id]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (c: Creative, fn: () => Promise<unknown>, success: string) => {
    setBusyId(c.id);
    try {
      await fn();
      toast.success(success);
      await load();
      onChanged?.();
    } catch (err) {
      toast.error(errorMessage(err, "The action failed."));
    } finally {
      setBusyId(null);
    }
  };

  const visible = items.filter((c) => c.creative_status !== "archived");
  const archived = items.filter((c) => c.creative_status === "archived");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Upload banners for this campaign. Each creative is reviewed before it can run.
        </p>
        <Button size="sm" onClick={() => setDialog({ mode: "create", creative: null })}>
          <Plus className="mr-1.5 h-4 w-4" />
          Upload creative
        </Button>
      </div>

      {loading ? (
        <LoadingState label="Loading creatives…" />
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={load} />
      ) : visible.length === 0 ? (
        <EmptyState title="No creatives yet" description="Upload at least one creative; a campaign needs an approved creative before it can be activated." />
      ) : (
        <div className="space-y-4">
          {visible.map((c) => {
            const busy = busyId === c.id;
            return (
              <Card key={c.id}>
                <CardContent className="space-y-3 pt-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold">{c.title}</p>
                      <p className="text-xs text-muted-foreground">
                        #{c.id} · {c.media_type} · added {formatDateTime(c.created_at)}
                        {c.replaces_creative_id ? ` · replaces #${c.replaces_creative_id}` : ""}
                      </p>
                      {c.click_url && <p className="truncate text-xs text-muted-foreground">Link: {c.click_url}</p>}
                    </div>
                    <StatusBadge status={c.creative_status} />
                  </div>
                  {c.approval_notes && (
                    <p className="rounded bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:bg-slate-900 dark:text-slate-300">
                      Review notes: {c.approval_notes}
                    </p>
                  )}
                  <CreativePreview
                    creative={c}
                    websitePlacement={website}
                    androidPlacement={android}
                    sponsorName={campaign.advertiser?.company_name}
                    channels={channels}
                  />
                  <div className="flex flex-wrap gap-2">
                    {c.creative_status === "draft" && (
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => run(c, () => creativesApi.submit(c.id), "Creative sent for review.")}>
                        <Send className="mr-1.5 h-4 w-4" />
                        Send for review
                      </Button>
                    )}
                    {allowReview && c.creative_status === "pending_review" && (
                      <>
                        <Button size="sm" disabled={busy} onClick={() => run(c, () => creativesApi.approve(c.id), "Creative approved.")}>
                          <Check className="mr-1.5 h-4 w-4" />
                          Approve
                        </Button>
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => setRejecting(c)}>
                          <X className="mr-1.5 h-4 w-4" />
                          Reject
                        </Button>
                      </>
                    )}
                    {c.creative_status !== "approved" && (
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => setDialog({ mode: "edit", creative: c })}>
                        <Pencil className="mr-1.5 h-4 w-4" />
                        Edit
                      </Button>
                    )}
                    {c.creative_status === "approved" && (
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => setDialog({ mode: "replace", creative: c })}>
                        <Repeat className="mr-1.5 h-4 w-4" />
                        Replace
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm(`Archive "${c.title}"? It will stop showing.`)) {
                          run(c, () => creativesApi.archive(c.id), "Creative archived.");
                        }
                      }}
                    >
                      <Archive className="mr-1.5 h-4 w-4" />
                      Archive
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {archived.length > 0 && (
        <details className="rounded-md border px-3 py-2 text-sm">
          <summary className="cursor-pointer text-muted-foreground">Archived creatives ({archived.length})</summary>
          <ul className="mt-2 space-y-1">
            {archived.map((c) => (
              <li key={c.id} className="text-xs text-muted-foreground">
                #{c.id} {c.title} · {formatDateTime(c.updated_at)}
              </li>
            ))}
          </ul>
        </details>
      )}

      <CreativeFormDialog
        open={!!dialog}
        onOpenChange={(v) => !v && setDialog(null)}
        mode={dialog?.mode ?? "create"}
        campaignId={campaign.id}
        creative={dialog?.creative ?? null}
        websitePlacement={website}
        androidPlacement={android}
        sponsorName={campaign.advertiser?.company_name}
        channels={channels}
        onSaved={() => {
          load();
          onChanged?.();
        }}
      />

      <ReasonDialog
        open={!!rejecting}
        onOpenChange={(v) => !v && setRejecting(null)}
        title="Reject creative"
        description="The advertiser contact will need these notes to fix the creative."
        label="Notes"
        confirmLabel="Reject creative"
        destructive
        onConfirm={async (notes) => {
          const c = rejecting!;
          try {
            await creativesApi.reject(c.id, notes);
            toast.success("Creative rejected.");
            await load();
            onChanged?.();
          } catch (err) {
            toast.error(errorMessage(err, "Couldn't reject the creative."));
            throw err;
          }
        }}
      />
    </div>
  );
}
