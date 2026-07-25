"use client";

import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useQuery } from "@tanstack/react-query";
import { fetchApi } from "@/lib/api";
import {
  Radio, RefreshCw, Calendar, Clock, MapPin,
  UserCheck, Users,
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

const fmtDateTime = (d: string) => new Date(d).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

const statusBadge = (status: string) => {
  const map: Record<string, string> = {
    scheduled: "bg-blue-50 text-blue-700 border-blue-100",
    ongoing: "bg-emerald-50 text-emerald-700 border-emerald-100",
    completed: "bg-slate-50 text-slate-700 border-slate-100",
    cancelled: "bg-red-50 text-red-700 border-red-100",
    no_show: "bg-amber-50 text-amber-700 border-amber-100",
  };
  return map[status] || "bg-slate-50 text-slate-700 border-slate-100";
};

export default function SessionsPage() {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["tutor-sessions", page, statusFilter],
    queryFn: () => {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.append("status", statusFilter);
      params.append("page", String(page));
      return fetchApi<any>(`/admin/tutor-sessions?${params.toString()}`);
    },
    staleTime: 30_000,
    enabled: false, // Disabled until backend endpoint is created
  });

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Radio className="h-6 w-6 text-[#594fb6]" />
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Active Sessions</h1>
          </div>
          <p className="text-slate-500 font-medium text-sm mt-0.5">Monitor and manage tutoring sessions</p>
        </div>
      </div>

      <Card>
        <CardContent className="py-12 text-center">
          <Radio className="h-12 w-12 text-slate-200 mx-auto mb-3" />
          <p className="text-slate-900 font-bold">Session Management</p>
          <p className="text-slate-500 text-sm mt-1 max-w-md mx-auto">
            Session tracking will be available once the backend endpoint is connected. 
            Sessions include scheduled, ongoing, completed, and cancelled tutoring sessions.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
