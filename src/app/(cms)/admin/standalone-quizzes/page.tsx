"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { standaloneQuizApi, type StandaloneQuiz } from "@/lib/standalone-quiz-api";

type OptionDraft = { option_text: string; is_correct: boolean };
type QuestionDraft = { question_text: string; explanation: string; question_type: "single_choice" | "multiple_choice"; options: OptionDraft[] };
const makeQuestion = (): QuestionDraft => ({
  question_text: "",
  explanation: "",
  question_type: "single_choice",
  options: [
    { option_text: "", is_correct: true },
    { option_text: "", is_correct: false },
    { option_text: "", is_correct: false },
    { option_text: "", is_correct: false },
  ],
});

export default function StandaloneQuizzesAdminPage() {
  const [items, setItems] = useState<StandaloneQuiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [xpReward, setXpReward] = useState("0");
  const [questions, setQuestions] = useState<QuestionDraft[]>([makeQuestion()]);
  const [report, setReport] = useState<any>(null);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await standaloneQuizApi.list();
      const raw = response?.data?.data ?? response?.data ?? [];
      setItems(Array.isArray(raw) ? raw : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load standalone quizzes.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const updateQuestion = (index: number, patch: Partial<QuestionDraft>) => {
    setQuestions((old) => old.map((item, i) => i === index ? { ...item, ...patch } : item));
  };

  const updateOption = (questionIndex: number, optionIndex: number, patch: Partial<OptionDraft>) => {
    setQuestions((old) => old.map((question, qi) => qi !== questionIndex ? question : {
      ...question,
      options: question.options.map((option, oi) => oi === optionIndex ? { ...option, ...patch } : option),
    }));
  };

  const createQuiz = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (questions.some((question) => question.options.filter((option) => option.option_text.trim()).length < 2)) {
      setError("Every question needs at least two non-empty options.");
      return;
    }
    if (questions.some((question) => {
      const correct = question.options.filter((option) => option.is_correct && option.option_text.trim()).length;
      return question.question_type === "single_choice" ? correct !== 1 : correct < 1;
    })) {
      setError("Select one correct answer for single-choice questions and at least one for multiple-choice questions.");
      return;
    }
    setSaving(true); setError("");
    try {
      await standaloneQuizApi.create({
        title,
        description,
        quiz_type: "practice",
        xp_reward: Number(xpReward || 0),
        questions: questions.map((question) => ({
          question_text: question.question_text,
          explanation: question.explanation,
          question_type: question.question_type,
          points: 1,
          options: question.options.filter((option) => option.option_text.trim()),
        })),
      });
      setTitle(""); setDescription(""); setXpReward("0"); setQuestions([makeQuestion()]);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create the Quiz.");
    } finally { setSaving(false); }
  };


  const loadReport = async (id: number) => {
    try {
      const response = await standaloneQuizApi.report(id);
      setReport(response?.data ?? null);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load Quiz analytics.");
    }
  };

  const publish = async (id: number) => {
    try { await standaloneQuizApi.publish(id); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not publish this Quiz."); }
  };

  return (
    <main className="mx-auto max-w-6xl space-y-8 p-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-violet-600">Independent module</p>
        <h1 className="mt-1 text-3xl font-bold">Standalone Quiz Studio</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Create and publish quizzes using the new independent Quiz database. Existing Exams and the current Quiz Engine remain untouched.</p>
      </header>

      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <section className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <form onSubmit={createQuiz} className="space-y-5 rounded-xl border p-5">
          <h2 className="text-xl font-semibold">Create a practice Quiz</h2>
          <label className="block text-sm font-medium">Quiz title
            <input required value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 w-full rounded-md border p-2" placeholder="e.g. Accounting fundamentals" />
          </label>
          <label className="block text-sm font-medium">Description
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1 w-full rounded-md border p-2" rows={2} />
          </label>
          <label className="block text-sm font-medium">XP reward per completed attempt
            <input type="number" min="0" max="100000" value={xpReward} onChange={(e) => setXpReward(e.target.value)} className="mt-1 w-full rounded-md border p-2" />
            <span className="mt-1 block text-xs text-muted-foreground">Set to 0 to disable XP rewards for this Quiz.</span>
          </label>

          {questions.map((question, questionIndex) => (
            <section key={questionIndex} className="space-y-3 rounded-lg border bg-muted/20 p-4">
              <div className="flex items-center justify-between"><h3 className="font-semibold">Question {questionIndex + 1}</h3>{questions.length > 1 && <button type="button" onClick={() => setQuestions((old) => old.filter((_, i) => i !== questionIndex))} className="text-xs text-red-600">Remove question</button>}</div>
              <textarea required value={question.question_text} onChange={(e) => updateQuestion(questionIndex, { question_text: e.target.value })} className="w-full rounded-md border p-2" rows={3} placeholder="Write the question…" />
              <label className="block text-sm font-medium">Answer type
                <select value={question.question_type} onChange={(e) => updateQuestion(questionIndex, { question_type: e.target.value as QuestionDraft["question_type"] })} className="mt-1 w-full rounded-md border p-2">
                  <option value="single_choice">Single correct answer</option>
                  <option value="multiple_choice">Multiple correct answers</option>
                </select>
              </label>
              <p className="text-xs font-medium text-muted-foreground">{question.question_type === "single_choice" ? "Options — select one correct answer" : "Options — select every correct answer"}</p>
              {question.options.map((option, optionIndex) => (
                <div key={optionIndex} className="flex items-center gap-2">
                  <input required value={option.option_text} onChange={(e) => updateOption(questionIndex, optionIndex, { option_text: e.target.value })} className="min-w-0 flex-1 rounded-md border p-2 text-sm" placeholder={`Option ${optionIndex + 1}`} />
                  <label className="flex shrink-0 items-center gap-1 text-xs"><input type={question.question_type === "single_choice" ? "radio" : "checkbox"} name={`correct-${questionIndex}`} checked={option.is_correct} onChange={() => setQuestions((old) => old.map((q, qi) => qi !== questionIndex ? q : { ...q, options: q.options.map((o, oi) => ({ ...o, is_correct: q.question_type === "single_choice" ? oi === optionIndex : oi === optionIndex ? !o.is_correct : o.is_correct })) }))} /> Correct</label>
                </div>
              ))}
              <label className="block text-sm font-medium">Explanation
                <textarea value={question.explanation} onChange={(e) => updateQuestion(questionIndex, { explanation: e.target.value })} className="mt-1 w-full rounded-md border p-2" rows={2} placeholder="Explain why the correct answer is right." />
              </label>
            </section>
          ))}

          <button type="button" onClick={() => setQuestions((old) => [...old, makeQuestion()])} className="rounded-md border px-3 py-2 text-sm font-medium">+ Add question</button>
          <div><button disabled={saving} className="rounded-md bg-violet-700 px-4 py-2 font-medium text-white disabled:opacity-50">{saving ? "Saving…" : "Save draft Quiz"}</button></div>
        </form>

        <section className="space-y-3">
          <div className="flex items-center justify-between"><h2 className="text-xl font-semibold">Your standalone Quizzes</h2><button onClick={() => void load()} className="rounded-md border px-3 py-2 text-sm">Refresh</button></div>
          {report && <section className="space-y-2 rounded-xl border bg-violet-50/40 p-4">
            <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">{report.quiz?.title} · Performance</h3><button onClick={() => setReport(null)} className="text-xs text-muted-foreground">Close</button></div>
            <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
              <div><p className="text-xs text-muted-foreground">Attempts</p><p className="text-lg font-bold">{report.summary?.attempts ?? 0}</p></div>
              <div><p className="text-xs text-muted-foreground">Students</p><p className="text-lg font-bold">{report.summary?.unique_students ?? 0}</p></div>
              <div><p className="text-xs text-muted-foreground">Average score</p><p className="text-lg font-bold">{report.summary?.average_score ?? 0}</p></div>
              <div><p className="text-xs text-muted-foreground">Average %</p><p className="text-lg font-bold">{report.summary?.average_percentage ?? 0}%</p></div>
            </div>
            <div className="space-y-2">{(report.questions ?? []).map((q: any) => <div key={q.question_id} className="border-t pt-2 text-sm"><p className="line-clamp-2 font-medium">{q.question_text}</p><p className="text-xs text-muted-foreground">{q.responses} responses · {q.accuracy_percentage}% correct</p></div>)}</div>
          </section>}
          {loading ? <p className="text-sm text-muted-foreground">Loading…</p> : items.length === 0 ? <p className="rounded-xl border p-6 text-sm text-muted-foreground">No standalone quizzes yet. Create your first draft.</p> : items.map((item) => (
            <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
              <div><h3 className="font-semibold">{item.title}</h3><p className="mt-1 text-xs text-muted-foreground">{item.status} · {item.questions_count ?? 0} questions · {item.attempts_count ?? 0} attempts · {item.xp_reward ?? 0} XP</p></div>
              <div className="flex gap-2">{item.status !== "draft" && <button onClick={() => void loadReport(item.id)} className="rounded-md border px-3 py-2 text-sm">Reports</button>}{item.status === "draft" && <button onClick={() => void publish(item.id)} className="rounded-md bg-violet-700 px-3 py-2 text-sm text-white">Publish</button>}</div>
            </article>
          ))}
        </section>
      </section>
    </main>
  );
}
