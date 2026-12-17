"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchApi } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Activity, BookOpen, CheckCircle2, Copy, Download, RefreshCw, Target, Users } from "lucide-react";

type InsightRow = {
  id: number | null; name: string; answered_questions: number; correct_answers: number;
  attempts: number; students: number; success_rate: number; failure_rate: number;
};
type QuestionDifficulty = {
  question_id: number;
  question_text: string;
  question_type: string | null;
  total_students: number;
  correct_students: number;
  incorrect_students: number;
  total_responses: number;
  difficulty_rate: number;
};
type Insights = {
  period: { date_from: string | null; date_to: string | null };
  summary: { participating_students: number; attempts_with_answers: number; answered_questions: number;
    correct_answers: number; overall_success_rate: number; courses_with_activity: number };
  difficulty: { courses: InsightRow[]; chapters: InsightRow[]; topics: InsightRow[] };
  difficult_questions: QuestionDifficulty[];
  practice_score_trend: Array<{ week_start: string; quizzes: number; students: number; average_score: number }>;
  public_highlights: Array<{ level: string; name: string; students: number; answered_questions: number; success_rate: number; failure_rate: number }>;
  methodology: { attempt_scope: string; answer_scope: string; question_difficulty: string; minimum_group_size: number; public_data: string; practice_trend: string };
};
const number = (value?: number) => (value ?? 0).toLocaleString();
const percent = (value?: number) => (value ?? 0).toFixed(1) + "%";

