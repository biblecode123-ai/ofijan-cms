"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import { studyAdminApi, departmentApi, type Department } from "@/lib/api";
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
  AlertTriangle,
  Search,
  RefreshCw,
  Eye,
  Users,
  Calendar,
  Filter,
  Loader2,
  TrendingUp,
  ShieldAlert,
  CheckCircle,
  Clock,
  AlertCircle,
  XCircle,
  BookOpen,
  FileWarning,
  MoreHorizontal,
} from "lucide-react";
import { Pagination, PageSizeSelector } from "@/components/ui/pagination";
import { apiCache, debounce } from "@/lib/cache";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export interface AtRiskStudent {
  id: string;
  name: string;
  email: string;
  department?: { id: number; name: string };
  plan_count: number;
  completed_tasks: number;
  missed_tasks: number;
  total_tasks: number;
  avg_score: number;
  risk_score: number;
}

export default function StudyAtRiskPage() {
  const router = useRouter();
  const [students, setStudents] = useState<AtRiskStudent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const [stats, setStats] = useState({ total: 0, highRisk: 0, avgRiskScore: 0, avgProgress: 0 });
  
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filters, setFilters] = useState({
    department: "all",
    dateRange: "all",
    riskLevel: "all",
  });
  const [departments, setDepartments] = useState<Department[]>([]);

  const debouncedSetSearch = useMemo(
    () => debounce((value: string) => {
      setDebouncedSearch(value);
      setCurrentPage(1);
    }, 400),
    []
  );

  const fetchStudents = useCallback(async () => {
    setIsFetching(true);
    if (students.length === 0) setIsLoading(true);

    try {
      const params: Record<string, any> = {
        page: currentPage,
        limit: pageSize,
        q: debouncedSearch,
      };

      if (filters.department !== "all") params.department_id = filters.department;
      if (filters.dateRange !== "all") params.days = filters.dateRange;
      if (filters.riskLevel !== "all") {
        const riskLevels = {
          "critical": "80",
          "high": "60",
          "medium": "40",
        };
        params.risk_score = riskLevels[filters.riskLevel as keyof typeof riskLevels];
      }

      const response: any = await studyAdminApi.getAtRiskStudents(params);
      
      const pagination = response?.pagination ?? {};
      const studentList = Array.isArray(response?.data) ? response.data : [];
      const total = pagination.total ?? response?.total ?? studentList.length;
      const lastPage = pagination.total_pages ?? response?.last_page ?? (Math.ceil(total / pageSize) || 1);

      setStudents(studentList);
      setTotalItems(total);
      setTotalPages(lastPage);

      const avgRisk = studentList.reduce((sum: number, s: AtRiskStudent) => sum + s.risk_score, 0) / (studentList.length || 1);
      const avgProgress = studentList.reduce((sum: number, s: AtRiskStudent) => sum + (s.completed_tasks / s.total_tasks * 100 || 0), 0) / (studentList.length || 1);
      const highRisk = studentList.filter((s: AtRiskStudent) => s.risk_score >= 80).length;

      setStats({
        total,
        highRisk,
        avgRiskScore: Math.round(avgRisk),
        avgProgress: Math.round(avgProgress),
      });

    } catch (err) {
      console.error("[StudyAtRisk] Fetch error:", err);
      toast.error((err as Error)?.message || "Failed to load at-risk students");
    } finally {
      setIsLoading(false);
      setIsFetching(false);
    }
  }, [currentPage, pageSize, debouncedSearch, filters]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  useEffect(() => {
    departmentApi.getAllSimple().then((data: any) => {
      const list = Array.isArray(data) ? data : data?.data ?? [];
      setDepartments(list);
    }).catch(() => {});
  }, []);

  const handleRefresh = async () => {
    apiCache.invalidatePattern("study-at-risk");
    await fetchStudents();
  };

  const getRiskColor = (score: number) => {
    if (score >= 80) return "bg-red-50 text-red-700 border-red-200";
    if (score >= 60) return "bg-orange-50 text-orange-700 border-orange-200";
    if (score >= 40) return "bg-yellow-50 text-yellow-700 border-yellow-200";
    return "bg-green-50 text-green-700 border-green-200";
  };

  const getRiskLabel = (score: number) => {
    if (score >= 80) return "Critical";
    if (score >= 60) return "High";
    if (score >= 40) return "Medium";
    return "Low";
  };

  const getProgressColor = (progress: number) => {
    if (progress >= 80) return "bg-green-500";
    if (progress >= 50) return "bg-blue-500";
    if (progress >= 20) return "bg-yellow-500";
    return "bg-red-500";
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-green-600 font-bold";
    if (score >= 60) return "text-blue-600";
    if (score >= 40) return "text-yellow-600";
    return "text-red-600 font-semibold";
  };

  const getPriorityIcon = (score: number) => {
    if (score >= 80) return AlertTriangle;
    if (score >= 60) return AlertCircle;
    if (score >= 40) return Clock;
    return CheckCircle;
  };

  return (
    <div className="flex flex-col space-y-6 max-w-[1600px] mx-auto px-1">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">At-Risk Students</h1>
          <p className="text-slate-500 font-medium text-sm mt-0.5">Identify and monitor students who need additional support</p>
        </div>
        <div className="flex items-center gap-2">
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
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Students", value: stats.total, icon: Users, color: "text-slate-600", bg: "bg-slate-50" },
          { label: "High Risk", value: stats.highRisk, icon: AlertTriangle, color: "text-red-600", bg: "bg-red-50" },
          { label: "Avg Risk Score", value: `${stats.avgRiskScore}%`, icon: ShieldAlert, color: "text-orange-600", bg: "bg-orange-50" },
          { label: "Avg Progress", value: `${stats.avgProgress}%`, icon: TrendingUp, color: "text-blue-600", bg: "bg-blue-50" },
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
              placeholder="Search by name..."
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

            <Select 
              value={filters.riskLevel} 
              onValueChange={(val) => {
                setFilters(prev => ({ ...prev, riskLevel: val }));
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="h-10 w-[140px] border-slate-100 bg-slate-50 rounded-lg text-xs font-medium focus:ring-[#594fb6]/20">
                <AlertTriangle className="h-3.5 w-3.5 text-slate-400 mr-2" />
                <SelectValue placeholder="Risk Level" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-slate-200">
                <SelectItem value="all">All Risk Levels</SelectItem>
                <SelectItem value="critical">Critical (80+)</SelectItem>
                <SelectItem value="high">High (60-79)</SelectItem>
                <SelectItem value="medium">Medium (40-59)</SelectItem>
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
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Tasks (Completed/Missed)</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Quiz Score</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Risk Level</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Progress</TableHead>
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
                    <TableCell className="py-3 px-4"><Skeleton className="h-5 w-16" /></TableCell>
                    <TableCell className="py-3 px-4 text-right"><Skeleton className="h-8 w-8 ml-auto" /></TableCell>
                  </TableRow>
                ))
              ) : students.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-64 text-center">
                    <div className="flex flex-col items-center justify-center space-y-3">
                      <div className="p-4 bg-slate-50 rounded-full">
                        <CheckCircle className="h-8 w-8 text-slate-300" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-slate-900 font-bold">No at-risk students found</p>
                        <p className="text-slate-500 text-xs">Try adjusting your filters or search query.</p>
                      </div>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                students.map((student) => {
                  const PriorityIcon = getPriorityIcon(student.risk_score);
                  const progress = student.total_tasks > 0 ? (student.completed_tasks / student.total_tasks) * 100 : 0;
                  return (
                    <TableRow key={student.id} className="group hover:bg-slate-50/50 transition-colors">
                      <TableCell className="py-3 px-4">
                        <div className="flex flex-col">
                          <span className="font-semibold text-slate-900 leading-none mb-1">{safeRender(student.name)}</span>
                          <span className="text-xs text-slate-500 leading-none">{safeRender(student.email)}</span>
                        </div>
                      </TableCell>
                      <TableCell className="py-3 px-4">
                        <span className="text-sm text-slate-600 font-medium">{safeRender(student.department?.name || "N/A")}</span>
                      </TableCell>
                      <TableCell className="py-3 px-4">
                        <div className="text-sm font-medium">
                          {student.completed_tasks} / {student.total_tasks}
                        </div>
                        <div className="text-xs text-slate-500">
                          {student.missed_tasks} missed
                        </div>
                      </TableCell>
                      <TableCell className="py-3 px-4">
                        <span className={getScoreColor(student.avg_score)}>
                          {student.avg_score}%
                        </span>
                      </TableCell>
                      <TableCell className="py-3 px-4">
                        <Badge 
                          variant="outline" 
                          className={cn(
                            "text-[10px] font-bold px-2 py-0 border",
                            getRiskColor(student.risk_score)
                          )}
                        >
                          <PriorityIcon className="h-3 w-3 mr-1 inline" />
                          {getRiskLabel(student.risk_score)} ({student.risk_score}%)
                        </Badge>
                      </TableCell>
                      <TableCell className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 w-16 bg-slate-100 rounded-full overflow-hidden">
                            <div 
                              className={cn("h-full transition-all duration-500", getProgressColor(progress))} 
                              style={{ width: `${progress}%` }} 
                            />
                          </div>
                          <span className="text-xs font-medium text-slate-700 w-8 text-right">
                            {Math.round(progress)}%
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="py-3 px-4 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0 opacity-0 group-hover:opacity-100 transition-opacity">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48 rounded-xl shadow-lg border-slate-200">
                            <DropdownMenuLabel className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-3 py-2">Student Actions</DropdownMenuLabel>
                            <DropdownMenuItem 
                              className="cursor-pointer focus:bg-slate-50"
                              onClick={() => router.push(`/admin/study/plans?student_id=${student.id}`)}
                            >
                              <Eye className="mr-2 h-4 w-4 text-slate-400" /> View Study Plans
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                              className="cursor-pointer focus:bg-slate-50"
                              onClick={() => router.push(`/admin/study/students/${student.id}`)}
                            >
                              <FileWarning className="mr-2 h-4 w-4 text-slate-400" /> View Profile
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="cursor-pointer focus:bg-red-50 text-red-600">
                              <XCircle className="mr-2 h-4 w-4" /> Mark as Resolved
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })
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
    </div>
  );
}
