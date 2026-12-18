"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { EditExamDialog } from "@/components/admin/EditExamDialog";
import { DepartmentExamImportDialog } from "@/components/admin/DepartmentExamImportDialog";
import { DepartmentQuestionImportDialog } from "@/components/admin/DepartmentQuestionImportDialog";
import { DepartmentCurriculumMappingDialog } from "@/components/admin/DepartmentCurriculumMappingDialog";
import { toast } from "sonner";
import { BookOpen, School, Tag, Search, Plus, ChevronLeft, ChevronRight, MoreVertical, Edit, Trash2, Loader2, FileQuestion, ChevronDown, ChevronUp, Layers, MessageSquareText, Sparkles, ExternalLink, Download, FileUp, FileJson, CheckCircle, AlertTriangle, ListTree } from "lucide-react";
import { departmentApi, collegeApi, categoryApi, examApi, examImportApi } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { buildMetadataBreakdown, type QuestionStats, type DepartmentQuestionSummary } from "@/lib/exam-department-stats";
import { BulkSelectionBar, type BulkField } from "@/components/admin/bulk-selection-bar";
import { useBulkSelection } from "@/components/admin/use-bulk-selection";

interface College {
  id: number;
  name: string;
}

interface ExamCategory {
  id: number;
  name?: string;
  category_name?: string;
}

interface Department {
  id: number;
  name: string;
  college_id: number;
  college?: College;
  // Backend uses exam_category_id / exam_category (category_id is ignored)
  exam_category_id?: number | null;
  exam_category?: ExamCategory | null;
  category_id?: number;
  category?: ExamCategory;
  description?: string;
  exams_count?: number;
  total_exams?: number;
  exam_count?: number;
  questions_count?: number;
  question_count?: number;
  total_questions?: number;
  exam_questions_count?: number;
  created_at?: string;
}

