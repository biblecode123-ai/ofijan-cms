"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { standaloneQuizApi, type StandaloneQuiz } from "@/lib/standalone-quiz-api";
import { BarChart3, Check, Plus, RefreshCw, Trash2 } from "lucide-react";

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
    <div className="mx-auto max-w-[1480px] space-y-6 pb-12">
      {/* Masthead */}
      <header className="cms-hero px-6 py-7 sm:px-8">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#D99A1E]">
          Standalone Quiz
        </p>
        <div className="mt-2 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] text-[#F7F6F1] sm:text-[34px]">
              Quiz Studio
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/55">
              Write practice quizzes on the standalone quiz database. Published quizzes go live to students; existing exams and the quiz engine stay untouched.
            </p>
          </div>
          <div className="flex items-center gap-6 font-mono text-[11px] text-white/50">
            <span><span className="mr-1.5 text-lg font-semibold text-white align-middle">{items.length}</span>quizzes</span>
            <span><span className="mr-1.5 text-lg font-semibold text-white align-middle">{items.filter((i) => i.status === "draft").length}</span>drafts</span>
            <span><span className="mr-1.5 text-lg font-semibold text-white align-middle">{items.reduce((sum, i) => sum + (i.attempts_count ?? 0), 0)}</span>attempts</span>
          </div>
        </div>
      </header>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-[#E7B4A8] bg-[#FBEEEB] px-4 py-3 text-sm text-[#8A2C1B]">
          <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C2543C]" />
          {error}
        </div>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        {/* Composer */}
        <form onSubmit={createQuiz} className="cms-panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E0E1DA] px-6 py-4">
            <div>
              <h2 className="font-display text-lg font-semibold tracking-[-0.02em]">New practice quiz</h2>
              <p className="mt-0.5 text-xs text-[#6E6D78]">Saved as a draft. Publish it when it is ready.</p>
            </div>
            <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#6E6D78]">
              {questions.length} {questions.length === 1 ? "question" : "questions"}
            </span>
          </div>

          <div className="space-y-5 px-6 py-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[#4B4A56]">Quiz title</span>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-lg border border-[#D9DBD2] bg-white px-3 py-2 text-sm outline-none transition-colors hover:border-[#BFC2B7] focus:border-primary focus:ring-2 focus:ring-primary/20"
                  placeholder="Accounting fundamentals"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[#4B4A56]">Description</span>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-[#D9DBD2] bg-white px-3 py-2 text-sm outline-none transition-colors hover:border-[#BFC2B7] focus:border-primary focus:ring-2 focus:ring-primary/20"
                  rows={2}
                  placeholder="What this quiz covers"
                />
              </label>
            </div>

            <div className="space-y-4">
              {questions.map((question, questionIndex) => (
                <section key={questionIndex} className="rounded-xl border border-[#E0E1DA] bg-[#FAFAF8] p-4 sm:p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="flex items-center gap-2 font-display text-[15px] font-semibold">
                      <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#14122B] font-mono text-[10px] text-white">
                        {String(questionIndex + 1).padStart(2, "0")}
                      </span>
                      Question
                    </h3>
                    {questions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setQuestions((old) => old.filter((_, i) => i !== questionIndex))}
                        className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#8A2C1B] hover:bg-[#FBEEEB]"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    )}
                  </div>

                  <textarea
                    required
                    value={question.question_text}
                    onChange={(e) => updateQuestion(questionIndex, { question_text: e.target.value })}
                    className="w-full rounded-lg border border-[#D9DBD2] bg-white px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                    rows={2}
                    placeholder="Write the question"
                  />

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-[#4B4A56]">Answer type</span>
                    <div className="inline-flex rounded-lg border border-[#D9DBD2] bg-white p-0.5">
                      {(["single_choice", "multiple_choice"] as const).map((type) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => updateQuestion(questionIndex, { question_type: type })}
                          className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                            question.question_type === type
                              ? "bg-[#14122B] text-white"
                              : "text-[#6E6D78] hover:text-[#1B1A22]"
                          }`}
                        >
                          {type === "single_choice" ? "One answer" : "Multiple answers"}
                        </button>
                      ))}
                    </div>
                  </div>

                  <p className="mt-4 mb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#6E6D78]">
                    {question.question_type === "single_choice" ? "Choose the one correct option" : "Choose every correct option"}
                  </p>
                  <div className="space-y-2">
                    {question.options.map((option, optionIndex) => (
                      <div key={optionIndex} className="flex items-center gap-2">
                        <label className="flex shrink-0 cursor-pointer items-center gap-1.5">
                          <input
                            type={question.question_type === "single_choice" ? "radio" : "checkbox"}
                            name={`correct-${questionIndex}`}
                            checked={option.is_correct}
                            onChange={() => setQuestions((old) => old.map((q, qi) => qi !== questionIndex ? q : {
                              ...q,
                              options: q.options.map((o, oi) => ({
                                ...o,
                                is_correct: q.question_type === "single_choice"
                                  ? oi === optionIndex
                                  : oi === optionIndex ? !o.is_correct : o.is_correct,
                              })),
                            }))}
                            className="h-4 w-4 accent-[#594fb6]"
                          />
                          <span className={`flex h-7 w-7 items-center justify-center rounded-md border text-xs font-medium ${
                            option.is_correct
                              ? "border-[#1F6F54] bg-[#1F6F54] text-white"
                              : "border-[#D9DBD2] bg-white text-[#6E6D78]"
                          }`}>
                            {String.fromCharCode(65 + optionIndex)}
                          </span>
                        </label>
                        <input
                          required
                          value={option.option_text}
                          onChange={(e) => updateOption(questionIndex, optionIndex, { option_text: e.target.value })}
                          className="min-w-0 flex-1 rounded-lg border border-[#D9DBD2] bg-white px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                          placeholder={`Option ${optionIndex + 1}`}
                        />
                      </div>
                    ))}
                  </div>

                  <label className="mt-4 block">
                    <span className="mb-1.5 block text-xs font-medium text-[#4B4A56]">Explanation (shown after answering)</span>
                    <textarea
                      value={question.explanation}
                      onChange={(e) => updateQuestion(questionIndex, { explanation: e.target.value })}
                      className="w-full rounded-lg border border-[#D9DBD2] bg-white px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                      rows={2}
                      placeholder="Why the correct answer is right"
                    />
                  </label>
                </section>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E0E1DA] pt-5">
              <button
                type="button"
                onClick={() => setQuestions((old) => [...old, makeQuestion()])}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9CBC1] bg-white px-3 py-2 text-sm font-medium text-[#1B1A22] transition-colors hover:border-[#1B1A22]"
              >
                <Plus className="h-4 w-4" /> Add question
              </button>
              <button
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-[#594fb6] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#4a41a0] disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save draft quiz"}
              </button>
            </div>
          </div>
        </form>

        {/* Library */}
        <section className="cms-panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E0E1DA] px-6 py-4">
            <div>
              <h2 className="font-display text-lg font-semibold tracking-[-0.02em]">Quiz library</h2>
              <p className="mt-0.5 text-xs text-[#6E6D78]">Drafts and published quizzes</p>
            </div>
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9CBC1] bg-white px-2.5 py-1.5 text-xs font-medium text-[#4B4A56] transition-colors hover:border-[#1B1A22] hover:text-[#1B1A22]"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          </div>

          {report && (
            <section className="border-b border-[#E0E1DA] bg-[#FAFAF8] p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6E6D78]">Performance report</p>
                  <h3 className="mt-0.5 font-display text-base font-semibold">{report.quiz?.title}</h3>
                </div>
                <button onClick={() => setReport(null)} className="text-xs text-[#6E6D78] hover:text-[#1B1A22]">Close</button>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-[#E0E1DA] bg-[#E0E1DA] sm:grid-cols-4">
                {[
                  ["Attempts", report.summary?.attempts ?? 0],
                  ["Students", report.summary?.unique_students ?? 0],
                  ["Avg score", report.summary?.average_score ?? 0],
                  ["Avg %", `${report.summary?.average_percentage ?? 0}%`],
                ].map(([label, value]) => (
                  <div key={String(label)} className="bg-white px-3 py-2.5">
                    <p className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#6E6D78]">{label}</p>
                    <p className="mt-0.5 font-display text-lg font-semibold tabular-nums">{value}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 space-y-2">
                {(report.questions ?? []).map((q: any) => (
                  <div key={q.question_id} className="border-t border-[#E0E1DA] pt-2 text-sm">
                    <p className="line-clamp-2 font-medium">{q.question_text}</p>
                    <p className="mt-0.5 font-mono text-[10.5px] text-[#6E6D78]">
                      {q.responses} responses · {q.accuracy_percentage}% correct
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {loading ? (
            <p className="px-6 py-10 text-center text-sm text-[#6E6D78]">Loading quizzes...</p>
          ) : items.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="font-display text-base font-semibold">No quizzes yet</p>
              <p className="mx-auto mt-1 max-w-xs text-sm text-[#6E6D78]">Fill the composer on the left and save the first practice quiz.</p>
            </div>
          ) : (
            <ul className="divide-y divide-[#ECEDE7]">
              {items.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 transition-colors hover:bg-[#FAFAF8]">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate font-semibold text-[#1B1A22]">{item.title}</h3>
                      <span className={`rounded px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.08em] ${
                        item.status === "draft"
                          ? "bg-[#FBF1DC] text-[#8A6414]"
                          : "bg-[#E6F0EB] text-[#1F6F54]"
                      }`}>
                        {item.status}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[10.5px] text-[#6E6D78]">
                      {item.questions_count ?? 0} questions · {item.attempts_count ?? 0} attempts
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {item.status !== "draft" && (
                      <button
                        onClick={() => void loadReport(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9CBC1] bg-white px-2.5 py-1.5 text-xs font-medium text-[#4B4A56] transition-colors hover:border-[#1B1A22] hover:text-[#1B1A22]"
                      >
                        <BarChart3 className="h-3.5 w-3.5" /> Reports
                      </button>
                    )}
                    {item.status === "draft" && (
                      <button
                        onClick={() => void publish(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#1F6F54] px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#185A44]"
                      >
                        <Check className="h-3.5 w-3.5" /> Publish
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
