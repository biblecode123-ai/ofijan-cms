"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { adminApi } from "@/lib/api";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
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
import { Pagination } from "@/components/ui/pagination";
import { toast } from "sonner";
import {
  GraduationCap,
  Search,
  RefreshCw,
  Users,
  UserCheck,
  Clock,
  UserX,
  Wallet,
  Loader2,
} from "lucide-react";

interface TutorialStudent {
  id: number;
  name: string;
  email: string;
  phone_number: string | null;
  department: { id: number; name: string } | null;
  status: "active" | "pending" | "expired";
  subscription: {
    id: number;
    status: string;
    start_date: string | null;
    end_date: string | null;
    is_current: boolean;
  } | null;
  payment: {
    id: number;
    status: string;
    amount: string;
    payment_date: string | null;
    reference: string | null;
  } | null;
}

interface Analytics {
  totals: {
    tutorial_students: number;
    active: number;
    pending: number;
    expired: number;
    revenue: number;
  };
  departments: Array<{
    department_id: number;
    department_name: string;
    students: number;
    active: number;
    revenue: number;
  }>;
}

const statusBadge = (status: string) => {
  switch (status) {
    case "active":
      return <Badge className="bg-green-100 text-green-700 hover:bg-green-100">Active</Badge>;
    case "pending":
      return <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100">Pending</Badge>;
    default:
      return <Badge className="bg-slate-100 text-slate-600 hover:bg-slate-100">Expired</Badge>;
  }
};

