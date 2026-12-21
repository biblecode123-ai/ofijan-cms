"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Award, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  EmptyState,
  ErrorState,
  ListPagination,
  LoadingState,
  NativeSelect,
  PageHeader,
  StatusBadge,
} from "@/components/ads/ads-ui";
import { describeLoadError } from "@/lib/admin-load-error";
import { formatDate, humanize } from "@/lib/ads-system/format";
import {
  TITLE_SPONSOR_STATUSES,
  titleSponsorsApi,
  type TitleSponsorSettings,
  type TitleSponsorStatus,
  type TitleSponsorship,
} from "@/lib/ads-system/title-sponsor";
import type { Paginated } from "@/lib/ads-system/types";

/** Every title sponsorship, past and future, with the one showing today on top. */
export default function TitleSponsorListPage() {
  const [status, setStatus] = useState<TitleSponsorStatus | "">("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Paginated<TitleSponsorship> | null>(null);
  const [settings, setSettings] = useState<TitleSponsorSettings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setResult(await titleSponsorsApi.list({ status, search: query, page }));
    } catch (err) {
      setError(describeLoadError(err, "title sponsors"));
    } finally {
      setLoading(false);
    }
  }, [status, query, page]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    titleSponsorsApi.settings().then(setSettings).catch(() => setSettings(null));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      setQuery(search);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Title sponsor"
        description="One exclusive sponsor at a time, shown as “Official Title Sponsor” on the main landing pages."
        actions={
          <Button asChild>
            <Link href="/admin/ads/title-sponsor/create">
              <Plus className="mr-2 h-4 w-4" />
              New title sponsor
            </Link>
          </Button>
        }
      />

      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 pt-6">
          <Award className="h-5 w-5 text-[#594FB6]" aria-hidden="true" />
          {settings?.current ? (
            <p className="text-sm">
              Showing on the website today:{" "}
              <Link href={`/admin/ads/title-sponsor/${settings.current.id}`} className="font-medium text-primary hover:underline">
                {settings.current.sponsor_name}
              </Link>
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">No title sponsor is showing on the website today.</p>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <label className="sr-only" htmlFor="ts-status">
          Status
        </label>
        <NativeSelect
          id="ts-status"
          className="w-44"
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value as TitleSponsorStatus | "");
          }}
        >
          <option value="">All statuses</option>
          {TITLE_SPONSOR_STATUSES.map((s) => (
            <option key={s} value={s}>
              {humanize(s)}
            </option>
          ))}
        </NativeSelect>
        <label className="sr-only" htmlFor="ts-search">
          Search
        </label>
        <Input
          id="ts-search"
          className="w-64"
          placeholder="Search by sponsor name"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading && !result ? (
        <LoadingState label="Loading title sponsors…" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !result || result.data.length === 0 ? (
        <EmptyState
          title={status || query ? "No title sponsors match" : "No title sponsors yet"}
          description={status || query ? "Try another status or search." : "Create one to give a sponsor the Official Title Sponsor spot."}
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Sponsor</TableHead>
                  <TableHead>Advertiser</TableHead>
                  <TableHead>Dates</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last published</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.data.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>
                      <Link href={`/admin/ads/title-sponsor/${s.id}`} className="flex items-center gap-3 font-medium hover:text-primary">
                        {s.logo_url && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={s.logo_url} alt="" className="h-8 w-16 rounded border bg-white object-contain p-0.5" />
                        )}
                        {s.sponsor_name}
                      </Link>
                    </TableCell>
                    <TableCell>{s.advertiser?.company_name ?? "—"}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {formatDate(s.start_date)} – {formatDate(s.end_date)}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        <StatusBadge status={s.status} />
                        {s.has_unpublished_changes && <StatusBadge status="pending" label="Unpublished changes" />}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                      {s.published_at ? formatDate(s.published_at) : "Never"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {result && result.pagination.total_pages > 1 && <ListPagination pagination={result.pagination} onPageChange={setPage} />}
    </div>
  );
}
