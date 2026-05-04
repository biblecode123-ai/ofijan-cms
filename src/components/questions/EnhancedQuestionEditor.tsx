"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { 
  questionApi, 
  topicApi, 
  examApi, 
  questionOptionApi, 
  passageApi, 
  teacherApi,
  type Exam, 
  type Question, 
  type QuestionOption, 
  type Passage,
  type Topic
} from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Save, Plus, Image as ImageIcon, FileText, Settings,
  CheckCircle2, ArrowLeft, Loader2, X, HelpCircle, AlignLeft, ListChecks, Eye,
  SquareStack, Shuffle, RotateCcw, AlertCircle, BookOpen, Trash2, ArrowRight,
  Sparkles
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { InstructionManager } from "@/components/admin/InstructionManager";

interface EnhancedQuestionEditorProps {
  examId?: number | null;
  questionId?: number | null;
  inModal?: boolean;
  onSuccess?: () => void;
  onCancel?: () => void;
}

type QuestionType = "multiple_choice" | "true_false" | "essay" | "blank" | "matching";

interface MatchingQuestion {
  id: number;
  question_text: string;
  image_preview?: string | null;
  topic_name?: string;
  explanation?: string;
}

interface GlobalOption {
  id: number;
  option_text: string;
  letter: string;
}

const QUESTION_TYPES: { value: QuestionType; label: string; icon: React.ElementType; color: string }[] = [
  { value: "multiple_choice", label: "Multiple Choice", icon: ListChecks, color: "text-blue-600" },
  { value: "true_false", label: "True / False", icon: CheckCircle2, color: "text-emerald-600" },
  { value: "blank", label: "Fill in Blank", icon: HelpCircle, color: "text-amber-600" },
  { value: "matching", label: "Matching Pairs", icon: SquareStack, color: "text-purple-600" },
  { value: "essay", label: "Essay / Written", icon: AlignLeft, color: "text-rose-600" },
];

