"use client";

import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { useRouter, useParams } from "next/navigation";
import { toast } from "sonner";
import {
  questionApi,
  passageApi,
  teacherApi,
  questionGroupApi,
  type Exam,
  type QuestionGroup,
} from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Save, X, FileText, Image as ImageIcon, MessageSquare, Settings, Check, 
  Loader2, ChevronRight, ChevronLeft, Eye, Edit3, Plus, Trash2, HelpCircle, GripVertical
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

import { InstructionManager } from "@/components/admin/InstructionManager";

// --- Types ---
type QuestionType = "multiple_choice" | "true_false" | "essay" | "blank" | "matching";
type EditorStatus = "draft" | "published";

interface QuestionData {
  text: string;
  type: QuestionType;
  options: { id: number; text: string; isCorrect: boolean }[];
  leftItems: string[];
  rightItems: string[];
  matchingWorkflow: "individual" | "single_pair";
  matchingQuestions: { id: number; text: string; image: string | null; topic: string; explanation: string }[];
  matchingOptions: { id: number; text: string }[];
  matchingCorrectMap: Record<number, number>; // questionId -> optionId
  points: number;
  topicName: string;
  difficulty: "easy" | "medium" | "hard";
  explanation: string;
  passageContent: string;
  imagePreview: string | null;
  showPassage: boolean;
  showImage: boolean;
  passageId: number | null;
  groupId: number | null;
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
  const [showInstructionUI, setShowInstructionUI] = useState(false);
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
    matchingWorkflow: "individual",
    matchingQuestions: [{ id: Date.now(), text: "", image: null, topic: "", explanation: "" }],
    matchingOptions: [{ id: Date.now() + 100, text: "" }],
    matchingCorrectMap: {},
    points: 1,
    topicName: "",
    difficulty: "medium",
    explanation: "",
    passageContent: "",
    imagePreview: null,
    showPassage: false,
    showImage: false,
    passageId: null,
    groupId: null,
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
        passageId: q.passage_id || null,
        groupId: q.group_id || null,
        options: q.options?.map((opt: any, idx: number) => ({
          id: opt.id || Date.now() + idx,
          text: opt.option_text || "",
          isCorrect: opt.is_correct || false
        })) || [],
        leftItems: q.matching_pairs?.map((p: any) => p.left_item || "") || ["", "", ""],
        rightItems: q.matching_pairs?.map((p: any) => p.right_item || "") || ["", "", ""],
        matchingWorkflow: "single_pair",
        matchingQuestions: q.matching_pairs?.map((p: any, idx: number) => ({
          id: Date.now() + idx,
          text: p.left_item || "",
          image: null,
          topic: "",
          explanation: ""
        })) || [{ id: Date.now(), text: "", image: null, topic: "", explanation: "" }],
        matchingOptions: q.matching_pairs?.map((p: any, idx: number) => ({
          id: Date.now() + idx + 100,
          text: p.right_item || ""
        })) || [{ id: Date.now() + 100, text: "" }],
        matchingCorrectMap: q.matching_pairs?.reduce((acc: any, p: any, idx: number) => {
          acc[Date.now() + idx] = Date.now() + idx + 100;
          return acc;
        }, {}) || {},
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

