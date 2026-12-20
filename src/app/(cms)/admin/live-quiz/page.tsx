"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  Play,
  Radio,
  RefreshCw,
  Square,
  Users,
  Zap,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { adminLeagueApi, type League } from "@/lib/api";
import { standaloneQuizApi, type StandaloneQuiz } from "@/lib/standalone-quiz-api";
import {
  bridgeCommand,
  liveQuizApi,
  nextActionLabel,
  type LiveHostState,
  type LiveSessionSummary,
} from "@/lib/live-quiz-api";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://ofijan.com").replace(/\/+$/, "");

const STATUS_LABEL: Record<string, string> = {
  lobby: "Waiting to start",
  question: "Question open",
  reveal: "Answer shown",
  leaderboard: "Top players shown",
  ended: "Ended",
};

const OPTION_BG: Record<string, string> = {
  A: "bg-rose-600",
  B: "bg-sky-600",
  C: "bg-amber-500",
  D: "bg-emerald-600",
  E: "bg-violet-600",
  F: "bg-teal-600",
};

function copy(text: string, what: string) {
  navigator.clipboard?.writeText(text).then(
    () => toast.success(`${what} copied.`),
    () => toast.error("Could not copy. Select the text and copy it yourself.")
  );
}

function leaguesFrom(res: unknown): League[] {
  if (Array.isArray(res)) return res as League[];
  const data = (res as { data?: unknown } | null)?.data;
  return Array.isArray(data) ? (data as League[]) : [];
}

export default function LiveQuizPage() {
  return (
    <Suspense fallback={<div className="p-6 text-muted-foreground">Loading…</div>}>
      <LiveQuizInner />
    </Suspense>
  );
}

function LiveQuizInner() {
  const params = useSearchParams();
  const router = useRouter();
  // Admins work under /admin, encoders under /encoder (same page).
  const base = usePathname()?.startsWith("/encoder") ? "/encoder/live-quiz" : "/admin/live-quiz";
  const sessionId = Number(params.get("session")) || null;
  const quizId = Number(params.get("quiz")) || null;
  // The bridge token is only returned when a show is created or a new token is made.
  const [token, setToken] = useState<{ sessionId: number; value: string } | null>(null);

  const open = (id: number, bridgeToken?: string | null) => {
    if (bridgeToken) setToken({ sessionId: id, value: bridgeToken });
    router.push(`${base}?session=${id}`);
  };

  return sessionId ? (
    <HostPanel
      id={sessionId}
      token={token?.sessionId === sessionId ? token.value : null}
      onToken={(value) => setToken({ sessionId, value })}
      onBack={() => router.push(base)}
      base={base}
    />
  ) : (
    <Setup initialQuizId={quizId} onOpen={open} />
  );
}

/* -------------------------------------------------------------------------- */
/* Setup: new show + recent shows                                             */
/* -------------------------------------------------------------------------- */

