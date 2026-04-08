"use client";

import React, { useEffect, useState, useRef } from "react";
import { useRouter, useParams } from "next/navigation";
import { questionApi, topicApi, examApi, questionOptionApi, examQuestionApi, type Topic, type Exam, type QuestionOption } from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Plus, Trash2, CheckCircle2, HelpCircle, Upload, Settings, RotateCcw, Eye, Image as ImageIcon } from "lucide-react";

export default function CreateExamQuestionPage() {
  const router = useRouter();
  const params = useParams();
  const examId = Number(params?.id);
  
  const { user } = useAuthStore();
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exam, setExam] = useState<Exam | null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [isPreviewDialogOpen, setIsPreviewDialogOpen] = useState(false);
  
  // Settings (Persistent for Rapid Encoding)
  const [topicName, setTopicName] = useState("");
  const [questionType, setQuestionType] = useState<"multiple_choice" | "true_false" | "essay" | "matching" | "blank">("multiple_choice");
  const [points, setPoints] = useState<number>(1);
  
  // Question Specific Data (Cleared after saving)
  const [questionText, setQuestionText] = useState("");
  const [explanation, setExplanation] = useState("");
  const [questionImage, setQuestionImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Matching questions state
  const [matchingQuestions, setMatchingQuestions] = useState<Array<{
    id: number;
    question_text: string;
    question_image?: File | null;
    image_preview?: string | null;
    topic_name?: string;
    explanation?: string;
  }>>([
    { id: 1, question_text: "" },
    { id: 2, question_text: "" }
  ]);

  const [globalOptions, setGlobalOptions] = useState<Array<{
    id: number;
    option_text: string;
    letter: string;
  }>>([
    { id: 1, option_text: "", letter: "A" },
    { id: 2, option_text: "", letter: "B" },
    { id: 3, option_text: "", letter: "C" },
    { id: 4, option_text: "", letter: "D" }
  ]);

  const [correctAnswers, setCorrectAnswers] = useState<Map<number, string>>(new Map());
  const [matchingStep, setMatchingStep] = useState<"questions" | "options" | "answers">("questions");
  const [completedQuestions, setCompletedQuestions] = useState<Array<{
    id: number;
    question_text: string;
    image_preview?: string | null;
    topic_name?: string;
    explanation?: string;
  }>>([]);

  const [options, setOptions] = useState<Partial<QuestionOption>[]>([
    { id: 1 as any, option_text: "", is_correct: false },
    { id: 2 as any, option_text: "", is_correct: false },
    { id: 3 as any, option_text: "", is_correct: false },
    { id: 4 as any, option_text: "", is_correct: false },
  ]);

  useEffect(() => {
    if (!examId) {
      toast.error("Invalid Exam ID");
      router.push("/admin/exams");
      return;
    }
    fetchData();
    
    // Load persisted settings for rapid encoding
    const savedSettings = localStorage.getItem('exam_q_settings');
    if (savedSettings) {
      try {
        const parsed = JSON.parse(savedSettings);
        if (parsed.topicName) setTopicName(parsed.topicName);
        if (parsed.questionType) setQuestionType(parsed.questionType);
        if (parsed.points) setPoints(parsed.points);
      } catch (e) {}
    }
  }, [examId, router]);

  // Handle switching to True/False options explicitly
  useEffect(() => {
    if (questionType === "true_false") {
      setOptions([
        { id: 1 as any, option_text: "True", is_correct: false },
        { id: 2 as any, option_text: "False", is_correct: false },
      ]);
    } else if (questionType === "multiple_choice" && options.length === 2 && options[0].option_text === "True") {
       setOptions([
        { id: 1 as any, option_text: "", is_correct: false },
        { id: 2 as any, option_text: "", is_correct: false },
        { id: 3 as any, option_text: "", is_correct: false },
        { id: 4 as any, option_text: "", is_correct: false },
      ]);
    }
  }, [questionType]);

  // Save settings automatically when they change
  useEffect(() => {
    if (!loading) {
      localStorage.setItem('exam_q_settings', JSON.stringify({
        topicName,
        questionType,
        points
      }));
    }
  }, [topicName, questionType, points, loading]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [examData, topicsData] = await Promise.all([
        examApi.getById(examId),
        topicApi.getAll()
      ]);
      setExam(examData);
      setTopics(topicsData || []);
    } catch (err: any) {
      console.error("Failed to fetch data:", err);
      toast.error("Failed to load exam details");
    } finally {
      setLoading(false);
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith("image/")) {
        toast.error("Please select an image file");
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        toast.error("Image size must be less than 5MB");
        return;
      }
      setQuestionImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const removeImage = () => {
    setQuestionImage(null);
    setImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const addOption = () => {
    if (questionType === "true_false") return; // Cannot add options to true/false
    setOptions([...options, { id: Date.now() as any, option_text: "", is_correct: false }]);
  };

  const removeOption = (id: number) => {
    if (questionType === "true_false") return;
    if (options.length <= 2) {
      toast.error("At least 2 options are required for multiple choice");
      return;
    }
    setOptions(options.filter((opt) => opt.id !== id));
  };

  const setCorrectOption = (id: number) => {
    setOptions(options.map((opt) => ({ ...opt, is_correct: opt.id === id })));
  };

  // Matching question management functions
  const addMatchingQuestion = () => {
    const newId = Math.max(...matchingQuestions.map(q => q.id), 0) + 1;
    setMatchingQuestions([...matchingQuestions, { id: newId, question_text: "" }]);
  };

  const removeMatchingQuestion = (questionId: number) => {
    if (matchingQuestions.length <= 1) {
      toast.error("At least one question is required for matching");
      return;
    }
    setMatchingQuestions(matchingQuestions.filter(q => q.id !== questionId));
    const newCorrectAnswers = new Map(correctAnswers);
    newCorrectAnswers.delete(questionId);
    setCorrectAnswers(newCorrectAnswers);
  };

  const updateMatchingQuestion = (questionId: number, text: string) => {
    setMatchingQuestions(matchingQuestions.map(q => q.id === questionId ? { ...q, question_text: text } : q));
  };

  const updateMatchingTopic = (questionId: number, topic: string) => {
    setMatchingQuestions(matchingQuestions.map(q => q.id === questionId ? { ...q, topic_name: topic } : q));
  };

  const updateMatchingExplanation = (questionId: number, explanation: string) => {
    setMatchingQuestions(matchingQuestions.map(q => q.id === questionId ? { ...q, explanation } : q));
  };

  const handleMatchingImageChange = (questionId: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith("image/")) { toast.error("Please select an image file"); return; }
      if (file.size > 5 * 1024 * 1024) { toast.error("Image size must be less than 5MB"); return; }
      const reader = new FileReader();
      reader.onloadend = () => {
        setMatchingQuestions(matchingQuestions.map(q => q.id === questionId ? { ...q, question_image: file, image_preview: reader.result as string } : q));
      };
      reader.readAsDataURL(file);
    }
  };

  const removeMatchingImage = (questionId: number) => {
    setMatchingQuestions(matchingQuestions.map(q => q.id === questionId ? { ...q, question_image: null, image_preview: null } : q));
  };

  const addGlobalOption = () => {
    const nextLetter = String.fromCharCode(65 + globalOptions.length);
    setGlobalOptions([...globalOptions, { id: Date.now(), option_text: "", letter: nextLetter }]);
  };

  const removeGlobalOption = (optionId: number) => {
    if (globalOptions.length <= 1) { toast.error("At least one option is required"); return; }
    setGlobalOptions(globalOptions.filter(o => o.id !== optionId));
    const newCorrectAnswers = new Map(correctAnswers);
    for (const [questionId, answerLetter] of newCorrectAnswers) {
      const removedOption = globalOptions.find(o => o.id === optionId);
      if (removedOption && answerLetter === removedOption.letter) {
        newCorrectAnswers.delete(questionId);
      }
    }
    setCorrectAnswers(newCorrectAnswers);
  };

  const updateGlobalOption = (optionId: number, text: string) => {
    setGlobalOptions(globalOptions.map(o => o.id === optionId ? { ...o, option_text: text } : o));
  };

  const setCorrectAnswer = (questionId: number, letter: string) => {
    const newCorrectAnswers = new Map(correctAnswers);
    newCorrectAnswers.set(questionId, letter);
    setCorrectAnswers(newCorrectAnswers);
  };

  const moveToOptionsStep = () => {
    const validQuestions = matchingQuestions.filter(q => q.question_text.trim());
    if (validQuestions.length === 0) { toast.error("Please add at least one question in Column A before proceeding"); return; }
    setCompletedQuestions(validQuestions);
    setMatchingStep("options");
  };

  const moveToAnswersStep = () => {
    const validOptions = globalOptions.filter(o => o.option_text.trim());
    if (validOptions.length === 0) { toast.error("Please add at least one option before proceeding"); return; }
    setMatchingStep("answers");
  };

  const backToQuestionsStep = () => setMatchingStep("questions");
  const backToOptionsStep = () => setMatchingStep("options");

  const validateForm = (): boolean => {
    if (questionType !== "matching" && !topicName.trim()) {
      toast.error("Please enter a Topic name");
      return false;
    }
    if (questionType === "matching") {
      const hasValidQuestion = matchingQuestions.some(q => q.question_text.trim());
      const hasValidOption = globalOptions.some(o => o.option_text.trim());
      if (!hasValidQuestion) { toast.error("Please add at least one question in Column A"); return false; }
      if (!hasValidOption) { toast.error("Please add at least one option in Column B"); return false; }
      const allQuestionsHaveCorrectAnswer = completedQuestions.every(q => correctAnswers.has(q.id));
      if (!allQuestionsHaveCorrectAnswer) { toast.error("Please assign a correct answer for each question"); return false; }
    } else {
      if (!questionText.trim()) { toast.error("Please enter question text"); return false; }
    }
    if (!explanation.trim() && questionType !== "matching") {
      toast.error("Please enter an explanation");
      return false;
    }
    return true;
  };

  const handlePreview = (e?: React.MouseEvent) => {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    if (questionType !== "matching" && !questionText.trim()) { toast.error("Please enter question text to preview"); return false; }
    setTimeout(() => { setIsPreviewDialogOpen(true); }, 10);
  };

  const resetFormFields = () => {
    setQuestionText("");
    setExplanation("");
    removeImage();
    
    if (questionType === "true_false") {
      setOptions([
        { id: Date.now() as any, option_text: "True", is_correct: false },
        { id: (Date.now() + 1) as any, option_text: "False", is_correct: false },
      ]);
    } else if (questionType === "blank") {
      setOptions([
        { id: Date.now() as any, option_text: "", is_correct: false },
      ]);
    } else if (questionType === "matching") {
      setMatchingStep("questions");
      setCompletedQuestions([]);
      setCorrectAnswers(new Map());
      setMatchingQuestions([
        { id: Date.now(), question_text: "" },
        { id: (Date.now() + 1), question_text: "" }
      ]);
      setGlobalOptions([
        { id: (Date.now() + 2), option_text: "", letter: "A" },
        { id: (Date.now() + 3), option_text: "", letter: "B" },
        { id: (Date.now() + 4), option_text: "", letter: "C" },
        { id: (Date.now() + 5), option_text: "", letter: "D" }
      ]);
    } else {
      setOptions([
        { id: Date.now() as any, option_text: "", is_correct: false },
        { id: (Date.now() + 1) as any, option_text: "", is_correct: false },
        { id: (Date.now() + 2) as any, option_text: "", is_correct: false },
        { id: (Date.now() + 3) as any, option_text: "", is_correct: false },
      ]);
    }
  };

  const handleSubmit = async (e: React.FormEvent, addAnother: boolean = false) => {
    e.preventDefault();
    if (!validateForm()) return;
    if (!user) {
      toast.error("Authentication required");
      return;
    }

    try {
      setSaving(true);
      
      // 0. Auto-resolve or Auto-create Topic
      const finalTopicName = topicName.trim();
      let resolvedTopicId = 0;
      
      const existingTopic = topics.find(t => 
        (t.name?.toLowerCase() === finalTopicName.toLowerCase()) || 
        (t.topic_name?.toLowerCase() === finalTopicName.toLowerCase())
      );
      
      if (existingTopic) {
        resolvedTopicId = existingTopic.id;
      } else {
        // Create new topic on the fly!
        const newTopic = await topicApi.create({
          name: finalTopicName,
          topic_name: finalTopicName,
          category_id: exam?.category_id || 1, // Fallback to 1 if missing for some reason
          difficulty: "medium", // Default
          is_active: true
        });
        resolvedTopicId = newTopic.id;
        setTopics([...topics, newTopic]);
      }
      
      // 1. Create Question(s)
      if (questionType === "matching") {
        const createdQuestions = [];
        const validGlobalOptions = globalOptions.filter(o => o.option_text.trim());
        
        for (const matchingQuestion of matchingQuestions) {
          if (!matchingQuestion.question_text.trim()) continue;
          
          let qData: any = {
            question_text: matchingQuestion.question_text,
            question_type: "multiple_choice",
            topic_id: resolvedTopicId,
            topic_name: matchingQuestion.topic_name?.trim() || finalTopicName,
            created_by: user.id,
            points: points || 1,
            explanation: matchingQuestion.explanation?.trim() || explanation || undefined,
            approved: true,
          };

          if (matchingQuestion.question_image) {
            const imageData = await new Promise<string>((resolve) => {
              const r = new FileReader(); r.onloadend = () => resolve(r.result as string); r.readAsDataURL(matchingQuestion.question_image as File);
            });
            qData.question_image = imageData;
          }
          
          const createdQ = await questionApi.create(qData);
          if (!createdQ || !createdQ.id) throw new Error("Failed to create matching question");
          
          if (validGlobalOptions.length > 0) {
            const optsPayload = validGlobalOptions.map(o => ({
              question_id: createdQ.id,
              option_text: o.option_text,
              is_correct: correctAnswers.get(matchingQuestion.id) === o.letter
            }));
            await questionOptionApi.bulkCreate(createdQ.id, optsPayload as Partial<QuestionOption>[]);
          }
          createdQuestions.push(createdQ.id);
        }
        
        if (createdQuestions.length > 0) {
          await examQuestionApi.batchAddQuestions(examId, createdQuestions);
        }
        toast.success(`Successfully created ${createdQuestions.length} matching questions!`);
      } else {
        const questionData: any = {
          question_text: questionText,
          question_type: questionType,
          topic_id: resolvedTopicId,
          created_by: user.id,
          points: points || 1,
          explanation: explanation || undefined,
          approved: true,
        };

        if (questionImage) {
          const reader = new FileReader();
          const imageData = await new Promise<string>((resolve) => {
            reader.onload = () => resolve(reader.result as string);
            reader.readAsDataURL(questionImage);
          });
          questionData.question_image = imageData;
        }

        const createdQuestion = await questionApi.create(questionData);
        if (!createdQuestion || !createdQuestion.id) throw new Error("Failed to create the question record");

        // 2. Create Options
        if (questionType === "multiple_choice" || questionType === "true_false") {
          const optionsPayload = options
            .filter((o) => o.option_text && o.option_text.trim())
            .map((o) => ({ 
              question_id: createdQuestion.id,
              option_text: o.option_text, 
              is_correct: o.is_correct 
            }));
          if (optionsPayload.length > 0) await questionOptionApi.bulkCreate(createdQuestion.id, optionsPayload as Partial<QuestionOption>[]);
        } else if (questionType === "blank") {
          const blankOptions = options
            .filter((o) => o.option_text && o.option_text.trim())
            .map((o) => ({
              question_id: createdQuestion.id,
              option_text: o.option_text,
              is_correct: true
            }));
          if (blankOptions.length > 0) await questionOptionApi.bulkCreate(createdQuestion.id, blankOptions as Partial<QuestionOption>[]);
        }

        // 3. Link Question to Exam
        await examQuestionApi.batchAddQuestions(examId, [createdQuestion.id]);
        toast.success("Question created and linked to exam!");
      }
      
      if (addAnother) {
        // Rapid encoding mode: Clear content, keep settings
        resetFormFields();
        // Scroll to top or to question text
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        router.push(`/admin/exams/${examId}/questions`);
        router.refresh();
      }
    } catch (err: any) {
      console.error("Failed to create exam question:", err);
      toast.error(err.message || "Failed to create question");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" onClick={() => router.back()}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Rapid Add Question</h1>
            <p className="text-slate-500">Adding questions effortlessly to: {exam?.exam_title}</p>
          </div>
        </div>
      </div>

      <form>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            
            {/* 1. CORE DETAILS: TOPIC, QUESTION, EXPLANATION & ANSWER */}
            <Card className="border-blue-100 shadow-sm">
              <CardHeader className="pb-3 border-b border-blue-50 bg-blue-50/30">
                <CardTitle className="flex items-center gap-2 text-blue-800 text-base">
                  <HelpCircle className="h-5 w-5 text-blue-600" />
                  Important Fields
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4 space-y-6">
                
                {/* Question Text - Hidden for Matching Questions */}
                {questionType !== "matching" && (
                  <div className="space-y-3">
                    <Label htmlFor="question_text" className="text-sm font-semibold">1. Question Text *</Label>
                    <Textarea 
                      id="question_text" 
                      placeholder={questionType === "blank" ? "Enter question. E.g: The capital of France is _______" : "Enter the question you want to ask..."} 
                      value={questionText} 
                      onChange={(e) => setQuestionText(e.target.value)} 
                      required 
                      rows={4} 
                      className="text-base border-blue-200 focus-visible:ring-blue-500"
                    />
                  </div>
                )}

                {/* ANSWER OPTIONS */}
                {(questionType === "multiple_choice" || questionType === "true_false") && (
                  <div className="space-y-3 pt-4 border-t border-slate-100">
                    <div className="flex items-center justify-between">
                      <Label className="text-sm font-semibold flex items-center gap-2">2. Answers *</Label>
                      {questionType === "multiple_choice" && (
                        <Button type="button" variant="outline" size="sm" onClick={addOption} className="h-8 text-xs bg-white hover:bg-slate-50">
                          <Plus className="h-3 w-3 mr-1" /> Add Option
                        </Button>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mb-2">Type an answer and select its radio button to mark it correct.</p>
                    <div className="space-y-3">
                      {options.map((option, index) => (
                        <div key={option.id} className="flex items-center gap-3 bg-slate-50/50 p-2 rounded-lg border border-slate-100">
                          <button 
                            type="button" 
                            className={`flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border-2 transition-colors ${option.is_correct ? "bg-emerald-500 border-emerald-500" : "border-slate-300 hover:border-blue-400"}`} 
                            onClick={() => setCorrectOption(option.id as number)}
                          >
                            {option.is_correct && <div className="h-2.5 w-2.5 rounded-full bg-white" />}
                          </button>
                          <Input 
                            placeholder={questionType === "true_false" ? option.option_text : `Option ${index + 1} text...`} 
                            value={option.option_text} 
                            onChange={(e) => { 
                              if (questionType === "true_false") return;
                              const newOptions = options.map((opt) => opt.id === option.id ? { ...opt, option_text: e.target.value } : opt);
                              setOptions(newOptions);
                            }} 
                            readOnly={questionType === "true_false"}
                            className={`flex-1 border-slate-200 ${questionType === "true_false" ? "bg-slate-100 cursor-not-allowed text-slate-700 font-medium" : "bg-white"} ${option.is_correct ? "border-emerald-200 bg-emerald-50/30" : ""}`} 
                          />
                          {questionType !== "true_false" && (
                            <Button type="button" variant="ghost" size="icon" onClick={() => removeOption(option.id as number)} disabled={options.length <= 2} className="text-slate-400 hover:text-red-500">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Fill in the Blank */}
                {questionType === "blank" && (
                  <div className="space-y-3 pt-4 border-t border-slate-100">
                    <Label className="text-sm font-semibold flex items-center gap-2">2. Correct Answer *</Label>
                    <p className="text-xs text-slate-500 mb-2">Enter the correct answer for the blank. Use _______ in the question text.</p>
                    <div className="flex items-center gap-3 bg-blue-50/50 p-3 rounded-lg border border-blue-200">
                      <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-blue-500 border-blue-500">
                        <div className="h-2.5 w-2.5 rounded-full bg-white" />
                      </div>
                      <Input
                        placeholder="Enter correct answer..."
                        value={options[0]?.option_text || ""}
                        onChange={(e) => {
                          const newOpts = options.map((opt, i) => i === 0 ? { ...opt, option_text: e.target.value, is_correct: true } : opt);
                          setOptions(newOpts);
                        }}
                        className="flex-1 border-blue-200 bg-blue-50/30"
                      />
                    </div>
                  </div>
                )}

                {/* Matching */}
                {questionType === "matching" && (
                  <div className="space-y-3 pt-4 border-t border-slate-100">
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
                      <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium ${matchingStep === "questions" ? "bg-purple-100 text-purple-700 border-purple-200" : "bg-green-100 text-green-700 border-green-200"}`}>
                        <div className={`w-4 h-4 rounded-full flex items-center justify-center text-white ${matchingStep === "questions" ? "bg-purple-500" : "bg-green-500"}`}>{matchingStep === "questions" ? "1" : "✓"}</div>
                        Step 1
                      </div>
                      <div className="w-8 h-0.5 bg-slate-300" />
                      <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium ${matchingStep === "options" ? "bg-purple-100 text-purple-700 border-purple-200" : matchingStep === "answers" ? "bg-green-100 text-green-700 border-green-200" : "bg-slate-100 text-slate-500 border-slate-200"}`}>
                        <div className={`w-4 h-4 rounded-full flex items-center justify-center text-white ${matchingStep === "options" ? "bg-purple-500" : matchingStep === "answers" ? "bg-green-500" : "bg-slate-300"}`}>{matchingStep === "options" ? "2" : matchingStep === "answers" ? "✓" : "2"}</div>
                        Step 2
                      </div>
                      <div className="w-8 h-0.5 bg-slate-300" />
                      <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium ${matchingStep === "answers" ? "bg-purple-100 text-purple-700 border-purple-200" : "bg-slate-100 text-slate-500 border-slate-200"}`}>
                        <div className={`w-4 h-4 rounded-full flex items-center justify-center text-white ${matchingStep === "answers" ? "bg-purple-500" : "bg-slate-300"}`}>3</div>
                        Step 3
                      </div>
                    </div>

                    {matchingStep === "questions" && (
                      <div className="space-y-4">
                        {matchingQuestions.map((q, qIdx) => (
                          <div key={q.id} className="p-4 bg-purple-50/30 rounded-lg border border-purple-200">
                            <div className="flex items-center justify-between mb-3">
                              <div className="flex items-center gap-2 font-medium text-purple-700"><div className="w-6 h-6 rounded-full bg-purple-500 text-white flex items-center justify-center text-xs">{qIdx + 1}</div> Column A - Item {qIdx + 1}</div>
                              {matchingQuestions.length > 1 && <Button type="button" variant="ghost" size="sm" onClick={() => removeMatchingQuestion(q.id)} className="text-red-500 hover:text-red-700"><Trash2 className="h-3 w-3" /></Button>}
                            </div>
                            <Input placeholder={`Column A item ${qIdx + 1}...`} value={q.question_text} onChange={(e) => updateMatchingQuestion(q.id, e.target.value)} className="border-purple-200 bg-purple-50/30 mb-3" />
                            <div className="flex items-center gap-2 mb-3">
                              <input type="file" accept="image/*" onChange={(e) => handleMatchingImageChange(q.id, e)} className="hidden" id={`match-img-${q.id}`} />
                              <Button type="button" variant="outline" size="sm" onClick={() => document.getElementById(`match-img-${q.id}`)?.click()} className="text-xs border-purple-200 text-purple-700"><ImageIcon className="h-3 w-3 mr-1" />{q.image_preview ? "Change Image" : "Add Image"}</Button>
                              {q.image_preview && <Button type="button" variant="ghost" size="sm" onClick={() => removeMatchingImage(q.id)} className="text-red-500"><Trash2 className="h-3 w-3" /></Button>}
                            </div>
                            {q.image_preview && <img src={q.image_preview} className="h-16 w-16 object-cover rounded border mb-3" alt="Preview" />}
                            <Input placeholder="Optional Topic..." value={q.topic_name || ""} onChange={(e) => updateMatchingTopic(q.id, e.target.value)} className="border-purple-200 bg-purple-50/30 text-sm mb-2" />
                            <Textarea placeholder="Optional Explanation..." value={q.explanation || ""} onChange={(e) => updateMatchingExplanation(q.id, e.target.value)} rows={2} className="border-purple-200 bg-purple-50/30 text-sm" />
                          </div>
                        ))}
                        <Button type="button" onClick={moveToOptionsStep} className="w-full bg-purple-600 hover:bg-purple-700">Continue to Step 2 →</Button>
                      </div>
                    )}

                    {matchingStep === "options" && (
                      <div className="space-y-4">
                        <div className="p-4 bg-blue-50/30 rounded-lg border border-blue-200">
                          <div className="flex items-center justify-between mb-3"><h4 className="text-sm font-medium text-blue-700">Global Options Pool</h4><Button type="button" variant="outline" size="sm" onClick={addGlobalOption} className="text-xs bg-white"><Plus className="h-3 w-3 mr-1" /> Add Option</Button></div>
                          <div className="space-y-2">
                            {globalOptions.map((opt, oIdx) => (
                              <div key={opt.id} className="flex items-center gap-2">
                                <div className="w-6 h-6 rounded-full bg-blue-500 text-white flex items-center justify-center text-xs">{String.fromCharCode(65 + oIdx)}</div>
                                <Input value={opt.option_text} onChange={(e) => updateGlobalOption(opt.id, e.target.value)} className="flex-1 border-blue-200 bg-blue-50/30" placeholder={`Option ${String.fromCharCode(65 + oIdx)}...`} />
                                {globalOptions.length > 1 && <Button type="button" variant="ghost" size="sm" onClick={() => removeGlobalOption(opt.id)} className="text-red-500"><Trash2 className="h-3 w-3" /></Button>}
                              </div>
                            ))}
                          </div>
                        </div>
                        <div className="flex justify-between">
                          <Button type="button" variant="outline" onClick={backToQuestionsStep} className="border-purple-200 text-purple-700">← Back</Button>
                          <Button type="button" onClick={moveToAnswersStep} className="bg-blue-600 hover:bg-blue-700">Continue to Step 3 →</Button>
                        </div>
                      </div>
                    )}

                    {matchingStep === "answers" && (
                      <div className="space-y-6">
                        <div className="flex items-center justify-between border-b pb-2 mb-2">
                          <h4 className="text-sm font-bold text-slate-500 uppercase">Map Column A to Column B</h4>
                          <span className="text-xs text-slate-400 font-medium italic">Assign one correct answer per question</span>
                        </div>
                        {completedQuestions.map((q, qIdx) => (
                          <div key={q.id} className="p-4 bg-white rounded-lg border border-slate-200 shadow-sm hover:border-emerald-200 transition-colors">
                            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                              {/* Left: Question (Column A) */}
                              <div className="md:col-span-5 space-y-2">
                                <div className="text-sm font-bold text-purple-700 flex items-center gap-3">
                                  <div className="w-6 h-6 rounded-full bg-purple-600 text-white flex items-center justify-center text-xs flex-shrink-0">{qIdx+1}</div>
                                  <span className="leading-tight">{q.question_text}</span>
                                </div>
                                {q.image_preview && <img src={q.image_preview} className="h-16 w-16 object-cover rounded border" alt="Item image" />}
                              </div>
                              
                              {/* Center: Indicator */}
                              <div className="hidden md:flex md:col-span-1 items-center justify-center h-full">
                                <ArrowLeft className="h-5 w-5 text-slate-300 rotate-180" />
                              </div>

                              {/* Right: Options (Column B) */}
                              <div className="md:col-span-6 flex flex-wrap gap-2">
                                {globalOptions.filter(o => o.option_text.trim()).map((opt) => (
                                  <button 
                                    key={opt.id} 
                                    type="button" 
                                    onClick={() => setCorrectAnswer(q.id, opt.letter)} 
                                    className={`flex items-center gap-2 px-3 py-2 rounded-lg border transition-all text-left group ${correctAnswers.get(q.id) === opt.letter ? "bg-emerald-600 border-emerald-600 text-white shadow-md scale-105" : "bg-slate-50 border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/50"}`}
                                  >
                                    <div className={`w-5 h-5 rounded-full border flex items-center justify-center text-[10px] font-bold flex-shrink-0 ${correctAnswers.get(q.id) === opt.letter ? "bg-white text-emerald-600 border-white" : "bg-white text-slate-500 border-slate-300 group-hover:border-emerald-400"}`}>
                                      {opt.letter}
                                    </div>
                                    <span className={`text-xs font-semibold ${correctAnswers.get(q.id) === opt.letter ? "text-white" : "text-slate-700"}`}>
                                      {opt.option_text}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        ))}
                        <div className="flex justify-between pt-4">
                          <Button type="button" variant="outline" onClick={backToOptionsStep} className="border-blue-200 text-blue-700">← Back to Step 2</Button>
                          <p className="text-xs text-slate-400 italic self-center">Matches will be created as individual questions</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Essay */}
                {questionType === "essay" && (
                  <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                    <p className="text-sm text-green-800 font-medium">Essay Question: Students will provide written answers.</p>
                    <p className="text-xs text-green-700 mt-1">No answer options needed. Students will type their response during the exam.</p>
                  </div>
                )}

                {/* Topic field - Hidden for matching questions since topics are set per question */}
                {questionType !== "matching" && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
                    <div className="space-y-2">
                      <Label htmlFor="topic" className="text-sm font-semibold">3. Topic *</Label>
                      <Input 
                        id="topic"
                        placeholder="e.g. Mathematics"
                        value={topicName}
                        onChange={(e) => setTopicName(e.target.value)}
                        className="h-10 border-blue-200 focus-visible:ring-blue-500"
                      />
                      <p className="text-[10px] text-slate-500">Auto-created if new. Auto-saves for next question.</p>
                    </div>
                  </div>
                )}

                {/* Explanation field - Hidden for matching questions since topics are set per question, and hidden in Step 3 per user request */}
                {(questionType !== "matching" || matchingStep !== "answers") && (
                  <div className="space-y-3 pt-2">
                    <Label htmlFor="explanation" className="text-sm font-semibold">{questionType === "matching" ? "3. Explanation (Optional)" : "4. Explanation *"}</Label>
                    <Textarea 
                      id="explanation" 
                      placeholder={questionType === "matching" ? "Optional explanation for matching questions..." : "Explain why the answer is correct (shown to students after exam)..."} 
                      value={explanation} 
                      onChange={(e) => setExplanation(e.target.value)} 
                      rows={2} 
                      className="border-blue-200 focus-visible:ring-blue-500 bg-white"
                    />
                  </div>
                )}

              </CardContent>
            </Card>

            {/* 2. OPTIONAL SETTINGS (REMEMBERED & MISC) - Hidden in Step 3 of matching per user request */}
            {(questionType !== "matching" || matchingStep !== "answers") && (
              <Card className="border-slate-200 shadow-sm opacity-90 hover:opacity-100 transition-opacity">
                <CardHeader className="pb-3 border-b border-slate-100">
                  <CardTitle className="flex items-center justify-between text-slate-700 text-sm font-medium">
                    <div className="flex items-center gap-2">
                      <Settings className="h-4 w-4 text-slate-500" />
                      Extra Settings (Auto-Saved)
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-4 space-y-6">
                  
                  {/* Auto-Saved Defaults */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="question_type" className="text-xs text-slate-500">Question Type</Label>
                      <select 
                        id="question_type" 
                        className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-sm focus:ring-blue-500" 
                        value={questionType} 
                        onChange={(e) => setQuestionType(e.target.value as any)}
                      >
                        <option value="multiple_choice">Multiple Choice</option>
                        <option value="true_false">True / False</option>
                        <option value="blank">Fill in the Blank</option>
                        <option value="matching">Matching</option>
                        <option value="essay">Essay</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="points" className="text-xs text-slate-500">Weight / Points</Label>
                      <Input 
                        id="points"
                        type="number"
                        min={1}
                        value={points}
                        onChange={(e) => setPoints(Number(e.target.value))}
                        className="h-9 bg-white text-sm focus-visible:ring-blue-500"
                      />
                    </div>
                  </div>

                  {/* Optional Media */}
                  <div className="pt-4 border-t border-slate-100">
                    <div className="space-y-2">
                      <Label className="text-xs text-slate-500">Question Image (Optional)</Label>
                      <div className="border border-dashed border-slate-300 rounded-lg p-3 bg-slate-50">
                        {imagePreview ? (
                          <div className="relative">
                            <img src={imagePreview} alt="Preview" className="max-h-24 mx-auto rounded-md" />
                            <Button type="button" variant="destructive" size="sm" className="absolute -top-2 -right-2 h-6 w-6 p-0 rounded-full shadow-sm" onClick={removeImage}>×</Button>
                          </div>
                        ) : (
                          <div className="text-center">
                            <Upload className="h-5 w-5 mx-auto text-slate-400 mb-1" />
                            <div className="text-xs text-slate-600">
                              <label htmlFor="image-upload" className="cursor-pointer text-primary hover:underline font-medium">
                                Upload
                                <input ref={fileInputRef} id="image-upload" type="file" accept="image/*" className="sr-only" onChange={handleImageChange} />
                              </label>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          <div className="space-y-4 lg:sticky lg:top-6 self-start">
            <Card>
              <CardHeader><CardTitle className="text-base">Encoding Summary</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between"><span className="text-slate-500">Exam:</span><span className="font-medium text-right line-clamp-1">{exam?.exam_title}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Topic:</span><span className="font-medium text-right truncate pl-4 text-emerald-600">{topicName || "General"}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Type:</span><span className="font-medium capitalize text-right text-emerald-600">{questionType.replace("_", " ")}</span></div>
              </CardContent>
            </Card>

            <div className="flex flex-col gap-3">
              <Button
                type="button"
                className="w-full bg-blue-600 hover:bg-blue-700"
                variant="outline"
                disabled={saving}
                onClick={handlePreview}
              >
                <Eye className="mr-2 h-4 w-4" /> Preview Question
              </Button>

              <Button 
                type="button" 
                size="lg"
                className="w-full bg-emerald-600 hover:bg-emerald-700 shadow-md transition-all text-white" 
                disabled={saving}
                onClick={(e) => handleSubmit(e, true)}
              >
                {saving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</> : <><RotateCcw className="mr-2 h-4 w-4" />Save & Add Another</>}
              </Button>
              
              <Button 
                type="button" 
                variant="outline"
                className="w-full border-slate-300 hover:bg-slate-50"
                disabled={saving}
                onClick={(e) => handleSubmit(e, false)}
              >
                {saving ? "Saving..." : "Save & View Questions"}
              </Button>
              
              <Button type="button" variant="ghost" className="w-full mt-2" onClick={() => router.back()} disabled={saving}>Cancel</Button>
            </div>
          </div>
        </div>
      </form>

      {/* Preview Dialog */}
      <Dialog open={isPreviewDialogOpen} onOpenChange={setIsPreviewDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Eye className="h-5 w-5" /> Question Preview</DialogTitle>
            <DialogDescription>Review how your question will appear to students</DialogDescription>
          </DialogHeader>
          <div className="space-y-6">
            <div className="border-b pb-4">
              <div className="flex items-center gap-2 text-sm text-slate-500 mb-2">
                <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs font-medium">{questionType.replace('_', ' ').toUpperCase()}</span>
                <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-xs font-medium">{points} {points === 1 ? 'Point' : 'Points'}</span>
                {topicName && <span className="px-2 py-1 bg-purple-100 text-purple-700 rounded text-xs font-medium">Topic: {topicName}</span>}
              </div>
            </div>
            <div className="space-y-3">
              <h3 className="font-semibold text-lg">Question:</h3>
              <div className="p-4 bg-slate-50 rounded-lg border">
                <p className="text-base whitespace-pre-wrap">{questionType === 'matching' ? "Matching Items" : (questionText || "No question text provided")}</p>
                {imagePreview && <div className="mt-3"><img src={imagePreview} alt="Question" className="max-w-full h-auto rounded border" /></div>}
              </div>
            </div>
            {(questionType === "multiple_choice" || questionType === "true_false") && (
              <div className="space-y-3">
                <h3 className="font-semibold text-lg">Answer Options:</h3>
                <div className="space-y-2">
                  {options.filter(o => o.option_text?.trim()).map((opt, idx) => (
                    <div key={idx} className={`p-3 rounded-lg border flex items-center gap-3 ${opt.is_correct ? 'bg-green-50 border-green-200' : 'bg-white border-slate-200'}`}>
                      <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${opt.is_correct ? 'bg-green-500 border-green-500' : 'border-slate-300'}`}>{opt.is_correct && <div className="w-2 h-2 rounded-full bg-white" />}</div>
                      <span className={`flex-1 ${opt.is_correct ? 'font-medium text-green-800' : 'text-slate-700'}`}>{String.fromCharCode(65 + idx)}. {opt.option_text}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {questionType === "blank" && (
              <div className="space-y-3">
                <h3 className="font-semibold text-lg">Answer:</h3>
                <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                  <p className="text-blue-800 font-medium">Answer: {options[0]?.option_text || "No answer provided"}</p>
                </div>
              </div>
            )}
            {questionType === "matching" && (
              <div className="space-y-6">
                <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                  <h4 className="font-bold text-slate-800 mb-2">Direction:</h4>
                  <p className="text-sm text-slate-700 italic">
                    Match the items in Column A with the correct definitions in Column B. Write the letter of the correct answer in the space provided before each number.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                  {/* Column A */}
                  <div className="space-y-4">
                    <h4 className="text-base font-bold text-slate-900 border-b pb-1">Column A (Items)</h4>
                    <div className="space-y-6">
                      {completedQuestions.map((q, qIdx) => (
                        <div key={qIdx} className="flex gap-3 items-start">
                          <span className="font-mono text-slate-400 flex-shrink-0">___ {qIdx + 1}.</span>
                          <div className="space-y-2">
                            <span className="text-slate-800 font-medium">{q.question_text}</span>
                            {q.image_preview && <img src={q.image_preview} className="h-20 w-20 object-cover rounded border block" alt="Item" />}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Column B */}
                  <div className="space-y-4">
                    <h4 className="text-base font-bold text-slate-900 border-b pb-1">Column B (Definitions)</h4>
                    <div className="space-y-6">
                      {globalOptions.filter(o => o.option_text.trim()).map((opt, oIdx) => (
                        <div key={oIdx} className="flex gap-3 items-start">
                          <span className="font-bold text-slate-900 flex-shrink-0 w-6 italic">{opt.letter}.</span>
                          <span className="text-slate-700">{opt.option_text}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-8 pt-6 border-t border-slate-100">
                  <h4 className="text-sm font-bold text-emerald-700 mb-3">Answer Key (Admin Only)</h4>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {completedQuestions.map((q, qIdx) => (
                      <div key={q.id} className="text-xs p-2 bg-emerald-50 rounded border border-emerald-100 text-emerald-800">
                        <span className="font-bold">{qIdx + 1}:</span> {correctAnswers.get(q.id) || "N/A"}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
            {explanation && (
              <div className="space-y-3 border-t pt-4">
                <h3 className="font-semibold text-lg">Explanation:</h3>
                <div className="p-4 bg-blue-50 rounded-lg border border-blue-200"><p className="text-sm">{explanation}</p></div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

