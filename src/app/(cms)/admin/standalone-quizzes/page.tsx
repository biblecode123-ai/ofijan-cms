"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BarChart3,
  CheckCircle2,
  Copy,
  Crown,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Radio,
  RefreshCw,
  Rocket,
  Save,
  Search,
  Trash2,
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
import {
  draftKey,
  draftsToPayload,
  emptyQuestion,
  fromLocalInput,
  questionToDraft,
  quizWindowState,
  standaloneQuizApi,
  toLocalInput,
  validateQuestions,
  type QuestionDraft,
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
 * Standalone quizzes: quick quizzes made here, not from the exam bank.
 * A quiz linked to a league counts toward that league's XP, the daily
 * streak and the leaderboard (rules on Quiz Rules (XP)).
 */
export default function StandaloneQuizzesPage() {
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
        onClose={(saved) => {
          setEditing(null);
          if (saved) load();
        }}
      />
    );
  }

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Standalone quizzes</h1>
          <p className="text-sm text-muted-foreground">
            Quick quizzes built here. Link one to a league and its XP counts toward the league board, the daily streak and the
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
  const locked = (current?.attempts_count ?? 0) > 0;

  useEffect(() => {
    if (!quiz) return;
    standaloneQuizApi
      .get(quiz.id)
      .then((full) => {
        setCurrent({ ...quiz, ...full });
        setForm(quizToForm(full));
        setQuestions((full.questions ?? []).map(questionToDraft));
      })
      .catch((err) => toast.error(err instanceof Error ? err.message : "Could not load the quiz."))
      .finally(() => setLoading(false));
  }, [quiz]);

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

  const setCorrect = (q: QuestionDraft, optionKey: string, checked: boolean) => {
    const options = q.options.map((o) =>
      q.question_type === "single_choice"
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
            <Button variant="outline" onClick={() => setQuestions((qs) => [...qs, emptyQuestion()])}>
              <Plus className="mr-2 h-4 w-4" />
              Add question
            </Button>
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
            <div key={q.key} className="rounded-lg border p-4" data-testid={`question-${index + 1}`}>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  {index + 1}
                </span>
                <select
                  className="h-9 rounded-md border bg-background px-2 text-sm"
                  value={q.question_type}
                  disabled={locked}
                  aria-label={`Question ${index + 1} type`}
                  onChange={(e) => {
                    const type = e.target.value as QuestionDraft["question_type"];
                    let seen = false;
                    const options =
                      type === "single_choice"
                        ? q.options.map((o) => {
                            const keep = o.is_correct && !seen;
                            if (keep) seen = true;
                            return { ...o, is_correct: keep };
                          })
                        : q.options;
                    updateQuestion(q.key, { question_type: type, options });
                  }}
                >
                  <option value="single_choice">One correct answer</option>
                  <option value="multiple_choice">Several correct answers</option>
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
                        setQuestions((qs) => {
                          const copy: QuestionDraft = {
                            ...q,
                            key: draftKey(),
                            options: q.options.map((o) => ({ ...o, key: draftKey() })),
                          };
                          return [...qs.slice(0, index + 1), copy, ...qs.slice(index + 1)];
                        })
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

              <Textarea
                value={q.question_text}
                disabled={locked}
                rows={2}
                placeholder="Question"
                aria-label={`Question ${index + 1} text`}
                onChange={(e) => updateQuestion(q.key, { question_text: e.target.value })}
              />

              <div className="mt-3 space-y-2">
                {q.options.map((o, oi) => (
                  <div key={o.key} className="flex items-center gap-2">
                    <input
                      type={q.question_type === "single_choice" ? "radio" : "checkbox"}
                      name={`correct-${q.key}`}
                      checked={o.is_correct}
                      disabled={locked}
                      aria-label={`Answer ${String.fromCharCode(65 + oi)} is correct`}
                      onChange={(e) => setCorrect(q, o.key, e.target.checked)}
                      className="h-4 w-4 accent-emerald-600"
                    />
                    <span className="w-5 text-sm font-medium text-muted-foreground">{String.fromCharCode(65 + oi)}</span>
                    <Input
                      value={o.option_text}
                      disabled={locked}
                      placeholder={`Answer ${String.fromCharCode(65 + oi)}`}
                      aria-label={`Question ${index + 1} answer ${String.fromCharCode(65 + oi)}`}
                      className={o.is_correct ? "border-emerald-400 bg-emerald-50/50" : ""}
                      onChange={(e) =>
                        updateQuestion(q.key, {
                          options: q.options.map((x) => (x.key === o.key ? { ...x, option_text: e.target.value } : x)),
                        })
                      }
                    />
                    {!locked && q.options.length > 2 && (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Remove answer"
                        onClick={() => updateQuestion(q.key, { options: q.options.filter((x) => x.key !== o.key) })}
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
                    onClick={() =>
                      updateQuestion(q.key, { options: [...q.options, { key: draftKey(), option_text: "", is_correct: false }] })
                    }
                  >
                    <Plus className="mr-1 h-4 w-4" />
                    Add answer
                  </Button>
                )}
              </div>

              <Textarea
                className="mt-3"
                value={q.explanation}
                disabled={locked}
                rows={2}
                placeholder="Explanation (optional, shown after the quiz)"
                aria-label={`Question ${index + 1} explanation`}
                onChange={(e) => updateQuestion(q.key, { explanation: e.target.value })}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-3 md:flex-row md:items-center md:justify-between">
          <div className="text-sm">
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
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onClose(false)}>
              Cancel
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
