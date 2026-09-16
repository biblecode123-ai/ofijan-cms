"use client";

import React, { useEffect, useState, useCallback, useMemo, memo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Gift,
  Users,
  TrendingUp,
  RefreshCw,
  Search,
  MoreHorizontal,
  CheckCircle2,
  XCircle,
  Ban,
  Power,
  PowerOff,
  UserCheck,
  UserX,
  Trophy,
  DollarSign,
  Send,
  Eye,
  Copy,
  Check,
  Loader2,
  User as UserIcon,
  ArrowUpRight,
  ArrowDownRight,
  Crown,
  Clock,
  AlertTriangle,
  FileText,
  Activity,
  Wallet,
  BarChart3,
  ShieldAlert,
  Calendar,
  Mail,
  Phone,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { safeRender } from "@/lib/utils/safe-render";
import { Pagination, PageSizeSelector } from "@/components/ui/pagination";
import { fetchApi } from "@/lib/api";

// ============================================================================
// Types
// ============================================================================

interface Promoter {
  id: number;
  user?: {
    id: number;
    name: string;
    email: string;
    is_premium?: boolean;
    role?: string;
  };
  referral_code: string;
  status: "pending" | "active" | "suspended" | "rejected";
  total_earned: number;
  total_referrals: number;
  premium_referrals?: number;
  commission_balance?: {
    pending: number;
    approved: number;
    paid: number;
  };
  wallet_balance?: {
    pending: number;
    approved: number;
    paid: number;
    lifetime_paid: number;
  };
  payment_email?: string;
  payment_phone?: string;
  payment_method?: string;
  payout_method?: string;
  payout_details?: Record<string, any>;
  notes?: string;
  rejection_reason?: string;
  approver?: { id: number; name: string };
  approved_at?: string;
  created_at: string;
  updated_at?: string;
  stats?: {
    total_commission_earned: number;
    monthly_earnings: number;
    click_through_rate: string;
    conversion_rate: string;
    avg_commission_per_referral: number;
  };
  recent_commissions?: Commission[];
  recent_withdrawals?: Withdrawal[];
}

interface Commission {
  id: number;
  promoter?: { id: number; name: string };
  type: "referral" | "ad_revenue" | "premium" | "bonus";
  amount: number;
  status: "pending" | "approved" | "paid" | "rejected";
  description?: string;
  created_at: string;
}

interface Withdrawal {
  id: number;
  promoter?: { id: number; name: string };
  amount: number;
  fee?: number;
  net_amount?: number;
  status: "pending" | "approved" | "paid" | "rejected";
  method: string;
  account_details?: Record<string, any>;
  created_at: string;
  paid_at?: string;
}

interface PromoterAnalytics {
  total_promoters: number;
  active_promoters: number;
  pending_approvals: number;
  suspended_count: number;
  total_earned: number;
  total_paid: number;
  pending_commissions: number;
  monthly_growth: number;
  total_referrals: number;
  premium_conversions: number;
  commission_distribution: Record<string, { count: number; total: number }>;
}

// ============================================================================
// Helper Functions
// ============================================================================

const formatCurrency = (amount: number | null | undefined): string => {
  const val = Number(amount) || 0;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "ETB",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(val);
  } catch {
    return `ETB ${val.toLocaleString()}`;
  }
};

const getStatusColor = (status: string) => {
  const colors: Record<string, string> = {
    active: "bg-emerald-50 text-emerald-700 border-emerald-100",
    pending: "bg-amber-50 text-amber-700 border-amber-100",
    suspended: "bg-red-50 text-red-700 border-red-100",
    rejected: "bg-rose-50 text-rose-700 border-rose-100",
    approved: "bg-emerald-50 text-emerald-700 border-emerald-100",
    paid: "bg-blue-50 text-blue-700 border-blue-100",
  };
  return colors[status] || "bg-stone-100/60 text-[#44403C] border-stone-200/70";
};

const getStatusDot = (status: string) => {
  const dots: Record<string, string> = {
    active: "bg-emerald-500",
    pending: "bg-amber-500",
    suspended: "bg-red-500",
    rejected: "bg-rose-500",
    approved: "bg-emerald-500",
    paid: "bg-blue-500",
  };
  return dots[status] || "bg-stone-400";
};

const getCommissionTypeIcon = (type: string) => {
  switch (type) {
    case "referral": return Gift;
    case "premium": return Crown;
    case "ad_revenue": return TrendingUp;
    case "bonus": return Trophy;
    default: return DollarSign;
  }
};

const getCommissionTypeColor = (type: string) => {
  switch (type) {
    case "referral": return "text-blue-600 bg-blue-50";
    case "premium": return "text-amber-600 bg-amber-50";
    case "ad_revenue": return "text-violet-600 bg-violet-50";
    case "bonus": return "text-emerald-600 bg-emerald-50";
    default: return "text-[#57534E] bg-stone-100/60";
  }
};

const getCommissionTypeLabel = (type: string) => {
  switch (type) {
    case "ad_revenue": return "Ad Revenue";
    case "premium": return "Premium";
    default: return type.charAt(0).toUpperCase() + type.slice(1);
  }
};

const getWithdrawalMethodIcon = (method: string) => {
  switch (method) {
    case "bank_transfer": return FileText;
    case "mobile_money": return Phone;
    default: return Send;
  }
};

const formatDate = (dateStr: string) => {
  try {
    return new Date(dateStr).toLocaleDateString("en-US", {
      year: "numeric", month: "short", day: "numeric",
    });
  } catch {
    return dateStr;
  }
};

const formatDateTime = (dateStr: string) => {
  try {
    return new Date(dateStr).toLocaleString("en-US", {
      year: "numeric", month: "short", day: "numeric",
      hour: "2-digit", minute: "2-digit",
    });
  } catch {
    return dateStr;
  }
};

