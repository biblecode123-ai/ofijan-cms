"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import { studyAdminApi } from "@/lib/api";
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
  MoreHorizontal, 
  Search, 
  RefreshCw, 
  Eye, 
  Gauge,
  Filter,
  Loader2,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  CheckCircle2,
  BookOpen,
  BrainCircuit
} from "lucide-react";
import { Pagination, PageSizeSelector } from "@/components/ui/pagination";
import { apiCache, debounce } from "@/lib/cache";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";

export default function BlueprintReadinessPage() {
  const router = useRouter();
  const [students, setStudents] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filters, setFilters] = useState({
    department: "all",
    readinessLevel: "all",
  });

  const debouncedSetSearch = useMemo(
    () => debounce((value: string) => {
      setDebouncedSearch(value);
      setCurrentPage(1);
    }, 400),
    []
  );

  const fetchReadiness = useCallback(async () => {
    setIsFetching(true);
    if (students.length === 0) setIsLoading(true);

    try {
      const params: Record<string, any> = {
        page: currentPage,
        limit: pageSize,
        q: debouncedSearch,
      };

      if (filters.department !== "all") params.department_id = filters.department;
      if (filters.readinessLevel !== "all") params.readiness_level = filters.readinessLevel;

      const response: any = await studyAdminApi.getBlueprintReadiness(params);
      
      const pagination = response?.pagination ?? {};
      const studentList = Array.isArray(response?.data) ? response.data : [];
      const total = pagination.total ?? response?.total ?? studentList.length;
      const lastPage = pagination.total_pages ?? response?.last_page ?? (Math.ceil(total / pageSize) || 1);

      setStudents(studentList);
      setTotalItems(total);
      setTotalPages(lastPage);

    } catch (err) {
      console.error("[BlueprintReadiness] Fetch error:", err);
    } finally {
      setIsLoading(false);
      setIsFetching(false);
    }
  }, [currentPage, pageSize, debouncedSearch, filters, students.length]);

  useEffect(() => {
    fetchReadiness();
  }, [fetchReadiness]);

  const handleRefresh = async () => {
    apiCache.invalidatePattern("blueprint-readiness");
    await fetchReadiness();
  };

  const getReadinessBadge = (score: number) => {
    if (score >= 80) return <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200">Excellent</Badge>;
    if (score >= 60) return <Badge className="bg-blue-100 text-blue-700 border-blue-200">Good</Badge>;
    if (score >= 40) return <Badge className="bg-yellow-100 text-yellow-700 border-yellow-200">Fair</Badge>;
    return <Badge className="bg-red-100 text-red-700 border-red-200">Poor</Badge>;
  };

  const getReadinessIcon = (score: number) => {
    if (score >= 80) return <CheckCircle2 className="h-4 w-4 text-emerald-600" />;
    if (score >= 60) return <TrendingUp className="h-4 w-4 text-blue-600" />;
    if (score >= 40) return <AlertCircle className="h-4 w-4 text-yellow-600" />;
    return <TrendingDown className="h-4 w-4 text-red-600" />;
  };

  return (
    <div className="flex flex-col space-y-6 max-w-[1600px] mx-auto px-1">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold text-slate-900 tracking-tight">Blueprint Readiness</h1>
          <p className="text-slate-600 font-normal text-base mt-1">Measure Exit Exam readiness using Blueprint coverage</p>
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
          { label: "Students matching filters", value: totalItems, icon: BookOpen, color: "text-slate-600", bg: "bg-slate-50" },
          { label: "Excellent (this page)", value: students.filter(s => s.readiness_score >= 80).length, icon: CheckCircle2, color: "text-emerald-600", bg: "bg-emerald-50" },
          { label: "Need support (this page)", value: students.filter(s => s.readiness_score < 40).length, icon: AlertCircle, color: "text-red-600", bg: "bg-red-50" },
          { label: "Page average readiness", value: students.length > 0 ? `${Math.round(students.reduce((sum, s) => sum + (s.readiness_score || 0), 0) / students.length)}%` : "0%", icon: Gauge, color: "text-blue-600", bg: "bg-blue-50" },
        ].map((stat, i) => (
          <div key={i} className="bg-white border border-slate-100 rounded-xl p-5 shadow-sm flex items-center gap-4 transition-all hover:shadow-md">
            <div className={cn("p-3 rounded-lg shrink-0", stat.bg)}>
              <stat.icon className={cn("h-6 w-6", stat.color)} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{stat.label}</p>
              <p className="text-2xl font-bold text-slate-900 leading-tight">
                {typeof stat.value === 'number' ? stat.value.toLocaleString() : stat.value}
              </p>
            </div>
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-500">Excellent, support-needed and average figures describe the students on the current page only. Use filters and pagination to inspect other students; these figures are not cohort-wide totals.</p>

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
              value={filters.readinessLevel} 
              onValueChange={(val) => {
                setFilters(prev => ({ ...prev, readinessLevel: val }));
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="h-10 w-[160px] border-slate-100 bg-slate-50 rounded-lg text-xs font-medium focus:ring-[#594fb6]/20">
                <div className="flex items-center gap-2">
                  <Filter className="h-3.5 w-3.5 text-slate-400" />
                  <SelectValue placeholder="Readiness" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-xl border-slate-200">
                <SelectItem value="all">All Levels</SelectItem>
                <SelectItem value="excellent">Excellent (80%+)</SelectItem>
                <SelectItem value="good">Good (60-79%)</SelectItem>
                <SelectItem value="fair">Fair (40-59%)</SelectItem>
                <SelectItem value="poor">Poor (&lt;40%)</SelectItem>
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

      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-4 p-6">
              {[1, 2, 3, 4, 5].map(i => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : students.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16">
              <BrainCircuit className="h-16 w-16 text-slate-300 mb-4" />
              <p className="text-slate-500 font-medium">No blueprint readiness data found</p>
              <p className="text-slate-400 text-sm mt-1">Students with blueprints will appear here</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-slate-100">
                      <TableHead className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Student</TableHead>
                      <TableHead className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Department</TableHead>
                      <TableHead className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Blueprint Coverage</TableHead>
                      <TableHead className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Readiness Score</TableHead>
                      <TableHead className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Completed</TableHead>
                      <TableHead className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Remaining</TableHead>
                      <TableHead className="text-sm font-semibold text-slate-500 uppercase tracking-wider text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {students.map((student) => (
                      <TableRow key={student.id} className="border-slate-100 hover:bg-slate-50/50">
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-3">
                            <div className="h-11 w-11 rounded-full bg-gradient-to-br from-[#594fb6] to-[#8b5cf6] flex items-center justify-center text-white font-bold text-base">
                              {safeRender(student.student_name).charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <p className="font-semibold text-slate-900 text-base">{safeRender(student.student_name)}</p>
                              <p className="text-sm text-slate-500">{student.student_email || ''}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <p className="text-slate-900 text-base font-medium">{safeRender(student.department_name)}</p>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden max-w-[100px]">
                              <div 
                                className="h-full bg-gradient-to-r from-[#594fb6] to-[#8b5cf6] transition-all"
                                style={{ width: `${student.blueprint_coverage || 0}%` }}
                              />
                            </div>
                            <span className="text-sm font-semibold text-slate-700">{student.blueprint_coverage || 0}%</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {getReadinessIcon(student.readiness_score || 0)}
                            <span className="text-base font-semibold text-slate-700">{student.readiness_score || 0}%</span>
                            {getReadinessBadge(student.readiness_score || 0)}
                          </div>
                        </TableCell>
                        <TableCell>
                          <p className="text-slate-900 font-semibold text-base">{student.completed_chapters || 0}</p>
                        </TableCell>
                        <TableCell>
                          <p className="text-slate-900 font-semibold text-base">{student.remaining_chapters || 0}</p>
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="rounded-xl border-slate-200">
                              <DropdownMenuLabel>Actions</DropdownMenuLabel>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onClick={() => router.push(`/admin/students/${student.student_id}`)}>
                                <Eye className="h-4 w-4 mr-2" />
                                View Profile
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => router.push(`/admin/study-plans?student_id=${student.student_id}`)}>
                                <BookOpen className="h-4 w-4 mr-2" />
                                View Study Plan
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="flex items-center justify-between p-5 border-t border-slate-100">
                <p className="text-base text-slate-500">
                  Showing {((currentPage - 1) * pageSize) + 1} to {Math.min(currentPage * pageSize, totalItems)} of {totalItems} students
                </p>
                <Pagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  onPageChange={setCurrentPage}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
