"use client";

import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useQuery } from "@tanstack/react-query";
import { fetchApi } from "@/lib/api";
import { toast } from "sonner";
import {
  Send, RefreshCw, Search, MapPin, BookOpen, Clock,
  Eye, DollarSign, Target, GraduationCap, Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Pagination } from "@/components/ui/pagination";
import Link from "next/link";

const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

const statusBadge = (status: string) => {
  const map: Record<string, string> = {
    pending: "bg-amber-50 text-amber-700 border-amber-100",
    matched: "bg-blue-50 text-blue-700 border-blue-100",
    assigned: "bg-emerald-50 text-emerald-700 border-emerald-100",
    completed: "bg-slate-50 text-slate-700 border-slate-100",
    cancelled: "bg-red-50 text-red-700 border-red-100",
  };
  return map[status] || "bg-slate-50 text-slate-700 border-slate-100";
};

export default function TutorRequestsPage() {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedReq, setSelectedReq] = useState<any>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["tutor-requests", page, statusFilter],
    queryFn: () => {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.append("status", statusFilter);
      params.append("page", String(page));
      return fetchApi<any>(`/admin/tutor-requests?${params.toString()}`);
    },
    staleTime: 30_000,
  });

  const requests = data?.requests?.data || data?.requests || [];
  const meta = data?.requests?.meta || data?.meta || {};

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Send className="h-6 w-6 text-[#594fb6]" />
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Tutor Requests</h1>
          </div>
          <p className="text-slate-500 font-medium text-sm mt-0.5">Incoming requests from students seeking tutors</p>
        </div>
      </div>

      <Card>
        <CardContent className="p-4">
          <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
            <SelectTrigger className="w-40 h-10 rounded-lg border-slate-200">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="matched">Matched</SelectItem>
              <SelectItem value="assigned">Assigned</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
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
          ) : requests.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <Send className="h-12 w-12 text-slate-200" />
              <p className="text-slate-900 font-bold">No requests yet</p>
              <p className="text-slate-500 text-sm">Tutor requests from students will appear here</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/50">
                  <TableHead className="py-3 px-4 text-[10px] font-bold text-slate-400 uppercase">Requester</TableHead>
                  <TableHead className="py-3 px-4 text-[10px] font-bold text-slate-400 uppercase">Subject</TableHead>
                  <TableHead className="py-3 px-4 text-[10px] font-bold text-slate-400 uppercase">Grade</TableHead>
                  <TableHead className="py-3 px-4 text-[10px] font-bold text-slate-400 uppercase">Mode</TableHead>
                  <TableHead className="py-3 px-4 text-[10px] font-bold text-slate-400 uppercase">Location</TableHead>
                  <TableHead className="py-3 px-4 text-[10px] font-bold text-slate-400 uppercase">Status</TableHead>
                  <TableHead className="py-3 px-4 text-[10px] font-bold text-slate-400 uppercase">Date</TableHead>
                  <TableHead className="py-3 px-4 text-right text-[10px] font-bold text-slate-400 uppercase">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(Array.isArray(requests) ? requests : []).map((req: any) => (
                  <TableRow key={req.id} className="group hover:bg-slate-50/50 transition-colors">
                    <TableCell className="py-3 px-4">
                      <p className="text-sm font-semibold text-slate-900">{req.requester_full_name}</p>
                      <p className="text-[10px] text-slate-400">{req.requester_phone}</p>
                    </TableCell>
                    <TableCell className="py-3 px-4 text-sm font-medium text-slate-700">{req.subject}</TableCell>
                    <TableCell className="py-3 px-4 text-xs text-slate-500">Grade {req.grade_level}</TableCell>
                    <TableCell className="py-3 px-4">
                      <Badge variant="outline" className="text-[10px] capitalize bg-slate-50">{req.teaching_mode}</Badge>
                    </TableCell>
                    <TableCell className="py-3 px-4 text-xs text-slate-500">
                      {[req.city, req.area].filter(Boolean).join(", ") || "-"}
                    </TableCell>
                    <TableCell className="py-3 px-4">
                      <Badge variant="outline" className={cn("text-[10px] font-medium capitalize", statusBadge(req.status))}>
                        {req.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="py-3 px-4 text-xs text-slate-500">{fmtDate(req.created_at)}</TableCell>
                    <TableCell className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setSelectedReq(req)}>
                          <Eye className="h-3.5 w-3.5 text-slate-400" />
                        </Button>
                        <Link href={`/admin/tutor-marketplace/matching?request_id=${req.id}`}>
                          <Button variant="ghost" size="icon" className="h-7 w-7">
                            <Target className="h-3.5 w-3.5 text-[#594fb6]" />
                          </Button>
                        </Link>
                      </div>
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

      <Dialog open={!!selectedReq} onOpenChange={() => setSelectedReq(null)}>
        <DialogContent className="sm:max-w-[500px] rounded-2xl border-none shadow-2xl">
          {selectedReq && (
            <>
              <DialogHeader>
                <DialogTitle className="text-lg font-bold">Request Details</DialogTitle>
                <DialogDescription>Submitted on {fmtDate(selectedReq.created_at)}</DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-slate-50 rounded-xl p-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Name</p>
                    <p className="text-sm font-bold text-slate-900 mt-0.5">{selectedReq.requester_full_name}</p>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Phone</p>
                    <p className="text-sm font-bold text-slate-900 mt-0.5">{selectedReq.requester_phone}</p>
                  </div>
                </div>
                <div className="bg-slate-50 rounded-xl p-3">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Subject & Grade</p>
                  <p className="text-sm font-bold text-slate-900 mt-0.5">{selectedReq.subject} · Grade {selectedReq.grade_level}</p>
                </div>
                {selectedReq.additional_notes && (
                  <div className="bg-slate-50 rounded-xl p-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Notes</p>
                    <p className="text-sm text-slate-700 mt-0.5">{selectedReq.additional_notes}</p>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
