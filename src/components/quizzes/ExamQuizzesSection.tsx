"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { 
  categoryApi, 
  examApi, 
  fetchAllPages,
  adminLeagueApi,
  adminResultsApi,
  type AdminResultsPage,
  type League,
  type Exam, 
  type ExamCategory,
  type User as ApiUser
} from "@/lib/api";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Badge } from "@/components/ui/badge";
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
import {
  formatAddis,
  fromAddisInputValue,
  quizWindowState,
  toAddisInputValue,
  type QuizWindowState,
} from "@/lib/addis-time";
import { toast } from "sonner";
import { 
  Plus, 
  Loader2, 
  Eye, 
  Calendar, 
  BookOpen, 
  CheckCircle2, 
  Clock,
  Users,
  Send,
  CalendarClock,
  BarChart3,
  Pencil,
} from "lucide-react";

const WINDOW_BADGE: Record<QuizWindowState, { label: string; className: string; dot: string }> = {
  open: { label: "Open now", className: "bg-emerald-50 text-emerald-700 border-emerald-100 hover:bg-emerald-50", dot: "bg-emerald-500" },
  always: { label: "Live, no window", className: "bg-emerald-50 text-emerald-700 border-emerald-100 hover:bg-emerald-50", dot: "bg-emerald-500" },
  scheduled: { label: "Scheduled", className: "bg-sky-50 text-sky-700 border-sky-100 hover:bg-sky-50", dot: "bg-sky-500" },
  closed: { label: "Closed", className: "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-100", dot: "bg-slate-400" },
  hidden: { label: "Hidden", className: "bg-amber-50 text-amber-700 border-amber-100 hover:bg-amber-50", dot: "bg-amber-500" },
};

interface ScheduleForm {
  active_from: string; // datetime-local value, Addis Ababa time
  active_until: string;
  league_id: string; // "" = no league
  is_active: boolean;
}