  const constructPayload = (status: EditorStatus, overrideData?: any) => {
    const data = overrideData || questionData;
    return {
      question_text: data.text,
      question_type: data.type,
      exam_id: examId ?? undefined,
      points: data.points,
      status: status,
      difficulty: data.difficulty,
      explanation: data.explanation,
      topic_name: data.topicName,
      question_image: (data.showImage && data.imagePreview) ? data.imagePreview : undefined,
      passage_id: data.passageId || undefined,
      group_id: data.groupId || undefined,
      options: ((data.type === "essay" || data.type === "matching") ? [] : data.options.map((o: any, idx: number) => ({
        option_text: o.text,
        is_correct: o.isCorrect,
        order: idx
      }))) as any,
      matching_pairs: data.type === "matching" && data.matchingWorkflow === "single_pair" ? data.leftItems.map((left: any, i: number) => ({
        left_item: left,
        right_item: data.rightItems[i] || ""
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
      const isAdmin = user?.role === "admin" || user?.role === "encoder";

      // Special handling for individual matching questions (Bulk Create)
      if (questionData.type === "matching" && questionData.matchingWorkflow === "individual") {
        const questionsToCreate = questionData.matchingQuestions.map(q => {
          const correctOptionId = questionData.matchingCorrectMap[q.id];
          return {
            question_text: q.text,
            question_type: "multiple_choice" as QuestionType,
            exam_id: examId ?? undefined,
            points: questionData.points,
            status: isFinal ? "published" : "draft",
            difficulty: questionData.difficulty,
            explanation: q.explanation || questionData.explanation,
            topic_name: q.topic || questionData.topicName,
            question_image: q.image,
            passage_id: questionData.passageId || undefined,
            group_id: questionData.groupId || undefined,
            options: questionData.matchingOptions.map((opt, idx) => ({
              option_text: opt.text,
              is_correct: opt.id === correctOptionId,
              order: idx
            }))
          };
        });

        for (const qPayload of questionsToCreate) {
          if (isAdmin) await questionApi.create(qPayload as any);
          else await teacherApi.addQuestionsToExam(examId!, { questions: [qPayload] } as any);
        }
        
        toast.success(`Created ${questionsToCreate.length} questions!`);
      } else {
        const payload = constructPayload(isFinal ? "published" : "draft");
        if (dbQuestionId) {
          await questionApi.update(dbQuestionId, payload);
        } else if (isAdmin) {
          const res = await questionApi.create(payload);
          if (res.id) setDbQuestionId(res.id);
        } else {
          await teacherApi.addQuestionsToExam(examId!, { questions: [payload] });
        }
        toast.success(isFinal ? "Question published!" : "Draft saved.");
      }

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

  // --- Question Groups ---
  const [groups, setGroups] = useState<QuestionGroup[]>([]);
  const [showGroupCreator, setShowGroupCreator] = useState(false);
  const [newGroupTitle, setNewGroupTitle] = useState("");

  const fetchGroups = async () => {
    if (!examId) return;
    try {
      const data = await questionGroupApi.getAll(Number(examId));
      setGroups(data || []);
    } catch (e) {
      console.error("Failed to fetch groups", e);
    }
  };

  useEffect(() => {
    fetchGroups();
  }, [examId]);

  const handleCreateGroup = async () => {
    if (!newGroupTitle.trim()) return;
    try {
      const res = await questionGroupApi.create({
        exam_id: Number(examId),
        title: newGroupTitle,
        order_index: groups.length
      });
      setGroups([...groups, res]);
      updateField("groupId", res.id);
      setNewGroupTitle("");
      setShowGroupCreator(false);
      toast.success("Group created");
    } catch (e) {
      toast.error("Failed to create group");
    }
  };

  // --- New Clean Layout Steps ---

  const Step1_Content = () => {
    const [activeTab, setActiveTab] = useState<"exam" | "passage" | "group" | "question">("question");

    return (
      <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
        {/* 1. Instructions (Optional) */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600">
                <MessageSquare className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-800">Instructions</h3>
                <p className="text-xs text-slate-400 font-medium italic">Guidance for students on how to answer</p>
              </div>
            </div>
            <Button 
              variant={showInstructionUI ? "ghost" : "outline"}
              onClick={() => setShowInstructionUI(!showInstructionUI)}
              className={cn("rounded-xl font-bold transition-all", !showInstructionUI && "border-dashed border-2 hover:border-indigo-200")}
            >
              {showInstructionUI ? "Hide Instructions" : "+ Add Instruction"}
            </Button>
          </div>

          {showInstructionUI && (
            <div className="animate-in zoom-in-95 duration-300">
              <div className="bg-white rounded-[2rem] border border-slate-200 shadow-sm overflow-hidden">
                <div className="flex border-b border-slate-100 bg-slate-50/50 p-2 overflow-x-auto scrollbar-hide">
                  {[
                    { id: "exam", label: "Exam", desc: "For ALL", icon: Save },
                    { id: "passage", label: "Passage", desc: "For text", icon: FileText, disabled: !questionData.showPassage },
                    { id: "group", label: "Group", desc: "For range", icon: Settings, disabled: !questionData.groupId },
                    { id: "question", label: "Question", desc: "Just this", icon: MessageSquare }
                  ].map(tab => (
                    <button
                      key={tab.id}
                      disabled={tab.disabled}
                      onClick={() => setActiveTab(tab.id as any)}
                      className={cn(
                        "flex-1 flex flex-col items-center py-4 px-2 rounded-2xl transition-all relative",
                        activeTab === tab.id ? "bg-white shadow-sm text-indigo-600" : "text-slate-400 hover:text-slate-600",
                        tab.disabled && "opacity-30 cursor-not-allowed grayscale"
                      )}
                    >
                      <tab.icon className={cn("h-5 w-5 mb-1", activeTab === tab.id ? "text-indigo-600" : "text-slate-400")} />
                      <span className="text-xs font-bold">{tab.label}</span>
                      <span className="text-[10px] opacity-60 font-medium">{tab.desc}</span>
                      {activeTab === tab.id && <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-1 bg-indigo-600 rounded-full" />}
                    </button>
                  ))}
                </div>
                <div className="p-6">
                  <InstructionManager 
                    contextType={activeTab} 
                    contextId={
                      activeTab === "exam" ? (examId || undefined) : 
                      activeTab === "passage" ? (questionData.passageId || undefined) : 
                      activeTab === "group" ? (questionData.groupId || undefined) :
                      (dbQuestionId || undefined)
                    } 
                  />
                </div>
              </div>
            </div>
          )}
        </div>

      {/* 2. Question Text */}
      <div className="space-y-4 pt-6 border-t border-slate-100">
        <div className="flex items-center gap-3 mb-2">
          <div className="h-10 w-10 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600">
            <Edit3 className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-800">Question Content</h3>
            <p className="text-xs text-slate-400 font-medium italic">What is the core question being asked?</p>
          </div>
        </div>
        <Textarea 
          ref={mainInputRef}
          value={questionData.text}
          onChange={(e) => updateField("text", e.target.value)}
          placeholder="Type your question here..."
          className="min-h-[160px] text-xl font-medium rounded-[2rem] border-slate-200 shadow-sm p-8 focus:ring-4 focus:ring-indigo-500/10 transition-all resize-y"
        />
        
        <div className="flex justify-center">
          <Button 
            variant="ghost" 
            size="sm"
            onClick={() => updateField("showImage", !questionData.showImage)}
            className="rounded-full text-xs font-bold text-slate-400 hover:text-indigo-600"
          >
            <ImageIcon className="h-4 w-4 mr-2" />
            {questionData.showImage ? "Remove Image" : "Add Image Reference"}
          </Button>
        </div>

        {questionData.showImage && (
          <div className="p-8 bg-slate-50 border-2 border-dashed border-slate-200 rounded-[2.5rem] flex flex-col items-center animate-in zoom-in-95">
            <Input 
              type="file" 
              className="hidden" 
              ref={fileInputRef} 
              onChange={handleImageChange}
              accept="image/*"
            />
            {questionData.imagePreview ? (
              <div className="relative group">
                <img src={questionData.imagePreview} className="max-h-64 rounded-2xl shadow-xl border-4 border-white" alt="Preview" />
                <Button 
                  size="icon" 
                  variant="destructive" 
                  onClick={() => updateField("imagePreview", null)}
                  className="absolute -top-3 -right-3 rounded-full h-8 w-8 shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="flex flex-col items-center gap-3 py-8"
              >
                <div className="h-16 w-16 rounded-full bg-white shadow-sm flex items-center justify-center text-slate-400 group-hover:text-indigo-600 transition-colors">
                  <Plus className="h-8 w-8" />
                </div>
                <p className="text-sm font-bold text-slate-500">Click to upload image</p>
              </button>
            )}
          </div>
        )}
      </div>

      {/* 3. Answer Options */}
      <div className="space-y-6 pt-6 border-t border-slate-100">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <Check className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-800">Answer Options</h3>
              <p className="text-xs text-slate-400 font-medium italic">Define the possible choices and mark the correct one</p>
            </div>
          </div>
          
          <div className="flex bg-slate-100 p-1 rounded-xl">
            {["multiple_choice", "true_false", "matching"].map(t => (
              <button
                key={t}
                onClick={() => updateField("type", t)}
                className={cn(
                  "px-3 py-1.5 text-[10px] font-black uppercase tracking-tighter rounded-lg transition-all",
                  questionData.type === t ? "bg-white shadow-sm text-indigo-600" : "text-slate-400 hover:text-slate-600"
                )}
              >
                {t.replace("_", " ")}
              </button>
            ))}
          </div>
        </div>

        <Step3 />
      </div>
    </div>
  );
  };

  const Step3 = () => {
    const isMatching = questionData.type === "matching";
    
    return (
      <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-500">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-3">
            {isMatching ? <GripVertical className="h-6 w-6 text-indigo-500" /> : <Check className="h-6 w-6 text-emerald-500" />}
            {isMatching ? "Setup Matching Pairs" : "Define Answer Options"}
          </h2>
          {isMatching && (
            <div className="flex bg-slate-100 p-1 rounded-xl">
              {["individual", "single_pair"].map(mode => (
                <button
                  key={mode}
                  onClick={() => updateField("matchingWorkflow", mode)}
                  className={cn(
                    "px-3 py-1 text-[10px] font-black uppercase rounded-lg transition-all",
                    questionData.matchingWorkflow === mode ? "bg-white shadow-sm text-indigo-600" : "text-slate-400 hover:text-slate-600"
                  )}
                >
                  {mode.replace("_", " ")}
                </button>
              ))}
            </div>
          )}
        </div>

        {isMatching ? (
          <div className="space-y-6">
            {questionData.matchingWorkflow === "individual" ? (
              <div className="grid grid-cols-1 gap-6">
                <div className="p-8 bg-indigo-50/30 rounded-[2.5rem] border-2 border-dashed border-indigo-100">
                  <h3 className="text-sm font-black text-indigo-600 uppercase tracking-widest mb-4 flex items-center gap-2">
                    <Plus className="h-4 w-4" /> Bulk Question Items (Column A)
                  </h3>
                  <div className="space-y-4">
                    {questionData.matchingQuestions.map((mq, idx) => (
                      <div key={mq.id} className="flex gap-4 items-start bg-white p-6 rounded-[2rem] shadow-sm border border-slate-100 group transition-all hover:shadow-md">
                        <span className="h-8 w-8 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs font-bold shrink-0 mt-1">
                          {idx + 1}
                        </span>
                        <div className="flex-1 space-y-3">
                          <Input 
                            value={mq.text}
                            onChange={(e) => {
                              const newMQs = [...questionData.matchingQuestions];
                              newMQs[idx].text = e.target.value;
                              updateField("matchingQuestions", newMQs);
                            }}
                            placeholder="Enter matching item text..."
                            className="text-lg font-bold border-none shadow-none focus-visible:ring-0 px-0 h-auto placeholder:text-slate-200"
                          />
                          <div className="flex items-center gap-4">
                            <Input 
                              value={mq.topic}
                              onChange={(e) => {
                                const newMQs = [...questionData.matchingQuestions];
                                newMQs[idx].topic = e.target.value;
                                updateField("matchingQuestions", newMQs);
                              }}
                              placeholder="Optional topic..."
                              className="text-[10px] h-6 rounded-lg bg-slate-50 border-none w-32"
                            />
                            <div className="h-1 w-1 rounded-full bg-slate-200" />
                            <select 
                              value={questionData.matchingCorrectMap[mq.id] || ""}
                              onChange={(e) => {
                                const newMap = { ...questionData.matchingCorrectMap };
                                newMap[mq.id] = Number(e.target.value);
                                updateField("matchingCorrectMap", newMap);
                              }}
                              className="text-[10px] font-black uppercase text-emerald-600 bg-emerald-50 border-none rounded-lg px-2 py-1 outline-none"
                            >
                              <option value="">Link Answer</option>
                              {questionData.matchingOptions.map((opt, i) => (
                                <option key={opt.id} value={opt.id}>Option {String.fromCharCode(65 + i)}</option>
                              ))}
                            </select>
                          </div>
                        </div>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => updateField("matchingQuestions", questionData.matchingQuestions.filter(q => q.id !== mq.id))}
                          className="text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all rounded-full"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                    <Button 
                      variant="ghost" 
                      onClick={() => updateField("matchingQuestions", [...questionData.matchingQuestions, { id: Date.now(), text: "", image: null, topic: "", explanation: "" }])}
                      className="w-full h-16 rounded-[2rem] border-dashed border-2 text-indigo-600 hover:bg-indigo-50 transition-all font-bold"
                    >
                      <Plus className="h-4 w-4 mr-2" /> Add Next Item
                    </Button>
                  </div>
                </div>

                <div className="p-8 bg-slate-50 rounded-[2.5rem] border border-slate-200">
                  <h3 className="text-sm font-black text-slate-500 uppercase tracking-widest mb-4">Distractor Pool (Column B)</h3>
                  <div className="grid grid-cols-2 gap-4">
                    {questionData.matchingOptions.map((opt, idx) => (
                      <div key={opt.id} className="flex items-center gap-3 bg-white p-4 rounded-2xl border border-slate-100 group shadow-sm">
                        <span className="text-xs font-black text-slate-300 w-4">{String.fromCharCode(65 + idx)}</span>
                        <Input 
                          value={opt.text}
                          onChange={(e) => {
                            const newOpts = [...questionData.matchingOptions];
                            newOpts[idx].text = e.target.value;
                            updateField("matchingOptions", newOpts);
                          }}
                          className="border-none shadow-none text-sm font-bold focus-visible:ring-0 p-0 h-auto"
                          placeholder="Type option..."
                        />
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => updateField("matchingOptions", questionData.matchingOptions.filter(o => o.id !== opt.id))}
                          className="h-6 w-6 text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                    <button 
                      onClick={() => updateField("matchingOptions", [...questionData.matchingOptions, { id: Date.now(), text: "" }])}
                      className="flex items-center justify-center p-4 rounded-2xl border-2 border-dashed border-slate-200 text-slate-400 hover:text-indigo-600 hover:border-indigo-100 transition-all"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center p-12 text-center bg-slate-50 rounded-[3rem] border-2 border-dashed border-slate-200">
                <Settings className="h-12 w-12 text-slate-200 mb-4" />
                <h3 className="font-bold text-slate-600">Single Pair Workflow</h3>
                <p className="text-xs text-slate-400 max-w-xs mx-auto mt-2">Individual matching pair editor is under development. Use Bulk mode for now.</p>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {questionData.options.map((opt, idx) => (
              <div 
                key={opt.id}
                onClick={() => {
                  const newOptions = questionData.options.map(o => ({ ...o, isCorrect: o.id === opt.id }));
                  updateField("options", newOptions);
                }}
                className={cn(
                  "group relative flex items-center gap-4 p-4 rounded-3xl border-2 cursor-pointer transition-all duration-300",
                  opt.isCorrect ? "border-emerald-500 bg-emerald-50/30 shadow-[0_4px_20px_-4px_rgba(16,185,129,0.1)] transform scale-[1.01]" : "border-slate-100 hover:border-slate-200 hover:bg-slate-50/50"
                )}
              >
                <div className={cn(
                  "h-7 w-7 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all",
                  opt.isCorrect ? "bg-emerald-500 border-emerald-500 scale-110" : "border-slate-300 bg-white"
                )}>
                  {opt.isCorrect && <Check className="h-4 w-4 text-white" />}
                </div>
                <div className="flex-1 flex items-center gap-3" onClick={(e) => e.stopPropagation()}>
                  <span className={cn("text-sm font-black transition-colors", opt.isCorrect ? "text-emerald-600" : "text-slate-300")}>
                    {String.fromCharCode(65 + idx)}.
                  </span>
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
                        updateField("options", [...questionData.options, { id: Date.now(), text: "", isCorrect: false }]);
                      }
                    }}
                    id={`opt-${idx}`}
                    placeholder={`Type option ${String.fromCharCode(65 + idx)}...`}
                    className="border-none bg-transparent h-8 focus-visible:ring-0 px-0 text-base font-semibold shadow-none w-full placeholder:text-slate-200"
                  />
                </div>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={(e) => {
                    e.stopPropagation();
                    updateField("options", questionData.options.filter(o => o.id !== opt.id));
                  }}
                  className="h-8 w-8 opacity-0 group-hover:opacity-100 text-slate-300 hover:text-red-500 transition-all"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button 
              variant="ghost" 
              onClick={() => updateField("options", [...questionData.options, { id: Date.now(), text: "", isCorrect: false }])}
              className="w-full h-16 rounded-[2rem] border-dashed border-2 text-slate-400 hover:text-indigo-600 hover:border-indigo-200 transition-all font-bold"
            >
              <Plus className="h-4 w-4 mr-2" /> Add Answer Option
            </Button>
          </div>
        )}
      </div>
    );
  };

  const Preview = () => (
    <div className="space-y-6 animate-in zoom-in-95 duration-300 bg-white p-8 rounded-3xl border shadow-xl">
      <div className="flex items-center justify-between border-b pb-4">
        <Badge variant="outline" className="capitalize">{questionData.difficulty}</Badge>
        <span className="text-sm font-bold text-indigo-600">{questionData.points} Points</span>
      </div>
      
      {questionData.showPassage && (
        <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 italic text-slate-600 text-sm leading-relaxed max-h-40 overflow-y-auto">
          {questionData.passageContent}
        </div>
      )}

      <div className="space-y-4">
        <h3 className="text-xl font-bold text-slate-800 leading-snug">{questionData.text || "Untitled Question"}</h3>
        {questionData.imagePreview && <img src={questionData.imagePreview} className="max-h-64 rounded-2xl mx-auto shadow-md" alt="Question" />}
      </div>

      <div className="grid grid-cols-1 gap-3">
        {questionData.options.map((opt, idx) => (
          <div 
            key={opt.id}
            className={cn(
              "p-4 rounded-2xl border-2 flex items-center gap-4",
              opt.isCorrect ? "border-emerald-500 bg-emerald-50/50" : "border-slate-100"
            )}
          >
            <span className="text-xs font-black text-slate-300">{String.fromCharCode(65 + idx)}.</span>
            <span className="font-medium text-slate-700">{opt.text || "..."}</span>
            {opt.isCorrect && <Check className="ml-auto h-4 w-4 text-emerald-600" />}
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

  const Step2_Details = () => {
    return (
    <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* 1. Topic & Explanation */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="space-y-4">
          <Label className="text-lg font-bold text-slate-800">Topic / Subject</Label>
          <Input 
            value={questionData.topicName}
            onChange={(e) => updateField("topicName", e.target.value)}
            placeholder="e.g. TOEFL Reading"
            className="h-14 rounded-2xl border-slate-200 bg-white shadow-sm text-lg font-medium px-6 focus:ring-4 focus:ring-indigo-500/10 transition-all"
          />
        </div>
        <div className="space-y-4">
          <Label className="text-lg font-bold text-slate-800">Points / Score</Label>
          <div className="flex items-center gap-4">
            <Input 
              type="number"
              value={questionData.points}
              onChange={(e) => updateField("points", Number(e.target.value))}
              className="h-14 rounded-2xl border-slate-200 bg-white shadow-sm text-lg font-bold text-center w-32 focus:ring-4 focus:ring-indigo-500/10 transition-all"
            />
            <p className="text-xs text-slate-400 font-medium">Points awarded for a correct answer.</p>
          </div>
        </div>
      </div>

      <div className="space-y-4 pt-6 border-t border-slate-100">
        <Label className="text-lg font-bold text-slate-800">Answer Explanation (Rationale)</Label>
        <Textarea 
          value={questionData.explanation}
          onChange={(e) => updateField("explanation", e.target.value)}
          placeholder="Explain why the correct answer is correct..."
          className="min-h-[160px] text-base rounded-[2rem] border-slate-200 shadow-sm p-8 focus:ring-4 focus:ring-indigo-500/10 transition-all resize-y"
        />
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
  };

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
              {[1, 2].map(step => (
                <button
                  key={step}
                  onClick={() => setCurrentStep(step)}
                  className={cn(
                    "flex-shrink-0 flex items-center gap-2 px-6 py-3 rounded-full font-bold transition-all",
                    currentStep === step ? "bg-indigo-600 text-white shadow-lg" : "text-slate-400 hover:bg-slate-100"
                  )}
                >
                  <span className={cn(
                    "h-6 w-6 rounded-full flex items-center justify-center text-[10px]",
                    currentStep === step ? "bg-white/20" : "bg-slate-200"
                  )}>{step}</span>
                  <span className="text-xs font-black uppercase tracking-widest">
                    {step === 1 ? "Question Builder" : "Details & Settings"}
                  </span>
                </button>
              ))}
            </div>

            <div className="space-y-12 pb-32">
              {currentStep === 1 && <Step1_Content />}
              {currentStep === 2 && <Step2_Details />}
            </div>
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
            onClick={() => setCurrentStep(Math.min(2, currentStep + 1))}
            disabled={currentStep === 2 || previewMode}
            className={cn(
              "rounded-xl font-bold px-8",
              currentStep < 2 ? "bg-indigo-600 text-white" : "bg-emerald-600 text-white"
            )}
          >
            {currentStep === 2 ? "Review Finish" : "Next Step"} <ChevronRight className="h-4 w-4 ml-2" />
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
