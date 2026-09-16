"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Pagination, PageSizeSelector } from "@/components/ui/pagination";
import {
  Users, Search, Filter, Crown, Phone, Building2,
  DownloadCloud, Calendar, RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { usePromoterUsers } from "@/lib/hooks/use-promoter-dashboard";
import type { ReferredUser } from "@/lib/hooks/use-promoter-dashboard";

export default function PromoterUsersPage() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [subFilter, setSubFilter] = useState("all");

  useEffect(() => {
    const t = setTimeout(() => { setDebouncedSearch(search); setPage(1); }, 400);
    return () => clearTimeout(t);
  }, [search]);

  const filters: Record<string, any> = {};
  if (debouncedSearch) filters.q = debouncedSearch;
  if (subFilter !== "all") filters.subscription = subFilter;

  const { data, isLoading } = usePromoterUsers(filters, page, pageSize);
  const users = data?.data || [];
  const meta = data?.meta;

  const handleExport = useCallback(() => {
    if (!users.length) return;
    const csv = [["Name","Email","Phone","University","Department","Status","Registration Date","Revenue"].join(","),
      ...users.map(u => [`"${u.name}"`,`"${u.email}"`,`"${u.phone||""}"`,`"${u.university_name||u.university||""}"`,`"${u.department||""}"`,u.subscription_status,u.registration_date?new Date(u.registration_date).toLocaleDateString():"",u.revenue_generated].join(","))].join("\n");
    const b = new Blob([csv], {type:"text/csv;charset=utf-8"}); const a = document.createElement("a"); a.href=URL.createObjectURL(b); a.download="my-users.csv"; a.click();
  }, [users]);

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Users className="h-6 w-6 text-[#594fb6]" />
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">My Users</h1>
          </div>
          <p className="text-slate-500 font-medium text-sm mt-0.5">Students who registered through your referral links</p>
        </div>
        <Button variant="outline" size="sm" className="h-9 px-4 rounded-lg font-semibold" onClick={handleExport} disabled={!users.length}>
          <DownloadCloud className="h-4 w-4 mr-2" /> Export CSV
        </Button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-3 flex flex-col lg:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input placeholder="Search by name or phone..." value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-10 border-transparent bg-slate-50 focus-visible:bg-white focus-visible:ring-1 focus-visible:ring-[#594fb6]/30 rounded-lg text-sm" />
        </div>
        <div className="flex items-center gap-2 w-full lg:w-auto">
          <Select value={subFilter} onValueChange={(v) => { setSubFilter(v); setPage(1); }}>
            <SelectTrigger className="h-10 w-[120px] border-slate-100 bg-slate-50 rounded-lg text-xs"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="premium">Premium</SelectItem>
              <SelectItem value="free">Free</SelectItem>
            </SelectContent>
          </Select>
          <PageSizeSelector value={pageSize} onChange={(v) => { setPageSize(v); setPage(1); }} />
        </div>
      </div>

      {/* Table */}
      <Card>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-slate-50/50">
              <TableRow className="hover:bg-transparent border-b-slate-100">
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Student</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Contact</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">University</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Department</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Subscription</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Registered</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4 text-right">Revenue</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading
                ? Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>{Array.from({ length: 7 }).map((_, j) => <TableCell key={j} className="py-3 px-4"><Skeleton className="h-5 w-full" /></TableCell>)}</TableRow>
                  ))
                : !users.length
                ? <TableRow><TableCell colSpan={7} className="h-48 text-center"><div className="flex flex-col items-center gap-2"><Users className="h-6 w-6 text-slate-300" /><p className="text-slate-500 text-sm">No users yet. Start sharing your referral link!</p></div></TableCell></TableRow>
                : users.map((u: ReferredUser) => (
                    <TableRow key={u.id} className="hover:bg-slate-50/50 transition-colors">
                      <TableCell className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8 border border-slate-100">
                            <AvatarFallback className="bg-[#594fb6]/10 text-[#594fb6] font-semibold text-xs">{u.name?.charAt(0)?.toUpperCase() || "?"}</AvatarFallback>
                          </Avatar>
                          <div className="min-w-0"><p className="font-semibold text-slate-900 text-sm truncate">{u.name}</p><p className="text-[10px] text-slate-400 truncate">{u.email}</p></div>
                        </div>
                      </TableCell>
                      <TableCell className="py-3 px-4">
                        {u.phone ? <span className="flex items-center gap-1.5 text-xs text-slate-600"><Phone className="h-3 w-3 text-slate-400" />{u.phone}</span> : <span className="text-xs text-slate-400">—</span>}
                      </TableCell>
                      <TableCell className="py-3 px-4 text-xs text-slate-600 truncate max-w-[120px]">{u.university_name || u.university || "—"}</TableCell>
                      <TableCell className="py-3 px-4 text-xs text-slate-600">{u.department || "—"}</TableCell>
                      <TableCell className="py-3 px-4">
                        {u.subscription_status === "premium"
                          ? <Badge className="bg-amber-50 text-amber-700 border-amber-100 font-medium text-[10px]"><Crown className="h-2.5 w-2.5 mr-1" /> Premium</Badge>
                          : <Badge variant="outline" className="text-slate-500 text-[10px]">Free</Badge>}
                      </TableCell>
                      <TableCell className="py-3 px-4 text-xs text-slate-500">{u.registration_date ? new Date(u.registration_date).toLocaleDateString() : "—"}</TableCell>
                      <TableCell className="py-3 px-4 text-right font-bold text-sm text-slate-900">{u.revenue_generated?.toLocaleString() || "0"} ETB</TableCell>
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
