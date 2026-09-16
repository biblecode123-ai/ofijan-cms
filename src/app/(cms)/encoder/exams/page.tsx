"use client";

import React, { useEffect, useMemo, useState, useRef } from "react";
import dynamic from "next/dynamic";
import { encoderApi, categoryApi, type Exam, type ExamCategory } from "@/lib/api";
import { buildQuestionCountBuckets, getExamQuestionCount, matchesQuestionTab } from "@/lib/exam-count-buckets";
import { QuestionCountFilter } from "@/components/charts/question-count-filter";
import { JumpToGapButton } from "@/components/charts/jump-to-gap-button";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";

// recharts (~500KB) lives in a separate chunk — it only loads when the chart
// actually renders, so it is not part of the page's initial bundle.
const QuestionCountBarChart = dynamic(
  () => import("@/components/charts/question-count-bar-chart").then((m) => m.QuestionCountBarChart),
  {
    ssr: false,
    loading: () => (
      <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-4">
        <div className="h-4 w-48 bg-slate-100 rounded animate-pulse mb-2" />
        <div className="h-[180px] bg-slate-50 rounded animate-pulse" />
      </div>
    ),
  }
);
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, Loader2 } from "lucide-react";

export default function EncoderExamsPage() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [categories, setCategories] = useState<ExamCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  // Full list (after search) used for the bucket chart — the table itself only
  // ever shows the paginated slice, so we keep the complete set separately.
  const [allExams, setAllExams] = useState<Exam[]>([]);
  // Question-count tab — mirrors the admin/teacher exam lists.
  const [questionTab, setQuestionTab] = useState<string>("all");
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  // Create exam dialog state
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newExam, setNewExam] = useState({
    exam_title: "",
    description: "",
    category_id: 0 as number,
    password: "",
    total_time: 60,
  });

  const fetchExams = async (page = 1, search = "", tab = questionTab) => {
    try {
      setLoading(true);
      setError(null);
      
      const data = await encoderApi.getMyExams();
      
      let filteredData = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
      if (search) {
        filteredData = filteredData.filter(
          (e: Exam) =>
            e.exam_title.toLowerCase().includes(search.toLowerCase()) ||
            e.id.toString().includes(search)
        );
      }

      // Keep the full (search-filtered) list for the bucket chart; the question
      // tab filter only narrows what the table + pagination show.
      setAllExams(filteredData);

      const tabbedData =
        tab === "all"
          ? filteredData
          : filteredData.filter((e: Exam) => matchesQuestionTab(getExamQuestionCount(e), tab));

      const total = tabbedData.length;
      const totalPages = Math.ceil(total / pagination.limit);
      const paginatedData = tabbedData.slice(
        (page - 1) * pagination.limit,
        page * pagination.limit
      );

      setExams(paginatedData);
      setPagination({ page, limit: pagination.limit, total, totalPages });
    } catch (err: any) {
      console.error("Failed to fetch exams:", err);
      setError(err?.message || "Failed to load exams. Please try again.");
      setExams([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const data = await categoryApi.getAll();
      setCategories(data);
    } catch (err) {
      console.error("Failed to fetch categories:", err);
    }
  };

  useEffect(() => {
    fetchExams();
    fetchCategories();
  }, []);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    fetchExams(1, query);
  };

  const handlePageChange = (page: number) => {
    fetchExams(page, searchQuery);
  };

  // Question-count bucket summary for the bar chart (shared bucket logic with
  // the admin/teacher exam lists). Computed from the full list so the chart is
  // accurate regardless of the active tab or page.
  const { questionBucketData, unknownCountExams } = useMemo(
    () => buildQuestionCountBuckets(allExams),
    [allExams]
  );

  const handleQuestionTabChange = (tab: string) => {
    setQuestionTab(tab);
    fetchExams(1, searchQuery, tab);
  };

  // Scroll target for the "Jump to largest gap" action — the exam table below.
  const examsTableRef = useRef<HTMLDivElement>(null);

  // Select the bucket the JumpToGapButton flagged and scroll the table into
  // view so the follow-up work (building out thin exams) starts immediately.
  const handleJumpToGap = (tab: string) => {
    handleQuestionTabChange(tab);
    requestAnimationFrame(() => {
      examsTableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const handleDelete = async (exam: Exam) => {
    if (!confirm(`Are you sure you want to delete "${exam.exam_title}"?`)) return;
    
    try {
      await encoderApi.deleteExam(exam.id);
      toast.success("Exam deleted");
      fetchExams(pagination.page, searchQuery);
    } catch (err) {
      toast.error("Failed to delete exam");
    }
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newExam.exam_title) {
      toast.error("Please enter an exam title");
      return;
    }
    
    if (!newExam.category_id) {
      toast.error("Please select a category");
      return;
    }
    
    if (newExam.total_time < 1) {
      toast.error("Total time must be at least 1 minute");
      return;
    }

    const checkIsRealExam = (categoryId: number) => {
      const cat = categories.find((c: ExamCategory) => c.id === categoryId);
      if (!cat) return false;
      const name = cat.name || cat.category_name || '';
      return name.toLowerCase() === 'real exam';
    };

    if (checkIsRealExam(newExam.category_id) && !newExam.password?.trim()) {
      toast.error("Password is required for Real Exam category.");
      return;
    }

    try {
      setIsCreating(true);
      // department_id is optional — send it explicitly as null so the backend's
      // nullable validation accepts exams without a department.
      await encoderApi.createExam({ ...newExam, department_id: null });
      toast.success("Exam created successfully!");
      setIsCreateDialogOpen(false);
      setNewExam({
        exam_title: "",
        description: "",
        category_id: 0,
        password: "",
        total_time: 60,
      });
      fetchExams(pagination.page, searchQuery);
    } catch (err: any) {
      toast.error(err.message || "Failed to create exam");
    } finally {
      setIsCreating(false);
    }
  };

  const columns: Column<Exam>[] = [
    {
      key: "id",
      header: "ID",
      render: (e) => <span className="text-slate-500">#{e.id}</span>,
    },
    {
      key: "exam_title",
      header: "Title",
      render: (e) => (
        <div className="font-medium text-slate-900">{e.exam_title}</div>
      ),
    },
    {
      key: "questions",
      header: "Questions",
      render: (e) => {
        const count = getExamQuestionCount(e);
        const color =
          count == null || count === 0
            ? "bg-slate-50 text-slate-400 border-slate-100"
            : count < 10
              ? "bg-red-50 text-red-600 border-red-100"
              : count < 20
                ? "bg-amber-50 text-amber-600 border-amber-100"
                : count < 40
                  ? "bg-sky-50 text-sky-600 border-sky-100"
                  : count < 50
                    ? "bg-violet-50 text-violet-600 border-violet-100"
                    : "bg-emerald-50 text-emerald-600 border-emerald-100";
        return (
          <Badge variant="outline" className={`${color} font-semibold px-2 py-0.5`}>
            {count == null ? "—" : count}
          </Badge>
        );
      },
    },

    {
      key: "total_time",
      header: "Duration",
      render: (e) => (
        <span className="text-slate-600">{e.total_time} min</span>
      ),
    },

    {
      key: "is_active",
      header: "Status",
      render: (e) => (
        <Badge className={e.is_active ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-700"}>
          {e.is_active ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      key: "created_at",
      header: "Created",
      render: (e) => (
        <div className="text-slate-600">
          {e.created_at ? new Date(e.created_at).toLocaleDateString() : "-"}
        </div>
      ),
    },
  ];

  return (
    <>
      {/* Question-Count Distribution Chart — spot thin exams at a glance */}
      <QuestionCountBarChart
        buckets={questionBucketData}
        activeTab={questionTab}
        unknownCount={unknownCountExams}
        onSelectBucket={handleQuestionTabChange}
        actions={<JumpToGapButton buckets={questionBucketData} onJump={handleJumpToGap} />}
      />
      <div className="mb-4">
        <QuestionCountFilter value={questionTab} onChange={handleQuestionTabChange} />
      </div>

      <div ref={examsTableRef} className="scroll-mt-4">
      <AdminDataTable
        title="My Exams"
        description="Manage exams you've created"
        columns={columns}
        data={exams}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={handlePageChange}
        onSearch={handleSearch}
        searchPlaceholder="Search exams..."
        onAdd={() => setIsCreateDialogOpen(true)}
        addLabel="Create Exam"
        onDelete={handleDelete}
        emptyMessage="No exams found"
      />
      </div>
      
      {/* Create Exam Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogTrigger asChild>
          <Button className="ml-auto">
            <Plus className="mr-2 h-4 w-4" />
            Create Exam
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Exam</DialogTitle>
            <DialogDescription>
              Create a new exam with title, category, and duration.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateExam}>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="exam_title">Exam Title</Label>
                <Input
                  id="exam_title"
                  placeholder="Enter exam title"
                  value={newExam.exam_title}
                  onChange={(e) => setNewExam({ ...newExam, exam_title: e.target.value })}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="description">Description (Optional)</Label>
                <Input
                  id="description"
                  placeholder="Enter exam description"
                  value={newExam.description}
                  onChange={(e) => setNewExam({ ...newExam, description: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="category">Category</Label>
                <select
                  id="category"
                  className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  value={newExam.category_id}
                  onChange={(e) => setNewExam({ ...newExam, category_id: Number(e.target.value) })}
                  required
                >
                  <option value={0}>Select a category</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.category_name}
                    </option>
                  ))}
                </select>
              </div>
              {(() => {
                const cat = categories.find((c: ExamCategory) => c.id === newExam.category_id);
                const name = cat ? (cat.name || cat.category_name || '').toLowerCase() : '';
                if (name === "real exam") {
                  return (
                    <div className="grid gap-2">
                      <Label htmlFor="password">
                        Password <span className="text-red-500"> *</span>
                      </Label>
                      <Input
                        id="password"
                        type="password"
                        placeholder="Required for real exams"
                        value={newExam.password || ""}
                        onChange={(e) => setNewExam({ ...newExam, password: e.target.value })}
                        required
                      />
                      <p className="text-xs text-slate-500">
                        Required for Real Exam category.
                      </p>
                    </div>
                  );
                }
                return null;
              })()}
              <div className="grid gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="total_time">Total Time (min)</Label>
                  <Input
                    id="total_time"
                    type="number"
                    min={1}
                    value={newExam.total_time}
                    onChange={(e) => setNewExam({ ...newExam, total_time: Number(e.target.value) })}
                    required
                  />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isCreating}>
                {isCreating ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  "Create Exam"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