const timeAgo = (dateStr: string) => {
  try {
    const now = Date.now();
    const diff = now - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}d ago`;
    return formatDate(dateStr);
  } catch {
    return dateStr;
  }
};

// ============================================================================
// Skeleton Components
// ============================================================================

const KPISkeleton = () => (
  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
    {Array.from({ length: 4 }).map((_, i) => (
      <div key={i} className="bg-white border border-stone-200/70 rounded-xl p-4 shadow-sm">
        <Skeleton className="h-3 w-24 mb-3" />
        <Skeleton className="h-8 w-16 mb-2" />
        <Skeleton className="h-3 w-20" />
      </div>
    ))}
  </div>
);

const TableSkeleton = ({ rows = 5 }: { rows?: number }) => (
  <>
    {Array.from({ length: rows }).map((_, i) => (
      <TableRow key={i}>
        <TableCell className="py-3 px-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-9 rounded-full" />
            <div className="space-y-2 flex-1">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-3 w-32" />
            </div>
          </div>
        </TableCell>
        <TableCell className="py-3 px-4"><Skeleton className="h-5 w-24" /></TableCell>
        <TableCell className="py-3 px-4"><Skeleton className="h-5 w-20 rounded-full" /></TableCell>
        <TableCell className="py-3 px-4"><Skeleton className="h-5 w-16 rounded-full" /></TableCell>
        <TableCell className="py-3 px-4"><Skeleton className="h-5 w-20" /></TableCell>
        <TableCell className="py-3 px-4 text-right"><Skeleton className="h-8 w-8 ml-auto" /></TableCell>
      </TableRow>
    ))}
  </>
);

// ============================================================================
// Sub-Components
// ============================================================================

const KpiCard = memo(({
  title, value, icon: Icon, trend, trendValue, subtitle, color = "blue",
}: {
  title: string; value: string | number; icon: any;
  trend?: "up" | "down"; trendValue?: number; subtitle?: string;
  color?: "blue" | "green" | "purple" | "orange" | "violet" | "emerald";
}) => {
  const colorClasses = {
    blue: "bg-blue-500/10 text-blue-600",
    green: "bg-green-500/10 text-green-600",
    purple: "bg-purple-500/10 text-purple-600",
    orange: "bg-orange-500/10 text-orange-600",
    violet: "bg-violet-500/10 text-violet-600",
    emerald: "bg-emerald-500/10 text-emerald-600",
  };

  return (
    <Card className="group hover:shadow-md transition-all duration-200">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-1.5">
            <p className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-widest">{title}</p>
            <p className="text-2xl font-extrabold text-census-ink">{value}</p>
            {trend && trendValue !== undefined && (
              <div className="flex items-center gap-1 text-xs">
                {trend === "up" ? (
                  <ArrowUpRight className="h-3 w-3 text-emerald-600" />
                ) : (
                  <ArrowDownRight className="h-3 w-3 text-red-600" />
                )}
                <span className={trend === "up" ? "text-emerald-600 font-semibold" : "text-red-600 font-semibold"}>
                  {trendValue}%
                </span>
                {subtitle && <span className="text-[#A8A29E] ml-1">{subtitle}</span>}
              </div>
            )}
            {subtitle && !trend && (
              <p className="text-xs text-[#A8A29E]">{subtitle}</p>
            )}
          </div>
          <div className={cn("p-2.5 rounded-xl shrink-0 transition-transform duration-200 group-hover:scale-110", colorClasses[color])}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
});
KpiCard.displayName = "KpiCard";

const PromoterRow = memo(({
  promoter, onViewDetail, onApprove, onReject, onToggleStatus,
}: {
  promoter: Promoter;
  onViewDetail: (p: Promoter) => void;
  onApprove?: (p: Promoter) => void;
  onReject?: (p: Promoter) => void;
  onToggleStatus?: (p: Promoter, active: boolean) => void;
}) => {
  const status = promoter.status;
  const isPending = status === "pending";
  const isActive = status === "active";

  return (
    <TableRow className="group hover:bg-stone-100/60 transition-colors">
      <TableCell className="py-3 px-4">
        <div className="flex items-center gap-3">
          <Avatar className="h-9 w-9 border border-stone-200/70">
            <AvatarFallback className="bg-[#594fb6]/10 text-[#594fb6] font-semibold text-xs">
              {promoter.user?.name?.charAt(0).toUpperCase() || "?"}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col min-w-0">
            <span className="font-semibold text-census-ink leading-none mb-0.5 truncate">
              {safeRender(promoter.user?.name)}
            </span>
            <span className="text-xs text-[#78716C] leading-none truncate">
              {promoter.user?.email || "—"}
            </span>
          </div>
        </div>
      </TableCell>
      <TableCell className="py-3 px-4">
        <code className="text-xs font-mono bg-stone-100/60 text-[#57534E] px-2 py-1 rounded-md border border-stone-200/70">
          {promoter.referral_code}
        </code>
      </TableCell>
      <TableCell className="py-3 px-4">
        <Badge variant="outline" className={cn("font-medium capitalize px-2 py-0", getStatusColor(status))}>
          <span className={cn("h-1.5 w-1.5 rounded-full mr-1.5 inline-block", getStatusDot(status))} />
          {status}
        </Badge>
      </TableCell>
      <TableCell className="py-3 px-4">          <span className="font-semibold text-census-ink text-sm">
            {formatCurrency(promoter.total_earned)}
          </span>
        </TableCell>
        <TableCell className="py-3 px-4">
          <div className="flex flex-col">
            <span className="text-sm font-medium text-[#44403C]">{promoter.total_referrals ?? 0}</span>
          {promoter.premium_referrals && promoter.premium_referrals > 0 && (
            <span className="text-[10px] text-amber-600 font-medium flex items-center gap-0.5">
              <Crown className="h-2.5 w-2.5" /> {promoter.premium_referrals} premium
            </span>
          )}
        </div>
      </TableCell>
      <TableCell className="py-3 px-4">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs">
            <span className="text-amber-600 font-medium">{formatCurrency(promoter.commission_balance?.pending)}</span>
            <span className="text-[#A8A29E] mx-1">·</span>
            <span className="text-emerald-600 font-medium">{formatCurrency(promoter.commission_balance?.approved)}</span>
          </span>
          <span className="text-[10px] text-[#A8A29E]">pending · approved</span>
        </div>
      </TableCell>
      <TableCell className="py-3 px-4 text-right">
        <div className="flex items-center justify-end gap-1">
          {isPending && onApprove && (
            <Button
              variant="ghost" size="icon"
              className="h-7 w-7 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
              onClick={() => onApprove(promoter)}
              title="Approve application"
            >
              <UserCheck className="h-3.5 w-3.5" />
            </Button>
          )}
          {isPending && onReject && (
            <Button
              variant="ghost" size="icon"
              className="h-7 w-7 text-red-600 hover:text-red-700 hover:bg-red-50"
              onClick={() => onReject(promoter)}
              title="Reject application"
            >
              <UserX className="h-3.5 w-3.5" />
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0 opacity-0 group-hover:opacity-100 transition-opacity">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44 rounded-xl shadow-lg border-stone-200">
              <DropdownMenuLabel className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-widest px-3 py-2">
                Actions
              </DropdownMenuLabel>
              <DropdownMenuItem className="cursor-pointer focus:bg-stone-100/60" onClick={() => onViewDetail(promoter)}>
                <Eye className="mr-2 h-4 w-4 text-[#A8A29E]" /> View Details
              </DropdownMenuItem>
              <DropdownMenuItem className="cursor-pointer focus:bg-stone-100/60">
                <Mail className="mr-2 h-4 w-4 text-[#A8A29E]" /> Send Message
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-stone-200/60" />
              {isActive && onToggleStatus && (
                <DropdownMenuItem
                  className="text-red-600 focus:text-red-600 cursor-pointer focus:bg-red-50"
                  onClick={() => onToggleStatus(promoter, false)}
                >
                  <PowerOff className="mr-2 h-4 w-4" /> Suspend
                </DropdownMenuItem>
              )}
              {(status === "suspended") && onToggleStatus && (
                <DropdownMenuItem
                  className="text-emerald-600 focus:text-emerald-600 cursor-pointer focus:bg-emerald-50"
                  onClick={() => onToggleStatus(promoter, true)}
                >
                  <Power className="mr-2 h-4 w-4" /> Reactivate
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </TableCell>
    </TableRow>
  );
});
PromoterRow.displayName = "PromoterRow";

// ============================================================================
// Detail View Modal
// ============================================================================

function PromoterDetailModal({
  promoter, open, onClose, onAction,
}: {
  promoter: Promoter | null;
  open: boolean;
  onClose: () => void;
  onAction: (action: string) => void;
}) {
  if (!promoter) return null;

  const status = promoter.status;
  const isPending = status === "pending";

  return (
    <Dialog open={open} onOpenChange={() => onClose()}>
      <DialogContent className="sm:max-w-[700px] p-0 rounded-2xl overflow-hidden border-none shadow-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#594fb6] to-[#4a41a0] p-6 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Avatar className="h-14 w-14 border-2 border-white/30 shadow-lg">
                <AvatarFallback className="bg-white/20 text-white font-bold text-lg">
                  {promoter.user?.name?.charAt(0).toUpperCase() || "?"}
                </AvatarFallback>
              </Avatar>
              <div>
                <h2 className="text-xl font-bold">{safeRender(promoter.user?.name)}</h2>
                <p className="text-white/70 text-sm">{promoter.user?.email || "—"}</p>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="outline" className={cn("border-white/20 text-white text-xs font-medium", getStatusColor(status))}>
                    <span className={cn("h-1.5 w-1.5 rounded-full mr-1.5 inline-block", getStatusDot(status))} />
                    {status}
                  </Badge>
                  <code className="text-xs bg-white/10 text-white/80 px-2 py-0.5 rounded-md font-mono">
                    {promoter.referral_code}
                  </code>
                </div>
              </div>
            </div>
            {isPending && (
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="bg-emerald-500 hover:bg-emerald-600 text-white border-none"
                  onClick={() => onAction("approve")}
                >
                  <UserCheck className="h-3.5 w-3.5 mr-1.5" /> Approve
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="bg-white/10 text-white border-white/20 hover:bg-white/20"
                  onClick={() => onAction("reject")}
                >
                  <UserX className="h-3.5 w-3.5 mr-1.5" /> Reject
                </Button>
              </div>
            )}
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Stats Grid */}
          {promoter.stats && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-stone-100/60 rounded-xl p-3">
                <p className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-wider">Total Earned</p>
                <p className="text-lg font-bold text-census-ink mt-0.5">{formatCurrency(promoter.stats.total_commission_earned)}</p>
              </div>
              <div className="bg-stone-100/60 rounded-xl p-3">
                <p className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-wider">Monthly</p>
                <p className="text-lg font-bold text-census-ink mt-0.5">{formatCurrency(promoter.stats.monthly_earnings)}</p>
              </div>
              <div className="bg-stone-100/60 rounded-xl p-3">
                <p className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-wider">CTR</p>
                <p className="text-lg font-bold text-census-ink mt-0.5">{promoter.stats.click_through_rate}</p>
              </div>
              <div className="bg-stone-100/60 rounded-xl p-3">
                <p className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-wider">Conversion</p>
                <p className="text-lg font-bold text-census-ink mt-0.5">{promoter.stats.conversion_rate}</p>
              </div>
            </div>
          )}

          {/* Wallet Summary */}
          {promoter.wallet_balance && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-sm font-bold">
                  <Wallet className="h-4 w-4 text-[#594fb6]" /> Wallet Balance
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-4 gap-4">
                  <div>
                    <p className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-wider">Pending</p>
                    <p className="text-lg font-bold text-amber-600">{formatCurrency(promoter.wallet_balance.pending)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-wider">Approved</p>
                    <p className="text-lg font-bold text-emerald-600">{formatCurrency(promoter.wallet_balance.approved)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-wider">Paid</p>
                    <p className="text-lg font-bold text-blue-600">{formatCurrency(promoter.wallet_balance.paid)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-wider">Lifetime Paid</p>
                    <p className="text-lg font-bold text-census-ink">{formatCurrency(promoter.wallet_balance.lifetime_paid)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Payment Info */}
          <div className="grid grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm font-bold">
                  <DollarSign className="h-4 w-4 text-[#594fb6]" /> Payment Info
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm space-y-2">
                <div className="flex justify-between">
                  <span className="text-[#78716C]">Method</span>
                  <span className="font-medium capitalize">{promoter.payout_method || promoter.payment_method || "N/A"}</span>
                </div>
                {promoter.payment_email && (
                  <div className="flex justify-between">
                    <span className="text-[#78716C]">Email</span>
                    <span className="font-medium">{promoter.payment_email}</span>
                  </div>
                )}
                {promoter.payment_phone && (
                  <div className="flex justify-between">
                    <span className="text-[#78716C]">Phone</span>
                    <span className="font-medium">{promoter.payment_phone}</span>
                  </div>
                )}
                {promoter.payout_details?.account_name && (
                  <div className="flex justify-between">
                    <span className="text-[#78716C]">Account</span>
                    <span className="font-medium">{promoter.payout_details.account_name}</span>
                  </div>
                )}
                {promoter.payout_details?.bank && (
                  <div className="flex justify-between">
                    <span className="text-[#78716C]">Bank</span>
                    <span className="font-medium">{promoter.payout_details.bank}</span>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm font-bold">
                  <Calendar className="h-4 w-4 text-[#594fb6]" /> Timeline
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm space-y-2">
                <div className="flex justify-between">
                  <span className="text-[#78716C]">Applied</span>
                  <span className="font-medium">{formatDateTime(promoter.created_at)}</span>
                </div>
                {promoter.approved_at && (
                  <div className="flex justify-between">
                    <span className="text-[#78716C]">Approved</span>
                    <span className="font-medium">{formatDateTime(promoter.approved_at)}</span>
                  </div>
                )}
                {promoter.approver && (
                  <div className="flex justify-between">
                    <span className="text-[#78716C]">Approved By</span>
                    <span className="font-medium">{promoter.approver.name}</span>
                  </div>
                )}
                {promoter.rejection_reason && (
                  <div className="mt-2 p-2 bg-red-50 rounded-lg">
                    <p className="text-[10px] font-bold text-red-500 uppercase tracking-wider mb-0.5">Rejection Reason</p>
                    <p className="text-xs text-red-700">{promoter.rejection_reason}</p>
                  </div>
                )}
                {promoter.notes && (
                  <div className="mt-2">
                    <p className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-wider mb-0.5">Notes</p>
                    <p className="text-xs text-[#57534E]">{promoter.notes}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Recent Commissions */}
          {promoter.recent_commissions && promoter.recent_commissions.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-sm font-bold">
                  <Trophy className="h-4 w-4 text-[#594fb6]" /> Recent Commissions
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {promoter.recent_commissions.slice(0, 5).map((c) => (
                    <div key={c.id} className="flex items-center justify-between p-2.5 rounded-lg bg-stone-100/60">
                      <div className="flex items-center gap-3">
                        <div className={cn("p-1.5 rounded-lg", getCommissionTypeColor(c.type))}>
                          {React.createElement(getCommissionTypeIcon(c.type), { className: "h-3.5 w-3.5" })}
                        </div>
                        <div>
                          <p className="text-xs font-medium text-census-ink capitalize">{getCommissionTypeLabel(c.type)}</p>
                          <p className="text-[10px] text-[#A8A29E]">{timeAgo(c.created_at)}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-census-ink">{formatCurrency(c.amount)}</p>
                        <Badge variant="outline" className={cn("text-[10px] px-1.5 py-0 mt-0.5", getStatusColor(c.status))}>
                          {c.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Recent Withdrawals */}
          {promoter.recent_withdrawals && promoter.recent_withdrawals.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-sm font-bold">
                  <Send className="h-4 w-4 text-[#594fb6]" /> Recent Withdrawals
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {promoter.recent_withdrawals.slice(0, 5).map((w) => (
                    <div key={w.id} className="flex items-center justify-between p-2.5 rounded-lg bg-stone-100/60">
                      <div className="flex items-center gap-3">
                        <div className="p-1.5 rounded-lg bg-stone-200/60 text-[#78716C]">
                          {React.createElement(getWithdrawalMethodIcon(w.method), { className: "h-3.5 w-3.5" })}
                        </div>
                        <div>
                          <p className="text-xs font-medium text-census-ink capitalize">{w.method.replace("_", " ")}</p>
                          <p className="text-[10px] text-[#A8A29E]">{timeAgo(w.created_at)}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-census-ink">{formatCurrency(w.amount)}</p>
                        <Badge variant="outline" className={cn("text-[10px] px-1.5 py-0 mt-0.5", getStatusColor(w.status))}>
                          {w.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Promoter Metadata */}
          <div className="flex items-center justify-between text-xs text-[#A8A29E] border-t border-stone-200/70 pt-4">
            <span>Referral Code: <code className="font-mono font-medium text-[#57534E]">{promoter.referral_code}</code></span>
            <span>Total Referrals: <span className="font-semibold text-[#44403C]">{promoter.total_referrals}</span></span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// Rejection Dialog
// ============================================================================

function RejectionDialog({
  promoter, open, onClose, onSubmit,
}: {
  promoter: Promoter | null;
  open: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!promoter) return null;

  const handleSubmit = async () => {
    setSubmitting(true);
    await onSubmit(reason);
    setSubmitting(false);
    setReason("");
  };

  return (
    <Dialog open={open} onOpenChange={() => onClose()}>
      <DialogContent className="sm:max-w-[450px] rounded-2xl border-none shadow-2xl">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-full bg-red-50">
              <AlertTriangle className="h-5 w-5 text-red-600" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold">Reject Application</DialogTitle>
              <DialogDescription className="text-sm">
                Reject {safeRender(promoter.user?.name)}&apos;s application to become a promoter.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <div className="space-y-3">
          <Label htmlFor="rejection_reason" className="text-xs font-bold text-[#44403C]">Reason for Rejection</Label>
          <Textarea
            id="rejection_reason"
            placeholder="Provide a reason for rejecting this application..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="rounded-lg border-stone-200 min-h-[100px] resize-none"
          />
          {reason.length > 0 && (
            <p className="text-xs text-[#A8A29E]">{reason.length}/500 characters</p>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => { onClose(); setReason(""); }} className="rounded-lg h-10 px-6 font-bold text-[#A8A29E]">
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!reason.trim() || submitting}
            className="bg-red-600 hover:bg-red-700 text-white rounded-lg h-10 px-6 font-bold border-none"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Reject Application
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// Main Page Component
// ============================================================================

export default function PromotersWorkspacePage() {
  // State
  const [promoters, setPromoters] = useState<Promoter[]>([]);
  const [analytics, setAnalytics] = useState<PromoterAnalytics | null>(null);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  // Tabs
  const [activeTab, setActiveTab] = useState("overview");

  // Detail & Rejection Modals
  const [selectedPromoter, setSelectedPromoter] = useState<Promoter | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [rejectionTarget, setRejectionTarget] = useState<Promoter | null>(null);
  const [isRejectionOpen, setIsRejectionOpen] = useState(false);

  // Sync tab from URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab");
    if (tab) setActiveTab(tab);
  }, []);

  // Update URL when tab changes
  const handleTabChange = useCallback((tab: string) => {
    setActiveTab(tab);
    const params = new URLSearchParams(window.location.search);
    if (tab !== "overview") {
      params.set("tab", tab);
    } else {
      params.delete("tab");
    }
    const qs = params.toString();
    const url = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState({}, "", url);
  }, []);

  // Debounce search
  const debouncedSetSearch = useMemo(
    () => {
      let timeout: NodeJS.Timeout;
      return (value: string) => {
        clearTimeout(timeout);
        timeout = setTimeout(() => {
          setDebouncedSearch(value);
          setCurrentPage(1);
        }, 400);
      };
    },
    []
  );

  // Fetch promoters
  const fetchPromoters = useCallback(async () => {
    setIsFetching(true);
    if (promoters.length === 0) setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (statusFilter && statusFilter !== "all") params.append("status", statusFilter);
      if (debouncedSearch) params.append("q", debouncedSearch);
      params.append("page", currentPage.toString());
      params.append("per_page", pageSize.toString());

      const result = await fetchApi<any>(`/admin/affiliate/promoters?${params.toString()}`);

      // fetchApi may return:
      // 1) The full paginated object { data: [...], meta: {...}, current_page, last_page }
      //    (when backend includes current_page at the top level)
      // 2) The unwrapped array [...] after stripping the outer { data } wrapper
      // 3) An object with { data: [...], meta: {...} } from the Next.js proxy fallback
      if (Array.isArray(result)) {
        // Case 2: fetchApi already unwrapped the array
        setPromoters(result);
        setTotalItems(result.length);
        setTotalPages(1);
      } else if (result && Array.isArray(result.data)) {
        // Case 1 or 3: paginated wrapper still intact
        setPromoters(result.data);
        const meta = result.meta || result;
        setTotalItems(meta.total || result.data.length);
        setTotalPages(meta.last_page || 1);
      } else if (result) {
        // Unexpected shape but non-null — treat as empty to avoid crash
        setPromoters([]);
        setTotalItems(0);
        setTotalPages(1);
      } else {
        setError("Failed to load promoters");
      }
    } catch (err) {
      console.error("[Promoters] Fetch error:", err);
      setError((err as Error)?.message || "Failed to load promoters. Please try again.");
    } finally {
      setIsLoading(false);
      setIsFetching(false);
    }
  }, [currentPage, pageSize, debouncedSearch, statusFilter, promoters.length]);

  // Fetch analytics
  const fetchAnalytics = useCallback(async () => {
    try {
      const result = await fetchApi<any>("/admin/affiliate/analytics");
      // fetchApi may return the unwrapped analytics object directly
      if (result && typeof result === "object" && !Array.isArray(result)) {
        // If it's already the analytics fields, use it directly
        setAnalytics(result);
      }
    } catch (err) {
      console.error("[Promoters] Analytics error:", err);
    }
  }, []);

  // Fetch commissions
  const fetchCommissions = useCallback(async (status?: string) => {
    try {
      const params = new URLSearchParams();
      if (status && status !== "all") params.append("status", status);

      const result = await fetchApi<any>(`/admin/affiliate/commissions?${params.toString()}`);
      if (Array.isArray(result)) {
        setCommissions(result);
      } else if (result && Array.isArray(result.data)) {
        setCommissions(result.data);
      }
    } catch (err) {
      console.error("[Promoters] Commissions error:", err);
    }
  }, []);

  // Fetch withdrawals
  const fetchWithdrawals = useCallback(async (status?: string) => {
    try {
      const params = new URLSearchParams();
      if (status && status !== "all") params.append("status", status);

      const result = await fetchApi<any>(`/admin/affiliate/withdrawals?${params.toString()}`);
      if (Array.isArray(result)) {
        setWithdrawals(result);
      } else if (result && Array.isArray(result.data)) {
        setWithdrawals(result.data);
      }
    } catch (err) {
      console.error("[Promoters] Withdrawals error:", err);
    }
  }, []);

  // Initial data load
  useEffect(() => {
    const loadAll = async () => {
      setIsLoading(true);
      await Promise.all([fetchPromoters(), fetchAnalytics()]);
      setIsLoading(false);
    };
    loadAll();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Refetch on filter change
  useEffect(() => {
    if (!isLoading) fetchPromoters();
  }, [fetchPromoters]);

  // Load tab-specific data
  useEffect(() => {
    if (activeTab === "commissions") fetchCommissions();
    if (activeTab === "withdrawals") fetchWithdrawals();
  }, [activeTab, fetchCommissions, fetchWithdrawals]);

  // Refresh handler
  const handleRefresh = async () => {
    setIsFetching(true);
    await Promise.all([fetchPromoters(), fetchAnalytics(), fetchCommissions(), fetchWithdrawals()]);
    setIsFetching(false);
    toast.success("Data refreshed");
  };

  // View detail
  const handleViewDetail = (promoter: Promoter) => {
    setSelectedPromoter(promoter);
    setIsDetailOpen(true);
  };

  // Approve promoter application
  const handleApprove = async (promoter: Promoter) => {
    try {
      await fetchApi(`/admin/affiliate/promoters/${promoter.id}/approve-application`, { method: "POST" });
      toast.success(`${promoter.user?.name || "Promoter"} approved as promoter`);
      fetchPromoters();
      fetchAnalytics();
    } catch (err: any) {
      toast.error(err.message || "Failed to approve promoter");
    }
  };

  // Reject promoter application — also closes the detail modal if open
  const handleRejectOpen = (promoter: Promoter) => {
    setRejectionTarget(promoter);
    setIsRejectionOpen(true);
    setIsDetailOpen(false);
  };

  const handleRejectSubmit = async (reason: string) => {
    if (!rejectionTarget) return;
    try {
      await fetchApi(`/admin/affiliate/promoters/${rejectionTarget.id}/reject-application`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      });
      toast.success(`Application rejected for ${rejectionTarget.user?.name || "Promoter"}`);
      setIsRejectionOpen(false);
      setRejectionTarget(null);
      fetchPromoters();
      fetchAnalytics();
    } catch (err: any) {
      toast.error(err.message || "Failed to reject application");
    }
  };

  // Toggle promoter status (suspend/activate)
  const handleToggleStatus = async (promoter: Promoter, active: boolean) => {
    try {
      const action = active ? "activate" : "suspend";
      await fetchApi(`/admin/affiliate/promoters/${promoter.id}/${action}`, { method: "POST" });
      toast.success(`${promoter.user?.name || "Promoter"} ${active ? "activated" : "suspended"}`);
      fetchPromoters();
      fetchAnalytics();
    } catch (err: any) {
      toast.error(err.message || `Failed to ${active ? "activate" : "suspend"} promoter`);
    }
  };

  // Loading states for individual actions
  const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({});

  // Commission action (approve/reject/mark-paid)
  const handleCommissionAction = async (commissionId: number, action: string) => {
    const key = `comm-${commissionId}-${action}`;
    setActionLoading((prev) => ({ ...prev, [key]: true }));
    try {
      await fetchApi(`/admin/affiliate/commissions/${commissionId}/${action}`, { method: "POST" });
      toast.success(`Commission ${action.replace("-", " ")}d successfully`);
      fetchCommissions();
      fetchAnalytics();
    } catch (err: any) {
      toast.error(err.message || `Failed to ${action} commission`);
    } finally {
      setActionLoading((prev) => ({ ...prev, [key]: false }));
    }
  };

  // Withdrawal action (approve/reject/mark-paid)
  const handleWithdrawalAction = async (withdrawalId: number, action: string) => {
    const key = `wd-${withdrawalId}-${action}`;
    setActionLoading((prev) => ({ ...prev, [key]: true }));
    try {
      await fetchApi(`/admin/affiliate/withdrawals/${withdrawalId}/${action}`, { method: "POST" });
      toast.success(`Withdrawal ${action.replace("-", " ")}d successfully`);
      fetchWithdrawals();
      fetchAnalytics();
    } catch (err: any) {
      toast.error(err.message || `Failed to ${action} withdrawal`);
    } finally {
      setActionLoading((prev) => ({ ...prev, [key]: false }));
    }
  };

  // ============================================================================
  // Render
  // ============================================================================

  return (
    <div className="flex flex-col space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-1">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-census-ink">Promoters Workspace</h1>
          <p className="text-[#78716C] font-medium text-sm mt-0.5">
            Manage affiliate promoters, commissions, payouts, and approvals
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isFetching}
            className="border-stone-200 text-[#57534E] bg-white h-9 px-4 rounded-lg font-semibold hover:bg-stone-100/60"
          >
            <RefreshCw className={cn("h-4 w-4 mr-2", isFetching && "animate-spin")} />
            Refresh
          </Button>
          <Button asChild size="sm" className="bg-[#594fb6] hover:bg-[#4a41a0] text-white h-9 px-4 rounded-lg font-semibold border-none">
            <a href="/admin/promoters/create">+ Create Promoter</a>
          </Button>
        </div>
      </div>

      {/* KPI Summary */}
      {isLoading ? (
        <KPISkeleton />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          <KpiCard
            title="Total Promoters"
            value={analytics?.total_promoters ?? 0}
            icon={Users}
            trend={analytics?.monthly_growth ? "up" : undefined}
            trendValue={analytics?.monthly_growth}
            color="purple"
          />
          <KpiCard
            title="Active"
            value={analytics?.active_promoters ?? 0}
            icon={UserCheck}
            subtitle={`of ${analytics?.total_promoters ?? 0} total`}
            color="emerald"
          />
          <KpiCard
            title="Pending Approval"
            value={analytics?.pending_approvals ?? 0}
            icon={Clock}
            subtitle="awaiting review"
            color="orange"
          />
          <KpiCard
            title="Total Earned"
            value={formatCurrency(analytics?.total_earned ?? 0)}
            icon={DollarSign}
            color="blue"
          />
          <KpiCard
            title="Pending Commissions"
            value={formatCurrency(analytics?.pending_commissions ?? 0)}
            icon={Clock}
            color="violet"
          />
          <KpiCard
            title="Total Paid"
            value={formatCurrency(analytics?.total_paid ?? 0)}
            icon={Send}
            color="green"
          />
        </div>
      )}

      {/* Distribution Chips */}
      {analytics?.commission_distribution && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-wider mr-1">Commission Distribution:</span>
          {Object.entries(analytics.commission_distribution).map(([key, val]) => (
            <div key={key} className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-stone-200 rounded-full text-xs font-medium">
              {React.createElement(getCommissionTypeIcon(key), { className: "h-3 w-3 text-[#78716C]" })}
              <span className="text-[#44403C] capitalize">{getCommissionTypeLabel(key)}</span>
              <span className="text-[#A8A29E]">{val.count}</span>
              <span className="text-[#594fb6] font-bold">{formatCurrency(val.total)}</span>
            </div>
          ))}
        </div>
      )}

      {/* Main Tabs */}
      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-4">
        <TabsList className="bg-white border border-stone-200 rounded-xl p-1 shadow-sm overflow-x-auto">
          <TabsTrigger
            value="overview"
            className="rounded-lg data-[state=active]:bg-[#594fb6] data-[state=active]:text-white text-[#57534E] font-semibold text-xs px-4 py-2"
          >
            <Activity className="h-3.5 w-3.5 mr-1.5" /> Overview
          </TabsTrigger>
          <TabsTrigger
            value="pending"
            className="rounded-lg data-[state=active]:bg-[#594fb6] data-[state=active]:text-white text-[#57534E] font-semibold text-xs px-4 py-2"
          >
            <Clock className="h-3.5 w-3.5 mr-1.5" /> Pending Approvals
            {analytics?.pending_approvals && analytics.pending_approvals > 0 && (
              <Badge className="ml-1.5 bg-amber-500 text-white text-[9px] px-1.5 py-0.5 min-w-[18px] h-4 rounded-full">
                {analytics.pending_approvals}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger
            value="commissions"
            className="rounded-lg data-[state=active]:bg-[#594fb6] data-[state=active]:text-white text-[#57534E] font-semibold text-xs px-4 py-2"
          >
            <Trophy className="h-3.5 w-3.5 mr-1.5" /> Commissions
          </TabsTrigger>
          <TabsTrigger
            value="withdrawals"
            className="rounded-lg data-[state=active]:bg-[#594fb6] data-[state=active]:text-white text-[#57534E] font-semibold text-xs px-4 py-2"
          >
            <Send className="h-3.5 w-3.5 mr-1.5" /> Withdrawals
          </TabsTrigger>
        </TabsList>

        {/* ========== OVERVIEW TAB ========== */}
        <TabsContent value="overview" className="space-y-4 mt-0">
          {/* Filter Bar */}
          <div className="sticky top-0 z-20 bg-[#f9fafb]/90 backdrop-blur-md pt-2 pb-4 -mx-1 px-1">
            <div className="bg-white border border-stone-200 rounded-xl shadow-sm p-2 flex flex-col md:flex-row items-center gap-2">
              <div className="relative flex-1 w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A8A29E]" />
                <Input
                  placeholder="Search promoters by name, email, or referral code..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    debouncedSetSearch(e.target.value);
                  }}
                  className="pl-9 h-10 border-transparent bg-stone-100/60 focus-visible:bg-white focus-visible:ring-1 focus-visible:ring-[#594fb6]/30 focus-visible:border-[#594fb6]/50 rounded-lg text-sm"
                />
              </div>
              <div className="flex items-center gap-2 w-full md:w-auto">
                <Select
                  value={statusFilter}
                  onValueChange={(val) => {
                    setStatusFilter(val);
                    setCurrentPage(1);
                  }}
                >
                  <SelectTrigger className="h-10 w-[150px] border-stone-200/70 bg-stone-100/60 rounded-lg text-xs font-medium">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-stone-200">
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="suspended">Suspended</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                  </SelectContent>
                </Select>
                <div className="h-6 w-px bg-stone-200/60 mx-1 hidden md:block" />
                <PageSizeSelector
                  value={pageSize}
                  onChange={(val) => { setPageSize(val); setCurrentPage(1); }}
                />
              </div>
            </div>

            {/* Quick Filter Chips */}
            <div className="flex flex-wrap items-center gap-2 mt-3 overflow-x-auto pb-1">
              {[
                { id: "all", label: "All" },
                { id: "active", label: "Active" },
                { id: "pending", label: "Pending" },
                { id: "suspended", label: "Suspended" },
                { id: "rejected", label: "Rejected" },
              ].map((chip) => (
                <button
                  key={chip.id}
                  onClick={() => { setStatusFilter(chip.id); setCurrentPage(1); }}
                  className={cn(
                    "px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all border",
                    statusFilter === chip.id
                      ? "bg-[#594fb6] text-white border-[#594fb6] shadow-sm"
                      : "bg-white text-[#57534E] border-stone-200 hover:border-stone-300 hover:bg-stone-100/60"
                  )}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {/* Promoters Table */}
          <div className="bg-white border border-stone-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-stone-100/60">
                  <TableRow className="hover:bg-transparent border-b-stone-200/70">
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4">Promoter</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4">Referral Code</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4">Status</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4">Total Earned</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4">Referrals</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4">Balances</TableHead>
                    <TableHead className="text-right text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    <TableSkeleton rows={10} />
                  ) : error ? (
                    <TableRow>
                      <TableCell colSpan={7} className="h-64 text-center">
                        <div className="flex flex-col items-center justify-center space-y-3">
                          <div className="p-4 bg-red-50 rounded-full">
                            <AlertTriangle className="h-8 w-8 text-red-400" />
                          </div>
                          <div className="space-y-1">
                            <p className="text-census-ink font-bold">Error loading promoters</p>
                            <p className="text-[#78716C] text-xs">{error}</p>
                          </div>
                          <Button variant="outline" size="sm" className="h-8 rounded-lg text-xs" onClick={handleRefresh}>
                            <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Retry
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : promoters.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="h-64 text-center">
                        <div className="flex flex-col items-center justify-center space-y-3">
                          <div className="p-4 bg-stone-100/60 rounded-full">
                            <Gift className="h-8 w-8 text-[#D6D3D1]" />
                          </div>
                          <div className="space-y-1">
                            <p className="text-census-ink font-bold">No promoters found</p>
                            <p className="text-[#78716C] text-xs">Try adjusting your filters or search query.</p>
                          </div>
                          <Button
                            variant="outline" size="sm" className="h-8 rounded-lg text-xs"
                            onClick={() => { setStatusFilter("all"); setSearchQuery(""); setDebouncedSearch(""); }}
                          >
                            Reset filters
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    promoters.map((promoter) => (
                      <PromoterRow
                        key={promoter.id}
                        promoter={promoter}
                        onViewDetail={handleViewDetail}
                        onApprove={promoter.status === "pending" ? handleApprove : undefined}
                        onReject={promoter.status === "pending" ? handleRejectOpen : undefined}
                        onToggleStatus={promoter.status === "active" || promoter.status === "suspended" ? handleToggleStatus : undefined}
                      />
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="p-4 border-t border-stone-200/70">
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
          </div>
        </TabsContent>

        {/* ========== PENDING APPROVALS TAB ========== */}
        <TabsContent value="pending" className="space-y-4 mt-0">
          {isLoading ? (
            <KPISkeleton />
          ) : (
            <div className="space-y-4">
              {promoters.filter((p) => p.status === "pending").length === 0 ? (
                <Card>
                  <CardContent className="p-12 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="p-4 bg-emerald-50 rounded-full">
                        <CheckCircle2 className="h-8 w-8 text-emerald-500" />
                      </div>
                      <h3 className="font-bold text-census-ink text-lg">All caught up!</h3>
                      <p className="text-[#78716C] text-sm max-w-md">
                        No pending promoter applications to review. New applications will appear here automatically.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {promoters
                    .filter((p) => p.status === "pending")
                    .map((promoter) => (
                      <Card key={promoter.id} className="hover:shadow-md transition-all duration-200 group">
                        <CardContent className="p-5">
                          <div className="flex items-start justify-between mb-4">
                            <div className="flex items-center gap-3">
                              <Avatar className="h-10 w-10 border border-stone-200/70">
                                <AvatarFallback className="bg-amber-50 text-amber-700 font-bold">
                                  {promoter.user?.name?.charAt(0).toUpperCase() || "?"}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <p className="font-semibold text-census-ink">{safeRender(promoter.user?.name)}</p>
                                <p className="text-xs text-[#78716C]">{promoter.user?.email || "—"}</p>
                              </div>
                            </div>
                            <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-100 font-medium capitalize">
                              <Clock className="h-3 w-3 mr-1" /> Pending
                            </Badge>
                          </div>

                          <div className="space-y-2 text-xs mb-4">
                            <div className="flex justify-between">
                              <span className="text-[#78716C]">Applied</span>
                              <span className="font-medium text-[#44403C]">{timeAgo(promoter.created_at)}</span>
                            </div>
                            {promoter.payment_method && (
                              <div className="flex justify-between">
                                <span className="text-[#78716C]">Payout Method</span>
                                <span className="font-medium capitalize text-[#44403C]">{promoter.payment_method.replace("_", " ")}</span>
                              </div>
                            )}
                            {promoter.payment_email && (
                              <div className="flex justify-between">
                                <span className="text-[#78716C]">Payment Email</span>
                                <span className="font-medium text-[#44403C]">{promoter.payment_email}</span>
                              </div>
                            )}
                            {promoter.notes && (
                              <div className="mt-2 p-2 bg-stone-100/60 rounded-lg">
                                <p className="text-[#78716C] text-[10px]">Notes</p>
                                <p className="text-[#44403C]">{promoter.notes}</p>
                              </div>
                            )}
                          </div>

                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold border-none"
                              onClick={() => handleApprove(promoter)}
                            >
                              <UserCheck className="h-3.5 w-3.5 mr-1.5" /> Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="flex-1 text-red-600 border-red-200 hover:bg-red-50 font-semibold"
                              onClick={() => handleRejectOpen(promoter)}
                            >
                              <XCircle className="h-3.5 w-3.5 mr-1.5" /> Reject
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                </div>
              )}
            </div>
          )}
        </TabsContent>

        {/* ========== COMMISSIONS TAB ========== */}
        <TabsContent value="commissions" className="space-y-4 mt-0">
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base font-bold">
                <Trophy className="h-5 w-5 text-[#594fb6]" />
                Commission Transactions
                <span className="text-xs font-normal text-[#A8A29E] ml-1">({commissions.length} total)</span>
              </CardTitle>
              <div className="flex items-center gap-2">
                <Select defaultValue="all" onValueChange={(val) => fetchCommissions(val !== "all" ? val : undefined)}>
                  <SelectTrigger className="h-8 w-[130px] border-stone-200 rounded-lg text-xs">
                    <SelectValue placeholder="Filter status" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-stone-200">
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="approved">Approved</SelectItem>
                    <SelectItem value="paid">Paid</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                  </SelectContent>
                </Select>
                <Button variant="outline" size="sm" className="h-8" onClick={() => fetchCommissions()}>
                  <RefreshCw className="h-3 w-3 mr-1.5" /> Refresh
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-stone-100/60">
                    <TableRow className="hover:bg-transparent border-b-stone-200/70">
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4">Promoter</TableHead>
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4">Type</TableHead>
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4">Amount</TableHead>
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4">Status</TableHead>
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4">Date</TableHead>
                      <TableHead className="text-right text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {commissions.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="h-32 text-center">
                          <div className="flex flex-col items-center justify-center">
                            <Trophy className="h-6 w-6 text-[#D6D3D1] mb-2" />
                            <p className="text-[#78716C] text-sm">No commission transactions found</p>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : (
                      commissions.map((c) => (
                        <TableRow key={c.id} className="group hover:bg-stone-100/60 transition-colors">
                          <TableCell className="py-3 px-4">
                            <span className="font-medium text-census-ink text-sm">{c.promoter?.name || "N/A"}</span>
                          </TableCell>
                          <TableCell className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <div className={cn("p-1 rounded-md", getCommissionTypeColor(c.type))}>
                                {React.createElement(getCommissionTypeIcon(c.type), { className: "h-3 w-3" })}
                              </div>
                              <span className="text-xs font-medium text-[#44403C] capitalize">{getCommissionTypeLabel(c.type)}</span>
                            </div>
                          </TableCell>
                          <TableCell className="py-3 px-4">
                            <span className="font-bold text-census-ink">{formatCurrency(c.amount)}</span>
                          </TableCell>
                          <TableCell className="py-3 px-4">
                            <Badge variant="outline" className={cn("font-medium capitalize px-2 py-0", getStatusColor(c.status))}>
                              <span className={cn("h-1.5 w-1.5 rounded-full mr-1.5 inline-block", getStatusDot(c.status))} />
                              {c.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="py-3 px-4">
                            <span className="text-xs text-[#78716C]">{timeAgo(c.created_at)}</span>
                          </TableCell>
                          <TableCell className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              {c.status === "pending" && (
                                <>
                                  <Button variant="ghost" size="icon" className="h-7 w-7 text-emerald-600 hover:bg-emerald-50"
                                    onClick={() => handleCommissionAction(c.id, "approve-commission")}
                                    title="Approve"
                                    disabled={actionLoading[`comm-${c.id}-approve-commission`]}
                                  >
                                    {actionLoading[`comm-${c.id}-approve-commission`] ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <UserCheck className="h-3.5 w-3.5" />
                                    )}
                                  </Button>
                                  <Button variant="ghost" size="icon" className="h-7 w-7 text-red-600 hover:bg-red-50"
                                    onClick={() => handleCommissionAction(c.id, "reject-commission")}
                                    title="Reject"
                                    disabled={actionLoading[`comm-${c.id}-reject-commission`]}
                                  >
                                    {actionLoading[`comm-${c.id}-reject-commission`] ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <XCircle className="h-3.5 w-3.5" />
                                    )}
                                  </Button>
                                </>
                              )}
                              {c.status === "approved" && (
                                <Button variant="ghost" size="sm" className="h-7 text-xs text-blue-600 hover:bg-blue-50 font-medium"
                                  onClick={() => handleCommissionAction(c.id, "mark-commission-paid")}
                                  disabled={actionLoading[`comm-${c.id}-mark-commission-paid`]}
                                >
                                  {actionLoading[`comm-${c.id}-mark-commission-paid`] ? (
                                    <Loader2 className="h-3 w-3 animate-spin mr-1" />
                                  ) : (
                                    <Check className="h-3 w-3 mr-1" />
                                  )}
                                  Mark Paid
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ========== WITHDRAWALS TAB ========== */}
        <TabsContent value="withdrawals" className="space-y-4 mt-0">
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base font-bold">
                <Send className="h-5 w-5 text-[#594fb6]" />
                Withdrawal Requests
                <span className="text-xs font-normal text-[#A8A29E] ml-1">({withdrawals.length} total)</span>
              </CardTitle>
              <div className="flex items-center gap-2">
                <Select defaultValue="all" onValueChange={(val) => fetchWithdrawals(val !== "all" ? val : undefined)}>
                  <SelectTrigger className="h-8 w-[130px] border-stone-200 rounded-lg text-xs">
                    <SelectValue placeholder="Filter status" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-stone-200">
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="approved">Approved</SelectItem>
                    <SelectItem value="paid">Paid</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                  </SelectContent>
                </Select>
                <Button variant="outline" size="sm" className="h-8" onClick={() => fetchWithdrawals()}>
                  <RefreshCw className="h-3 w-3 mr-1.5" /> Refresh
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-stone-100/60">
                    <TableRow className="hover:bg-transparent border-b-stone-200/70">
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4">Promoter</TableHead>
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4">Method</TableHead>
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4">Amount</TableHead>
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4">Fee</TableHead>
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4">Status</TableHead>
                      <TableHead className="text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4">Date</TableHead>
                      <TableHead className="text-right text-[10px] uppercase tracking-widest font-bold text-[#A8A29E] py-3 px-4">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {withdrawals.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="h-32 text-center">
                          <div className="flex flex-col items-center justify-center">
                            <Send className="h-6 w-6 text-[#D6D3D1] mb-2" />
                            <p className="text-[#78716C] text-sm">No withdrawal requests found</p>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : (
                      withdrawals.map((w) => (
                        <TableRow key={w.id} className="group hover:bg-stone-100/60 transition-colors">
                          <TableCell className="py-3 px-4">
                            <span className="font-medium text-census-ink text-sm">{w.promoter?.name || "N/A"}</span>
                          </TableCell>
                          <TableCell className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              {React.createElement(getWithdrawalMethodIcon(w.method), { className: "h-3.5 w-3.5 text-[#78716C]" })}
                              <span className="text-xs text-[#44403C] capitalize">{w.method.replace("_", " ")}</span>
                            </div>
                          </TableCell>
                          <TableCell className="py-3 px-4">
                            <span className="font-bold text-census-ink">{formatCurrency(w.amount)}</span>
                          </TableCell>
                          <TableCell className="py-3 px-4">
                            {w.fee ? (
                              <span className="text-xs text-[#78716C]">{formatCurrency(w.fee)}</span>
                            ) : (
                              <span className="text-xs text-[#A8A29E]">—</span>
                            )}
                          </TableCell>
                          <TableCell className="py-3 px-4">
                            <Badge variant="outline" className={cn("font-medium capitalize px-2 py-0", getStatusColor(w.status))}>
                              <span className={cn("h-1.5 w-1.5 rounded-full mr-1.5 inline-block", getStatusDot(w.status))} />
                              {w.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="py-3 px-4">
                            <span className="text-xs text-[#78716C]">{timeAgo(w.created_at)}</span>
                          </TableCell>
                          <TableCell className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              {w.status === "pending" && (
                                <>
                                  <Button variant="ghost" size="icon" className="h-7 w-7 text-emerald-600 hover:bg-emerald-50"
                                    onClick={() => handleWithdrawalAction(w.id, "approve-withdrawal")}
                                    title="Approve"
                                    disabled={actionLoading[`wd-${w.id}-approve-withdrawal`]}
                                  >
                                    {actionLoading[`wd-${w.id}-approve-withdrawal`] ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <UserCheck className="h-3.5 w-3.5" />
                                    )}
                                  </Button>
                                  <Button variant="ghost" size="icon" className="h-7 w-7 text-red-600 hover:bg-red-50"
                                    onClick={() => handleWithdrawalAction(w.id, "reject-withdrawal")}
                                    title="Reject"
                                    disabled={actionLoading[`wd-${w.id}-reject-withdrawal`]}
                                  >
                                    {actionLoading[`wd-${w.id}-reject-withdrawal`] ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <XCircle className="h-3.5 w-3.5" />
                                    )}
                                  </Button>
                                </>
                              )}
                              {w.status === "approved" && (
                                <Button variant="ghost" size="sm" className="h-7 text-xs text-blue-600 hover:bg-blue-50 font-medium"
                                  onClick={() => handleWithdrawalAction(w.id, "mark-withdrawal-paid")}
                                  disabled={actionLoading[`wd-${w.id}-mark-withdrawal-paid`]}
                                >
                                  {actionLoading[`wd-${w.id}-mark-withdrawal-paid`] ? (
                                    <Loader2 className="h-3 w-3 animate-spin mr-1" />
                                  ) : (
                                    <Check className="h-3 w-3 mr-1" />
                                  )}
                                  Mark Paid
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Detail View Modal */}
      <PromoterDetailModal
        promoter={selectedPromoter}
        open={isDetailOpen}
        onClose={() => { setIsDetailOpen(false); setSelectedPromoter(null); }}
        onAction={(action) => {
          if (action === "approve" && selectedPromoter) handleApprove(selectedPromoter);
          if (action === "reject" && selectedPromoter) handleRejectOpen(selectedPromoter);
        }}
      />

      {/* Rejection Dialog */}
      <RejectionDialog
        promoter={rejectionTarget}
        open={isRejectionOpen}
        onClose={() => { setIsRejectionOpen(false); setRejectionTarget(null); }}
        onSubmit={handleRejectSubmit}
      />
    </div>
  );
}
