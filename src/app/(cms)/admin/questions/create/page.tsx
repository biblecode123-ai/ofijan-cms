"use client";

import React, { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { questionApi, examApi, topicApi, type Exam, type Topic } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  ArrowLeft, Loader2, Plus, Trash2, CheckCircle2, HelpCircle,
  Upload, Settings, Sparkles, X, BookOpen, Tag, Award,
  AlertCircle, Info, Save, FileQuestion, Eye, Image as ImageIcon,
} from "lucide-react";
import { aiService } from "@/lib/ai-service";

interface MCOption { id: number; option_text: string; is_correct: boolean; }
interface MatchingQ { id: number; question_text: string; image_preview?: string | null; question_image?: File | null; explanation?: string; topic_name?: string; }
interface GlobalOption { id: number; option_text: string; letter: string; }

const DIFFICULTY_OPTIONS = [
  { value: "easy", label: "Easy", color: "bg-emerald-100 text-emerald-700 border-emerald-200", dot: "bg-emerald-500" },
  { value: "medium", label: "Medium", color: "bg-amber-100 text-amber-700 border-amber-200", dot: "bg-amber-500" },
  { value: "hard", label: "Hard", color: "bg-red-100 text-red-700 border-red-200", dot: "bg-red-500" },
];

const QUESTION_TYPES = [
  { value: "multiple_choice", label: "Multiple Choice", icon: "🔘", desc: "Options with one correct answer" },
  { value: "true_false", label: "True/False", icon: "⚖️", desc: "Binary true or false choice" },
  { value: "essay", label: "Essay", icon: "📝", desc: "Open-ended written response" },
  { value: "blank", label: "Fill in Blank", icon: "✏️", desc: "Complete the missing word" },
  { value: "matching", label: "Matching", icon: "🔗", desc: "Match Column A to Column B" },
];