export default function AdminDepartmentsPage() {
  const router = useRouter();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [colleges, setColleges] = useState<College[]>([]);
  const [examCategories, setExamCategories] = useState<ExamCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Compact SQL aggregates from the backend; never download the full question
  // corpus just to render department and exam metadata statistics.
  const [departmentSummaries, setDepartmentSummaries] = useState<Record<number, DepartmentQuestionSummary>>({});
  const [statisticsLoaded, setStatisticsLoaded] = useState(false);

  // Which department row is showing its per-exam detail panel.
  const [expandedDeptId, setExpandedDeptId] = useState<number | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [importDepartment, setImportDepartment] = useState<Department | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);

  // Corrected question-bank import (curriculum-mapped JSON), separate from the
  // exam synchronisation dialog above.
  const [questionImportDepartment, setQuestionImportDepartment] = useState<Department | null>(null);
  const [isQuestionImportOpen, setIsQuestionImportOpen] = useState(false);
  const [mappingDepartment, setMappingDepartment] = useState<Department | null>(null);
  const [isMappingOpen, setIsMappingOpen] = useState(false);

  // Surfaces WHY the college dropdown is empty (e.g. a 401/404 on /colleges)
  // instead of silently looking like there are no colleges to pick.
  const [collegesError, setCollegesError] = useState<string | null>(null);
  const [collegesLoading, setCollegesLoading] = useState(false);

  const [selectedDepartment, setSelectedDepartment] = useState<Department | null>(null);
  const [selectedExam, setSelectedExam] = useState<any | null>(null);
  const [isEditExamOpen, setIsEditExamOpen] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    college_id: "",
    category_id: "",
    description: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [pagination, setPagination] = useState({ page: 1, limit: 5, total: 0, totalPages: 0 });
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState("all");

  const PAGE_SIZE = 5;

  // Selection + bulk-edit for the shared BulkSelectionBar. Bulk category
  // defaults to "keep" (unchanged) — pick a category or "None" to apply.
  const { selectedIds, toggleSelection, toggleAllPage, clearSelection } = useBulkSelection();
  const { selectedIds: selectedExamIds, toggleSelection: toggleExamSelection, toggleAllPage: toggleAllExamsPage, clearSelection: clearExamSelection } = useBulkSelection();
  const [bulkCategoryId, setBulkCategoryId] = useState("keep");
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);

  useEffect(() => {
    fetchInitialData();
  }, []);

  const extractArray = (res: any) => {
    if (!res) return [];
    if (Array.isArray(res)) return res;
    if (res.data && Array.isArray(res.data)) return res.data;
    if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
    return [];
  };

  // Fetch the department catalogue without fetchAllPages(), which deliberately
  // waits between every page. The API caps page size at 100, so request the
  // remaining pages concurrently when the catalogue is larger than 100.
  const fetchDepartmentsFast = async () => {
    const firstPage: any = await departmentApi.getPaginated(1, 100);
    const firstRows = extractArray(firstPage);
    const lastPage = Math.max(
      1,
      Number(firstPage?.last_page ?? firstPage?.meta?.last_page ?? firstPage?.data?.last_page ?? 1)
    );
    if (lastPage === 1) return firstRows;

    const remainingPages = await Promise.all(
      Array.from({ length: lastPage - 1 }, (_, index) =>
        departmentApi.getPaginated(index + 2, 100)
      )
    );
    return firstRows.concat(...remainingPages.map(extractArray));
  };

  // Load ONLY the college dropdown data — used both on mount (so the college
  // select populates immediately) and by the dropdown's Retry button (so a
  // retry doesn't re-run the slow departments crawl).
  const fetchCollegesOnly = async () => {
    // Double-fire guard: both dropdowns share this retry path, so ignore
    // clicks while a previous attempt is still in flight.
    if (collegesLoading) return;
    setCollegesLoading(true);
    try {
      const collegesResult = await collegeApi.getAllSimple();
      setColleges(extractArray(collegesResult));
      setCollegesError(null);
    } catch (err: any) {
      console.error("[Departments] Failed to fetch colleges:", err);
      setColleges([]);
      // Surface the real backend error (e.g. 401/404 on /colleges) so the admin
      // knows why the dropdown is empty instead of assuming no colleges exist.
      const detail = err?.message || "Failed to load colleges";
      setCollegesError(detail.startsWith("Failed to fetch") ? detail : `Failed to load colleges: ${detail}`);
    } finally {
      setCollegesLoading(false);
    }
  };

  // Load the dropdown data (colleges + exam categories) FIRST and separately
  // from the departments table. The departments fetch crawls every page (1s
  // between pages), so gating the dropdowns behind it left the college select
  // empty until the whole crawl finished.
  const fetchInitialData = async () => {
    setLoading(true);
    setError(null);

    // Fast path — dropdown data only.
    const [collegesResult, categoriesResult] = await Promise.allSettled([
      collegeApi.getAllSimple(),
      categoryApi.getAll(),
    ]);

    if (collegesResult.status === "fulfilled") {
      setColleges(extractArray(collegesResult.value));
      setCollegesError(null);
    } else {
      console.error("[Departments] Failed to fetch colleges:", collegesResult.reason);
      setColleges([]);
      // Surface the real backend error (e.g. 401/404 on /colleges) so the admin
      // knows why the dropdown is empty instead of assuming no colleges exist.
      const detail = collegesResult.reason?.message || "Failed to load colleges";
      setCollegesError(detail.startsWith("Failed to fetch") ? detail : `Failed to load colleges: ${detail}`);
    }

    if (categoriesResult.status === "fulfilled") {
      setExamCategories(extractArray(categoriesResult.value));
    } else {
      console.error("[Departments] Failed to fetch exam categories:", categoriesResult.reason);
      setExamCategories([]);
    }

    // Departments table — loaded independently to keep UI fast.
    try {
      const deps = await fetchDepartmentsFast();
      setDepartments(deps);
    } catch (err: any) {
      setDepartments([]);
      const detail = err?.message || "Please check your connection or try again.";
      setError(detail.startsWith("Failed to fetch") ? detail : `Failed to load departments: ${detail}`);
    } finally {
      setLoading(false);
    }
  };

  // Fetch one compact aggregate response. The backend groups by department
  // and exam in SQL; question and option records are never sent to the browser.
  useEffect(() => {
    let cancelled = false;
    const fetchStatistics = async () => {
      try {
        const response = await departmentApi.getStatistics();
        const rows = extractArray(response);
        if (cancelled) return;
        const next: Record<number, DepartmentQuestionSummary> = {};
        for (const row of rows) {
          if (row?.department_id != null) next[Number(row.department_id)] = row;
        }
        setDepartmentSummaries(next);
        setStatisticsLoaded(true);
      } catch (err) {
        console.error("[Departments] Failed to fetch aggregated statistics:", err);
      }
    };
    fetchStatistics();
    return () => { cancelled = true; };
  }, []);

  const fetchDepartments = async () => {
    try {
      setLoading(true);
      const rows = await fetchDepartmentsFast();
      setDepartments(rows);
    } catch (err: any) {
      console.error("Failed to fetch departments:", err);
      const detail = err?.message || "Please check your connection or try again.";
      toast.error(detail.startsWith("Failed to fetch") ? detail : `Failed to load departments: ${detail}`);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
  };

  const handlePageChange = (newPage: number) => {
    setPagination((prev) => ({ ...prev, page: newPage }));
  };

  // SQL statistics are authoritative when loaded; otherwise use the counts
  // already returned with each department record.
  const useCorpus = statisticsLoaded;

  const filteredDepartments = useMemo(() => {
    let filtered = [...departments];
    if (searchQuery) {
        filtered = filtered.filter((d: Department) =>
          (d.name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
          (d.college?.name || "").toLowerCase().includes(searchQuery.toLowerCase())
        );
    }
    if (selectedCategoryFilter !== "all") {
        filtered = filtered.filter(d => 
            d.exam_category_id?.toString() === selectedCategoryFilter || 
            d.category_id?.toString() === selectedCategoryFilter
        );
    }
    return filtered;
  }, [departments, searchQuery, selectedCategoryFilter]);

  useEffect(() => {
    setPagination({ 
        page: 1, 
        limit: PAGE_SIZE, 
        total: filteredDepartments.length, 
        totalPages: Math.ceil(filteredDepartments.length / PAGE_SIZE) 
    });
  }, [filteredDepartments]);

  const paginatedDepartments = useMemo(() => {
    const sorted = [...filteredDepartments].sort((a, b) => {
      const summaryA = departmentSummaries[a.id];
      const summaryB = departmentSummaries[b.id];
      
      // Use the corpus-derived total questions if available, otherwise the raw item count.
      const countA = useCorpus 
        ? (summaryA?.total_questions ?? 0) 
        : (a.questions_count ?? a.question_count ?? a.total_questions ?? a.exam_questions_count ?? 0);
      const countB = useCorpus 
        ? (summaryB?.total_questions ?? 0) 
        : (b.questions_count ?? b.question_count ?? b.total_questions ?? b.exam_questions_count ?? 0);
      
      return countB - countA;
    });
    
    return sorted.slice(
      (pagination.page - 1) * pagination.limit,
      pagination.page * pagination.limit
    );
  }, [filteredDepartments, departmentSummaries, pagination.page, pagination.limit, useCorpus]);



  const handleBulkUpdate = async (values: Record<string, string>) => {
    const categoryId = values.category_id ?? "keep";
    if (categoryId === "keep") {
      toast.error("Please select an exam category");
      return;
    }
    if (selectedIds.size === 0) return;

    setIsBulkUpdating(true);
    const ids = Array.from(selectedIds);
    let successCount = 0;
    let failCount = 0;

    try {
      const results = await Promise.allSettled(
        ids.map((id) => {
          const dept = departments.find((d) => d.id === id);
          const payload: any = {
            name: dept?.name || "",
            college_id: dept?.college_id || 0,
            // "none" clears the nullable category column; otherwise set it.
            exam_category_id: categoryId === "none" ? null : parseInt(categoryId),
          };
          if (dept?.description) payload.description = dept.description;
          return departmentApi.update(id, payload);
        })
      );

      results.forEach((r) => {
        if (r.status === "fulfilled") successCount++;
        else failCount++;
      });

      if (successCount > 0) {
        const newCategoryId = categoryId === "none" ? null : parseInt(categoryId);
        const newCategory = newCategoryId == null ? null : examCategories.find((c) => c.id === newCategoryId) || null;
        setDepartments((prev) =>
          prev.map((d) =>
            selectedIds.has(d.id)
              ? {
                  ...d,
                  exam_category_id: newCategoryId,
                  // When clearing, drop the related object too so the UI doesn't
                  // keep showing the old category name until a refetch.
                  exam_category: newCategoryId == null ? null : (newCategory ?? d.exam_category),
                }
              : d
          )
        );
        toast.success(`Updated ${successCount} department(s) successfully`);
      }
      if (failCount > 0) {
        toast.error(`Failed to update ${failCount} department(s)`);
      }

      clearSelection();
      setBulkCategoryId("keep");
    } catch {
      toast.error("Bulk update failed");
    } finally {
      setIsBulkUpdating(false);
    }
  };

  // Field config for the shared BulkSelectionBar.
  const bulkFields: BulkField[] = [
    {
      key: "category_id",
      label: "Exam Category",
      options: [
        { value: "none", label: "None (no category)", isClear: true },
        ...examCategories.map((c) => ({ value: c.id.toString(), label: c.name || c.category_name || `#${c.id}` })),
      ],
    },
  ];

  const handleExportDepartment = async (dept: Department) => {
    try {
      toast.loading(`Exporting "${dept.name}"...`, { id: `export-${dept.id}` });
      const data = await examApi.export({ department_id: dept.id });
      if (!data || !Array.isArray(data.exams) || !Number.isFinite(Number(data.total_exams)) || !Number.isFinite(Number(data.total_questions))) {
        throw new Error("Export response is missing verified exam/question totals. No file was downloaded.");
      }
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const cleanName = dept.name.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase();
      a.download = `${cleanName}_complete_backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${data.total_exams} exams and ${data.total_questions} questions for "${dept.name}" successfully`, { id: `export-${dept.id}` });
    } catch (err: any) {
      toast.error(`Failed to export "${dept.name}": ${err.message}`, { id: `export-${dept.id}` });
    }
  };

  const handleCreate = async () => {
    try {
      if (!formData.name.trim()) {
        toast.error("Department name is required");
        return;
      }
      if (!formData.college_id) {
        toast.error("Please select a college");
        return;
      }
      setIsSubmitting(true);

      const payload: any = {
        name: formData.name,
        college_id: parseInt(formData.college_id),
        description: formData.description,
        // Explicit null lets the backend clear the category (nullable column)
        exam_category_id: formData.category_id ? parseInt(formData.category_id) : null,
      };
      await departmentApi.create(payload);

      toast.success("Department created successfully");
      setIsCreateOpen(false);
      resetForm();
      fetchDepartments();
    } catch (error: any) {
      console.error("[Departments] Failed to create department:", error);
      if (error.status === 405) {
        toast.error("Create failed: The API endpoint doesn't support POST requests.");
      } else if (error.status === 403) {
        toast.error("Create failed: You don't have permission to create departments.");
      } else if (error.status === 404) {
        toast.error("Create failed: The departments API endpoint was not found.");
      } else {
        toast.error(error.message || "Failed to create department");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = async () => {
    if (!selectedDepartment) return;
    try {
      if (!formData.name.trim()) {
        toast.error("Department name is required");
        return;
      }
      if (!formData.college_id) {
        toast.error("Please select a college");
        return;
      }
      setIsSubmitting(true);

      const payload: any = {
        name: formData.name,
        college_id: parseInt(formData.college_id),
        // Explicit null lets the backend clear the category (nullable column)
        exam_category_id: formData.category_id ? parseInt(formData.category_id) : null,
      };
      if (formData.description) {
        payload.description = formData.description;
      }
      await departmentApi.update(selectedDepartment.id, payload);

      setDepartments((prev) =>
        prev.map((d) =>
          d.id === selectedDepartment.id
            ? {
                ...d,
                name: formData.name,
                college_id: parseInt(formData.college_id),
                exam_category_id: formData.category_id ? parseInt(formData.category_id) : null,
                exam_category: formData.category_id
                  ? examCategories.find((c) => c.id === parseInt(formData.category_id)) || d.exam_category
                  : null,
                description: formData.description || d.description,
              }
            : d
        )
      );

      toast.success("Department updated successfully");
      setIsEditOpen(false);
      resetForm();
    } catch (error: any) {
      console.error("[Departments] Failed to update department:", error);
      if (error.status === 405) {
        toast.error("Update failed: The API endpoint doesn't support PUT requests.");
      } else if (error.status === 403) {
        toast.error("Update failed: You don't have permission to update departments.");
      } else {
        toast.error(error.message || "Failed to update department");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedDepartment) return;
    try {
      setIsSubmitting(true);
      await departmentApi.delete(selectedDepartment.id);

      toast.success("Department deleted successfully");
      setIsDeleteOpen(false);
      fetchDepartments();
    } catch (error: any) {
      console.error("[Departments] Failed to delete department:", error);
      if (error.status === 405) {
        toast.error("Delete failed: The API endpoint doesn't support DELETE requests.");
      } else if (error.status === 403) {
        toast.error("Delete failed: You don't have permission to delete departments.");
      } else if (error.status === 409) {
        toast.error("Delete failed: This department is in use by exams.");
      } else {
        toast.error(error.message || "Failed to delete department. It might be in use.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({ name: "", college_id: "", category_id: "", description: "" });
    setSelectedDepartment(null);
  };

  const openCreateDialog = () => {
    resetForm();
    setIsCreateOpen(true);
  };

  const openEditDialog = (dept: Department) => {
    setSelectedDepartment(dept);
    setFormData({
      name: dept.name || "",
      college_id: dept.college_id?.toString() || "",
      category_id: dept.exam_category_id?.toString() || dept.category_id?.toString() || "",
      description: dept.description || "",
    });
    setIsEditOpen(true);
  };

  const openEditExamDialog = (exam: any) => {
    setSelectedExam(exam);
    // TODO: Initialize form data for exam editing
    setIsEditExamOpen(true);
  };

  const openDeleteDialog = (dept: Department) => {
    setSelectedDepartment(dept);
    setIsDeleteOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-[#E0E1DA] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#D99A1E]">Academic structure</p>
          <h1 className="mt-1 font-display text-[30px] font-semibold leading-none tracking-[-0.03em] text-[#1B1A22]">Departments</h1>
          <p className="mt-2 text-sm text-[#6E6D78]">Departments grouped under colleges, with exam and question counts.</p>
        </div>
        <Button onClick={openCreateDialog}>
          <Plus className="h-4 w-4 mr-2" />
          Create department
        </Button>
      </div>

      {/* Search and Category Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 w-full sm:max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A99A3]" />
          <Input
            type="search"
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => handleSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch(searchQuery)}
            className="pl-10"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button 
            variant={selectedCategoryFilter === "all" ? "default" : "outline"}
            size="sm"
            onClick={() => setSelectedCategoryFilter("all")}
          >
            All
          </Button>
          {examCategories.map((c) => (
            <Button
              key={c.id}
              variant={selectedCategoryFilter === c.id.toString() ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedCategoryFilter(c.id.toString())}
            >
              {c.name || c.category_name}
            </Button>
          ))}
        </div>
      </div>

      {/* Bulk Action Bar — shared bar: exam category assignment/clear */}
      <BulkSelectionBar
        selectedCount={selectedIds.size}
        noun="department"
        tone="purple"
        applyLabel="Apply"
        fields={bulkFields}
        values={{ category_id: bulkCategoryId }}
        onValueChange={(key, value) => {
          if (key === "category_id") setBulkCategoryId(value);
        }}
        onApply={handleBulkUpdate}
        onClear={() => {
          clearSelection();
          setBulkCategoryId("keep");
        }}
        isApplying={isBulkUpdating}
      />

      {/* Table */}
      <div className="cms-panel overflow-hidden">
        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm text-slate-500">Loading...</p>
            </div>
          </div>
        ) : error ? (
          <div className="flex flex-col h-64 items-center justify-center gap-4">
            <p className="text-red-500">{error}</p>
            <Button onClick={() => fetchInitialData()} variant="outline" size="sm">
              Retry
            </Button>
          </div>
        ) : paginatedDepartments.length === 0 ? (
          <div className="flex h-64 items-center justify-center">
            <p className="text-sm text-[#6E6D78]">No departments found. Create one to get started.</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table className="min-w-[1200px]">
                <TableHeader>
                  <TableRow className="bg-[#FAFAF8] hover:bg-[#FAFAF8]">
                    <TableHead className="w-12">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-slate-300"
                        checked={paginatedDepartments.length > 0 && paginatedDepartments.every((d) => selectedIds.has(d.id))}
                        onChange={() => toggleAllPage(paginatedDepartments.map((d) => d.id))}
                      />
                    </TableHead>
                    <TableHead className="font-mono text-[10.5px] uppercase tracking-[0.12em] font-medium text-[#6E6D78]">ID</TableHead>
                    <TableHead className="font-mono text-[10.5px] uppercase tracking-[0.12em] font-medium text-[#6E6D78]">Department Name</TableHead>
                    <TableHead className="font-mono text-[10.5px] uppercase tracking-[0.12em] font-medium text-[#6E6D78]">College</TableHead>
                    <TableHead className="font-mono text-[10.5px] uppercase tracking-[0.12em] font-medium text-[#6E6D78]">Exam Category</TableHead>
                    <TableHead className="font-mono text-[10.5px] uppercase tracking-[0.12em] font-medium text-[#6E6D78]">Exams</TableHead>
                    <TableHead className="font-mono text-[10.5px] uppercase tracking-[0.12em] font-medium text-[#6E6D78]">Questions</TableHead>
                    <TableHead className="font-mono text-[10.5px] uppercase tracking-[0.12em] font-medium text-[#6E6D78]">w/ Explanation</TableHead>
                    <TableHead className="font-mono text-[10.5px] uppercase tracking-[0.12em] font-medium text-[#6E6D78]">Meta Data</TableHead>
                    <TableHead className="font-mono text-[10.5px] uppercase tracking-[0.12em] font-medium text-[#6E6D78]">Created</TableHead>
                    <TableHead className="w-28">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedDepartments.map((item) => {
                    const summary = departmentSummaries[item.id];
                    const computedExams = useCorpus
                      ? (summary?.exams_count ?? 0)
                      : (item.exams_count ?? item.total_exams ?? item.exam_count ?? 0);
                    const computedQuestions = useCorpus
                      ? (summary?.total_questions ?? 0)
                      : (item.questions_count ?? item.question_count ?? item.total_questions ?? item.exam_questions_count ?? 0);
                    const deptStats: QuestionStats | null = summary?.questions ?? null;
                    const breakdown = deptStats ? buildMetadataBreakdown(deptStats) : [];
                    const isExpanded = expandedDeptId === item.id;
                    return (
                      <React.Fragment key={item.id}>
                        <TableRow className="hover:bg-[#FAFAF8] transition-colors">
                          <TableCell>
                            <input
                              type="checkbox"
                              className="h-4 w-4 rounded border-slate-300"
                              checked={selectedIds.has(item.id)}
                              onChange={() => toggleSelection(item.id)}
                            />
                          </TableCell>
                          <TableCell>
                            <span className="text-slate-500 font-mono text-xs">#{item.id}</span>
                          </TableCell>
                          <TableCell>
                            <span className="font-medium text-slate-900">{safeRender(item.name)}</span>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <School className="h-4 w-4 text-slate-400" />
                              <span className="text-slate-600 text-sm">{safeRender(item.college?.name || "Unknown")}</span>
                            </div>
                          </TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <Tag className="h-4 w-4 text-purple-500" />
          <span className="text-slate-600 text-sm">
            {(() => {
              const catName = item.exam_category?.name || item.exam_category?.category_name || item.category?.name || item.category?.category_name;
              if (catName) return safeRender(catName);
              const rawCategoryId = item.exam_category_id ?? item.category_id;
              if (rawCategoryId) {
                const found = examCategories.find((c) => c.id === rawCategoryId);
                return safeRender(found?.name || found?.category_name || `#${rawCategoryId}`);
              }
              return "-";
            })()}
          </span>
        </div>
      </TableCell>
                          <TableCell>
                            <button
                              type="button"
                              onClick={() => setExpandedDeptId(isExpanded ? null : item.id)}
                              className="flex items-center gap-2 rounded-md hover:bg-blue-50 px-1.5 py-1 transition-colors"
                              title="Show exams under this department"
                            >
                              <BookOpen className="h-4 w-4 text-blue-500" />
                              <span className="font-semibold text-slate-900">{computedExams}</span>
                              {isExpanded ? (
                                <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                              )}
                            </button>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <FileQuestion className="h-4 w-4 text-purple-500" />
                              <span className="font-semibold text-slate-900">
                                {computedQuestions}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <MessageSquareText className="h-4 w-4 text-emerald-500" />
                              <span className="font-semibold text-slate-900">
                                {useCorpus ? (summary?.questions.withExplanation ?? 0) : "—"}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Sparkles className="h-4 w-4 text-amber-500" />
                              <span className="font-semibold text-slate-900">
                                {useCorpus ? (summary?.questions.withOtherMetadata ?? 0) : "—"}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <span className="text-slate-500 text-sm">
                              {item.created_at ? new Date(item.created_at).toLocaleDateString() : "-"}
                            </span>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                               <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => handleExportDepartment(item)}
                                title="Export Department Exams"
                              >
                                <Download className="h-4 w-4" />
                              </Button>
                               <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => { setImportDepartment(item); setIsImportOpen(true); }}
                                title="Import Updated Exams"
                              >
                                <FileUp className="h-4 w-4 text-[#594fb6]" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => { setQuestionImportDepartment(item); setIsQuestionImportOpen(true); }}
                                title="Import Question Bank JSON"
                              >
                                <FileJson className="h-4 w-4 text-emerald-600" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => { setMappingDepartment(item); setIsMappingOpen(true); }}
                                title="Curriculum mapping (course, chapter, topic, sub-topic)"
                              >
                                <ListTree className="h-4 w-4 text-amber-600" />
                              </Button>
                               <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => setExpandedDeptId(isExpanded ? null : item.id)}
                                title="View exams and question metadata"
                              >
                                {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                              </Button>
                              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditDialog(item)}>
                                <Edit className="h-4 w-4" />
                              </Button>
                                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openDeleteDialog(item)}>
                                  <Trash2 className="h-4 w-4 text-red-500" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>

                          {isExpanded && (
                          <TableRow className="bg-[#FAFAF8] border-t-0">
                              <TableCell colSpan={11} className="px-4 sm:px-6 py-4">
                                <div className="space-y-4">
                                  {selectedExamIds.size > 0 && (
                                      <div className="bg-slate-100 p-2 rounded">
                                          Bulk actions for {selectedExamIds.size} exams selected...
                                      </div>
                                  )}
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                                      <Layers className="h-4 w-4 text-[#594fb6]" />
                                      Exams under {safeRender(item.name)}
                                    </div>
                                    <span className="text-xs text-slate-500">
                                      {computedExams} exam{computedExams === 1 ? "" : "s"} • {computedQuestions} question{computedQuestions === 1 ? "" : "s"}
                                    </span>
                                  </div>


                                {breakdown.length > 0 && (
                                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                                    {breakdown.map((row) => (
                                      <div
                                        key={row.label}
                                        className="rounded-lg border border-slate-200 bg-white px-3 py-2"
                                      >
                                        <div className="text-sm font-semibold text-slate-900">{row.count}</div>
                                        <div className="text-[11px] text-slate-500 truncate">{row.label}</div>
                                      </div>
                                    ))}
                                  </div>
                                )}

                                <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                                  {summary && summary.exams.length > 0 ? (
                                      <table className="min-w-full text-sm">
                                        <thead>
                                          <tr className="bg-slate-100/70 text-left text-xs uppercase tracking-wide text-slate-500">
                                            <th className="px-3 py-2 font-semibold">
                                              <input
                                                type="checkbox"
                                                className="h-4 w-4 rounded border-slate-300"
                                                checked={summary.exams.length > 0 && summary.exams.every((ex) => selectedExamIds.has(ex.exam_id))}
                                                onChange={() => toggleAllExamsPage(summary.exams.map((ex) => ex.exam_id))}
                                              />
                                            </th>
                                            <th className="px-3 py-2 font-semibold">Exam</th>
                                            <th className="px-3 py-2 font-semibold text-right">Questions</th>
                                            <th className="px-3 py-2 font-semibold text-right">w/ Explanation</th>
                                            <th className="px-3 py-2 font-semibold text-right">w/o Explanation</th>
                                            <th className="px-3 py-2 font-semibold text-right">w/ Answer</th>
                                            <th className="px-3 py-2 font-semibold text-right">w/ Meta Data</th>
                                            <th className="px-3 py-2 font-semibold">Actions</th>
                                          </tr>
                                        </thead>
                                        <tbody>
                                          {summary.exams.map((ex) => (
                                            <tr key={ex.exam_id} className="border-t border-slate-100 hover:bg-slate-50/60">
                                              <td className="px-3 py-2">
                                                <input
                                                  type="checkbox"
                                                  className="h-4 w-4 rounded border-slate-300"
                                                  checked={selectedExamIds.has(ex.exam_id)}
                                                  onChange={() => toggleExamSelection(ex.exam_id)}
                                                />
                                              </td>
                                              <td className="px-3 py-2">
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    requestAnimationFrame(() => router.push(`/admin/exams/${ex.exam_id}/questions`))
                                                  }
                                                  className="flex items-center gap-1.5 text-left font-medium text-slate-800 hover:text-[#594fb6] hover:underline underline-offset-2"
                                                >
                                                  {safeRender(ex.exam_title)}
                                                  <ExternalLink className="h-3 w-3 text-slate-400" />
                                                </button>
                                              </td>
                                              <td className="px-3 py-2 text-right font-semibold text-slate-900">{ex.questions.total}</td>
                                              <td className="px-3 py-2 text-right text-emerald-600">{ex.questions.withExplanation}</td>
                                              <td className="px-3 py-2 text-right text-red-500">{ex.questions.withoutExplanation}</td>
                                              <td className="px-3 py-2 text-right text-slate-700">{ex.questions.withAnswer}</td>
                                              <td className="px-3 py-2 text-right text-amber-600">{ex.questions.withOtherMetadata}</td>
                                              <td className="px-3 py-2 text-right">
                                                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditExamDialog(ex)}>
                                                  <Edit className="h-4 w-4" />
                                                </Button>
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                  ) : (
                                    <div className="px-4 py-6 text-center text-sm text-slate-500">
                                      No exams linked to this department yet.
                                    </div>
                                  )}
                                </div>
                              </div>
                            </TableCell>
                          </TableRow>
                        )}
                      </React.Fragment>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Pagination */}
            {pagination.totalPages > 0 && (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between px-4 sm:px-6 py-4 border-t border-slate-200">
                <div className="text-xs sm:text-sm text-slate-500">
                  Showing {(pagination.page - 1) * pagination.limit + 1} to{" "}
                  {Math.min(pagination.page * pagination.limit, pagination.total)}{" "}
                  of {pagination.total} results
                </div>
                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <Button variant="outline" size="sm" onClick={() => handlePageChange(pagination.page - 1)} disabled={pagination.page <= 1}>
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="text-sm text-slate-600">
                    Page {pagination.page} of {pagination.totalPages}
                  </span>
                  <Button variant="outline" size="sm" onClick={() => handlePageChange(pagination.page + 1)} disabled={pagination.page >= pagination.totalPages}>
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Create Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Create Department</DialogTitle>
            <DialogDescription>
              Add a new department to a college.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="create-name">Name <span className="text-destructive">*</span></Label>
              <Input
                id="create-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Civil Engineering"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-college">College <span className="text-destructive">*</span></Label>
              <Select 
                value={formData.college_id} 
                onValueChange={(value) => setFormData({ ...formData, college_id: value })}
              >
                <SelectTrigger id="create-college">
                  <SelectValue placeholder="Select a college" />
                </SelectTrigger>
                <SelectContent>
                  {colleges.length === 0 ? (
                    <div className="px-3 py-2 text-sm text-slate-500">
                      {collegesError ? (
                        <div className="flex flex-col gap-2">
                          <span>{collegesError}</span>
                          <button
                            type="button"
                            onClick={() => fetchCollegesOnly()}
                            disabled={collegesLoading}
                            className="text-primary underline underline-offset-2 text-left disabled:opacity-60"
                          >
                            {collegesLoading ? "Retrying..." : "Retry loading colleges"}
                          </button>
                        </div>
                      ) : (
                        "No colleges available"
                      )}
                    </div>
                  ) : (
                    colleges.map((college) => (
                      <SelectItem key={college.id} value={college.id.toString()}>
                        {college.name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-category">Exam Category</Label>
              <Select 
                value={formData.category_id} 
                onValueChange={(value) => setFormData({ ...formData, category_id: value === "none" ? "" : value })}
              >
                <SelectTrigger id="create-category">
                  <SelectValue placeholder="Select an exam category (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None (no category)</SelectItem>
                  {examCategories.length === 0 ? (
                    <div className="px-3 py-2 text-sm text-slate-500">No exam categories available</div>
                  ) : (
                    examCategories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id.toString()}>
                        {cat.name || cat.category_name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-desc">Description</Label>
              <Textarea
                id="create-desc"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Optional description..."
                className="resize-none h-20"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={isSubmitting}>
              {isSubmitting ? "Creating..." : "Create Department"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Edit Department</DialogTitle>
            <DialogDescription>
              Update the details of the selected department.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="edit-name">Name <span className="text-destructive">*</span></Label>
              <Input
                id="edit-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-college">College <span className="text-destructive">*</span></Label>
              <Select 
                value={formData.college_id} 
                onValueChange={(value) => setFormData({ ...formData, college_id: value })}
              >
                <SelectTrigger id="edit-college">
                  <SelectValue placeholder="Select a college" />
                </SelectTrigger>
                <SelectContent>
                  {colleges.length === 0 ? (
                    <div className="px-3 py-2 text-sm text-slate-500">
                      {collegesError ? (
                        <div className="flex flex-col gap-2">
                          <span>{collegesError}</span>
                          <button
                            type="button"
                            onClick={() => fetchCollegesOnly()}
                            disabled={collegesLoading}
                            className="text-primary underline underline-offset-2 text-left disabled:opacity-60"
                          >
                            {collegesLoading ? "Retrying..." : "Retry loading colleges"}
                          </button>
                        </div>
                      ) : (
                        "No colleges available"
                      )}
                    </div>
                  ) : (
                    colleges.map((college) => (
                      <SelectItem key={college.id} value={college.id.toString()}>
                        {college.name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-category">Exam Category</Label>
              <Select 
                value={formData.category_id} 
                onValueChange={(value) => setFormData({ ...formData, category_id: value === "none" ? "" : value })}
              >
                <SelectTrigger id="edit-category">
                  <SelectValue placeholder="Select an exam category (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None (no category)</SelectItem>
                  {examCategories.length === 0 ? (
                    <div className="px-3 py-2 text-sm text-slate-500">No exam categories available</div>
                  ) : (
                    examCategories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id.toString()}>
                        {cat.name || cat.category_name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-desc">Description</Label>
              <Textarea
                id="edit-desc"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="resize-none h-20"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleEdit} disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-destructive">Delete Department</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete the department <strong>{safeRender(selectedDepartment?.name)}</strong>?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isSubmitting}>
              {isSubmitting ? "Deleting..." : "Delete Department"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <EditExamDialog 
        exam={selectedExam} 
        open={isEditExamOpen} 
        onOpenChange={setIsEditExamOpen} 
        onSaved={fetchDepartments} 
      />
      <DepartmentExamImportDialog
        department={importDepartment}
        open={isImportOpen}
        onOpenChange={setIsImportOpen}
        onImported={() => {
          fetchDepartments();
        }}
      />
      <DepartmentCurriculumMappingDialog
        department={mappingDepartment}
        open={isMappingOpen}
        onOpenChange={setIsMappingOpen}
        onApplied={() => {
          fetchDepartments();
        }}
      />
      <DepartmentQuestionImportDialog
        department={questionImportDepartment}
        departments={departments.map((dept) => ({ id: dept.id, name: dept.name }))}
        open={isQuestionImportOpen}
        onOpenChange={setIsQuestionImportOpen}
        onImported={() => {
          fetchDepartments();
        }}
      />
    </div>
  );
}
