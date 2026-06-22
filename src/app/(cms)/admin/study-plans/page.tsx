"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import { studyAdminApi, departmentApi, type StudyPlan, type Department } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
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
import { 
  MoreHorizontal, 
  Search, 
  RefreshCw, 
  Eye, 
  ClipboardList, 
  Calendar, 
  Filter,
  Loader2,
  BookOpen,
  CheckCircle,
  Clock,
  XCircle,
  TrendingUp,
  Plus,
  Trash2,
  Settings,
  User,
  Users
} from "lucide-react";
import { Pagination, PageSizeSelector } from "@/components/ui/pagination";
import { apiCache, debounce } from "@/lib/cache";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export default function StudyPlansPage() {
  const router = useRouter();
  const [plans, setPlans] = useState<StudyPlan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const [stats, setStats] = useState({ total: 0, active: 0, completed: 0, avgProgress: 0 });
  
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filters, setFilters] = useState({
    department: "all",
    purpose: "all",
    status: "all",
    dateRange: "all",
  });
  const [departments, setDepartments] = useState<Department[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<StudyPlan | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const debouncedSetSearch = useMemo(
    () => debounce((value: string) => {
      setDebouncedSearch(value);
      setCurrentPage(1);
    }, 400),
    []
  );

  const fetchPlans = useCallback(async () => {
    setIsFetching(true);
    if (plans.length === 0) setIsLoading(true);

    try {
      const params: Record<string, any> = {
        page: currentPage,
        limit: pageSize,
        q: debouncedSearch,
      };

      if (filters.department !== "all") params.department_id = filters.department;
      if (filters.purpose !== "all") params.purpose = filters.purpose;
      if (filters.status !== "all") params.status = filters.status;
      if (filters.dateRange !== "all") params.days = filters.dateRange;

      const response: any = await studyAdminApi.getPlans(params);
      
      const pagination = response?.pagination ?? {};
      const planList = Array.isArray(response?.data) ? response.data : [];
      const total = pagination.total ?? response?.total ?? planList.length;
      const lastPage = pagination.total_pages ?? response?.last_page ?? (Math.ceil(total / pageSize) || 1);

      setPlans(planList);
      setTotalItems(total);
      setTotalPages(lastPage);

        setStats({
          total,
          active: planList.filter((p: StudyPlan) => p.status === 'active').length,
          completed: planList.filter((p: StudyPlan) => p.status === 'completed').length,
          avgProgress: planList.length > 0 
            ? Math.round(planList.reduce((sum: number, p: any) => sum + (p.progress || 0), 0) / planList.length) 
            : 0,
        });

    } catch (err) {
      console.error("[StudyPlans] Fetch error:", err);
    } finally {
      setIsLoading(false);
      setIsFetching(false);
    }
  }, [currentPage, pageSize, debouncedSearch, filters]);

  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  useEffect(() => {
    departmentApi.getAllSimple().then((data: any) => {
      const list = Array.isArray(data) ? data : data?.data ?? [];
      setDepartments(list);
    }).catch(() => {});
  }, []);

  const handleRefresh = async () => {
    apiCache.invalidatePattern("study-plans");
    await fetchPlans();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await studyAdminApi.deletePlan(deleteTarget.id);
      toast.success("Study plan deleted successfully");
      setDeleteTarget(null);
      apiCache.invalidatePattern("study-plans");
      await fetchPlans();
    } catch (err: any) {
      toast.error(err.message || "Failed to delete study plan");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="flex flex-col space-y-6 max-w-[1600px] mx-auto px-1">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Study Plans</h1>
          <p className="text-slate-500 font-medium text-sm mt-0.5">Monitor and analyze student study journeys</p>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => router.push("/admin/study-plans/settings")}
            className="border-slate-200 text-slate-600 bg-white h-9 px-4 rounded-lg font-semibold hover:bg-slate-50"
          >
            <Settings className="h-4 w-4 mr-2" />
            Settings
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={handleRefresh} 
            disabled={isFetching}
            className="border-slate-200 text-slate-600 bg-white h-9 px-4 rounded-lg font-semibold hover:bg-slate-50"
          >
            <RefreshCw className={cn("h-4 w-4 mr-2", isFetching && "animate-spin")} />
            Refresh
          </Button>
          <Button 
            size="sm" 
            onClick={() => setIsCreateOpen(true)}
            className="bg-[#594fb6] hover:bg-[#4a41a0] text-white shadow-sm h-9 px-4 rounded-lg font-semibold border-none"
          >
            <Plus className="h-4 w-4 mr-2" />
            Create Study Plan
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Plans", value: stats.total, icon: BookOpen, color: "text-slate-600", bg: "bg-slate-50" },
          { label: "Active Plans", value: stats.active, icon: Clock, color: "text-blue-600", bg: "bg-blue-50" },
          { label: "Completed", value: stats.completed, icon: CheckCircle, color: "text-emerald-600", bg: "bg-emerald-50" },
          { label: "Avg. Progress", value: `\${stats.avgProgress}%`, icon: TrendingUp, color: "text-purple-600", bg: "bg-purple-50" },
        ].map((stat, i) => (
          <div key={i} className="bg-white border border-slate-100 rounded-xl p-4 shadow-sm flex items-center gap-4 transition-all hover:shadow-md">
            <div className={cn("p-2 rounded-lg shrink-0", stat.bg)}>
              <stat.icon className={cn("h-5 w-5", stat.color)} />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{stat.label}</p>
              <p className="text-xl font-bold text-slate-900 leading-tight">
                {typeof stat.value === 'number' ? stat.value.toLocaleString() : stat.value}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="sticky top-0 z-20 bg-[#f9fafb]/90 backdrop-blur-md pt-2 pb-4 -mx-1 px-1">
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-2 flex flex-col lg:flex-row items-center gap-2">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search student..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                debouncedSetSearch(e.target.value);
              }}
              className="pl-9 h-10 border-transparent bg-slate-50 focus-visible:bg-white focus-visible:ring-1 focus-visible:ring-[#594fb6]/30 focus-visible:border-[#594fb6]/50 rounded-lg text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            <Select 
              value={filters.purpose} 
              onValueChange={(val) => {
                setFilters(prev => ({ ...prev, purpose: val }));
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="h-10 w-[160px] border-slate-100 bg-slate-50 rounded-lg text-xs font-medium focus:ring-[#594fb6]/20">
                <div className="flex items-center gap-2">
                  <Filter className="h-3.5 w-3.5 text-slate-400" />
                  <SelectValue placeholder="Purpose" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-xl border-slate-200">
                <SelectItem value="all">All Purposes</SelectItem>
                <SelectItem value="Exit Exam">Exit Exam</SelectItem>
                <SelectItem value="Entrance Exam">Entrance Exam</SelectItem>
                <SelectItem value="Final Exam">Final Exam</SelectItem>
                <SelectItem value="Mid Exam">Mid Exam</SelectItem>
                <SelectItem value="Revision">Revision</SelectItem>
                <SelectItem value="Other">Other</SelectItem>
              </SelectContent>
            </Select>

            <Select 
              value={filters.department} 
              onValueChange={(val) => {
                setFilters(prev => ({ ...prev, department: val }));
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="h-10 w-[160px] border-slate-100 bg-slate-50 rounded-lg text-xs font-medium focus:ring-[#594fb6]/20">
                <div className="flex items-center gap-2">
                  <Filter className="h-3.5 w-3.5 text-slate-400" />
                  <SelectValue placeholder="Department" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-xl border-slate-200 max-h-60">
                <SelectItem value="all">All Departments</SelectItem>
                {departments.map((dep) => (
                  <SelectItem key={dep.id} value={String(dep.id)}>{dep.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select 
              value={filters.status} 
              onValueChange={(val) => {
                setFilters(prev => ({ ...prev, status: val }));
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="h-10 w-[140px] border-slate-100 bg-slate-50 rounded-lg text-xs font-medium focus:ring-[#594fb6]/20">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-slate-200">
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>

            <Select 
              value={filters.dateRange} 
              onValueChange={(val) => {
                setFilters(prev => ({ ...prev, dateRange: val }));
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="h-10 w-[140px] border-slate-100 bg-slate-50 rounded-lg text-xs font-medium focus:ring-[#594fb6]/20">
                <Calendar className="h-3.5 w-3.5 text-slate-400 mr-2" />
                <SelectValue placeholder="Date Range" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-slate-200">
                <SelectItem value="all">All Time</SelectItem>
                <SelectItem value="7">Last 7 Days</SelectItem>
                <SelectItem value="30">Last 30 Days</SelectItem>
                <SelectItem value="90">Last 90 Days</SelectItem>
              </SelectContent>
            </Select>

            <div className="h-6 w-px bg-slate-100 mx-1 hidden md:block" />

            <PageSizeSelector 
              value={pageSize} 
              onChange={(val) => {
                setPageSize(val);
                setCurrentPage(1);
              }} 
            />
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-slate-50/50">
              <TableRow className="hover:bg-transparent border-b-slate-100">
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Student</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Department</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Purpose</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Progress</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Status</TableHead>
                <TableHead className="text-right text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 10 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell className="py-3 px-4"><Skeleton className="h-9 w-32" /></TableCell>
                    <TableCell className="py-3 px-4"><Skeleton className="h-5 w-24" /></TableCell>
                    <TableCell className="py-3 px-4"><Skeleton className="h-5 w-20" /></TableCell>
                    <TableCell className="py-3 px-4"><Skeleton className="h-5 w-16" /></TableCell>
                    <TableCell className="py-3 px-4"><Skeleton className="h-5 w-16" /></TableCell>
                    <TableCell className="py-3 px-4 text-right"><Skeleton className="h-8 w-8 ml-auto" /></TableCell>
                  </TableRow>
                ))
              ) : plans.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-64 text-center">
                    <div className="flex flex-col items-center justify-center space-y-3">
                      <div className="p-4 bg-slate-50 rounded-full">
                        <BookOpen className="h-8 w-8 text-slate-300" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-slate-900 font-bold">No study plans found</p>
                        <p className="text-slate-500 text-xs">Try adjusting your filters or search query.</p>
                      </div>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                plans.map((plan) => (
                  <TableRow key={plan.id} className="group hover:bg-slate-50/50 transition-colors">
                    <TableCell className="py-3 px-4">
                      <div className="flex flex-col">
                        <span className="font-semibold text-slate-900 leading-none mb-1">{safeRender(plan.student?.name || "Unknown Student")}</span>
                        <span className="text-xs text-slate-500 leading-none">{safeRender(plan.student?.email || "")}</span>
                      </div>
                    </TableCell>
                    <TableCell className="py-3 px-4">
                      <span className="text-sm text-slate-600 font-medium">{safeRender(plan.department?.name || "N/A")}</span>
                    </TableCell>
                    <TableCell className="py-3 px-4">
                      <Badge variant="outline" className="font-medium px-2 py-0 text-slate-600 border-slate-200">
                        {safeRender(plan.purpose)}
                      </Badge>
                    </TableCell>
                    <TableCell className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="flex-1 h-2 w-24 bg-slate-100 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-[#594fb6] transition-all duration-500" 
                            style={{ width: `\${(plan as any).progress || 0}%` }} 
                          />
                        </div>
                        <span className="text-xs font-bold text-slate-700 w-8 text-right">
                          {`\${(plan as any).progress || 0}%`}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="py-3 px-4">
                      <Badge 
                        className={cn(
                          "font-medium px-2 py-0", 
                          plan.status === 'active' ? "bg-blue-50 text-blue-700 border-blue-100" : 
                          plan.status === 'completed' ? "bg-emerald-50 text-emerald-700 border-emerald-100" : 
                          "bg-rose-50 text-rose-700 border-rose-100"
                        )}
                      >
                        {safeRender(plan.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="py-3 px-4 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" className="h-8 w-8 p-0 opacity-0 group-hover:opacity-100 transition-opacity">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48 rounded-xl shadow-lg border-slate-200">
                          <DropdownMenuLabel className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-3 py-2">Plan Actions</DropdownMenuLabel>
                          <DropdownMenuItem 
                            className="cursor-pointer focus:bg-slate-50"
                            onClick={() => router.push(`/admin/study-plans/\${plan.id}`)}
                          >
                            <Eye className="mr-2 h-4 w-4 text-slate-400" /> View Details
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            className="cursor-pointer focus:bg-slate-50"
                            onClick={() => router.push(`/admin/study-tasks?plan_id=${plan.id}`)}
                          >
                            <ClipboardList className="mr-2 h-4 w-4 text-slate-400" /> View Tasks
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem 
                            className="cursor-pointer focus:bg-rose-50 text-rose-600"
                            onClick={() => setDeleteTarget(plan)}
                          >
                            <Trash2 className="mr-2 h-4 w-4" /> Delete Plan
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        
        {totalPages > 1 && (
          <div className="p-4 border-t border-slate-100">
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

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <DialogContent className="sm:max-w-[425px] rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-destructive">Delete Study Plan</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete the study plan for <strong>{safeRender(deleteTarget?.student?.name)}</strong>?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={isDeleting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Plan Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-[500px] rounded-2xl">
          <DialogHeader>
            <DialogTitle>Create Study Plan</DialogTitle>
            <DialogDescription>
              Navigate to a student profile to create a new study plan, or use bulk generation.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 py-4">
            <Button
              variant="outline"
              className="w-full justify-start h-12 text-sm font-medium"
              onClick={() => {
                setIsCreateOpen(false);
                router.push("/admin/users");
              }}
            >
              <User className="mr-3 h-4 w-4 text-slate-400" />
              Go to Students to create a plan
            </Button>
            <Button
              variant="outline"
              className="w-full justify-start h-12 text-sm font-medium"
              onClick={() => {
                setIsCreateOpen(false);
                toast.info("Bulk generation coming soon!");
              }}
            >
              <Users className="mr-3 h-4 w-4 text-slate-400" />
              Bulk Generate Study Plans
            </Button>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsCreateOpen(false)}>Cancel</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