export default function AdminCreateQuestionPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exams, setExams] = useState<Exam[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<number>(0);
  const [selectedTopicId, setSelectedTopicId] = useState<number>(0);
  const [questionImage, setQuestionImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewMode, setPreviewMode] = useState(false);

  const [questionText, setQuestionText] = useState("");
  const [questionType, setQuestionType] = useState<"multiple_choice" | "true_false" | "essay" | "blank" | "matching">("multiple_choice");
  const [explanation, setExplanation] = useState("");
  const [points, setPoints] = useState(1);
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [modelAnswer, setModelAnswer] = useState("");

  // AI
  const [aiLoading, setAiLoading] = useState({ question_text: false, explanation: false });

  // Multiple choice options
  const [options, setOptions] = useState<MCOption[]>([
    { id: 1, option_text: "", is_correct: false },
    { id: 2, option_text: "", is_correct: false },
    { id: 3, option_text: "", is_correct: false },
    { id: 4, option_text: "", is_correct: false },
  ]);

  // Matching state
  const [matchingStep, setMatchingStep] = useState<"questions" | "options" | "answers">("questions");
  const [matchingQuestions, setMatchingQuestions] = useState<MatchingQ[]>([
    { id: 1, question_text: "" }, { id: 2, question_text: "" },
  ]);
  const [globalOptions, setGlobalOptions] = useState<GlobalOption[]>([
    { id: 1, option_text: "", letter: "A" },
    { id: 2, option_text: "", letter: "B" },
    { id: 3, option_text: "", letter: "C" },
    { id: 4, option_text: "", letter: "D" },
  ]);
  const [correctAnswers, setCorrectAnswers] = useState<Map<number, string>>(new Map());
  const [completedQuestions, setCompletedQuestions] = useState<MatchingQ[]>([]);

  useEffect(() => { fetchData(); }, []);

  // Reset type-specific state on type change
  useEffect(() => {
    if (questionType === "true_false") {
      setOptions([
        { id: 1, option_text: "True", is_correct: false },
        { id: 2, option_text: "False", is_correct: false },
      ]);
    } else if (questionType === "blank") {
      setOptions([{ id: 1, option_text: "", is_correct: true }]);
    } else if (questionType === "multiple_choice") {
      setOptions([
        { id: 1, option_text: "", is_correct: false },
        { id: 2, option_text: "", is_correct: false },
        { id: 3, option_text: "", is_correct: false },
        { id: 4, option_text: "", is_correct: false },
      ]);
    }
  }, [questionType]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [examsData, topicsData] = await Promise.all([examApi.getAll(), topicApi.getAll()]);
      setExams(examsData || []);
      setTopics(topicsData || []);
    } catch (err: any) {
      toast.error("Failed to load exams or topics");
    } finally {
      setLoading(false);
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("Please select an image file"); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error("Image must be < 5MB"); return; }
    setQuestionImage(file);
    const reader = new FileReader();
    reader.onloadend = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleMatchingImageChange = (qId: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () =>
      setMatchingQuestions(prev => prev.map(q => q.id === qId ? { ...q, question_image: file, image_preview: reader.result as string } : q));
    reader.readAsDataURL(file);
  };

  // MC Options
  const addOption = () => setOptions([...options, { id: Date.now(), option_text: "", is_correct: false }]);
  const removeOption = (id: number) => {
    if (options.length <= 2) { toast.error("At least 2 options required"); return; }
    setOptions(options.filter(o => o.id !== id));
  };
  const setCorrectOption = (id: number) => setOptions(options.map(o => ({ ...o, is_correct: o.id === id })));

  // Matching
  const addMatchingQuestion = () => {
    const newId = Math.max(...matchingQuestions.map(q => q.id), 0) + 1;
    setMatchingQuestions([...matchingQuestions, { id: newId, question_text: "" }]);
  };
  const removeMatchingQuestion = (id: number) => {
    if (matchingQuestions.length <= 1) { toast.error("At least one question required"); return; }
    setMatchingQuestions(prev => prev.filter(q => q.id !== id));
    setCorrectAnswers(prev => { const n = new Map(prev); n.delete(id); return n; });
  };
  const addGlobalOption = () => {
    const letter = String.fromCharCode(65 + globalOptions.length);
    setGlobalOptions([...globalOptions, { id: Date.now(), option_text: "", letter }]);
  };
  const removeGlobalOption = (id: number) => {
    if (globalOptions.length <= 1) { toast.error("At least one option required"); return; }
    const removed = globalOptions.find(o => o.id === id);
    setGlobalOptions(prev => prev.filter(o => o.id !== id));
    if (removed) {
      setCorrectAnswers(prev => {
        const n = new Map(prev);
        for (const [k, v] of n) { if (v === removed.letter) n.delete(k); }
        return n;
      });
    }
  };
  const moveToOptionsStep = () => {
    const valid = matchingQuestions.filter(q => q.question_text.trim());
    if (!valid.length) { toast.error("Add at least one Column A item"); return; }
    setCompletedQuestions(valid);
    setMatchingStep("options");
  };
  const moveToAnswersStep = () => {
    if (!globalOptions.some(o => o.option_text.trim())) { toast.error("Add at least one Column B option"); return; }
    setMatchingStep("answers");
  };

  const handleEnhance = async (field: "question_text" | "explanation") => {
    const text = field === "question_text" ? questionText : explanation;
    if (!text || text.trim().length < 5) { toast.error(`Enter some ${field.replace("_", " ")} first`); return; }
    try {
      setAiLoading(p => ({ ...p, [field]: true }));
      const res = await aiService.enhanceContent(text, "question", { type: "question", userRole: "admin", subject: "general", difficulty });
      if (res.success) {
        if (field === "question_text") setQuestionText(res.content);
        else setExplanation(res.content);
        toast.success("Enhanced with AI!");
      } else toast.error(res.error || "AI failed");
    } catch { toast.error("AI error"); }
    finally { setAiLoading(p => ({ ...p, [field]: false })); }
  };

  const validate = (): boolean => {
    if (!selectedExamId) { toast.error("Select an exam"); return false; }
    if (questionType === "matching") {
      if (!completedQuestions.length) { toast.error("Complete Column A (Step 1)"); return false; }
      if (!globalOptions.some(o => o.option_text.trim())) { toast.error("Add Column B options (Step 2)"); return false; }
      if (!completedQuestions.every(q => correctAnswers.has(q.id))) { toast.error("Assign correct answers for all items (Step 3)"); return false; }
      return true;
    }
    if (!questionText.trim()) { toast.error("Enter question text"); return false; }
    if (questionType === "multiple_choice" || questionType === "true_false") {
      if (options.filter(o => o.option_text.trim()).length < 2) { toast.error("Add at least 2 options"); return false; }
      if (!options.some(o => o.is_correct && o.option_text.trim())) { toast.error("Select the correct answer"); return false; }
    }
    if (questionType === "blank" && !options[0]?.option_text?.trim()) { toast.error("Enter the correct answer"); return false; }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    try {
      setSaving(true);
      const base: any = {
        question_type: questionType, exam_id: selectedExamId,
        topic_id: selectedTopicId || undefined, points, difficulty,
        explanation: explanation || undefined,
      };

      if (questionType === "matching") {
        const validOpts = globalOptions.filter(o => o.option_text.trim());
        for (const mq of completedQuestions) {
          const qd: any = {
            ...base, question_text: mq.question_text, question_type: "multiple_choice",
            explanation: mq.explanation || explanation || undefined,
            options: validOpts.map(o => ({ option_text: o.option_text, is_correct: correctAnswers.get(mq.id) === o.letter })),
          };
          if (mq.question_image) {
            qd.question_image = await new Promise<string>(resolve => {
              const r = new FileReader(); r.onload = () => resolve(r.result as string); r.readAsDataURL(mq.question_image as File);
            });
          }
          await questionApi.create(qd);
        }
      } else {
        const qd: any = { ...base, question_text: questionText };
        if (questionType === "multiple_choice" || questionType === "true_false") {
          qd.options = options.filter(o => o.option_text.trim()).map(o => ({ option_text: o.option_text, is_correct: o.is_correct }));
        } else if (questionType === "blank") {
          qd.answer = options[0]?.option_text || modelAnswer;
        } else if (questionType === "essay") {
          qd.answer = modelAnswer || undefined;
        }
        if (questionImage) {
          qd.question_image = await new Promise<string>(resolve => {
            const r = new FileReader(); r.onload = () => resolve(r.result as string); r.readAsDataURL(questionImage);
          });
        }
        await questionApi.create(qd);
      }
      toast.success(questionType === "matching" ? `${completedQuestions.length} matching questions created!` : "Question created!");
      router.push("/admin/questions");
    } catch (err: any) {
      toast.error(err.message || "Failed to create question");
    } finally { setSaving(false); }
  };

  const selectedDiff = DIFFICULTY_OPTIONS.find(d => d.value === difficulty);

  if (loading) return (
    <div className="flex h-[400px] items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="h-14 w-14 rounded-full border-4 border-purple-100 border-t-purple-600 animate-spin" />
        <p className="text-sm text-slate-500">Loading editor…</p>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.push("/admin/questions")} className="rounded-xl border border-slate-200">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center">
              <FileQuestion className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Create Question</h1>
              <p className="text-slate-500 text-sm">Add a new question to the question bank</p>
            </div>
          </div>
        </div>
        <Badge className={`${selectedDiff?.color} border font-medium px-3 py-1`}>
          <span className={`h-2 w-2 rounded-full ${selectedDiff?.dot} mr-2 inline-block`} />
          {selectedDiff?.label}
        </Badge>
      </div>

      {exams.length === 0 ? (
        <Card className="border-0 shadow-sm rounded-2xl">
          <CardContent className="py-16 text-center">
            <FileQuestion className="h-12 w-12 mx-auto text-slate-300 mb-3" />
            <h3 className="font-semibold text-slate-800 mb-2">No Exams Found</h3>
            <p className="text-slate-500 mb-4 text-sm">Create an exam first before adding questions.</p>
            <Button onClick={() => router.push("/admin/exams")} className="rounded-xl"><Plus className="mr-2 h-4 w-4" />Go to Exams</Button>
          </CardContent>
        </Card>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* LEFT */}
            <div className="lg:col-span-2 space-y-6">

              {/* Exam & Topic */}
              <Card className="border-0 shadow-sm rounded-2xl">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-800">
                    <Settings className="h-4 w-4 text-indigo-500" />Assign to Exam & Topic
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-slate-700">Exam <span className="text-red-500">*</span></Label>
                    <select className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" value={selectedExamId} onChange={e => setSelectedExamId(Number(e.target.value))} required>
                      <option value={0}>Select an exam</option>
                      {exams.map(e => <option key={e.id} value={e.id}>{e.exam_title}</option>)}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-slate-700">Topic <span className="text-slate-400 text-xs">(optional)</span></Label>
                    <select className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" value={selectedTopicId} onChange={e => setSelectedTopicId(Number(e.target.value))}>
                      <option value={0}>Select a topic</option>
                      {topics.map(t => <option key={t.id} value={t.id}>{t.name || t.topic_name}</option>)}
                    </select>
                  </div>
                </CardContent>
              </Card>

              {/* Question Type Picker */}
              <Card className="border-0 shadow-sm rounded-2xl">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-800">
                    <HelpCircle className="h-4 w-4 text-purple-500" />Question Type
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {QUESTION_TYPES.map(qt => (
                      <button key={qt.value} type="button" onClick={() => setQuestionType(qt.value as any)}
                        className={`flex flex-col items-center gap-1.5 rounded-xl border-2 p-3 text-xs font-medium transition-all ${questionType === qt.value ? "border-indigo-500 bg-indigo-50 text-indigo-700" : "border-slate-200 hover:border-slate-300 text-slate-600"}`}>
                        <span className="text-xl">{qt.icon}</span>
                        <span className="font-semibold">{qt.label}</span>
                        <span className="text-[10px] opacity-70 text-center leading-tight">{qt.desc}</span>
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* ── QUESTION TEXT (shown for non-matching) ── */}
              {questionType !== "matching" && (
                <Card className="border-0 shadow-sm rounded-2xl">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base font-semibold text-slate-800">Question Text</CardTitle>
                      <div className="flex items-center gap-2">
                        <Button type="button" variant="ghost" size="sm" onClick={() => setPreviewMode(!previewMode)} className="h-7 text-xs gap-1 text-slate-600 rounded-lg">
                          <Eye className="h-3.5 w-3.5" />{previewMode ? "Edit" : "Preview"}
                        </Button>
                        <Button type="button" variant="ghost" size="sm" onClick={() => handleEnhance("question_text")} disabled={aiLoading.question_text} className="h-7 text-xs gap-1.5 text-purple-600 hover:bg-purple-50 rounded-lg">
                          <Sparkles className={`h-3.5 w-3.5 ${aiLoading.question_text ? "animate-pulse" : ""}`} />
                          {aiLoading.question_text ? "Enhancing…" : "AI Assist"}
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {previewMode ? (
                      <div className="min-h-[100px] rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800 whitespace-pre-wrap">
                        {questionText || <span className="text-slate-400 italic">Nothing to preview…</span>}
                      </div>
                    ) : (
                      <Textarea placeholder={questionType === "blank" ? "Enter question with _______ for the blank. E.g: The capital of France is _______" : "Enter your question here…"}
                        value={questionText} onChange={e => setQuestionText(e.target.value)} rows={4} className="rounded-xl border-slate-200 resize-none" required />
                    )}

                    {/* Image upload */}
                    <div className="space-y-2">
                      <Label className="text-slate-700 text-sm">Image <span className="text-slate-400 text-xs">(optional)</span></Label>
                      <div className={`border-2 border-dashed rounded-xl p-4 transition-colors ${imagePreview ? "border-indigo-300 bg-indigo-50" : "border-slate-200 hover:border-indigo-300 bg-slate-50"}`}>
                        {imagePreview ? (
                          <div className="relative">
                            <img src={imagePreview} alt="Preview" className="max-h-40 mx-auto rounded-lg shadow" />
                            <Button type="button" variant="destructive" size="sm" className="absolute top-2 right-2 h-7 rounded-lg" onClick={() => { setQuestionImage(null); setImagePreview(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}>
                              <X className="h-3 w-3 mr-1" />Remove
                            </Button>
                          </div>
                        ) : (
                          <label htmlFor="img-upload" className="flex flex-col items-center gap-2 cursor-pointer">
                            <Upload className="h-6 w-6 text-slate-400" />
                            <span className="text-sm text-indigo-600 font-medium">Click to upload image</span>
                            <span className="text-xs text-slate-400">PNG, JPG up to 5MB</span>
                            <input ref={fileInputRef} id="img-upload" type="file" accept="image/*" className="sr-only" onChange={handleImageChange} />
                          </label>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* ── MULTIPLE CHOICE & TRUE/FALSE OPTIONS ── */}
              {(questionType === "multiple_choice" || questionType === "true_false") && (
                <Card className="border-0 shadow-sm rounded-2xl">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-800">
                        <CheckCircle2 className="h-4 w-4 text-emerald-500" />Answer Options
                      </CardTitle>
                      {questionType === "multiple_choice" && (
                        <Button type="button" variant="outline" size="sm" onClick={addOption} className="rounded-xl text-xs">
                          <Plus className="h-3.5 w-3.5 mr-1" />Add Option
                        </Button>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center gap-2 p-3 rounded-xl bg-blue-50 border border-blue-100">
                      <Info className="h-4 w-4 text-blue-500 shrink-0" />
                      <p className="text-xs text-blue-700">Click the circle to mark the correct answer.</p>
                    </div>
                    {options.map((opt, i) => (
                      <div key={opt.id} className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${opt.is_correct ? "border-emerald-200 bg-emerald-50" : "border-slate-100 hover:border-slate-200"}`}>
                        <button type="button" onClick={() => setCorrectOption(opt.id)} className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${opt.is_correct ? "bg-emerald-500 border-emerald-500" : "border-slate-300 hover:border-indigo-400"}`}>
                          {opt.is_correct && <div className="h-2.5 w-2.5 rounded-full bg-white" />}
                        </button>
                        <span className={`text-xs font-bold shrink-0 h-6 w-6 rounded-lg flex items-center justify-center ${opt.is_correct ? "bg-emerald-500 text-white" : "bg-slate-200 text-slate-600"}`}>
                          {String.fromCharCode(65 + i)}
                        </span>
                        <Input placeholder={`Option ${String.fromCharCode(65 + i)}`} value={opt.option_text}
                          onChange={e => setOptions(options.map(o => o.id === opt.id ? { ...o, option_text: e.target.value } : o))}
                          readOnly={questionType === "true_false"}
                          className={`flex-1 rounded-lg border-0 bg-transparent p-0 h-auto text-sm focus:ring-0 ${opt.is_correct ? "text-emerald-800 font-medium" : "text-slate-700"} ${questionType === "true_false" ? "pointer-events-none" : ""}`} />
                        {questionType !== "true_false" && (
                          <Button type="button" variant="ghost" size="icon" onClick={() => removeOption(opt.id)} disabled={options.length <= 2} className="h-7 w-7 rounded-lg hover:bg-red-50 hover:text-red-500">
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* ── FILL IN THE BLANK ── */}
              {questionType === "blank" && (
                <Card className="border-0 shadow-sm rounded-2xl">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-800">
                      <CheckCircle2 className="h-4 w-4 text-blue-500" />Correct Answer
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200">
                      <Info className="h-4 w-4 text-amber-600 shrink-0" />
                      <p className="text-xs text-amber-800">Use <strong>_______</strong> in your question text to mark the blank. E.g. "The capital of France is _______"</p>
                    </div>
                    <div className={`flex items-center gap-3 p-3 rounded-xl border-2 border-blue-200 bg-blue-50`}>
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-500">
                        <div className="h-2.5 w-2.5 rounded-full bg-white" />
                      </div>
                      <Input placeholder="Enter the correct answer for the blank…"
                        value={options[0]?.option_text || ""}
                        onChange={e => setOptions([{ ...options[0], option_text: e.target.value, is_correct: true }])}
                        className="flex-1 border-0 bg-transparent p-0 h-auto text-sm focus:ring-0 text-blue-800 font-medium" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                        <p className="font-medium mb-1">✅ Good question:</p>
                        <p className="italic">"The ___ of France is Paris"</p>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                        <p className="font-medium mb-1">✅ Good answer:</p>
                        <p className="italic">"capital"</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* ── ESSAY ── */}
              {questionType === "essay" && (
                <Card className="border-0 shadow-sm rounded-2xl">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-800">
                      <BookOpen className="h-4 w-4 text-indigo-500" />Model Answer <span className="text-slate-400 text-xs font-normal">(optional)</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center gap-2 p-3 rounded-xl bg-purple-50 border border-purple-100">
                      <Info className="h-4 w-4 text-purple-500 shrink-0" />
                      <p className="text-xs text-purple-700">Provide a model answer or marking rubric for graders. Students write free-form responses.</p>
                    </div>
                    <Textarea placeholder="Enter model answer or marking rubric for this essay question…"
                      value={modelAnswer} onChange={e => setModelAnswer(e.target.value)} rows={5}
                      className="rounded-xl border-slate-200 resize-none" />
                  </CardContent>
                </Card>
              )}

              {/* ── MATCHING (3-STEP WIZARD — exact copy of teacher dashboard) ── */}
              {questionType === "matching" && (
                <Card className="border-blue-100 shadow-sm">
                  <CardHeader className="pb-3 border-b border-blue-50 bg-blue-50/30">
                    <CardTitle className="flex items-center gap-2 text-blue-800 text-base">
                      <HelpCircle className="h-5 w-5 text-blue-600" />
                      Matching Questions *
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <Label className="text-sm font-semibold flex items-center gap-2">1. Matching Questions *</Label>
                      {matchingStep === "questions" && (
                        <Button type="button" variant="outline" size="sm" onClick={addMatchingQuestion} className="h-8 text-xs bg-white hover:bg-slate-50">
                          <Plus className="h-3 w-3 mr-1" /> Add Question
                        </Button>
                      )}
                    </div>

                    {/* Step Indicator */}
                    <div className="flex items-center gap-2 mb-4">
                      <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium ${
                        matchingStep === "questions" ? "bg-purple-100 text-purple-700 border-purple-200" : "bg-green-100 text-green-700 border-green-200"
                      }`}>
                        <div className={`w-4 h-4 rounded-full flex items-center justify-center ${matchingStep === "questions" ? "bg-purple-500" : "bg-green-500"} text-white text-[10px]`}>
                          {matchingStep === "questions" ? "1" : "✓"}
                        </div>
                        Step 1: Column A (Questions)
                      </div>
                      <div className="w-8 h-0.5 bg-slate-300" />
                      <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium ${
                        matchingStep === "options" ? "bg-purple-100 text-purple-700 border-purple-200"
                          : matchingStep === "answers" ? "bg-green-100 text-green-700 border-green-200"
                          : "bg-slate-100 text-slate-500 border-slate-200"
                      }`}>
                        <div className={`w-4 h-4 rounded-full flex items-center justify-center text-white text-[10px] ${
                          matchingStep === "options" ? "bg-purple-500" : matchingStep === "answers" ? "bg-green-500" : "bg-slate-300"
                        }`}>
                          {matchingStep === "options" ? "2" : matchingStep === "answers" ? "✓" : "2"}
                        </div>
                        Step 2: Column B (Options)
                      </div>
                      <div className="w-8 h-0.5 bg-slate-300" />
                      <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium ${
                        matchingStep === "answers" ? "bg-purple-100 text-purple-700 border-purple-200" : "bg-slate-100 text-slate-500 border-slate-200"
                      }`}>
                        <div className={`w-4 h-4 rounded-full flex items-center justify-center text-white text-[10px] ${
                          matchingStep === "answers" ? "bg-purple-500" : "bg-slate-300"
                        }`}>3</div>
                        Step 3: Correct Answers
                      </div>
                    </div>

                    {/* STEP 1: Column A */}
                    {matchingStep === "questions" && (
                      <>
                        <p className="text-xs text-slate-500 mb-2">
                          Enter all your questions in Column A first. Each question will become a separate multiple-choice question.
                        </p>
                        <div className="space-y-4">
                          {matchingQuestions.map((question, qIndex) => (
                            <div key={question.id} className="p-4 bg-purple-50/30 rounded-lg border border-purple-200">
                              <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-2">
                                  <div className="w-6 h-6 rounded-full bg-purple-500 text-white flex items-center justify-center text-xs font-medium">{qIndex + 1}</div>
                                  <h4 className="text-sm font-medium text-purple-700">Column A - Item {qIndex + 1}</h4>
                                </div>
                                {matchingQuestions.length > 1 && (
                                  <Button type="button" variant="ghost" size="sm" onClick={() => removeMatchingQuestion(question.id)} className="text-red-500 hover:text-red-700 h-6 w-6 p-0">
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                )}
                              </div>
                              <div className="space-y-3">
                                <Label className="text-xs font-medium text-purple-600 mb-1 block">Column A - Item {qIndex + 1}</Label>
                                <Input
                                  placeholder={`Enter Column A item ${qIndex + 1}...`}
                                  value={question.question_text}
                                  onChange={(e) => setMatchingQuestions(prev => prev.map(q => q.id === question.id ? { ...q, question_text: e.target.value } : q))}
                                  className="border-purple-200 bg-purple-50/30"
                                />
                                {/* Image Upload */}
                                <div className="space-y-2">
                                  <Label className="text-xs font-medium text-purple-600">Optional Image</Label>
                                  <div className="flex items-center gap-2">
                                    <input type="file" accept="image/*" onChange={(e) => handleMatchingImageChange(question.id, e)} className="hidden" id={`matching-image-${question.id}`} />
                                    <Button type="button" variant="outline" size="sm" onClick={() => document.getElementById(`matching-image-${question.id}`)?.click()} className="h-8 text-xs border-purple-200 text-purple-700 hover:bg-purple-50">
                                      <ImageIcon className="h-3 w-3 mr-1" />{question.image_preview ? "Change Image" : "Add Image"}
                                    </Button>
                                    {question.image_preview && (
                                      <Button type="button" variant="ghost" size="sm"
                                        onClick={() => setMatchingQuestions(prev => prev.map(q => q.id === question.id ? { ...q, question_image: null, image_preview: null } : q))}
                                        className="h-8 text-xs text-red-500 hover:text-red-700">
                                        <Trash2 className="h-3 w-3" />
                                      </Button>
                                    )}
                                  </div>
                                  {question.image_preview && (
                                    <div className="mt-2"><img src={question.image_preview} alt={`Column A item ${qIndex + 1}`} className="h-20 w-20 object-cover rounded-lg border border-purple-200" /></div>
                                  )}
                                  {/* Topic */}
                                  <div className="space-y-2">
                                    <Label className="text-xs font-medium text-purple-600">Optional Topic</Label>
                                    <Input
                                      placeholder={`Enter topic for item ${qIndex + 1}...`}
                                      value={question.topic_name || ""}
                                      onChange={(e) => setMatchingQuestions(prev => prev.map(q => q.id === question.id ? { ...q, topic_name: e.target.value } : q))}
                                      className="border-purple-200 bg-purple-50/30 text-sm"
                                    />
                                  </div>
                                  {/* Explanation */}
                                  <div className="space-y-2">
                                    <Label className="text-xs font-medium text-purple-600">Optional Explanation</Label>
                                    <Textarea
                                      placeholder={`Enter explanation for item ${qIndex + 1}...`}
                                      value={question.explanation || ""}
                                      onChange={(e) => setMatchingQuestions(prev => prev.map(q => q.id === question.id ? { ...q, explanation: e.target.value } : q))}
                                      rows={2}
                                      className="border-purple-200 bg-purple-50/30 text-sm resize-none"
                                    />
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                        <div className="flex justify-center mt-6">
                          <Button type="button" onClick={moveToOptionsStep} className="bg-purple-600 hover:bg-purple-700"
                            disabled={matchingQuestions.filter(q => q.question_text.trim()).length === 0}>
                            Continue to Column B (Options) →
                          </Button>
                        </div>
                      </>
                    )}

                    {/* STEP 2: Column B */}
                    {matchingStep === "options" && (
                      <>
                        <p className="text-xs text-slate-500 mb-2">
                          Add all possible options that will be available for all questions. These options will be used for every question.
                        </p>
                        <div className="space-y-4">
                          <div className="p-4 bg-blue-50/30 rounded-lg border border-blue-200">
                            <div className="flex items-center justify-between mb-3">
                              <h4 className="text-sm font-medium text-blue-700">Global Options Pool</h4>
                              <Button type="button" variant="outline" size="sm" onClick={addGlobalOption} className="h-6 text-xs bg-white hover:bg-slate-50">
                                <Plus className="h-2 w-2 mr-1" /> Add Option
                              </Button>
                            </div>
                            <div className="space-y-2">
                              {globalOptions.map((option, oIndex) => (
                                <div key={option.id} className="flex items-center gap-2">
                                  <div className="w-6 h-6 rounded-full bg-blue-500 text-white flex items-center justify-center text-xs font-medium">
                                    {String.fromCharCode(65 + oIndex)}
                                  </div>
                                  <div className="flex-1">
                                    <Label className="text-xs font-medium text-blue-600 mb-1 block">Column B - Option {String.fromCharCode(65 + oIndex)}</Label>
                                    <Input
                                      placeholder={`Enter Column B option ${String.fromCharCode(65 + oIndex)}...`}
                                      value={option.option_text}
                                      onChange={(e) => setGlobalOptions(prev => prev.map(o => o.id === option.id ? { ...o, option_text: e.target.value } : o))}
                                      className="border-blue-200 bg-blue-50/30"
                                    />
                                  </div>
                                  {globalOptions.length > 1 && (
                                    <Button type="button" variant="ghost" size="sm" onClick={() => removeGlobalOption(option.id)} className="text-red-500 hover:text-red-700 h-6 w-6 p-0">
                                      <Trash2 className="h-3 w-3" />
                                    </Button>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                            <p className="text-xs text-amber-800">
                              <strong>Note:</strong> These options will be available for ALL questions. In the next step, you'll assign the correct answer for each question.
                            </p>
                          </div>
                        </div>
                        <div className="flex justify-between mt-6">
                          <Button type="button" variant="outline" onClick={() => setMatchingStep("questions")} className="border-purple-200 text-purple-700 hover:bg-purple-50">
                            ← Back to Column A
                          </Button>
                          <Button type="button" onClick={moveToAnswersStep} className="bg-blue-600 hover:bg-blue-700"
                            disabled={globalOptions.filter(o => o.option_text.trim()).length === 0}>
                            Continue to Correct Answers →
                          </Button>
                        </div>
                      </>
                    )}

                    {/* STEP 3: Assign answers */}
                    {matchingStep === "answers" && (
                      <>
                        <p className="text-xs text-slate-500 mb-2">Match each Column A item with the correct answer from Column B.</p>
                        <div className="space-y-6">
                          {completedQuestions.map((question, qIndex) => (
                            <div key={question.id} className="p-4 bg-green-50/30 rounded-lg border border-green-200">
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {/* Column A display */}
                                <div className="space-y-3">
                                  <div className="flex items-center gap-2">
                                    <div className="w-6 h-6 rounded-full bg-purple-500 text-white flex items-center justify-center text-xs font-medium">{qIndex + 1}</div>
                                    <h4 className="text-sm font-medium text-purple-700">Column A</h4>
                                  </div>
                                  <div className="p-3 bg-purple-50 rounded-lg border border-purple-200">
                                    <div className="space-y-2">
                                      <div className="text-sm font-medium text-purple-800">{qIndex + 1}. {question.question_text}</div>
                                      {question.image_preview && (
                                        <div className="mt-2"><img src={question.image_preview} alt={`Column A item ${qIndex + 1}`} className="h-16 w-16 object-cover rounded border border-purple-200" /></div>
                                      )}
                                      {question.explanation && (
                                        <div className="mt-2 p-2 bg-purple-100 rounded border border-purple-200">
                                          <div className="text-xs text-purple-700"><strong>Explanation:</strong> {question.explanation}</div>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                {/* Column B radio selection */}
                                <div className="space-y-3">
                                  <div className="flex items-center gap-2">
                                    <div className="w-6 h-6 rounded-full bg-blue-500 text-white flex items-center justify-center text-xs font-medium">B</div>
                                    <h4 className="text-sm font-medium text-blue-700">Column B</h4>
                                  </div>
                                  <div className="space-y-2">
                                    {globalOptions.map((option) => (
                                      <button
                                        key={option.id}
                                        type="button"
                                        onClick={() => { const m = new Map(correctAnswers); m.set(question.id, option.letter); setCorrectAnswers(m); }}
                                        className={`flex items-center gap-3 p-2 rounded-lg border-2 transition-colors text-left w-full ${
                                          correctAnswers.get(question.id) === option.letter
                                            ? "bg-emerald-50 border-emerald-500"
                                            : "bg-white border-slate-200 hover:border-blue-300"
                                        }`}
                                      >
                                        <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                                          correctAnswers.get(question.id) === option.letter ? "bg-emerald-500 border-emerald-500" : "border-slate-300"
                                        }`}>
                                          {correctAnswers.get(question.id) === option.letter && <div className="w-2 h-2 rounded-full bg-white" />}
                                        </div>
                                        <div className="flex-1">
                                          <div className="font-medium text-sm">{option.letter}. {option.option_text || `Option ${option.letter}`}</div>
                                          {correctAnswers.get(question.id) === option.letter && (
                                            <div className="text-xs text-emerald-600 font-medium">Correct Answer</div>
                                          )}
                                        </div>
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                        <div className="flex justify-between mt-6">
                          <Button type="button" variant="outline" onClick={() => setMatchingStep("options")} className="border-blue-200 text-blue-700 hover:bg-blue-50">
                            ← Back to Column B
                          </Button>
                        </div>
                      </>
                    )}

                    {/* Sequential workflow note */}
                    <div className="mt-3 p-3 bg-purple-50 border border-purple-200 rounded-lg">
                      <p className="text-xs text-purple-800">
                        <strong>Sequential Workflow:</strong>{" "}
                        {matchingStep === "questions"
                          ? " First, enter all your questions in Column A. Each question will become a separate multiple-choice question."
                          : matchingStep === "options"
                          ? " Now add all possible options that will be available for every question."
                          : " Finally, assign the correct answer for each question from the global options pool."}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Additional Settings */}
              {questionType !== "matching" && (
                <Card className="border-0 shadow-sm rounded-2xl">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-800">
                      <BookOpen className="h-4 w-4 text-amber-500" />Additional Settings
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    {/* Difficulty */}
                    <div className="space-y-2">
                      <Label className="text-slate-700">Difficulty Level</Label>
                      <div className="grid grid-cols-3 gap-3">
                        {DIFFICULTY_OPTIONS.map(d => (
                          <button key={d.value} type="button" onClick={() => setDifficulty(d.value as any)}
                            className={`flex items-center justify-center gap-2 rounded-xl border-2 py-2.5 text-sm font-medium transition-all ${difficulty === d.value ? `${d.color} border-current` : "border-slate-200 text-slate-500 hover:border-slate-300"}`}>
                            <span className={`h-2 w-2 rounded-full ${d.dot}`} />{d.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    {/* Points */}
                    <div className="space-y-2">
                      <Label className="text-slate-700">Points</Label>
                      <div className="flex items-center gap-3">
                        <Button type="button" variant="outline" size="icon" className="h-10 w-10 rounded-xl" onClick={() => setPoints(Math.max(1, points - 1))}>−</Button>
                        <Input type="number" min={1} max={100} value={points} onChange={e => setPoints(Number(e.target.value))} className="rounded-xl text-center w-24 font-semibold" />
                        <Button type="button" variant="outline" size="icon" className="h-10 w-10 rounded-xl" onClick={() => setPoints(Math.min(100, points + 1))}>+</Button>
                        <span className="text-sm text-slate-500">point{points !== 1 ? "s" : ""}</span>
                      </div>
                    </div>
                    {/* Explanation */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-slate-700">Explanation <span className="text-slate-400 text-xs">(optional)</span></Label>
                        <Button type="button" variant="ghost" size="sm" onClick={() => handleEnhance("explanation")} disabled={aiLoading.explanation} className="h-7 text-xs gap-1.5 text-purple-600 hover:bg-purple-50 rounded-lg">
                          <Sparkles className={`h-3.5 w-3.5 ${aiLoading.explanation ? "animate-pulse" : ""}`} />
                          {aiLoading.explanation ? "Enhancing…" : "AI Assist"}
                        </Button>
                      </div>
                      <Textarea placeholder="Explain why this is the correct answer…" value={explanation} onChange={e => setExplanation(e.target.value)} rows={3} className="rounded-xl border-slate-200 resize-none" />
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* RIGHT SIDEBAR */}
            <div className="space-y-6">
              {/* Summary */}
              <Card className="border-0 shadow-sm rounded-2xl sticky top-6">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-semibold text-slate-800">Summary</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  {[
                    ["Exam", exams.find(e => e.id === selectedExamId)?.exam_title, "Not selected"],
                    ["Topic", topics.find(t => t.id === selectedTopicId)?.name || topics.find(t => t.id === selectedTopicId)?.topic_name, "None"],
                    ["Type", QUESTION_TYPES.find(t => t.value === questionType)?.label, "—"],
                  ].map(([k, v, fb]) => (
                    <div key={k as string} className="flex items-start justify-between gap-2">
                      <span className="text-slate-500 shrink-0">{k}</span>
                      <span className={`font-medium text-right text-sm ${v ? "text-slate-900" : "text-slate-400 italic"}`}>{(v || fb) as string}</span>
                    </div>
                  ))}
                  <div className="border-t border-slate-100 pt-2 flex items-start justify-between gap-2">
                    <span className="text-slate-500">Difficulty</span>
                    <Badge className={`${selectedDiff?.color} border text-xs`}>{selectedDiff?.label}</Badge>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-slate-500">Points</span>
                    <span className="font-bold text-indigo-600">{points}</span>
                  </div>
                  {(questionType === "multiple_choice" || questionType === "true_false") && (
                    <>
                      <div className="border-t border-slate-100 pt-2 flex items-start justify-between gap-2">
                        <span className="text-slate-500">Options</span>
                        <span className="font-medium">{options.filter(o => o.option_text.trim()).length} filled</span>
                      </div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-slate-500">Correct</span>
                        {options.some(o => o.is_correct && o.option_text.trim())
                          ? <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 border text-xs">Set ✓</Badge>
                          : <Badge className="bg-red-50 text-red-600 border-red-200 border text-xs">Not set</Badge>}
                      </div>
                    </>
                  )}
                  {questionType === "matching" && (
                    <>
                      <div className="border-t border-slate-100 pt-2 flex items-start justify-between gap-2">
                        <span className="text-slate-500">Step</span>
                        <Badge className="bg-indigo-100 text-indigo-700 border-indigo-200 border text-xs capitalize">{matchingStep}</Badge>
                      </div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-slate-500">Items A</span>
                        <span className="font-medium">{matchingQuestions.filter(q => q.question_text.trim()).length}</span>
                      </div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-slate-500">Assigned</span>
                        <span className="font-medium">{correctAnswers.size} / {completedQuestions.length}</span>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>

              {/* Actions */}
              <Card className="border-0 shadow-sm rounded-2xl">
                <CardContent className="p-4 space-y-3">
                  <Button type="submit" className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 rounded-xl font-semibold shadow-md gap-2" disabled={saving || !selectedExamId}>
                    {saving ? <><Loader2 className="h-4 w-4 animate-spin" />Creating…</> : <><Save className="h-4 w-4" />Create Question</>}
                  </Button>
                  <Button type="button" variant="outline" className="w-full rounded-xl" onClick={() => router.push("/admin/questions")} disabled={saving}>Cancel</Button>
                </CardContent>
              </Card>

              {/* Tips */}
              <Card className="border-0 shadow-sm rounded-2xl bg-gradient-to-br from-indigo-50 to-purple-50">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold text-indigo-900 flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-indigo-600" />Tips
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs text-indigo-800">
                  <div className="flex items-start gap-2"><Award className="h-3.5 w-3.5 text-indigo-500 mt-0.5 shrink-0" /><p>Use <strong>AI Assist</strong> to improve question clarity.</p></div>
                  <div className="flex items-start gap-2"><Tag className="h-3.5 w-3.5 text-indigo-500 mt-0.5 shrink-0" /><p>Tag correct difficulty so students can filter questions effectively.</p></div>
                  <div className="flex items-start gap-2"><AlertCircle className="h-3.5 w-3.5 text-indigo-500 mt-0.5 shrink-0" /><p>Questions start as <strong>pending</strong> — approve from the list.</p></div>
                </CardContent>
              </Card>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
