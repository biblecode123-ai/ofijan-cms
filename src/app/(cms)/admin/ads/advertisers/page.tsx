"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Archive, ArchiveRestore, Building2, Eye, Loader2, Pencil, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { advertisersApi } from "@/lib/ads-system/api";
import { describeLoadError } from "@/lib/admin-load-error";
import type { Advertiser, AdvertiserStatus, Pagination } from "@/lib/ads-system/types";
import {
  EmptyState,
  ErrorState,
  ListPagination,
  LoadingState,
  NativeSelect,
  PageHeader,
  StatusBadge,
  errorMessage,
} from "@/components/ads/ads-ui";

const PER_PAGE = 20;

export default function AdvertisersPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading advertisers…" />}>
      <AdvertisersList />
    </Suspense>
  );
}

function AdvertisersList() {
  const params = useSearchParams();
  const [rows, setRows] = useState<Advertiser[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ current_page: 1, per_page: PER_PAGE, total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<AdvertiserStatus | "">((params?.get("status") as AdvertiserStatus) || "");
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
      const res = await advertisersApi.list({ search, status, page, per_page: PER_PAGE });
      setRows(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setLoadError(describeLoadError(err, "advertiser"));
    } finally {
      setLoading(false);
    }
  }, [search, status, page]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleArchive = async (a: Advertiser) => {
    const archiving = a.status !== "archived";
    if (archiving && !window.confirm(`Archive ${a.company_name}? Archived advertisers can't get new agreements or campaigns.`)) return;
    setBusyId(a.id);
    try {
      if (archiving) await advertisersApi.archive(a.id);
      else await advertisersApi.restore(a.id);
      toast.success(archiving ? "Advertiser archived." : "Advertiser restored.");
      load();
    } catch (err) {
      toast.error(errorMessage(err, archiving ? "Couldn't archive the advertiser." : "Couldn't restore the advertiser."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="container max-w-7xl space-y-6 py-8">
      <PageHeader
        title="Advertisers"
        description="Companies that sponsor ads on Ofijan."
        backHref="/admin/ads"
        backLabel="Ads dashboard"
        actions={
          <Button asChild>
            <Link href="/admin/ads/advertisers/create">
              <Plus className="mr-2 h-4 w-4" />
              New advertiser
            </Link>
          </Button>
        }
      />

      <Card>
        <CardHeader className="flex flex-col gap-2 border-b md:flex-row md:items-center">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              aria-label="Search advertisers"
              placeholder="Search by company, contact or email…"
              className="h-9 w-[300px] pl-9"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <NativeSelect
            aria-label="Status"
            className="h-9 w-[160px]"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as AdvertiserStatus | "");
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="archived">Archived</option>
          </NativeSelect>
        </CardHeader>
        <CardContent className="p-0">
          {loadError ? (
            <ErrorState message={loadError} onRetry={load} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-6">Company</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Industry</TableHead>
                  <TableHead className="text-right">Agreements</TableHead>
                  <TableHead className="text-right">Campaigns</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="pr-6 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-40 text-center">
                      <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
                    </TableCell>
                  </TableRow>
                ) : rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7}>
                      <EmptyState
                        title="No advertisers found"
                        description={search || status ? "Try clearing the filters." : "Add the first advertiser to start selling sponsorships."}
                      />
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="pl-6">
                        <div className="flex items-center gap-3">
                          {a.logo_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={a.logo_url} alt="" className="h-9 w-9 rounded border object-contain" />
                          ) : (
                            <div className="flex h-9 w-9 items-center justify-center rounded border bg-slate-50">
                              <Building2 className="h-4 w-4 text-slate-400" />
                            </div>
                          )}
                          <div>
                            <Link href={`/admin/ads/advertisers/${a.id}`} className="font-medium hover:underline">
                              {a.company_name}
                            </Link>
                            {a.is_legacy && <p className="text-xs text-muted-foreground">From legacy ads</p>}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className="text-sm">{a.contact_person || "—"}</p>
                        <p className="text-xs text-muted-foreground">{a.email || a.phone || ""}</p>
                      </TableCell>
                      <TableCell>{a.industry || "—"}</TableCell>
                      <TableCell className="text-right">{a.agreements_count ?? 0}</TableCell>
                      <TableCell className="text-right">{a.campaigns_count ?? 0}</TableCell>
                      <TableCell>
                        <StatusBadge status={a.status} />
                      </TableCell>
                      <TableCell className="pr-6">
                        <div className="flex justify-end gap-1">
                          <Button asChild variant="ghost" size="icon" className="h-8 w-8" aria-label={`View ${a.company_name}`}>
                            <Link href={`/admin/ads/advertisers/${a.id}`}>
                              <Eye className="h-4 w-4" />
                            </Link>
                          </Button>
                          <Button asChild variant="ghost" size="icon" className="h-8 w-8" aria-label={`Edit ${a.company_name}`}>
                            <Link href={`/admin/ads/advertisers/${a.id}/edit`}>
                              <Pencil className="h-4 w-4" />
                            </Link>
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            disabled={busyId === a.id}
                            onClick={() => toggleArchive(a)}
                            aria-label={a.status === "archived" ? `Restore ${a.company_name}` : `Archive ${a.company_name}`}
                          >
                            {busyId === a.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : a.status === "archived" ? (
                              <ArchiveRestore className="h-4 w-4" />
                            ) : (
                              <Archive className="h-4 w-4" />
                            )}
                          </Button>
                        </div>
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
