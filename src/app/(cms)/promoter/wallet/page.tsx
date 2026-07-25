"use client";

import React, { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Pagination } from "@/components/ui/pagination";
import { toast } from "sonner";
import {
  Wallet, DollarSign, TrendingUp, Send, Gift, ArrowUpRight, ArrowDownRight,
  RefreshCw, Plus, Clock, CheckCircle2, XCircle, Loader2, AlertTriangle,
  Copy, ExternalLink, Banknote, Calendar,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { fetchApi } from "@/lib/api";

// ─── Types ──────────────────────────────────────────────

interface WalletData {
  balance: { pending: number; approved: number; paid: number };
  lifetime_earned: number;
  lifetime_withdrawn: number;
}

interface Transaction {
  id: string;
  type: "commission" | "withdrawal" | "adjustment";
  amount: number;
  balance_before: number;
  balance_after: number;
  description: string | null;
  reference_type: string | null;
  created_at: string;
}

interface WithdrawalRequest {
  amount: number;
  payment_method: string;
  account_details: Record<string, string>;
  notes: string;
}

// ─── Helpers ────────────────────────────────────────────

const fmtCurr = (v: number) => new Intl.NumberFormat("en-ET", { style: "currency", currency: "ETB", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(v);

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-100",
  approved: "bg-blue-50 text-blue-700 border-blue-100",
  paid: "bg-emerald-50 text-emerald-700 border-emerald-100",
  completed: "bg-emerald-50 text-emerald-700 border-emerald-100",
  rejected: "bg-red-50 text-red-700 border-red-100",
};

const TYPE_STYLES: Record<string, string> = {
  commission: "text-emerald-600 bg-emerald-50",
  withdrawal: "text-red-600 bg-red-50",
  adjustment: "text-blue-600 bg-blue-50",
};

const TRANSACTION_ICONS: Record<string, any> = {
  commission: TrendingUp,
  withdrawal: Send,
  adjustment: Plus,
};

const PAYMENT_METHODS = [
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "mobile_money", label: "Mobile Money" },
  { value: "paypal", label: "PayPal" },
];

// ─── Page ──────────────────────────────────────────────

export default function PromoterWalletPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [showWithdrawDialog, setShowWithdrawDialog] = useState(false);

  // Fetch wallet data
  const { data: wallet, isLoading: walletLoading } = useQuery<WalletData>({
    queryKey: ["promoter", "wallet"],
    queryFn: () => fetchApi<WalletData>("/promoter/wallet"),
    staleTime: 30 * 1000,
  });

  // Fetch transactions
  const { data: txData, isLoading: txLoading } = useQuery({
    queryKey: ["promoter", "wallet", "transactions", page],
    queryFn: () => fetchApi<any>(`/promoter/wallet/transactions?page=${page}&per_page=15`),
    staleTime: 30 * 1000,
  });

  const transactions: Transaction[] = txData?.data || [];
  const meta = txData?.meta;

  // Refresh
  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: ["promoter", "wallet"] });
    toast.success("Wallet refreshed");
  };

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Wallet className="h-6 w-6 text-[#594fb6]" />
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">My Wallet</h1>
          </div>
          <p className="text-slate-500 font-medium text-sm mt-0.5">View your balance, transaction history, and request withdrawals</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleRefresh} className="border-slate-200 h-9 px-4 rounded-lg font-semibold">
            <RefreshCw className="h-4 w-4 mr-2" /> Refresh
          </Button>
          <Button size="sm" onClick={() => setShowWithdrawDialog(true)}
            className="bg-[#594fb6] hover:bg-[#4a41a0] h-9 px-4 rounded-lg font-bold text-white border-none">
            <Send className="h-4 w-4 mr-2" /> Request Withdrawal
          </Button>
        </div>
      </div>

      {/* Balance Cards */}
      {walletLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <Card key={i}><CardContent className="p-5"><Skeleton className="h-3 w-20 mb-3" /><Skeleton className="h-8 w-16" /></CardContent></Card>)}
        </div>
      ) : wallet ? (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="bg-gradient-to-br from-[#594fb6]/5 to-transparent border-[#594fb6]/10">
              <CardContent className="p-5">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Available Balance</p>
                <p className="text-3xl font-extrabold text-[#594fb6] mt-1">{fmtCurr(wallet.balance.approved)}</p>
                <p className="text-xs text-slate-400 mt-1">Ready to withdraw</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Pending</p>
                <p className="text-2xl font-extrabold text-amber-600 mt-1">{fmtCurr(wallet.balance.pending)}</p>
                <p className="text-xs text-slate-400 mt-1">Awaiting approval</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Paid</p>
                <p className="text-2xl font-extrabold text-emerald-600 mt-1">{fmtCurr(wallet.balance.paid)}</p>
                <p className="text-xs text-slate-400 mt-1">Lifetime paid out</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Lifetime Earned</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">{fmtCurr(wallet.lifetime_earned)}</p>
                <p className="text-xs text-slate-400 mt-1">Total all-time earnings</p>
              </CardContent>
            </Card>
          </div>

          {/* Quick Actions */}
          <div className="flex gap-3 flex-wrap">
            <Button variant="outline" size="sm" onClick={() => setShowWithdrawDialog(true)}
              className="border-slate-200 rounded-lg h-9 font-semibold" disabled={wallet.balance.approved <= 0}>
              <Send className="h-4 w-4 mr-2" /> Withdraw {fmtCurr(wallet.balance.approved)}
            </Button>
          </div>
        </>
      ) : null}

      {/* Transaction History */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-bold">
            <Calendar className="h-5 w-5 text-[#594fb6]" /> Transaction History
          </CardTitle>
          <CardDescription>All wallet transactions — commissions, withdrawals, and adjustments</CardDescription>
        </CardHeader>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-slate-50/50">
              <TableRow className="hover:bg-transparent border-b-slate-100">
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Date</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Type</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Description</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4 text-right">Amount</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4 text-right">Balance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {txLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>{Array.from({ length: 5 }).map((_, j) => <TableCell key={j} className="py-3 px-4"><Skeleton className="h-5 w-full" /></TableCell>)}</TableRow>
                ))
              ) : !transactions.length ? (
                <TableRow><TableCell colSpan={5} className="h-48 text-center">
                  <div className="flex flex-col items-center gap-2">
                    <Wallet className="h-6 w-6 text-slate-300" />
                    <p className="text-slate-500 text-sm">No transactions yet</p>
                  </div>
                </TableCell></TableRow>
              ) : (
                transactions.map((tx) => {
                  const Icon = TRANSACTION_ICONS[tx.type] || DollarSign;
                  const isCredit = tx.type === "commission" || tx.type === "adjustment";
                  return (
                    <TableRow key={tx.id} className="hover:bg-slate-50/50 transition-colors">
                      <TableCell className="py-3 px-4 text-xs text-slate-500">
                        {new Date(tx.created_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="py-3 px-4">
                        <div className={cn("p-1.5 rounded-lg w-fit", TYPE_STYLES[tx.type] || "bg-slate-50")}>
                          <Icon className="h-3.5 w-3.5" />
                        </div>
                      </TableCell>
                      <TableCell className="py-3 px-4 text-xs text-slate-600 max-w-[250px] truncate">
                        {tx.description || tx.type}
                      </TableCell>
                      <TableCell className={cn("py-3 px-4 text-right font-bold text-sm", isCredit ? "text-emerald-600" : "text-red-600")}>
                        {isCredit ? "+" : "-"}{fmtCurr(Math.abs(tx.amount))}
                      </TableCell>
                      <TableCell className="py-3 px-4 text-right font-medium text-sm text-slate-700">
                        {fmtCurr(tx.balance_after)}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
        {meta && meta.last_page > 1 && (
          <div className="p-4 border-t border-slate-100">
            <Pagination currentPage={page} totalPages={meta.last_page} totalItems={meta.total} pageSize={meta.per_page} onPageChange={setPage} className="justify-center sm:justify-between" />
          </div>
        )}
      </Card>

      {/* Withdrawal Dialog */}
      <WithdrawalDialog
        open={showWithdrawDialog}
        onClose={() => setShowWithdrawDialog(false)}
        maxAmount={wallet?.balance.approved || 0}
        onSuccess={() => {
          setShowWithdrawDialog(false);
          queryClient.invalidateQueries({ queryKey: ["promoter", "wallet"] });
        }}
      />
    </div>
  );
}

// ─── Withdrawal Dialog ─────────────────────────────────

function WithdrawalDialog({
  open, onClose, maxAmount, onSuccess,
}: {
  open: boolean; onClose: () => void; maxAmount: number;
  onSuccess: () => void;
}) {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("mobile_money");
  const [accountName, setAccountName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [bank, setBank] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const numAmount = parseFloat(amount) || 0;
  const isValid = numAmount >= 100 && numAmount <= maxAmount && accountName && accountNumber;

  const handleSubmit = async () => {
    if (!isValid) return;
    setSubmitting(true);
    try {
      const accountDetails: Record<string, string> = { account_name: accountName, account_number: accountNumber };
      if (method === "bank_transfer") accountDetails.bank = bank;

      const res = await fetch("/api/v1/promoter/withdrawals/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: numAmount, payment_method: method, account_details: accountDetails, notes }),
      });
      const result = await res.json();
      if (result.success) {
        toast.success("Withdrawal request submitted!");
        onSuccess();
      } else {
        toast.error(result.message || "Failed to submit withdrawal");
      }
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={() => onClose()}>
      <DialogContent className="sm:max-w-[480px] rounded-2xl border-none shadow-2xl">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-full bg-[#594fb6]/10">
              <Send className="h-5 w-5 text-[#594fb6]" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold">Request Withdrawal</DialogTitle>
              <DialogDescription>Withdraw your approved balance</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4">
          {/* Available Balance */}
          <div className="bg-slate-50 rounded-xl p-3 flex justify-between items-center">
            <span className="text-sm text-slate-600">Available Balance</span>
            <span className="font-bold text-lg text-[#594fb6]">{new Intl.NumberFormat("en-ET", { style: "currency", currency: "ETB", minimumFractionDigits: 0 }).format(maxAmount)}</span>
          </div>

          {/* Amount */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-slate-700">Amount <span className="text-red-500">*</span></Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">ETB</span>
              <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)}
                className="pl-12 h-11 rounded-lg border-slate-200" placeholder="0.00" min="100" max={maxAmount} />
            </div>
            {numAmount > maxAmount && <p className="text-xs text-red-500">Amount exceeds available balance</p>}
            {numAmount > 0 && numAmount < 100 && <p className="text-xs text-amber-500">Minimum withdrawal is ETB 100</p>}
          </div>

          {/* Payment Method */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-slate-700">Payment Method <span className="text-red-500">*</span></Label>
            <Select value={method} onValueChange={setMethod}>
              <SelectTrigger className="h-11 rounded-lg border-slate-200"><SelectValue /></SelectTrigger>
              <SelectContent>
                {PAYMENT_METHODS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Account Details */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-slate-700">Account Name <span className="text-red-500">*</span></Label>
            <Input value={accountName} onChange={(e) => setAccountName(e.target.value)}
              className="h-11 rounded-lg border-slate-200" placeholder="Full name on account" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-slate-700">Account Number <span className="text-red-500">*</span></Label>
            <Input value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)}
              className="h-11 rounded-lg border-slate-200" placeholder={method === "bank_transfer" ? "Account number" : "Mobile money number"} />
          </div>
          {method === "bank_transfer" && (
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Bank Name</Label>
              <Input value={bank} onChange={(e) => setBank(e.target.value)}
                className="h-11 rounded-lg border-slate-200" placeholder="e.g. Commercial Bank of Ethiopia" />
            </div>
          )}

          {/* Notes */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-slate-700">Notes (Optional)</Label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-200 p-3 text-sm min-h-[60px] resize-none focus:outline-none focus:ring-1 focus:ring-[#594fb6]/30" placeholder="Any notes..." />
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose} className="rounded-lg h-11 px-6 font-bold text-slate-400">Cancel</Button>
          <Button onClick={handleSubmit} disabled={!isValid || submitting}
            className="bg-[#594fb6] hover:bg-[#4a41a0] text-white rounded-lg h-11 px-6 font-bold border-none">
            {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Send className="h-4 w-4 mr-2" />}
            Submit Request
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
