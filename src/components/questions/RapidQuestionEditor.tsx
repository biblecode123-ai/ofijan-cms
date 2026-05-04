"use client";

import React, { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { questionApi, examApi, teacherApi, type Exam, passageApi } from "@/lib/api";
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
  SquareStack, ChevronDown, ChevronUp, Trash2, ArrowRight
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

interface MatchingPair {
  id: number;
  left: string;
  right: string;
}

type QuestionType = "multiple_choice" | "true_false" | "essay" | "blank" | "matching";

const QUESTION_TYPES: { value: QuestionType; label: string; icon: React.ElementType }[] = [
  { value: "multiple_choice", label: "Multiple Choice", icon: ListChecks },
  { value: "true_false", label: "True / False", icon: CheckCircle2 },
  { value: "essay", label: "Essay", icon: AlignLeft },
  { value: "blank", label: "Fill in Blank", icon: HelpCircle },
  { value: "matching", label: "Matching", icon: SquareStack },
];

// Header Component
const HeaderBar = ({ exam, onBack, onPreview }: { exam: Exam | null; onBack: () => void; onPreview?: () => void }) => {
  return (
    <div className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 py-4">
      <div className="max-w-4xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <Button variant="ghost" size="icon" onClick={onBack} className="h-9 w-9 rounded-xl hover:bg-slate-100">
            <ArrowLeft className="h-5 w-5 text-slate-600" />
          </Button>
          <div className="min-w-0">
            <h1 className="text-lg font-black text-slate-900 truncate">
              {exam ? exam.exam_title : "Create Question"}
            </h1>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              {exam ? `${exam.category?.name || "General"} • ${exam.total_time} min` : "Standalone Mode"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {onPreview && (
            <Button variant="ghost" size="sm" onClick={onPreview} className="h-9 rounded-xl font-bold text-slate-600 hover:bg-slate-50">
              <Eye className="h-4 w-4 mr-2" />
              Preview
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

// Answer List Component (Standard)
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
            "flex items-center gap-3 p-3 rounded-2xl border transition-all",
            answer.isCorrect ? "border-emerald-200 bg-emerald-50/50" : "border-slate-100 bg-white"
          )}
        >
          <button
            type="button"
            onClick={() => onCorrectChange(answer.id)}
            className={cn(
              "flex-shrink-0 w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs",
              answer.isCorrect ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-400 hover:bg-slate-200"
            )}
          >
            {answer.isCorrect ? <CheckCircle2 className="h-4 w-4" /> : letters[index]}
          </button>
          <Input
            value={answer.text}
            onChange={(e) => onAnswerChange(answer.id, e.target.value)}
            placeholder={`Option ${letters[index]}...`}
            className="flex-1 border-none bg-transparent focus-visible:ring-0 px-0 font-bold text-slate-700"
          />
          {answers.length > 2 && (
            <Button type="button" variant="ghost" size="icon" onClick={() => onRemoveAnswer(answer.id)}
              className="h-7 w-7 rounded-lg text-slate-300 hover:text-rose-500">
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      ))}
      {answers.length < 6 && (
        <Button type="button" variant="outline" onClick={onAddAnswer}
          className="w-full h-11 rounded-2xl border-dashed border-slate-200 hover:border-[#594fb6] hover:text-[#594fb6] font-bold text-slate-500">
          <Plus className="h-4 w-4 mr-2" />
          Add Option {letters[answers.length]}
        </Button>
      )}
    </div>
  );
};

// Matching Pairs Component
const MatchingPairsEditor = ({
  pairs,
  onPairChange,
  onAddPair,
  onRemovePair,
}: {
  pairs: MatchingPair[];
  onPairChange: (id: number, side: "left" | "right", text: string) => void;
  onAddPair: () => void;
  onRemovePair: (id: number) => void;
}) => {
  return (
    <div className="rounded-[2.5rem] border border-slate-100 overflow-hidden bg-white shadow-sm">
      {/* Header Row */}
      <div className="grid grid-cols-2 bg-slate-50/50 border-b border-slate-100">
        <div className="p-4 text-center border-r border-slate-100">
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Left Items</span>
        </div>
        <div className="p-4 text-center">
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Right Items</span>
        </div>
      </div>
      
      {/* Action Row */}
      <div className="grid grid-cols-2 border-b border-slate-100">
        <div className="p-2 border-r border-slate-100 flex justify-center">
           <Button type="button" variant="ghost" size="sm" onClick={onAddPair} className="h-9 px-4 rounded-xl text-[#594fb6] font-bold hover:bg-indigo-50">
             <Plus className="h-3.5 w-3.5 mr-2" /> Add Item
           </Button>
        </div>
        <div className="p-2 flex justify-center">
           <Button type="button" variant="ghost" size="sm" onClick={onAddPair} className="h-9 px-4 rounded-xl text-[#594fb6] font-bold hover:bg-indigo-50">
             <Plus className="h-3.5 w-3.5 mr-2" /> Add Match
           </Button>
        </div>
      </div>

      {/* Items Grid */}
      <div className="divide-y divide-slate-100">
        {pairs.map((pair, index) => (
          <div key={pair.id} className="grid grid-cols-2 group hover:bg-slate-50/30 transition-colors">
            <div className="p-5 border-r border-slate-100 relative">
               <Textarea
                value={pair.left}
                onChange={(e) => onPairChange(pair.id, "left", e.target.value)}
                placeholder={`Item ${index + 1}...`}
                className="min-h-[50px] border-none bg-transparent focus-visible:ring-0 p-0 font-bold text-slate-700 resize-none shadow-none text-base placeholder:text-slate-200"
              />
            </div>
            <div className="p-5 flex items-center gap-4">
               <Input
                value={pair.right}
                onChange={(e) => onPairChange(pair.id, "right", e.target.value)}
                placeholder={`Match ${index + 1}...`}
                className="h-12 border-none bg-transparent focus-visible:ring-0 p-0 font-bold text-[#594fb6] shadow-none text-base placeholder:text-indigo-200"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => onRemovePair(pair.id)}
                className="h-8 w-8 rounded-full text-slate-200 hover:text-rose-500 hover:bg-rose-50 opacity-0 group-hover:opacity-100 transition-all"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>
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
  const [showInstruction, setShowInstruction] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Form data
  const [questionText, setQuestionText] = useState("");
  const [passageText, setPassageText] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [explanation, setExplanation] = useState("");
  const [instruction, setInstruction] = useState("");
  const [answers, setAnswers] = useState<Answer[]>([
    { id: 1, text: "", isCorrect: false },
    { id: 2, text: "", isCorrect: false },
    { id: 3, text: "", isCorrect: false },
    { id: 4, text: "", isCorrect: false },
  ]);
  const [matchingPairs, setMatchingPairs] = useState<MatchingPair[]>([
    { id: 1, left: "", right: "" },
    { id: 2, left: "", right: "" },
  ]);

  // Question type
  const [questionType, setQuestionType] = useState<QuestionType>("multiple_choice");
  const [showPreview, setShowPreview] = useState(false);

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

  // Matching handlers
  const handlePairChange = (id: number, side: "left" | "right", text: string) => {
    setMatchingPairs(prev => prev.map(p => p.id === id ? { ...p, [side]: text } : p));
  };

  const handleAddPair = () => {
    const newId = Math.max(...matchingPairs.map(p => p.id), 0) + 1;
    setMatchingPairs(prev => [...prev, { id: newId, left: "", right: "" }]);
  };

  const handleRemovePair = (id: number) => {
    setMatchingPairs(prev => prev.filter(p => p.id !== id));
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
    
    if (questionType === "essay") return true;
    
    if (questionType === "matching") {
      const validPairs = matchingPairs.filter(p => p.left.trim() && p.right.trim());
      if (validPairs.length < 2) { toast.error("Enter at least 2 matching pairs"); return false; }
      return true;
    }

    if (questionType === "blank") {
      if (!answers[0]?.text.trim()) { toast.error("Enter the correct answer"); return false; }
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
      
      // Copy logic: Handle Passage Creation first if needed
      let finalPassageId: number | undefined = undefined;
      if (showPassage && passageText.trim()) {
        try {
          const p = await passageApi.create({ content: passageText });
          finalPassageId = p.id;
        } catch (err) {
          console.error("Failed to create passage:", err);
          toast.error("Could not save passage. Saving question without it.");
        }
      }

      const isAdmin = user?.role === "admin" || user?.role === "encoder";

      if (questionType === "matching") {
        // Handle Matching (Bulk Create)
        const validPairs = matchingPairs.filter(p => p.left.trim() && p.right.trim());
        const rightPool = validPairs.map(p => p.right);
        
        const payloads: any[] = validPairs.map(pair => ({
          question_text: pair.left,
          question_type: "matching" as const,
          exam_id: examId || undefined,
          points,
          explanation: explanation || undefined,
          instruction: instruction || questionText || undefined,
          topic_name: topic || undefined,
          passage_id: finalPassageId,
          question_image: imagePreview || undefined,
          options: rightPool.map(text => ({
            option_text: text,
            is_correct: text === pair.right
          }))
        }));

        if (isAdmin) {
          for (const p of payloads) await questionApi.create(p);
        } else {
          await teacherApi.addQuestionsToExam(examId!, { questions: payloads });
        }
      } else {
        // Standard Types
        let payload: any = {
          question_text: questionText,
          question_type: questionType,
          exam_id: examId || undefined,
          points,
          explanation: explanation || undefined,
          instruction: instruction || undefined,
          topic_name: topic || undefined,
          passage_id: finalPassageId,
          question_image: imagePreview || undefined,
        };

        if (questionType === "essay") {
          payload.options = [];
        } else {
          payload.options = answers.filter(a => a.text.trim()).map((a, idx) => ({
            option_text: a.text,
            is_correct: a.isCorrect,
            order: idx
          }));
        }

        if (isEditMode && questionId) {
          await questionApi.update(questionId, payload);
        } else if (isAdmin) {
          await questionApi.create(payload);
        } else {
          await teacherApi.addQuestionsToExam(examId!, { questions: [payload] });
        }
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
    setMatchingPairs([
      { id: 1, left: "", right: "" },
      { id: 2, left: "", right: "" },
    ]);
    setExplanation("");
    setInstruction("");
    setShowInstruction(false);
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
      <div className="flex h-screen items-center justify-center bg-white">
        <Loader2 className="h-10 w-10 animate-spin text-[#594fb6]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f9fafb]">
      <HeaderBar exam={exam} onBack={handleCancel} onPreview={() => setShowPreview(true)} />

      <main className="max-w-4xl mx-auto px-4 py-8 pb-32">
        <Card className="rounded-[2.5rem] border-slate-100 shadow-xl shadow-slate-200/50 overflow-hidden bg-white">
          <div className="p-8 sm:p-10 space-y-8">
            
            {/* 1. Question Type */}
            <div className="space-y-4">
              <Label className="text-xs font-black text-slate-400 uppercase tracking-widest">Question Type</Label>
              <Select value={questionType} onValueChange={(v) => setQuestionType(v as QuestionType)}>
                <SelectTrigger className="h-14 rounded-2xl bg-slate-50 border-none px-6 font-black text-slate-700 focus:ring-[#594fb6]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-2xl border-slate-100 shadow-2xl">
                  {QUESTION_TYPES.map((type) => {
                    const Icon = type.icon;
                    return (
                      <SelectItem key={type.value} value={type.value} className="h-12 px-4 rounded-xl">
                        <div className="flex items-center gap-3">
                          <Icon className="h-5 w-5 text-[#594fb6]" />
                          <span className="font-bold text-slate-600">{type.label}</span>
                        </div>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            {/* 2. Question Text */}
            <div className="space-y-4">
              <Label className="text-xs font-black text-slate-400 uppercase tracking-widest">Question</Label>
              <Textarea 
                ref={questionRef} 
                value={questionText} 
                onChange={e => setQuestionText(e.target.value)}
                placeholder={questionType === 'matching' ? "Enter instructions for matching..." : "Type your question here..."}
                className="min-h-[120px] rounded-3xl bg-slate-50 border-none p-6 text-xl font-bold text-slate-800 placeholder:text-slate-300 focus-visible:ring-[#594fb6] resize-none shadow-inner"
              />
            </div>

            {/* 3. Toggleable Content Sections */}
            <div className="space-y-6">
              {/* Passage */}
              {showPassage && (
                <div className="space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-black text-amber-500 uppercase tracking-widest">Passage</Label>
                    <Button variant="ghost" size="icon" onClick={() => setShowPassage(false)} className="h-6 w-6 rounded-full text-slate-300">
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                  <Textarea 
                    value={passageText} 
                    onChange={e => setPassageText(e.target.value)}
                    placeholder="Enter reading passage..." 
                    className="min-h-[150px] rounded-2xl bg-amber-50/50 border-amber-100 p-4 text-sm font-medium text-slate-700 resize-none" 
                  />
                </div>
              )}

              {/* Image */}
              {showImage && (
                <div className="space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-black text-blue-500 uppercase tracking-widest">Image</Label>
                    <Button variant="ghost" size="icon" onClick={() => setShowImage(false)} className="h-6 w-6 rounded-full text-slate-300">
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="p-6 rounded-2xl bg-blue-50/30 border border-blue-100 border-dashed flex flex-col items-center justify-center min-h-[150px]">
                    <input type="file" accept="image/*" onChange={handleImageChange} ref={fileInputRef} className="hidden" />
                    {!imagePreview ? (
                      <Button variant="ghost" onClick={() => fileInputRef.current?.click()} className="flex flex-col gap-2 h-auto py-6 text-blue-600 hover:bg-blue-50 hover:text-blue-700">
                        <ImageIcon className="h-8 w-8" />
                        <span className="font-bold">Upload Question Image</span>
                      </Button>
                    ) : (
                      <div className="relative w-full max-w-sm">
                        <img src={imagePreview} alt="Question" className="rounded-xl shadow-lg w-full h-auto" />
                        <Button type="button" variant="destructive" size="icon" onClick={() => setImagePreview(null)}
                          className="absolute -top-3 -right-3 h-8 w-8 rounded-full shadow-lg border-2 border-white">
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Instruction */}
              {showInstruction && (
                <div className="space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-black text-indigo-500 uppercase tracking-widest">Instruction</Label>
                    <Button variant="ghost" size="icon" onClick={() => setShowInstruction(false)} className="h-6 w-6 rounded-full text-slate-300">
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                  <Input 
                    value={instruction} 
                    onChange={e => setInstruction(e.target.value)}
                    placeholder="Brief instruction for students..."
                    className="h-12 rounded-xl bg-indigo-50/30 border-indigo-100 px-4 font-bold text-slate-600"
                  />
                </div>
              )}

              {/* Explanation */}
              {showExplanation && (
                <div className="space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-black text-emerald-500 uppercase tracking-widest">Explanation</Label>
                    <Button variant="ghost" size="icon" onClick={() => setShowExplanation(false)} className="h-6 w-6 rounded-full text-slate-300">
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                  <Textarea 
                    value={explanation} 
                    onChange={e => setExplanation(e.target.value)}
                    placeholder="Why is the answer correct?..."
                    className="min-h-[80px] rounded-xl bg-emerald-50/30 border-emerald-100 p-4 text-sm font-medium text-slate-700 resize-none" 
                  />
                </div>
              )}

              {/* Advanced Settings */}
              {showAdvanced && (
                <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-300 p-6 rounded-2xl bg-purple-50/30 border border-purple-100">
                  <div className="flex items-center justify-between mb-2">
                    <Label className="text-xs font-black text-purple-600 uppercase tracking-widest">Advanced Settings</Label>
                    <Button variant="ghost" size="icon" onClick={() => setShowAdvanced(false)} className="h-6 w-6 rounded-full text-slate-300">
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <Label className="text-[10px] font-black text-slate-400 uppercase">Points</Label>
                      <Input type="number" min={1} value={points} onChange={e => setPoints(Number(e.target.value))} className="h-11 rounded-xl bg-white border-slate-100 font-bold" />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-[10px] font-black text-slate-400 uppercase">Topic (Optional)</Label>
                      <Input value={topic} onChange={e => setTopic(e.target.value)} placeholder="Topic name" className="h-11 rounded-xl bg-white border-slate-100 font-bold" />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 4. Answer Section */}
            <div className="pt-10 border-t border-slate-100">
              {questionType === "matching" ? (
                <div className="space-y-6">
                  <Label className="text-xs font-black text-slate-400 uppercase tracking-widest">Matching Pairs</Label>
                  <MatchingPairsEditor 
                    pairs={matchingPairs}
                    onPairChange={handlePairChange}
                    onAddPair={handleAddPair}
                    onRemovePair={handleRemovePair}
                  />
                </div>
              ) : questionType === "blank" ? (
                <div className="space-y-4">
                  <Label className="text-xs font-black text-slate-400 uppercase tracking-widest">Correct Answer</Label>
                  <Input
                    value={answers[0]?.text || ""}
                    onChange={(e) => setAnswers([{ id: 1, text: e.target.value, isCorrect: true }])}
                    placeholder="Enter the correct term..."
                    className="h-14 rounded-2xl bg-slate-50 border-none px-6 text-lg font-bold text-emerald-600 focus:ring-emerald-500"
                  />
                </div>
              ) : questionType === "essay" ? (
                <div className="py-10 text-center space-y-2 bg-slate-50/50 rounded-3xl border border-dashed border-slate-200">
                  <p className="font-bold text-slate-400">Essay Question Mode</p>
                  <p className="text-xs text-slate-400 px-10">Students will answer with a free-form response. No options required.</p>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-black text-slate-400 uppercase tracking-widest">Answer Options</Label>
                    <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest hidden sm:block">Shortcuts: 1-6 keys</span>
                  </div>
                  <AnswerList
                    answers={answers}
                    onAnswerChange={handleAnswerChange}
                    onCorrectChange={handleCorrectChange}
                    onAddAnswer={handleAddAnswer}
                    onRemoveAnswer={handleRemoveAnswer}
                  />
                </div>
              )}
            </div>

            {/* 5. Inline Action Toggles */}
            <div className="flex flex-wrap items-center gap-2 pt-6">
              {[
                { id: "passage", label: "Passage", show: showPassage, set: setShowPassage, color: "text-amber-500", bg: "bg-amber-50" },
                { id: "image", label: "Image", show: showImage, set: setShowImage, color: "text-blue-500", bg: "bg-blue-50" },
                { id: "instruction", label: "Instruction", show: showInstruction, set: setShowInstruction, color: "text-indigo-500", bg: "bg-indigo-50" },
                { id: "explanation", label: "Explanation", show: showExplanation, set: setShowExplanation, color: "text-emerald-500", bg: "bg-emerald-50" },
                { id: "advanced", label: "Advanced", show: showAdvanced, set: setShowAdvanced, color: "text-purple-500", bg: "bg-purple-50" },
              ].map(action => (
                <Button 
                  key={action.id} 
                  type="button" 
                  variant="ghost" 
                  size="sm"
                  onClick={() => action.set(!action.show)}
                  className={cn(
                    "h-10 px-5 rounded-full font-black text-[11px] uppercase tracking-widest transition-all",
                    action.show 
                      ? "bg-slate-900 text-white shadow-lg" 
                      : cn("bg-slate-100 text-slate-400 hover:bg-slate-200", !action.show && "hover:text-slate-600")
                  )}
                >
                  {action.show ? <X className="h-3 w-3 mr-2" /> : <Plus className="h-3 w-3 mr-2" />}
                  {action.label}
                </Button>
              ))}
            </div>
          </div>
        </Card>

        {/* 6. Footer Sticky Actions */}
        <div className="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-xl border-t border-slate-100 py-6 px-4 z-40">
          <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
             <div className="flex items-center gap-3">
               {autoSaveStatus === "saving" && (
                 <div className="flex items-center gap-2 text-[10px] font-black text-slate-400 uppercase animate-pulse">
                   <Loader2 className="h-3 w-3 animate-spin" /> Syncing...
                 </div>
               )}
               {autoSaveStatus === "saved" && (
                 <div className="flex items-center gap-2 text-[10px] font-black text-emerald-500 uppercase">
                   <CheckCircle2 className="h-3 w-3" /> All changes saved
                 </div>
               )}
             </div>
             <div className="flex items-center gap-3 w-full sm:w-auto">
               <Button variant="ghost" onClick={handleCancel} className="h-14 rounded-2xl px-8 font-black text-slate-400 hover:text-slate-900 flex-1 sm:flex-none">
                 Discard
               </Button>
               <Button onClick={() => handleSave(false)} disabled={saving} className="h-14 rounded-2xl px-10 bg-slate-900 text-white font-black hover:bg-slate-800 flex-1 sm:flex-none shadow-xl shadow-slate-200">
                 {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : "Save Draft"}
               </Button>
               <Button onClick={() => handleSave(true)} disabled={saving} className="h-14 rounded-2xl px-10 bg-[#594fb6] text-white font-black hover:bg-[#483f9a] flex-1 sm:flex-none shadow-xl shadow-purple-200">
                 {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : "Save & Next"}
               </Button>
             </div>
          </div>
        </div>
      </main>

      {/* Preview Dialog */}
      {showPreview && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <Card className="w-full max-w-2xl rounded-[3rem] shadow-2xl bg-white overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-10">
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-2xl font-black text-slate-900">Question Preview</h2>
                <Button variant="ghost" size="icon" onClick={() => setShowPreview(false)} className="h-10 w-10 rounded-full hover:bg-slate-100">
                  <X className="h-6 w-6" />
                </Button>
              </div>
              
              <div className="space-y-8">
                {showPassage && passageText && (
                  <div className="p-6 rounded-3xl bg-amber-50/50 border border-amber-100">
                    <p className="text-sm font-medium text-slate-700 leading-relaxed italic">{passageText}</p>
                  </div>
                )}

                <div className="space-y-4">
                  {showInstruction && instruction && (
                    <p className="text-[10px] font-black text-[#594fb6] uppercase tracking-widest">{instruction}</p>
                  )}
                  <h3 className="text-2xl font-bold text-slate-900 leading-tight">
                    {questionText || "Question text will appear here..." }
                  </h3>
                  {imagePreview && (
                    <img src={imagePreview} alt="Question" className="rounded-3xl shadow-xl max-h-64 object-cover" />
                  )}
                </div>

                <div className="space-y-3">
                  {questionType === "matching" ? (
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label className="text-[10px] font-black text-slate-400 uppercase">Column A</Label>
                        {matchingPairs.map(p => (
                          <div key={p.id} className="p-3 bg-slate-50 rounded-xl font-bold text-sm text-slate-700">{p.left}</div>
                        ))}
                      </div>
                      <div className="space-y-2">
                        <Label className="text-[10px] font-black text-slate-400 uppercase">Column B</Label>
                        {matchingPairs.map(p => (
                          <div key={p.id} className="p-3 bg-[#594fb6]/10 rounded-xl font-bold text-sm text-[#594fb6]">{p.right}</div>
                        ))}
                      </div>
                    </div>
                  ) : questionType === "blank" ? (
                    <div className="p-6 rounded-3xl bg-emerald-50 border border-emerald-100">
                       <span className="text-emerald-600 font-black text-xl">{answers[0]?.text || "No answer set"}</span>
                    </div>
                  ) : (
                    answers.filter(a => a.text.trim()).map((answer, index) => (
                      <div key={answer.id} className={cn(
                        "flex items-center gap-4 p-4 rounded-2xl border transition-all",
                        answer.isCorrect ? "bg-emerald-50 border-emerald-200" : "bg-white border-slate-100"
                      )}>
                        <div className={cn(
                          "w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm",
                          answer.isCorrect ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-400"
                        )}>
                          {["A", "B", "C", "D", "E", "F"][index]}
                        </div>
                        <span className="font-bold text-slate-700">{answer.text}</span>
                        {answer.isCorrect && <CheckCircle2 className="ml-auto h-5 w-5 text-emerald-500" />}
                      </div>
                    ))
                  )}
                </div>

                {showExplanation && explanation && (
                  <div className="p-6 rounded-3xl bg-slate-50 border border-slate-100">
                    <Label className="text-[10px] font-black text-slate-400 uppercase mb-2 block">Answer Key & Explanation</Label>
                    <p className="text-sm font-medium text-slate-600 leading-relaxed">{explanation}</p>
                  </div>
                )}
              </div>

              <div className="mt-10">
                <Button onClick={() => setShowPreview(false)} className="w-full h-14 rounded-2xl bg-slate-900 text-white font-black hover:bg-slate-800">
                  Got it
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
