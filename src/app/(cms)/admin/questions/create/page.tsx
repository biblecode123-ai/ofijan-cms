"use client";

import React, { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { questionApi, examApi, topicApi, type Exam, type Topic } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Plus, Trash2, CheckCircle2, HelpCircle, Upload, FileQuestion, Settings, Edit, Eye } from "lucide-react";

interface QuestionOption {
  id: number;
  option_text: string;
  is_correct: boolean;
}

export default function CreateQuestionPage() {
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

  const [questionText, setQuestionText] = useState("");
  const [questionType, setQuestionType] = useState<"multiple_choice" | "essay" | "blank" | "matching">("multiple_choice");
  const [explanation, setExplanation] = useState("");
  const [points, setPoints] = useState(1);

  const [options, setOptions] = useState<QuestionOption[]>([
    { id: 1, option_text: "", is_correct: false },
    { id: 2, option_text: "", is_correct: false },
    { id: 3, option_text: "", is_correct: false },
    { id: 4, option_text: "", is_correct: false },
  ]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [examsData, topicsData] = await Promise.all([
        examApi.getAll(),
        topicApi.getAll()
      ]);
      setExams(examsData || []);
      setTopics(topicsData || []);
    } catch (err: any) {
      console.error("Failed to fetch data:", err);
      toast.error("Failed to load exams or topics");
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
    setOptions([...options, { id: Date.now(), option_text: "", is_correct: false }]);
  };

  const removeOption = (id: number) => {
    if (options.length <= 2) {
      toast.error("At least 2 options are required");
      return;
    }
    setOptions(options.filter((opt) => opt.id !== id));
  };

  const setCorrectOption = (id: number) => {
    setOptions(options.map((opt) => ({ ...opt, is_correct: opt.id === id })));
  };

  const validateForm = (): boolean => {
    if (!selectedExamId) {
      toast.error("Please select an exam first");
      return false;
    }
    if (!questionText.trim()) {
      toast.error("Please enter question text");
      return false;
    }
    if (questionType === "multiple_choice") {
      const filledOptions = options.filter((o) => o.option_text.trim());
      if (filledOptions.length < 2) {
        toast.error("Please add at least 2 options");
        return false;
      }
      const hasCorrect = options.some((o) => o.is_correct && o.option_text.trim());
      if (!hasCorrect) {
        toast.error("Please select the correct answer");
        return false;
      }
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      setSaving(true);
      const questionData: any = {
        question_text: questionText,
        question_type: questionType,
        exam_id: selectedExamId,
        topic_id: selectedTopicId || undefined,
        points: points,
        explanation: explanation || undefined,
      };

      if (questionType === "multiple_choice") {
        questionData.options = options
          .filter((o) => o.option_text.trim())
          .map((o) => ({ option_text: o.option_text, is_correct: o.is_correct }));
      }

      if (questionImage) {
        const reader = new FileReader();
        const imageData = await new Promise<string>((resolve) => {
          reader.onload = () => resolve(reader.result as string);
          reader.readAsDataURL(questionImage);
        });
        questionData.question_image = imageData;
      }

      await questionApi.create(questionData);
      toast.success("Question created successfully!");
      router.push("/admin/questions");
    } catch (err: any) {
      console.error("Failed to create question:", err);
      toast.error(err.message || "Failed to create question");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-slate-500">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" onClick={() => router.back()}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Add Question</h1>
            <p className="text-slate-500">Add a new question to a category</p>
          </div>
        </div>
      </div>

      {exams.length === 0 ? (
        <Card>
          <CardContent className="py-10">
            <div className="text-center">
              <FileQuestion className="h-12 w-12 mx-auto text-slate-400 mb-4" />
              <h3 className="text-lg font-semibold text-slate-900 mb-2">No Exams Found</h3>
              <p className="text-slate-500 mb-4">You need to create an exam first before adding questions.</p>
              <Button onClick={() => router.push("/admin/exams")}>Go to Exams</Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Settings className="h-5 w-5" />
                    Select Exam & Topic
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="exam">Exam *</Label>
                    <select 
                      id="exam" 
                      className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm" 
                      value={selectedExamId} 
                      onChange={(e) => setSelectedExamId(Number(e.target.value))} 
                      required
                    >
                      <option value={0}>Select an exam</option>
                      {exams.map((exam) => (
                        <option key={exam.id} value={exam.id}>{exam.exam_title}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="topic">Topic (Optional)</Label>
                    <select 
                      id="topic" 
                      className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm" 
                      value={selectedTopicId} 
                      onChange={(e) => setSelectedTopicId(Number(e.target.value))}
                    >
                      <option value={0}>Select a topic</option>
                      {topics.map((topic) => (
                        <option key={topic.id} value={topic.id}>{topic.name || topic.topic_name}</option>
                      ))}
                    </select>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <HelpCircle className="h-5 w-5" />
                    Question Details
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="question_text">Question Text *</Label>
                    <Textarea 
                      id="question_text" 
                      placeholder="Enter your question here..." 
                      value={questionText} 
                      onChange={(e) => setQuestionText(e.target.value)} 
                      required 
                      rows={4} 
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="question_type">Question Type</Label>
                    <select 
                      id="question_type" 
                      className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm" 
                      value={questionType} 
                      onChange={(e) => setQuestionType(e.target.value as any)}
                    >
                      <option value="multiple_choice">Multiple Choice</option>
                      <option value="essay">Essay</option>
                      <option value="blank">Fill in the Blank</option>
                      <option value="matching">Matching</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <Label>Question Image (Optional)</Label>
                    <div className="border-2 border-dashed border-slate-200 rounded-lg p-4">
                      {imagePreview ? (
                        <div className="relative">
                          <img src={imagePreview} alt="Preview" className="max-h-48 mx-auto rounded-lg" />
                          <Button type="button" variant="destructive" size="sm" className="absolute top-2 right-2" onClick={removeImage}>Remove</Button>
                        </div>
                      ) : (
                        <div className="text-center">
                          <Upload className="h-8 w-8 mx-auto text-slate-400 mb-2" />
                          <div className="flex text-sm text-slate-600 justify-center">
                            <label htmlFor="image-upload" className="cursor-pointer">
                              <span className="text-primary font-semibold">Upload</span>
                              <input ref={fileInputRef} id="image-upload" type="file" accept="image/*" className="sr-only" onChange={handleImageChange} />
                            </label>
                            <span className="pl-1">or drag and drop</span>
                          </div>
                          <p className="text-xs text-slate-500">PNG, JPG, GIF up to 5MB</p>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {questionType === "multiple_choice" && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <span className="flex items-center gap-2"><CheckCircle2 className="h-5 w-5" />Answer Options</span>
                      <Button type="button" variant="outline" size="sm" onClick={addOption}><Plus className="h-4 w-4 mr-1" />Add Option</Button>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-sm text-slate-500 mb-4">Select the radio button next to the correct answer</p>
                    {options.map((option, index) => (
                      <div key={option.id} className="flex items-center gap-3">
                        <button 
                          type="button" 
                          className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${option.is_correct ? "bg-emerald-500 border-emerald-500" : "border-slate-300"}`} 
                          onClick={() => setCorrectOption(option.id)}
                        >
                          {option.is_correct && <div className="h-2.5 w-2.5 rounded-full bg-white" />}
                        </button>
                        <Input 
                          placeholder={`Option ${index + 1}`} 
                          value={option.option_text} 
                          onChange={(e) => { 
                            const newOptions = options.map((opt) => opt.id === option.id ? { ...opt, option_text: e.target.value } : opt);
                            setOptions(newOptions);
                          }} 
                          className="flex-1" 
                        />
                        <Button type="button" variant="ghost" size="icon" onClick={() => removeOption(option.id)} disabled={options.length <= 2}><Trash2 className="h-4 w-4 text-red-500" /></Button>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Settings className="h-5 w-5" />Additional Settings</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="points">Points</Label>
                    <Input id="points" type="number" min={1} value={points} onChange={(e) => setPoints(Number(e.target.value))} />
                    <p className="text-xs text-slate-500">Default: 1 point</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="explanation">Explanation (Optional)</Label>
                    <Textarea id="explanation" placeholder="Explain why this is the correct answer..." value={explanation} onChange={(e) => setExplanation(e.target.value)} rows={3} />
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="space-y-6">
              <Card>
                <CardHeader><CardTitle className="text-base">Summary</CardTitle></CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="flex justify-between"><span className="text-slate-500">Exam:</span><span className="font-medium">{exams.find((e) => e.id === selectedExamId)?.exam_title || "Not selected"}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Topic:</span><span className="font-medium">{topics.find((t) => t.id === selectedTopicId)?.name || topics.find((t) => t.id === selectedTopicId)?.topic_name || "None"}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Type:</span><span className="font-medium capitalize">{questionType.replace("_", " ")}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Points:</span><span className="font-medium">{points}</span></div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-base flex items-center gap-2"><FileQuestion className="h-4 w-4" />Available Categories</CardTitle></CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="flex justify-between"><span className="text-slate-500">Total Exams:</span><span className="font-medium">{exams.length}</span></div>
                </CardContent>
              </Card>

              <div className="flex flex-col gap-2">
                <Button type="submit" className="w-full" disabled={saving || !selectedExamId}>
                  {saving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Creating...</> : <><Plus className="mr-2 h-4 w-4" />Add Question</>}
                </Button>
                <Button type="button" variant="outline" className="w-full" onClick={() => router.back()} disabled={saving}>Cancel</Button>
              </div>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
