"use client";

import React, { useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchApi } from "@/lib/api";
import { toast } from "sonner";
import {
  FileText, RefreshCw, Search, CheckCircle2, XCircle,
  Eye, Loader2, AlertTriangle, Clock, ArrowLeft, GraduationCap,
  MapPin, BookOpen, DollarSign, Globe, Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Pagination } from "@/components/ui/pagination";

const fmtCurr = (v: number) => new Intl.NumberFormat("en-ET", { style: "currency", currency: "ETB", minimumFractionDigits: 0 }).format(v);
const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

const statusBadge = (status: string) => {
  const map: Record<string, string> = {
    pending: "bg-amber-50 text-amber-700 border-amber-100",
    approved: "bg-emerald-50 text-emerald-700 border-emerald-100",
    rejected: "bg-red-50 text-red-700 border-red-100",
  };
  return map[status] || "bg-slate-50 text-slate-700 border-slate-100";
};

export default function TutorApplicationsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["tutor-applications", page, statusFilter, searchQuery],
    queryFn: () => {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.append("status", statusFilter);
      if (searchQuery) params.append("q", searchQuery);
      params.append("page", String(page));
      params.append("per_page", "15");
      return fetchApi<any>(`/admin/tutor-applications?${params.toString()}`);
    },
    staleTime: 30_000,
  });

  const approveMutation = useMutation({
    mutationFn: (id: number) => fetchApi(`/admin/tutor-applications/${id}/approve`, { method: "POST" }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["tutor-applications"] }); toast.success("Application approved"); },
    onError: (err: any) => toast.error(err?.message || "Failed to approve"),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      fetchApi(`/admin/tutor-applications/${id}/reject`, { method: "POST", body: JSON.stringify({ admin_notes: reason }) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["tutor-applications"] }); toast.success("Application rejected"); },
    onError: (err: any) => toast.error(err?.message || "Failed to reject"),
  });

  const [selectedApp, setSelectedApp] = useState<any>(null);
  const [rejectDialog, setRejectDialog] = useState<{ open: boolean; id: number }>({ open: false, id: 0 });
  const [rejectReason, setRejectReason] = useState("");

  const apps = data?.applications || [];
  const meta = data?.meta || {};

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <FileText className="h-6 w-6 text-[#594fb6]" />
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Tutor Applications</h1>
          </div>
          <p className="text-slate-500 font-medium text-sm mt-0.5">Review and manage tutor applications</p>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input placeholder="Search by name or email..." value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
                className="pl-9 h-10 rounded-lg border-slate-200" />
            </div>
            <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
              <SelectTrigger className="w-36 h-10 rounded-lg border-slate-200">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-4">
              {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
            </div>
          ) : apps.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <FileText className="h-12 w-12 text-slate-200" />
              <p className="text-slate-900 font-bold">No applications found</p>
              <p className="text-slate-500 text-sm">Applications from users wanting to become tutors will appear here</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/50">
                  <TableHead className="py-3 px-4 text-[10px] font-bold text-slate-400 uppercase">Applicant</TableHead>
                  <TableHead className="py-3 px-4 text-[10px] font-bold text-slate-400 uppercase">Subjects</TableHead>
                  <TableHead className="py-3 px-4 text-[10px] font-bold text-slate-400 uppercase">Mode</TableHead>
                  <TableHead className="py-3 px-4 text-[10px] font-bold text-slate-400 uppercase">Rate</TableHead>
                  <TableHead className="py-3 px-4 text-[10px] font-bold text-slate-400 uppercase">Status</TableHead>
                  <TableHead className="py-3 px-4 text-[10px] font-bold text-slate-400 uppercase">Date</TableHead>
                  <TableHead className="py-3 px-4 text-right text-[10px] font-bold text-slate-400 uppercase">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {apps.map((app: any) => (
                  <TableRow key={app.id} className="group hover:bg-slate-50/50 transition-colors">
                    <TableCell className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-8 w-8 border border-slate-100">
                          <AvatarFallback className="bg-[#594fb6]/10 text-[#594fb6] text-xs font-bold">
                            {(app.full_name || "?").charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{app.full_name}</p>
                          <p className="text-[10px] text-slate-400">{app.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="py-3 px-4">
                      <div className="flex flex-wrap gap-1">
                        {(app.subjects || []).slice(0, 2).map((s: string, i: number) => (
                          <span key={i} className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-medium">{s}</span>
                        ))}
                        {(app.subjects?.length || 0) > 2 && (
                          <span className="text-[10px] text-slate-400">+{app.subjects.length - 2}</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="py-3 px-4">
                      <Badge variant="outline" className="text-[10px] capitalize bg-slate-50">{app.teaching_mode}</Badge>
                    </TableCell>
                    <TableCell className="py-3 px-4">
                      <span className="text-sm font-bold text-slate-900">{app.hourly_rate ? fmtCurr(app.hourly_rate) : "-"}</span>
                    </TableCell>
                    <TableCell className="py-3 px-4">
                      <Badge variant="outline" className={cn("text-[10px] font-medium capitalize", statusBadge(app.status))}>
                        {app.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="py-3 px-4 text-xs text-slate-500">{fmtDate(app.created_at)}</TableCell>
                    <TableCell className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7"
                          onClick={() => setSelectedApp(app)}>
                          <Eye className="h-3.5 w-3.5 text-slate-400" />
                        </Button>
                        {app.status === "pending" && (
                          <>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                              onClick={() => approveMutation.mutate(app.id)}>
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-red-600 hover:text-red-700 hover:bg-red-50"
                              onClick={() => { setRejectDialog({ open: true, id: app.id }); setRejectReason(""); }}>
                              <XCircle className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        )}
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

      {/* Detail Dialog */}
      <Dialog open={!!selectedApp} onOpenChange={() => setSelectedApp(null)}>
        <DialogContent className="sm:max-w-[600px] max-h-[85vh] overflow-y-auto rounded-2xl border-none shadow-2xl">
          {selectedApp && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-3">
                  <Avatar className="h-12 w-12 border-2 border-[#594fb6]/20">
                    <AvatarFallback className="bg-[#594fb6]/10 text-[#594fb6] font-bold">
                      {(selectedApp.full_name || "?").charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <DialogTitle className="text-lg font-bold">{selectedApp.full_name}</DialogTitle>
                    <DialogDescription>{selectedApp.email} · {selectedApp.phone}</DialogDescription>
                  </div>
                </div>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-slate-50 rounded-xl p-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Status</p>
                    <Badge variant="outline" className={cn("mt-1 text-xs", statusBadge(selectedApp.status))}>
                      {selectedApp.status}
                    </Badge>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Teaching Mode</p>
                    <p className="text-sm font-bold text-slate-900 capitalize mt-1">{selectedApp.teaching_mode}</p>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Hourly Rate</p>
                    <p className="text-sm font-bold text-slate-900 mt-1">{selectedApp.hourly_rate ? fmtCurr(selectedApp.hourly_rate) : "Not set"}</p>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Min Session</p>
                    <p className="text-sm font-bold text-slate-900 mt-1">{selectedApp.min_session_duration_minutes || 60} min</p>
                  </div>
                </div>

                {selectedApp.subjects?.length > 0 && (
                  <div className="bg-slate-50 rounded-xl p-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase mb-2">Subjects</p>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedApp.subjects.map((s: string, i: number) => (
                        <span key={i} className="text-xs bg-white text-slate-700 px-2 py-1 rounded-md border border-slate-200">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {selectedApp.grade_levels?.length > 0 && (
                  <div className="bg-slate-50 rounded-xl p-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase mb-2">Grade Levels</p>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedApp.grade_levels.map((g: string, i: number) => (
                        <span key={i} className="text-xs bg-white text-slate-700 px-2 py-1 rounded-md border border-slate-200">
                          Grade {g}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {(selectedApp.city || selectedApp.area) && (
                  <div className="bg-slate-50 rounded-xl p-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Location</p>
                    <p className="text-sm text-slate-700">
                      {[selectedApp.city, selectedApp.area, selectedApp.country].filter(Boolean).join(", ")}
                    </p>
                  </div>
                )}

                {selectedApp.education_level && (
                  <div className="bg-slate-50 rounded-xl p-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Education</p>
                    <p className="text-sm text-slate-700">
                      {[selectedApp.education_level, selectedApp.field_of_study, selectedApp.university].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                )}

                {selectedApp.admin_notes && (
                  <div className="bg-amber-50 rounded-xl p-3 border border-amber-100">
                    <p className="text-[10px] font-bold text-amber-600 uppercase mb-1">Admin Notes</p>
                    <p className="text-sm text-amber-800">{selectedApp.admin_notes}</p>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={rejectDialog.open} onOpenChange={() => setRejectDialog({ open: false, id: 0 })}>
        <DialogContent className="sm:max-w-[450px] rounded-2xl border-none shadow-2xl">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-full bg-red-50"><AlertTriangle className="h-5 w-5 text-red-600" /></div>
              <div>
                <DialogTitle className="text-lg font-bold">Reject Application</DialogTitle>
                <DialogDescription>Provide a reason for rejection</DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <div className="space-y-3">
            <Label className="text-xs font-bold text-slate-700">Reason</Label>
            <Textarea value={rejectReason} onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Explain why this application is being rejected..."
              className="rounded-lg border-slate-200 min-h-[100px] resize-none" />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRejectDialog({ open: false, id: 0 })} className="rounded-lg">Cancel</Button>
            <Button onClick={() => { rejectMutation.mutate({ id: rejectDialog.id, reason: rejectReason }); setRejectDialog({ open: false, id: 0 }); }}
              disabled={!rejectReason.trim() || rejectMutation.isPending}
              className="bg-red-600 hover:bg-red-700 text-white rounded-lg border-none">
              {rejectMutation.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
