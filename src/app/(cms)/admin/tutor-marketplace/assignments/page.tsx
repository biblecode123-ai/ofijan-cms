"use client";

import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useQuery } from "@tanstack/react-query";
import { fetchApi } from "@/lib/api";
import { toast } from "sonner";
import {
  Target, RefreshCw, CheckCircle2, XCircle, RotateCcw,
  Eye, DollarSign, Calendar, Users, UserCheck, Clock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Pagination } from "@/components/ui/pagination";

const fmtCurr = (v: number) => new Intl.NumberFormat("en-ET", { style: "currency", currency: "ETB", minimumFractionDigits: 0 }).format(v);
const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

const statusBadge = (status: string) => {
  const map: Record<string, string> = {
    active: "bg-emerald-50 text-emerald-700 border-emerald-100",
    completed: "bg-blue-50 text-blue-700 border-blue-100",
    cancelled: "bg-red-50 text-red-700 border-red-100",
    reassigned: "bg-amber-50 text-amber-700 border-amber-100",
  };
  return map[status] || "bg-slate-50 text-slate-700 border-slate-100";
};

export default function AssignmentsPage() {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["tutor-assignments", page, statusFilter],
    queryFn: () => {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.append("status", statusFilter);
      params.append("page", String(page));
      return fetchApi<any>(`/admin/tutor-assignments?${params.toString()}`);
    },
    staleTime: 30_000,
  });

  const assignments = data?.assignments?.data || data?.assignments || [];
  const meta = data?.assignments?.meta || data?.meta || {};

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Target className="h-6 w-6 text-[#594fb6]" />
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Assignment Center</h1>
          </div>
          <p className="text-slate-500 font-medium text-sm mt-0.5">Manage tutor assignments to requests</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} className="border-slate-200 h-9 px-4 rounded-lg font-semibold">
          <RefreshCw className="h-4 w-4 mr-2" /> Refresh
        </Button>
      </div>

      <Card>
        <CardContent className="p-4">
          <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
            <SelectTrigger className="w-40 h-10 rounded-lg border-slate-200">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
              <SelectItem value="reassigned">Reassigned</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-4">
              {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
            </div>
          ) : assignments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <Target className="h-12 w-12 text-slate-200" />
              <p className="text-slate-900 font-bold">No assignments yet</p>
              <p className="text-slate-500 text-sm">Assignments will appear here once tutors are assigned to requests</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/50">
                  <TableHead className="py-3 px-4 text-[10px] font-bold text-slate-400 uppercase">Tutor</TableHead>
                  <TableHead className="py-3 px-4 text-[10px] font-bold text-slate-400 uppercase">Request</TableHead>
                  <TableHead className="py-3 px-4 text-[10px] font-bold text-slate-400 uppercase">Rate</TableHead>
                  <TableHead className="py-3 px-4 text-[10px] font-bold text-slate-400 uppercase">Start</TableHead>
                  <TableHead className="py-3 px-4 text-[10px] font-bold text-slate-400 uppercase">Status</TableHead>
                  <TableHead className="py-3 px-4 text-[10px] font-bold text-slate-400 uppercase">Assigned By</TableHead>
                  <TableHead className="py-3 px-4 text-right text-[10px] font-bold text-slate-400 uppercase">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(Array.isArray(assignments) ? assignments : []).map((a: any) => (
                  <TableRow key={a.id} className="group hover:bg-slate-50/50 transition-colors">
                    <TableCell className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <Avatar className="h-7 w-7 border border-slate-100">
                          <AvatarFallback className="bg-[#594fb6]/10 text-[#594fb6] text-[10px] font-bold">
                            {(a.tutor?.user?.name || "?").charAt(0)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-sm font-semibold text-slate-900">{a.tutor?.user?.name || "Unknown"}</span>
                      </div>
                    </TableCell>
                    <TableCell className="py-3 px-4">
                      <p className="text-sm text-slate-700">{a.request?.requester_full_name || `#${a.tutor_request_id}`}</p>
                      <p className="text-[10px] text-slate-400">{a.request?.subject || ""}</p>
                    </TableCell>
                    <TableCell className="py-3 px-4 font-bold text-slate-900 text-sm">{a.agreed_hourly_rate ? fmtCurr(a.agreed_hourly_rate) : "-"}</TableCell>
                    <TableCell className="py-3 px-4 text-xs text-slate-500">{a.start_date ? fmtDate(a.start_date) : "-"}</TableCell>
                    <TableCell className="py-3 px-4">
                      <Badge variant="outline" className={cn("text-[10px] font-medium", statusBadge(a.status))}>{a.status}</Badge>
                    </TableCell>
                    <TableCell className="py-3 px-4 text-xs text-slate-500">{a.assigned_by?.name || "Admin"}</TableCell>
                    <TableCell className="py-3 px-4 text-right">
                      <Button variant="ghost" size="icon" className="h-7 w-7">
                        <Eye className="h-3.5 w-3.5 text-slate-400" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {meta?.last_page > 1 && (
        <div className="flex justify-center">
          <Pagination currentPage={page} totalPages={meta.last_page} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
}
