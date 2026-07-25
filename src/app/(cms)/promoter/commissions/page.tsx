"use client";

import React, { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Pagination, PageSizeSelector } from "@/components/ui/pagination";
import { Trophy, RefreshCw, Filter, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePromoterCommissions } from "@/lib/hooks/use-promoter-dashboard";
import type { CommissionItem } from "@/lib/hooks/use-promoter-dashboard";

const fmtCurr = (v: number) => new Intl.NumberFormat("en-ET", { style: "currency", currency: "ETB", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(v);

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-100",
  approved: "bg-blue-50 text-blue-700 border-blue-100",
  paid: "bg-emerald-50 text-emerald-700 border-emerald-100",
  rejected: "bg-red-50 text-red-700 border-red-100",
};

export default function PromoterCommissionsPage() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");

  const filters: Record<string, any> = {};
  if (statusFilter !== "all") filters.status = statusFilter;
  if (typeFilter !== "all") filters.type = typeFilter;

  const { data, isLoading, refetch } = usePromoterCommissions(filters, page, pageSize);
  const commissions = data?.data || [];
  const meta = data?.meta;

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Trophy className="h-6 w-6 text-[#594fb6]" />
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Commission History</h1>
          </div>
          <p className="text-slate-500 font-medium text-sm mt-0.5">Track all your commissions — pending, approved, and paid</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} className="border-slate-200 h-9 px-4 rounded-lg font-semibold">
          <RefreshCw className="h-4 w-4 mr-2" /> Refresh
        </Button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-3 flex flex-wrap items-center gap-3">
        <Filter className="h-4 w-4 text-slate-400" />
        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
          <SelectTrigger className="h-9 w-[130px] border-slate-100 bg-slate-50 rounded-lg text-xs"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="paid">Paid</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
          </SelectContent>
        </Select>
        <Select value={typeFilter} onValueChange={(v) => { setTypeFilter(v); setPage(1); }}>
          <SelectTrigger className="h-9 w-[130px] border-slate-100 bg-slate-50 rounded-lg text-xs"><SelectValue placeholder="Type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="premium">Premium</SelectItem>
            <SelectItem value="ad">Ad Revenue</SelectItem>
            <SelectItem value="bonus">Bonus</SelectItem>
            <SelectItem value="adjustment">Adjustment</SelectItem>
          </SelectContent>
        </Select>
        <div className="ml-auto"><PageSizeSelector value={pageSize} onChange={(v) => { setPageSize(v); setPage(1); }} /></div>
      </div>

      {/* Table */}
      <Card>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-slate-50/50">
              <TableRow className="hover:bg-transparent border-b-slate-100">
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Date</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Type</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Description</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">User</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4 text-right">Amount</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading
                ? Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>{Array.from({ length: 6 }).map((_, j) => <TableCell key={j} className="py-3 px-4"><Skeleton className="h-5 w-full" /></TableCell>)}</TableRow>
                  ))
                : !commissions.length
                ? <TableRow><TableCell colSpan={6} className="h-48 text-center"><div className="flex flex-col items-center gap-2"><Trophy className="h-6 w-6 text-slate-300" /><p className="text-slate-500 text-sm">No commissions found</p></div></TableCell></TableRow>
                : commissions.map((c: CommissionItem) => (
                    <TableRow key={c.id} className="hover:bg-slate-50/50 transition-colors">
                      <TableCell className="py-3 px-4 text-xs text-slate-500">{c.created_at ? new Date(c.created_at).toLocaleDateString() : "—"}</TableCell>
                      <TableCell className="py-3 px-4">
                        <Badge variant="outline" className="text-[10px] font-semibold bg-slate-50 capitalize">{c.type}</Badge>
                      </TableCell>
                      <TableCell className="py-3 px-4 text-xs text-slate-600 max-w-[200px] truncate">{c.description || "—"}</TableCell>
                      <TableCell className="py-3 px-4 text-xs text-slate-600">{c.user_name || "—"}</TableCell>
                      <TableCell className="py-3 px-4 text-right font-bold text-sm text-slate-900">{fmtCurr(c.amount)}</TableCell>
                      <TableCell className="py-3 px-4">
                        <Badge variant="outline" className={cn("text-[10px] font-semibold capitalize", STATUS_STYLES[c.status] || "bg-slate-50")}>
                          {c.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        </div>
        {meta && meta.last_page > 1 && (
          <div className="p-4 border-t border-slate-100">
            <Pagination currentPage={page} totalPages={meta.last_page} totalItems={meta.total} pageSize={meta.per_page} onPageChange={setPage} />
          </div>
        )}
      </Card>
    </div>
  );
}
