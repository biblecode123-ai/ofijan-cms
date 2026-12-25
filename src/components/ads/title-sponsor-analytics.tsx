"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { describeLoadError } from "@/lib/admin-load-error";
import { formatNumber, formatPercent } from "@/lib/ads-system/format";
import { titleSponsorsApi, type TitleSponsorAnalytics as Analytics } from "@/lib/ads-system/title-sponsor";
import type { DateRange } from "@/lib/ads-system/types";
import { DailyChart } from "./ads-charts";
import { ErrorState, LoadingState, StatCard } from "./ads-ui";
import { DateRangeFilter } from "./date-range-filter";

/**
 * Title sponsor report: impressions, clicks and CTR in total, per page and
 * per day. Separate from campaign reporting; the numbers never mix.
 */
export function TitleSponsorAnalytics({ id }: { id: number }) {
  const [range, setRange] = useState<DateRange | null>(null);
  const [data, setData] = useState<Analytics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await titleSponsorsApi.analytics(id, range ?? undefined);
      setData(result);
      if (!range && result) setRange({ from: result.from, to: result.to });
    } catch (err) {
      setError(describeLoadError(err, "title sponsor report"));
    } finally {
      setLoading(false);
    }
    // range is read on purpose; the first load lets the server pick the dates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, range?.from, range?.to]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Counted in {data?.timezone ?? "Africa/Addis_Ababa"} time. A view counts once half the block is on screen for a second.
        </p>
        {range && <DateRangeFilter value={range} onChange={setRange} />}
      </div>

      {loading && !data ? (
        <LoadingState label="Loading the report…" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : data ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Impressions" value={formatNumber(data.totals.impressions)} />
            <StatCard label="Unique impressions" value={formatNumber(data.totals.unique_impressions)} />
            <StatCard label="Clicks" value={formatNumber(data.totals.clicks)} />
            <StatCard label="Click-through rate" value={formatPercent(data.totals.ctr)} />
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">By day</CardTitle>
            </CardHeader>
            <CardContent>
              <DailyChart data={data.daily} colors={{ impressions: "#594FB6" }} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">By page</CardTitle>
              <CardDescription>About {formatNumber(data.totals.unique_reach_estimated)} different visitors saw it in this period.</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Page</TableHead>
                    <TableHead className="text-right">Impressions</TableHead>
                    <TableHead className="text-right">Clicks</TableHead>
                    <TableHead className="text-right">CTR</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.by_page.map((p) => (
                    <TableRow key={p.page_key}>
                      <TableCell>{p.page_name}</TableCell>
                      <TableCell className="text-right">{formatNumber(p.impressions)}</TableCell>
                      <TableCell className="text-right">{formatNumber(p.clicks)}</TableCell>
                      <TableCell className="text-right">{formatPercent(p.ctr)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}
