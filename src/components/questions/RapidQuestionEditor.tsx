"use client";

import React, { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { questionApi, examApi, teacherApi, type Exam } from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Save, Plus, Image as ImageIcon, FileText, Settings,
  CheckCircle2, ArrowLeft, Loader2, X, HelpCircle, AlignLeft, ListChecks, Eye,
  SquareStack
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface RapidQuestionEditorProps {
  examId?: number | null;
  questionId?: number | null;
  inModal?: boolean;
  onSuccess?: () => void;
  onCancel?: () => void;
}

interface Answer {
  id: number;
  text: string;
  isCorrect: boolean;
}

type QuestionType = "multiple_choice" | "true_false" | "essay" | "matching" | "blank";

const QUESTION_TYPES: { value: QuestionType; label: string; icon: React.ElementType }[] = [
  { value: "multiple_choice", label: "Multiple Choice", icon: ListChecks },
  { value: "true_false", label: "True / False", icon: CheckCircle2 },
  { value: "essay", label: "Essay", icon: AlignLeft },
  { value: "matching", label: "Matching", icon: SquareStack },
  { value: "blank", label: "Fill in Blank", icon: HelpCircle },
];

// Header Component
const HeaderBar = ({ exam, onBack, onPreview }: { exam: Exam | null; onBack: () => void; onPreview?: () => void }) => {
  if (!exam) {
    return (
      <div className="sticky top-0 z-30 bg-gradient-to-r from-[#594fb6] to-[#7c6fd6] text-white px-4 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={onBack} className="h-9 w-9 rounded-lg bg-white/10 hover:bg-white/20 text-white">
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-lg font-bold">Create Question</h1>
              <p className="text-xs text-white/70">Standalone Question Mode</p>
            </div>
          </div>
          {onPreview && (
            <Button variant="ghost" size="sm" onClick={onPreview} className="bg-white/10 hover:bg-white/20 text-white">
              <Eye className="h-4 w-4 mr-2" />
              Preview
            </Button>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="sticky top-0 z-30 bg-gradient-to-r from-[#594fb6] to-[#7c6fd6] text-white px-4 py-4">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <Button variant="ghost" size="icon" onClick={onBack} className="h-9 w-9 rounded-lg bg-white/10 hover:bg-white/20 text-white flex-shrink-0">
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="min-w-0">
              <h1 className="text-lg font-bold truncate">{exam.exam_title}</h1>
              <div className="flex items-center gap-2 text-xs text-white/70 flex-wrap">
                <span className="bg-white/20 px-2 py-0.5 rounded">{exam.category?.name || "General"}</span>
                <span className="hidden sm:inline">•</span>
                <span className="hidden sm:inline">{exam.total_time} min</span>
                <span className="hidden sm:inline">•</span>
                <Badge variant="outline" className="text-[10px] border-white/30 text-white bg-white/10">
                  {exam.is_active ? "Active" : "Draft"}
                </Badge>
              </div>
            </div>
          </div>
          {onPreview && (
            <Button variant="ghost" size="sm" onClick={onPreview} className="hidden sm:flex bg-white/10 hover:bg-white/20 text-white flex-shrink-0">
              <Eye className="h-4 w-4 mr-2" />
              Preview
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

// Answer List Component
const AnswerList = ({
  answers,
  onAnswerChange,
  onCorrectChange,
  onAddAnswer,
  onRemoveAnswer,
}: {
  answers: Answer[];
  onAnswerChange: (id: number, text: string) => void;
  onCorrectChange: (id: number) => void;
  onAddAnswer: () => void;
  onRemoveAnswer: (id: number) => void;
}) => {
  const letters = ["A", "B", "C", "D", "E", "F"];
  return (
    <div className="space-y-3">
      {answers.map((answer, index) => (
        <div
          key={answer.id}
          className={cn(
            "flex items-center gap-3 p-3 rounded-xl border transition-all",
            answer.isCorrect ? "border-green-300 bg-green-50/50" : "border-slate-200 bg-white"
          )}
        >
          <button
            type="button"
            onClick={() => onCorrectChange(answer.id)}
            className={cn(
              "flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center font-semibold text-sm",
              answer.isCorrect ? "bg-green-500 text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200"
            )}
          >
            {answer.isCorrect ? <CheckCircle2 className="h-4 w-4" /> : letters[index]}
          </button>
          <Input
            value={answer.text}
            onChange={(e) => onAnswerChange(answer.id, e.target.value)}
            placeholder={`Option ${letters[index]}...`}
            className="flex-1 border-0 bg-transparent focus-visible:ring-0 px-0"
          />
          {answers.length > 2 && (
            <Button type="button" variant="ghost" size="icon" onClick={() => onRemoveAnswer(answer.id)}
              className="h-7 w-7 rounded-lg text-slate-400 hover:text-red-500">
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      ))}
      {answers.length < 6 && (
        <Button type="button" variant="outline" onClick={onAddAnswer}
          className="w-full h-10 rounded-xl border-dashed border-slate-300 hover:border-[#594fb6] text-sm">
          <Plus className="h-4 w-4 mr-2" />
          Add Option {letters[answers.length]}
        </Button>
      )}
    </div>
  );
};

// Main Component
export default function RapidQuestionEditor({
  examId, questionId, inModal, onSuccess, onCancel
}: RapidQuestionEditorProps) {
  const router = useRouter();
  const { user } = useAuthStore();
  const isEditMode = !!questionId;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [exam, setExam] = useState<Exam | null>(null);

  // Progressive disclosure
  const [showPassage, setShowPassage] = useState(false);
  const [showImage, setShowImage] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Form data
  const [questionText, setQuestionText] = useState("");
  const [passageText, setPassageText] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [explanation, setExplanation] = useState("");
  const [answers, setAnswers] = useState<Answer[]>([
    { id: 1, text: "", isCorrect: false },
    { id: 2, text: "", isCorrect: false },
    { id: 3, text: "", isCorrect: false },
    { id: 4, text: "", isCorrect: false },
  ]);

  // Question type
  const [questionType, setQuestionType] = useState<QuestionType>("multiple_choice");
  const [showPreview, setShowPreview] = useState(false);

  // Matching questions state (Column A items with optional images)
  const [matchingQuestions, setMatchingQuestions] = useState<Array<{
    id: number;
    text: string;
    image?: string | null;
  }>>([
    { id: 1, text: "" },
    { id: 2, text: "" },
  ]);

  // Column B options (global pool for matching)
  const [matchingOptions, setMatchingOptions] = useState<Array<{
    id: number;
    text: string;
  }>>([
    { id: 1, text: "" },
    { id: 2, text: "" },
    { id: 3, text: "" },
    { id: 4, text: "" },
  ]);

  // Correct answers mapping: questionId -> option letter
  const [correctAnswers, setCorrectAnswers] = useState<Map<number, string>>(new Map());

  // Advanced settings
  const [points, setPoints] = useState(1);
  const [topic, setTopic] = useState("");

  const questionRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Init
  useEffect(() => {
    if (examId) fetchExam();
    else setLoading(false);
  }, [examId]);

  useEffect(() => {
    if (!loading && questionRef.current) questionRef.current.focus();
  }, [loading]);

  const fetchExam = async () => {
    try {
      const data = await examApi.getById(examId!);
      setExam(data);
    } catch { toast.error("Failed to load exam"); }
    finally { setLoading(false); }
  };

  // Handle switching question types
  useEffect(() => {
    if (questionType === "true_false") {
      setAnswers([
        { id: 1, text: "True", isCorrect: false },
        { id: 2, text: "False", isCorrect: false },
      ]);
    } else if (questionType === "blank") {
      setAnswers([{ id: 1, text: "", isCorrect: true }]);
    } else if (questionType === "multiple_choice" && answers.length === 2 && answers[0].text === "True") {
      setAnswers([
        { id: 1, text: "", isCorrect: false },
        { id: 2, text: "", isCorrect: false },
        { id: 3, text: "", isCorrect: false },
        { id: 4, text: "", isCorrect: false },
      ]);
    }
  }, [questionType]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        handleSave(true);
      }
      if (!e.ctrlKey && !e.metaKey && !e.altKey && (questionType === "multiple_choice" || questionType === "true_false")) {
        const keyNum = parseInt(e.key);
        if (keyNum >= 1 && keyNum <= answers.length) {
          e.preventDefault();
          setAnswers(prev => prev.map((a, i) => ({ ...a, isCorrect: i === keyNum - 1 })));
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [answers, questionType]);

  const handleAnswerChange = (id: number, text: string) => {
    setAnswers(prev => prev.map(a => a.id === id ? { ...a, text } : a));
  };

  const handleCorrectChange = (id: number) => {
    setAnswers(prev => prev.map(a => ({ ...a, isCorrect: a.id === id })));
  };

  const handleAddAnswer = () => {
    const newId = Math.max(...answers.map(a => a.id), 0) + 1;
    setAnswers(prev => [...prev, { id: newId, text: "", isCorrect: false }]);
  };

  const handleRemoveAnswer = (id: number) => {
    setAnswers(prev => prev.filter(a => a.id !== id));
  };

  // Matching question handlers
  const addMatchingQuestion = () => {
    const newId = Math.max(...matchingQuestions.map(q => q.id), 0) + 1;
    setMatchingQuestions(prev => [...prev, { id: newId, text: "" }]);
  };

  const removeMatchingQuestion = (id: number) => {
    if (matchingQuestions.length <= 2) {
      toast.error("At least 2 items required for matching");
      return;
    }
    setMatchingQuestions(prev => prev.filter(q => q.id !== id));
    // Remove correct answer mapping
    const newCorrectAnswers = new Map(correctAnswers);
    newCorrectAnswers.delete(id);
    setCorrectAnswers(newCorrectAnswers);
  };

  const updateMatchingQuestion = (id: number, text: string) => {
    setMatchingQuestions(prev => prev.map(q => q.id === id ? { ...q, text } : q));
  };

  const handleMatchingImageChange = (questionId: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("Please select an image"); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error("Image must be < 5MB"); return; }
    const reader = new FileReader();
    reader.onloadend = () => {
      setMatchingQuestions(prev => prev.map(q => 
        q.id === questionId ? { ...q, image: reader.result as string } : q
      ));
    };
    reader.readAsDataURL(file);
  };

  const removeMatchingImage = (questionId: number) => {
    setMatchingQuestions(prev => prev.map(q => 
      q.id === questionId ? { ...q, image: null } : q
    ));
  };

  const addMatchingOption = () => {
    const newId = Math.max(...matchingOptions.map(o => o.id), 0) + 1;
    setMatchingOptions(prev => [...prev, { id: newId, text: "" }]);
  };

  const removeMatchingOption = (id: number) => {
    if (matchingOptions.length <= 2) {
      toast.error("At least 2 options required");
      return;
    }
    setMatchingOptions(prev => prev.filter(o => o.id !== id));
    // Remove any correct answers that point to this option
    const letter = String.fromCharCode(65 + matchingOptions.findIndex(o => o.id === id));
    const newCorrectAnswers = new Map(correctAnswers);
    newCorrectAnswers.forEach((ans, qId) => {
      if (ans === letter) newCorrectAnswers.delete(qId);
    });
    setCorrectAnswers(newCorrectAnswers);
  };

  const updateMatchingOption = (id: number, text: string) => {
    setMatchingOptions(prev => prev.map(o => o.id === id ? { ...o, text } : o));
  };

  const setCorrectAnswer = (questionId: number, letter: string) => {
    setCorrectAnswers(prev => {
      const newMap = new Map(prev);
      if (newMap.get(questionId) === letter) {
        newMap.delete(questionId); // Toggle off
      } else {
        newMap.set(questionId, letter);
      }
      return newMap;
    });
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("Please select an image"); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error("Image must be < 5MB"); return; }
    const reader = new FileReader();
    reader.onloadend = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const validate = (): boolean => {
    if (!questionText.trim()) { toast.error("Enter a question"); questionRef.current?.focus(); return false; }
    
    if (questionType === "essay") {
      return true;
    }
    
    if (questionType === "blank") {
      if (!answers[0]?.text.trim()) { toast.error("Enter the correct answer"); return false; }
      return true;
    }

    if (questionType === "matching") {
      const validQuestions = matchingQuestions.filter(q => q.text.trim()).length;
      const validOptions = matchingOptions.filter(o => o.text.trim()).length;
      if (validQuestions < 2) { toast.error("Enter at least 2 Column A items"); return false; }
      if (validOptions < 2) { toast.error("Enter at least 2 Column B options"); return false; }
      if (correctAnswers.size < validQuestions) { toast.error("Assign correct answers for all items"); return false; }
      return true;
    }
    
    if (answers.filter(a => a.text.trim()).length < 2) { toast.error("Enter at least 2 options"); return false; }
    if (!answers.some(a => a.isCorrect && a.text.trim())) { toast.error("Mark a correct answer (press 1-4)"); return false; }
    return true;
  };

  const handleSave = async (addAnother = false) => {
    if (!validate()) return;
    try {
      setSaving(true);
      setAutoSaveStatus("saving");
      let payload: any = {
        question_text: questionText,
        question_type: questionType,
        exam_id: examId || undefined,
        points,
        explanation: explanation || undefined,
        topic_name: topic || undefined,
        passage_text: showPassage ? passageText : undefined,
        question_image: imagePreview || undefined,
      };

      if (questionType === "matching") {
        // Build matching pairs from correct answers
        const matchingPairs = matchingQuestions
          .filter(q => q.text.trim())
          .map(q => {
            const letter = correctAnswers.get(q.id);
            const optionIndex = letter ? letter.charCodeAt(0) - 65 : -1;
            const option = matchingOptions[optionIndex];
            return {
              column_a: q.text,
              column_b: option?.text || "",
              question_image: q.image || undefined,
            };
          });
        payload.matching_pairs = matchingPairs;
        payload.options = [];
      } else if (questionType === "essay") {
        payload.options = [];
      } else {
        payload.options = answers.filter(a => a.text.trim()).map((a, idx) => ({
          id: a.id,
          question_id: 0,
          option_text: a.text,
          is_correct: a.isCorrect,
          order: idx
        }));
      }

      const userRole = (user?.role as any)?.slug || user?.role || "";
      const isAdmin = userRole === "admin" || userRole === "encoder";

      if (isEditMode && questionId) {
        await questionApi.update(questionId, payload);
      } else if (isAdmin) {
        await questionApi.create(payload);
      } else {
        await teacherApi.addQuestionsToExam(examId!, { questions: [payload] });
      }

      setAutoSaveStatus("saved");
      toast.success(addAnother ? "Saved! Next question..." : "Question saved!");

      if (addAnother) {
        resetForm();
      } else {
        onSuccess?.();
        if (!inModal && examId) {
          const baseUrl = isAdmin ? "/admin" : "/teacher";
          router.push(`${baseUrl}/exams/${examId}/questions`);
        }
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to save");
      setAutoSaveStatus("idle");
    } finally {
      setSaving(false);
      setTimeout(() => setAutoSaveStatus("idle"), 2000);
    }
  };

  const resetForm = () => {
    setQuestionText("");
    if (questionType === "true_false") {
      setAnswers([
        { id: 1, text: "True", isCorrect: false },
        { id: 2, text: "False", isCorrect: false },
      ]);
    } else if (questionType === "blank") {
      setAnswers([{ id: 1, text: "", isCorrect: true }]);
    } else if (questionType === "multiple_choice") {
      setAnswers([
        { id: 1, text: "", isCorrect: false },
        { id: 2, text: "", isCorrect: false },
        { id: 3, text: "", isCorrect: false },
        { id: 4, text: "", isCorrect: false },
      ]);
    }
    // Reset matching questions
    setMatchingQuestions([
      { id: 1, text: "" },
      { id: 2, text: "" },
    ]);
    setMatchingOptions([
      { id: 1, text: "" },
      { id: 2, text: "" },
      { id: 3, text: "" },
      { id: 4, text: "" },
    ]);
    setCorrectAnswers(new Map());
    setExplanation("");
    setPassageText("");
    setShowPassage(false);
    setImagePreview(null);
    setAutoSaveStatus("idle");
    questionRef.current?.focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCancel = () => {
    onCancel?.();
    if (!inModal) router.back();
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <Loader2 className="h-10 w-10 animate-spin text-[#594fb6] mx-auto mb-3" />
          <p className="text-sm text-slate-500">Loading exam details...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/50">
      <HeaderBar exam={exam} onBack={handleCancel} onPreview={() => setShowPreview(true)} />

      <main className="max-w-3xl mx-auto px-3 sm:px-4 py-4 sm:py-6 pb-24">
        {/* Passage */}
        {showPassage && (
          <Card className="mb-6 p-4 border-l-4 border-l-amber-400 bg-amber-50/30">
            <Label className="text-xs font-semibold text-amber-700 uppercase">Reading Passage</Label>
            <Textarea value={passageText} onChange={e => setPassageText(e.target.value)}
              placeholder="Enter reading passage..." rows={4}
              className="mt-2 bg-white border-amber-200 resize-none" />
          </Card>
        )}

        {/* Main Card */}
        <Card className="p-4 sm:p-6 shadow-sm">
          {/* Question Type Selector */}
          <div className="mb-6">
            <Label className="text-xs font-semibold text-slate-500 uppercase mb-2 block">Question Type</Label>
            <Select value={questionType} onValueChange={(v) => setQuestionType(v as QuestionType)}>
              <SelectTrigger className="w-full sm:w-[280px] h-11 bg-white border-slate-200 focus:ring-[#594fb6]">
                <SelectValue placeholder="Select question type">
                  <div className="flex items-center gap-2">
                    {(() => {
                      const qt = QUESTION_TYPES.find(t => t.value === questionType);
                      if (qt) {
                        const Icon = qt.icon;
                        return <Icon className="h-4 w-4 text-[#594fb6]" />;
                      }
                      return null;
                    })()}
                    <span className="font-medium">
                      {QUESTION_TYPES.find(t => t.value === questionType)?.label}
                    </span>
                  </div>
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {QUESTION_TYPES.map((type) => {
                  const Icon = type.icon;
                  return (
                    <SelectItem key={type.value} value={type.value} className="h-11">
                      <div className="flex items-center gap-2">
                        <Icon className="h-4 w-4 text-[#594fb6]" />
                        <span>{type.label}</span>
                      </div>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          {/* Question */}
          <div className="space-y-3 mb-6">
            <Label className="text-xs font-semibold text-slate-500 uppercase">Question</Label>
            <Textarea ref={questionRef} value={questionText} onChange={e => setQuestionText(e.target.value)}
              placeholder="Type your question here..." rows={3}
              className="text-base sm:text-lg font-medium bg-slate-50 border-slate-200 focus-visible:ring-[#594fb6] resize-none" />
          </div>

          {/* Image */}
          {showImage && (
            <div className="mb-6 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <input type="file" accept="image/*" onChange={handleImageChange} ref={fileInputRef} className="hidden" />
              {!imagePreview ? (
                <div onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-300 rounded-lg p-8 text-center cursor-pointer hover:border-[#594fb6]">
                  <ImageIcon className="h-8 w-8 mx-auto text-slate-400 mb-2" />
                  <p className="text-sm text-slate-600">Click to upload image</p>
                </div>
              ) : (
                <div className="relative">
                  <img src={imagePreview} alt="Question" className="max-h-48 rounded-lg mx-auto" />
                  <Button type="button" variant="destructive" size="sm" onClick={() => setImagePreview(null)}
                    className="absolute top-2 right-2 h-7 w-7 p-0 rounded-full"><X className="h-3.5 w-3.5" /></Button>
                </div>
              )}
            </div>
          )}

          {/* Essay Answer Placeholder */}
          {questionType === "essay" && (
            <div className="mb-6 p-4 rounded-xl bg-amber-50/50 border border-amber-200">
              <p className="text-sm text-amber-800">
                Essay questions allow students to provide free-text responses.
                No answer options needed.
              </p>
            </div>
          )}

          {/* Fill in Blank Answer */}
          {questionType === "blank" && (
            <div className="mb-6">
              <Label className="text-xs font-semibold text-slate-500 uppercase mb-2 block">Correct Answer</Label>
              <Input
                value={answers[0]?.text || ""}
                onChange={(e) => setAnswers([{ id: 1, text: e.target.value, isCorrect: true }])}
                placeholder="Type the correct answer here..."
                className="h-12 border-slate-200 focus-visible:ring-[#594fb6]"
              />
              <p className="text-xs text-slate-400 mt-2">Students must type this exact answer to be marked correct.</p>
            </div>
          )}

          {/* Multiple Choice / True False Answers */}
          {(questionType === "multiple_choice" || questionType === "true_false") && (
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <Label className="text-xs font-semibold text-slate-500 uppercase">Answer Options</Label>
                <span className="text-xs text-slate-400 hidden sm:inline">Press 1-4 to select correct</span>
              </div>
              <AnswerList
                answers={answers}
                onAnswerChange={handleAnswerChange}
                onCorrectChange={handleCorrectChange}
                onAddAnswer={questionType === "true_false" ? () => {} : handleAddAnswer}
                onRemoveAnswer={questionType === "true_false" ? () => {} : handleRemoveAnswer}
              />
            </div>
          )}

          {/* Matching Questions UI */}
          {questionType === "matching" && (
            <div className="space-y-6">
              {/* Column A - Questions */}
              <div className="mb-6">
                <div className="flex items-center justify-between mb-3">
                  <Label className="text-xs font-semibold text-purple-700 uppercase">Column A - Items (Questions)</Label>
                  <span className="text-xs text-slate-400">Enter items to match</span>
                </div>
                <div className="space-y-3">
                  {matchingQuestions.map((question, qIndex) => (
                    <div key={question.id} className="p-3 rounded-xl border border-purple-200 bg-purple-50/30">
                      <div className="flex items-start gap-3">
                        <span className="flex-shrink-0 w-7 h-7 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center font-semibold text-sm">
                          {qIndex + 1}
                        </span>
                        <div className="flex-1 space-y-2">
                          <Input
                            value={question.text}
                            onChange={(e) => updateMatchingQuestion(question.id, e.target.value)}
                            placeholder={`Column A - Item ${qIndex + 1}...`}
                            className="border-purple-200 bg-white"
                          />
                          {/* Image upload for Column A */}
                          <div className="flex items-center gap-2">
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => handleMatchingImageChange(question.id, e)}
                              className="hidden"
                              id={`matching-img-${question.id}`}
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => document.getElementById(`matching-img-${question.id}`)?.click()}
                              className="h-7 text-xs border-purple-200 text-purple-700 hover:bg-purple-50"
                            >
                              <ImageIcon className="h-3 w-3 mr-1" />
                              {question.image ? "Change Image" : "Add Image"}
                            </Button>
                            {question.image && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => removeMatchingImage(question.id)}
                                className="h-7 text-xs text-red-500 hover:text-red-700"
                              >
                                <X className="h-3 w-3" />
                              </Button>
                            )}
                          </div>
                          {question.image && (
                            <img src={question.image} alt={`Item ${qIndex + 1}`} className="h-16 w-16 object-cover rounded-lg border border-purple-200" />
                          )}
                        </div>
                        {matchingQuestions.length > 2 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => removeMatchingQuestion(question.id)}
                            className="h-7 w-7 text-slate-400 hover:text-red-500"
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={addMatchingQuestion}
                    className="w-full h-9 rounded-xl border-dashed border-purple-300 hover:border-purple-500 text-sm"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Column A Item
                  </Button>
                </div>
              </div>

              {/* Column B - Options */}
              <div className="mb-6">
                <div className="flex items-center justify-between mb-3">
                  <Label className="text-xs font-semibold text-blue-700 uppercase">Column B - Options (Answers)</Label>
                  <span className="text-xs text-slate-400">Enter options to match against</span>
                </div>
                <div className="space-y-3">
                  {matchingOptions.map((option, oIndex) => (
                    <div key={option.id} className="p-3 rounded-xl border border-blue-200 bg-blue-50/30">
                      <div className="flex items-center gap-3">
                        <span className="flex-shrink-0 w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-semibold text-sm">
                          {String.fromCharCode(65 + oIndex)}
                        </span>
                        <Input
                          value={option.text}
                          onChange={(e) => updateMatchingOption(option.id, e.target.value)}
                          placeholder={`Column B - Option ${String.fromCharCode(65 + oIndex)}...`}
                          className="flex-1 border-blue-200 bg-white"
                        />
                        {matchingOptions.length > 2 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => removeMatchingOption(option.id)}
                            className="h-7 w-7 text-slate-400 hover:text-red-500"
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={addMatchingOption}
                    className="w-full h-9 rounded-xl border-dashed border-blue-300 hover:border-blue-500 text-sm"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Column B Option
                  </Button>
                </div>
              </div>

              {/* Correct Answers Assignment */}
              <div className="mb-6">
                <div className="flex items-center justify-between mb-3">
                  <Label className="text-xs font-semibold text-green-700 uppercase">Assign Correct Answers</Label>
                  <span className="text-xs text-slate-400">
                    {correctAnswers.size}/{matchingQuestions.filter(q => q.text.trim()).length} assigned
                  </span>
                </div>
                <div className="space-y-2">
                  {matchingQuestions.filter(q => q.text.trim()).map((question, qIndex) => {
                    const assignedLetter = correctAnswers.get(question.id);
                    return (
                      <div key={question.id} className="flex items-center gap-3 p-3 rounded-xl border border-green-200 bg-green-50/30">
                        <span className="flex-shrink-0 w-7 h-7 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center font-semibold text-sm">
                          {qIndex + 1}
                        </span>
                        <span className="flex-1 text-sm text-slate-700 truncate">{question.text}</span>
                        <span className="text-slate-400">→</span>
                        <div className="flex items-center gap-1">
                          {matchingOptions.filter(o => o.text.trim()).map((option, oIndex) => {
                            const letter = String.fromCharCode(65 + oIndex);
                            const isSelected = assignedLetter === letter;
                            return (
                              <Button
                                key={option.id}
                                type="button"
                                variant={isSelected ? "default" : "outline"}
                                size="sm"
                                onClick={() => setCorrectAnswer(question.id, letter)}
                                className={cn(
                                  "h-7 w-7 p-0 text-xs rounded-lg",
                                  isSelected ? "bg-green-500 text-white" : "border-slate-200"
                                )}
                              >
                                {letter}
                              </Button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Explanation */}
          {showExplanation && (
            <div className="mb-6 p-4 rounded-xl bg-blue-50/50 border border-blue-100">
              <Label className="text-xs font-semibold text-blue-700 uppercase mb-2 block">Explanation (Optional)</Label>
              <Textarea value={explanation} onChange={e => setExplanation(e.target.value)}
                placeholder="Explain why the answer is correct..." rows={2}
                className="bg-white border-blue-200 resize-none" />
            </div>
          )}

          {/* Advanced */}
          {showAdvanced && (
            <div className="mb-6 p-4 rounded-xl bg-purple-50/50 border border-purple-100">
              <Label className="text-xs font-semibold text-purple-700 uppercase mb-3 block">Settings</Label>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-xs text-slate-600 mb-1 block">Points</Label>
                  <Input type="number" min={1} value={points} onChange={e => setPoints(Number(e.target.value))}
                    className="h-9" />
                </div>
                <div>
                  <Label className="text-xs text-slate-600 mb-1 block">Topic (Optional)</Label>
                  <Input value={topic} onChange={e => setTopic(e.target.value)} placeholder="Topic name" className="h-9" />
                </div>
              </div>
            </div>
          )}

          {/* Inline Actions */}
          <div className="flex items-center gap-2 flex-wrap pt-4 border-t border-slate-100">
            {[
              { id: "passage", label: "Passage", show: showPassage, set: setShowPassage },
              { id: "image", label: "Image", show: showImage, set: setShowImage },
              { id: "explanation", label: "Explanation", show: showExplanation, set: setShowExplanation },
              { id: "advanced", label: "Advanced", show: showAdvanced, set: setShowAdvanced },
            ].map(action => (
              <Button key={action.id} type="button" variant={action.show ? "default" : "outline"} size="sm"
                onClick={() => action.set(!action.show)}
                className={cn("h-8 px-3 text-xs rounded-lg", action.show ? "bg-[#594fb6] text-white" : "border-slate-200")}>
                {action.show ? "Hide" : action.label}
              </Button>
            ))}
          </div>
        </Card>

        {/* Footer Actions */}
        <div className="mt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            {autoSaveStatus === "saving" && <span className="text-xs text-slate-500">Saving...</span>}
            {autoSaveStatus === "saved" && <span className="text-xs text-green-600 flex items-center gap-1"><CheckCircle2 className="h-3 w-3" /> Saved</span>}
          </div>
          <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto">
            <Button type="button" variant="outline" onClick={() => setShowPreview(true)} className="sm:hidden flex-1">
              <Eye className="h-4 w-4 mr-2" />
              Preview
            </Button>
            <Button type="button" variant="outline" onClick={handleCancel} disabled={saving} className="flex-1 sm:flex-none">
              Cancel
            </Button>
            <Button type="button" onClick={() => handleSave(false)} disabled={saving} className="bg-[#594fb6] flex-1 sm:flex-none">
              {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
              Save
            </Button>
            <Button type="button" onClick={() => handleSave(true)} disabled={saving}
              className="bg-green-600 hover:bg-green-700 flex-1 sm:flex-none">
              <Plus className="h-4 w-4 mr-2" />
              Save & Next
            </Button>
          </div>
        </div>

        {/* Keyboard Shortcuts Help */}
        <div className="mt-8 p-3 sm:p-4 rounded-xl bg-slate-100 text-xs text-slate-600">
          <p className="font-semibold mb-2">Keyboard Shortcuts:</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <span className="hidden sm:inline"><kbd className="px-1.5 py-0.5 bg-white rounded border">1</kbd>-<kbd className="px-1.5 py-0.5 bg-white rounded border">4</kbd> Select correct answer</span>
            <span><kbd className="px-1.5 py-0.5 bg-white rounded border">Ctrl</kbd>+<kbd className="px-1.5 py-0.5 bg-white rounded border">Enter</kbd> Save & Next</span>
            <span className="hidden sm:inline"><kbd className="px-1.5 py-0.5 bg-white rounded border">Tab</kbd> Navigate fields</span>
            <span><kbd className="px-1.5 py-0.5 bg-white rounded border">Ctrl</kbd>+<kbd className="px-1.5 py-0.5 bg-white rounded border">D</kbd> Duplicate</span>
          </div>
        </div>
      </main>

      {/* Preview Dialog */}
      {showPreview && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-auto">
            <div className="p-4 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold">Question Preview</h2>
                <Button variant="ghost" size="icon" onClick={() => setShowPreview(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
              
              {/* Passage Preview */}
              {showPassage && passageText && (
                <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200">
                  <Label className="text-xs font-semibold text-amber-700 uppercase mb-2 block">Reading Passage</Label>
                  <p className="text-sm text-slate-700 whitespace-pre-wrap">{passageText}</p>
                </div>
              )}

              {/* Question Preview */}
              <div className="mb-6">
                <p className="text-base sm:text-lg font-medium text-slate-900 mb-4">{questionText || "Question text will appear here..."}</p>
                {imagePreview && (
                  <img src={imagePreview} alt="Question" className="max-h-48 rounded-lg mb-4" />
                )}
              </div>

              {/* Answer Preview */}
              {questionType === "essay" && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-sm text-slate-500 italic">Students will provide a free-text response...</p>
                </div>
              )}

              {questionType === "blank" && (
                <div className="p-4 rounded-xl bg-green-50 border border-green-200">
                  <Label className="text-xs font-semibold text-green-700 uppercase mb-1 block">Correct Answer</Label>
                  <p className="text-sm font-medium text-green-900">{answers[0]?.text || "No answer set"}</p>
                </div>
              )}

              {(questionType === "multiple_choice" || questionType === "true_false") && (
                <div className="space-y-2">
                  {answers.filter(a => a.text.trim()).map((answer, index) => (
                    <div
                      key={answer.id}
                      className={cn(
                        "flex items-center gap-3 p-3 rounded-xl border",
                        answer.isCorrect ? "border-green-300 bg-green-50" : "border-slate-200 bg-white"
                      )}
                    >
                      <span className={cn(
                        "w-8 h-8 rounded-lg flex items-center justify-center font-semibold text-sm",
                        answer.isCorrect ? "bg-green-500 text-white" : "bg-slate-100 text-slate-500"
                      )}>
                        {answer.isCorrect ? <CheckCircle2 className="h-4 w-4" /> : ["A", "B", "C", "D", "E", "F"][index]}
                      </span>
                      <span className="text-sm">{answer.text}</span>
                      {answer.isCorrect && <Badge className="ml-auto bg-green-100 text-green-700 text-xs">Correct</Badge>}
                    </div>
                  ))}
                </div>
              )}

              {/* Explanation Preview */}
              {showExplanation && explanation && (
                <div className="mt-6 p-4 rounded-xl bg-blue-50 border border-blue-200">
                  <Label className="text-xs font-semibold text-blue-700 uppercase mb-1 block">Explanation</Label>
                  <p className="text-sm text-slate-700">{explanation}</p>
                </div>
              )}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