function downloadCsv(rows: Insights["public_highlights"]) {
  if (!rows.length) return;
  const headers = ["Level", "Area", "Students", "Answered questions", "Success rate (%)", "Failure rate (%)"];
  const values = rows.map((row) => [
    row.level, '"' + row.name.replace(/"/g, '""') + '"', row.students, row.answered_questions, row.success_rate, row.failure_rate,
  ].join(","));
  const blob = new Blob([[headers.join(","), ...values].join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "ofijan-public-student-insights-" + new Date().toISOString().slice(0, 10) + ".csv";
  link.click();
  URL.revokeObjectURL(url);
}

export default function StudentInsightsPage() {
  const [data, setData] = useState<Insights | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [copying, setCopying] = useState(false);

  const load = useCallback(async (dateFrom: string, dateTo: string) => {
    setRefreshing(true); setError("");
    try {
      const params = new URLSearchParams();
      if (dateFrom) params.set("date_from", dateFrom);
      if (dateTo) params.set("date_to", dateTo);
      const suffix = params.toString() ? "?" + params.toString() : "";
      const response: any = await fetchApi("/admin/bi/dashboard/student-insights" + suffix, { method: "GET", cache: "no-store" });
      if (response?.success === false) throw new Error(response?.message || "Unable to load student insights.");
      const payload = response?.data?.data ?? response?.data ?? response;
      if (!payload?.summary || !payload?.difficulty) throw new Error("The analytics API returned an unexpected response.");
      setData(payload as Insights);
    } catch (e: any) {
      setError(e?.message || "Failed to load student insights. Check backend connection and admin permissions.");
    } finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { load("", ""); /* Load all-time view once on entry. */ }, [load]);

  const sections = useMemo(() => [
    { title: "Most challenging courses", rows: data?.difficulty.courses ?? [] },
    { title: "Most challenging chapters", rows: data?.difficulty.chapters ?? [] },
    { title: "Most challenging topics", rows: data?.difficulty.topics ?? [] },
  ], [data]);

  const resetRange = () => { setFrom(""); setTo(""); load("", ""); };

  const copyPublicReport = async () => {
    if (!data?.public_highlights?.length) return;
    setCopying(true);
    try {
      const period = data.period.date_from || data.period.date_to
        ? (data.period.date_from || "Beginning") + " to " + (data.period.date_to || "Today")
        : "All available time";
      const highlights = data.public_highlights.map((row, index) =>
        (index + 1) + ". " + row.level + ": " + row.name + " — " +
        row.success_rate.toFixed(1) + "% answer success from " +
        row.students.toLocaleString() + " students (" +
        row.answered_questions.toLocaleString() + " answers)"
      ).join("\n");
      const report = [
        "OFIJAN STUDENT INSIGHTS",
        "Period: " + period,
        "Participating students: " + data.summary.participating_students.toLocaleString(),
        "Answers analyzed: " + data.summary.answered_questions.toLocaleString(),
        "Overall answer success: " + data.summary.overall_success_rate.toFixed(1) + "%",
        "",
        "Learning insights:",
        highlights,
        "",
        "These are aggregated observations from OFIJAN platform activity, not a representative survey of all Ethiopian students."
      ].join("\n");
      await navigator.clipboard.writeText(report);
      toast.success("Aggregated marketing report copied.");
    } catch {
      toast.error("Could not copy the report. Check browser clipboard permissions.");
    } finally {
      setCopying(false);
    }
  };

  if (loading) return <div className="mx-auto max-w-7xl space-y-5 p-6"><div className="h-8 w-64 animate-pulse rounded bg-slate-100" /><div className="grid gap-4 md:grid-cols-4">{[1,2,3,4].map((n) => <div key={n} className="h-28 animate-pulse rounded-xl bg-slate-100" />)}</div><div className="h-96 animate-pulse rounded-xl bg-slate-100" /></div>;

  return (
    <main className="mx-auto max-w-7xl space-y-7 p-4 md:p-8">
      <header className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2"><Badge className="bg-violet-100 text-violet-700 hover:bg-violet-100">OFIJAN Intelligence</Badge><span className="text-xs text-slate-400">Aggregated platform insights</span></div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">Student Insights & Exam Intelligence</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">Understand student performance, identify difficult curriculum areas and prepare evidence-based educational reports.</p>
        </div>
        <Button variant="outline" onClick={() => load(from, to)} disabled={refreshing}><RefreshCw className={"mr-2 h-4 w-4 " + (refreshing ? "animate-spin" : "")} />Refresh</Button>
      </header>

      <section className="flex flex-col gap-3 rounded-xl border bg-white p-4 md:flex-row md:items-end">
        <div className="grid flex-1 gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold text-slate-600">From date<Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} max={to || undefined} className="mt-1" /></label>
          <label className="text-xs font-semibold text-slate-600">To date<Input type="date" value={to} onChange={(e) => setTo(e.target.value)} min={from || undefined} max={new Date().toISOString().slice(0, 10)} className="mt-1" /></label>
        </div>
        <div className="flex gap-2"><Button onClick={() => load(from, to)} disabled={refreshing}>Apply dates</Button><Button variant="outline" onClick={resetRange} disabled={refreshing}>All time</Button></div>
      </section>

      {error && <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">{error}</div>}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Participating students", value: number(data?.summary.participating_students), icon: Users },
          { label: "Attempts with answers", value: number(data?.summary.attempts_with_answers), icon: CheckCircle2 },
          { label: "Answered questions", value: number(data?.summary.answered_questions), icon: BookOpen },
          { label: "Overall answer success", value: percent(data?.summary.overall_success_rate), icon: Target },
        ].map((item) => <Card key={item.label} className="border-slate-200 shadow-sm"><CardContent className="flex items-center justify-between p-5"><div><p className="text-xs font-medium text-slate-500">{item.label}</p><p className="mt-1 text-2xl font-bold text-slate-900">{item.value}</p></div><div className="rounded-xl bg-violet-50 p-3 text-[#594fb6]"><item.icon className="h-5 w-5" /></div></CardContent></Card>)}
      </section>

      <section>
        <Card className="border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle>Weekly practice score trend</CardTitle>
            <CardDescription>Average completed study-quiz scores across participating students. This is a descriptive platform trend, not proof that practice alone caused improvement.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {data?.practice_score_trend?.length ? data.practice_score_trend.map((week) => (
              <div key={week.week_start} className="grid grid-cols-[92px_1fr_72px] items-center gap-3">
                <span className="text-xs text-slate-500">{new Date(week.week_start + "T00:00:00").toLocaleDateString()}</span>
                <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-[#594fb6]" style={{ width: Math.min(100, Math.max(0, week.average_score)) + "%" }} />
                </div>
                <span className="text-right text-xs font-semibold text-slate-700">{percent(week.average_score)}</span>
                <span className="col-span-3 -mt-2 text-[11px] text-slate-400">{number(week.quizzes)} completed quizzes · {number(week.students)} students</span>
              </div>
            )) : <p className="py-6 text-center text-sm text-slate-400">No completed study quizzes in this period.</p>}
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-5 lg:grid-cols-3">
        {sections.map((section) => <Card key={section.title} className="border-slate-200 shadow-sm">
          <CardHeader><CardTitle className="text-base">{section.title}</CardTitle><CardDescription>Lowest answer success rate first; at least five responses.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            {section.rows.length ? section.rows.slice(0, 10).map((row, index) => <div key={(row.id ?? "none") + "-" + index} className="space-y-1.5">
              <div className="flex items-center justify-between gap-3 text-sm"><span className="min-w-0 truncate font-medium text-slate-700">{row.name}</span><span className="shrink-0 font-semibold text-rose-600">{percent(row.failure_rate)} incorrect</span></div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-rose-500" style={{ width: Math.min(100, Math.max(0, row.failure_rate)) + "%" }} /></div>
              <p className="text-[11px] text-slate-400">{number(row.students)} students · {number(row.answered_questions)} answers</p>
            </div>) : <p className="py-8 text-center text-sm text-slate-400">Not enough answer data yet.</p>}
          </CardContent>
        </Card>)}
      </section>

      <section>
        <Card className="border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle>Most difficult questions</CardTitle>
            <CardDescription>
              Ranked using the latest completed answer from each student per question. Difficulty is the percentage of students who answered incorrectly; only questions with at least five student responses are shown.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data?.difficult_questions?.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase tracking-wide text-slate-400">
                      <th className="py-3 pr-4">Question</th>
                      <th className="py-3 pr-4">Correct</th>
                      <th className="py-3 pr-4">Incorrect</th>
                      <th className="py-3 pr-4">Students</th>
                      <th className="py-3 pr-4">Difficulty</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.difficult_questions.map((question) => (
                      <tr key={question.question_id} className="border-b last:border-0 align-top">
                        <td className="max-w-xl py-3 pr-4">
                          <p className="line-clamp-3 font-medium text-slate-800">{question.question_text}</p>
                          <p className="mt-1 text-xs text-slate-400">Question #{question.question_id} · {question.question_type || "Unknown type"} · {number(question.total_responses)} recorded responses</p>
                        </td>
                        <td className="py-3 pr-4 font-medium text-emerald-700">{number(question.correct_students)}</td>
                        <td className="py-3 pr-4 font-medium text-rose-600">{number(question.incorrect_students)}</td>
                        <td className="py-3 pr-4">{number(question.total_students)}</td>
                        <td className="py-3 pr-4">
                          <div className="min-w-28">
                            <span className="font-semibold text-rose-600">{percent(question.difficulty_rate)}</span>
                            <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                              <div className="h-full rounded-full bg-rose-500" style={{ width: Math.min(100, Math.max(0, question.difficulty_rate)) + "%" }} />
                            </div>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="py-8 text-center text-sm text-slate-500">No questions have enough graded student responses yet. At least five students must answer a question before it is ranked.</p>
            )}
          </CardContent>
        </Card>
      </section>

      <section>
        <Card className="border-violet-200 shadow-sm">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div><CardTitle className="flex items-center gap-2"><Activity className="h-5 w-5 text-[#594fb6]" />Marketing-ready public insights</CardTitle><CardDescription>Only aggregated areas with at least {data?.methodology.minimum_group_size ?? 10} participating students are included.</CardDescription></div>
            <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={copyPublicReport} disabled={!data?.public_highlights?.length || copying}><Copy className="mr-2 h-4 w-4" />{copying ? "Copying..." : "Copy social report"}</Button><Button variant="outline" onClick={() => downloadCsv(data?.public_highlights ?? [])} disabled={!data?.public_highlights?.length}><Download className="mr-2 h-4 w-4" />Export public CSV</Button></div>
          </CardHeader>
          <CardContent>
            {data?.public_highlights?.length ? <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-sm">
              <thead><tr className="border-b text-left text-xs uppercase tracking-wide text-slate-400"><th className="py-3 pr-4">Level</th><th className="py-3 pr-4">Learning area</th><th className="py-3 pr-4">Students</th><th className="py-3 pr-4">Answers</th><th className="py-3 pr-4">Success</th><th className="py-3">Incorrect</th></tr></thead>
              <tbody>{data.public_highlights.map((row, i) => <tr key={row.name + "-" + i} className="border-b last:border-0"><td className="py-3 pr-4 text-slate-500">{row.level}</td><td className="py-3 pr-4 font-medium text-slate-800">{row.name}</td><td className="py-3 pr-4">{number(row.students)}</td><td className="py-3 pr-4">{number(row.answered_questions)}</td><td className="py-3 pr-4 font-semibold text-emerald-700">{percent(row.success_rate)}</td><td className="py-3 font-semibold text-rose-600">{percent(row.failure_rate)}</td></tr>)}</tbody>
            </table></div> : <p className="py-8 text-center text-sm text-slate-500">No public highlights meet the minimum sample-size threshold for this period. This protects students from being represented by very small groups.</p>}
          </CardContent>
        </Card>
      </section>

      <section className="rounded-xl border bg-slate-50 p-4 text-xs leading-6 text-slate-500">
        <h2 className="mb-1 font-semibold text-slate-700">How to interpret these numbers</h2>
        <p>{data?.methodology.attempt_scope} {data?.methodology.answer_scope} {data?.methodology.practice_trend}</p>
        <p>These are platform observations, not a representative survey of all Ethiopian students and not proof that OFIJAN alone caused score improvements. Public exports contain aggregated data only.</p>
      </section>
    </main>
  );
}
