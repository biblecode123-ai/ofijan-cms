"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BarChart3,
  BookOpen,
  LineChart,
  Table2,
  CheckCircle2,
  Copy,
  Crown,
  Eye,
  FileUp,
  GripVertical,
  History,
  Lightbulb,
  Link2,
  Loader2,
  Lock,
  Music,
  Pencil,
  Plus,
  Radio,
  RefreshCw,
  Rocket,
  Save,
  Search,
  Trash2,
  Video,
  X,
  Zap,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { adminLeagueApi, type League } from "@/lib/api";
import { ImageField } from "@/components/questions/editor/ImageField";
import { MathTextarea } from "@/components/questions/editor/MathTextarea";
import { ChartEditor } from "@/components/standalone-quiz/ChartEditor";
import { TableEditor } from "@/components/standalone-quiz/TableEditor";
import { OptionImageButton } from "@/components/standalone-quiz/OptionImageButton";
import { QuestionBankDialog } from "@/components/standalone-quiz/QuestionBankDialog";
import { QuizPreviewDialog } from "@/components/standalone-quiz/QuizPreviewDialog";
import { QuizImportDialog } from "@/components/standalone-quiz/QuizImportDialog";
import { AudioField, VideoField } from "@/components/standalone-quiz/QuestionMediaFields";
import { clearAutosave, loadAutosave, saveAutosave, savedAgo, type AutosaveEntry } from "@/lib/quiz-autosave";
import {
  changeQuestionType,
  draftKey,
  draftsToPayload,
  duplicateQuestion,
  emptyChart,
  emptyQuestion,
  emptyTable,
  isBlankQuestion,
  mergeImportedQuestions,
  moveItem,
  DIFFICULTY_LABELS,
  QUESTION_TYPE_LABELS,
  QUIZ_LIMITS,
  fromLocalInput,
  questionToDraft,
  quizWindowState,
  standaloneQuizApi,
  toLocalInput,
  validateQuestions,
  type BankDrafts,
  type Difficulty,
  type QuestionDraft,
  type StandaloneQuestionType,
  type StandaloneQuiz,
  type StandaloneQuizPayload,
  type StandaloneQuizReport,
} from "@/lib/standalone-quiz-api";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://ofijan.com").replace(/\/+$/, "");

const STATE_STYLE: Record<string, string> = {
  draft: "bg-slate-100 text-slate-700 border-slate-200",
  scheduled: "bg-amber-50 text-amber-800 border-amber-200",
  open: "bg-emerald-50 text-emerald-800 border-emerald-200",
  closed: "bg-zinc-100 text-zinc-600 border-zinc-200",
  archived: "bg-zinc-100 text-zinc-500 border-zinc-200",
};

const STATE_LABEL: Record<string, string> = {
  draft: "Draft",
  scheduled: "Scheduled",
  open: "Live",
  closed: "Closed",
  archived: "Archived",
};

interface QuizForm {
  title: string;
  description: string;
  instructions: string;
  league_id: string;
  duration_minutes: string;
  max_attempts: string;
  xp_reward: string;
  shuffle_questions: boolean;
  shuffle_options: boolean;
  show_correct_answers: boolean;
  show_explanations: boolean;
  starts_at: string;
  ends_at: string;
}

const EMPTY_FORM: QuizForm = {
  title: "",
  description: "",
  instructions: "",
  league_id: "",
  duration_minutes: "10",
  max_attempts: "",
  xp_reward: "0",
  shuffle_questions: true,
  shuffle_options: true,
  show_correct_answers: true,
  show_explanations: true,
  starts_at: "",
  ends_at: "",
};

function quizToForm(quiz: StandaloneQuiz): QuizForm {
  return {
    title: quiz.title ?? "",
    description: quiz.description ?? "",
    instructions: quiz.instructions ?? "",
    league_id: quiz.league_id ? String(quiz.league_id) : "",
    duration_minutes: quiz.duration_seconds ? String(Math.round((quiz.duration_seconds / 60) * 100) / 100) : "",
    max_attempts: quiz.max_attempts ? String(quiz.max_attempts) : "",
    xp_reward: String(quiz.xp_reward ?? 0),
    shuffle_questions: quiz.shuffle_questions ?? true,
    shuffle_options: quiz.shuffle_options ?? true,
    show_correct_answers: quiz.show_correct_answers ?? true,
    show_explanations: quiz.show_explanations ?? true,
    starts_at: toLocalInput(quiz.starts_at),
    ends_at: toLocalInput(quiz.ends_at),
  };
}

function leaguesFrom(res: unknown): League[] {
  if (Array.isArray(res)) return res as League[];
  const data = (res as { data?: unknown } | null)?.data;
  return Array.isArray(data) ? (data as League[]) : [];
}

function formatWindow(quiz: StandaloneQuiz): string {
  const fmt = (v?: string | null) =>
    v ? new Date(v).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : null;
  const start = fmt(quiz.starts_at);
  const end = fmt(quiz.ends_at);
  if (start && end) return `${start} – ${end}`;
  if (start) return `From ${start}`;
  if (end) return `Until ${end}`;
  return "Always open";
}

/**
 * The one Quizzes page: quizzes built here (with questions written here or
 * pulled from the exam bank), plus the older exam-style quizzes below them.
 * A quiz linked to a league counts toward that league's XP, the daily
 * streak and the leaderboard (rules on Quiz Rules (XP)).
 */