export default function TutorialStudentsPage() {
  const [students, setStudents] = useState<TutorialStudent[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [departments, setDepartments] = useState<Array<{ id: number; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [departmentId, setDepartmentId] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(t);
  }, [search]);

  const loadDepartments = useCallback(async () => {
    try {
      const res: any = await adminApi.getTutorialStudentsAnalytics();
      const data = res?.data ?? res;
      if (data?.departments) {
        setDepartments(
          data.departments.map((d: any) => ({
            id: d.department_id,
            name: d.department_name,
          }))
        );
        setAnalytics(data);
      }
    } catch {
      // Non-fatal — the table still works without analytics.
    }
  }, []);

  const fetchStudents = useCallback(async () => {
    setFetching(true);
    if (students.length === 0) setLoading(true);
    try {
      const res: any = await adminApi.getTutorialStudents({
        page,
        per_page: 15,
        search: debouncedSearch || undefined,
        department_id: departmentId !== "all" ? Number(departmentId) : undefined,
        status: status as any,
      });
      const list = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
      const meta = res?.meta || (res?.pagination || {});
      setStudents(list);
      setTotal(meta.total ?? list.length);
      setTotalPages(meta.last_page ?? 1);
    } catch (err: any) {
      console.error("[TutorialStudents] Fetch error:", err);
      if (err?.status === 401) toast.error("Authentication required. Please log in again.");
      else if (err?.status === 403) toast.error("You don't have access to tutorial students.");
      else toast.error("Failed to load tutorial students.");
      setStudents([]);
      setTotal(0);
      setTotalPages(1);
    } finally {
      setLoading(false);
      setFetching(false);
    }
  }, [page, debouncedSearch, departmentId, status]);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  const resetPage = (setter: (v: string) => void) => (v: string) => {
    setter(v);
    setPage(1);
  };

  const StatCard = ({
    icon: Icon,
    label,
    value,
    color,
  }: {
    icon: any;
    label: string;
    value: string | number;
    color: string;
  }) => (
    <Card className="border-0 shadow-sm rounded-2xl">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-500 mb-1">{label}</p>
            <p className="text-3xl font-bold text-slate-900">{value}</p>
          </div>
          <div className={`p-3 rounded-xl ${color} text-white`}>
            <Icon className="h-6 w-6" />
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6 p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <GraduationCap className="h-6 w-6 text-purple-600" />
            Tutorial Students
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Students subscribed to the Tutorial Package, clustered by department.
          </p>
        </div>
        <Button variant="outline" onClick={() => { fetchStudents(); loadDepartments(); }} disabled={fetching}>
          {fetching ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
          Refresh
        </Button>
      </div>

      {/* Analytics */}
      {analytics ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <StatCard icon={Users} label="Tutorial Students" value={analytics.totals.tutorial_students} color="bg-purple-500" />
          <StatCard icon={UserCheck} label="Active" value={analytics.totals.active} color="bg-green-500" />
          <StatCard icon={Clock} label="Pending Payments" value={analytics.totals.pending} color="bg-amber-500" />
          <StatCard icon={UserX} label="Expired" value={analytics.totals.expired} color="bg-slate-500" />
          <StatCard icon={Wallet} label="Revenue (ETB)" value={analytics.totals.revenue.toLocaleString()} color="bg-blue-500" />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      )}

      {/* Department clustering */}
      {analytics && analytics.departments.length > 0 && (
        <Card className="border-0 shadow-sm rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">Students by Department</CardTitle>
            <CardDescription>Counts and revenue come from live subscription data.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {analytics.departments.map((d) => (
                <button
                  key={d.department_id}
                  onClick={() => resetPage(setDepartmentId)(String(d.department_id))}
                  className={`text-left rounded-xl border p-4 transition-colors ${
                    departmentId === String(d.department_id)
                      ? "border-purple-400 bg-purple-50"
                      : "border-slate-200 hover:border-purple-300 hover:bg-purple-50/40"
                  }`}
                >
                  <p className="font-medium text-slate-900 truncate">{d.department_name}</p>
                  <p className="text-sm text-slate-500 mt-1">
                    {d.students} student{d.students === 1 ? "" : "s"} · {d.active} active ·{" "}
                    {d.revenue.toLocaleString()} ETB
                  </p>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <Card className="border-0 shadow-sm rounded-2xl">
        <CardContent className="p-4 flex flex-col md:flex-row gap-3 md:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search by name, email, or phone…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={departmentId} onValueChange={resetPage(setDepartmentId)}>
            <SelectTrigger className="w-full md:w-56">
              <SelectValue placeholder="Department" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Departments</SelectItem>
              {departments.map((d) => (
                <SelectItem key={d.id} value={String(d.id)}>
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={status} onValueChange={resetPage(setStatus)}>
            <SelectTrigger className="w-full md:w-44">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="expired">Expired</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="border-0 shadow-sm rounded-2xl overflow-hidden">
        <CardContent className="p-0">
          {loading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : students.length === 0 ? (
            <div className="p-12 text-center">
              <GraduationCap className="h-12 w-12 mx-auto text-slate-300 mb-3" />
              <p className="font-medium text-slate-900">No tutorial students found</p>
              <p className="text-sm text-slate-500 mt-1">
                {debouncedSearch || departmentId !== "all" || status !== "all"
                  ? "Try adjusting your filters."
                  : "No students have purchased the Tutorial Package yet."}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/80">
                  <TableHead className="px-4">Student</TableHead>
                  <TableHead className="px-4 hidden md:table-cell">Phone</TableHead>
                  <TableHead className="px-4">Department</TableHead>
                  <TableHead className="px-4">Status</TableHead>
                  <TableHead className="px-4 hidden lg:table-cell">Payment</TableHead>
                  <TableHead className="px-4 hidden lg:table-cell">Expiry</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {Object.entries(students.reduce((acc, student) => {
                  const dept = student.department?.name || "No department";
                  if (!acc[dept]) acc[dept] = [];
                  acc[dept].push(student);
                  return acc;
                }, {} as Record<string, TutorialStudent[]>)).map(([deptName, deptStudents]) => (
                  <React.Fragment key={deptName}>
                    <TableRow className="bg-slate-50">
                      <TableCell colSpan={6} className="font-semibold text-slate-700 py-2">
                        {deptName}
                      </TableCell>
                    </TableRow>
                    {deptStudents.map((s) => (
                      <TableRow key={s.id} className="hover:bg-slate-50/50">
                        <TableCell className="px-4">
                          <Link href={`/admin/users`} className="font-medium text-slate-900 hover:text-purple-600">
                            {s.name}
                          </Link>
                          <p className="text-xs text-slate-500">{s.email}</p>
                        </TableCell>
                        <TableCell className="px-4 hidden md:table-cell text-sm text-slate-600">
                          {s.phone_number || "—"}
                        </TableCell>
                        <TableCell className="px-4 text-sm">
                          {s.department ? s.department.name : <span className="text-slate-400">No department</span>}
                        </TableCell>
                        <TableCell className="px-4">{statusBadge(s.status)}</TableCell>
                        <TableCell className="px-4 hidden lg:table-cell text-sm">
                          {s.payment ? (
                            <div>
                              <span className="capitalize">{s.payment.status}</span>
                              <p className="text-xs text-slate-500">
                                {Number(s.payment.amount).toLocaleString()} ETB
                                {s.payment.payment_date ? ` · ${s.payment.payment_date}` : ""}
                              </p>
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </TableCell>
                        <TableCell className="px-4 hidden lg:table-cell text-sm text-slate-600">
                          {s.subscription?.end_date || "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </React.Fragment>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center">
          <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} totalItems={total} />
        </div>
      )}
    </div>
  );
}
