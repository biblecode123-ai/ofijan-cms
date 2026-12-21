"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Loader2, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { advertisersApi, agreementsApi } from "@/lib/ads-system/api";
import { describeLoadError } from "@/lib/admin-load-error";
import { formatDate, formatMoney, humanize } from "@/lib/ads-system/format";
import {
  AGREEMENT_STATUSES,
  PAYMENT_STATUSES,
  type Advertiser,
  type Agreement,
  type AgreementStatus,
  type Pagination,
  type PaymentStatus,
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

export default function AgreementsPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading agreements…" />}>
      <AgreementsList />
    </Suspense>
  );
}

function AgreementsList() {
  const params = useSearchParams();
  const [rows, setRows] = useState<Agreement[]>([]);
  const [advertisers, setAdvertisers] = useState<Advertiser[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ current_page: 1, per_page: PER_PAGE, total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [agreementStatus, setAgreementStatus] = useState<AgreementStatus | "">(
    (params?.get("agreement_status") as AgreementStatus) || "",
  );
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | "">((params?.get("payment_status") as PaymentStatus) || "");
  const [advertiserId, setAdvertiserId] = useState<string>(params?.get("advertiser_id") || "");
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
      const res = await agreementsApi.list({
        search,
        agreement_status: agreementStatus,
        payment_status: paymentStatus,
        advertiser_id: advertiserId ? Number(advertiserId) : "",
        page,
        per_page: PER_PAGE,
      });
      setRows(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setLoadError(describeLoadError(err, "agreement"));
    } finally {
      setLoading(false);
    }
  }, [search, agreementStatus, paymentStatus, advertiserId, page]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="container max-w-7xl space-y-6 py-8">
      <PageHeader
        title="Agreements"
        description="Sponsorship contracts with advertisers, their payments and approval."
        backHref="/admin/ads"
        backLabel="Ads dashboard"
        actions={
          <Button asChild>
            <Link href="/admin/ads/agreements/create">
              <Plus className="mr-2 h-4 w-4" />
              New agreement
            </Link>
          </Button>
        }
      />

      <Card>
        <CardHeader className="flex flex-col flex-wrap gap-2 border-b md:flex-row md:items-center">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              aria-label="Search agreements"
              placeholder="Search by number or title…"
              className="h-9 w-[260px] pl-9"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <NativeSelect
            aria-label="Advertiser"
            className="h-9 w-[200px]"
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
            aria-label="Agreement status"
            className="h-9 w-[170px]"
            value={agreementStatus}
            onChange={(e) => {
              setAgreementStatus(e.target.value as AgreementStatus | "");
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {AGREEMENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {humanize(s)}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            aria-label="Payment status"
            className="h-9 w-[170px]"
            value={paymentStatus}
            onChange={(e) => {
              setPaymentStatus(e.target.value as PaymentStatus | "");
              setPage(1);
            }}
          >
            <option value="">All payments</option>
            {PAYMENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {humanize(s)}
              </option>
            ))}
          </NativeSelect>
        </CardHeader>
        <CardContent className="p-0">
          {loadError ? (
            <ErrorState message={loadError} onRetry={load} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-6">Agreement</TableHead>
                  <TableHead>Advertiser</TableHead>
                  <TableHead>Period</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="pr-6">Payment</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-40 text-center">
                      <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
                    </TableCell>
                  </TableRow>
                ) : rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <EmptyState title="No agreements found" description={search || agreementStatus || paymentStatus || advertiserId ? "Try clearing the filters." : undefined} />
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((g) => (
                    <TableRow key={g.id}>
                      <TableCell className="pl-6">
                        <Link href={`/admin/ads/agreements/${g.id}`} className="font-medium hover:underline">
                          {g.agreement_number}
                        </Link>
                        <p className="text-xs text-muted-foreground">{g.title}</p>
                      </TableCell>
                      <TableCell>
                        {g.advertiser ? (
                          <Link href={`/admin/ads/advertisers/${g.advertiser.id}`} className="hover:underline">
                            {g.advertiser.company_name}
                          </Link>
                        ) : (
                          "—"
                        )}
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
