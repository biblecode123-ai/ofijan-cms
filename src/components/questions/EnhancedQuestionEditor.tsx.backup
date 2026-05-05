"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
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
  Save, X, FileText, Image as ImageIcon, MessageSquare, Settings, Check, Loader2, Play
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";

interface EnhancedQuestionEditorProps {
  examId?: number | null;
  questionId?: number | null;
  inModal?: boolean;
  onSuccess?: () => void;
  onCancel?: () => void;
}

type QuestionType = "multiple_choice" | "true_false" | "essay" | "blank" | "matching";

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
  const questionId = propQuestionId || (params?.question_id ? Number(params.question_id) : null);
  const isEditMode = !!questionId;

  // --- Core State ---
  const [loading, setLoading] = useState(isEditMode);
  const [saving, setSaving] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState<"idle" | "saving" | "saved">("idle");

  const [questionText, setQuestionText] = useState("");
  const [options, setOptions] = useState([
    { id: 1, text: "", isCorrect: true },
    { id: 2, text: "", isCorrect: false },
    { id: 3, text: "", isCorrect: false },
    { id: 4, text: "", isCorrect: false },
  ]);
  
  const [leftItems, setLeftItems] = useState<string[]>(["", "", ""]);
  const [rightItems, setRightItems] = useState<string[]>(["", "", ""]);
  
  // Advanced Fields
  const [questionType, setQuestionType] = useState<QuestionType>("multiple_choice");
  const [points, setPoints] = useState(1);
  const [topicName, setTopicName] = useState("");
  const [explanation, setExplanation] = useState("");
  const [passageContent, setPassageContent] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  // UI Toggles
  const [showPassage, setShowPassage] = useState(false);
  const [showImage, setShowImage] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const questionRef = useRef<HTMLTextAreaElement>(null);

  // --- Initialization ---
  useEffect(() => {
    if (isEditMode && questionId) {
      loadQuestion();
    } else {
      // Auto-focus on load
      if (questionRef.current) {
        questionRef.current.focus();
      }
      
      const saved = localStorage.getItem("last_question_settings");
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (parsed.topicName) setTopicName(parsed.topicName);
          if (parsed.points) setPoints(parsed.points);
          if (parsed.questionType) setQuestionType(parsed.questionType);
        } catch(e) {}
      }
    }
  }, [isEditMode, questionId]);

  // Persist settings
  useEffect(() => {
    if (!loading) {
      localStorage.setItem("last_question_settings", JSON.stringify({ topicName, points, questionType }));
    }
  }, [topicName, points, questionType, loading]);

  const loadQuestion = async () => {
    try {
      setLoading(true);
      const q = await questionApi.getById(questionId!);
      setQuestionText(q.question_text || "");
      setQuestionType((q.question_type as QuestionType) || "multiple_choice");
      setPoints(q.points || 1);
      if (q.topic) setTopicName(q.topic.topic_name || "");
      
      if (q.explanation) {
        setExplanation(q.explanation);
        setShowExplanation(true);
      }
      if (q.question_image) {
        setImagePreview(q.question_image);
        setShowImage(true);
      }
      if (q.passage_id) {
        const passageData = await passageApi.getById(q.passage_id);
        if (passageData && passageData.content) {
          setPassageContent(passageData.content);
          setShowPassage(true);
        }
      }

      if (q.options && q.options.length > 0) {
        setOptions(q.options.map((opt: any, idx: number) => ({
          id: opt.id || idx + 1,
          text: opt.option_text || "",
          isCorrect: opt.is_correct || false
        })));
      }

      if (q.matching_pairs && q.matching_pairs.length > 0) {
        setLeftItems(q.matching_pairs.map((p: any) => p.left_item || ""));
        setRightItems(q.matching_pairs.map((p: any) => p.right_item || ""));
      }
    } catch (error) {
      toast.error("Failed to load question.");
    } finally {
      setLoading(false);
    }
  };

  // --- Handlers ---
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setImagePreview(reader.result as string);
      setShowImage(true);
    };
    reader.readAsDataURL(file);
  };

  const setCorrectOption = (id: number) => {
    setOptions(options.map(opt => ({ ...opt, isCorrect: opt.id === id })));
  };

  const validate = () => {
    if (!questionText.trim()) {
      toast.error("Question text is required.");
      questionRef.current?.focus();
      return false;
    }
    if (questionType === "multiple_choice" || questionType === "true_false") {
      const hasCorrect = options.some(o => o.isCorrect);
      if (!hasCorrect) {
        toast.error("Please mark a correct answer.");
        return false;
      }
    }
    if (questionType === "matching") {
      const validPairsCount = Math.min(
        leftItems.filter(item => item.trim() !== "").length,
        rightItems.filter(item => item.trim() !== "").length
      );
      if (validPairsCount < 2) {
        toast.error("Please provide at least 2 matching pairs.");
        return false;
      }
    }
    return true;
  };

  const saveQuestion = async (addAnother = false) => {
    if (!validate()) return;
    try {
      setSaving(true);
      setAutoSaveStatus("saving");

      let passageId = null;
      if (showPassage && passageContent.trim()) {
        const p = await passageApi.create({ content: passageContent });
        passageId = p.id;
      }

      let matching_pairs: any[] = [];
      if (questionType === "matching") {
        const maxLength = Math.max(leftItems.length, rightItems.length);
        for (let i = 0; i < maxLength; i++) {
          if (leftItems[i] || rightItems[i]) {
            matching_pairs.push({
              left_item: leftItems[i] || "",
              right_item: rightItems[i] || ""
            });
          }
        }
      }

      const payload = {
        question_text: questionText,
        question_type: questionType,
        exam_id: examId ?? undefined,
        points: points || 1,
        explanation: showExplanation ? explanation : "",
        topic_name: topicName,
        passage_id: passageId ?? undefined,
        question_image: showImage && imagePreview ? imagePreview : undefined,
        options: ((questionType === "essay" || questionType === "matching") ? [] : options.map((o, idx) => ({
          option_text: o.text,
          is_correct: o.isCorrect,
          order: idx
        }))) as any,
        matching_pairs: questionType === "matching" ? matching_pairs : undefined
      };

      const isAdmin = user?.role === "admin" || user?.role === "encoder";

      if (isEditMode) {
        await questionApi.update(questionId!, payload);
      } else if (isAdmin) {
        await questionApi.create(payload);
      } else {
        await teacherApi.addQuestionsToExam(examId!, { questions: [payload] });
      }

      setAutoSaveStatus("saved");
      toast.success(addAnother ? "Saved! Ready for next." : "Question saved successfully.");

      if (addAnother) {
        resetForm();
      } else {
        onSuccess?.();
        if (!inModal) {
          const baseUrl = isAdmin ? "/admin" : "/teacher";
          router.push(`${baseUrl}/exams/${examId}/questions`);
        }
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to save question");
      setAutoSaveStatus("idle");
    } finally {
      setSaving(false);
      setTimeout(() => setAutoSaveStatus("idle"), 2000);
    }
  };

  const resetForm = () => {
    setQuestionText("");
    setOptions([
      { id: Date.now(), text: "", isCorrect: true },
      { id: Date.now()+1, text: "", isCorrect: false },
      { id: Date.now()+2, text: "", isCorrect: false },
      { id: Date.now()+3, text: "", isCorrect: false },
    ]);
    setLeftItems(["", "", ""]);
    setRightItems(["", "", ""]);
    setExplanation("");
    setImagePreview(null);
    setPassageContent("");
    setShowPassage(false);
    setShowImage(false);
    setShowExplanation(false);
    setShowAdvanced(false);
    if (questionRef.current) questionRef.current.focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDuplicate = () => {
    toast.info("Duplicated current question values.");
    // For duplicate we just don't reset the state and tell them it's ready to save as new.
    // To actually duplicate, they just need to press save. We are in a 'new' state logically 
    // but with filled values.
  };

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl/Cmd + Enter -> Save & Next
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        saveQuestion(true);
      }
      // Ctrl/Cmd + D -> Duplicate
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        handleDuplicate();
      }
      // Alt + 1-4 -> Select correct option
      if (e.altKey && ["1","2","3","4"].includes(e.key)) {
        e.preventDefault();
        const index = parseInt(e.key) - 1;
        if (options[index]) {
          setCorrectOption(options[index].id);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [options, questionText, topicName, passageContent, explanation, showPassage, showImage, showExplanation]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/50 flex flex-col font-sans selection:bg-indigo-100 selection:text-indigo-900">
      {/* 1. Minimal Sticky Header */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-xl border-b border-slate-200/80 px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between shadow-sm transition-all duration-300">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => onCancel ? onCancel() : router.back()} className="rounded-full text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-sm font-bold text-slate-900">{isEditMode ? "Edit Question" : "Quick Add Question"}</h1>
            {autoSaveStatus === "saving" && <p className="text-[10px] text-indigo-500 font-medium flex items-center gap-1"><Loader2 className="h-3 w-3 animate-spin" /> Saving...</p>}
            {autoSaveStatus === "saved" && <p className="text-[10px] text-emerald-500 font-medium flex items-center gap-1"><Check className="h-3 w-3" /> Saved</p>}
            {autoSaveStatus === "idle" && <p className="text-[10px] text-slate-400 font-medium">Draft • Not saved</p>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => saveQuestion(false)} disabled={saving} className="hidden sm:flex rounded-xl font-semibold border-slate-200">
            Save Only
          </Button>
          <Button onClick={() => saveQuestion(true)} disabled={saving} className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-md font-semibold">
            {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Play className="h-4 w-4 mr-2" />}
            Save & Next <span className="hidden sm:inline opacity-70 ml-2 text-[10px] font-normal border border-white/20 rounded px-1">Ctrl+Enter</span>
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-8 space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
        
        {/* Conditional: Passage Section */}
        {showPassage && (
          <div className="animate-in fade-in slide-in-from-top-2">
            <div className="flex items-center justify-between mb-2">
              <Label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-1"><FileText className="h-3 w-3" /> Reading Passage</Label>
              <Button variant="ghost" size="icon" className="h-6 w-6 rounded-full text-slate-400 hover:text-red-500 hover:bg-red-50" onClick={() => { setShowPassage(false); setPassageContent(""); }}>
                <X className="h-3 w-3" />
              </Button>
            </div>
            <Textarea 
              placeholder="Paste passage content here..." 
              value={passageContent}
              onChange={(e) => setPassageContent(e.target.value)}
              className="min-h-[120px] bg-white border-slate-200 shadow-sm focus-visible:ring-indigo-500 rounded-xl resize-none"
            />
          </div>
        )}

        {/* 2. Question Section (Primary) */}
        <div className="space-y-2 group">
          <Textarea 
            ref={questionRef}
            placeholder="Type your question here..." 
            value={questionText}
            onChange={(e) => setQuestionText(e.target.value)}
            className="min-h-[140px] text-lg sm:text-2xl font-medium bg-white border-slate-200 shadow-sm hover:shadow-md focus-visible:ring-indigo-500 focus-visible:ring-2 focus-visible:border-indigo-500 rounded-2xl p-5 sm:p-8 resize-y transition-all duration-300 placeholder:text-slate-300 leading-relaxed"
          />
        </div>

        {/* Conditional: Image Upload */}
        {showImage && (
          <div className="animate-in fade-in slide-in-from-top-2 p-4 bg-slate-100 rounded-xl border border-slate-200 border-dashed relative">
            <Button variant="ghost" size="icon" className="absolute top-2 right-2 h-6 w-6 rounded-full bg-white/80 shadow-sm text-slate-500 hover:text-red-500" onClick={() => { setShowImage(false); setImagePreview(null); }}>
              <X className="h-3 w-3" />
            </Button>
            {imagePreview ? (
              <img src={imagePreview} alt="Preview" className="max-h-40 mx-auto rounded-lg object-contain bg-white p-1 shadow-sm" />
            ) : (
              <div className="text-center space-y-2 py-4">
                <ImageIcon className="h-8 w-8 text-slate-300 mx-auto" />
                <p className="text-xs font-medium text-slate-500">Click to upload reference image</p>
                <input type="file" ref={fileInputRef} onChange={handleImageChange} accept="image/*" className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
              </div>
            )}
          </div>
        )}

        {/* Matching Items Section */}
        {questionType === "matching" && (
          <div className="space-y-4 pt-2 animate-in fade-in slide-in-from-top-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
              {/* Left Items Column */}
              <div className="space-y-3 bg-slate-100/50 p-4 rounded-2xl border border-slate-200/60 shadow-sm">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200/80">
                  <h3 className="text-xs font-bold text-slate-500 tracking-wider">LEFT ITEMS</h3>
                  <Button 
                    type="button" 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => setLeftItems([...leftItems, ""])}
                    className="h-7 px-2 text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 text-xs rounded-full font-semibold"
                  >
                    + Add item
                  </Button>
                </div>
                {leftItems.map((item, idx) => (
                  <div key={`left-${idx}`} className="flex items-center gap-2 group/item">
                    <span className="text-xs font-bold text-slate-400 w-4 select-none">{idx + 1}.</span>
                    <Input
                      value={item}
                      onChange={(e) => {
                        const newItems = [...leftItems];
                        newItems[idx] = e.target.value;
                        setLeftItems(newItems);
                      }}
                      placeholder={`Left Item ${idx + 1}...`}
                      className="h-10 bg-white border-slate-200 shadow-sm focus-visible:ring-indigo-500 rounded-xl flex-1 text-sm transition-all"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setLeftItems(leftItems.filter((_, i) => i !== idx))}
                      className="h-8 w-8 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-full opacity-0 group-hover/item:opacity-100 transition-opacity flex-shrink-0"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>

              {/* Right Items Column */}
              <div className="space-y-3 bg-slate-100/50 p-4 rounded-2xl border border-slate-200/60 shadow-sm">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200/80">
                  <h3 className="text-xs font-bold text-slate-500 tracking-wider">RIGHT ITEMS</h3>
                  <Button 
                    type="button" 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => setRightItems([...rightItems, ""])}
                    className="h-7 px-2 text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 text-xs rounded-full font-semibold"
                  >
                    + Add item
                  </Button>
                </div>
                {rightItems.map((item, idx) => (
                  <div key={`right-${idx}`} className="flex items-center gap-2 group/item">
                    <span className="text-xs font-bold text-slate-400 w-4 select-none">{String.fromCharCode(65 + idx)}.</span>
                    <Input
                      value={item}
                      onChange={(e) => {
                        const newItems = [...rightItems];
                        newItems[idx] = e.target.value;
                        setRightItems(newItems);
                      }}
                      placeholder={`Right Item ${String.fromCharCode(65 + idx)}...`}
                      className="h-10 bg-white border-slate-200 shadow-sm focus-visible:ring-indigo-500 rounded-xl flex-1 text-sm transition-all"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setRightItems(rightItems.filter((_, i) => i !== idx))}
                      className="h-8 w-8 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-full opacity-0 group-hover/item:opacity-100 transition-opacity flex-shrink-0"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
            <p className="text-[11px] text-slate-500 text-center font-medium">Items on the same row will be paired together as correct matches. Extra items will be used as distractors.</p>
          </div>
        )}

        {/* 3. Answers Section */}
        {questionType !== "essay" && questionType !== "matching" && (
          <div className="space-y-3 pt-2">
            {options.map((opt, idx) => (
              <div key={opt.id} className={cn(
                "group relative flex items-center gap-4 p-3 pr-5 rounded-2xl border-2 transition-all duration-300 bg-white overflow-hidden",
                opt.isCorrect 
                  ? "border-emerald-500 bg-emerald-50/30 shadow-[0_4px_20px_-4px_rgba(16,185,129,0.2)] transform scale-[1.01]" 
                  : "border-slate-200 hover:border-indigo-300 hover:shadow-md hover:bg-slate-50/50"
              )}>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setCorrectOption(opt.id)}
                  title={opt.isCorrect ? "Correct Answer" : "Mark as Correct"}
                  className={cn(
                    "flex-shrink-0 h-8 w-8 rounded-full border-2 flex items-center justify-center transition-all duration-300 transform",
                    opt.isCorrect ? "bg-emerald-500 border-emerald-500 scale-110 shadow-sm" : "border-slate-300 group-hover:border-indigo-400 bg-white hover:scale-105"
                  )}
                >
                  {opt.isCorrect && <Check className="h-4 w-4 text-white" />}
                </button>
                <div className="flex-1 flex items-center gap-3">
                  <span className={cn(
                    "text-sm font-bold select-none w-5 text-center transition-colors",
                    opt.isCorrect ? "text-emerald-600" : "text-slate-400 group-hover:text-indigo-400"
                  )}>
                    {String.fromCharCode(65 + idx)}.
                  </span>
                  <Input 
                    value={opt.text}
                    onChange={(e) => setOptions(options.map(o => o.id === opt.id ? { ...o, text: e.target.value } : o))}
                    placeholder={`Type option ${String.fromCharCode(65 + idx)}...`}
                    className={cn(
                      "border-none bg-transparent h-12 focus-visible:ring-0 px-0 text-base font-medium shadow-none w-full transition-colors",
                      opt.isCorrect ? "text-emerald-900 placeholder:text-emerald-300" : "text-slate-700"
                    )}
                  />
                </div>
                {/* Keyboard hint shown only on hover/focus */}
                <div className="opacity-0 group-hover:opacity-100 transition-opacity hidden sm:block">
                  <span className="text-[10px] font-bold text-slate-300 bg-slate-50 px-1.5 py-0.5 rounded">Alt+{idx+1}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Conditional: Explanation */}
        {showExplanation && (
          <div className="animate-in fade-in slide-in-from-top-2 pt-2">
            <div className="flex items-center justify-between mb-2">
              <Label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-1"><MessageSquare className="h-3 w-3" /> Explanation</Label>
              <Button variant="ghost" size="icon" className="h-6 w-6 rounded-full text-slate-400 hover:text-red-500 hover:bg-red-50" onClick={() => { setShowExplanation(false); setExplanation(""); }}>
                <X className="h-3 w-3" />
              </Button>
            </div>
            <Textarea 
              placeholder="Explain why the answer is correct..." 
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              className="min-h-[80px] bg-white border-slate-200 shadow-sm focus-visible:ring-indigo-500 rounded-xl resize-none text-sm"
            />
          </div>
        )}

        {/* Conditional: Advanced Settings */}
        {showAdvanced && (
          <Card className="p-4 bg-slate-50 border-slate-200 shadow-none rounded-xl animate-in fade-in slide-in-from-top-2">
            <div className="flex items-center justify-between mb-4">
              <Label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-1"><Settings className="h-3 w-3" /> Advanced Settings</Label>
              <Button variant="ghost" size="icon" className="h-6 w-6 rounded-full text-slate-400 hover:text-red-500 hover:bg-red-50" onClick={() => setShowAdvanced(false)}>
                <X className="h-3 w-3" />
              </Button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-600">Question Type</Label>
                <select 
                  value={questionType}
                  onChange={(e) => setQuestionType(e.target.value as QuestionType)}
                  className="w-full h-9 rounded-lg border-slate-200 bg-white text-sm focus:ring-indigo-500 focus:border-indigo-500"
                >
                  <option value="multiple_choice">Multiple Choice</option>
                  <option value="true_false">True / False</option>
                  <option value="essay">Essay / Written</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-600">Points</Label>
                <Input 
                  type="number" 
                  min={1} 
                  value={points} 
                  onChange={(e) => setPoints(Number(e.target.value))}
                  className="h-9 bg-white"
                />
              </div>
              <div className="space-y-1.5 col-span-2 sm:col-span-1">
                <Label className="text-xs font-semibold text-slate-600">Topic / Subject</Label>
                <Input 
                  placeholder="e.g. Algebra" 
                  value={topicName} 
                  onChange={(e) => setTopicName(e.target.value)}
                  className="h-9 bg-white"
                />
              </div>
            </div>
          </Card>
        )}

        {/* 4. Inline Feature Actions */}
        <div className="flex flex-wrap items-center gap-2 pt-4">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => setShowPassage(true)} 
            className={cn("rounded-full border-dashed border-slate-300 text-slate-500 hover:text-indigo-600 hover:border-indigo-300 transition-colors", showPassage && "hidden")}
          >
            <FileText className="h-3.5 w-3.5 mr-1.5" /> + Passage
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => setShowImage(true)} 
            className={cn("rounded-full border-dashed border-slate-300 text-slate-500 hover:text-indigo-600 hover:border-indigo-300 transition-colors", showImage && "hidden")}
          >
            <ImageIcon className="h-3.5 w-3.5 mr-1.5" /> + Image
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => setShowExplanation(true)} 
            className={cn("rounded-full border-dashed border-slate-300 text-slate-500 hover:text-indigo-600 hover:border-indigo-300 transition-colors", showExplanation && "hidden")}
          >
            <MessageSquare className="h-3.5 w-3.5 mr-1.5" /> + Explanation
          </Button>
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => setShowAdvanced(true)} 
            className={cn("rounded-full text-slate-400 hover:text-slate-700 ml-auto", showAdvanced && "hidden")}
          >
            <Settings className="h-3.5 w-3.5 mr-1.5" /> Advanced
          </Button>
        </div>

      </main>
    </div>
  );
}
