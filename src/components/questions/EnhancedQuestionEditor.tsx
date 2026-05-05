"use client";

import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { useRouter, useParams } from "next/navigation";
import { toast } from "sonner";
import {
  questionApi,
  passageApi,
  teacherApi,
  type Exam,
} from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Save, X, FileText, Image as ImageIcon, MessageSquare, Settings, Check, 
  Loader2, Play, ChevronRight, ChevronLeft, Eye, Edit3, Plus, Trash2, HelpCircle
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

// --- Types ---
type QuestionType = "multiple_choice" | "true_false" | "essay" | "blank" | "matching";
type EditorStatus = "draft" | "published";

interface QuestionData {
  text: string;
  type: QuestionType;
  options: { id: number; text: string; isCorrect: boolean }[];
  leftItems: string[];
  rightItems: string[];
  points: number;
  topicName: string;
  difficulty: "easy" | "medium" | "hard";
  explanation: string;
  passageContent: string;
  imagePreview: string | null;
  showPassage: boolean;
  showImage: boolean;
}

interface EnhancedQuestionEditorProps {
  examId?: number | null;
  questionId?: number | null;
  inModal?: boolean;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export default function EnhancedQuestionEditor({
  examId: propExamId,
  questionId: propQuestionId,
  inModal,
  onSuccess,
  onCancel,
}: EnhancedQuestionEditorProps) {
  const router = useRouter();
  const params = useParams();
  const { user } = useAuthStore();

  const examId = propExamId || (params?.id ? Number(params.id) : null);
  const [dbQuestionId, setDbQuestionId] = useState<number | null>(propQuestionId || (params?.question_id ? Number(params.question_id) : null));
  const isEditMode = !!dbQuestionId;

  // --- Core State ---
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(isEditMode);
  const [saving, setSaving] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState<"idle" | "saving" | "saved">("idle");

  const [questionData, setQuestionData] = useState<QuestionData>({
    text: "",
    type: "multiple_choice",
    options: [
      { id: Date.now(), text: "", isCorrect: true },
      { id: Date.now() + 1, text: "", isCorrect: false },
      { id: Date.now() + 2, text: "", isCorrect: false },
      { id: Date.now() + 3, text: "", isCorrect: false },
    ],
    leftItems: ["", "", ""],
    rightItems: ["", "", ""],
    points: 1,
    topicName: "",
    difficulty: "medium",
    explanation: "",
    passageContent: "",
    imagePreview: null,
    showPassage: false,
    showImage: false,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const mainInputRef = useRef<HTMLTextAreaElement>(null);

  // --- Initialization ---
  useEffect(() => {
    if (isEditMode && dbQuestionId) {
      loadQuestion();
    } else {
      // Auto-focus on load
      mainInputRef.current?.focus();
      
      const saved = localStorage.getItem("last_question_settings");
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          setQuestionData(prev => ({
            ...prev,
            topicName: parsed.topicName || "",
            points: parsed.points || 1,
            difficulty: parsed.difficulty || "medium",
          }));
        } catch(e) {}
      }
    }
  }, [isEditMode, dbQuestionId]);

  const loadQuestion = async () => {
    try {
      setLoading(true);
      const q = await questionApi.getById(dbQuestionId!);
      
      setQuestionData({
        text: q.question_text || "",
        type: (q.question_type as QuestionType) || "multiple_choice",
        points: q.points || 1,
        topicName: q.topic?.topic_name || "",
        difficulty: (q.difficulty as any) || "medium",
        explanation: q.explanation || "",
        passageContent: "", // Will load separately if id exists
        imagePreview: q.question_image || null,
        showImage: !!q.question_image,
        showPassage: !!q.passage_id,
        options: q.options?.map((opt: any, idx: number) => ({
          id: opt.id || Date.now() + idx,
          text: opt.option_text || "",
          isCorrect: opt.is_correct || false
        })) || [],
        leftItems: q.matching_pairs?.map((p: any) => p.left_item || "") || ["", "", ""],
        rightItems: q.matching_pairs?.map((p: any) => p.right_item || "") || ["", "", ""],
      });

      if (q.passage_id) {
        const p = await passageApi.getById(q.passage_id);
        setQuestionData(prev => ({ ...prev, passageContent: p.content || "" }));
      }
    } catch (error) {
      toast.error("Failed to load question.");
    } finally {
      setLoading(false);
    }
  };

  // --- Helpers ---
  const updateField = (field: keyof QuestionData, value: any) => {
    setQuestionData(prev => ({ ...prev, [field]: value }));
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => updateField("imagePreview", reader.result as string);
    reader.readAsDataURL(file);
  };

  // --- AutoSave Logic ---
  useEffect(() => {
    const timer = setTimeout(() => {
      if (questionData.text && !loading && !saving) {
        autoSaveDraft();
      }
    }, 2000);
    return () => clearTimeout(timer);
  }, [questionData.text, questionData.options, questionData.type]);

  const autoSaveDraft = async () => {
    try {
      setAutoSaveStatus("saving");
      // Note: We use the minimal payload for draft
      const payload = constructPayload("draft");
      if (dbQuestionId) {
        await questionApi.update(dbQuestionId, payload);
      } else {
        const res = await questionApi.create(payload);
        if (res.id) setDbQuestionId(res.id);
      }
      setAutoSaveStatus("saved");
      setTimeout(() => setAutoSaveStatus("idle"), 2000);
    } catch (e) {
      setAutoSaveStatus("idle");
    }
  };

  const constructPayload = (status: EditorStatus) => {
    return {
      question_text: questionData.text,
      question_type: questionData.type,
      exam_id: examId ?? undefined,
      points: questionData.points,
      status: status,
      difficulty: questionData.difficulty,
      explanation: questionData.explanation,
      topic_name: questionData.topicName,
      question_image: (questionData.showImage && questionData.imagePreview) ? questionData.imagePreview : undefined,
      options: ((questionData.type === "essay" || questionData.type === "matching") ? [] : questionData.options.map((o, idx) => ({
        option_text: o.text,
        is_correct: o.isCorrect,
        order: idx
      }))) as any,
      matching_pairs: questionData.type === "matching" ? questionData.leftItems.map((left, i) => ({
        left_item: left,
        right_item: questionData.rightItems[i] || ""
      })) : undefined
    };
  };

  const validate = () => {
    if (!questionData.text.trim()) {
      toast.error("Question text is required.");
      setCurrentStep(2);
      return false;
    }
    if (questionData.type === "multiple_choice" || questionData.type === "true_false") {
      if (!questionData.options.some(o => o.isCorrect)) {
        toast.error("Please mark a correct answer.");
        setCurrentStep(3);
        return false;
      }
    }
    return true;
  };

  const handleSave = async (isFinal: boolean, addAnother = false) => {
    if (isFinal && !validate()) return;
    
    try {
      setSaving(true);
      const payload = constructPayload(isFinal ? "published" : "draft");
      
      const isAdmin = user?.role === "admin" || user?.role === "encoder";
      
      if (dbQuestionId) {
        await questionApi.update(dbQuestionId, payload);
      } else if (isAdmin) {
        const res = await questionApi.create(payload);
        if (res.id) setDbQuestionId(res.id);
      } else {
        await teacherApi.addQuestionsToExam(examId!, { questions: [payload] });
      }

      toast.success(isFinal ? "Question published!" : "Draft saved.");
      
      if (addAnother) {
        resetForm();
      } else if (isFinal && !inModal) {
        router.push(isAdmin ? `/admin/exams/${examId}/questions` : `/teacher/exams/${examId}/questions`);
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setQuestionData(prev => ({
      ...prev,
      text: "",
      options: prev.options.map(o => ({ ...o, text: "" })),
      imagePreview: null,
      explanation: "",
    }));
    setDbQuestionId(null);
    setCurrentStep(1);
    mainInputRef.current?.focus();
  };

  // --- Keyboard Shortcuts ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        handleSave(false);
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        handleSave(true, true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [questionData]);

  // --- Render Sections ---

  const Step1 = () => (
    <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
      <div className="space-y-4">
        <Label className="text-base font-bold">Select Question Context</Label>
        <div className="grid grid-cols-2 gap-4">
          <button 
            onClick={() => updateField("showPassage", false)}
            className={cn(
              "p-6 rounded-2xl border-2 text-left transition-all",
              !questionData.showPassage ? "border-indigo-500 bg-indigo-50/50 shadow-md" : "border-slate-100 hover:border-slate-200"
            )}
          >
            <HelpCircle className={cn("h-8 w-8 mb-3", !questionData.showPassage ? "text-indigo-600" : "text-slate-400")} />
            <h3 className="font-bold">Standalone</h3>
            <p className="text-xs text-slate-500">Single independent question</p>
          </button>
          <button 
            onClick={() => updateField("showPassage", true)}
            className={cn(
              "p-6 rounded-2xl border-2 text-left transition-all",
              questionData.showPassage ? "border-indigo-500 bg-indigo-50/50 shadow-md" : "border-slate-100 hover:border-slate-200"
            )}
          >
            <FileText className={cn("h-8 w-8 mb-3", questionData.showPassage ? "text-indigo-600" : "text-slate-400")} />
            <h3 className="font-bold">Passage-Based</h3>
            <p className="text-xs text-slate-500">Linked to a reading text</p>
          </button>
        </div>
      </div>

      <div className="space-y-4 pt-4">
        <Label className="text-base font-bold">Question Type</Label>
        <div className="grid grid-cols-3 gap-3">
          {["multiple_choice", "true_false", "matching", "essay", "blank"].map((t) => (
            <button 
              key={t}
              onClick={() => {
                updateField("type", t);
                setCurrentStep(2); // Auto-progress to content
              }}
              className={cn(
                "p-3 rounded-xl border transition-all text-sm font-medium capitalize",
                questionData.type === t ? "bg-indigo-600 text-white border-indigo-600 shadow-sm" : "bg-white border-slate-200 hover:bg-slate-50"
              )}
            >
              {t.replace("_", " ")}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const Step2 = () => (
    <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
      {questionData.showPassage && (
        <div className="space-y-2">
          <Label className="text-xs font-bold uppercase text-slate-500">Reading Passage</Label>
          <Textarea 
            value={questionData.passageContent}
            onChange={(e) => updateField("passageContent", e.target.value)}
            placeholder="Enter the reading passage here..."
            className="min-h-[200px] rounded-2xl border-slate-200 shadow-sm resize-none p-6 text-base leading-relaxed"
          />
        </div>
      )}
      
      <div className="space-y-2">
        <Label className="text-xs font-bold uppercase text-slate-500">Question Text</Label>
        <Textarea 
          ref={mainInputRef}
          value={questionData.text}
          onChange={(e) => updateField("text", e.target.value)}
          placeholder="What is the question?"
          className="min-h-[150px] text-xl font-medium rounded-2xl border-slate-200 shadow-sm p-6 resize-y transition-all"
        />
      </div>

      <div className="pt-2">
        <Button 
          variant="outline" 
          onClick={() => updateField("showImage", !questionData.showImage)}
          className="rounded-full border-dashed"
        >
          <ImageIcon className="h-4 w-4 mr-2" />
          {questionData.showImage ? "Remove Image" : "Add Reference Image"}
        </Button>
        
        {questionData.showImage && (
          <div className="mt-4 p-6 bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl relative group">
            {questionData.imagePreview ? (
              <div className="relative inline-block mx-auto">
                <img src={questionData.imagePreview} className="max-h-48 rounded-lg shadow-sm" alt="Preview" />
                <button onClick={() => updateField("imagePreview", null)} className="absolute -top-2 -right-2 p-1 bg-red-500 text-white rounded-full shadow-lg">
                  <X className="h-3 w-3" />
                </button>
              </div>
            ) : (
              <div className="text-center py-4">
                <input type="file" ref={fileInputRef} onChange={handleImageChange} className="hidden" accept="image/*" />
                <Button variant="secondary" onClick={() => fileInputRef.current?.click()}>Upload File</Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  const Step3 = () => {
    // Watch options length to focus the newest one
    useEffect(() => {
      if (currentStep === 3 && questionData.type === "multiple_choice") {
        const lastIdx = questionData.options.length - 1;
        const lastInput = document.getElementById(`opt-${lastIdx}`);
        if (lastInput && document.activeElement?.tagName !== "INPUT") {
           // Only focus if we aren't already in an input (prevents jumping during typing)
           // But actually if we just added it via Enter, we DO want to focus.
        }
        // Simplified: focus if the last one is empty and we have more than 2
        if (questionData.options[lastIdx]?.text === "" && questionData.options.length > 2) {
          lastInput?.focus();
        }
      }
    }, [questionData.options.length]);

    return (
      <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
        {questionData.type === "multiple_choice" || questionData.type === "true_false" ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <Label className="text-base font-bold">Answer Options</Label>
            <p className="text-xs text-slate-400">Click a row to mark as correct</p>
          </div>
          {questionData.options.map((opt, idx) => (
            <div 
              key={opt.id} 
              onClick={() => {
                const newOptions = questionData.options.map(o => ({ ...o, isCorrect: o.id === opt.id }));
                updateField("options", newOptions);
              }}
              className={cn(
                "group relative flex items-center gap-4 p-4 rounded-2xl border-2 cursor-pointer transition-all",
                opt.isCorrect ? "border-emerald-500 bg-emerald-50/30 shadow-md" : "border-slate-100 hover:border-slate-200"
              )}
            >
              <div className={cn(
                "h-6 w-6 rounded-full border-2 flex items-center justify-center flex-shrink-0",
                opt.isCorrect ? "bg-emerald-500 border-emerald-500" : "border-slate-300"
              )}>
                {opt.isCorrect && <Check className="h-3.5 w-3.5 text-white" />}
              </div>
              <div className="flex-1 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                <span className="text-sm font-bold text-slate-400">{String.fromCharCode(65 + idx)}.</span>
                <Input 
                  value={opt.text}
                  onChange={(e) => {
                    const newOptions = [...questionData.options];
                    newOptions[idx].text = e.target.value;
                    updateField("options", newOptions);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (idx < questionData.options.length - 1) {
                        document.getElementById(`opt-${idx+1}`)?.focus();
                      } else if (questionData.type === "multiple_choice") {
                        // Rapid add next option
                        const nextId = Date.now();
                        updateField("options", [...questionData.options, { id: nextId, text: "", isCorrect: false }]);
                        // Focus is handled by the useEffect watching options.length
                      }
                    }
                  }}
                  id={`opt-${idx}`}
                  placeholder="Type option text..."
                  className="border-none bg-transparent h-8 focus-visible:ring-0 px-0 text-base font-medium shadow-none w-full"
                />
              </div>
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={(e) => {
                  e.stopPropagation();
                  updateField("options", questionData.options.filter(o => o.id !== opt.id));
                }}
                className="h-8 w-8 opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
          <Button 
            variant="ghost" 
            onClick={() => updateField("options", [...questionData.options, { id: Date.now(), text: "", isCorrect: false }])}
            className="w-full h-12 rounded-2xl border-dashed border-2 text-slate-400 hover:text-indigo-600 hover:border-indigo-200"
          >
            <Plus className="h-4 w-4 mr-2" /> Add Option
          </Button>
        </div>
      ) : questionData.type === "matching" ? (
        <div className="grid grid-cols-2 gap-6">
          <div className="space-y-3">
            <Label className="font-bold text-slate-500 text-xs">LEFT ITEMS</Label>
            {questionData.leftItems.map((it, i) => (
              <Input key={i} value={it} onChange={(e) => {
                const arr = [...questionData.leftItems]; arr[i] = e.target.value; updateField("leftItems", arr);
              }} className="rounded-xl h-10" />
            ))}
          </div>
          <div className="space-y-3">
            <Label className="font-bold text-slate-500 text-xs">RIGHT ITEMS</Label>
            {questionData.rightItems.map((it, i) => (
              <Input key={i} value={it} onChange={(e) => {
                const arr = [...questionData.rightItems]; arr[i] = e.target.value; updateField("rightItems", arr);
              }} className="rounded-xl h-10" />
            ))}
          </div>
        </div>
      ) : (
        <div className="p-12 text-center border-2 border-dashed rounded-3xl text-slate-400">
          <Edit3 className="h-12 w-12 mx-auto mb-4 opacity-20" />
          <p>This question type uses the main question area for input.</p>
        </div>
      )}
    </div>
    );
  };

  const Step4 = () => (
    <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
      <div className="grid grid-cols-2 gap-6">
        <div className="space-y-2">
          <Label className="font-bold">Topic / Subject</Label>
          <Input 
            value={questionData.topicName}
            onChange={(e) => updateField("topicName", e.target.value)}
            placeholder="e.g. Biology"
            className="rounded-xl h-12"
          />
        </div>
        <div className="space-y-2">
          <Label className="font-bold">Difficulty</Label>
          <div className="flex bg-slate-100 p-1 rounded-xl">
            {["easy", "medium", "hard"].map(d => (
              <button
                key={d}
                onClick={() => updateField("difficulty", d)}
                className={cn(
                  "flex-1 py-2 text-xs font-bold capitalize rounded-lg transition-all",
                  questionData.difficulty === d ? "bg-white shadow-sm text-indigo-600" : "text-slate-500 hover:text-slate-700"
                )}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <Label className="font-bold">Points</Label>
          <Input 
            type="number"
            value={questionData.points}
            onChange={(e) => updateField("points", Number(e.target.value))}
            className="rounded-xl h-12"
          />
        </div>
      </div>
    </div>
  );

  const Step5 = () => (
    <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
      <div className="space-y-2">
        <Label className="text-base font-bold">Answer Explanation</Label>
        <p className="text-xs text-slate-500 mb-2">Explain why the correct answer is right. This helps students learn.</p>
        <Textarea 
          value={questionData.explanation}
          onChange={(e) => updateField("explanation", e.target.value)}
          placeholder="Enter explanation here..."
          className="min-h-[200px] rounded-2xl border-slate-200 shadow-sm p-6 text-base leading-relaxed"
        />
      </div>
    </div>
  );

  const Preview = () => (
    <div className="space-y-6 animate-in zoom-in-95 duration-300 bg-white p-8 rounded-3xl border shadow-xl">
      <div className="flex items-center justify-between border-b pb-4">
        <Badge variant="outline" className="capitalize">{questionData.difficulty}</Badge>
        <span className="text-sm font-bold text-indigo-600">{questionData.points} Points</span>
      </div>
      
      {questionData.showPassage && (
        <div className="p-6 bg-slate-50 rounded-2xl text-slate-700 italic border-l-4 border-indigo-200">
          {questionData.passageContent || "Passage content will appear here..."}
        </div>
      )}

      {questionData.showImage && questionData.imagePreview && (
        <img src={questionData.imagePreview} className="max-h-64 rounded-xl mx-auto shadow-md" alt="Question" />
      )}

      <h2 className="text-2xl font-bold text-slate-900 leading-tight">
        {questionData.text || "Question text will appear here..."}
      </h2>

      <div className="space-y-3">
        {questionData.options.map((o, i) => (
          <div key={i} className="p-4 rounded-xl border border-slate-200 bg-slate-50 font-medium flex items-center gap-4">
            <span className="h-6 w-6 rounded-full bg-white border flex items-center justify-center text-xs font-bold text-slate-400">
              {String.fromCharCode(65 + i)}
            </span>
            {o.text || `Option ${String.fromCharCode(65 + i)}`}
          </div>
        ))}
      </div>

      <div className="mt-8 p-6 bg-emerald-50 rounded-2xl border border-emerald-100">
        <h4 className="text-sm font-bold text-emerald-800 mb-2 flex items-center gap-2">
          <MessageSquare className="h-4 w-4" /> Correct Answer & Explanation
        </h4>
        <p className="font-bold text-slate-900 mb-2">
          Correct: {questionData.options.find(o => o.isCorrect)?.text || "None selected"}
        </p>
        <p className="text-sm text-slate-600 leading-relaxed">
          {questionData.explanation || "No explanation provided yet."}
        </p>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <div className="text-center space-y-4">
          <Loader2 className="h-12 w-12 animate-spin text-indigo-600 mx-auto" />
          <p className="font-bold text-slate-400">Loading Question Editor...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/50 flex flex-col font-sans selection:bg-indigo-100">
      {/* 1. Header with Progress */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-xl border-b border-slate-200/80 px-6 py-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => onCancel ? onCancel() : router.back()} className="rounded-full">
            <X className="h-5 w-5" />
          </Button>
          <div className="hidden sm:block w-48">
            <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase mb-1">
              <span>Progress</span>
              <span>Step {currentStep} / 5</span>
            </div>
            <Progress value={(currentStep / 5) * 100} className="h-1.5" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-slate-900">{isEditMode ? "Edit Question" : "New Question Builder"}</h1>
            <div className="flex items-center gap-2">
              {autoSaveStatus === "saving" && <p className="text-[10px] text-indigo-500 font-medium flex items-center gap-1"><Loader2 className="h-3 w-3 animate-spin" /> Auto-saving...</p>}
              {autoSaveStatus === "saved" && <p className="text-[10px] text-emerald-500 font-medium flex items-center gap-1"><Check className="h-3 w-3" /> All changes saved</p>}
              {autoSaveStatus === "idle" && <p className="text-[10px] text-slate-400 font-medium">Drafting Question</p>}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => setPreviewMode(!previewMode)}
            className="rounded-xl font-bold bg-white"
          >
            {previewMode ? <Edit3 className="h-4 w-4 mr-2" /> : <Eye className="h-4 w-4 mr-2" />}
            {previewMode ? "Back to Edit" : "Live Preview"}
          </Button>
          <Button 
            onClick={() => handleSave(true)} 
            disabled={saving}
            className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-md font-bold px-6"
          >
            {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
            Publish
          </Button>
        </div>
      </header>

      {/* 2. Main Area */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-12 pb-32">
        {previewMode ? (
          <Preview />
        ) : (
          <div className="space-y-8">
            <div className="flex items-center gap-4 mb-8 overflow-x-auto pb-2 scrollbar-hide">
              {[1, 2, 3, 4, 5].map(step => (
                <button
                  key={step}
                  onClick={() => setCurrentStep(step)}
                  className={cn(
                    "flex-shrink-0 flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all",
                    currentStep === step ? "bg-indigo-600 text-white shadow-lg" : "text-slate-400 hover:bg-slate-100"
                  )}
                >
                  <span className={cn(
                    "h-6 w-6 rounded-full flex items-center justify-center text-[10px]",
                    currentStep === step ? "bg-white/20" : "bg-slate-200"
                  )}>{step}</span>
                  <span className="text-xs">
                    {step === 1 && "Type"}
                    {step === 2 && "Content"}
                    {step === 3 && "Answers"}
                    {step === 4 && "Metadata"}
                    {step === 5 && "Explanation"}
                  </span>
                </button>
              ))}
            </div>

            {currentStep === 1 && <Step1 />}
            {currentStep === 2 && <Step2 />}
            {currentStep === 3 && <Step3 />}
            {currentStep === 4 && <Step4 />}
            {currentStep === 5 && <Step5 />}
          </div>
        )}
      </main>

      {/* 3. Sticky Bottom Actions */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white/80 backdrop-blur-lg border-t border-slate-200 z-50 flex items-center justify-center">
        <div className="max-w-4xl w-full flex items-center justify-between">
          <Button 
            variant="ghost" 
            onClick={() => setCurrentStep(Math.max(1, currentStep - 1))}
            disabled={currentStep === 1 || previewMode}
            className="rounded-xl font-bold"
          >
            <ChevronLeft className="h-4 w-4 mr-2" /> Previous
          </Button>
          
          <div className="flex items-center gap-2">
            {!previewMode && (
              <Button 
                variant="outline" 
                onClick={() => handleSave(false)} 
                disabled={saving}
                className="rounded-xl border-slate-200 font-bold"
              >
                Save Draft
              </Button>
            )}
            <Button 
              onClick={() => handleSave(true, true)} 
              disabled={saving}
              className="bg-slate-900 text-white hover:bg-slate-800 rounded-xl font-bold"
            >
              Save & Add Another <span className="ml-2 opacity-50 text-[10px] hidden sm:inline">Ctrl+Enter</span>
            </Button>
          </div>

          <Button 
            onClick={() => setCurrentStep(Math.min(5, currentStep + 1))}
            disabled={currentStep === 5 || previewMode}
            className={cn(
              "rounded-xl font-bold",
              currentStep < 5 ? "bg-indigo-600 text-white" : "bg-emerald-600 text-white"
            )}
          >
            {currentStep === 5 ? "Review" : "Next Step"} <ChevronRight className="h-4 w-4 ml-2" />
          </Button>
        </div>
      </div>
    </div>
  );
}

const Badge = ({ children, variant, className }: any) => (
  <span className={cn(
    "px-2 py-0.5 rounded-full text-[10px] font-bold",
    variant === "outline" ? "border border-slate-200 text-slate-500" : "bg-indigo-100 text-indigo-600",
    className
  )}>
    {children}
  </span>
);
