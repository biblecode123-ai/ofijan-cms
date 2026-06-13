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
  Calendar, 
  Filter,
  Loader2,
  Trophy,
  CheckCircle,
  XCircle
} from "lucide-react";
import { Pagination, PageSizeSelector } from "@/components/ui/pagination";
import { apiCache, debounce } from "@/lib/cache";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";

export default function QuizPerformancePage() {
  const router = useRouter();
  const [quizzes, setQuizzes] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  
  // Pagination & Filtering
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filters, setFilters] = useState({
    department: "all",
    course: "all",
    dateStart: "",
    dateEnd: "",
  });

  const debouncedSetSearch = useMemo(
    () => debounce((value: string) => {
      setDebouncedSearch(value);
      setCurrentPage(1);
    }, 400),
    []
  );

  const fetchQuizzes = useCallback(async () => {
    setIsFetching(true);
    if (quizzes.length === 0) setIsLoading(true);

    try {
      const params: Record<string, any> = {
        page: currentPage,
        limit: pageSize,
        q: debouncedSearch,
      };

      if (filters.department !== "all") params.department_id = filters.department;
      if (filters.course !== "all") params.course_id = filters.course;
      if (filters.dateStart) params.start_date = filters.dateStart;
      if (filters.dateEnd) params.end_date = filters.dateEnd;

      const response: any = await studyAdminApi.getQuizzes(params);
      
      const pagination = response?.pagination ?? {};
      const quizList = Array.isArray(response?.data) ? response.data : [];
      const total = pagination.total ?? response?.total ?? quizList.length;
      const lastPage = pagination.total_pages ?? response?.last_page ?? (Math.ceil(total / pageSize) || 1);

      setQuizzes(quizList);
      setTotalItems(total);
      setTotalPages(lastPage);

    } catch (err) {
      console.error("[QuizPerformance] Fetch error:", err);
    } finally {
      setIsLoading(false);
      setIsFetching(false);
    }
  }, [currentPage, pageSize, debouncedSearch, filters]);

  useEffect(() => {
    fetchQuizzes();
  }, [fetchQuizzes]);

  const handleRefresh = async () => {
    apiCache.invalidatePattern("study-quizzes");
    await fetchQuizzes();
  };

  return (
    <div className="flex flex-col space-y-6 max-w-[1600px] mx-auto px-1">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Quiz Performance</h1>
          <p className="text-slate-500 font-medium text-sm mt-0.5">Monitor student learning effectiveness through quiz results</p>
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

      {/* Filter Bar */}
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
              value={filters.department} 
              onValueChange={(val) => {
                setFilters(prev => ({ ...prev, department: val }));
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="h-10 w-[180px] border-slate-100 bg-slate-50 rounded-lg text-xs font-medium focus:ring-[#594fb6]/20">
                <div className="flex items-center gap-2">
                  <Filter className="h-3.5 w-3.5 text-slate-400" />
                  <SelectValue placeholder="Department" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-xl border-slate-200">
                <SelectItem value="all">All Departments</SelectItem>
                {/* Departments would be populated from API */}
              </SelectContent>
            </Select>

            <Select 
              value={filters.course} 
              onValueChange={(val) => {
                setFilters(prev => ({ ...prev, course: val }));
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="h-10 w-[180px] border-slate-100 bg-slate-50 rounded-lg text-xs font-medium focus:ring-[#594fb6]/20">
                <SelectValue placeholder="Course" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-slate-200">
                <SelectItem value="all">All Courses</SelectItem>
                {/* Courses would be populated from API */}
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

      {/* Main Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-slate-50/50">
              <TableRow className="hover:bg-transparent border-b-slate-100">
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Student</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Department</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Quiz Date</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Content</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4 text-center">Score</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Results</TableHead>
                <TableHead className="text-right text-[10px] uppercase tracking-widest font-bold text-slate-400 py-3 px-4">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 10 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell className="py-3 px-4"><Skeleton className="h-9 w-32" /></TableCell>
                    <TableCell className="py-3 px-4"><Skeleton className="h-5 w-24" /></TableCell>
                    <TableCell className="py-3 px-4"><Skeleton className="h-5 w-24" /></TableCell>
                    <TableCell className="py-3 px-4"><Skeleton className="h-5 w-40" /></TableCell>
                    <TableCell className="py-3 px-4"><Skeleton className="h-5 w-12 mx-auto" /></TableCell>
                    <TableCell className="py-3 px-4"><Skeleton className="h-5 w-20" /></TableCell>
                    <TableCell className="py-3 px-4 text-right"><Skeleton className="h-8 w-8 ml-auto" /></TableCell>
                  </TableRow>
                ))
              ) : quizzes.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-64 text-center">
                    <div className="flex flex-col items-center justify-center space-y-3">
                      <div className="p-4 bg-slate-50 rounded-full">
                        <Trophy className="h-8 w-8 text-slate-300" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-slate-900 font-bold">No quiz performance data found</p>
                        <p className="text-slate-500 text-xs">Try adjusting your filters or search query.</p>
                      </div>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                quizzes.map((quiz) => {
                  const score = quiz.score || 0;
                  const scoreColor = score >= 80 ? "text-emerald-600" : score >= 50 ? "text-amber-600" : "text-rose-600";
                  
                  return (
                    <TableRow key={quiz.id} className="group hover:bg-slate-50/50 transition-colors">
                      <TableCell className="py-3 px-4">
                        <div className="flex flex-col">
                          <span className="font-semibold text-slate-900 leading-none mb-1">{safeRender(quiz.student?.name || "Unknown Student")}</span>
                          <span className="text-xs text-slate-500 leading-none">{safeRender(quiz.student?.email || "")}</span>
                        </div>
                      </TableCell>
                      <TableCell className="py-3 px-4">
                        <span className="text-sm text-slate-600 font-medium">{safeRender(quiz.student?.department?.name || "N/A")}</span>
                      </TableCell>
                      <TableCell className="py-3 px-4">
                        <div className="flex items-center gap-2 text-sm text-slate-600">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          {quiz.created_at ? new Date(quiz.created_at).toLocaleDateString() : "N/A"}
                        </div>
                      </TableCell>
                      <TableCell className="py-3 px-4">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-sm font-medium text-slate-800">{safeRender(quiz.task?.studyPlan?.department?.name || "General")}</span>
                          <span className="text-[11px] text-slate-400 truncate max-w-[200px]">{safeRender(quiz.task?.title || "No task")}</span>
                        </div>
                      </TableCell>
                      <TableCell className="py-3 px-4 text-center">
                        <span className={cn("text-lg font-black", scoreColor)}>{score}%</span>
                      </TableCell>
                      <TableCell className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-1">
                            <CheckCircle className="h-3 w-3 text-emerald-500" />
                            <span className="text-xs font-bold text-slate-600">{quiz.correct_answers || 0}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <XCircle className="h-3 w-3 text-rose-500" />
                            <span className="text-xs font-bold text-slate-600">{quiz.wrong_answers || 0}</span>
                          </div>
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
                            <DropdownMenuLabel className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-3 py-2">Quiz Actions</DropdownMenuLabel>
                            <DropdownMenuItem 
                              className="cursor-pointer focus:bg-slate-50"
                              onClick={() => router.push(\`/admin/study-quizzes/\${quiz.id}\`)}
                            >
                              <Eye className="mr-2 h-4 w-4 text-slate-400" /> View Detailed Analysis
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                              className="cursor-pointer focus:bg-slate-50"
                              onClick={() => router.push(\`/admin/student/\${quiz.student_id}/performance\`)}
                            >
                              <Trophy className="mr-2 h-4 w-4 text-slate-400" /> View Student Profile
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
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
