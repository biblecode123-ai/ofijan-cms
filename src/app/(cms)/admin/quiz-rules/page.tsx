"use client";

import React, { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Loader2, RotateCcw, Save, Zap } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { quizRulesApi, type QuizRule } from "@/lib/api";

/** Groups the rules into the cards the page shows, by key. */
const GROUPS: { title: string; description: string; keys: string[] }[] = [
  {
    title: "XP per quiz",
    description: "What a student earns for answering correctly and for finishing a quiz.",
    keys: ["quiz_xp_per_correct_point", "quiz_participation_xp", "quiz_perfect_score_xp"],
  },
  {
    title: "Speed and answer streak bonuses",
    description: "Kahoot-style bonuses for finishing early and for correct answers in a row.",
    keys: ["quiz_speed_bonus_max_xp", "quiz_speed_bonus_min_accuracy", "quiz_answer_streak_xp", "quiz_answer_streak_max_xp"],
  },
  {
    title: "Daily streak",
    description: "Streak freezes cover a missed day. Milestones on the Streak Milestones page hand them out.",
    keys: ["quiz_streak_freeze_max"],
  },
  {
    title: "Leaderboards and live view",
    description: "How names show on public boards and on the live stream view.",
    keys: ["quiz_public_name_style", "quiz_live_board_size"],
  },
];

const NAME_STYLE_LABEL: Record<string, string> = {
  first_initial: "First name + initial (Abebe K.)",
  full: "Full name",
};

function unwrap(res: QuizRule[] | { data: QuizRule[] } | null | undefined): QuizRule[] {
  if (Array.isArray(res)) return res;
  return Array.isArray(res?.data) ? res!.data : [];
}

/**
 * Quiz rules: every XP, bonus, streak-freeze and live-board number the
 * backend uses (GET/PUT /admin/quiz-settings). Labels, help text and limits
 * come from the API, so a new rule appears here without a page change.
 */
export default function QuizRulesPage() {
  const [rules, setRules] = useState<QuizRule[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = unwrap(await quizRulesApi.getAll());
      setRules(list);
      setValues(Object.fromEntries(list.map((r) => [r.key, String(r.value)])));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the quiz rules.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const byKey = useMemo(() => new Map(rules.map((r) => [r.key, r])), [rules]);
  const changed = rules.filter((r) => values[r.key] !== String(r.value));

  const invalid = (r: QuizRule): string | null => {
    if (r.type !== "int") return null;
    const raw = values[r.key];
    if (raw === "" || !/^\d+$/.test(raw ?? "")) return "Enter a whole number.";
    const n = Number(raw);
    if (r.min != null && n < r.min) return `At least ${r.min}.`;
    if (r.max != null && n > r.max) return `At most ${r.max}.`;
    return null;
  };
  const hasErrors = rules.some((r) => invalid(r) !== null);

  const save = async () => {
    if (hasErrors || changed.length === 0) return;
    setSaving(true);
    try {
      const payload = Object.fromEntries(changed.map((r) => [r.key, r.type === "int" ? Number(values[r.key]) : values[r.key]]));
      const list = unwrap(await quizRulesApi.update(payload));
      if (list.length) {
        setRules(list);
        setValues(Object.fromEntries(list.map((r) => [r.key, String(r.value)])));
      } else {
        await load();
      }
      toast.success("Quiz rules saved. They apply to quizzes finished from now on.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save the quiz rules.");
    } finally {
      setSaving(false);
    }
  };

  const renderRule = (key: string) => {
    const r = byKey.get(key);
    if (!r) return null;
    const err = invalid(r);
    const isDefault = values[r.key] === String(r.default);
    return (
      <div key={r.key} className="grid gap-1.5 sm:grid-cols-[1fr_200px] sm:items-start py-3 border-t first:border-t-0">
        <div>
          <Label htmlFor={r.key} className="text-sm font-semibold text-slate-800">{r.label}</Label>
          <p className="text-xs text-slate-500 mt-0.5">{r.help}</p>
          {!isDefault && <p className="text-[11px] text-slate-400 mt-0.5">Default: {r.type === "enum" ? NAME_STYLE_LABEL[String(r.default)] ?? r.default : r.default}</p>}
        </div>
        <div>
          {r.type === "enum" ? (
            <select
              id={r.key}
              value={values[r.key] ?? ""}
              onChange={(e) => setValues({ ...values, [r.key]: e.target.value })}
              className="w-full h-9 rounded-md border border-slate-200 bg-white px-2 text-sm"
            >
              {(r.options ?? []).map((o) => (
                <option key={o} value={o}>{NAME_STYLE_LABEL[o] ?? o}</option>
              ))}
            </select>
          ) : (
            <Input
              id={r.key}
              type="number"
              inputMode="numeric"
              min={r.min ?? undefined}
              max={r.max ?? undefined}
              value={values[r.key] ?? ""}
              onChange={(e) => setValues({ ...values, [r.key]: e.target.value })}
              aria-invalid={!!err}
              className={err ? "border-red-400" : ""}
            />
          )}
          {err && <p className="text-xs text-red-600 mt-1">{err}</p>}
        </div>
      </div>
    );
  };

  const grouped = new Set(GROUPS.flatMap((g) => g.keys));
  const others = rules.filter((r) => !grouped.has(r.key));

  return (
    <div className="space-y-6 p-4 md:p-6 max-w-4xl">
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
          <Zap className="w-5 h-5 text-amber-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quiz rules</h1>
          <p className="text-sm text-slate-500">XP, bonuses, streak freezes and leaderboard names for every quiz.</p>
        </div>
        <div className="ml-auto flex gap-2">
          <Button
            variant="outline"
            onClick={() => setValues(Object.fromEntries(rules.map((r) => [r.key, String(r.value)])))}
            disabled={changed.length === 0 || saving}
          >
            <RotateCcw className="w-4 h-4 mr-1.5" /> Undo changes
          </Button>
          <Button onClick={() => void save()} disabled={changed.length === 0 || hasErrors || saving}>
            {saving ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Save className="w-4 h-4 mr-1.5" />}
            Save{changed.length ? ` (${changed.length})` : ""}
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="w-7 h-7 animate-spin text-slate-400" /></div>
      ) : error ? (
        <Card>
          <CardContent className="py-8 text-center space-y-3">
            <p className="text-sm text-red-600">{error}</p>
            <Button variant="outline" onClick={() => void load()}>Try again</Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {GROUPS.map((g) => (
            <Card key={g.title}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{g.title}</CardTitle>
                <CardDescription>{g.description}</CardDescription>
              </CardHeader>
              <CardContent>{g.keys.map(renderRule)}</CardContent>
            </Card>
          ))}
          {others.length > 0 && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Other rules</CardTitle></CardHeader>
              <CardContent>{others.map((r) => renderRule(r.key))}</CardContent>
            </Card>
          )}
          <p className="text-xs text-slate-500">
            Changes apply to quizzes finished after you save. XP already earned stays as it is, and each quiz pays its XP once per student.
          </p>
        </>
      )}
    </div>
  );
}
