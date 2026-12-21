"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Calendar,
  Edit,
  Eye,
  EyeOff,
  Layout,
  Loader2,
  MoreVertical,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { adApi, type Ad, type AdStatistics } from "@/lib/api";
import { describeLoadError } from "@/lib/admin-load-error";
import { safeRender } from "@/lib/utils/safe-render";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  EmptyState,
  ErrorState,
  ListPagination,
  NativeSelect,
  PageHeader,
  StatCard,
  StatusBadge,
  errorMessage,
} from "@/components/ads/ads-ui";
import type { Pagination } from "@/lib/ads-system/types";
import { formatDate } from "@/lib/ads-system/format";

const PER_PAGE = 10;

function legacyStatus(ad: Ad): string {
  const now = Date.now();
  if (!ad.is_active) return "inactive";
  const start = new Date(ad.start_date).getTime();
  const end = new Date(ad.expiration_date).getTime();
  if (!Number.isNaN(start) && now < start) return "scheduled";
  if (!Number.isNaN(end) && now > end) return "expired";
  return "active";
}

export default function LegacyAdsPage() {
  const router = useRouter();
  const [ads, setAds] = useState<Ad[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ current_page: 1, per_page: PER_PAGE, total: 0, total_pages: 1 });
  const [stats, setStats] = useState<AdStatistics | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [placement, setPlacement] = useState("");
  const [adType, setAdType] = useState("");
  const [status, setStatus] = useState<"" | "active" | "inactive" | "expired">("");
  const [page, setPage] = useState(1);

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
      const res = await adApi.list({ page, per_page: PER_PAGE, search, placement, ad_type: adType, status });
      setAds(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setLoadError(describeLoadError(err, "legacy ads"));
    } finally {
      setLoading(false);
    }
  }, [page, search, placement, adType, status]);

  const loadStats = useCallback(async () => {
    try {
      setStats(await adApi.getStatistics());
    } catch {
      setStats(null);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const refresh = () => {
    load();
    loadStats();
  };

  const handleToggle = async (ad: Ad) => {
    setBusyId(ad.id);
    try {
      await adApi.toggleActive(ad.id);
      toast.success(ad.is_active ? "Ad deactivated." : "Ad activated.");
      refresh();
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't change the ad status."));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (ad: Ad) => {
    if (!window.confirm(`Delete "${ad.title}"? This can't be undone.`)) return;
    setBusyId(ad.id);
    try {
      await adApi.delete(ad.id);
      toast.success("Ad deleted.");
      refresh();
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't delete the ad."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="container max-w-7xl space-y-6 py-8">
      <PageHeader
        title="Legacy ads"
        description="Ads created before sponsorship campaigns. They keep running alongside campaigns."
        backHref="/admin/ads"
        backLabel="Ads dashboard"
        actions={
          <Button onClick={() => router.push("/admin/ads/legacy/create")}>
            <Plus className="mr-2 h-4 w-4" />
            Create legacy ad
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Total ads" value={stats?.total_ads ?? "—"} />
        <StatCard label="Active" value={stats?.active_ads ?? "—"} />
        <StatCard label="Expired" value={stats?.expired_ads ?? "—"} />
        <StatCard label="Placements used" value={stats?.ads_by_placement?.length ?? "—"} />
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 border-b md:flex-row md:items-center md:justify-between">
          <CardTitle className="text-lg">Ads</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                aria-label="Search ads"
                placeholder="Search ads…"
                className="h-9 w-[220px] pl-9"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>
            <NativeSelect
              aria-label="Placement"
              className="h-9 w-[150px]"
              value={placement}
              onChange={(e) => {
                setPlacement(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All placements</option>
              <option value="header">Header</option>
              <option value="sidebar">Sidebar</option>
              <option value="footer">Footer</option>
              <option value="content">Content</option>
            </NativeSelect>
            <NativeSelect
              aria-label="Ad type"
              className="h-9 w-[130px]"
              value={adType}
              onChange={(e) => {
                setAdType(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All types</option>
              <option value="banner">Banner</option>
              <option value="popup">Popup</option>
              <option value="video">Video</option>
              <option value="text">Text</option>
            </NativeSelect>
            <NativeSelect
              aria-label="Status"
              className="h-9 w-[130px]"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as typeof status);
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="expired">Expired</option>
            </NativeSelect>
            <Button variant="outline" size="icon" className="h-9 w-9" onClick={refresh} aria-label="Refresh">
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loadError ? (
            <ErrorState message={loadError} onRetry={load} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-6">Ad</TableHead>
                  <TableHead>Type & placement</TableHead>
                  <TableHead>Dates</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="pr-6 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-48 text-center">
                      <Loader2 className="mx-auto h-7 w-7 animate-spin text-primary" />
                    </TableCell>
                  </TableRow>
                ) : ads.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5}>
                      <EmptyState
                        title="No ads found"
                        description={search || placement || adType || status ? "Try clearing the filters." : undefined}
                      />
                    </TableCell>
                  </TableRow>
                ) : (
                  ads.map((ad) => (
                    <TableRow key={ad.id}>
                      <TableCell className="py-4 pl-6">
                        <p className="font-semibold">{safeRender(ad.title)}</p>
                        <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{safeRender(ad.description)}</p>
                      </TableCell>
                      <TableCell>
                        <p className="text-sm capitalize">{ad.ad_type}</p>
                        <p className="flex items-center text-xs capitalize text-muted-foreground">
                          <Layout className="mr-1.5 h-3.5 w-3.5" />
                          {ad.placement}
                        </p>
                      </TableCell>
                      <TableCell>
                        <p className="flex items-center text-xs">
                          <Calendar className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" />
                          {formatDate(ad.start_date)} – {formatDate(ad.expiration_date)}
                        </p>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={legacyStatus(ad)} />
                      </TableCell>
                      <TableCell className="pr-6 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8" disabled={busyId === ad.id} aria-label={`Actions for ${ad.title}`}>
                              {busyId === ad.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreVertical className="h-4 w-4" />}
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44">
                            <DropdownMenuLabel>Actions</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem asChild>
                              <Link href={`/admin/ads/legacy/edit/${ad.id}`}>
                                <Edit className="mr-2 h-4 w-4" />
                                Edit
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleToggle(ad)}>
                              {ad.is_active ? <EyeOff className="mr-2 h-4 w-4" /> : <Eye className="mr-2 h-4 w-4" />}
                              {ad.is_active ? "Deactivate" : "Activate"}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => handleDelete(ad)}>
                              <Trash2 className="mr-2 h-4 w-4" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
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