function formatDuration(seconds: number | null): string {
  if (seconds == null) return "-";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

/**
 * Older quizzes stored as exams in the "quiz" category. They still run on the
 * website at /quizzes, so they stay listed here with their schedule, results,
 * live switch and Telegram tools. New quizzes are made with the editor above.
 */
export function ExamQuizzesSection() {
  const router = useRouter();
  const [quizzes, setQuizzes] = useState<Exam[]>([]);
  const [categories, setCategories] = useState<ExamCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [quizCategoryId, setQuizCategoryId] = useState<number | null>(null);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  // Preview dialog state
  const [isPreviewDialogOpen, setIsPreviewDialogOpen] = useState(false);
  const [previewQuiz, setPreviewQuiz] = useState<Exam | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  
  // Broadcast dialog state
  const [isBroadcastDialogOpen, setIsBroadcastDialogOpen] = useState(false);
  const [broadcastQuiz, setBroadcastQuiz] = useState<Exam | null>(null);
  const [allUsers, setAllUsers] = useState<ApiUser[]>([]);
  const [isUsersLoading, setIsUsersLoading] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState<Array<string | number>>([]);
  const [isSendingBroadcast, setIsSendingBroadcast] = useState(false);
  const [userFilter, setUserFilter] = useState<'all' | 'premium' | 'free'>('all');

  // Schedule dialog state (open/close window, league, live/hidden)
  const [scheduleQuiz, setScheduleQuiz] = useState<Exam | null>(null);
  const [scheduleForm, setScheduleForm] = useState<ScheduleForm>({ active_from: "", active_until: "", league_id: "", is_active: true });
  const [leagues, setLeagues] = useState<League[]>([]);
  const [isSavingSchedule, setIsSavingSchedule] = useState(false);

  // Results dialog state
  const [resultsQuiz, setResultsQuiz] = useState<Exam | null>(null);
  const [resultsPage, setResultsPage] = useState<AdminResultsPage | null>(null);
  const [isResultsLoading, setIsResultsLoading] = useState(false);
  const [resultsError, setResultsError] = useState<string | null>(null);

  const fetchQuizzes = async (page = 1, search = "") => {
    try {
      setLoading(true);
      setError(null);
      
      // Fetch categories and all exams in parallel to get quiz exam category exams
      const [categoriesRes, examsRes] = await Promise.allSettled([
        categoryApi.getAll(),
        examApi.getAllNoPagination(true),
      ]);

      let cats: ExamCategory[] = [];
      if (categoriesRes.status === "fulfilled") {
        cats = Array.isArray(categoriesRes.value) 
          ? categoriesRes.value 
          : (Array.isArray((categoriesRes.value as any)?.data) ? (categoriesRes.value as any).data : []);
        setCategories(cats);
      }

      // Identify the quiz category by its authoritative slug — 'quiz', the
      // backend's ExamCategory::QUIZ_SLUG. Name heuristics ("challenge",
      // "daily", "weekly"…) misclassify unrelated categories and drifted
      // from the backend's single definition of Quiz.
      const quizCategoryIds = cats
        .filter((c: any) => (c.slug || "").toLowerCase() === "quiz")
        .map((c: any) => c.id);

      let allExams = examsRes.status === "fulfilled" ? (Array.isArray(examsRes.value) ? examsRes.value : (Array.isArray((examsRes.value as any)?.data) ? (examsRes.value as any).data : [])) : [];

      // getAllNoPagination already returns every exam — no per-category
      // round-trips needed (they were only a workaround for loose matching).
      let allQuizzes = Array.from(allExams as any[]).filter((e: any) => e && e.id);

      // Filter to quiz exams strictly by the authoritative category identity.
      allQuizzes = allQuizzes.filter((q: any) => {
        const catId = q?.category_id || q?.category?.id;
        const catSlug = typeof q?.category === 'object' ? (q?.category?.slug || "").toLowerCase() : "";
        return (catId && quizCategoryIds.includes(catId)) || catSlug === "quiz";
      });
      
      // Apply search filter
      if (search) {
        allQuizzes = allQuizzes.filter(
          (q: any) =>
            q.exam_title?.toLowerCase().includes(search.toLowerCase()) ||
            q.id.toString().includes(search)
        );
      }

      const total = allQuizzes.length;
      const totalPages = Math.ceil(total / pagination.limit);
      const paginatedData = allQuizzes.slice(
        (page - 1) * pagination.limit,
        page * pagination.limit
      );

      setQuizzes(paginatedData);
      setPagination({ page, limit: pagination.limit, total, totalPages });
    } catch (err: any) {
      console.error("Failed to fetch quizzes:", err);
      setError(err?.message || "Failed to load quizzes. Please try again.");
      setQuizzes([]);
    } finally {
      setLoading(false);
    }
  };

  const handlePreview = async (quiz: Exam) => {
    try {
      setIsPreviewLoading(true);
      setIsPreviewDialogOpen(true);
      // Fetch exam with questions
      const details: any = await examApi.getQuestions(quiz.id);
      // GET /exams/{id}/questions returns a flat `questions[]`; the preview
      // below renders `exam_questions[].question`, so map it across. The
      // quiz's start time stands in for the old quiz_date field.
      const flatQuestions: any[] = Array.isArray(details?.questions) ? details.questions : [];
      setPreviewQuiz({
        ...quiz,
        ...details,
        quiz_date: details?.quiz_date ?? details?.active_from ?? (quiz as any).active_from ?? null,
        exam_questions: details?.exam_questions ?? flatQuestions.map((q: any) => ({ question: q })),
      } as any);
    } catch (err) {
      toast.error((err as Error)?.message || "Failed to load quiz details");
      setIsPreviewDialogOpen(false);
    } finally {
      setIsPreviewLoading(false);
    }
  };

  useEffect(() => {
    fetchQuizzes();
  }, []);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    fetchQuizzes(1, query);
  };
  
  const handlePageChange = (page: number) => {
    fetchQuizzes(page, searchQuery);
  };

  const handlePublish = async (quiz: Exam) => {
    try {
      // Toggle the active status
      await examApi.update(quiz.id, { is_active: !quiz.is_active });
      toast.success(quiz.is_active ? "Quiz is now hidden" : "Quiz is now live");
      fetchQuizzes(pagination.page, searchQuery);
    } catch (err) {
      toast.error("Failed to update status");
    }
  };

  const handleSendTelegram = async (quiz: Exam) => {
    setBroadcastQuiz(quiz);
    setIsBroadcastDialogOpen(true);
    fetchPremiumUsers();
  };

  // Students who linked Telegram. userApi.getAll() returns a paginated
  // wrapper (not an array) and its `role` is the display name, so the old
  // `users.filter(u => u.role === 'student')` threw and matched nothing.
  const fetchTelegramStudents = async (): Promise<any[]> => {
    const users = await fetchAllPages<any>("/users?role=student&has_telegram=true", 50, 0);
    return users.filter((u: any) =>
      (u.role_slug ?? String(u.role ?? "").toLowerCase()) === "student" && u.telegram_chat_id
    );
  };

  const fetchPremiumUsers = async () => {
    try {
      setIsUsersLoading(true);
      const filtered = await fetchTelegramStudents();
      
      setAllUsers(filtered);
      setSelectedUserIds(filtered.map((u: { id: number }) => String(u.id)));
    } catch (err) {
      console.error("Failed to fetch users:", err);
      toast.error((err as Error)?.message || "Failed to load recipient list");
    } finally {
      setIsUsersLoading(false);
    }
  };

  const getFilteredUsers = () => {
    if (userFilter === 'premium') {
      return allUsers.filter(u => u.is_premium);
    } else if (userFilter === 'free') {
      return allUsers.filter(u => !u.is_premium);
    }
    return allUsers;
  };

  const handleSendToAllPremium = async (quiz: Exam) => {
    try {
      toast.loading("Sending to all premium users...", { id: "broadcast-all" });
      const premiumUsers = (await fetchTelegramStudents()).filter((u: any) => u.is_premium);
      const userIds = premiumUsers.map((u: any) => String(u.id));
      
      if (userIds.length === 0) {
        toast.error("No premium users with Telegram found", { id: "broadcast-all" });
        return;
      }
      
      await examApi.sendTelegram(quiz.id, userIds);
      toast.success(`Sent to ${userIds.length} premium users!`, { id: "broadcast-all" });
    } catch (err: any) {
      console.error("Failed to broadcast:", err);
      toast.error(err.message || "Failed to send to premium users", { id: "broadcast-all" });
    }
  };

  const confirmBroadcast = async () => {
    if (!broadcastQuiz || selectedUserIds.length === 0) {
      toast.error("Please select at least one recipient");
      return;
    }

    try {
      setIsSendingBroadcast(true);
      await examApi.sendTelegram(broadcastQuiz.id, selectedUserIds);
      toast.success(`Broadcast initiated for ${selectedUserIds.length} users`);
      setIsBroadcastDialogOpen(false);
    } catch (err: any) {
      toast.error(err.message || "Failed to send broadcast");
    } finally {
      setIsSendingBroadcast(false);
    }
  };

  const handleDelete = async (quiz: Exam) => {
    if (!confirm(`Are you sure you want to delete "${quiz.exam_title}"?`)) return;
    
    try {
      await examApi.delete(quiz.id);
      toast.success("Quiz deleted successfully");
      fetchQuizzes(pagination.page, searchQuery);
    } catch (err) {
      toast.error("Failed to delete quiz");
    }
  };

  const handleSchedule = (quiz: Exam) => {
    setScheduleQuiz(quiz);
    setScheduleForm({
      active_from: toAddisInputValue(quiz.active_from),
      active_until: toAddisInputValue(quiz.active_until),
      league_id: quiz.league_id ? String(quiz.league_id) : "",
      is_active: Boolean(quiz.is_active),
    });
    if (leagues.length === 0) {
      adminLeagueApi
        .getLeagues()
        .then((res: any) => setLeagues(Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : []))
        .catch(() => setLeagues([]));
    }
  };

  const saveSchedule = async () => {
    if (!scheduleQuiz) return;
    const activeFrom = fromAddisInputValue(scheduleForm.active_from);
    const activeUntil = fromAddisInputValue(scheduleForm.active_until);
    if (activeFrom && activeUntil && Date.parse(activeUntil) <= Date.parse(activeFrom)) {
      toast.error("The closing time must be after the opening time.");
      return;
    }
    try {
      setIsSavingSchedule(true);
      await examApi.update(scheduleQuiz.id, {
        active_from: activeFrom,
        active_until: activeUntil,
        league_id: scheduleForm.league_id ? Number(scheduleForm.league_id) : null,
        is_active: scheduleForm.is_active,
      });
      toast.success("Quiz schedule saved");
      setScheduleQuiz(null);
      fetchQuizzes(pagination.page, searchQuery);
    } catch (err: any) {
      toast.error(err?.message || "Failed to save the schedule");
    } finally {
      setIsSavingSchedule(false);
    }
  };

  const loadResults = async (quiz: Exam, page = 1) => {
    try {
      setIsResultsLoading(true);
      setResultsError(null);
      setResultsPage(await adminResultsApi.forExam(quiz.id, { page }));
    } catch (err: any) {
      setResultsPage(null);
      setResultsError(err?.message || "Failed to load results");
    } finally {
      setIsResultsLoading(false);
    }
  };

  const handleResults = (quiz: Exam) => {
    setResultsQuiz(quiz);
    setResultsPage(null);
    loadResults(quiz);
  };

  // New quizzes are created in the exam editor with the Quiz category.

  const columns: Column<Exam>[] = [
    {
      key: "id",
      header: "ID",
      render: (q) => <span className="text-slate-400 font-mono text-xs">#{q.id}</span>,
    },
    {
      key: "exam_title",
      header: "Quiz Details",
      render: (q) => (
        <div className="flex flex-col">
          <span className="font-semibold text-slate-900 leading-tight">{q.exam_title}</span>
          <div className="flex items-center gap-2 mt-1">
            <Badge variant="outline" className="text-[10px] h-4 bg-slate-50 border-slate-200">
              <BookOpen className="w-2.5 h-2.5 mr-1" />
              {q.category?.name || q.category?.category_name || "Quiz"}
            </Badge>
          </div>
        </div>
      ),
    },
    {
      key: "active_from",
      header: "Window (Addis Ababa time)",
      render: (q) => (
        <div className="flex flex-col text-slate-600 text-xs leading-5">
          {q.active_from || q.active_until ? (
            <>
              <span><span className="text-slate-400">Opens</span> {formatAddis(q.active_from)}</span>
              <span><span className="text-slate-400">Closes</span> {formatAddis(q.active_until)}</span>
            </>
          ) : (
            <span className="flex items-center"><Calendar className="w-3.5 h-3.5 mr-2 text-primary/60" />No window set</span>
          )}
        </div>
      ),
    },
    {
      key: "total_time",
      header: "Time",
      render: (q) => (
        <div className="flex items-center text-slate-700 font-medium">
          <Clock className="w-3.5 h-3.5 mr-2 text-primary/60" />
          {q.total_time || 0} mins
        </div>
      ),
    },
    {
      key: "is_active",
      header: "Status",
      render: (q) => {
        const badge = WINDOW_BADGE[quizWindowState(q)];
        return (
          <Badge className={badge.className}>
            <div className={`w-1.5 h-1.5 rounded-full mr-2 ${badge.dot}`} />
            {badge.label}
          </Badge>
        );
      },
    },
  ];

  return (
    <div className="p-1" data-testid="exam-style-quizzes">
      <AdminDataTable
        title="Quizzes from the exam editor"
        description="Older quizzes built in the exam editor. They still show on the website's /quizzes page. Schedule them, check results or edit their questions here. Times are Addis Ababa time."
        columns={columns}
        data={quizzes}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={handlePageChange}
        onSearch={handleSearch}
        searchPlaceholder="Locate quizzes by title..."
        onDelete={handleDelete}
        actions={[
          {
            label: "Quick Preview",
            icon: Eye,
            onClick: handlePreview,
          },
          {
            label: "Edit questions",
            icon: Pencil,
            onClick: (q) => router.push(`/admin/exams/${q.id}/questions`),
          },
          {
            label: "Schedule",
            icon: CalendarClock,
            onClick: handleSchedule,
          },
          {
            label: "Results",
            icon: BarChart3,
            onClick: handleResults,
          },
          {
            label: "Toggle Live",
            icon: CheckCircle2,
            onClick: handlePublish,
          },
          {
            label: "Select Users",
            icon: Users,
            onClick: handleSendTelegram,
          },
          {
            label: "Send to All Premium",
            icon: Send,
            onClick: handleSendToAllPremium,
          },
        ]}
        emptyMessage="No quizzes scheduled yet"
      />
      
      {/* Preview Dialog */}
      <Dialog open={isPreviewDialogOpen} onOpenChange={setIsPreviewDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col overflow-hidden rounded-xl border-[#E0E1DA] p-0 shadow-xl" aria-describedby="quiz-preview-desc">
          <DialogDescription id="quiz-preview-desc" className="sr-only">Preview of the quiz with all questions and details</DialogDescription>
          <div className="relative shrink-0 overflow-hidden bg-[#14122B] p-6 text-white">
            <div className="absolute inset-x-0 top-0 h-[3px] bg-[#D99A1E]" />
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-[#D99A1E]">
                <Eye className="h-3 w-3" />
                Quiz preview
              </div>
              <h2 className="font-display text-[24px] font-semibold tracking-[-0.025em] text-[#F7F6F1]">{previewQuiz?.exam_title || "Loading preview..."}</h2>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.06] px-2.5 py-1">
                  <Calendar className="h-3.5 w-3.5 text-white/50" />
                  <span className="text-xs text-white/80">{previewQuiz?.quiz_date ? new Date(previewQuiz.quiz_date).toDateString() : "-"}</span>
                </div>
                <div className="flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.06] px-2.5 py-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-white/50" />
                  <span className="text-xs text-white/80">{previewQuiz?.exam_questions?.length || 0} questions</span>
                </div>
                <div className="flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.06] px-2.5 py-1">
                  <Clock className="h-3.5 w-3.5 text-white/50" />
                  <span className="text-xs text-white/80">{previewQuiz?.total_time || 0} minutes</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto bg-[#FAFAF8] p-6">
            {isPreviewLoading ? (
              <div className="flex flex-col items-center justify-center h-full py-20 gap-4">
                <Loader2 className="h-6 w-6 animate-spin text-[#594fb6]" />
                <p className="text-sm text-[#6E6D78]">Loading questions...</p>
              </div>
            ) : previewQuiz?.exam_questions && previewQuiz.exam_questions.length > 0 ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between px-1">
                   <h3 className="font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-[#6E6D78]">Questions</h3>
                   <Badge variant="secondary">{previewQuiz.exam_questions.length} total</Badge>
                </div>
                <div className="space-y-3">
                  {previewQuiz.exam_questions.map((q, idx) => (
                    <div key={idx} className="rounded-lg border border-[#E0E1DA] bg-white p-4">
                      <div className="flex gap-3">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#ECEDE7] font-mono text-[10.5px] text-[#4B4A56]">
                          {String(idx + 1).padStart(2, '0')}
                        </div>
                        <div className="flex min-w-0 flex-col gap-1.5">
                           <p className="text-sm font-medium leading-snug text-[#1B1A22]">
                             {q.question?.question_text || "Missing question reference..."}
                           </p>
                           <div className="flex items-center gap-2">
                             <Badge variant="outline" className="capitalize">
                               {q.question?.question_type?.replace('_', ' ') || "unknown"}
                             </Badge>
                             <span className="font-mono text-[10px] text-[#9A99A3]">ID: {q.question?.id}</span>
                           </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
                <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#D9DBD2] bg-white py-16">
                  <Plus className="mb-3 h-7 w-7 rotate-45 text-[#C9CBC1]" />
                  <p className="font-display text-base font-semibold text-[#1B1A22]">No questions yet</p>
                  <p className="mt-1 max-w-[220px] text-center text-xs text-[#6E6D78]">Add questions from the exam editor first.</p>
                </div>
            )}
          </div>

          <DialogFooter className="shrink-0 border-t border-[#E0E1DA] bg-white p-4">
            <Button 
                variant="outline"
                onClick={() => setIsPreviewDialogOpen(false)} 
                className="w-full bg-white"
            >
              Close preview
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Broadcast Selection Dialog */}
      <Dialog open={isBroadcastDialogOpen} onOpenChange={setIsBroadcastDialogOpen}>
        <DialogContent className="sm:max-w-xl max-h-[85vh] flex flex-col overflow-hidden rounded-xl border-[#E0E1DA] p-0 shadow-xl" aria-describedby="quiz-broadcast-desc">
          <DialogDescription id="quiz-broadcast-desc" className="sr-only">Select premium students to receive a targeted broadcast for this quiz</DialogDescription>
          <div className="relative shrink-0 overflow-hidden bg-[#14122B] p-6 text-white">
            <div className="absolute inset-x-0 top-0 h-[3px] bg-[#D99A1E]" />
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-[#D99A1E]">
                <Send className="h-3 w-3" />
                Broadcast
              </div>
              <h2 className="font-display text-[24px] font-semibold tracking-[-0.025em] text-[#F7F6F1]">Select recipients</h2>
              <p className="text-sm text-white/55">
                Students who receive the <span className="text-white/85">{broadcastQuiz?.quiz_date ? new Date(broadcastQuiz.quiz_date).toLocaleDateString() : 'quiz'}</span> broadcast.
              </p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto bg-[#FAFAF8] p-6">
            {/* Filter Buttons */}
            <div className="flex gap-2 mb-4">
              <Button
                variant={userFilter === 'all' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setUserFilter('all')}
                className="text-xs font-bold"
              >
                All ({allUsers.length})
              </Button>
              <Button
                variant={userFilter === 'premium' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setUserFilter('premium')}
                className="text-xs font-bold"
              >
                Premium ({allUsers.filter(u => u.is_premium).length})
              </Button>
              <Button
                variant={userFilter === 'free' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setUserFilter('free')}
                className="text-xs font-bold"
              >
                Free ({allUsers.filter(u => !u.is_premium).length})
              </Button>
            </div>
            
            {isUsersLoading ? (
              <div className="flex flex-col items-center justify-center py-20 gap-4">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
                <p className="text-sm font-bold text-slate-500">Retrieving eligible students...</p>
              </div>
            ) : getFilteredUsers().length > 0 ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between px-1">
                  <div className="flex flex-col">
                    <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Student Pool</h3>
                    <p className="text-[10px] text-slate-400 font-bold">ONLY STUDENTS WITH TELEGRAM ACCOUNTS ARE LISTED</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-7 text-[10px] font-black uppercase text-primary hover:text-primary hover:bg-primary/5"
                      onClick={() => setSelectedUserIds(getFilteredUsers().map(u => u.id))}
                    >
                      Select All
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-7 text-[10px] font-black uppercase text-slate-400 hover:text-slate-500"
                      onClick={() => setSelectedUserIds([])}
                    >
                      Clear
                    </Button>
                  </div>
                </div>
                
                <div className="grid gap-2">
                  {getFilteredUsers().map((user) => (
                    <div 
                      key={user.id} 
                      className={`
                        flex items-center gap-4 p-4 rounded-xl border transition-all cursor-pointer group
                        ${selectedUserIds.includes(user.id) 
                          ? 'bg-white border-primary shadow-sm' 
                          : 'bg-slate-50/50 border-slate-100 hover:border-slate-200'}
                      `}
                      onClick={() => {
                        if (selectedUserIds.includes(user.id)) {
                          setSelectedUserIds(selectedUserIds.filter(id => id !== user.id));
                        } else {
                          setSelectedUserIds([...selectedUserIds, user.id]);
                        }
                      }}
                    >
                      <div className={`
                        w-5 h-5 rounded-md border-2 flex items-center justify-center transition-colors
                        ${selectedUserIds.includes(user.id) 
                          ? 'bg-primary border-primary' 
                          : 'bg-white border-slate-200 group-hover:border-slate-300'}
                      `}>
                        {selectedUserIds.includes(user.id) && <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
                      </div>
                      
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-slate-800 tracking-tight">{user.name}</span>
                        <span className="text-[10px] font-bold text-slate-400 font-mono tracking-tighter">@{ (user as any).telegram_username || 'Student' }</span>
                      </div>

                      <div className="ml-auto">
                        {user.is_premium ? (
                          <Badge className="bg-emerald-50 text-emerald-600 hover:bg-emerald-50 border-emerald-100 text-[9px] font-black uppercase px-2">
                            PREMIUM
                          </Badge>
                        ) : (
                          <Badge className="bg-blue-50 text-blue-600 hover:bg-blue-50 border-blue-100 text-[9px] font-black uppercase px-2">
                            FREE
                          </Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 bg-white rounded-3xl border border-dashed border-slate-200">
                <div className="w-16 h-16 rounded-full bg-slate-50 flex items-center justify-center mb-4">
                  <Users className="w-8 h-8 text-slate-200" />
                </div>
                <p className="font-bold text-slate-800 tracking-tight">
                  {userFilter === 'all' ? 'No Eligible Recipients' : 
                   userFilter === 'premium' ? 'No Premium Users Found' : 
                   'No Free Users Found'}
                </p>
                <p className="text-xs text-slate-400 font-medium max-w-[200px] text-center mt-1 leading-relaxed">
                  {userFilter === 'all' 
                    ? 'Could not find any students with connected Telegram accounts.'
                    : `No ${userFilter === 'premium' ? 'premium' : 'free'} students with Telegram found.`}
                </p>
              </div>
            )}
          </div>

          <DialogFooter className="shrink-0 gap-2 border-t border-[#E0E1DA] bg-white p-4">
            <Button 
                variant="outline"
                onClick={() => setIsBroadcastDialogOpen(false)} 
                className="bg-white"
            >
              Cancel
            </Button>
            <Button 
                onClick={confirmBroadcast} 
                disabled={isSendingBroadcast || selectedUserIds.length === 0}
            >
              {isSendingBroadcast ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Broadcasting...
                </>
              ) : (
                <>
                  <Send className="mr-2 h-4 w-4" />
                  Send to {selectedUserIds.length} Recipient{selectedUserIds.length !== 1 ? 's' : ''}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Schedule Dialog */}
      <Dialog open={scheduleQuiz !== null} onOpenChange={(open) => { if (!open) setScheduleQuiz(null); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-xl font-semibold">Schedule quiz</DialogTitle>
            <DialogDescription>
              {scheduleQuiz?.exam_title}. Times are Addis Ababa time. Students can only start the quiz between these
              times, and the server ends every attempt at the closing time. Leave both empty for a quiz that is always open.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label htmlFor="schedule_from">Opens</Label>
                <Input
                  id="schedule_from"
                  type="datetime-local"
                  value={scheduleForm.active_from}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, active_from: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="schedule_until">Closes</Label>
                <Input
                  id="schedule_until"
                  type="datetime-local"
                  value={scheduleForm.active_until}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, active_until: e.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="schedule_league">League</Label>
              <select
                id="schedule_league"
                className="h-10 rounded-lg border border-[#D9DBD2] bg-white px-3 text-sm outline-none focus:border-primary"
                value={scheduleForm.league_id}
                onChange={(e) => setScheduleForm({ ...scheduleForm, league_id: e.target.value })}
              >
                <option value="">No league</option>
                {leagues.map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={scheduleForm.is_active}
                onChange={(e) => setScheduleForm({ ...scheduleForm, is_active: e.target.checked })}
              />
              Live (students can see it). Hidden quizzes can't be started and give no XP.
            </label>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setScheduleQuiz(null)}>Cancel</Button>
            <Button onClick={saveSchedule} disabled={isSavingSchedule}>
              {isSavingSchedule && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save schedule
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Results Dialog */}
      <Dialog open={resultsQuiz !== null} onOpenChange={(open) => { if (!open) setResultsQuiz(null); }}>
        <DialogContent className="sm:max-w-3xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="font-display text-xl font-semibold">Results: {resultsQuiz?.exam_title}</DialogTitle>
            <DialogDescription>Attempts for this quiz, best score first. Times are Addis Ababa time.</DialogDescription>
          </DialogHeader>
          {isResultsLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : resultsError ? (
            <p className="py-8 text-center text-sm text-red-600">{resultsError}</p>
          ) : resultsPage ? (
            <div className="flex flex-col gap-4 min-h-0">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  ["Students", resultsPage.summary?.unique_students ?? 0],
                  ["Attempts", resultsPage.summary?.total_attempts ?? 0],
                  ["Finished", resultsPage.summary?.completed_attempts ?? 0],
                  ["Average score", resultsPage.summary?.average_score != null ? `${resultsPage.summary.average_score}%` : "-"],
                ].map(([label, value]) => (
                  <div key={String(label)} className="rounded-lg border border-[#E0E1DA] bg-[#FAFAF8] px-3 py-2">
                    <div className="text-xs text-[#6E6D78]">{label}</div>
                    <div className="mt-0.5 font-display text-lg font-semibold text-[#1B1A22]">{value}</div>
                  </div>
                ))}
              </div>
              {resultsPage.results.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">No one has taken this quiz yet.</p>
              ) : (
                <div className="overflow-auto rounded-lg border border-[#E0E1DA]">
                  <table className="w-full text-sm">
                    <thead className="bg-[#FAFAF8] text-left font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#6E6D78]">
                      <tr>
                        <th className="px-3 py-2">#</th>
                        <th className="px-3 py-2">Student</th>
                        <th className="px-3 py-2">Score</th>
                        <th className="px-3 py-2">Correct</th>
                        <th className="px-3 py-2">Time taken</th>
                        <th className="px-3 py-2">Finished</th>
                        <th className="px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resultsPage.results.map((r, i) => (
                        <tr key={r.id} className="border-t border-[#ECEDE7]">
                          <td className="px-3 py-2 text-slate-400">{(resultsPage.current_page - 1) * resultsPage.per_page + i + 1}</td>
                          <td className="px-3 py-2">
                            <div className="font-medium text-slate-900">{r.student?.name || `Student #${r.student?.id}`}</div>
                            {r.student?.department_name && <div className="text-xs text-slate-500">{r.student.department_name}</div>}
                          </td>
                          <td className="px-3 py-2 font-semibold">{r.score != null ? `${r.score}%` : "-"}</td>
                          <td className="px-3 py-2">{r.correct_answers ?? "-"}{r.total_questions ? ` / ${r.total_questions}` : ""}</td>
                          <td className="px-3 py-2">{formatDuration(r.time_taken_seconds)}</td>
                          <td className="px-3 py-2 text-xs">{r.completed_at ? formatAddis(`${r.completed_at.replace(" ", "T")}Z`) : "-"}</td>
                          <td className="px-3 py-2 text-xs">{r.auto_submitted ? "Auto-submitted" : r.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {resultsPage.last_page > 1 && resultsQuiz && (
                <div className="flex items-center justify-between text-sm">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={resultsPage.current_page <= 1}
                    onClick={() => loadResults(resultsQuiz, resultsPage.current_page - 1)}
                  >
                    Previous
                  </Button>
                  <span className="text-slate-500">Page {resultsPage.current_page} of {resultsPage.last_page}</span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={resultsPage.current_page >= resultsPage.last_page}
                    onClick={() => loadResults(resultsQuiz, resultsPage.current_page + 1)}
                  >
                    Next
                  </Button>
                </div>
              )}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
