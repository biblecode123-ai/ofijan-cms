"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { 
  categoryApi, 
  examApi, 
  userApi,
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

export default function AdminQuizzesPage() {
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
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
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
      const details = await examApi.getQuestions(quiz.id);
      setPreviewQuiz(details as any);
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

  const fetchPremiumUsers = async () => {
    try {
      setIsUsersLoading(true);
      const users = await userApi.getAll();
      
      const filtered = users.filter((u: any) => 
        u.role === 'student' &&
        u.telegram_chat_id 
      );
      
      setAllUsers(filtered);
      setSelectedUserIds(filtered.map((u: { id: number }) => u.id));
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
      const users = await userApi.getAll();
      const premiumUsers = users.filter((u: any) =>
        u.is_premium && 
        u.role === 'student' &&
        u.telegram_chat_id
      );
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
    <div className="p-1">
      <AdminDataTable
        title="Quiz Management"
        description="Schedule quizzes, check results, and create new ones in the exam editor with the Quiz category. Times are Addis Ababa time."
        columns={columns}
        data={quizzes}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={handlePageChange}
        onSearch={handleSearch}
        searchPlaceholder="Locate quizzes by title..."
        onAdd={() => router.push("/admin/exams/create")}
        addLabel="New Quiz"
        onDelete={handleDelete}
        actions={[
          {
            label: "Quick Preview",
            icon: Eye,
            onClick: handlePreview,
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
        <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col p-0 overflow-hidden rounded-2xl border-none shadow-2xl" aria-describedby="quiz-preview-desc">
          <DialogDescription id="quiz-preview-desc" className="sr-only">Preview of the quiz with all questions and details</DialogDescription>
          <div className="bg-slate-900 p-6 text-white shrink-0 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-primary/20 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl opacity-50" />
            
            <div className="relative z-10 flex flex-col gap-1">
              <div className="flex items-center gap-2 text-xs text-white/50 font-bold tracking-widest uppercase">
                <Eye className="w-3 h-3" />
                Live Preview Mode
              </div>
              <h2 className="text-2xl font-bold tracking-tight mt-1">{previewQuiz?.exam_title || "Loading Preview..."}</h2>
              <div className="flex items-center gap-4 mt-3">
                <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-full backdrop-blur-md">
                  <Calendar className="w-3.5 h-3.5 text-primary" />
                  <span className="text-xs font-semibold tracking-tight">{previewQuiz?.quiz_date ? new Date(previewQuiz.quiz_date).toDateString() : "-"}</span>
                </div>
                <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-full backdrop-blur-md">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-xs font-semibold tracking-tight">{previewQuiz?.exam_questions?.length || 0} Total Questions</span>
                </div>
                <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-full backdrop-blur-md">
                  <Clock className="w-3.5 h-3.5 text-amber-400" />
                  <span className="text-xs font-semibold tracking-tight">{previewQuiz?.total_time || 0} Minutes</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 bg-slate-50/50">
            {isPreviewLoading ? (
              <div className="flex flex-col items-center justify-center h-full py-20 gap-4">
                <div className="w-12 h-12 rounded-2xl bg-white border border-slate-100 flex items-center justify-center shadow-sm">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                </div>
                <p className="text-sm font-bold text-slate-800 tracking-tight">Synchronizing Quiz Data...</p>
              </div>
            ) : previewQuiz?.exam_questions && previewQuiz.exam_questions.length > 0 ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between px-1">
                   <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Question Sequence</h3>
                   <Badge className="bg-slate-200 text-slate-600 hover:bg-slate-200 border-none px-2 text-[10px] font-bold">EXAM QUESTIONS</Badge>
                </div>
                <div className="space-y-3">
                  {previewQuiz.exam_questions.map((q, idx) => (
                    <div key={idx} className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm hover:border-primary/20 hover:shadow-md transition-all group">
                      <div className="flex gap-4">
                        <div className="w-8 h-8 rounded-full bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0 group-hover:bg-primary/10 group-hover:border-primary/20 group-hover:text-primary transition-colors">
                          <span className="text-xs font-black font-mono">{String(idx + 1).padStart(2, '0')}</span>
                        </div>
                        <div className="flex flex-col gap-2">
                           <p className="text-sm font-bold text-slate-800 leading-snug tracking-tight">
                             {q.question?.question_text || "Missing question reference..."}
                           </p>
                           <div className="flex items-center gap-2 mt-1">
                             <Badge variant="outline" className="text-[9px] font-black uppercase px-2 h-4 bg-slate-50 border-slate-200 text-slate-500 tracking-wider">
                               {q.question?.question_type?.replace('_', ' ') || "unknown"}
                             </Badge>
                             <span className="text-[10px] font-bold text-slate-400 font-mono tracking-tighter uppercase">ID: {q.question?.id}</span>
                           </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
                <div className="flex flex-col items-center justify-center py-20 bg-white rounded-3xl border border-dashed border-slate-200">
                  <div className="w-16 h-16 rounded-full bg-slate-50 flex items-center justify-center mb-4">
                    <Plus className="w-8 h-8 text-slate-200" rotate={45} />
                  </div>
                  <p className="font-bold text-slate-800 tracking-tight">No Questions Mapped</p>
                  <p className="text-xs text-slate-400 font-medium max-w-[200px] text-center mt-1 leading-relaxed">
                    This quiz currently has no questions. Go to Exams to add questions.
                  </p>
                </div>
            )}
          </div>

          <DialogFooter className="p-6 bg-white border-t border-slate-100 shrink-0">
            <Button 
                onClick={() => setIsPreviewDialogOpen(false)} 
                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold h-12 rounded-xl"
            >
              Close Live Preview
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Broadcast Selection Dialog */}
      <Dialog open={isBroadcastDialogOpen} onOpenChange={setIsBroadcastDialogOpen}>
        <DialogContent className="sm:max-w-xl max-h-[85vh] flex flex-col p-0 overflow-hidden rounded-2xl border-none shadow-2xl" aria-describedby="quiz-broadcast-desc">
          <DialogDescription id="quiz-broadcast-desc" className="sr-only">Select premium students to receive a targeted broadcast for this quiz</DialogDescription>
          <div className="bg-primary p-6 text-white shrink-0 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2 blur-2xl opacity-50" />
            
            <div className="relative z-10 flex flex-col gap-1">
              <div className="flex items-center gap-2 text-xs text-white/70 font-bold tracking-widest uppercase">
                <Send className="w-3 h-3" />
                Targeted Broadcast
              </div>
              <h2 className="text-2xl font-bold tracking-tight mt-1">Select Recipients</h2>
              <p className="text-white/80 text-sm font-medium mt-1">
                Choose the premium students who will receive the <b>{broadcastQuiz?.quiz_date ? new Date(broadcastQuiz.quiz_date).toLocaleDateString() : 'Quiz'}</b> broadcast.
              </p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 bg-slate-50/50">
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

          <DialogFooter className="p-6 bg-white border-t border-slate-100 shrink-0 gap-3">
            <Button 
                variant="ghost"
                onClick={() => setIsBroadcastDialogOpen(false)} 
                className="flex-1 text-slate-500 font-bold"
            >
              Cancel
            </Button>
            <Button 
                onClick={confirmBroadcast} 
                disabled={isSendingBroadcast || selectedUserIds.length === 0}
                className="flex-[2] bg-primary hover:bg-primary/95 text-white font-bold h-12 rounded-xl shadow-lg shadow-primary/20"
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
            <DialogTitle>Schedule quiz</DialogTitle>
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
                className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm"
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
            <DialogTitle>Results: {resultsQuiz?.exam_title}</DialogTitle>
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
                  <div key={String(label)} className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2">
                    <div className="text-[11px] font-semibold text-slate-500">{label}</div>
                    <div className="text-lg font-bold text-slate-900">{value}</div>
                  </div>
                ))}
              </div>
              {resultsPage.results.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">No one has taken this quiz yet.</p>
              ) : (
                <div className="overflow-auto border border-slate-100 rounded-xl">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-left text-xs text-slate-500">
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
                        <tr key={r.id} className="border-t border-slate-100">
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
