"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { Archive, ArchiveRestore, Building2, Loader2, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { advertisersApi } from "@/lib/ads-system/api";
import { describeLoadError } from "@/lib/admin-load-error";
import { formatDate, formatMoney, formatNumber, formatPercent } from "@/lib/ads-system/format";
import type { AdvertiserDetail } from "@/lib/ads-system/types";
import {
  EmptyState,
  ErrorState,
  KeyValue,
  LoadingState,
  PageHeader,
  StatCard,
  StatusBadge,
  errorMessage,
} from "@/components/ads/ads-ui";

export default function AdvertiserProfilePage() {
  const params = useParams<{ id: string }>();
  const id = Number(params?.id);
  const [advertiser, setAdvertiser] = useState<AdvertiserDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setAdvertiser(await advertisersApi.get(id));
    } catch (err) {
      setLoadError(describeLoadError(err, "advertiser"));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleArchive = async () => {
    if (!advertiser) return;
    const archiving = advertiser.status !== "archived";
    if (archiving && !window.confirm(`Archive ${advertiser.company_name}?`)) return;
    setBusy(true);
    try {
      if (archiving) await advertisersApi.archive(advertiser.id);
      else await advertisersApi.restore(advertiser.id);
      toast.success(archiving ? "Advertiser archived." : "Advertiser restored.");
      await load();
    } catch (err) {
      toast.error(errorMessage(err, "The action failed."));
    } finally {
      setBusy(false);
    }
  };

  if (loading && !advertiser) {
    return (
      <div className="container max-w-7xl py-8">
        <LoadingState label="Loading advertiser…" />
      </div>
    );
  }
  if (loadError || !advertiser) {
    return (
      <div className="container max-w-7xl space-y-6 py-8">
        <PageHeader title="Advertiser" backHref="/admin/ads/advertisers" backLabel="Advertisers" />
        <ErrorState message={loadError ?? "Advertiser not found."} onRetry={load} />
      </div>
    );
  }

  const a = advertiser;
  const perf = a.performance ?? { impressions: 0, clicks: 0, ctr: 0 };
  const agreements = a.agreements ?? [];
  const campaigns = a.campaigns ?? [];

  return (
    <div className="container max-w-7xl space-y-6 py-8">
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            {a.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={a.logo_url} alt="" className="h-10 w-10 rounded border object-contain" />
            ) : (
              <Building2 className="h-8 w-8 text-slate-400" />
            )}
            {a.company_name}
            <StatusBadge status={a.status} />
          </span>
        }
        description={a.industry || undefined}
        backHref="/admin/ads/advertisers"
        backLabel="Advertisers"
        actions={
          <>
            <Button variant="outline" onClick={toggleArchive} disabled={busy}>
              {busy ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : a.status === "archived" ? (
                <ArchiveRestore className="mr-2 h-4 w-4" />
              ) : (
                <Archive className="mr-2 h-4 w-4" />
              )}
              {a.status === "archived" ? "Restore" : "Archive"}
            </Button>
            <Button asChild variant="outline">
              <Link href={`/admin/ads/advertisers/${a.id}/edit`}>
                <Pencil className="mr-2 h-4 w-4" />
                Edit
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Impressions" value={formatNumber(perf.impressions)} />
        <StatCard label="Clicks" value={formatNumber(perf.clicks)} />
        <StatCard label="CTR" value={formatPercent(perf.ctr)} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Details</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <KeyValue label="Contact person">{a.contact_person || "—"}</KeyValue>
            <KeyValue label="Email">{a.email || "—"}</KeyValue>
            <KeyValue label="Phone">{a.phone || "—"}</KeyValue>
            <KeyValue label="Website">
              {a.website_url ? (
                <a href={a.website_url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  {a.website_url}
                </a>
              ) : (
                "—"
              )}
            </KeyValue>
            <KeyValue label="Address">{a.address || "—"}</KeyValue>
            <KeyValue label="Added">{formatDate(a.created_at)}</KeyValue>
          </dl>
          {a.internal_notes && (
            <div className="mt-4 rounded-md bg-slate-50 p-3 text-sm dark:bg-slate-900">
              <p className="mb-1 text-xs uppercase tracking-wider text-slate-500">Internal notes</p>
              <p className="whitespace-pre-wrap">{a.internal_notes}</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Agreements</CardTitle>
          {a.status !== "archived" && (
            <Button asChild size="sm" variant="outline">
              <Link href={`/admin/ads/agreements/create?advertiser_id=${a.id}`}>
                <Plus className="mr-1.5 h-4 w-4" />
                New agreement
              </Link>
            </Button>
          )}
        </CardHeader>
        <CardContent className="p-0">
          {agreements.length === 0 ? (
            <EmptyState title="No agreements yet" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-6">Agreement</TableHead>
                  <TableHead>Period</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="pr-6">Payment</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {agreements.map((g) => (
                  <TableRow key={g.id}>
                    <TableCell className="pl-6">
                      <Link href={`/admin/ads/agreements/${g.id}`} className="font-medium hover:underline">
                        {g.agreement_number}
                      </Link>
                      <p className="text-xs text-muted-foreground">{g.title}</p>
                    </TableCell>
                    <TableCell className="text-sm">
                      {formatDate(g.start_date)} – {formatDate(g.end_date)}
                    </TableCell>
                    <TableCell className="text-right">{formatMoney(g.total_amount, g.currency)}</TableCell>
                    <TableCell>
                      <StatusBadge status={g.agreement_status} />
                    </TableCell>
                    <TableCell className="pr-6">
                      <StatusBadge status={g.payment_status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Campaigns</CardTitle>
          {a.status !== "archived" && (
            <Button asChild size="sm" variant="outline">
              <Link href={`/admin/ads/campaigns/create?advertiser_id=${a.id}`}>
                <Plus className="mr-1.5 h-4 w-4" />
                New campaign
              </Link>
            </Button>
          )}
        </CardHeader>
        <CardContent className="p-0">
          {campaigns.length === 0 ? (
            <EmptyState title="No campaigns yet" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-6">Campaign</TableHead>
                  <TableHead>Schedule</TableHead>
                  <TableHead className="text-right">Impressions</TableHead>
                  <TableHead className="text-right">CTR</TableHead>
                  <TableHead className="pr-6">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {campaigns.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="pl-6">
                      <Link href={`/admin/ads/campaigns/${c.id}`} className="font-medium hover:underline">
                        {c.campaign_name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-sm">
                      {formatDate(c.start_at)} – {formatDate(c.end_at)}
                    </TableCell>
                    <TableCell className="text-right">{formatNumber(c.stats?.impressions)}</TableCell>
                    <TableCell className="text-right">{formatPercent(c.stats?.ctr)}</TableCell>
                    <TableCell className="pr-6">
                      <StatusBadge status={c.campaign_status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