export default function EnhancedQuestionEditor({
  examId: propExamId,
  questionId: propQuestionId,
  inModal,
  onSuccess,
  onCancel
}: EnhancedQuestionEditorProps) {
  const router = useRouter();
  const params = useParams();
  const { user } = useAuthStore();

  const examId = propExamId || (params?.id ? Number(params.id) : null);
  const questionId = propQuestionId || (params?.question_id ? Number(params.question_id) : null);
  const isEditMode = !!questionId;

  // --- State ---
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exam, setExam] = useState<Exam | null>(null);
  const [autoSaveStatus, setAutoSaveStatus] = useState<"idle" | "saving" | "saved">("idle");

  // Core Form Data
  const [questionType, setQuestionType] = useState<QuestionType>("multiple_choice");
  const [questionText, setQuestionText] = useState("");
  const [explanation, setExplanation] = useState("");
  const [points, setPoints] = useState(1);
  const [topicName, setTopicName] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  // Options (Standard types)
  const [options, setOptions] = useState<Partial<QuestionOption>[]>([
    { id: 1 as any, option_text: "", is_correct: false },
    { id: 2 as any, option_text: "", is_correct: false },
    { id: 3 as any, option_text: "", is_correct: false },
    { id: 4 as any, option_text: "", is_correct: false },
  ]);

  // Matching Specific State
  const [matchingStep, setMatchingStep] = useState<"questions" | "options" | "answers">("questions");
  const [matchingQuestions, setMatchingQuestions] = useState<MatchingQuestion[]>([
    { id: Date.now(), question_text: "" },
    { id: Date.now() + 1, question_text: "" },
  ]);
  const [globalOptions, setGlobalOptions] = useState<GlobalOption[]>([
    { id: Date.now() + 2, option_text: "", letter: "A" },
    { id: Date.now() + 3, option_text: "", letter: "B" },
    { id: Date.now() + 4, option_text: "", letter: "C" },
    { id: Date.now() + 5, option_text: "", letter: "D" },
  ]);
  const [correctAnswers, setCorrectAnswers] = useState<Map<number, string>>(new Map());

  // Passage State
  const [isPassageBased, setIsPassageBased] = useState(false);
  const [passages, setPassages] = useState<Passage[]>([]);
  const [selectedPassageId, setSelectedPassageId] = useState<number | "new" | null>(null);
  const [newPassageContent, setNewPassageContent] = useState("");
  const [loadingPassages, setLoadingPassages] = useState(false);

  // UI States
  const [showPreview, setShowPreview] = useState(false);
  const [activeTab, setActiveTab] = useState("content");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const questionRef = useRef<HTMLTextAreaElement>(null);

  // --- Initialization ---
  useEffect(() => {
    fetchInitialData();
  }, [examId, questionId]);

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      
      // 1. Fetch Exam
      if (examId) {
        const examData = await examApi.getById(examId);
        setExam(examData);
      }

      // 2. Fetch Passages
      setLoadingPassages(true);
      const passageData = await passageApi.getAllSimple();
      setPassages(Array.isArray(passageData) ? passageData : passageData.data || []);
      setLoadingPassages(false);

      // 3. Fetch Question (Edit Mode)
      if (isEditMode && questionId) {
        const q = await questionApi.getById(questionId);
        setQuestionText(q.question_text);
        setQuestionType(q.question_type as QuestionType);
        setExplanation(q.explanation || "");
        setPoints(q.points || 1);
        setImagePreview(q.question_image || null);
        if (q.topic) setTopicName(q.topic.topic_name || "");
        if (q.passage_id) {
          setIsPassageBased(true);
          setSelectedPassageId(q.passage_id);
        }

        // Load options
        if (q.options && q.options.length > 0) {
          setOptions(q.options.map((opt: any) => ({
            id: opt.id,
            option_text: opt.option_text || "",
            is_correct: opt.is_correct || false,
          })));
        }
      } else {
        // Load persisted settings
        const saved = localStorage.getItem('last_question_settings');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.topicName) setTopicName(parsed.topicName);
          if (parsed.questionType) setQuestionType(parsed.questionType);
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
        topicName, questionType, points
      }));
    }
  }, [topicName, questionType, points, loading]);

  // Handle type changes
  useEffect(() => {
    if (questionType === "true_false") {
      setOptions([
        { id: 1 as any, option_text: "True", is_correct: false },
        { id: 2 as any, option_text: "False", is_correct: false },
      ]);
    } else if (questionType === "blank") {
      setOptions([{ id: 1 as any, option_text: "", is_correct: true }]);
    } else if (questionType === "multiple_choice" && options.length === 2 && options[0].option_text === "True") {
      setOptions([
        { id: 1 as any, option_text: "", is_correct: false },
        { id: 2 as any, option_text: "", is_correct: false },
        { id: 3 as any, option_text: "", is_correct: false },
        { id: 4 as any, option_text: "", is_correct: false },
      ]);
    }
  }, [questionType]);

  // --- Handlers ---

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const validate = () => {
    if (questionType !== "matching" && !questionText.trim()) {
      toast.error("Please enter question text");
      return false;
    }
    if (!topicName.trim()) {
      toast.error("Please enter a topic");
      return false;
    }
    if (questionType === "multiple_choice" || questionType === "true_false") {
      if (!options.some(o => o.is_correct)) {
        toast.error("Please mark a correct answer");
        return false;
      }
    }
    if (questionType === "matching") {
      const validQuestions = matchingQuestions.filter(q => q.question_text.trim());
      if (validQuestions.length === 0) {
        toast.error("Add at least one question in Column A");
        return false;
      }
      if (correctAnswers.size < validQuestions.length) {
        toast.error("Assign correct answers for all questions");
        return false;
      }
    }
    return true;
  };

  const handleSave = async (addAnother = false) => {
    if (!validate()) return;
    try {
      setSaving(true);
      setAutoSaveStatus("saving");

      let finalPassageId = isPassageBased ? (selectedPassageId === "new" ? null : selectedPassageId as number) : null;
      if (isPassageBased && selectedPassageId === "new") {
        const p = await passageApi.create({ content: newPassageContent });
        finalPassageId = p.id;
      }

      const isAdmin = user?.role === "admin" || user?.role === "encoder";

      if (questionType === "matching") {
        // Handle Matching (Bulk create style from old editor)
        const validOptions = globalOptions.filter(o => o.option_text.trim());
        const payload = matchingQuestions.filter(q => q.question_text.trim()).map(mq => ({
          question_text: mq.question_text,
          question_type: "matching",
          exam_id: examId,
          points: points,
          explanation: mq.explanation || explanation,
          topic_name: mq.topic_name || topicName,
          passage_id: finalPassageId,
          options: validOptions.map(o => ({
            option_text: o.option_text,
            is_correct: correctAnswers.get(mq.id) === o.letter
          }))
        }));

        if (isAdmin) {
          // Bulk creation logic or individual loop
          for (const qData of payload) {
            await questionApi.create(qData);
          }
        } else {
          await teacherApi.addQuestionsToExam(examId!, { questions: payload });
        }
      } else {
        // Handle Standard Types
        const payload: any = {
          question_text: questionText,
          question_type: questionType,
          exam_id: examId,
          points,
          explanation,
          topic_name: topicName,
          passage_id: finalPassageId,
          question_image: imagePreview || undefined,
          options: questionType === "essay" ? [] : options.map((o, idx) => ({
            option_text: o.option_text,
            is_correct: o.is_correct,
            order: idx
          }))
        };

        if (isEditMode) {
          await questionApi.update(questionId!, payload);
        } else if (isAdmin) {
          await questionApi.create(payload);
        } else {
          await teacherApi.addQuestionsToExam(examId!, { questions: [payload] });
        }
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

  const resetForm = () => {
    setQuestionText("");
    setExplanation("");
    setImagePreview(null);
    setMatchingStep("questions");
    setCorrectAnswers(new Map());
    // Keep topicName, questionType, points as per user preference
    if (questionRef.current) questionRef.current.focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // --- Matching Helpers ---
  const addMatchingQuestion = () => setMatchingQuestions([...matchingQuestions, { id: Date.now(), question_text: "" }]);
  const updateMatchingQuestion = (id: number, text: string) => setMatchingQuestions(matchingQuestions.map(q => q.id === id ? { ...q, question_text: text } : q));
  const removeMatchingQuestion = (id: number) => setMatchingQuestions(matchingQuestions.filter(q => q.id !== id));
  
  const addGlobalOption = () => {
    const nextLetter = String.fromCharCode(65 + globalOptions.length);
    setGlobalOptions([...globalOptions, { id: Date.now(), option_text: "", letter: nextLetter }]);
  };
  const updateGlobalOption = (id: number, text: string) => setGlobalOptions(globalOptions.map(o => o.id === id ? { ...o, option_text: text } : o));
  const removeGlobalOption = (id: number) => setGlobalOptions(globalOptions.filter(o => o.id !== id));

  const setCorrectMatching = (qId: number, letter: string) => {
    const next = new Map(correctAnswers);
    next.set(qId, letter);
    setCorrectAnswers(next);
  };

  if (loading) {
    return (
      <div className="flex h-[600px] items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="h-10 w-10 animate-spin text-[#594fb6] mx-auto" />
          <p className="text-slate-500 font-medium">Preparing Editor...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f9fafb]">
      {/* Header Bar */}
      <div className="sticky top-0 z-40 bg-white border-b border-slate-200 px-4 py-3 sm:px-6">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => onCancel ? onCancel() : router.back()} className="rounded-full hover:bg-slate-100">
              <ArrowLeft className="h-5 w-5 text-slate-600" />
            </Button>
            <div className="hidden sm:block">
              <h1 className="text-lg font-bold text-slate-900">{isEditMode ? "Edit Question" : "New Question"}</h1>
              <div className="flex items-center gap-2 mt-0.5">
                <Badge variant="outline" className="text-[10px] font-semibold bg-indigo-50 text-indigo-700 border-indigo-100 uppercase tracking-wider">
                  {exam?.exam_title || "Standalone"}
                </Badge>
                <span className="text-slate-300 text-xs">•</span>
                <span className="text-slate-500 text-xs">Section: Questions</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden md:flex items-center mr-4">
              {autoSaveStatus === "saving" && <span className="text-[10px] text-slate-400 animate-pulse flex items-center gap-1"><Loader2 className="h-3 w-3" /> Syncing...</span>}
              {autoSaveStatus === "saved" && <span className="text-[10px] text-emerald-500 flex items-center gap-1"><CheckCircle2 className="h-3 w-3" /> Changes saved</span>}
            </div>
            <Button variant="outline" size="sm" onClick={() => setShowPreview(true)} className="hidden sm:flex border-slate-200 text-slate-700 hover:bg-slate-50 font-medium">
              <Eye className="h-4 w-4 mr-2" />
              Preview
            </Button>
            <Button variant="outline" size="sm" onClick={() => onCancel ? onCancel() : router.back()} disabled={saving} className="text-slate-600 hover:text-slate-900 font-medium border-slate-200">
              Cancel
            </Button>
            <Button onClick={() => handleSave(false)} disabled={saving} className="bg-[#594fb6] hover:bg-[#4a41a0] text-white shadow-sm font-medium">
              {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
              Save
            </Button>
            <Button onClick={() => handleSave(true)} disabled={saving} className="hidden lg:flex bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm font-medium">
              <Plus className="h-4 w-4 mr-2" />
              Save & Next
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Main Content Area */}
          <div className="lg:col-span-8 space-y-6">
            
            {/* 1. Basic Settings Card */}
            <Card className="border-none shadow-[0_1px_3px_rgba(0,0,0,0.1)] overflow-hidden">
              <CardHeader className="bg-white border-b border-slate-100 py-4">
                <CardTitle className="text-base font-bold text-slate-800 flex items-center gap-2">
                  <div className="p-1.5 bg-indigo-50 rounded-lg">
                    <Settings className="h-4 w-4 text-indigo-600" />
                  </div>
                  Core Configuration
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Question Type</Label>
                    <Select value={questionType} onValueChange={(v) => setQuestionType(v as QuestionType)}>
                      <SelectTrigger className="h-11 bg-[#fcfdfe] border-slate-200 focus:ring-indigo-500 rounded-xl transition-all hover:border-slate-300">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-slate-200 shadow-xl">
                        {QUESTION_TYPES.map((t) => {
                          const Icon = t.icon;
                          return (
                            <SelectItem key={t.value} value={t.value} className="py-2.5">
                              <div className="flex items-center gap-3">
                                <div className={cn("p-1.5 rounded-lg bg-slate-50", t.color)}>
                                  <Icon className="h-4 w-4" />
                                </div>
                                <span className="font-medium text-slate-700">{t.label}</span>
                              </div>
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Points</Label>
                      <Input 
                        type="number" 
                        min={1} 
                        value={points} 
                        onChange={(e) => setPoints(Number(e.target.value))}
                        className="h-11 bg-[#fcfdfe] border-slate-200 rounded-xl focus-visible:ring-indigo-500 transition-all"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Topic</Label>
                      <Input 
                        placeholder="e.g. Mathematics" 
                        value={topicName} 
                        onChange={(e) => setTopicName(e.target.value)}
                        className="h-11 bg-[#fcfdfe] border-slate-200 rounded-xl focus-visible:ring-indigo-500 transition-all"
                      />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 2. Content Card (Changes based on type) */}
            <Card className="border-none shadow-[0_1px_3px_rgba(0,0,0,0.1)]">
              <CardContent className="p-0">
                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                  <div className="px-6 border-b border-slate-100 flex items-center justify-between bg-white">
                    <TabsList className="bg-transparent h-14 p-0 gap-8">
                      <TabsTrigger value="content" className="rounded-none border-b-2 border-transparent data-[state=active]:border-indigo-600 data-[state=active]:bg-transparent data-[state=active]:shadow-none text-slate-500 data-[state=active]:text-indigo-600 font-bold text-sm px-0 transition-all">
                        {questionType === "matching" ? "Matching Pairs" : "Question & Options"}
                      </TabsTrigger>
                      <TabsTrigger value="explanation" className="rounded-none border-b-2 border-transparent data-[state=active]:border-indigo-600 data-[state=active]:bg-transparent data-[state=active]:shadow-none text-slate-500 data-[state=active]:text-indigo-600 font-bold text-sm px-0 transition-all">
                        Explanation
                      </TabsTrigger>
                      <TabsTrigger value="passage" className={cn("rounded-none border-b-2 border-transparent data-[state=active]:border-indigo-600 data-[state=active]:bg-transparent data-[state=active]:shadow-none text-slate-500 data-[state=active]:text-indigo-600 font-bold text-sm px-0 transition-all", isPassageBased && "text-amber-600 border-amber-600 data-[state=active]:border-amber-600 data-[state=active]:text-amber-600")}>
                        {isPassageBased ? "Linked Passage" : "Attach Passage"}
                      </TabsTrigger>
                    </TabsList>
                    <div className="hidden sm:flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-indigo-400" />
                      <span className="text-[11px] text-slate-400 font-medium italic">Rich editor active</span>
                    </div>
                  </div>

                  <TabsContent value="content" className="p-6 m-0">
                    {questionType !== "matching" ? (
                      <div className="space-y-8">
                        {/* Question Input */}
                        <div className="space-y-3">
                          <Label className="text-xs font-bold text-slate-400 uppercase">The Question</Label>
                          <Textarea 
                            ref={questionRef}
                            value={questionText}
                            onChange={(e) => setQuestionText(e.target.value)}
                            placeholder="Describe what needs to be answered..."
                            className="min-h-[120px] text-lg font-medium border-slate-100 bg-[#f8fafc] focus-visible:ring-indigo-500 rounded-2xl resize-none p-4"
                          />
                        </div>

                        {/* Options Input */}
                        {questionType !== "essay" && (
                          <div className="space-y-4">
                            <div className="flex items-center justify-between">
                              <Label className="text-xs font-bold text-slate-400 uppercase">Answer Options</Label>
                              <span className="text-[10px] text-slate-400 font-medium">Select the correct radio button</span>
                            </div>
                            
                            <div className="grid grid-cols-1 gap-3">
                              {options.map((opt, idx) => (
                                <div key={opt.id} className={cn(
                                  "flex items-center gap-4 p-3 rounded-2xl border transition-all duration-200",
                                  opt.is_correct ? "bg-emerald-50/50 border-emerald-200 shadow-sm" : "bg-white border-slate-100 hover:border-slate-200"
                                )}>
                                  <button
                                    type="button"
                                    onClick={() => setOptions(options.map(o => ({ ...o, is_correct: o.id === opt.id })))}
                                    className={cn(
                                      "h-6 w-6 rounded-full border-2 flex items-center justify-center transition-all",
                                      opt.is_correct ? "bg-emerald-500 border-emerald-500" : "border-slate-300 hover:border-indigo-400"
                                    )}
                                  >
                                    {opt.is_correct && <div className="h-2 w-2 rounded-full bg-white" />}
                                  </button>
                                  <div className="flex-1 flex items-center gap-2">
                                    <span className="text-xs font-bold text-slate-400 w-4">{String.fromCharCode(65 + idx)}.</span>
                                    <Input 
                                      value={opt.option_text}
                                      onChange={(e) => setOptions(options.map(o => o.id === opt.id ? { ...o, option_text: e.target.value } : o))}
                                      placeholder={`Option ${String.fromCharCode(65 + idx)}...`}
                                      className="border-none bg-transparent h-8 focus-visible:ring-0 px-0 text-sm font-medium text-slate-700"
                                    />
                                  </div>
                                  {options.length > 2 && (
                                    <Button variant="ghost" size="icon" onClick={() => setOptions(options.filter(o => o.id !== opt.id))} className="h-8 w-8 text-slate-300 hover:text-rose-500">
                                      <X className="h-4 w-4" />
                                    </Button>
                                  )}
                                </div>
                              ))}
                              {options.length < 6 && questionType === "multiple_choice" && (
                                <Button variant="outline" onClick={() => setOptions([...options, { id: Date.now() as any, option_text: "", is_correct: false }])} className="h-11 border-dashed border-slate-200 rounded-2xl text-slate-500 hover:text-indigo-600 hover:border-indigo-300 transition-all">
                                  <Plus className="h-4 w-4 mr-2" />
                                  Add Option
                                </Button>
                              )}
                            </div>
                          </div>
                        )}

                        {questionType === "essay" && (
                          <div className="p-8 border-2 border-dashed border-slate-100 rounded-3xl bg-slate-50/50 text-center">
                            <AlignLeft className="h-10 w-10 text-slate-300 mx-auto mb-3" />
                            <h3 className="text-sm font-bold text-slate-600">Open-Ended Question</h3>
                            <p className="text-xs text-slate-400 mt-1 max-w-[280px] mx-auto">Students will provide a free-text response. You can add a rubric in the explanation tab.</p>
                          </div>
                        )}
                      </div>
                    ) : (
                      /* MATCHING PAIRS - ENHANCED UI */
                      <div className="space-y-6">
                        
                        {/* Stepper Header */}
                        <div className="flex items-center justify-between bg-slate-50 p-2 rounded-2xl border border-slate-100">
                          {[
                            { id: "questions", label: "Column A", icon: FileText },
                            { id: "options", label: "Column B", icon: ListChecks },
                            { id: "answers", label: "Assign Key", icon: CheckCircle2 },
                          ].map((step, idx) => (
                            <button
                              key={step.id}
                              onClick={() => setMatchingStep(step.id as any)}
                              className={cn(
                                "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all",
                                matchingStep === step.id 
                                  ? "bg-white text-indigo-600 shadow-sm" 
                                  : "text-slate-400 hover:text-slate-600"
                              )}
                            >
                              <step.icon className="h-3.5 w-3.5" />
                              {step.label}
                            </button>
                          ))}
                        </div>

                        {matchingStep === "questions" && (
                          <div className="space-y-4">
                            <div className="flex items-center justify-between">
                              <div>
                                <h3 className="text-sm font-bold text-slate-800">Left Side (Column A)</h3>
                                <p className="text-[11px] text-slate-500">List the unique items students need to match.</p>
                              </div>
                              <Button variant="outline" size="sm" onClick={addMatchingQuestion} className="h-8 rounded-lg border-indigo-100 text-indigo-600 hover:bg-indigo-50">
                                <Plus className="h-3.5 w-3.5 mr-1" /> Add Item
                              </Button>
                            </div>
                            <div className="grid grid-cols-1 gap-3">
                              {matchingQuestions.map((q, idx) => (
                                <div key={q.id} className="group relative bg-white border border-slate-100 rounded-2xl p-4 transition-all hover:border-slate-200 hover:shadow-sm">
                                  <div className="flex gap-4">
                                    <span className="text-[10px] font-bold text-slate-300 mt-3">{idx + 1}.</span>
                                    <div className="flex-1 space-y-3">
                                      <Textarea 
                                        value={q.question_text}
                                        onChange={(e) => updateMatchingQuestion(q.id, e.target.value)}
                                        placeholder="Enter Column A item..."
                                        className="border-none bg-transparent p-0 text-sm font-medium text-slate-700 min-h-[60px] focus-visible:ring-0 resize-none shadow-none"
                                      />
                                      <div className="flex items-center gap-3">
                                        <Input 
                                          placeholder="Topic (Optional)" 
                                          value={q.topic_name}
                                          onChange={(e) => setMatchingQuestions(matchingQuestions.map(mq => mq.id === q.id ? { ...mq, topic_name: e.target.value } : mq))}
                                          className="h-8 text-[10px] bg-slate-50 border-none rounded-lg w-1/3"
                                        />
                                        <Input 
                                          placeholder="Brief explanation (Optional)" 
                                          value={q.explanation}
                                          onChange={(e) => setMatchingQuestions(matchingQuestions.map(mq => mq.id === q.id ? { ...mq, explanation: e.target.value } : mq))}
                                          className="h-8 text-[10px] bg-slate-50 border-none rounded-lg flex-1"
                                        />
                                      </div>
                                    </div>
                                    <Button variant="ghost" size="icon" onClick={() => removeMatchingQuestion(q.id)} className="opacity-0 group-hover:opacity-100 h-8 w-8 text-slate-300 hover:text-rose-500 transition-all">
                                      <X className="h-4 w-4" />
                                    </Button>
                                  </div>
                                </div>
                              ))}
                            </div>
                            <div className="pt-4 flex justify-end">
                              <Button onClick={() => setMatchingStep("options")} className="bg-indigo-600 hover:bg-indigo-700 rounded-xl">
                                Continue to Options <ArrowRight className="h-4 w-4 ml-2" />
                              </Button>
                            </div>
                          </div>
                        )}

                        {matchingStep === "options" && (
                          <div className="space-y-4">
                            <div className="flex items-center justify-between">
                              <div>
                                <h3 className="text-sm font-bold text-slate-800">Right Side (Column B)</h3>
                                <p className="text-[11px] text-slate-500">Define the pool of answers students can choose from.</p>
                              </div>
                              <Button variant="outline" size="sm" onClick={addGlobalOption} className="h-8 rounded-lg border-indigo-100 text-indigo-600 hover:bg-indigo-50">
                                <Plus className="h-3.5 w-3.5 mr-1" /> Add Option
                              </Button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {globalOptions.map((o) => (
                                <div key={o.id} className="flex items-center gap-3 p-3 bg-white border border-slate-100 rounded-2xl">
                                  <div className="h-8 w-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-xs">
                                    {o.letter}
                                  </div>
                                  <Input 
                                    value={o.option_text}
                                    onChange={(e) => updateGlobalOption(o.id, e.target.value)}
                                    placeholder="Enter option..."
                                    className="border-none bg-transparent h-8 focus-visible:ring-0 text-sm font-medium"
                                  />
                                  <Button variant="ghost" size="icon" onClick={() => removeGlobalOption(o.id)} className="h-8 w-8 text-slate-200 hover:text-rose-500">
                                    <X className="h-4 w-4" />
                                  </Button>
                                </div>
                              ))}
                            </div>
                            <div className="pt-4 flex justify-between">
                              <Button variant="ghost" onClick={() => setMatchingStep("questions")} className="text-slate-500">Back</Button>
                              <Button onClick={() => setMatchingStep("answers")} className="bg-indigo-600 hover:bg-indigo-700 rounded-xl">
                                Continue to Pairing <ArrowRight className="h-4 w-4 ml-2" />
                              </Button>
                            </div>
                          </div>
                        )}

                        {matchingStep === "answers" && (
                          <div className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                              <div className="space-y-3">
                                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Questions (Column A)</h4>
                                <div className="space-y-2">
                                  {matchingQuestions.filter(q => q.question_text).map((q, idx) => (
                                    <div key={q.id} className={cn(
                                      "p-4 rounded-2xl border transition-all",
                                      correctAnswers.has(q.id) ? "bg-indigo-50/50 border-indigo-200" : "bg-white border-slate-100"
                                    )}>
                                      <div className="flex items-start gap-3">
                                        <span className="text-[10px] font-bold text-slate-400 mt-1">{idx+1}.</span>
                                        <div className="flex-1">
                                          <p className="text-sm font-semibold text-slate-700 leading-snug">{q.question_text}</p>
                                          <div className="mt-3 flex flex-wrap gap-2">
                                            {globalOptions.filter(o => o.option_text).map(o => (
                                              <button
                                                key={o.id}
                                                onClick={() => setCorrectMatching(q.id, o.letter)}
                                                className={cn(
                                                  "px-3 py-1.5 rounded-lg text-xs font-bold border transition-all",
                                                  correctAnswers.get(q.id) === o.letter 
                                                    ? "bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-100" 
                                                    : "bg-white border-slate-200 text-slate-500 hover:border-indigo-400"
                                                )}
                                              >
                                                {o.letter}
                                              </button>
                                            ))}
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              <div className="space-y-3">
                                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Options Key (Column B)</h4>
                                <div className="bg-slate-50/50 rounded-3xl p-4 border border-slate-100 space-y-2">
                                  {globalOptions.filter(o => o.option_text).map(o => (
                                    <div key={o.id} className="flex items-center gap-3 p-2.5 bg-white rounded-xl border border-slate-100 shadow-sm">
                                      <span className="h-6 w-6 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center text-[10px] font-bold">{o.letter}</span>
                                      <span className="text-xs font-medium text-slate-600">{o.option_text}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                            <div className="pt-4 flex justify-between border-t border-slate-100">
                                <Button variant="ghost" onClick={() => setMatchingStep("options")} className="text-slate-500">Back</Button>
                                <div className="flex items-center gap-3">
                                  <Button variant="outline" onClick={() => setCorrectAnswers(new Map())} className="text-slate-500 rounded-xl border-slate-200 h-9">
                                    <RotateCcw className="h-3.5 w-3.5 mr-1" /> Reset All
                                  </Button>
                                  <Button variant="outline" onClick={() => {
                                    const next = new Map();
                                    const letters = globalOptions.map(o => o.letter);
                                    matchingQuestions.forEach((q, i) => next.set(q.id, letters[i % letters.length]));
                                    setCorrectAnswers(next);
                                  }} className="text-indigo-600 rounded-xl border-indigo-100 h-9">
                                    <Shuffle className="h-3.5 w-3.5 mr-1" /> Auto Pair
                                  </Button>
                                </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="explanation" className="p-6 m-0">
                    <div className="space-y-4">
                      <div className="flex items-center gap-2 mb-2">
                        <Badge className="bg-indigo-50 text-indigo-700 border-indigo-100 hover:bg-indigo-50">Educational Content</Badge>
                      </div>
                      <Label className="text-xs font-bold text-slate-400 uppercase">Step-by-Step Solution</Label>
                      <Textarea 
                        value={explanation}
                        onChange={(e) => setExplanation(e.target.value)}
                        placeholder="Explain the logic behind the correct answer..."
                        className="min-h-[200px] border-slate-100 bg-[#f8fafc] focus-visible:ring-indigo-500 rounded-2xl resize-none p-4 text-slate-700 font-medium"
                      />
                      <div className="p-4 rounded-2xl bg-indigo-50/50 border border-indigo-100 flex gap-3">
                        <AlertCircle className="h-5 w-5 text-indigo-600 flex-shrink-0 mt-0.5" />
                        <p className="text-xs text-indigo-800 leading-relaxed">
                          Providing a clear explanation helps students learn from their mistakes. Consider using bullet points for clarity.
                        </p>
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="passage" className="p-6 m-0">
                    <div className="space-y-6">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <BookOpen className="h-5 w-5 text-amber-500" />
                          <h3 className="text-sm font-bold text-slate-800">Reading Passage</h3>
                        </div>
                        <div className="flex items-center gap-2">
                          <Label className="text-xs font-medium text-slate-500">Enable Passage</Label>
                          <button
                            onClick={() => setIsPassageBased(!isPassageBased)}
                            className={cn(
                              "w-10 h-5 rounded-full transition-all relative",
                              isPassageBased ? "bg-amber-500" : "bg-slate-200"
                            )}
                          >
                            <div className={cn(
                              "absolute top-1 w-3 h-3 rounded-full bg-white transition-all",
                              isPassageBased ? "left-6" : "left-1"
                            )} />
                          </button>
                        </div>
                      </div>

                      {isPassageBased && (
                        <div className="space-y-6 animate-in fade-in slide-in-from-top-2 duration-300">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <Label className="text-xs font-bold text-slate-400 uppercase">Select Existing</Label>
                              <Select 
                                value={selectedPassageId === "new" ? "new" : selectedPassageId?.toString() || ""} 
                                onValueChange={(v) => setSelectedPassageId(v === "new" ? "new" : Number(v))}
                              >
                                <SelectTrigger className="h-11 bg-white border-slate-200 rounded-xl">
                                  <SelectValue placeholder="Choose a passage..." />
                                </SelectTrigger>
                                <SelectContent className="rounded-xl border-slate-200 shadow-xl max-h-[300px]">
                                  <SelectItem value="new" className="font-bold text-indigo-600">+ Create New Passage</SelectItem>
                                  {passages.map(p => (
                                    <SelectItem key={p.id} value={p.id.toString()}>
                                      {p.title || `Passage #${p.id}`} ({p.content.substring(0, 30)}...)
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          </div>

                          {selectedPassageId === "new" && (
                            <div className="space-y-3">
                              <Label className="text-xs font-bold text-slate-400 uppercase">New Passage Content</Label>
                              <Textarea 
                                value={newPassageContent}
                                onChange={(e) => setNewPassageContent(e.target.value)}
                                placeholder="Paste your reading text here..."
                                className="min-h-[300px] border-slate-100 bg-[#fffbeb] focus-visible:ring-amber-500 rounded-2xl resize-none p-4 text-slate-700"
                              />
                            </div>
                          )}

                          {typeof selectedPassageId === 'number' && (
                            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-100">
                              <p className="text-xs text-amber-900 leading-relaxed font-medium">
                                {passages.find(p => p.id === selectedPassageId)?.content || "Content not found"}
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>

            {/* 3. Media & Instructions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card className="border-none shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
                <CardHeader className="py-3 border-b border-slate-100">
                  <CardTitle className="text-sm font-bold text-slate-700 flex items-center gap-2">
                    <ImageIcon className="h-4 w-4 text-slate-400" /> Image Attachment
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4">
                  {imagePreview ? (
                    <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                      <img src={imagePreview} alt="Question media" className="max-h-[160px] mx-auto object-contain" />
                      <button onClick={() => setImagePreview(null)} className="absolute top-2 right-2 p-1.5 bg-white/80 backdrop-blur rounded-lg text-rose-500 shadow-sm hover:bg-white transition-all">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div onClick={() => fileInputRef.current?.click()} className="h-[120px] rounded-2xl border-2 border-dashed border-slate-100 flex flex-col items-center justify-center gap-2 cursor-pointer hover:bg-slate-50 transition-all hover:border-indigo-200 group">
                      <div className="p-2 bg-slate-50 rounded-full group-hover:bg-indigo-50 transition-all">
                        <Upload className="h-5 w-5 text-slate-300 group-hover:text-indigo-400" />
                      </div>
                      <span className="text-[11px] font-bold text-slate-400 group-hover:text-indigo-500 uppercase tracking-wider">Upload Reference Image</span>
                      <input type="file" ref={fileInputRef} onChange={handleImageChange} accept="image/*" className="hidden" />
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="border-none shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
                <CardHeader className="py-3 border-b border-slate-100">
                  <CardTitle className="text-sm font-bold text-slate-700 flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 text-slate-400" /> Active Instructions
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4">
                  {isEditMode ? (
                    <InstructionManager contextType="question" contextId={questionId!} />
                  ) : (
                    <div className="h-[120px] flex flex-col items-center justify-center text-center px-4">
                      <Settings className="h-6 w-6 text-slate-200 mb-2" />
                      <p className="text-[10px] text-slate-400 font-medium">Save the question first to manage specific instructions.</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Sidebar / Quick View */}
          <div className="lg:col-span-4">
            <div className="sticky top-24 space-y-6">
              
              {/* Exam Info Card */}
              <Card className="border-none shadow-sm bg-[#594fb6] text-white overflow-hidden rounded-3xl">
                <div className="p-6 relative">
                  <div className="absolute top-0 right-0 p-8 opacity-10">
                    <SquareStack className="h-24 w-24" />
                  </div>
                  <Badge className="bg-white/20 text-white border-none mb-3 font-bold px-2 py-0.5 rounded text-[10px]">CURRENT EXAM</Badge>
                  <h3 className="text-xl font-black leading-tight mb-2">{exam?.exam_title || "Standalone Creation"}</h3>
                  <p className="text-xs text-white/70 line-clamp-2 mb-4">{exam?.description || "Creating questions for general pool."}</p>
                  <div className="flex items-center gap-4 text-[10px] font-bold text-white/80">
                    <div className="flex items-center gap-1">
                      <ListChecks className="h-3 w-3" />
                      {exam?.questions?.length || 0} Questions
                    </div>
                    <div className="flex items-center gap-1">
                      <Settings className="h-3 w-3" />
                      {exam?.category?.name || "General"}
                    </div>
                  </div>
                </div>
              </Card>

              {/* Status & Shortcuts Card */}
              <Card className="border-none shadow-sm rounded-3xl overflow-hidden">
                <CardHeader className="border-b border-slate-50 py-4">
                  <CardTitle className="text-xs font-black text-slate-400 uppercase tracking-widest">Workflow Info</CardTitle>
                </CardHeader>
                <CardContent className="p-6 space-y-6">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-500">Draft Status</span>
                      <Badge className="bg-amber-100 text-amber-700 border-none font-bold">Unsaved</Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-500">Visibility</span>
                      <span className="text-xs font-bold text-slate-800">Admin Only</span>
                    </div>
                  </div>

                  <div className="pt-6 border-t border-slate-50">
                    <h4 className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-4">Keyboard Shortcuts</h4>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[10px] font-bold">
                        <span className="text-slate-400">Save & Close</span>
                        <span className="text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">⌘ S</span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-bold">
                        <span className="text-slate-400">Quick Preview</span>
                        <span className="text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">⌘ P</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>

      {/* Preview Dialog */}
      {showPreview && (
        <div className="fixed inset-0 z-[100] bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-hidden rounded-[32px] border-none shadow-2xl flex flex-col">
            <div className="p-6 sm:p-8 flex items-center justify-between border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-50 rounded-xl">
                  <Eye className="h-5 w-5 text-indigo-600" />
                </div>
                <h2 className="text-lg font-black text-slate-800 tracking-tight">Question Preview</h2>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setShowPreview(false)} className="rounded-full h-10 w-10">
                <X className="h-5 w-5 text-slate-400" />
              </Button>
            </div>
            
            <div className="p-8 sm:p-10 overflow-y-auto flex-1 custom-scrollbar">
              {/* Passage Preview */}
              {isPassageBased && (
                <div className="mb-10 p-6 rounded-3xl bg-amber-50/50 border border-amber-100">
                  <div className="flex items-center gap-2 mb-4">
                    <BookOpen className="h-4 w-4 text-amber-600" />
                    <span className="text-[10px] font-black text-amber-600 uppercase tracking-widest">Reading Passage</span>
                  </div>
                  <p className="text-sm text-amber-900 leading-relaxed italic">
                    {selectedPassageId === "new" ? newPassageContent : passages.find(p => p.id === selectedPassageId)?.content}
                  </p>
                </div>
              )}

              {/* Question Text */}
              <div className="space-y-6">
                <div className="flex items-center gap-3">
                   <span className="h-7 w-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center text-xs font-bold shadow-lg shadow-indigo-100">Q</span>
                   <span className="text-xs font-black text-slate-400 uppercase tracking-widest">{questionType.replace('_', ' ')} • {points} Points</span>
                </div>
                
                {imagePreview && (
                  <div className="rounded-2xl overflow-hidden border border-slate-100">
                    <img src={imagePreview} alt="Question" className="w-full max-h-[300px] object-contain bg-slate-50" />
                  </div>
                )}

                <h3 className="text-2xl font-bold text-slate-800 leading-tight">
                  {questionType === "matching" ? "Match the following pairs correctly:" : questionText || "Question text will appear here..."}
                </h3>

                {/* Answers Preview */}
                <div className="pt-4">
                  {questionType === "essay" ? (
                    <div className="p-6 rounded-3xl bg-slate-50 border border-slate-100 border-dashed">
                      <p className="text-xs text-slate-400 font-medium italic text-center">Free-text response area will be shown to student.</p>
                    </div>
                  ) : questionType === "matching" ? (
                    <div className="space-y-8">
                       <div className="grid grid-cols-2 gap-8">
                          <div className="space-y-3">
                             <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest block mb-4">Column A</span>
                             {matchingQuestions.filter(q => q.question_text).map((q, i) => (
                               <div key={q.id} className="p-4 rounded-2xl bg-white border border-slate-100 shadow-sm text-sm font-bold text-slate-700">
                                  {i+1}. {q.question_text}
                               </div>
                             ))}
                          </div>
                          <div className="space-y-3">
                             <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest block mb-4">Column B</span>
                             {globalOptions.filter(o => o.option_text).map((o) => (
                               <div key={o.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-100 text-sm font-bold text-slate-500">
                                  {o.letter}. {o.option_text}
                               </div>
                             ))}
                          </div>
                       </div>
                       <div className="p-6 rounded-3xl bg-indigo-50 border border-indigo-100">
                          <span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest block mb-3">Correct Key (Admin Only)</span>
                          <div className="flex flex-wrap gap-2">
                             {matchingQuestions.filter(q => q.question_text).map((q, i) => (
                               <div key={q.id} className="px-3 py-1.5 rounded-xl bg-white border border-indigo-200 text-xs font-bold text-indigo-700 shadow-sm">
                                  {i+1} → {correctAnswers.get(q.id) || "?"}
                               </div>
                             ))}
                          </div>
                       </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3">
                      {options.filter(o => o.option_text).map((o, i) => (
                        <div key={o.id} className={cn(
                          "p-4 rounded-2xl border flex items-center gap-4 transition-all",
                          o.is_correct ? "bg-emerald-50 border-emerald-200" : "bg-white border-slate-100"
                        )}>
                           <span className={cn(
                             "h-8 w-8 rounded-xl flex items-center justify-center text-xs font-black",
                             o.is_correct ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-400"
                           )}>{String.fromCharCode(65+i)}</span>
                           <span className={cn("font-bold text-sm", o.is_correct ? "text-emerald-700" : "text-slate-600")}>{o.option_text}</span>
                           {o.is_correct && <Badge className="ml-auto bg-emerald-100 text-emerald-700 border-none px-2 py-0.5 rounded text-[9px] font-black uppercase">Correct Answer</Badge>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Explanation Preview */}
                {explanation && (
                  <div className="mt-10 pt-10 border-t border-slate-100">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="p-1.5 bg-indigo-50 rounded-lg">
                        <AlertCircle className="h-4 w-4 text-indigo-600" />
                      </div>
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Logic & Solution</span>
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed font-medium">
                      {explanation}
                    </p>
                  </div>
                )}
              </div>
            </div>
            
            <div className="p-6 bg-slate-50/50 border-t border-slate-100 text-center">
              <Button onClick={() => setShowPreview(false)} className="bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-2xl px-10">
                Close Preview
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Upload Icon definition (needed for the upload block) */}
      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 8px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #f1f1f1;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #cbd5e1;
          border-radius: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #94a3b8;
        }
      `}</style>
    </div>
  );
}

function Upload(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" x2="12" y1="3" y2="12" />
    </svg>
  );
}
