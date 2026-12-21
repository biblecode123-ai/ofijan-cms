"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Check, Loader2, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { creativesApi, placementsApi } from "@/lib/ads-system/api";
import { describeLoadError } from "@/lib/admin-load-error";
import { formatDateTime } from "@/lib/ads-system/format";
import type { Creative, Pagination, Placement } from "@/lib/ads-system/types";
import {
  EmptyState,
  ErrorState,
  ListPagination,
  LoadingState,
  PageHeader,
  StatusBadge,
  errorMessage,
} from "@/components/ads/ads-ui";
import { CreativePreview } from "@/components/ads/creative-preview";
import { ReasonDialog } from "@/components/ads/reason-dialog";

export default function CreativeReviewPage() {
  const [rows, setRows] = useState<Creative[]>([]);
  const [placements, setPlacements] = useState<Placement[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ current_page: 1, per_page: 20, total: 0, total_pages: 1 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [rejecting, setRejecting] = useState<Creative | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await creativesApi.list({ status: "pending_review", page, per_page: 20 });
      setRows(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setLoadError(describeLoadError(err, "creative review"));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    placementsApi.list().then(setPlacements).catch(() => setPlacements([]));
  }, []);

  const web = placements.find((p) => p.placement_key === "site_footer_banner") ?? null;
  const android = placements.find((p) => p.placement_key === "app_home_banner") ?? null;

  const approve = async (c: Creative) => {
    setBusyId(c.id);
    try {
      await creativesApi.approve(c.id, notes[c.id]?.trim() || undefined);
      toast.success(`"${c.title}" approved.`);
      await load();
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't approve the creative."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="container max-w-6xl space-y-6 py-8">
      <PageHeader
        title="Creative review"
        description="Banners waiting for approval. A campaign can only be activated once it has an approved creative."
        backHref="/admin/ads"
        backLabel="Ads dashboard"
        actions={
          <Button variant="outline" onClick={load} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        }
      />

      {loading && !rows.length ? (
        <LoadingState label="Loading creatives…" />
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={load} />
      ) : rows.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState title="Nothing to review" description="New and replacement creatives appear here when they are uploaded." />
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {rows.map((c) => {
            const busy = busyId === c.id;
            return (
              <Card key={c.id}>
                <CardContent className="space-y-3 pt-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{c.title}</p>
                      <p className="text-xs text-muted-foreground">
                        Campaign{" "}
                        <Link href={`/admin/ads/campaigns/${c.campaign_id}`} className="text-primary hover:underline">
                          {c.campaign?.campaign_name ?? `#${c.campaign_id}`}
                        </Link>
                        {c.campaign?.advertiser ? ` · ${c.campaign.advertiser.company_name}` : ""} · uploaded {formatDateTime(c.created_at)}
                        {c.replaces_creative_id ? ` · replaces #${c.replaces_creative_id}` : ""}
                      </p>
                      {c.click_url && <p className="text-xs text-muted-foreground">Link: {c.click_url}</p>}
                    </div>
                    <StatusBadge status={c.creative_status} />
                  </div>
                  <CreativePreview
                    creative={c}
                    websitePlacement={web}
                    androidPlacement={android}
                    sponsorName={c.campaign?.advertiser?.company_name}
                  />
                  <div className="grid gap-2 md:grid-cols-[1fr_auto] md:items-end">
                    <div>
                      <label htmlFor={`notes-${c.id}`} className="text-xs font-medium text-slate-600">
                        Approval notes (optional)
                      </label>
                      <Textarea
                        id={`notes-${c.id}`}
                        rows={2}
                        value={notes[c.id] ?? ""}
                        onChange={(e) => setNotes((n) => ({ ...n, [c.id]: e.target.value }))}
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button onClick={() => approve(c)} disabled={busy}>
                        {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Check className="mr-1.5 h-4 w-4" />}
                        Approve
                      </Button>
                      <Button variant="outline" onClick={() => setRejecting(c)} disabled={busy}>
                        <X className="mr-1.5 h-4 w-4" />
                        Reject
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
          <ListPagination pagination={pagination} onPageChange={setPage} />
        </div>
      )}

      <ReasonDialog
        open={!!rejecting}
        onOpenChange={(v) => !v && setRejecting(null)}
        title="Reject creative"
        description="Explain what needs to change so the advertiser can fix it."
        label="Notes"
        confirmLabel="Reject creative"
        destructive
        onConfirm={async (text) => {
          const c = rejecting!;
          setBusyId(c.id);
          try {
            await creativesApi.reject(c.id, text);
            toast.success(`"${c.title}" rejected.`);
            await load();
          } catch (err) {
            toast.error(errorMessage(err, "Couldn't reject the creative."));
            throw err;
          } finally {
            setBusyId(null);
          }
        }}
      />
    </div>
  );
}
