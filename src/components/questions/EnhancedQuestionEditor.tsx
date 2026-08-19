"use client";

import React, { useState, useRef, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { toast } from "sonner";
import {
  questionApi,
  passageApi,
  teacherApi,
  questionGroupApi,
  examApi,
  type Exam,
  type QuestionGroup,
} from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Save, X, MessageSquare, Settings, Check, 
  ChevronRight, ChevronLeft, Edit3, Plus, Trash2, HelpCircle, GripVertical,
  ChevronDown, Sliders, Tag
} from "lucide-react";
import { cn } from "@/lib/utils";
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
  const [exam, setExam] = useState<Exam | null>(null);
  const [saving, setSaving] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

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

  // --- Initialization ---
  useEffect(() => {
    if (isEditMode && dbQuestionId) {
      loadQuestion();
    } else {
      mainInputRef.current?.focus();
    }
  }, [isEditMode, dbQuestionId]);

  // Fetch exam data to inherit curriculum
  useEffect(() => {
    if (examId) {
      examApi.getById(examId).then((e) => setExam(e)).catch(() => {});
    }
  }, [examId]);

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
        passageContent: "",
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
      // Inherit curriculum from exam
      course_id: (exam as any)?.course_id || undefined,
      chapter_id: (exam as any)?.chapter_id || undefined,
      topic_id: (exam as any)?.topic_id || undefined,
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
      setCurrentStep(1);
      return false;
    }
    if (questionData.type === "multiple_choice" || questionData.type === "true_false") {
      if (!questionData.options.some(o => o.isCorrect)) {
        toast.error("Please mark a correct answer.");
        setCurrentStep(1);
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

  // --- Layout Components ---

  const Step3 = () => {
    const isMatching = questionData.type === "matching";
    
    return (
      <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-500">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-3">
            {isMatching ? <GripVertical className="h-6 w-6 text-indigo-500" /> : <Check className="h-6 w-6 text-emerald-500" />}
            {isMatching ? "Setup Matching Pairs" : "Define Answer Options"}
          </h2>
        </div>

        {isMatching ? (
          <div className="space-y-6">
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

  const Step2_Details = () => (
    <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="space-y-8">
        <div className="space-y-4">
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600">
              <Tag className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-800">Topic / Subject</h3>
              <p className="text-xs text-slate-400 font-medium italic">Tag this question for better organization</p>
            </div>
          </div>
          <Input 
            value={questionData.topicName}
            onChange={(e) => updateField("topicName", e.target.value)}
            placeholder="e.g. Reading Comprehension, Calculus..."
            className="h-14 rounded-2xl border-slate-200 bg-white shadow-sm text-lg font-medium px-6 focus:ring-4 focus:ring-indigo-500/10 transition-all"
          />
        </div>
        
        <div className="space-y-4 pt-6 border-t border-slate-100">
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <HelpCircle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-800">Answer Explanation (Rationale)</h3>
              <p className="text-xs text-slate-400 font-medium italic">Help students understand the correct answer</p>
            </div>
          </div>
          <Textarea 
            value={questionData.explanation}
            onChange={(e) => updateField("explanation", e.target.value)}
            placeholder="Explain why the correct answer is correct..."
            className="min-h-[200px] text-base rounded-[2rem] border-slate-200 shadow-sm p-8 focus:ring-4 focus:ring-indigo-500/10 transition-all resize-y"
          />
        </div>
      </div>

      <div className="pt-10 border-t border-slate-100">
        <button 
          onClick={() => setShowAdvanced(!showAdvanced)}
          className="w-full flex items-center justify-between p-6 rounded-2xl bg-slate-50 border border-slate-100 hover:bg-slate-100 transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-xl bg-white shadow-sm flex items-center justify-center text-slate-400">
              <Sliders className="h-4 w-4" />
            </div>
            <h4 className="text-sm font-bold text-slate-800">Advanced Metadata</h4>
          </div>
          {showAdvanced ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronRight className="h-4 w-4 text-slate-400" />}
        </button>

        {showAdvanced && (
          <div className="mt-4 p-8 bg-white border border-slate-100 rounded-[2rem] shadow-sm space-y-8 animate-in slide-in-from-top-2">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-3">
                <Label className="text-xs font-black uppercase text-slate-400 tracking-widest">Difficulty Level</Label>
                <div className="flex bg-slate-100 p-1 rounded-xl">
                  {["easy", "medium", "hard"].map(level => (
                    <button
                      key={level}
                      onClick={() => updateField("difficulty", level)}
                      className={cn(
                        "flex-1 py-2 text-[10px] font-black uppercase rounded-lg transition-all",
                        questionData.difficulty === level ? "bg-white shadow-sm text-indigo-600" : "text-slate-400 hover:text-slate-600"
                      )}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <Label className="text-xs font-black uppercase text-slate-400 tracking-widest">Passage Association</Label>
                <select 
                  value={questionData.passageId || ""}
                  onChange={(e) => updateField("passageId", Number(e.target.value))}
                  className="w-full h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option value="">None (Independent Question)</option>
                </select>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  const Step1_Content = () => {
    const [activeTab, setActiveTab] = useState<"exam" | "passage" | "group" | "question">("question");

    return (
      <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden mb-10">
          <div className="p-8 border-b border-slate-100 flex items-center justify-between bg-slate-50/30">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-200">
                <MessageSquare className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-xl font-black text-slate-800">Instructions & Guidance</h3>
                <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-0.5">Step 1: Set the context</p>
              </div>
            </div>
            <Button 
              variant="ghost"
              onClick={() => setShowInstructionUI(!showInstructionUI)}
              className="text-indigo-600 hover:bg-indigo-50 font-bold rounded-xl h-10"
            >
              {showInstructionUI ? "Minimize" : "Open Guidance"}
            </Button>
          </div>

          {showInstructionUI && (
            <div className="animate-in slide-in-from-top-4 duration-300">
              <div className="flex border-b border-slate-100 bg-white px-6">
                {[
                  { id: "exam", label: "Exam", desc: "Global" },
                  { id: "passage", label: "Passage", desc: "Text-based", disabled: !questionData.showPassage },
                  { id: "group", label: "Group", desc: "Range", disabled: !questionData.groupId },
                  { id: "question", label: "Question", desc: "Specific" }
                ].map(tab => (
                  <button
                    key={tab.id}
                    disabled={tab.disabled}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={cn(
                      "px-8 py-5 text-sm font-black transition-all relative border-b-2",
                      activeTab === tab.id ? "border-indigo-600 text-indigo-600" : "border-transparent text-slate-400 hover:text-slate-600",
                      tab.disabled && "opacity-20 cursor-not-allowed"
                    )}
                  >
                    {tab.label}
                    <span className="ml-2 text-[9px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-400 group-hover:bg-slate-200 transition-colors">
                      {tab.desc}
                    </span>
                  </button>
                ))}
              </div>
              
              <div className="p-8 bg-white">
                <div className="mb-6 p-4 bg-indigo-50/50 rounded-2xl border border-indigo-100/50">
                  <p className="text-sm text-indigo-900 font-medium">
                    {activeTab === "exam" && "Instructions added here will be shown for ALL questions in this exam."}
                    {activeTab === "passage" && "Instructions added here will be shown for ONLY questions linked to this passage."}
                    {activeTab === "group" && "Instructions added here will be shown for ALL questions in this group (e.g. 1-5)."}
                    {activeTab === "question" && "Instructions added here will be shown ONLY for this specific question."}
                  </p>
                </div>
                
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
          )}
        </div>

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
          
          <div className="pt-6 border-t border-slate-100">
            <button 
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="w-full flex items-center justify-between p-6 rounded-2xl bg-slate-50/50 hover:bg-slate-50 transition-all border border-slate-100"
            >
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-xl bg-white shadow-sm flex items-center justify-center text-slate-400">
                  <Settings className="h-4 w-4" />
                </div>
                <div className="text-left">
                  <h4 className="text-sm font-bold text-slate-800">Extra Settings (Auto-Saved)</h4>
                  <p className="text-[10px] text-slate-400 font-medium italic">Configure weight, type and media</p>
                </div>
              </div>
              {showAdvanced ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronRight className="h-4 w-4 text-slate-400" />}
            </button>

            {showAdvanced && (
              <div className="animate-in slide-in-from-top-2 duration-300 mt-4 p-8 bg-white border border-slate-100 rounded-[2rem] shadow-sm space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-3">
                    <Label className="text-xs font-black uppercase text-slate-400 tracking-widest">Question Type</Label>
                    <div className="flex bg-slate-100 p-1 rounded-xl">
                      {["multiple_choice", "true_false", "matching"].map(t => (
                        <button
                          key={t}
                          onClick={() => updateField("type", t)}
                          className={cn(
                            "flex-1 py-2 text-[10px] font-black uppercase rounded-lg transition-all",
                            questionData.type === t ? "bg-white shadow-sm text-indigo-600" : "text-slate-400 hover:text-slate-600"
                          )}
                        >
                          {t.replace("_", " ")}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <Label className="text-xs font-black uppercase text-slate-400 tracking-widest">Weight / Points</Label>
                    <div className="flex items-center gap-3">
                      <Input 
                        type="number"
                        value={questionData.points}
                        onChange={(e) => updateField("points", Number(e.target.value))}
                        className="h-11 rounded-xl border-slate-200 bg-white shadow-sm text-sm font-bold text-center w-24"
                      />
                      <span className="text-xs text-slate-400 font-medium">Standard point value</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 pt-4 border-t border-slate-50">
                  <Label className="text-xs font-black uppercase text-slate-400 tracking-widest">Question Image (Optional)</Label>
                  <div className="p-6 bg-slate-50/50 border-2 border-dashed border-slate-200 rounded-2xl flex flex-col items-center">
                    <Input 
                      type="file" 
                      className="hidden" 
                      ref={fileInputRef} 
                      onChange={handleImageChange}
                      accept="image/*"
                    />
                    {questionData.imagePreview ? (
                      <div className="relative group">
                        <img src={questionData.imagePreview} className="max-h-40 rounded-xl shadow-md border-2 border-white" alt="Preview" />
                        <Button 
                          size="icon" 
                          variant="destructive" 
                          onClick={() => updateField("imagePreview", null)}
                          className="absolute -top-2 -right-2 rounded-full h-6 w-6 shadow-md opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    ) : (
                      <button 
                        onClick={() => fileInputRef.current?.click()}
                        className="flex flex-col items-center gap-2 py-4"
                      >
                        <div className="h-10 w-10 rounded-full bg-white shadow-sm flex items-center justify-center text-slate-400 group-hover:text-indigo-600 transition-colors">
                          <Plus className="h-5 w-5" />
                        </div>
                        <p className="text-xs font-bold text-slate-500">Upload Image</p>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6 pt-6 border-t border-slate-100">
          <Step3 />
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center bg-white rounded-[3rem] border border-slate-100 shadow-sm">
        <Loader2 className="h-12 w-12 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto pb-24">
      {/* Dynamic Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12 bg-white p-8 rounded-[3rem] border border-slate-100 shadow-sm">
        <div className="flex items-center gap-6">
          <div className="h-20 w-20 rounded-[2rem] bg-indigo-600 text-white flex items-center justify-center shadow-2xl shadow-indigo-200">
            {currentStep === 1 ? <Edit3 className="h-10 w-10" /> : <Settings className="h-10 w-10" />}
          </div>
          <div>
            <div className="flex items-center gap-3 mb-1">
              <Badge variant="secondary" className="rounded-full px-4 py-1 text-[10px] font-black uppercase tracking-widest bg-indigo-50 text-indigo-600 border-none">
                Step {currentStep} of 2
              </Badge>
              {dbQuestionId && <Badge className="rounded-full px-4 py-1 text-[10px] font-black uppercase tracking-widest bg-emerald-50 text-emerald-600 border-none">Draft Syncing</Badge>}
            </div>
            <h1 className="text-3xl font-black text-slate-800 tracking-tight">
              {currentStep === 1 ? "Craft Your Question" : "Fine-tune Details"}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <Button 
            variant="ghost" 
            onClick={() => setPreviewMode(!previewMode)}
            className="rounded-2xl h-14 px-8 font-bold text-slate-600 hover:bg-slate-50"
          >
            {previewMode ? "Exit Preview" : "Quick Preview"}
          </Button>
          <div className="h-10 w-px bg-slate-100 mx-2 hidden md:block" />
          <Button 
            variant="outline" 
            onClick={onCancel}
            className="rounded-2xl h-14 px-8 font-bold border-slate-200"
          >
            Cancel
          </Button>
        </div>
      </div>

      {/* Main Form Area */}
      <div className="relative">
        {previewMode ? (
          <Preview />
        ) : (
          <div className="space-y-12">
            {currentStep === 1 && <Step1_Content />}
            {currentStep === 2 && <Step2_Details />}
            
            {/* Massive Action Bar */}
            <div className="sticky bottom-8 z-50 flex items-center justify-between p-6 bg-slate-900/90 backdrop-blur-xl rounded-[2.5rem] border border-white/10 shadow-2xl mt-16 mx-4 md:mx-0">
              <div className="flex items-center gap-2">
                {currentStep > 1 && (
                  <Button 
                    variant="ghost" 
                    onClick={() => setCurrentStep(prev => prev - 1)}
                    className="h-14 px-8 rounded-2xl font-black text-white hover:bg-white/10"
                  >
                    <ChevronLeft className="h-5 w-5 mr-2" /> Back
                  </Button>
                )}
                <div className="flex gap-1 ml-4">
                  {[1, 2].map(s => (
                    <div key={s} className={cn("h-1.5 w-8 rounded-full transition-all duration-500", currentStep === s ? "bg-indigo-500" : "bg-white/10")} />
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-4">
                <Button 
                  variant="ghost" 
                  onClick={() => handleSave(false)}
                  disabled={saving}
                  className="h-14 px-8 rounded-2xl font-black text-white hover:bg-white/10"
                >
                  Save Draft
                </Button>
                
                {currentStep < 2 ? (
                  <Button 
                    onClick={() => setCurrentStep(prev => prev + 1)}
                    className="h-14 px-10 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-black shadow-xl shadow-indigo-500/20"
                  >
                    Continue <ChevronRight className="h-5 w-5 ml-2" />
                  </Button>
                ) : (
                  <div className="flex items-center gap-3">
                    <Button 
                      onClick={() => handleSave(true, true)}
                      disabled={saving}
                      className="h-14 px-8 rounded-2xl bg-white text-slate-900 hover:bg-slate-50 font-black shadow-xl"
                    >
                      {saving ? "Publishing..." : "Publish & Add Next"}
                    </Button>
                    <Button 
                      onClick={() => handleSave(true, false)}
                      disabled={saving}
                      className="h-14 px-10 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-black shadow-xl shadow-indigo-500/20"
                    >
                      {saving ? "Publishing..." : "Publish Final"}
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const Loader2 = ({ className }: { className?: string }) => (
  <svg className={cn("animate-spin", className)} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
  </svg>
);
