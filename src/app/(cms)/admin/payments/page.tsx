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
  Banknote,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Pagination, PageSizeSelector } from "@/components/ui/pagination";
import {
  getAdminPayments,
  getPaymentReports,
  getAdminPaymentAccounts,
  updatePaymentAccount,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_COLORS,
  type StudentPayment,
  type PaymentStats,
  type PaymentAccount,
} from "@/lib/payment-api";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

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
  const [payments, setPayments] = useState<StudentPayment[]>([]);
  const [stats, setStats] = useState<PaymentStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefetching, setIsRefetching] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string | "accounts">("pending");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [accounts, setAccounts] = useState<PaymentAccount[]>([]);
  const [editingAccount, setEditingAccount] = useState<PaymentAccount | null>(null);
  const [editForm, setEditForm] = useState<Partial<PaymentAccount>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setIsRefetching(true);
    else if (payments.length === 0) setIsLoading(true);

    try {
      if (statusFilter === "accounts") {
        const accs = await getAdminPaymentAccounts();
        setAccounts(accs);
      } else {
        const [reqResult, reports] = await Promise.all([
          getAdminPayments({
            page: currentPage,
            status: statusFilter,
          }),
          getPaymentReports().catch(() => null),
        ]);

        const list = Array.isArray(reqResult)
          ? reqResult
          : reqResult?.data || [];
        const meta = (reqResult as any)?.meta?.pagination || reqResult || {};

        setPayments(list);
        setTotalItems(meta.total || list.length);
        setTotalPages(meta.total_pages || meta.last_page || Math.ceil((meta.total || list.length) / pageSize) || 1);
        if (reports) setStats(reports);
      }
    } catch (err: any) {
      console.error("[Payments] Fetch error:", err);
      toast.error(err.message || "Failed to load data");
    } finally {
      setIsLoading(false);
      setIsRefetching(false);
    }
  }, [currentPage, pageSize, statusFilter, payments.length]);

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

  const summary = stats?.summary;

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
            onClick={() => setStatusFilter("accounts")}
            className="border-slate-200 text-slate-600 bg-white h-9 px-4 rounded-lg font-semibold"
          >
            <Banknote className="h-4 w-4 mr-2" />
            Manage Accounts
          </Button>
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
        {summary ? (
          <>
            <Card className="bg-amber-50/50 border-amber-200">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-amber-100">
                  <Clock className="h-5 w-5 text-amber-600" />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-amber-600 uppercase tracking-widest">Pending</p>
                  <p className="text-2xl font-extrabold text-amber-900">{summary.pending_payments}</p>
                </div>
              </CardContent>
            </Card>
            <Card className="bg-emerald-50/50 border-emerald-200">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-emerald-100">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest">Approved</p>
                  <p className="text-2xl font-extrabold text-emerald-900">{summary.approved_payments}</p>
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
                  <p className="text-2xl font-extrabold text-red-900">{summary.rejected_payments}</p>
                </div>
              </CardContent>
            </Card>
            <Card className="bg-blue-50/50 border-blue-200">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-blue-100">
                  <Wallet className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-blue-600 uppercase tracking-widest">Revenue</p>
                  <p className="text-2xl font-extrabold text-blue-900">{formatCompactNumber(summary.total_revenue)}</p>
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
          {(["all", "pending", "approved", "rejected", "re_upload_requested", "accounts"] as const).map((status) => (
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
              {status === "all" ? "All" : status === "accounts" ? "Accounts" : PAYMENT_STATUS_LABELS[status]}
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
                {statusFilter === "accounts" ? (
                    <>
                        <th className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3.5 px-4 text-left">Name</th>
                        <th className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3.5 px-4 text-left">Account Number</th>
                        <th className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3.5 px-4 text-left">Bank</th>
                        <th className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3.5 px-4 text-right">Action</th>
                    </>
                ) : (
                    <>
                        <th className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3.5 px-4 text-left">ID</th>
                        <th className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3.5 px-4 text-left">Plan</th>
                        <th className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3.5 px-4 text-left">Amount</th>
                        <th className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3.5 px-4 text-left hidden md:table-cell">Method</th>
                        <th className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3.5 px-4 text-left">Status</th>
                        <th className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3.5 px-4 text-left hidden md:table-cell">Date</th>
                        <th className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3.5 px-4 text-right">Action</th>
                    </>
                )}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="border-b border-slate-50">
                    {Array.from({ length: statusFilter === "accounts" ? 4 : 7 }).map((_, j) => (
                      <td key={j} className="py-3 px-4">
                        <Skeleton className="h-5 w-full rounded" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : statusFilter === "accounts" ? (
                accounts.map((acc) => (
                    <tr key={acc.id} className="border-b border-slate-50 hover:bg-slate-50/50">
                        <td className="py-3 px-4 text-sm">{acc.name}</td>
                        <td className="py-3 px-4 text-sm font-mono">{acc.account_number}</td>
                        <td className="py-3 px-4 text-sm">{acc.bank_name}</td>
                        <td className="py-3 px-4 text-right">
                          <Button variant="ghost" size="sm" onClick={() => { setEditingAccount(acc); setEditForm(acc); }}>
                            Edit
                          </Button>
                        </td>
                    </tr>
                ))
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="h-48 text-center">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <Wallet className="h-10 w-10 text-slate-300" />
                      <p className="text-slate-900 font-bold text-sm">No payment requests found</p>
                      <p className="text-slate-400 text-xs">Try adjusting your filters or search query.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr
                    key={p.id}
                    className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors cursor-pointer"
                    onClick={() => router.push(`/admin/payments/${p.id}`)}
                  >
                    <td className="py-3 px-4">
                      <span className="text-xs font-mono font-bold text-slate-500">#{p.id}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-xs font-medium text-slate-700">{p.plan_name || "—"}</span>
                    </td>
                    <td className="py-3 px-4 font-extrabold text-sm text-slate-900">
                      {formatCurrency(p.amount)}
                    </td>
                    <td className="py-3 px-4 hidden md:table-cell text-xs text-slate-600">
                      {p.payment_method || "—"}
                    </td>
                    <td className="py-3 px-4">
                      <Badge
                        variant="outline"
                        className={cn(
                          "font-medium text-[10px] px-2 py-0.5",
                          PAYMENT_STATUS_COLORS[p.status]
                        )}
                      >
                        {PAYMENT_STATUS_LABELS[p.status]}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 hidden md:table-cell text-xs text-slate-500">
                      {p.submitted_at ? new Date(p.submitted_at).toLocaleDateString() : "—"}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0"
                        onClick={(e) => {
                          e.stopPropagation();
                          router.push(`/admin/payments/${p.id}`);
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
      <Dialog open={!!editingAccount} onOpenChange={() => setEditingAccount(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Payment Account</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label>Account Name</Label>
              <Input value={editForm.name || ""} onChange={(e) => setEditForm({...editForm, name: e.target.value})} />
            </div>
            <div className="space-y-2">
              <Label>Account Number</Label>
              <Input value={editForm.account_number || ""} onChange={(e) => setEditForm({...editForm, account_number: e.target.value})} />
            </div>
            <div className="space-y-2">
              <Label>Bank Name</Label>
              <Input value={editForm.bank_name || ""} onChange={(e) => setEditForm({...editForm, bank_name: e.target.value})} />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={async () => {
              if(!editingAccount) return;
              setIsSubmitting(true);
              try {
                await updatePaymentAccount(editingAccount.id, editForm);
                toast.success("Account updated");
                setEditingAccount(null);
                fetchData(true);
              } catch(e) {
                toast.error("Failed to update");
              } finally {
                setIsSubmitting(false);
              }
            }} disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
