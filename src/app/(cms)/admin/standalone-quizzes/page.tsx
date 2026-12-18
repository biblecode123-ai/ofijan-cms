"use client";

import { useCallback, useEffect, useState } from "react";
import { standaloneQuizApi, type StandaloneQuiz } from "@/lib/standalone-quiz-api";

const emptyOptions = [
  { option_text: "", is_correct: true },
  { option_text: "", is_correct: false },
  { option_text: "", is_correct: false },
  { option_text: "", is_correct: false },
];

export default function StandaloneQuizzesAdminPage() {
  const [items, setItems] = useState<StandaloneQuiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [question, setQuestion] = useState("");
  const [explanation, setExplanation] = useState("");
  const [options, setOptions] = useState(emptyOptions);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await standaloneQuizApi.list();
      const raw = response?.data?.data ?? response?.data ?? [];
      setItems(Array.isArray(raw) ? raw : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load standalone quizzes.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const createQuiz = async (event: React.FormEvent) => {
    event.preventDefault();
    if (options.filter((option) => option.option_text.trim()).length < 2) {
      setError("Add at least two answer options.");
      return;
    }
    if (options.filter((option) => option.is_correct && option.option_text.trim()).length !== 1) {
      setError("Select exactly one correct answer for this single-choice question.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await standaloneQuizApi.create({
        title, description, quiz_type: "practice",
        questions: [{
          question_text: question,
          explanation,
          question_type: "single_choice",
          points: 1,
          options: options.filter((option) => option.option_text.trim()),
        }],
      });
      setTitle(""); setDescription(""); setQuestion(""); setExplanation(""); setOptions(emptyOptions);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create the Quiz.");
    } finally {
      setSaving(false);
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
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Create and publish quizzes using the new independent Quiz database. Existing Exams and the current Quiz Engine are not modified.</p>
      </header>

      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <form onSubmit={createQuiz} className="space-y-4 rounded-xl border p-5">
          <h2 className="text-xl font-semibold">Create a practice Quiz</h2>
          <label className="block text-sm font-medium">Quiz title
            <input required value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 w-full rounded-md border p-2" placeholder="e.g. Accounting fundamentals" />
          </label>
          <label className="block text-sm font-medium">Description
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1 w-full rounded-md border p-2" rows={2} />
          </label>
          <label className="block text-sm font-medium">First question
            <textarea required value={question} onChange={(e) => setQuestion(e.target.value)} className="mt-1 w-full rounded-md border p-2" rows={3} />
          </label>
          <div className="space-y-2">
            <p className="text-sm font-medium">Answer options — choose the correct answer</p>
            {options.map((option, index) => (
              <div key={index} className="flex items-center gap-2">
                <input aria-label={`Option ${index + 1}`} required value={option.option_text} onChange={(e) => setOptions((old) => old.map((item, i) => i === index ? { ...item, option_text: e.target.value } : item))} className="min-w-0 flex-1 rounded-md border p-2" placeholder={`Option ${index + 1}`} />
                <label className="flex shrink-0 items-center gap-1 text-xs"><input type="radio" name="correct-option" checked={option.is_correct} onChange={() => setOptions((old) => old.map((item, i) => ({ ...item, is_correct: i === index })))} /> Correct</label>
              </div>
            ))}
          </div>
          <label className="block text-sm font-medium">Explanation
            <textarea value={explanation} onChange={(e) => setExplanation(e.target.value)} className="mt-1 w-full rounded-md border p-2" rows={2} placeholder="Explain why the correct answer is right." />
          </label>
          <button disabled={saving} className="rounded-md bg-violet-700 px-4 py-2 font-medium text-white disabled:opacity-50">{saving ? "Saving…" : "Save draft Quiz"}</button>
        </form>

        <section className="space-y-3">
          <div className="flex items-center justify-between"><h2 className="text-xl font-semibold">Your standalone Quizzes</h2><button onClick={() => void load()} className="rounded-md border px-3 py-2 text-sm">Refresh</button></div>
          {loading ? <p className="text-sm text-muted-foreground">Loading…</p> : items.length === 0 ? <p className="rounded-xl border p-6 text-sm text-muted-foreground">No standalone quizzes yet. Create your first draft.</p> : items.map((item) => (
            <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
              <div><h3 className="font-semibold">{item.title}</h3><p className="mt-1 text-xs text-muted-foreground">{item.status} · {item.questions_count ?? 0} questions · {item.attempts_count ?? 0} attempts</p></div>
              {item.status === "draft" && <button onClick={() => void publish(item.id)} className="rounded-md bg-violet-700 px-3 py-2 text-sm text-white">Publish</button>}
            </article>
          ))}
        </section>
      </section>
    </main>
  );
}
