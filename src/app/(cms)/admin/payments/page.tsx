"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import {
  Search,
  RefreshCw,
  Clock,
  CheckCircle2,
  XCircle,
  Eye,
  Wallet,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Pagination, PageSizeSelector } from "@/components/ui/pagination";
import {
  getAdminPaymentRequests,
  getAdminPaymentStats,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_COLORS,
  type PaymentRequest,
  type PaymentRequestStats,
  type PaymentRequestStatus,
} from "@/lib/payment-api";

const formatCurrency = (val: number | undefined | null): string =>
  new Intl.NumberFormat("en-ET", {
    style: "currency",
    currency: "ETB",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(val ?? 0);

const formatCompactNumber = (n: number | undefined | null): string => {
  if (n == null) return "0";
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return n.toLocaleString();
};

export default function AdminPaymentsPage() {
  const router = useRouter();
  const [requests, setRequests] = useState<PaymentRequest[]>([]);
  const [stats, setStats] = useState<PaymentRequestStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefetching, setIsRefetching] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<PaymentRequestStatus | "all">("pending");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setIsRefetching(true);
    else if (requests.length === 0) setIsLoading(true);

    try {
      const [reqResult, statsData] = await Promise.all([
        getAdminPaymentRequests({
          page: currentPage,
          per_page: pageSize,
          status: statusFilter,
          q: debouncedSearch || undefined,
          sort_by: "created_at",
          sort_order: "desc",
        }),
        getAdminPaymentStats(),
      ]);

      const list = Array.isArray(reqResult)
        ? reqResult
        : reqResult?.data || [];
      const meta = (reqResult as any)?.meta || reqResult || {};

      setRequests(list);
      setTotalItems(meta.total || list.length);
      setTotalPages(meta.last_page || Math.ceil((meta.total || list.length) / pageSize) || 1);
      setStats(statsData);
    } catch (err: any) {
      console.error("[Payments] Fetch error:", err);
      toast.error(err.message || "Failed to load payment requests");
    } finally {
      setIsLoading(false);
      setIsRefetching(false);
    }
  }, [currentPage, pageSize, statusFilter, debouncedSearch]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setCurrentPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleRefresh = () => fetchData(true);

  return (
    <div className="flex flex-col space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-1">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Payment Requests
          </h1>
          <p className="text-slate-500 font-medium text-sm mt-0.5">
            Review and manage manual premium subscription payments
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefetching}
            className="border-slate-200 text-slate-600 bg-white h-9 px-4 rounded-lg font-semibold"
          >
            <RefreshCw className={cn("h-4 w-4 mr-2", isRefetching && "animate-spin")} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {stats ? (
          <>
            <Card className="bg-amber-50/50 border-amber-200">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-amber-100">
                  <Clock className="h-5 w-5 text-amber-600" />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-amber-600 uppercase tracking-widest">Pending</p>
                  <p className="text-2xl font-extrabold text-amber-900">{stats.pending}</p>
                </div>
              </CardContent>
            </Card>
            <Card className="bg-emerald-50/50 border-emerald-200">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-emerald-100">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest">Approved Today</p>
                  <p className="text-2xl font-extrabold text-emerald-900">{stats.approved_today}</p>
                </div>
              </CardContent>
            </Card>
            <Card className="bg-red-50/50 border-red-200">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-red-100">
                  <XCircle className="h-5 w-5 text-red-600" />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-red-600 uppercase tracking-widest">Rejected</p>
                  <p className="text-2xl font-extrabold text-red-900">{stats.rejected}</p>
                </div>
              </CardContent>
            </Card>
            <Card className="bg-blue-50/50 border-blue-200">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-blue-100">
                  <Wallet className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-blue-600 uppercase tracking-widest">Revenue (Approved)</p>
                  <p className="text-2xl font-extrabold text-blue-900">{formatCompactNumber(stats.total_revenue)}</p>
                </div>
              </CardContent>
            </Card>
          </>
        ) : (
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="p-4">
              <Skeleton className="h-4 w-16 mb-2" />
              <Skeleton className="h-8 w-12" />
            </Card>
          ))
        )}
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-2 flex flex-col md:flex-row items-center gap-2">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search by student name, email, or transaction ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-10 border-transparent bg-slate-50 focus-visible:bg-white focus-visible:ring-[#594fb6]/30 rounded-lg text-sm"
          />
        </div>
        <div className="flex items-center gap-1 overflow-x-auto">
          {(["all", "pending", "approved", "rejected", "re_upload_requested"] as const).map((status) => (
            <button
              key={status}
              onClick={() => { setStatusFilter(status); setCurrentPage(1); }}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all border",
                statusFilter === status
                  ? "bg-[#594fb6] text-white border-[#594fb6]"
                  : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
              )}
            >
              {status === "all" ? "All" : PAYMENT_STATUS_LABELS[status]}
            </button>
          ))}
        </div>
        <PageSizeSelector value={pageSize} onChange={(v) => { setPageSize(v); setCurrentPage(1); }} />
      </div>

      {/* Table */}
      <Card className="border-slate-200 shadow-sm overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50/60">
              <tr className="border-b border-slate-100">
                <th className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3.5 px-4 text-left">ID</th>
                <th className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3.5 px-4 text-left">Student</th>
                <th className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3.5 px-4 text-left hidden md:table-cell">Plan</th>
                <th className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3.5 px-4 text-left">Amount</th>
                <th className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3.5 px-4 text-left hidden md:table-cell">Method</th>
                <th className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3.5 px-4 text-left">Status</th>
                <th className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3.5 px-4 text-left hidden md:table-cell">Date</th>
                <th className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="border-b border-slate-50">
                    {Array.from({ length: 8 }).map((_, j) => (
                      <td key={j} className="py-3 px-4">
                        <Skeleton className="h-5 w-full rounded" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan={8} className="h-48 text-center">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <Wallet className="h-10 w-10 text-slate-300" />
                      <p className="text-slate-900 font-bold text-sm">No payment requests found</p>
                      <p className="text-slate-400 text-xs">Try adjusting your filters or search query.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                requests.map((req) => (
                  <tr
                    key={req.id}
                    className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors cursor-pointer"
                    onClick={() => router.push(`/admin/payments/${req.id}`)}
                  >
                    <td className="py-3 px-4">
                      <span className="text-xs font-mono font-bold text-slate-500">#{req.id}</span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate max-w-[180px]">
                          {req.user?.name || "—"}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate max-w-[180px]">
                          {req.user?.email || ""}
                        </p>
                      </div>
                    </td>
                    <td className="py-3 px-4 hidden md:table-cell">
                      <span className="text-xs font-medium text-slate-700">
                        {req.subscriptionPlan?.name || "—"}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-extrabold text-sm text-slate-900">
                      {formatCurrency(req.amount)}
                    </td>
                    <td className="py-3 px-4 hidden md:table-cell text-xs text-slate-600">
                      {req.payment_method}
                    </td>
                    <td className="py-3 px-4">
                      <Badge
                        variant="outline"
                        className={cn(
                          "font-medium text-[10px] px-2 py-0.5",
                          PAYMENT_STATUS_COLORS[req.status]
                        )}
                      >
                        {PAYMENT_STATUS_LABELS[req.status]}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 hidden md:table-cell text-xs text-slate-500">
                      {new Date(req.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0"
                        onClick={(e) => {
                          e.stopPropagation();
                          router.push(`/admin/payments/${req.id}`);
                        }}
                      >
                        <Eye className="h-4 w-4 text-slate-400" />
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="p-4 border-t border-slate-100">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={totalItems}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              className="justify-center sm:justify-between"
            />
          </div>
        )}
      </Card>
    </div>
  );
}