export default function QuizzesPage() {
  const [quizzes, setQuizzes] = useState<StandaloneQuiz[]>([]);
  const [leagues, setLeagues] = useState<League[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [leagueFilter, setLeagueFilter] = useState("");
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);

  const [editing, setEditing] = useState<StandaloneQuiz | "new" | null>(null);
  const [reportFor, setReportFor] = useState<StandaloneQuiz | null>(null);
  const [deleteFor, setDeleteFor] = useState<StandaloneQuiz | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await standaloneQuizApi.list({ search: search.trim(), status, league_id: leagueFilter, page });
      setQuizzes(res.data);
      setLastPage(res.last_page);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load quizzes.");
    } finally {
      setLoading(false);
    }
  }, [search, status, leagueFilter, page]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => {
    adminLeagueApi
      .getLeagues()
      .then((res) => setLeagues(leaguesFrom(res)))
      .catch(() => setLeagues([]));
  }, []);

  const stats = useMemo(() => {
    const live = quizzes.filter((q) => quizWindowState(q) === "open").length;
    const drafts = quizzes.filter((q) => q.status === "draft").length;
    const attempts = quizzes.reduce((sum, q) => sum + (q.attempts_count ?? 0), 0);
    const linked = quizzes.filter((q) => q.league_id).length;
    return { live, drafts, attempts, linked };
  }, [quizzes]);

  const publish = async (quiz: StandaloneQuiz) => {
    setBusyId(quiz.id);
    try {
      await standaloneQuizApi.publish(quiz.id);
      toast.success(`"${quiz.title}" is published.`);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not publish.");
    } finally {
      setBusyId(null);
    }
  };

  const duplicate = async (quiz: StandaloneQuiz) => {
    setBusyId(quiz.id);
    try {
      const copy = await standaloneQuizApi.duplicate(quiz.id);
      toast.success(`Made "${copy.title}" as a draft.`);
      setEditing(copy);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not duplicate.");
    } finally {
      setBusyId(null);
    }
  };

  const remove = async () => {
    if (!deleteFor) return;
    setBusyId(deleteFor.id);
    try {
      await standaloneQuizApi.remove(deleteFor.id);
      toast.success(`"${deleteFor.title}" was deleted.`);
      setDeleteFor(null);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete.");
    } finally {
      setBusyId(null);
    }
  };

  if (editing) {
    return (
      <QuizEditor
        quiz={editing === "new" ? null : editing}
        leagues={leagues}
        onClose={() => {
          setEditing(null);
          // Reload even after Cancel: Duplicate makes the copy before the editor opens.
          load();
        }}
      />
    );
  }

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Quizzes</h1>
          <p className="text-sm text-muted-foreground">
            Build quizzes with images, math, charts and tables, or pull questions from the exam bank. Link one to a league and its XP counts toward the league board, the daily streak and the
            student&apos;s total. XP amounts are on{" "}
            <Link href="/admin/quiz-rules" className="font-medium text-primary underline-offset-2 hover:underline">
              Quiz Rules (XP)
            </Link>
            .
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={load} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button onClick={() => setEditing("new")} data-testid="new-quiz">
            <Plus className="mr-2 h-4 w-4" />
            New quiz
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Quizzes" value={total} />
        <StatTile label="Live now (this page)" value={stats.live} />
        <StatTile label="Linked to a league (this page)" value={stats.linked} />
        <StatTile label="Attempts (this page)" value={stats.attempts} />
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 pt-6 md:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by title"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9"
            />
          </div>
          <select
            className="h-10 rounded-md border bg-background px-3 text-sm"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            aria-label="Status"
          >
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </select>
          <select
            className="h-10 rounded-md border bg-background px-3 text-sm"
            value={leagueFilter}
            onChange={(e) => {
              setLeagueFilter(e.target.value);
              setPage(1);
            }}
            aria-label="League"
          >
            <option value="">All leagues</option>
            {leagues.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      {error && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="pt-6 text-sm text-red-700">{error}</CardContent>
        </Card>
      )}

      {loading && quizzes.length === 0 ? (
        <div className="flex items-center justify-center py-16 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Loading quizzes…
        </div>
      ) : quizzes.length === 0 && !error ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <Zap className="h-10 w-10 text-amber-500" />
            <div className="text-lg font-semibold">No quizzes yet</div>
            <p className="max-w-md text-sm text-muted-foreground">
              Make a quiz, link it to a league and publish it. Students see it on the Quiz Hub and on the league page.
            </p>
            <Button onClick={() => setEditing("new")}>
              <Plus className="mr-2 h-4 w-4" />
              New quiz
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {quizzes.map((quiz) => {
            const state = quizWindowState(quiz);
            const attempts = quiz.attempts_count ?? 0;
            return (
              <Card key={quiz.id} data-testid={`quiz-row-${quiz.id}`}>
                <CardContent className="flex flex-col gap-4 pt-6 lg:flex-row lg:items-center">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-base font-semibold">{quiz.title}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${STATE_STYLE[state]}`}>
                        {STATE_LABEL[state]}
                      </span>
                      {quiz.league ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-xs font-medium text-violet-800">
                          <Crown className="h-3 w-3" />
                          {quiz.league.name}
                        </span>
                      ) : (
                        <span className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">No league</span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span>{quiz.questions_count ?? 0} questions</span>
                      <span>{attempts} attempts</span>
                      <span>
                        {quiz.duration_seconds ? `${Math.round(quiz.duration_seconds / 60)} min` : "No time limit"}
                      </span>
                      <span>{quiz.xp_reward ? `${quiz.xp_reward} XP for finishing` : "Default finish XP"}</span>
                      <span>{formatWindow(quiz)}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {quiz.status === "draft" && (
                      <Button size="sm" onClick={() => publish(quiz)} disabled={busyId === quiz.id}>
                        {busyId === quiz.id ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Rocket className="mr-1 h-4 w-4" />}
                        Publish
                      </Button>
                    )}
                    <Button size="sm" variant="outline" onClick={() => setEditing(quiz)}>
                      <Pencil className="mr-1 h-4 w-4" />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => duplicate(quiz)}
                      disabled={busyId === quiz.id}
                      data-testid={`duplicate-${quiz.id}`}
                    >
                      <Copy className="mr-1 h-4 w-4" />
                      Duplicate
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setReportFor(quiz)} disabled={attempts === 0}>
                      <BarChart3 className="mr-1 h-4 w-4" />
                      Report
                    </Button>
                    {quiz.league_id && (
                      <Button size="sm" variant="outline" asChild>
                        <a href={`${SITE_URL}/leagues/${quiz.league_id}/live`} target="_blank" rel="noreferrer">
                          <Radio className="mr-1 h-4 w-4" />
                          Live board
                        </a>
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-red-600 hover:text-red-700"
                      onClick={() => setDeleteFor(quiz)}
                      aria-label={`Delete ${quiz.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {lastPage > 1 && (
        <div className="flex items-center justify-center gap-3 text-sm">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </Button>
          <span>
            Page {page} of {lastPage}
          </span>
          <Button variant="outline" size="sm" disabled={page >= lastPage} onClick={() => setPage((p) => p + 1)}>
            Next
          </Button>
        </div>
      )}


      <ReportDialog quiz={reportFor} onClose={() => setReportFor(null)} />

      <Dialog open={!!deleteFor} onOpenChange={(open) => !open && setDeleteFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this quiz?</DialogTitle>
            <DialogDescription>
              &quot;{deleteFor?.title}&quot; leaves the Quiz Hub. XP that students already earned stays on their totals and league
              boards.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteFor(null)}>
              Keep it
            </Button>
            <Button variant="destructive" onClick={remove} disabled={busyId === deleteFor?.id}>
              {busyId === deleteFor?.id && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete quiz
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatTile({ label, value }: { label: string; value: number }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="text-2xl font-bold">{value}</div>
        <div className="text-xs text-muted-foreground">{label}</div>
      </CardContent>
    </Card>
  );
}

function ReportDialog({ quiz, onClose }: { quiz: StandaloneQuiz | null; onClose: () => void }) {
  const [report, setReport] = useState<StandaloneQuizReport | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!quiz) {
      setReport(null);
      return;
    }
    setLoading(true);
    standaloneQuizApi
      .report(quiz.id)
      .then(setReport)
      .catch((err) => toast.error(err instanceof Error ? err.message : "Could not load the report."))
      .finally(() => setLoading(false));
  }, [quiz]);

  return (
    <Dialog open={!!quiz} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{quiz?.title}: results</DialogTitle>
          <DialogDescription>How students did on each question. The hardest questions are worth reviewing.</DialogDescription>
        </DialogHeader>
        {loading || !report ? (
          <div className="flex items-center justify-center py-10 text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            Loading…
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-lg border p-3">
                <div className="text-xl font-bold">{report.summary.attempts}</div>
                <div className="text-xs text-muted-foreground">Attempts</div>
              </div>
              <div className="rounded-lg border p-3">
                <div className="text-xl font-bold">{report.summary.unique_students}</div>
                <div className="text-xs text-muted-foreground">Students</div>
              </div>
              <div className="rounded-lg border p-3">
                <div className="text-xl font-bold">{Math.round(Number(report.summary.average_percentage) || 0)}%</div>
                <div className="text-xs text-muted-foreground">Average score</div>
              </div>
            </div>
            <div className="space-y-3">
              {report.questions.map((q, i) => {
                const pct = Math.round(Number(q.accuracy_percentage) || 0);
                const tone = pct >= 70 ? "bg-emerald-500" : pct >= 40 ? "bg-amber-500" : "bg-red-500";
                return (
                  <div key={q.question_id} className="space-y-1">
                    <div className="flex justify-between gap-3 text-sm">
                      <span className="line-clamp-2">
                        {i + 1}. {q.question_text}
                      </span>
                      <span className="shrink-0 font-medium">
                        {pct}% <span className="text-xs text-muted-foreground">({q.correct_responses}/{q.responses})</span>
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <div className={`h-full ${tone}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function QuizEditor({
  quiz,
  leagues,
  onClose,
}: {
  quiz: StandaloneQuiz | null;
  leagues: League[];
  onClose: (saved: boolean) => void;
}) {
  const [form, setForm] = useState<QuizForm>(quiz ? quizToForm(quiz) : EMPTY_FORM);
  const [questions, setQuestions] = useState<QuestionDraft[]>(quiz ? [] : [emptyQuestion()]);
  const [loading, setLoading] = useState(!!quiz);
  const [saving, setSaving] = useState<null | "save" | "publish">(null);
  const [current, setCurrent] = useState<StandaloneQuiz | null>(quiz);
  const [bankOpen, setBankOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [importedIds, setImportedIds] = useState<Set<number>>(() => new Set());
  const [importOpen, setImportOpen] = useState(false);
  const [restore, setRestore] = useState<AutosaveEntry<QuizForm> | null>(null);
  const [autosaved, setAutosaved] = useState<null | { at: string; note: string }>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  // Read in drag events, which can fire before React re-renders with the new state.
  const dragFrom = useRef<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  /** What the editor held when it opened; autosave starts once that changes. */
  const baseline = useRef<string | null>(quiz ? null : JSON.stringify({ form: EMPTY_FORM, questions: [] }));
  const locked = (current?.attempts_count ?? 0) > 0;
  const quizId = quiz?.id ?? null;

  // Offer back unsaved work from an earlier visit.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const entry = loadAutosave(window.localStorage, quizId, EMPTY_FORM);
    if (entry && (entry.questions.some((q) => !isBlankQuestion(q)) || entry.form.title.trim())) setRestore(entry);
  }, [quizId]);

  useEffect(() => {
    if (!quiz) return;
    standaloneQuizApi
      .get(quiz.id)
      .then((full) => {
        setCurrent({ ...quiz, ...full });
        setForm(quizToForm(full));
        const drafts = (full.questions ?? []).map(questionToDraft);
        setQuestions(drafts);
        baseline.current = JSON.stringify({ form: quizToForm(full), questions: drafts });
      })
      .catch((err) => toast.error(err instanceof Error ? err.message : "Could not load the quiz."))
      .finally(() => setLoading(false));
  }, [quiz]);

  // Keep unsaved work in this browser while the editor is open.
  useEffect(() => {
    if (loading || restore || baseline.current === null || typeof window === "undefined") return;
    const snapshot = JSON.stringify({ form, questions: questions.filter((q) => !isBlankQuestion(q)) });
    const base = JSON.parse(baseline.current) as { form: QuizForm; questions: QuestionDraft[] };
    if (snapshot === JSON.stringify({ form: base.form, questions: base.questions.filter((q) => !isBlankQuestion(q)) })) return;
    const timer = window.setTimeout(() => {
      const result = saveAutosave(window.localStorage, quizId, form, questions);
      if (result === "failed") setAutosaved({ at: new Date().toISOString(), note: "This browser is out of room, so changes are not kept here." });
      else
        setAutosaved({
          at: new Date().toISOString(),
          note: result === "saved" ? "Changes kept in this browser" : "Changes kept in this browser, without new images and audio",
        });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [form, questions, loading, restore, quizId]);

  const restoreAutosave = () => {
    if (!restore) return;
    setForm(restore.form);
    setQuestions(restore.questions.length ? restore.questions : [emptyQuestion()]);
    toast.success(
      restore.mediaDropped
        ? "Restored your unsaved changes. New images and audio did not fit in the browser, so add them again."
        : "Restored your unsaved changes."
    );
    setRestore(null);
  };

  const discardAutosave = () => {
    if (typeof window !== "undefined") clearAutosave(window.localStorage, quizId);
    setRestore(null);
  };

  const importQuestions = (imported: QuestionDraft[]) => {
    setQuestions((qs) => [...qs.filter((q) => !isBlankQuestion(q)), ...imported]);
    toast.success(`Added ${imported.length} ${imported.length === 1 ? "question" : "questions"}. Check them before publishing.`);
    setImportOpen(false);
  };

  const dropQuestion = (to: number) => {
    const from = dragFrom.current;
    if (from !== null && from !== to) setQuestions((qs) => moveItem(qs, from, to));
    dragFrom.current = null;
    setDragIndex(null);
    setDropIndex(null);
  };

  const set = <K extends keyof QuizForm>(key: K, value: QuizForm[K]) => setForm((f) => ({ ...f, [key]: value }));
  const problems = useMemo(() => validateQuestions(questions), [questions]);
  const totalPoints = questions.reduce((sum, q) => sum + (Number(q.points) || 0), 0);

  const updateQuestion = (key: string, patch: Partial<QuestionDraft>) =>
    setQuestions((qs) => qs.map((q) => (q.key === key ? { ...q, ...patch } : q)));

  const moveQuestion = (index: number, delta: number) =>
    setQuestions((qs) => {
      const next = [...qs];
      const target = index + delta;
      if (target < 0 || target >= next.length) return qs;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const importFromBank = (drafts: BankDrafts) => {
    const { questions: next, added } = mergeImportedQuestions(questions, drafts.questions, importedIds);
    setQuestions(next);
    setImportedIds((ids) => new Set([...ids, ...added]));
    const skipped = drafts.skipped.length;
    toast.success(
      `Added ${added.length} ${added.length === 1 ? "question" : "questions"}.` +
        (skipped ? ` ${skipped} could not be used in a quiz.` : "")
    );
    drafts.notes.slice(0, 3).forEach((n) => toast.message(n.note));
  };

  const setCorrect = (q: QuestionDraft, optionKey: string, checked: boolean) => {
    const options = q.options.map((o) =>
      q.question_type !== "multiple_choice"
        ? { ...o, is_correct: o.key === optionKey }
        : o.key === optionKey
          ? { ...o, is_correct: checked }
          : o
    );
    updateQuestion(q.key, { options });
  };

  const buildPayload = (): StandaloneQuizPayload | null => {
    if (!form.title.trim()) {
      toast.error("Give the quiz a title.");
      return null;
    }
    const minutes = Number(form.duration_minutes);
    if (form.duration_minutes && (!Number.isFinite(minutes) || minutes <= 0 || minutes > 1440)) {
      toast.error("Time limit must be between 1 and 1440 minutes, or empty for no limit.");
      return null;
    }
    const xp = Number(form.xp_reward || 0);
    if (!Number.isInteger(xp) || xp < 0 || xp > 100000) {
      toast.error("Finish XP must be a whole number from 0 to 100000.");
      return null;
    }
    const attempts = form.max_attempts ? Number(form.max_attempts) : null;
    if (attempts !== null && (!Number.isInteger(attempts) || attempts < 1 || attempts > 100)) {
      toast.error("Attempts allowed must be 1 to 100, or empty for unlimited.");
      return null;
    }
    const starts = fromLocalInput(form.starts_at);
    const ends = fromLocalInput(form.ends_at);
    if (starts && ends && new Date(ends) < new Date(starts)) {
      toast.error("The quiz must close after it opens.");
      return null;
    }
    const payload: StandaloneQuizPayload = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      instructions: form.instructions.trim() || null,
      league_id: form.league_id ? Number(form.league_id) : null,
      duration_seconds: form.duration_minutes ? Math.round(minutes * 60) : null,
      max_attempts: attempts,
      xp_reward: xp,
      shuffle_questions: form.shuffle_questions,
      shuffle_options: form.shuffle_options,
      show_correct_answers: form.show_correct_answers,
      show_explanations: form.show_explanations,
      starts_at: starts,
      ends_at: ends,
    };
    if (!locked) payload.questions = draftsToPayload(questions.filter((q) => q.question_text.trim()));
    return payload;
  };

  const save = async (andPublish: boolean) => {
    const payload = buildPayload();
    if (!payload) return;
    if (andPublish && problems.length > 0) {
      toast.error(problems[0]);
      return;
    }
    setSaving(andPublish ? "publish" : "save");
    try {
      const saved = current ? await standaloneQuizApi.update(current.id, payload) : await standaloneQuizApi.create(payload);
      if (andPublish && saved?.id) await standaloneQuizApi.publish(saved.id);
      if (typeof window !== "undefined") clearAutosave(window.localStorage, quizId);
      toast.success(andPublish ? "Quiz saved and published." : "Quiz saved.");
      onClose(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the quiz.");
    } finally {
      setSaving(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Loading quiz…
      </div>
    );
  }

  const selectedLeague = leagues.find((l) => String(l.id) === form.league_id);
  const isPublished = current?.status === "published";

  return (
    <div className="space-y-6 p-4 pb-28 md:p-6 md:pb-28">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => onClose(false)} aria-label="Back to quizzes">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{current ? "Edit quiz" : "New quiz"}</h1>
          <p className="text-sm text-muted-foreground">
            {isPublished ? "This quiz is live. Changes show to students straight away." : "Save as a draft, or publish when it's ready."}
          </p>
        </div>
      </div>

      {restore && (
        <div
          className="flex flex-col gap-3 rounded-lg border border-sky-200 bg-sky-50 p-4 text-sm text-sky-950 sm:flex-row sm:items-center sm:justify-between"
          data-testid="autosave-restore"
        >
          <div className="flex items-start gap-2">
            <History className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              You have unsaved changes to this quiz from {savedAgo(restore.savedAt)} ({restore.questions.filter((q) => !isBlankQuestion(q)).length}{" "}
              questions). Restore them?
            </span>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={discardAutosave}>
              Discard
            </Button>
            <Button size="sm" onClick={restoreAutosave} data-testid="autosave-restore-button">
              Restore
            </Button>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="quiz-title">Title</Label>
              <Input
                id="quiz-title"
                value={form.title}
                onChange={(e) => set("title", e.target.value)}
                placeholder="Grade 12 Biology: Cells sprint"
                maxLength={255}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="quiz-description">Description</Label>
              <Textarea
                id="quiz-description"
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
                rows={2}
                placeholder="What the quiz covers. Students see this on the Quiz Hub."
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="quiz-instructions">Instructions</Label>
              <Textarea
                id="quiz-instructions"
                value={form.instructions}
                onChange={(e) => set("instructions", e.target.value)}
                rows={2}
                placeholder="Shown before the student starts."
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Crown className="h-4 w-4 text-violet-600" />
              League and XP
            </CardTitle>
            <CardDescription>A linked quiz adds to the league&apos;s board, the streak and the student&apos;s XP.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="quiz-league">League</Label>
              <select
                id="quiz-league"
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                value={form.league_id}
                onChange={(e) => set("league_id", e.target.value)}
              >
                <option value="">No league (XP and streak only)</option>
                {leagues.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                    {l.is_active === false ? " (inactive)" : ""}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">
                {selectedLeague
                  ? `Members of ${selectedLeague.name} earn league points equal to the XP they win here.`
                  : "Without a league, students still earn XP and keep their streak."}
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="quiz-xp">Finish XP</Label>
              <Input
                id="quiz-xp"
                type="number"
                min={0}
                max={100000}
                value={form.xp_reward}
                onChange={(e) => set("xp_reward", e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Paid once for finishing, on top of XP per correct answer and the speed, answer streak and perfect score bonuses. 0
                uses the default on Quiz Rules (XP). Only a student&apos;s first attempt earns XP.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="quiz-duration">Time limit (min)</Label>
                <Input
                  id="quiz-duration"
                  type="number"
                  min={1}
                  max={1440}
                  value={form.duration_minutes}
                  onChange={(e) => set("duration_minutes", e.target.value)}
                  placeholder="No limit"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="quiz-attempts">Attempts allowed</Label>
                <Input
                  id="quiz-attempts"
                  type="number"
                  min={1}
                  max={100}
                  value={form.max_attempts}
                  onChange={(e) => set("max_attempts", e.target.value)}
                  placeholder="Unlimited"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Schedule</CardTitle>
            <CardDescription>Leave both empty to keep the quiz open. Times are in your own time zone.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="quiz-starts">Opens</Label>
              <Input id="quiz-starts" type="datetime-local" value={form.starts_at} onChange={(e) => set("starts_at", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="quiz-ends">Closes</Label>
              <Input id="quiz-ends" type="datetime-local" value={form.ends_at} onChange={(e) => set("ends_at", e.target.value)} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Play settings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(
              [
                ["shuffle_questions", "Shuffle questions"],
                ["shuffle_options", "Shuffle answers"],
                ["show_correct_answers", "Show correct answers after"],
                ["show_explanations", "Show explanations after"],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="flex items-center justify-between gap-3">
                <Label htmlFor={`quiz-${key}`} className="font-normal">
                  {label}
                </Label>
                <Switch id={`quiz-${key}`} checked={form[key]} onCheckedChange={(v: boolean) => set(key, v)} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
          <div>
            <CardTitle>Questions</CardTitle>
            <CardDescription>
              {questions.length} questions, {totalPoints} points in total. Each point is worth the XP per correct point on Quiz Rules
              (XP).
            </CardDescription>
          </div>
          {!locked && (
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" onClick={() => setImportOpen(true)} data-testid="open-import">
                <FileUp className="mr-2 h-4 w-4" />
                Import questions
              </Button>
              <Button variant="outline" onClick={() => setBankOpen(true)} data-testid="open-bank">
                <BookOpen className="mr-2 h-4 w-4" />
                Add from question bank
              </Button>
              <Button variant="outline" onClick={() => setQuestions((qs) => [...qs, emptyQuestion()])}>
                <Plus className="mr-2 h-4 w-4" />
                Add question
              </Button>
            </div>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {locked && (
            <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <Lock className="mt-0.5 h-4 w-4 shrink-0" />
              Students have already taken this quiz, so its questions are locked to keep scores and XP fair. You can still change the
              details, league, schedule and settings.
            </div>
          )}
          {questions.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">No questions yet. Add the first one.</p>
          )}
          {questions.map((q, index) => (
            <div
              key={q.key}
              className={`rounded-lg border p-4 transition ${dragIndex === index ? "opacity-50" : ""} ${
                dropIndex === index && dragIndex !== index ? "border-primary ring-2 ring-primary/30" : ""
              }`}
              data-testid={`question-${index + 1}`}
              onDragOver={(e) => {
                if (dragFrom.current === null) return;
                e.preventDefault();
                if (dropIndex !== index) setDropIndex(index);
              }}
              onDrop={(e) => {
                e.preventDefault();
                dropQuestion(index);
              }}
            >
              <div className="mb-3 flex flex-wrap items-center gap-2">
                {!locked && (
                  <span
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", String(index));
                      dragFrom.current = index;
                      // Restyle after the browser has taken its drag image; changing it now can cancel the drag.
                      window.setTimeout(() => setDragIndex(index), 0);
                    }}
                    onDragEnd={() => {
                      dragFrom.current = null;
                      setDragIndex(null);
                      setDropIndex(null);
                    }}
                    className="cursor-grab text-muted-foreground hover:text-foreground"
                    title="Drag to reorder"
                    data-testid={`drag-${index + 1}`}
                  >
                    <GripVertical className="h-5 w-5" />
                  </span>
                )}
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  {index + 1}
                </span>
                <select
                  className="h-9 rounded-md border bg-background px-2 text-sm"
                  value={q.question_type}
                  disabled={locked}
                  aria-label={`Question ${index + 1} type`}
                  onChange={(e) => updateQuestion(q.key, changeQuestionType(q, e.target.value as StandaloneQuestionType))}
                >
                  {(Object.keys(QUESTION_TYPE_LABELS) as StandaloneQuestionType[]).map((type) => (
                    <option key={type} value={type}>
                      {QUESTION_TYPE_LABELS[type]}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-1">
                  <Label htmlFor={`points-${q.key}`} className="text-xs font-normal text-muted-foreground">
                    Points
                  </Label>
                  <Input
                    id={`points-${q.key}`}
                    type="number"
                    min={0.01}
                    max={1000}
                    step="any"
                    className="h-9 w-20"
                    value={q.points}
                    disabled={locked}
                    onChange={(e) => updateQuestion(q.key, { points: e.target.value })}
                  />
                </div>
                {!locked && (
                  <div className="ml-auto flex gap-1">
                    <Button variant="ghost" size="icon" onClick={() => moveQuestion(index, -1)} disabled={index === 0} aria-label="Move up">
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => moveQuestion(index, 1)}
                      disabled={index === questions.length - 1}
                      aria-label="Move down"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Duplicate question"
                      onClick={() =>
                        setQuestions((qs) => [...qs.slice(0, index + 1), duplicateQuestion(q), ...qs.slice(index + 1)])
                      }
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-red-600"
                      aria-label="Remove question"
                      onClick={() => setQuestions((qs) => qs.filter((x) => x.key !== q.key))}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>

              <QuestionBody
                q={q}
                index={index}
                locked={locked}
                update={(patch) => updateQuestion(q.key, patch)}
                setCorrect={(optionKey, checked) => setCorrect(q, optionKey, checked)}
              />

              <QuestionSettings q={q} n={index + 1} locked={locked} update={(patch) => updateQuestion(q.key, patch)} />

              <MathTextarea
                className="mt-3"
                value={q.explanation}
                disabled={locked}
                rows={2}
                placeholder="Explanation (optional, shown with the answer when students review the quiz)"
                ariaLabel={`Question ${index + 1} explanation`}
                compactToolbar
                onChange={(value) => updateQuestion(q.key, { explanation: value })}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <QuestionBankDialog
        open={bankOpen}
        onClose={() => setBankOpen(false)}
        onImport={importFromBank}
        alreadyImported={importedIds}
      />
      <QuizImportDialog open={importOpen} onClose={() => setImportOpen(false)} onImport={importQuestions} />
      <QuizPreviewDialog
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={form.title}
        instructions={form.instructions}
        questions={questions}
      />

      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-3 md:flex-row md:items-center md:justify-between">
          <div className="space-y-0.5 text-sm">
            {autosaved && (
              <div className="text-xs text-muted-foreground" data-testid="autosave-status">
                {autosaved.note}
              </div>
            )}
            {problems.length === 0 ? (
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                Ready to publish
              </span>
            ) : (
              <span className="text-amber-700">
                {problems.length} {problems.length === 1 ? "thing" : "things"} to fix before publishing: {problems[0]}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => onClose(false)}>
              Cancel
            </Button>
            <Button variant="outline" onClick={() => setPreviewOpen(true)} data-testid="preview-quiz">
              <Eye className="mr-2 h-4 w-4" />
              Preview
            </Button>
            <Button variant="outline" onClick={() => save(false)} disabled={!!saving} data-testid="save-quiz">
              {saving === "save" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {isPublished ? "Save changes" : "Save draft"}
            </Button>
            {!isPublished && (
              <Button onClick={() => save(true)} disabled={!!saving || problems.length > 0} data-testid="publish-quiz">
                {saving === "publish" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Rocket className="mr-2 h-4 w-4" />}
                Save and publish
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const letter = (i: number) => String.fromCharCode(65 + i);

/**
 * The content of one question: text with formulas, an image, a reading
 * passage, a chart, a table, and the answers for its type. Uses the same
 * image picker and formula field as the exam question editor.
 */
function QuestionBody({
  q,
  index,
  locked,
  update,
  setCorrect,
}: {
  q: QuestionDraft;
  index: number;
  locked: boolean;
  update: (patch: Partial<QuestionDraft>) => void;
  setCorrect: (optionKey: string, checked: boolean) => void;
}) {
  const [showPassage, setShowPassage] = useState(!!(q.passage || q.passage_title));
  const [showVideo, setShowVideo] = useState(!!q.video_url);
  const [showAudio, setShowAudio] = useState(!!q.audio);
  const n = index + 1;
  const setOption = (key: string, patch: Partial<QuestionDraft["options"][number]>) =>
    update({ options: q.options.map((x) => (x.key === key ? { ...x, ...patch } : x)) });

  return (
    <div className="space-y-3">
      {showPassage && (
        <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/40 p-3" data-testid="passage-editor">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-amber-700" />
            <Input
              value={q.passage_title}
              disabled={locked}
              placeholder="Passage title (optional)"
              aria-label={`Question ${n} passage title`}
              className="h-8"
              onChange={(e) => update({ passage_title: e.target.value })}
            />
            {!locked && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-red-600"
                onClick={() => {
                  update({ passage: "", passage_title: "" });
                  setShowPassage(false);
                }}
              >
                <Trash2 className="mr-1 h-4 w-4" />
                Remove
              </Button>
            )}
          </div>
          <MathTextarea
            value={q.passage}
            disabled={locked}
            rows={4}
            placeholder="Reading passage or case shown above the question"
            ariaLabel={`Question ${n} passage`}
            onChange={(value) => update({ passage: value })}
          />
        </div>
      )}

      <MathTextarea
        value={q.question_text}
        disabled={locked}
        rows={2}
        placeholder={q.question_type === "fill_blank" ? "Question, e.g. The powerhouse of the cell is the ____." : "Question"}
        ariaLabel={`Question ${n} text`}
        onChange={(value) => update({ question_text: value })}
      />

      {!locked && (
        <div className="flex flex-wrap gap-1" aria-label={`Question ${n} extras`}>
          {!showPassage && (
            <Button type="button" variant="outline" size="sm" onClick={() => setShowPassage(true)}>
              <BookOpen className="mr-1 h-4 w-4" />
              Add passage
            </Button>
          )}
          {!q.chart && (
            <Button type="button" variant="outline" size="sm" onClick={() => update({ chart: emptyChart() })}>
              <LineChart className="mr-1 h-4 w-4" />
              Add chart
            </Button>
          )}
          {!q.table && (
            <Button type="button" variant="outline" size="sm" onClick={() => update({ table: emptyTable() })}>
              <Table2 className="mr-1 h-4 w-4" />
              Add table
            </Button>
          )}
          {!showVideo && (
            <Button type="button" variant="outline" size="sm" onClick={() => setShowVideo(true)}>
              <Video className="mr-1 h-4 w-4" />
              Add video
            </Button>
          )}
          {!showAudio && (
            <Button type="button" variant="outline" size="sm" onClick={() => setShowAudio(true)}>
              <Music className="mr-1 h-4 w-4" />
              Add audio
            </Button>
          )}
        </div>
      )}

      {(q.question_image || !locked) && (
        <div>
          <Label className="mb-1 block text-xs text-muted-foreground">Image (optional): pick, drop or paste a diagram, photo or graph</Label>
          {locked ? (
            <ImageField value={q.question_image} onChange={() => undefined} />
          ) : (
            <ImageField value={q.question_image} onChange={(value) => update({ question_image: value })} />
          )}
        </div>
      )}

      {q.chart && (
        <ChartEditor
          idPrefix={`chart-${q.key}`}
          value={q.chart}
          disabled={locked}
          onChange={(chart) => update({ chart })}
          onRemove={() => update({ chart: null })}
        />
      )}
      {q.table && <TableEditor value={q.table} disabled={locked} onChange={(table) => update({ table })} onRemove={() => update({ table: null })} />}
      {showVideo && (
        <VideoField
          value={q.video_url}
          disabled={locked}
          label={`Question ${n}`}
          onChange={(video_url) => update({ video_url })}
          onRemove={() => {
            update({ video_url: "" });
            setShowVideo(false);
          }}
        />
      )}
      {showAudio && (
        <AudioField
          value={q.audio}
          url={q.audio_url}
          disabled={locked}
          label={`Question ${n}`}
          onChange={(audio) => {
            update({ audio, audio_url: null });
            if (!audio) setShowAudio(false);
          }}
        />
      )}

      {q.question_type === "ordering" ? (
        <OrderingEditor q={q} n={n} locked={locked} update={update} setOption={setOption} />
      ) : q.question_type === "matching" ? (
        <MatchingEditor q={q} n={n} locked={locked} update={update} setOption={setOption} />
      ) : q.question_type === "fill_blank" ? (
        <div className="space-y-2" data-testid={`accepted-answers-${n}`}>
          <p className="text-xs text-muted-foreground">
            Accepted answers. A student is right when their answer matches one of these, ignoring capital letters, extra spaces and a
            final full stop. Numbers match by value, so 42 also accepts 42.0.
          </p>
          {q.accepted_answers.map((answer, ai) => (
            <div key={ai} className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <Input
                value={answer}
                disabled={locked}
                placeholder={ai === 0 ? "Correct answer" : "Another accepted answer"}
                aria-label={`Question ${n} accepted answer ${ai + 1}`}
                className="border-emerald-300"
                onChange={(e) => update({ accepted_answers: q.accepted_answers.map((a, j) => (j === ai ? e.target.value : a)) })}
              />
              {!locked && q.accepted_answers.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Remove accepted answer"
                  onClick={() => update({ accepted_answers: q.accepted_answers.filter((_, j) => j !== ai) })}
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          ))}
          {!locked && q.accepted_answers.length < 10 && (
            <Button type="button" variant="ghost" size="sm" onClick={() => update({ accepted_answers: [...q.accepted_answers, ""] })}>
              <Plus className="mr-1 h-4 w-4" />
              Add another accepted answer
            </Button>
          )}
        </div>
      ) : q.question_type === "true_false" ? (
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={`Question ${n} correct answer`}>
          {q.options.map((o) => (
            <label
              key={o.key}
              className={`flex cursor-pointer items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium ${
                o.is_correct ? "border-emerald-400 bg-emerald-50 text-emerald-800" : "hover:bg-slate-50"
              }`}
            >
              <input
                type="radio"
                name={`correct-${q.key}`}
                checked={o.is_correct}
                disabled={locked}
                onChange={() => setCorrect(o.key, true)}
                className="h-4 w-4 accent-emerald-600"
              />
              {o.option_text}
            </label>
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          {q.options.map((o, oi) => (
            <div key={o.key} className="flex items-center gap-2">
              <input
                type={q.question_type === "single_choice" ? "radio" : "checkbox"}
                name={`correct-${q.key}`}
                checked={o.is_correct}
                disabled={locked}
                aria-label={`Answer ${letter(oi)} is correct`}
                onChange={(e) => setCorrect(o.key, e.target.checked)}
                className="h-4 w-4 shrink-0 accent-emerald-600"
              />
              <span className="w-5 shrink-0 text-sm font-medium text-muted-foreground">{letter(oi)}</span>
              <MathTextarea
                singleLine
                compactToolbar
                className={`flex-1 ${o.is_correct ? "[&_input]:border-emerald-400 [&_input]:bg-emerald-50/50" : ""}`}
                value={o.option_text}
                disabled={locked}
                placeholder={o.option_image ? `Answer ${letter(oi)} caption (optional)` : `Answer ${letter(oi)}`}
                ariaLabel={`Question ${n} answer ${letter(oi)}`}
                onChange={(value) => setOption(o.key, { option_text: value })}
              />
              <OptionImageButton
                value={o.option_image}
                disabled={locked}
                label={`answer ${letter(oi)}`}
                onChange={(value) => setOption(o.key, { option_image: value })}
              />
              {!locked && q.options.length > 2 && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Remove answer"
                  onClick={() => update({ options: q.options.filter((x) => x.key !== o.key) })}
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          ))}
          {!locked && q.options.length < 8 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => update({ options: [...q.options, { key: draftKey(), option_text: "", option_image: null, is_correct: false, match_text: "" }] })}
            >
              <Plus className="mr-1 h-4 w-4" />
              Add answer
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

type SetOption = (key: string, patch: Partial<QuestionDraft["options"][number]>) => void;

const newOption = () => ({ key: draftKey(), option_text: "", option_image: null, is_correct: false, match_text: "" });

/**
 * Items to put in order, entered in the right order. Students always see
 * them mixed up. Drag the handle or use the arrows to reorder.
 */
function OrderingEditor({
  q,
  n,
  locked,
  update,
  setOption,
}: {
  q: QuestionDraft;
  n: number;
  locked: boolean;
  update: (patch: Partial<QuestionDraft>) => void;
  setOption: SetOption;
}) {
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const dragging = useRef<number | null>(null);
  const move = (from: number, to: number) => update({ options: moveItem(q.options, from, to) });
  return (
    <div className="space-y-2" data-testid={`ordering-${n}`}>
      <p className="text-xs text-muted-foreground">
        Enter the items in the right order, first to last. Students see them mixed up and must put them back in this order.
      </p>
      {q.options.map((o, oi) => (
        <div
          key={o.key}
          className={`flex items-center gap-2 rounded-md ${dragFrom === oi ? "opacity-50" : ""}`}
          onDragOver={(e) => {
            if (dragging.current !== null) {
              e.preventDefault();
              e.stopPropagation();
            }
          }}
          onDrop={(e) => {
            if (dragging.current === null) return;
            e.preventDefault();
            e.stopPropagation();
            move(dragging.current, oi);
            dragging.current = null;
            setDragFrom(null);
          }}
        >
          {!locked && (
            <span
              draggable
              onDragStart={(e) => {
                e.stopPropagation();
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", String(oi));
                dragging.current = oi;
                window.setTimeout(() => setDragFrom(oi), 0);
              }}
              onDragEnd={() => {
                dragging.current = null;
                setDragFrom(null);
              }}
              className="cursor-grab text-muted-foreground"
              title="Drag to reorder"
              aria-hidden
            >
              <GripVertical className="h-4 w-4" />
            </span>
          )}
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold">{oi + 1}</span>
          <MathTextarea
            singleLine
            compactToolbar
            className="flex-1"
            value={o.option_text}
            disabled={locked}
            placeholder={`Item ${oi + 1}`}
            ariaLabel={`Question ${n} item ${oi + 1}`}
            onChange={(value) => setOption(o.key, { option_text: value })}
          />
          <OptionImageButton value={o.option_image} disabled={locked} label={`item ${oi + 1}`} onChange={(value) => setOption(o.key, { option_image: value })} />
          {!locked && (
            <>
              <Button variant="ghost" size="icon" aria-label={`Move item ${oi + 1} up`} disabled={oi === 0} onClick={() => move(oi, oi - 1)}>
                <ArrowUp className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Move item ${oi + 1} down`}
                disabled={oi === q.options.length - 1}
                onClick={() => move(oi, oi + 1)}
              >
                <ArrowDown className="h-4 w-4" />
              </Button>
              {q.options.length > 2 && (
                <Button variant="ghost" size="icon" aria-label="Remove item" onClick={() => update({ options: q.options.filter((x) => x.key !== o.key) })}>
                  <X className="h-4 w-4" />
                </Button>
              )}
            </>
          )}
        </div>
      ))}
      {!locked && q.options.length < QUIZ_LIMITS.orderItems && (
        <Button variant="ghost" size="sm" onClick={() => update({ options: [...q.options, newOption()] })}>
          <Plus className="mr-1 h-4 w-4" />
          Add item
        </Button>
      )}
    </div>
  );
}

/** Pairs to match: an item on the left (text or image) and its answer on the right. */
function MatchingEditor({
  q,
  n,
  locked,
  update,
  setOption,
}: {
  q: QuestionDraft;
  n: number;
  locked: boolean;
  update: (patch: Partial<QuestionDraft>) => void;
  setOption: SetOption;
}) {
  return (
    <div className="space-y-2" data-testid={`matching-${n}`}>
      <p className="text-xs text-muted-foreground">
        Write each pair. Students see the left items in a list and pick the matching answer for each from the right-hand answers, mixed up.
        Every right-hand answer must be different.
      </p>
      <div className="hidden grid-cols-[1fr_auto_1fr] gap-2 px-1 text-xs font-medium text-muted-foreground sm:grid">
        <span>Item</span>
        <span />
        <span>Matches</span>
      </div>
      {q.options.map((o, oi) => (
        <div key={o.key} className="grid items-center gap-2 sm:grid-cols-[1fr_auto_1fr_auto]">
          <div className="flex items-center gap-2">
            <MathTextarea
              singleLine
              compactToolbar
              className="flex-1"
              value={o.option_text}
              disabled={locked}
              placeholder={`Item ${oi + 1}`}
              ariaLabel={`Question ${n} pair ${oi + 1} left`}
              onChange={(value) => setOption(o.key, { option_text: value })}
            />
            <OptionImageButton value={o.option_image} disabled={locked} label={`pair ${oi + 1}`} onChange={(value) => setOption(o.key, { option_image: value })} />
          </div>
          <Link2 className="hidden h-4 w-4 text-muted-foreground sm:block" aria-hidden />
          <Input
            value={o.match_text}
            disabled={locked}
            maxLength={255}
            placeholder={`Match for item ${oi + 1}`}
            aria-label={`Question ${n} pair ${oi + 1} right`}
            className="border-indigo-200"
            onChange={(e) => setOption(o.key, { match_text: e.target.value })}
          />
          {!locked && q.options.length > 2 ? (
            <Button variant="ghost" size="icon" aria-label="Remove pair" onClick={() => update({ options: q.options.filter((x) => x.key !== o.key) })}>
              <X className="h-4 w-4" />
            </Button>
          ) : (
            <span />
          )}
        </div>
      ))}
      {!locked && q.options.length < QUIZ_LIMITS.orderItems && (
        <Button variant="ghost" size="sm" onClick={() => update({ options: [...q.options, newOption()] })}>
          <Plus className="mr-1 h-4 w-4" />
          Add pair
        </Button>
      )}
    </div>
  );
}

/** Difficulty, time limit, tags and a hint for one question. */
function QuestionSettings({
  q,
  n,
  locked,
  update,
}: {
  q: QuestionDraft;
  n: number;
  locked: boolean;
  update: (patch: Partial<QuestionDraft>) => void;
}) {
  const [open, setOpen] = useState(!!q.hint);
  return (
    <div className="mt-3 space-y-2 rounded-md bg-muted/40 p-3" data-testid={`settings-${n}`}>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor={`difficulty-${q.key}`} className="text-xs text-muted-foreground">
            Difficulty
          </Label>
          <select
            id={`difficulty-${q.key}`}
            className="h-9 w-full rounded-md border bg-background px-2 text-sm"
            value={q.difficulty}
            disabled={locked}
            onChange={(e) => update({ difficulty: e.target.value as Difficulty })}
          >
            <option value="">Not set</option>
            {(Object.keys(DIFFICULTY_LABELS) as Array<keyof typeof DIFFICULTY_LABELS>).map((d) => (
              <option key={d} value={d}>
                {DIFFICULTY_LABELS[d]}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor={`time-${q.key}`} className="text-xs text-muted-foreground">
            Time for this question (seconds)
          </Label>
          <Input
            id={`time-${q.key}`}
            type="number"
            min={QUIZ_LIMITS.timeMin}
            max={QUIZ_LIMITS.timeMax}
            className="h-9"
            placeholder="No limit"
            value={q.time_limit}
            disabled={locked}
            onChange={(e) => update({ time_limit: e.target.value })}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`tags-${q.key}`} className="text-xs text-muted-foreground">
            Tags (comma separated)
          </Label>
          <Input
            id={`tags-${q.key}`}
            className="h-9"
            placeholder="cells, grade 12"
            value={q.tags}
            disabled={locked}
            onChange={(e) => update({ tags: e.target.value })}
          />
        </div>
      </div>
      {open || q.hint ? (
        <div className="space-y-1">
          <Label htmlFor={`hint-${q.key}`} className="flex items-center gap-1 text-xs text-muted-foreground">
            <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
            Hint students can open while answering
          </Label>
          <Textarea
            id={`hint-${q.key}`}
            rows={2}
            maxLength={QUIZ_LIMITS.hint}
            value={q.hint}
            disabled={locked}
            placeholder="A nudge, not the answer"
            onChange={(e) => update({ hint: e.target.value })}
          />
        </div>
      ) : (
        !locked && (
          <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)}>
            <Lightbulb className="mr-1 h-4 w-4 text-amber-500" />
            Add a hint
          </Button>
        )
      )}
    </div>
  );
}

