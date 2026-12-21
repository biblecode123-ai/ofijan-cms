"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowDown, ArrowUp, ArrowUpDown, Loader2, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { advertisersApi, campaignsApi } from "@/lib/ads-system/api";
import { describeLoadError } from "@/lib/admin-load-error";
import { formatDate, formatNumber, formatPercent, humanize } from "@/lib/ads-system/format";
import {
  CAMPAIGN_STATUSES,
  type Advertiser,
  type Campaign,
  type CampaignSort,
  type CampaignStatus,
  type Channel,
  type Pagination,
} from "@/lib/ads-system/types";
import {
  EmptyState,
  ErrorState,
  ListPagination,
  LoadingState,
  NativeSelect,
  PageHeader,
  StatusBadge,
} from "@/components/ads/ads-ui";

const PER_PAGE = 20;

export default function CampaignsPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading campaigns…" />}>
      <CampaignsList />
    </Suspense>
  );
}

function SortHeader({
  label,
  column,
  sort,
  direction,
  onSort,
  className,
}: {
  label: string;
  column: CampaignSort;
  sort: CampaignSort;
  direction: "asc" | "desc";
  onSort: (column: CampaignSort) => void;
  className?: string;
}) {
  const active = sort === column;
  const Icon = !active ? ArrowUpDown : direction === "asc" ? ArrowUp : ArrowDown;
  return (
    <TableHead className={className} aria-sort={active ? (direction === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" className="inline-flex items-center gap-1 hover:text-slate-900" onClick={() => onSort(column)}>
        {label}
        <Icon className="h-3.5 w-3.5" />
      </button>
    </TableHead>
  );
}

function CampaignsList() {
  const params = useSearchParams();
  const [rows, setRows] = useState<Campaign[]>([]);
  const [advertisers, setAdvertisers] = useState<Advertiser[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ current_page: 1, per_page: PER_PAGE, total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<CampaignStatus | "">((params?.get("status") as CampaignStatus) || "");
  const [advertiserId, setAdvertiserId] = useState(params?.get("advertiser_id") || "");
  const [channel, setChannel] = useState<Channel | "">("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState<CampaignSort>("created_at");
  const [direction, setDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);

  useEffect(() => {
    advertisersApi.options().then(setAdvertisers).catch(() => setAdvertisers([]));
  }, []);

  useEffect(() => {
    if (searchInput === search) return;
    const t = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput, search]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await campaignsApi.list({
        search,
        status,
        advertiser_id: advertiserId ? Number(advertiserId) : "",
        channel,
        from,
        to,
        sort,
        direction,
        page,
        per_page: PER_PAGE,
      });
      setRows(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setLoadError(describeLoadError(err, "campaign"));
    } finally {
      setLoading(false);
    }
  }, [search, status, advertiserId, channel, from, to, sort, direction, page]);

  useEffect(() => {
    load();
  }, [load]);

  const onSort = (column: CampaignSort) => {
    if (column === sort) setDirection((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSort(column);
      setDirection(column === "campaign_name" ? "asc" : "desc");
    }
    setPage(1);
  };

  const filtered = !!(search || status || advertiserId || channel || from || to);

  return (
    <div className="container max-w-7xl space-y-6 py-8">
      <PageHeader
        title="Campaigns"
        description="Sponsorship campaigns, their approval and delivery."
        backHref="/admin/ads"
        backLabel="Ads dashboard"
        actions={
          <Button asChild>
            <Link href="/admin/ads/campaigns/create">
              <Plus className="mr-2 h-4 w-4" />
              New campaign
            </Link>
          </Button>
        }
      />

      <Card>
        <CardHeader className="flex flex-col flex-wrap gap-2 border-b md:flex-row md:items-center">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              aria-label="Search campaigns"
              placeholder="Search campaigns…"
              className="h-9 w-[220px] pl-9"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <NativeSelect
            aria-label="Status"
            className="h-9 w-[170px]"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as CampaignStatus | "");
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {CAMPAIGN_STATUSES.map((s) => (
              <option key={s} value={s}>
                {humanize(s)}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            aria-label="Advertiser"
            className="h-9 w-[190px]"
            value={advertiserId}
            onChange={(e) => {
              setAdvertiserId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All advertisers</option>
            {advertisers.map((a) => (
              <option key={a.id} value={a.id}>
                {a.company_name}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            aria-label="Channel"
            className="h-9 w-[140px]"
            value={channel}
            onChange={(e) => {
              setChannel(e.target.value as Channel | "");
              setPage(1);
            }}
          >
            <option value="">All channels</option>
            <option value="website">Website</option>
            <option value="android">Android</option>
          </NativeSelect>
          <div className="flex items-center gap-1">
            <Input
              aria-label="Running from"
              type="date"
              className="h-9 w-[145px]"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setPage(1);
              }}
            />
            <span className="text-xs text-muted-foreground">to</span>
            <Input
              aria-label="Running to"
              type="date"
              className="h-9 w-[145px]"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loadError ? (
            <ErrorState message={loadError} onRetry={load} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <SortHeader label="Campaign" column="campaign_name" sort={sort} direction={direction} onSort={onSort} className="pl-6" />
                  <TableHead>Advertiser</TableHead>
                  <SortHeader label="Start" column="start_at" sort={sort} direction={direction} onSort={onSort} />
                  <SortHeader label="End" column="end_at" sort={sort} direction={direction} onSort={onSort} />
                  <SortHeader label="Priority" column="priority" sort={sort} direction={direction} onSort={onSort} />
                  <TableHead>Channels</TableHead>
                  <TableHead className="text-right">Impressions</TableHead>
                  <TableHead className="text-right">CTR</TableHead>
                  <TableHead className="pr-6">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={9} className="h-40 text-center">
                      <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" aria-label="Loading" />
                    </TableCell>
                  </TableRow>
                ) : rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9}>
                      <EmptyState
                        title="No campaigns found"
                        description={filtered ? "Try clearing the filters." : "Create the first sponsorship campaign."}
                      />
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((c) => {
                    const channels = Array.from(new Set((c.placements ?? []).map((p) => p.channel)));
                    return (
                      <TableRow key={c.id}>
                        <TableCell className="pl-6">
                          <Link href={`/admin/ads/campaigns/${c.id}`} className="font-medium hover:underline">
                            {c.campaign_name}
                          </Link>
                          {c.is_legacy && <p className="text-xs text-muted-foreground">From legacy ad #{c.legacy_ad_id}</p>}
                        </TableCell>
                        <TableCell>{c.advertiser?.company_name ?? "—"}</TableCell>
                        <TableCell className="text-sm">{formatDate(c.start_at)}</TableCell>
                        <TableCell className="text-sm">{formatDate(c.end_at)}</TableCell>
                        <TableCell>{c.priority}</TableCell>
                        <TableCell className="text-sm">{channels.map(humanize).join(", ") || "—"}</TableCell>
                        <TableCell className="text-right">{formatNumber(c.stats?.impressions)}</TableCell>
                        <TableCell className="text-right">{formatPercent(c.stats?.ctr)}</TableCell>
                        <TableCell className="pr-6">
                          <StatusBadge status={c.campaign_status} />
                          {c.effective_status && c.effective_status !== c.campaign_status && (
                            <p className="mt-0.5 text-xs text-muted-foreground">{humanize(c.effective_status)}</p>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          )}
          {!loadError && <ListPagination pagination={pagination} onPageChange={setPage} />}
        </CardContent>
      </Card>
    </div>
  );
}
