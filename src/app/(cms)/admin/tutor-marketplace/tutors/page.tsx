"use client";

import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useQuery } from "@tanstack/react-query";
import { fetchApi } from "@/lib/api";
import { toast } from "sonner";
import {
  Users, RefreshCw, Search, Star, MapPin, BookOpen,
  DollarSign, Power, PowerOff, Eye, GraduationCap,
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

export default function ApprovedTutorsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [modeFilter, setModeFilter] = useState("all");

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["tutor-marketplace", "tutors", page, search, modeFilter],
    queryFn: () => {
      const params = new URLSearchParams();
      if (search) params.append("q", search);
      if (modeFilter !== "all") params.append("teaching_mode", modeFilter);
      params.append("page", String(page));
      return fetchApi<any>(`/admin/tutors?${params.toString()}`);
    },
    staleTime: 30_000,
  });

  const handleToggleStatus = async (id: number, currentStatus: string) => {
    const action = currentStatus === "active" ? "deactivate" : "reactivate";
    try {
      await fetchApi(`/admin/tutors/${id}/${action}`, { method: "POST" });
      toast.success(currentStatus === "active" ? "Tutor deactivated" : "Tutor reactivated");
      refetch();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update status");
    }
  };

  const tutors = data?.tutors?.data || data?.tutors || [];
  const meta = data?.tutors?.meta || data?.meta || {};

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Users className="h-6 w-6 text-[#594fb6]" />
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Approved Tutors</h1>
          </div>
          <p className="text-slate-500 font-medium text-sm mt-0.5">Manage active and inactive tutor profiles</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} className="border-slate-200 h-9 px-4 rounded-lg font-semibold">
          <RefreshCw className="h-4 w-4 mr-2" /> Refresh
        </Button>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input placeholder="Search by name or location..." value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                className="pl-9 h-10 rounded-lg border-slate-200" />
            </div>
            <Select value={modeFilter} onValueChange={(v) => { setModeFilter(v); setPage(1); }}>
              <SelectTrigger className="w-36 h-10 rounded-lg border-slate-200">
                <SelectValue placeholder="Teaching Mode" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Modes</SelectItem>
                <SelectItem value="online">Online</SelectItem>
                <SelectItem value="physical">Physical</SelectItem>
                <SelectItem value="both">Both</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-4">
              {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
            </div>
          ) : tutors.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <Users className="h-12 w-12 text-slate-200" />
              <p className="text-slate-900 font-bold">No tutors found</p>
              <p className="text-slate-500 text-sm">Approved tutors will appear here once applications are processed</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/50">
                  <TableHead className="py-3 px-4 text-[10px] font-bold text-slate-400 uppercase">Tutor</TableHead>
                  <TableHead className="py-3 px-4 text-[10px] font-bold text-slate-400 uppercase">Subjects</TableHead>
                  <TableHead className="py-3 px-4 text-[10px] font-bold text-slate-400 uppercase">Mode</TableHead>
                  <TableHead className="py-3 px-4 text-[10px] font-bold text-slate-400 uppercase">Rate</TableHead>
                  <TableHead className="py-3 px-4 text-[10px] font-bold text-slate-400 uppercase">Rating</TableHead>
                  <TableHead className="py-3 px-4 text-[10px] font-bold text-slate-400 uppercase">Location</TableHead>
                  <TableHead className="py-3 px-4 text-[10px] font-bold text-slate-400 uppercase">Status</TableHead>
                  <TableHead className="py-3 px-4 text-right text-[10px] font-bold text-slate-400 uppercase">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(Array.isArray(tutors) ? tutors : []).map((tutor: any) => (
                  <TableRow key={tutor.id} className="group hover:bg-slate-50/50 transition-colors">
                    <TableCell className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-8 w-8 border border-slate-100">
                          <AvatarFallback className="bg-[#594fb6]/10 text-[#594fb6] text-xs font-bold">
                            {(tutor.user?.name || "?").charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{tutor.user?.name || "Unknown"}</p>
                          <p className="text-[10px] text-slate-400">{tutor.education_level || "N/A"}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="py-3 px-4">
                      <div className="flex flex-wrap gap-1">
                        {(tutor.subjects || []).slice(0, 2).map((s: any, i: number) => (
                          <span key={i} className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-medium">
                            {s.subject_name || s}
                          </span>
                        ))}
                        {(tutor.subjects?.length || 0) > 2 && (
                          <span className="text-[10px] text-slate-400">+{tutor.subjects.length - 2}</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="py-3 px-4">
                      <Badge variant="outline" className="text-[10px] capitalize bg-slate-50">{tutor.teaching_mode || "both"}</Badge>
                    </TableCell>
                    <TableCell className="py-3 px-4 font-bold text-slate-900 text-sm">
                      {tutor.hourly_rate ? fmtCurr(tutor.hourly_rate) : "-"}
                    </TableCell>
                    <TableCell className="py-3 px-4">
                      <div className="flex items-center gap-1">
                        <Star className="h-3 w-3 text-amber-400" />
                        <span className="text-sm font-bold text-slate-900">{tutor.average_rating || "0"}</span>
                      </div>
                    </TableCell>
                    <TableCell className="py-3 px-4 text-xs text-slate-500">
                      {[tutor.city, tutor.area].filter(Boolean).join(", ") || "-"}
                    </TableCell>
                    <TableCell className="py-3 px-4">
                      <Badge variant="outline" className={cn(
                        "text-[10px] font-medium",
                        tutor.status === "active" ? "bg-emerald-50 text-emerald-700 border-emerald-100" : "bg-slate-50 text-slate-700 border-slate-100"
                      )}>{tutor.status}</Badge>
                    </TableCell>
                    <TableCell className="py-3 px-4 text-right">
                      <Button variant="ghost" size="icon" className="h-7 w-7"
                        onClick={() => handleToggleStatus(tutor.id, tutor.status)}>
                        {tutor.status === "active"
                          ? <PowerOff className="h-3.5 w-3.5 text-red-400" />
                          : <Power className="h-3.5 w-3.5 text-emerald-400" />}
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
