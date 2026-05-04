"use client";

import React, { useState, useRef, useEffect, useCallback, KeyboardEvent } from "react";
import { useRouter, useParams } from "next/navigation";
import { 
  questionApi, 
  topicApi, 
  examApi, 
  passageApi, 
  type Exam, 
  type Question, 
  type Passage,
} from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Save, Plus, Image as ImageIcon, FileText, Settings,
  ArrowLeft, Loader2, X, CheckCircle2
} from "lucide-react";
import { cn } from "@/lib/utils";

interface QuestionEditorProps {
  examId?: number | null;
  questionId?: number | null;
  inModal?: boolean;
  onSuccess?: () => void;
  onCancel?: () => void;
}

type QuestionType = "multiple_choice" | "true_false" | "essay" | "blank";

export default function QuestionEditor({
  examId: propExamId,
  questionId: propQuestionId,
  inModal,
  onSuccess,
  onCancel
}: QuestionEditorProps) {
  const router = useRouter();
  const params = useParams();
  const { user } = useAuthStore();

  // Determine IDs from props or URL params
  const examId = propExamId || (params?.id ? Number(params.id) : null);
  const questionId = propQuestionId || (params?.question_id ? Number(params.question_id) : null);
  const isEditMode = !!questionId;

  // Core State
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exam, setExam] = useState<Exam | null>(null);
  const [autoSaveStatus, setAutoSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showPassage, setShowPassage] = useState(false);
  const [showImage, setShowImage] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);

  // Form Data
  const [questionType, setQuestionType] = useState<QuestionType>("multiple_choice");
  const [questionText, setQuestionText] = useState("");
  const [explanation, setExplanation] = useState("");
  const [points, setPoints] = useState(1);
  const [topicName, setTopicName] = useState("");
  const [passageText, setPassageText] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  // Options - always 4 for MCQ by default
  const [options, setOptions] = useState([
    { id: 1, text: "", correct: false },
    { id: 2, text: "", correct: false },
    { id: 3, text: "", correct: false },
    { id: 4, text: "", correct: false },
  ]);

  const questionRef = useRef<HTMLTextAreaElement>(null);
  const optionRefs = useRef<(HTMLInputElement | null)[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Initialize
  useEffect(() => {
    fetchData();
  }, [examId, questionId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      
      if (examId) {
        const examData = await examApi.getById(examId);
        setExam(examData);
      }

      if (isEditMode && questionId) {
        const q = await questionApi.getById(questionId);
        setQuestionText(q.question_text);
        setQuestionType(q.question_type as QuestionType);
        setExplanation(q.explanation || "");
        setPoints(q.points || 1);
        setImagePreview(q.question_image || null);
        if (q.topic) setTopicName(q.topic.topic_name || "");
        if (q.passage) {
          setShowPassage(true);
          setPassageText(q.passage.content || "");
        }
        if (q.options && q.options.length > 0) {
          setOptions(q.options.map((opt: any, idx: number) => ({
            id: opt.id || idx + 1,
            text: opt.option_text || "",
            correct: opt.is_correct || false,
          })));
        }
      } else {
        // Load persisted settings
        const saved = localStorage.getItem('last_question_settings');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.topicName) setTopicName(parsed.topicName);
          if (parsed.points) setPoints(parsed.points);
        }
      }
    } catch (error) {
      console.error("Failed to fetch data:", error);
      toast.error("Failed to load editor data");
    } finally {
      setLoading(false);
    }
  };

  // Persist settings
  useEffect(() => {
    if (!loading) {
      localStorage.setItem('last_question_settings', JSON.stringify({
        topicName, points
      }));
    }
  }, [topicName, points, loading]);

  // Auto-focus on mount
  useEffect(() => {
    if (!loading && questionRef.current) {
      questionRef.current.focus();
    }
  }, [loading]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Skip if focus is on input/textarea and it's not a special key combo
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        // Ctrl+Enter to save and add next
        if (e.ctrlKey && e.key === 'Enter') {
          e.preventDefault();
          handleSave(true);
        }
        // Ctrl+D to duplicate (only in edit mode)
        if (e.ctrlKey && e.key === 'd' && isEditMode) {
          e.preventDefault();
          handleDuplicate();
        }
        return;
      }

      // Number keys 1-4 to select correct answer
      if (['1', '2', '3', '4'].includes(e.key)) {
        const idx = parseInt(e.key) - 1;
        if (idx < options.length) {
          setOptions(opts => opts.map((o, i) => ({ ...o, correct: i === idx })));
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown as any);
    return () => document.removeEventListener('keydown', handleKeyDown as any);
  }, [options, isEditMode]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image size must be under 5MB");
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      setImagePreview(reader.result as string);
      setShowImage(true);
    };
    reader.readAsDataURL(file);
  };

  const validate = () => {
    if (!questionText.trim()) {
      toast.error("Please enter question text");
      return false;
    }
    if (!topicName.trim()) {
      toast.error("Please enter a topic");
      return false;
    }
    if (questionType !== "essay" && !options.some(o => o.correct)) {
      toast.error("Please mark a correct answer");
      return false;
    }
    return true;
  };

  const handleSave = async (addAnother = false) => {
    if (!validate()) return;
    
    try {
      setSaving(true);
      setAutoSaveStatus("saving");

      const isAdmin = user?.role === "admin" || user?.role === "encoder";
      
      // Handle passage creation if needed
      let passageId = null;
      if (showPassage && passageText.trim()) {
        const passage = await passageApi.create({ content: passageText });
        passageId = passage.id;
      }

      const payload: any = {
        question_text: questionText,
        question_type: questionType,
        exam_id: examId,
        points,
        explanation: explanation || undefined,
        topic_name: topicName,
        passage_id: passageId || undefined,
        question_image: imagePreview || undefined,
        options: questionType === "essay" ? [] : options.map((o, idx) => ({
          option_text: o.text,
          is_correct: o.correct,
          order: idx
        }))
      };

      if (isEditMode) {
        await questionApi.update(questionId!, payload);
      } else if (isAdmin) {
        await questionApi.create(payload);
      } else {
        // For teachers
        const teacherApi = await import("@/lib/api");
        await teacherApi.teacherApi.addQuestionsToExam(examId!, { questions: [payload] });
      }

      setAutoSaveStatus("saved");
      toast.success(addAnother ? "Saved! Add next question." : "Question saved successfully");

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

  const handleDuplicate = async () => {
    if (!questionId) return;
    
    try {
      const q = await questionApi.getById(questionId);
      setQuestionText(q.question_text);
      setQuestionType(q.question_type as QuestionType);
      setExplanation(q.explanation || "");
      setPoints(q.points || 1);
      setImagePreview(q.question_image || null);
      if (q.options) {
        setOptions(q.options.map((opt: any, idx: number) => ({
          id: idx + 1,
          text: opt.option_text || "",
          correct: opt.is_correct || false,
        })));
      }
      
      // Navigate to create page for this exam
      router.push(`/admin/exams/${examId}/questions/create`);
    } catch (error) {
      toast.error("Failed to duplicate question");
    }
  };

  const resetForm = () => {
    setQuestionText("");
    setExplanation("");
    setImagePreview(null);
    setPassageText("");
    setShowPassage(false);
    setShowImage(false);
    setShowExplanation(false);
    setOptions([
      { id: 1, text: "", correct: false },
      { id: 2, text: "", correct: false },
      { id: 3, text: "", correct: false },
      { id: 4, text: "", correct: false },
    ]);
    if (questionRef.current) questionRef.current.focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (loading) {
    return (
      <div className="flex h-[600px] items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="h-10 w-10 animate-spin text-indigo-600 mx-auto" />
          <p className="text-slate-500 font-medium">Loading editor...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Sticky Header */}
      <div className="sticky top-0 z-40 bg-white border-b border-slate-200 px-4 py-2">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={() => onCancel ? onCancel() : router.back()}
              className="rounded-full hover:bg-slate-100"
            >
              <ArrowLeft className="h-5 w-5 text-slate-600" />
            </Button>
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                {isEditMode ? "Edit Question" : "New Question"}
              </h1>
              {exam && (
                <p className="text-xs text-slate-500">
                  {exam.exam_title} • {exam.total_time} mins
                </p>
              )}
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            {autoSaveStatus === "saving" && (
              <span className="text-xs text-slate-400 flex items-center gap-1">
                <Loader2 className="h-3 w-3 animate-spin" /> Saving...
              </span>
            )}
            {autoSaveStatus === "saved" && (
              <span className="text-xs text-emerald-500 flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3" /> Saved
              </span>
            )}
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => onCancel ? onCancel() : router.back()}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button 
              onClick={() => handleSave(false)} 
              disabled={saving}
              className="bg-indigo-600 hover:bg-indigo-700"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
              Save
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* Inline Feature Actions */}
        <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setShowPassage(!showPassage)}
            className={cn(
              "px-3 py-1.5 text-xs font-medium rounded-lg transition-all",
              showPassage ? "bg-amber-100 text-amber-700" : "text-slate-500 hover:bg-slate-100"
            )}
          >
            <FileText className="h-3 w-3 inline mr-1" />
            Passage
          </button>
          <button
            type="button"
            onClick={() => setShowImage(!showImage)}
            className={cn(
              "px-3 py-1.5 text-xs font-medium rounded-lg transition-all",
              showImage && imagePreview ? "bg-indigo-100 text-indigo-700" : "text-slate-500 hover:bg-slate-100"
            )}
          >
            <ImageIcon className="h-3 w-3 inline mr-1" />
            Image
          </button>
          <button
            type="button"
            onClick={() => setShowExplanation(!showExplanation)}
            className={cn(
              "px-3 py-1.5 text-xs font-medium rounded-lg transition-all",
              showExplanation && explanation ? "bg-emerald-100 text-emerald-700" : "text-slate-500 hover:bg-slate-100"
            )}
          >
            <Plus className="h-3 w-3 inline mr-1" />
            Explanation
          </button>
          <button
            type="button"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className={cn(
              "px-3 py-1.5 text-xs font-medium rounded-lg transition-all",
              showAdvanced ? "bg-slate-800 text-white" : "text-slate-500 hover:bg-slate-100"
            )}
          >
            <Settings className="h-3 w-3 inline mr-1" />
            Advanced
          </button>
        </div>

        {/* Passage Section */}
        {showPassage && (
          <div className="animate-in fade-in slide-in-from-top-2 duration-200">
            <Textarea
              value={passageText}
              onChange={(e) => setPassageText(e.target.value)}
              placeholder="Enter passage text..."
              className="min-h-[100px] border-slate-200 focus-visible:ring-indigo-500 resize-none"
            />
          </div>
        )}

        {/* Image Upload */}
        {showImage && (
          <div className="animate-in fade-in slide-in-from-top-2 duration-200">
            {imagePreview ? (
              <div className="relative rounded-lg border border-slate-200 p-3 bg-slate-50">
                <img src={imagePreview} alt="Question" className="max-h-48 mx-auto object-contain" />
                <button
                  onClick={() => {
                    setImagePreview(null);
                    setShowImage(false);
                  }}
                  className="absolute top-2 right-2 p-1 bg-white rounded-full text-rose-500 hover:bg-rose-50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="h-24 rounded-lg border-2 border-dashed border-slate-200 flex items-center justify-center cursor-pointer hover:border-indigo-300 hover:bg-slate-50"
              >
                <span className="text-sm text-slate-500">Click to upload image</span>
              </div>
            )}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleImageChange}
              accept="image/*"
              className="hidden"
            />
          </div>
        )}

        {/* Question Input - PRIMARY FOCUS */}
        <div>
          <Textarea
            ref={questionRef}
            value={questionText}
            onChange={(e) => setQuestionText(e.target.value)}
            placeholder="Type your question here..."
            className="min-h-[100px] text-base border-slate-200 focus-visible:ring-indigo-500 resize-none"
          />
        </div>

        {/* Answers Section */}
        {questionType !== "essay" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                Answer Options
              </span>
              <span className="text-xs text-slate-400">
                Press 1-4 to select correct answer
              </span>
            </div>
            <div className="space-y-2">
              {options.map((opt, idx) => (
                <div
                  key={opt.id}
                  className={cn(
                    "flex items-center gap-3 p-3 rounded-lg border transition-all",
                    opt.correct ? "bg-emerald-50 border-emerald-200" : "border-slate-200 hover:border-slate-300"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setOptions(opts => opts.map(o => ({ ...o, correct: o.id === opt.id })))}
                    className={cn(
                      "h-6 w-6 rounded-full border-2 flex items-center justify-center transition-all",
                      opt.correct ? "bg-emerald-500 border-emerald-500" : "border-slate-300 hover:border-indigo-400"
                    )}
                  >
                    {opt.correct && <div className="h-2 w-2 rounded-full bg-white" />}
                  </button>
                  <span className="text-xs font-medium text-slate-400 w-4">{String.fromCharCode(65 + idx)}.</span>
                  <Input
                    ref={el => optionRefs.current[idx] = el}
                    value={opt.text}
                    onChange={(e) => setOptions(opts => opts.map(o => o.id === opt.id ? { ...o, text: e.target.value } : o))}
                    placeholder={`Option ${String.fromCharCode(65 + idx)}...`}
                    className="border-none bg-transparent h-8 focus-visible:ring-0 px-0 text-sm font-medium"
                    onKeyDown={(e) => {
                      if (e.key === 'Tab' && e.shiftKey) {
                        e.preventDefault();
                        const prevIdx = idx > 0 ? idx - 1 : options.length - 1;
                        optionRefs.current[prevIdx]?.focus();
                      } else if (e.key === 'Tab') {
                        e.preventDefault();
                        const nextIdx = idx < options.length - 1 ? idx + 1 : 0;
                        optionRefs.current[nextIdx]?.focus();
                      }
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Explanation - Hidden by default */}
        {showExplanation && (
          <div className="animate-in fade-in slide-in-from-top-2 duration-200">
            <Textarea
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder="Explain the answer..."
              className="min-h-[80px] border-slate-200 focus-visible:ring-indigo-500 resize-none"
            />
          </div>
        )}

        {/* Advanced Settings - Collapsed by default */}
        {showAdvanced && (
          <div className="animate-in fade-in slide-in-from-top-2 duration-200 p-4 bg-slate-50 rounded-lg border border-slate-200 space-y-4">
            <h3 className="text-xs font-medium text-slate-600 uppercase tracking-wider">Advanced Settings</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-slate-500 block mb-1">Points</label>
                <Input
                  type="number"
                  min={1}
                  value={points}
                  onChange={(e) => setPoints(Number(e.target.value))}
                  className="h-9 text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-slate-500 block mb-1">Topic</label>
                <Input
                  value={topicName}
                  onChange={(e) => setTopicName(e.target.value)}
                  placeholder="e.g. Mathematics"
                  className="h-9 text-sm"
                />
              </div>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-200">
          <div className="text-xs text-slate-400">
            Ctrl + Enter to save • Ctrl + D to duplicate
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => handleSave(false)} disabled={saving}>
              Save
            </Button>
            <Button 
              onClick={() => handleSave(true)} 
              disabled={saving}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4 mr-1" />
              Save & Next
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}