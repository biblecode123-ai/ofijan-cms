"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { format } from "date-fns";
import { Download, Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { adApi, type Ad } from "@/lib/api";
import { analyticsApi, campaignsApi, placementsApi } from "@/lib/ads-system/api";
import { boardSummary, buildBoard, pendingItems } from "@/lib/ads-system/board";
import { defaultDateRange, formatDate, formatNumber, formatPercent, humanize } from "@/lib/ads-system/format";
import { describeLoadError } from "@/lib/admin-load-error";
import type { Campaign, DashboardData, DateRange, Placement } from "@/lib/ads-system/types";
import { ErrorState, LoadingState, StatusBadge, errorMessage } from "@/components/ads/ads-ui";
import { DailyChart } from "@/components/ads/ads-charts";
import { DateRangeFilter } from "@/components/ads/date-range-filter";
import { BoardLegend, PlacementBoard } from "@/components/ads/placement-board";

const CHART_COLORS = { impressions: "#594FB6", clicks: "#C27A12", served: "#B9B5D3", grid: "#E6E4EE" };

interface Inventory {
  placements: Placement[];
  campaigns: Campaign[];
  legacy: Ad[];
}

export default function AdsDashboardPage() {
  const [range, setRange] = useState<DateRange>(() => defaultDateRange(30));
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [inventory, setInventory] = useState<Inventory | null>(null);
  const [inventoryError, setInventoryError] = useState<string | null>(null);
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

  const loadInventory = useCallback(async () => {
    setInventoryError(null);
    const [placements, campaigns, legacy] = await Promise.allSettled([
      placementsApi.list(),
      campaignsApi.list({ per_page: 100 }),
      adApi.list({ per_page: 100, status: "active" }),
    ]);
    if (placements.status === "rejected") {
      setInventoryError(describeLoadError(placements.reason, "ad placements"));
      return;
    }
    setInventory({
      placements: placements.value,
      campaigns: campaigns.status === "fulfilled" ? campaigns.value.data : [],
      legacy: legacy.status === "fulfilled" ? legacy.value.data : [],
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  const board = useMemo(
    () =>
      inventory
        ? buildBoard(inventory.placements, inventory.campaigns, inventory.legacy, data?.by_placement ?? [], format(new Date(), "yyyy-MM-dd"))
        : null,
    [inventory, data],
  );
  const summary = board ? boardSummary(board) : null;
  const pending = pendingItems(data?.totals.pending_approvals);

  const exportCsv = async () => {
    setExporting(true);
    try {
      await analyticsApi.exportCsv({ scope: "campaigns", ...range });
      toast.success("Report downloaded.");
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't download the report."));
    } finally {
      setExporting(false);
    }
  };

  const t = data?.totals;

  return (
    <div className="container max-w-7xl py-10 text-[#1C1934] dark:text-[#ECEBF4]">
      {/* Masthead: what is on air, and the actions an admin takes most. */}
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <h1 className="font-display text-[2.5rem] font-semibold leading-[1.05] tracking-[-0.02em]">Advertising</h1>
          <p className="mt-2 text-[0.95rem] leading-relaxed text-[#5C5878] dark:text-[#A9A6BD]">
            {summary ? (
              <>
                On air in <strong className="font-semibold text-[#1C1934] dark:text-white">{summary.onAir} of {summary.total}</strong> slots
                {summary.booked ? `, ${summary.booked} booked` : ""}
                {summary.paused ? `, ${summary.paused} paused` : ""}, {summary.open} open to sell.
              </>
            ) : (
              "Sponsorship banners on the Ofijan website and Android app."
            )}
            {data && pending.length === 0 ? " Nothing is waiting for your approval." : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={exportCsv} disabled={exporting || loading}>
            {exporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
            Download report
          </Button>
          <Button asChild className="bg-[#594FB6] text-white hover:bg-[#4A41A0]">
            <Link href="/admin/ads/campaigns/create">
              <Plus className="mr-2 h-4 w-4" />
              New campaign
            </Link>
          </Button>
        </div>
      </header>

      {pending.length > 0 && (
        <nav
          aria-label="Waiting for your approval"
          className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-md border border-[#EBCB94] border-l-[5px] border-l-[#C27A12] bg-[#FDF6EA] px-4 py-3 text-sm dark:border-[#5A4318] dark:border-l-[#C27A12] dark:bg-[#2A2214]"
        >
          <span className="font-medium text-[#7A4A06] dark:text-[#F0C982]">Waiting for you</span>
          {pending.map((p) => (
            <Link
              key={p.href}
              href={p.href}
              className="rounded-sm text-[#5E3A05] underline decoration-[#C27A12]/50 underline-offset-4 hover:decoration-[#C27A12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C27A12] dark:text-[#F6DDB0]"
            >
              <span className="font-display font-semibold tabular-nums">{formatNumber(p.count)}</span> {p.label}
            </Link>
          ))}
        </nav>
      )}

      {/* The placement board: every slot at its real shape. */}
      <section aria-labelledby="board-heading" className="mt-12">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="board-heading" className="font-display text-xl font-semibold tracking-[-0.01em]">
              Placements
            </h2>
            <p className="mt-0.5 text-sm text-[#5C5878] dark:text-[#A9A6BD]">
              Each slot is drawn at its real shape. Select a slot to open its campaign.
            </p>
          </div>
          <BoardLegend />
        </div>
        {inventoryError ? (
          <ErrorState message={inventoryError} onRetry={loadInventory} />
        ) : board ? (
          <PlacementBoard groups={board} />
        ) : (
          <LoadingState label="Loading placements…" />
        )}
        {summary && summary.open > 0 && (
          <p className="mt-6 text-sm text-[#5C5878] dark:text-[#A9A6BD]">
            Have a sponsor for an open slot?{" "}
            <Link href="/admin/ads/campaigns/create" className="font-medium text-[#594FB6] underline underline-offset-4 dark:text-[#B3ACF0]">
              Start a campaign
            </Link>{" "}
            or{" "}
            <Link href="/admin/ads/create" className="font-medium text-[#594FB6] underline underline-offset-4 dark:text-[#B3ACF0]">
              put up a simple ad
            </Link>
            .
          </p>
        )}
      </section>

      {/* Delivery over the chosen period. */}
      <section aria-labelledby="delivery-heading" className="mt-14 border-t border-[#DEDCE8] pt-8 dark:border-[#2E2A44]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 id="delivery-heading" className="font-display text-xl font-semibold tracking-[-0.01em]">
              Delivery
            </h2>
            <p className="mt-0.5 text-sm text-[#5C5878] dark:text-[#A9A6BD]">
              A banner counts as seen once half of it stays on screen for a second.
            </p>
          </div>
          <DateRangeFilter value={range} onChange={setRange} />
        </div>

        {loading && !data ? (
          <div className="mt-6">
            <LoadingState label="Loading delivery…" />
          </div>
        ) : loadError ? (
          <div className="mt-6">
            <ErrorState message={loadError} onRetry={load} />
          </div>
        ) : data && t ? (
          <>
            <dl className="mt-6 grid grid-cols-2 gap-y-5 sm:grid-cols-3 lg:grid-cols-5 lg:divide-x lg:divide-[#DEDCE8] dark:lg:divide-[#2E2A44]">
              <Figure label="Impressions" value={formatNumber(t.impressions)} />
              <Figure label="Clicks" value={formatNumber(t.clicks)} />
              <Figure label="CTR" value={formatPercent(t.ctr)} />
              <Figure label="Served" value={formatNumber(t.served)} muted />
              <Figure label="Dismissed" value={formatNumber(t.dismissals)} muted />
            </dl>

            {data.by_channel.length > 0 && <ChannelSplit rows={data.by_channel} />}

            <div className="mt-8">
              <DailyChart data={data.daily} showServed colors={CHART_COLORS} height={280} />
            </div>

            <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              <div>
                <h3 className="font-display text-base font-semibold">Ending this week</h3>
                {data.ending_soon.length === 0 ? (
                  <p className="mt-3 text-sm text-[#5C5878] dark:text-[#A9A6BD]">No campaign ends in the next 7 days.</p>
                ) : (
                  <ol className="mt-3 divide-y divide-[#E6E4EE] dark:divide-[#2E2A44]">
                    {data.ending_soon.map((c) => (
                      <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                        <div className="min-w-0">
                          <Link href={`/admin/ads/campaigns/${c.id}`} className="block truncate text-sm font-medium hover:underline">
                            {c.campaign_name}
                          </Link>
                          <p className="truncate text-xs text-[#7A7694] dark:text-[#8F8BAA]">{c.advertiser?.company_name ?? "No advertiser"}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-3">
                          <time className="text-xs tabular-nums text-[#5C5878] dark:text-[#A9A6BD]" dateTime={c.end_at ?? undefined}>
                            {formatDate(c.end_at, "EEE d MMM")}
                          </time>
                          {c.campaign_status && <StatusBadge status={c.campaign_status} />}
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>

              <div>
                <h3 className="font-display text-base font-semibold">Advertisers in this period</h3>
                {data.by_advertiser.length === 0 ? (
                  <p className="mt-3 text-sm text-[#5C5878] dark:text-[#A9A6BD]">No advertiser had an impression in this period.</p>
                ) : (
                  <table className="mt-3 w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#DEDCE8] text-left text-xs text-[#7A7694] dark:border-[#2E2A44] dark:text-[#8F8BAA]">
                        <th className="py-2 pr-3 font-medium">Advertiser</th>
                        <th className="py-2 pr-3 text-right font-medium">Impressions</th>
                        <th className="py-2 pr-3 text-right font-medium">Clicks</th>
                        <th className="py-2 text-right font-medium">CTR</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6E4EE] dark:divide-[#2E2A44]">
                      {data.by_advertiser.map((a) => (
                        <tr key={a.advertiser_id}>
                          <td className="max-w-0 truncate py-2.5 pr-3">
                            <Link href={`/admin/ads/advertisers/${a.advertiser_id}`} className="font-medium hover:underline">
                              {a.company_name}
                            </Link>
                          </td>
                          <td className="py-2.5 pr-3 text-right tabular-nums">{formatNumber(a.impressions)}</td>
                          <td className="py-2.5 pr-3 text-right tabular-nums">{formatNumber(a.clicks)}</td>
                          <td className="py-2.5 text-right tabular-nums">{formatPercent(a.ctr)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            {data.legacy?.impressions ? (
              <p className="mt-8 text-xs text-[#7A7694] dark:text-[#8F8BAA]">
                Simple ads (made before campaigns) had {formatNumber(data.legacy.impressions)} impressions in this period, not included above.
              </p>
            ) : null}
          </>
        ) : null}
      </section>
    </div>
  );
}

function Figure({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="lg:px-6 lg:first:pl-0">
      <dt className="text-sm text-[#5C5878] dark:text-[#A9A6BD]">{label}</dt>
      <dd
        className={
          muted
            ? "mt-1 font-display text-2xl font-medium tabular-nums text-[#5C5878] dark:text-[#A9A6BD]"
            : "mt-1 font-display text-[2rem] font-semibold leading-none tabular-nums tracking-[-0.02em]"
        }
      >
        {value}
      </dd>
    </div>
  );
}

function ChannelSplit({ rows }: { rows: DashboardData["by_channel"] }) {
  const total = rows.reduce((n, r) => n + (Number(r.impressions) || 0), 0);
  if (total <= 0) return null;
  const tones = ["#594FB6", "#9B94DA", "#C8C5DB"];
  return (
    <div className="mt-6">
      <div className="flex h-2 overflow-hidden rounded-full bg-[#ECEAF3] dark:bg-[#2A2740]" role="img" aria-label="Impressions by channel">
        {rows.map((r, i) => (
          <span key={String(r.channel)} style={{ width: `${((Number(r.impressions) || 0) / total) * 100}%`, background: tones[i % tones.length] }} />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-5 text-xs text-[#5C5878] dark:text-[#A9A6BD]">
        {rows.map((r, i) => (
          <li key={String(r.channel)} className="flex items-center gap-1.5">
            <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: tones[i % tones.length] }} />
            {humanize(String(r.channel))}: <span className="tabular-nums">{formatNumber(r.impressions)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