function Setup({ initialQuizId, onOpen }: { initialQuizId: number | null; onOpen: (id: number, token?: string | null) => void }) {
  const [quizzes, setQuizzes] = useState<StandaloneQuiz[]>([]);
  const [leagues, setLeagues] = useState<League[]>([]);
  const [sessions, setSessions] = useState<LiveSessionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    quiz_id: initialQuizId ? String(initialQuizId) : "",
    league_id: "",
    default_seconds: "20",
    auto_advance: true,
    allow_tiktok: true,
    tiktok_delay_seconds: "5",
  });
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [quizPage, leagueRes, recent] = await Promise.allSettled([
        standaloneQuizApi.list({ page: 1 }),
        adminLeagueApi.getLeagues(),
        liveQuizApi.list(),
      ]);
      if (cancelled) return;
      let list = quizPage.status === "fulfilled" ? quizPage.value.data : [];
      if (initialQuizId && !list.some((q) => q.id === initialQuizId)) {
        const one = await standaloneQuizApi.get(initialQuizId).catch(() => null);
        if (one) list = [one, ...list];
      }
      setQuizzes(list);
      if (initialQuizId) pickQuiz(String(initialQuizId), list);
      setLeagues(leagueRes.status === "fulfilled" ? leaguesFrom(leagueRes.value) : []);
      setSessions(recent.status === "fulfilled" ? recent.value : []);
      if (quizPage.status === "rejected") toast.error("Could not load the quizzes.");
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuizId]);

  // Picking a quiz also picks its own league.
  const pickQuiz = (id: string, list: StandaloneQuiz[] = quizzes) => {
    const quiz = list.find((q) => String(q.id) === id);
    setForm((f) => ({ ...f, quiz_id: id, league_id: quiz?.league_id ? String(quiz.league_id) : "" }));
  };

  const create = async () => {
    if (!form.quiz_id) {
      toast.error("Pick a quiz for the show.");
      return;
    }
    const seconds = Number(form.default_seconds);
    const delay = Number(form.tiktok_delay_seconds);
    if (!Number.isInteger(seconds) || seconds < 5 || seconds > 120) {
      toast.error("Seconds per question must be 5 to 120.");
      return;
    }
    if (form.allow_tiktok && (!Number.isInteger(delay) || delay < 0 || delay > 30)) {
      toast.error("TikTok delay must be 0 to 30 seconds.");
      return;
    }
    setCreating(true);
    try {
      const res = await liveQuizApi.create({
        quiz_id: Number(form.quiz_id),
        league_id: form.league_id ? Number(form.league_id) : null,
        default_seconds: seconds,
        auto_advance: form.auto_advance,
        allow_tiktok: form.allow_tiktok,
        tiktok_delay_seconds: form.allow_tiktok ? delay : 5,
      });
      if (res.skipped_questions > 0) {
        toast.message(
          `${res.skipped_questions} ${res.skipped_questions === 1 ? "question was" : "questions were"} left out. Live shows run single-choice and true/false questions only.`
        );
      }
      toast.success(`Show ${res.data.code} is ready.`);
      onOpen(res.data.id, res.bridge_token);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create the show.");
    } finally {
      setCreating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading…
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Radio className="h-6 w-6 text-red-600" /> Live show
        </h1>
        <p className="text-sm text-muted-foreground">
          Run a quiz live on TikTok, one question at a time. Viewers play at {SITE_URL.replace(/^https?:\/\//, "")}/play with a
          code, or comment A, B, C or D.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>New show</CardTitle>
            <CardDescription>Each question uses its own live timer from the quiz editor, or the default below.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="live-quiz">Quiz</Label>
              <select
                id="live-quiz"
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                value={form.quiz_id}
                onChange={(e) => pickQuiz(e.target.value)}
              >
                <option value="">Pick a quiz…</option>
                {quizzes.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.title} · {q.questions_count ?? 0} questions{q.status === "draft" ? " (draft)" : ""}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="live-league">League (XP and points go here)</Label>
                <select
                  id="live-league"
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                  value={form.league_id}
                  onChange={(e) => set("league_id", e.target.value)}
                >
                  <option value="">No league</option>
                  {leagues.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="live-seconds">Default seconds per question</Label>
                <Input
                  id="live-seconds"
                  type="number"
                  min={5}
                  max={120}
                  value={form.default_seconds}
                  onChange={(e) => set("default_seconds", e.target.value)}
                />
              </div>
            </div>
            <div className="flex items-start justify-between gap-4 rounded-lg border p-3">
              <div>
                <Label htmlFor="live-auto">Run hands-free</Label>
                <p className="text-xs text-muted-foreground">
                  After each answer, show the top players and the next question on their own (6 s each). Off: you press Next.
                </p>
              </div>
              <Switch id="live-auto" checked={form.auto_advance} onCheckedChange={(v) => set("auto_advance", v)} />
            </div>
            <div className="space-y-3 rounded-lg border p-3">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <Label htmlFor="live-tiktok">Let TikTok viewers answer in the comments</Label>
                  <p className="text-xs text-muted-foreground">
                    Needs the TikTok bridge running on your streaming computer. It uses an unofficial library that can stop
                    working when TikTok changes things.
                  </p>
                </div>
                <Switch id="live-tiktok" checked={form.allow_tiktok} onCheckedChange={(v) => set("allow_tiktok", v)} />
              </div>
              {form.allow_tiktok && (
                <div className="space-y-2 sm:w-64">
                  <Label htmlFor="live-delay">TikTok stream delay (seconds)</Label>
                  <Input
                    id="live-delay"
                    type="number"
                    min={0}
                    max={30}
                    value={form.tiktok_delay_seconds}
                    onChange={(e) => set("tiktok_delay_seconds", e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">TikTok viewers see the stream late, so their answers count this long after the timer.</p>
                </div>
              )}
            </div>
            <Button onClick={create} disabled={creating || !form.quiz_id} data-testid="create-show">
              {creating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Zap className="mr-2 h-4 w-4" />}
              Create show
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent shows</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {sessions.length === 0 && <p className="text-sm text-muted-foreground">No shows yet.</p>}
            {sessions.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onOpen(s.id)}
                className="flex w-full items-center gap-3 rounded-lg border p-3 text-left hover:bg-muted"
              >
                <span className="font-mono text-sm font-bold">{s.code}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{s.quiz.title}</span>
                  <span className="block text-xs text-muted-foreground">
                    {STATUS_LABEL[s.status] ?? s.status} · {s.players} players
                  </span>
                </span>
                {s.status !== "ended" && <span className="h-2 w-2 rounded-full bg-red-600" aria-label="Running" />}
              </button>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Host panel                                                                 */
/* -------------------------------------------------------------------------- */

function HostPanel({
  id,
  token,
  onToken,
  onBack,
  base,
}: {
  base: string;
  id: number;
  token: string | null;
  onToken: (value: string) => void;
  onBack: () => void;
}) {
  const [state, setState] = useState<LiveHostState | null>(null);
  const [offset, setOffset] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState<null | "next" | "end" | "token">(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [tiktokUser, setTiktokUser] = useState("");

  const apply = useCallback((next: LiveHostState) => {
    setState(next);
    const server = Date.parse(next.server_time);
    if (!Number.isNaN(server)) setOffset(server - Date.now());
  }, []);

  useEffect(() => {
    let cancelled = false;
    let failures = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      try {
        const next = await liveQuizApi.get(id);
        failures = 0;
        if (!cancelled) apply(next);
      } catch (err) {
        // Say so once, then keep retrying quietly.
        if (!cancelled && failures++ === 0) toast.error(err instanceof Error ? err.message : "Could not load the show.");
      }
      if (!cancelled) timer = setTimeout(load, failures ? 3000 : 1000);
    };
    void load();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [id, apply]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  const act = async (kind: "next" | "end") => {
    setBusy(kind);
    try {
      apply(kind === "next" ? await liveQuizApi.next(id) : await liveQuizApi.end(id));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "That didn't work. Try again.");
    } finally {
      setBusy(null);
      setConfirmEnd(false);
    }
  };

  const newToken = async () => {
    setBusy("token");
    try {
      onToken(await liveQuizApi.newBridgeToken(id));
      toast.success("New bridge token made. The old one no longer works.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not make a new token.");
    } finally {
      setBusy(null);
    }
  };

  const secondsLeft = useMemo(() => {
    if (!state?.question?.ends_at || state.status !== "question") return null;
    return Math.max(0, Math.ceil((Date.parse(state.question.ends_at) - (now + offset)) / 1000));
  }, [state, now, offset]);

  if (!state) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading the show…
      </div>
    );
  }

  const stageUrl = `${SITE_URL}/live/${state.code}`;
  const leagueStageUrl = state.league ? `${SITE_URL}/leagues/${state.league.id}/live` : null;
  const playUrl = `${SITE_URL}/play/${state.code}`;
  const label = nextActionLabel(state);
  const q = state.question;
  const counts = state.reveal?.counts ?? state.host.live_counts;
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const ended = state.status === "ended";

  return (
    <div className="space-y-6 p-4 pb-28 md:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="icon" onClick={onBack} aria-label="Back to live shows">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-bold tracking-tight">{state.quiz.title}</h1>
          <p className="text-sm text-muted-foreground">
            {state.league ? `${state.league.name} · ` : ""}
            {STATUS_LABEL[state.status]}
            {state.status !== "lobby" && !ended ? ` · question ${state.question_index + 1} of ${state.question_count}` : ""}
            {state.auto_advance && !ended ? " · hands-free" : ""}
          </p>
        </div>
        <div className="rounded-xl border bg-muted px-4 py-2 text-center">
          <div className="text-xs text-muted-foreground">Code</div>
          <div className="font-mono text-2xl font-black tracking-widest">{state.code}</div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Controls and the current question */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2">
              {!ended && <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-600" />}
              {ended ? "Show ended" : "On air"}
            </CardTitle>
            <div className="flex items-center gap-4 text-sm">
              <span className="inline-flex items-center gap-1">
                <Users className="h-4 w-4" /> {state.players} players
              </span>
              {state.status === "question" && (
                <span className="font-semibold tabular-nums">
                  {state.answered} answered{secondsLeft != null ? ` · ${secondsLeft}s left` : ""}
                </span>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {state.status === "lobby" && (
              <p className="text-sm text-muted-foreground">
                Put the stage screen on your stream and ask viewers to join. Start when you&apos;re ready.
              </p>
            )}
            {q && !ended && (
              <div className="space-y-3">
                <p className="text-lg font-semibold">{q.text}</p>
                <div className="space-y-2">
                  {q.options.map((o) => {
                    const isRight = state.host.current_answer?.option_ids.includes(o.id);
                    const n = counts[String(o.id)] ?? 0;
                    const pct = total > 0 ? Math.round((n / total) * 100) : 0;
                    return (
                      <div key={o.id} className="relative overflow-hidden rounded-lg border">
                        <div className="absolute inset-y-0 left-0 bg-muted" style={{ width: `${pct}%` }} />
                        <div className="relative flex items-center gap-3 p-2">
                          <span className={`flex h-8 w-8 items-center justify-center rounded-md font-black text-white ${OPTION_BG[o.letter] ?? "bg-slate-600"}`}>
                            {o.letter}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-sm">{o.text}</span>
                          {isRight && <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-label="Correct answer" />}
                          <span className="w-24 shrink-0 whitespace-nowrap text-right text-sm tabular-nums text-muted-foreground">
                            {n} · {pct}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="text-xs text-muted-foreground">
                  Only you see the tick. Viewers see the answer when it is revealed.
                </p>
              </div>
            )}
            {state.host.next_question && !ended && (
              <p className="text-sm text-muted-foreground">
                <span className="font-medium text-foreground">Up next:</span> {state.host.next_question.text}
              </p>
            )}
            {ended && (
              <p className="text-sm">
                {state.host.xp_awarded
                  ? "XP and league points were given to the players signed in on Ofijan."
                  : "Giving out XP…"}
              </p>
            )}

            {!ended && (
              <div className="flex flex-wrap gap-2 pt-2">
                {label && (
                  <Button size="lg" onClick={() => act("next")} disabled={busy !== null} data-testid="host-next">
                    {busy === "next" ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Play className="mr-2 h-5 w-5" />}
                    {label}
                  </Button>
                )}
                <Button size="lg" variant="outline" className="text-red-600" onClick={() => setConfirmEnd(true)} disabled={busy !== null}>
                  <Square className="mr-2 h-4 w-4" /> End show
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Screens and the board */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Screens</CardTitle>
              <CardDescription>Add the stage as a browser source in TikTok LIVE Studio or OBS, 1080×1920.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <LinkRow label="Stage for this show" url={stageUrl} />
              {leagueStageUrl && <LinkRow label="League live page (switches to the show)" url={leagueStageUrl} />}
              <LinkRow label="Phone link for players" url={playUrl} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Top players</CardTitle>
            </CardHeader>
            <CardContent>
              {state.leaderboard.length === 0 ? (
                <p className="text-sm text-muted-foreground">No points yet.</p>
              ) : (
                <ol className="space-y-1 text-sm">
                  {state.leaderboard.map((r) => (
                    <li key={r.player_id} className="flex items-center gap-2">
                      <span className="w-6 text-right font-bold">{r.rank}</span>
                      <span className="min-w-0 flex-1 truncate">{r.name}</span>
                      {r.source === "tiktok" && <span className="rounded bg-black px-1 text-[10px] font-bold text-pink-300">TikTok</span>}
                      <span className="tabular-nums">{r.score.toLocaleString()}</span>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {state.allow_tiktok && !ended && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="h-4 w-4" /> TikTok comments bridge
            </CardTitle>
            <CardDescription>
              On your streaming computer, open the bridge folder (ofijan-backend/tools/tiktok-live-bridge), run{" "}
              <code>npm install</code> once, start your TikTok LIVE, then run the command below.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="tiktok-user">Your TikTok username</Label>
                <Input id="tiktok-user" value={tiktokUser} onChange={(e) => setTiktokUser(e.target.value)} placeholder="ofijan" />
              </div>
            </div>
            {token ? (
              <div className="space-y-2">
                <pre className="overflow-x-auto rounded-lg bg-slate-950 p-3 text-xs text-slate-100">{bridgeCommand(tiktokUser, state.code, token)}</pre>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => copy(bridgeCommand(tiktokUser, state.code, token), "Command")}>
                    <Copy className="mr-1 h-4 w-4" /> Copy command
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => copy(token, "Token")}>
                    <Copy className="mr-1 h-4 w-4" /> Copy token only
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">The token is shown only now. Keep it private: anyone with it can send answers.</p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">The token was shown when the show was made. Make a new one if you need it again.</p>
            )}
            <Button size="sm" variant="outline" onClick={newToken} disabled={busy !== null}>
              {busy === "token" ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-1 h-4 w-4" />}
              New token
            </Button>
          </CardContent>
        </Card>
      )}

      <Dialog open={confirmEnd} onOpenChange={setConfirmEnd}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>End this show now?</DialogTitle>
            <DialogDescription>
              The stage shows the winners and players signed in on Ofijan get their XP. A show can&apos;t be restarted.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmEnd(false)}>
              Keep going
            </Button>
            <Button variant="destructive" onClick={() => act("end")} disabled={busy !== null}>
              {busy === "end" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              End show
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {ended && (
        <Button variant="outline" asChild>
          <Link href={base}>Start another show</Link>
        </Button>
      )}
    </div>
  );
}

function LinkRow({ label, url }: { label: string; url: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border p-2">
      <div className="min-w-0 flex-1">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="truncate font-mono text-xs">{url}</div>
      </div>
      <Button size="icon" variant="ghost" onClick={() => copy(url, "Link")} aria-label={`Copy ${label}`}>
        <Copy className="h-4 w-4" />
      </Button>
      <Button size="icon" variant="ghost" asChild aria-label={`Open ${label}`}>
        <a href={url} target="_blank" rel="noreferrer">
          <ExternalLink className="h-4 w-4" />
        </a>
      </Button>
    </div>
  );
}
