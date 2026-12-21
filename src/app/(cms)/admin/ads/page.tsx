"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Building2,
  CalendarClock,
  Download,
  FileText,
  Image as ImageIcon,
  Loader2,
  MousePointerClick,
  Plus,
  Target,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { analyticsApi } from "@/lib/ads-system/api";
import { defaultDateRange, formatDate, formatNumber, formatPercent, humanize } from "@/lib/ads-system/format";
import { describeLoadError } from "@/lib/admin-load-error";
import type { DashboardData, DateRange } from "@/lib/ads-system/types";
import { EmptyState, ErrorState, LoadingState, PageHeader, StatCard, StatusBadge, errorMessage } from "@/components/ads/ads-ui";
import { BreakdownChart, DailyChart } from "@/components/ads/ads-charts";
import { DateRangeFilter } from "@/components/ads/date-range-filter";

export default function AdsDashboardPage() {
  const [range, setRange] = useState<DateRange>(() => defaultDateRange(30));
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setData(await analyticsApi.dashboard(range));
    } catch (err) {
      setLoadError(describeLoadError(err, "advertising"));
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    load();
  }, [load]);

  const exportCsv = async () => {
    setExporting(true);
    try {
      await analyticsApi.exportCsv({ scope: "campaigns", ...range });
      toast.success("Report downloaded.");
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't export the report."));
    } finally {
      setExporting(false);
    }
  };

  const t = data?.totals;
  const pending = t?.pending_approvals;

  return (
    <div className="container max-w-7xl space-y-6 py-8">
      <PageHeader
        title="Advertising"
        description="Sponsorship campaigns on the website and Android app."
        actions={
          <>
            <Button variant="outline" onClick={exportCsv} disabled={exporting || loading}>
              {exporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
              Export CSV
            </Button>
            <Button asChild>
              <Link href="/admin/ads/campaigns/create">
                <Plus className="mr-2 h-4 w-4" />
                New campaign
              </Link>
            </Button>
          </>
        }
      />

      <DateRangeFilter value={range} onChange={setRange} />

      {loading && !data ? (
        <LoadingState label="Loading advertising dashboard…" />
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={load} />
      ) : data && t ? (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Active campaigns" value={formatNumber(t.active_campaigns)} hint={`${formatNumber(t.scheduled_campaigns)} scheduled`} icon={<Target className="h-5 w-5" />} href="/admin/ads/campaigns?status=running" />
            <StatCard label="Advertisers" value={formatNumber(t.advertisers)} hint={`${formatNumber(t.active_agreements)} active agreements`} icon={<Building2 className="h-5 w-5" />} href="/admin/ads/advertisers" />
            <StatCard label="Impressions" value={formatNumber(t.impressions)} hint={`${formatNumber(t.served)} served · ${formatNumber(t.dismissals)} dismissed`} icon={<TrendingUp className="h-5 w-5" />} />
            <StatCard label="Clicks" value={formatNumber(t.clicks)} hint={`CTR ${formatPercent(t.ctr)}`} icon={<MousePointerClick className="h-5 w-5" />} />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Waiting for approval</CardTitle>
                <CardDescription>Items an admin needs to review.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                <PendingRow icon={<Target className="h-4 w-4" />} label="Campaigns" count={pending?.campaigns ?? 0} href="/admin/ads/campaigns?status=pending_approval" />
                <PendingRow icon={<ImageIcon className="h-4 w-4" />} label="Creatives" count={pending?.creatives ?? 0} href="/admin/ads/creatives" />
                <PendingRow icon={<FileText className="h-4 w-4" />} label="Agreements" count={pending?.agreements ?? 0} href="/admin/ads/agreements?agreement_status=pending" />
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <CalendarClock className="h-4 w-4" />
                  Ending soon
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {data.ending_soon.length === 0 ? (
                  <EmptyState title="No campaigns ending soon" />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="pl-6">Campaign</TableHead>
                        <TableHead>Advertiser</TableHead>
                        <TableHead>Ends</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.ending_soon.map((c) => (
                        <TableRow key={c.id}>
                          <TableCell className="pl-6">
                            <Link href={`/admin/ads/campaigns/${c.id}`} className="font-medium hover:underline">
                              {c.campaign_name}
                            </Link>
                          </TableCell>
                          <TableCell>{c.advertiser?.company_name ?? "—"}</TableCell>
                          <TableCell>{formatDate(c.end_at)}</TableCell>
                          <TableCell>{c.campaign_status ? <StatusBadge status={c.campaign_status} /> : "—"}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Daily delivery</CardTitle>
              <CardDescription>
                Impressions count only when at least half of a banner was visible for one second.
                {data.legacy?.impressions ? ` Legacy ads: ${formatNumber(data.legacy.impressions)} impressions.` : ""}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DailyChart data={data.daily} showServed />
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">By channel</CardTitle>
              </CardHeader>
              <CardContent>
                <BreakdownChart data={data.by_channel.map((r) => ({ ...r, label: humanize(String(r.channel)) }))} labelKey="label" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">By placement</CardTitle>
              </CardHeader>
              <CardContent>
                <BreakdownChart data={data.by_placement.map((r) => ({ ...r, label: r.placement_name || r.placement_key }))} labelKey="label" />
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">By advertiser</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {data.by_advertiser.length === 0 ? (
                <EmptyState title="No advertiser delivery in this period" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-6">Advertiser</TableHead>
                      <TableHead className="text-right">Impressions</TableHead>
                      <TableHead className="text-right">Clicks</TableHead>
                      <TableHead className="pr-6 text-right">CTR</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.by_advertiser.map((a) => (
                      <TableRow key={a.advertiser_id}>
                        <TableCell className="pl-6">
                          <Link href={`/admin/ads/advertisers/${a.advertiser_id}`} className="hover:underline">
                            {a.company_name}
                          </Link>
                        </TableCell>
                        <TableCell className="text-right">{formatNumber(a.impressions)}</TableCell>
                        <TableCell className="text-right">{formatNumber(a.clicks)}</TableCell>
                        <TableCell className="pr-6 text-right">{formatPercent(a.ctr)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}

function PendingRow({ icon, label, count, href }: { icon: React.ReactNode; label: string; count: number; href: string }) {
  return (
    <Link
      href={href}
      className="flex items-center justify-between rounded-md border px-3 py-2 text-sm transition-colors hover:bg-slate-50 dark:hover:bg-slate-800"
    >
      <span className="flex items-center gap-2">
        {icon}
        {label}
      </span>
      <span className={count > 0 ? "font-semibold text-amber-700" : "text-muted-foreground"}>{formatNumber(count)}</span>
    </Link>
  );
}
