"use client";

import React, { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Download, Loader2, Printer } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { analyticsApi } from "@/lib/ads-system/api";
import { defaultDateRange, formatNumber, formatPercent, humanize } from "@/lib/ads-system/format";
import { describeLoadError } from "@/lib/admin-load-error";
import type { Campaign, CampaignAnalytics, DateRange } from "@/lib/ads-system/types";
import { ErrorState, LoadingState, ProgressBar, StatCard, errorMessage } from "./ads-ui";
import { BreakdownChart, DailyChart } from "./ads-charts";
import { DateRangeFilter } from "./date-range-filter";

/** The campaign's own period, clipped to today; last 30 days if it hasn't started. */
export function campaignRange(campaign: Pick<Campaign, "start_at" | "end_at">, today: Date = new Date()): DateRange {
  const start = new Date(campaign.start_at);
  const end = new Date(campaign.end_at);
  if (Number.isNaN(start.getTime()) || start > today) return defaultDateRange(30, today);
  const to = Number.isNaN(end.getTime()) || end > today ? today : end;
  return { from: format(start, "yyyy-MM-dd"), to: format(to, "yyyy-MM-dd") };
}

export function CampaignAnalyticsPanel({
  campaign,
  printable = false,
  initialRange,
}: {
  campaign: Campaign;
  printable?: boolean;
  initialRange?: DateRange;
}) {
  const [range, setRange] = useState<DateRange>(() => initialRange ?? campaignRange(campaign));
  const [data, setData] = useState<CampaignAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setData(await analyticsApi.campaign(campaign.id, range));
    } catch (err) {
      setLoadError(describeLoadError(err, "campaign analytics"));
    } finally {
      setLoading(false);
    }
  }, [campaign.id, range]);

  useEffect(() => {
    load();
  }, [load]);

  const exportCsv = async () => {
    setExporting(true);
    try {
      await analyticsApi.exportCsv({ scope: "campaign", campaign_id: campaign.id, ...range });
      toast.success("Report downloaded.");
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't export the report."));
    } finally {
      setExporting(false);
    }
  };

  const t = data?.totals;
  const p = data?.progress;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <DateRangeFilter value={range} onChange={setRange} />
        {!printable && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={exporting}>
              {exporting ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Download className="mr-1.5 h-4 w-4" />}
              Export CSV
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href={`/admin/ads/campaigns/${campaign.id}/report?from=${range.from}&to=${range.to}`}>
                <Printer className="mr-1.5 h-4 w-4" />
                Printable summary
              </Link>
            </Button>
          </div>
        )}
      </div>
      {printable && (
        <p className="hidden text-sm print:block">
          Period: {range.from} to {range.to}
        </p>
      )}

      {loading && !data ? (
        <LoadingState label="Loading analytics…" />
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={load} />
      ) : data && t && p ? (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <StatCard label="Served" value={formatNumber(t.served)} />
            <StatCard label="Impressions" value={formatNumber(t.impressions)} />
            <StatCard label="Clicks" value={formatNumber(t.clicks)} />
            <StatCard label="CTR" value={formatPercent(t.ctr)} />
            <StatCard label="Reach (estimated)" value={formatNumber(t.unique_reach_estimated)} hint={`${formatNumber(t.dismissals)} dismissals`} />
          </div>

          <Card className="break-inside-avoid">
            <CardHeader>
              <CardTitle className="text-base">Progress</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <ProgressRow
                label="Impressions"
                value={p.impressions_target ? `${formatNumber(t.impressions)} of ${formatNumber(p.impressions_target)}` : "No target set"}
                pct={p.impressions_target ? p.impressions_pct ?? 0 : null}
              />
              <ProgressRow
                label="Clicks"
                value={p.clicks_target ? `${formatNumber(t.clicks)} of ${formatNumber(p.clicks_target)}` : "No target set"}
                pct={p.clicks_target ? p.clicks_pct ?? 0 : null}
              />
              <ProgressRow
                label="Schedule"
                value={`Day ${formatNumber(p.days_elapsed)} of ${formatNumber(p.days_total)}`}
                pct={p.days_total ? Math.min(100, Math.round((p.days_elapsed / p.days_total) * 1000) / 10) : null}
              />
            </CardContent>
          </Card>

          <Card className="break-inside-avoid">
            <CardHeader>
              <CardTitle className="text-base">Daily delivery</CardTitle>
            </CardHeader>
            <CardContent>
              <DailyChart data={data.daily} showServed />
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="break-inside-avoid">
              <CardHeader>
                <CardTitle className="text-base">Website vs Android</CardTitle>
              </CardHeader>
              <CardContent>
                <BreakdownChart data={data.by_channel.map((r) => ({ ...r, label: humanize(r.channel) }))} labelKey="label" height={220} />
              </CardContent>
            </Card>
            <Card className="break-inside-avoid">
              <CardHeader>
                <CardTitle className="text-base">By placement</CardTitle>
              </CardHeader>
              <CardContent>
                <BreakdownTable
                  rows={data.by_placement.map((r) => ({ key: r.placement_key, label: r.placement_name || r.placement_key, ...r }))}
                  labelHeader="Placement"
                />
              </CardContent>
            </Card>
          </div>

          <Card className="break-inside-avoid">
            <CardHeader>
              <CardTitle className="text-base">By creative</CardTitle>
            </CardHeader>
            <CardContent>
              <BreakdownTable
                rows={data.by_creative.map((r) => ({ key: String(r.creative_id), label: r.title || `Creative #${r.creative_id}`, ...r }))}
                labelHeader="Creative"
              />
            </CardContent>
          </Card>
          <p className="text-xs text-muted-foreground">
            An impression counts when at least half of the banner was visible for one second. Reach is estimated from anonymous viewer IDs.
          </p>
        </>
      ) : null}
    </div>
  );
}

function ProgressRow({ label, value, pct }: { label: string; value: string; pct: number | null }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground">
          {value}
          {pct !== null ? ` · ${pct}%` : ""}
        </span>
      </div>
      <ProgressBar value={pct} label={`${label} progress`} />
    </div>
  );
}

function BreakdownTable({
  rows,
  labelHeader,
}: {
  rows: { key: string; label: string; impressions: number; clicks: number; ctr: number }[];
  labelHeader: string;
}) {
  if (!rows.length) return <p className="py-6 text-center text-sm text-muted-foreground">No data for this period.</p>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{labelHeader}</TableHead>
          <TableHead className="text-right">Impressions</TableHead>
          <TableHead className="text-right">Clicks</TableHead>
          <TableHead className="text-right">CTR</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.key}>
            <TableCell>{r.label}</TableCell>
            <TableCell className="text-right">{formatNumber(r.impressions)}</TableCell>
            <TableCell className="text-right">{formatNumber(r.clicks)}</TableCell>
            <TableCell className="text-right">{formatPercent(r.ctr)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
