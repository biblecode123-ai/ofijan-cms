"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { SafeHTML } from "@/components/ui/safe-html";
import { MatchingQuestion } from "@/components/questions/MatchingQuestion";
import { 
  Clock, 
  ChevronRight, 
  ChevronLeft, 
  CheckCircle, 
  Lightbulb,
  BookOpen,
  AlertCircle,
  Loader2
} from "lucide-react";
import { aiService, type AIContext } from "@/lib/ai-service";
import { dedupeInstructions } from "@/lib/instruction-text";
import { toast } from "sonner";

interface Question {
  id: number;
  question_text: string;
  question_type: "multiple_choice" | "essay" | "blank" | "matching";
  options?: Array<{
    id: number;
    text: string;
  }>;
  matching_data?: {
    left_items: Array<{ id: number; text: string }>;
    right_items: Array<{ id: number; text: string }>;
  };
  correct_answer?: string;
  explanation?: string;
  difficulty: string;
  topic_name: string;
  points: number;
  passage?: {
    id: number;
    title: string;
    content: string;
  };
  merged_instructions?: Array<{
    id: number;
    content: string;
    type: string;
    order_index: number;
  }>;
}

interface StudentExamInterfaceProps {
  examId: number;
  questions: Question[];
  examTitle: string;
  timeLimit: number; // in minutes
  onSubmit: (answers: Record<number, string | { left_id: number; right_id: number }[]>) => void;
}

export function StudentExamInterface({ 
  examId, 
  questions, 
  examTitle, 
  timeLimit, 
  onSubmit 
}: StudentExamInterfaceProps) {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string | { left_id: number; right_id: number }[]>>({});
  const [timeRemaining, setTimeRemaining] = useState(timeLimit * 60); // convert to seconds
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);
  const [aiExplanation, setAiExplanation] = useState("");
  const [isLoadingExplanation, setIsLoadingExplanation] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [aiHint, setAiHint] = useState("");
  const [isLoadingHint, setIsLoadingHint] = useState(false);

  const currentQuestion = questions[currentQuestionIndex];
  const mergedInstructions = dedupeInstructions(currentQuestion?.merged_instructions ?? []).items;
  const progress = ((currentQuestionIndex + 1) / questions.length) * 100;

  // Timer effect
  useEffect(() => {
    if (timeRemaining <= 0 || isSubmitted) return;

    const timer = setInterval(() => {
      setTimeRemaining(prev => {
        if (prev <= 1) {
          handleSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [timeRemaining, isSubmitted]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleAnswerChange = (questionId: number, answer: string) => {
    setAnswers(prev => ({ ...prev, [questionId]: answer }));
  };

  const handleMatchingAnswerChange = (questionId: number, matchingAnswers: { left_id: number; right_id: number }[]) => {
    setAnswers(prev => ({ ...prev, [questionId]: matchingAnswers }));
  };

  const getAnswerString = (questionId: number) => {
    const answer = answers[questionId];
    return typeof answer === 'string' ? answer : '';
  };

  const handleNext = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
      setShowExplanation(false);
      setShowHint(false);
      setAiExplanation("");
      setAiHint("");
    }
  };

  const handlePrevious = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(prev => prev - 1);
      setShowExplanation(false);
      setShowHint(false);
      setAiExplanation("");
      setAiHint("");
    }
  };

  const handleSubmit = () => {
    setIsSubmitted(true);
    onSubmit(answers);
  };

  const handleGetExplanation = async () => {
    if (isLoadingExplanation) return;

    setIsLoadingExplanation(true);
    try {
      const context: AIContext = {
        type: 'exam',
        userRole: 'student',
        subject: currentQuestion.topic_name,
        difficulty: currentQuestion.difficulty
      };

      const response = await aiService.explainQuestion({
        question: currentQuestion.question_text.replace(/<[^>]*>/g, ''),
        answer: getAnswerString(currentQuestion.id),
        options: currentQuestion.options,
        level: 'brief'
      }, context);

      if (response.success) {
        setAiExplanation(response.explanation);
        setShowExplanation(true);
      } else {
        toast.error("Couldn't generate explanation");
      }
    } catch (error) {
      toast.error("Failed to get explanation");
    } finally {
      setIsLoadingExplanation(false);
    }
  };

  const handleGetHint = async () => {
    if (isLoadingHint) return;

    setIsLoadingHint(true);
    try {
      const context: AIContext = {
        type: 'exam',
        userRole: 'student',
        subject: currentQuestion.topic_name,
        difficulty: currentQuestion.difficulty
      };

      const response = await aiService.generateHint(
        currentQuestion.question_text.replace(/<[^>]*>/g, ''),
        1, // Mock student ID
        context
      );

      if (response.success) {
        setAiHint(response.hint);
        setShowHint(true);
      } else {
        toast.error("Couldn't generate hint");
      }
    } catch (error) {
      toast.error("Failed to get hint");
    } finally {
      setIsLoadingHint(false);
    }
  };

  const renderQuestion = () => {
    const currentAnswer = answers[currentQuestion.id];
    const currentAnswerString = typeof currentAnswer === 'string' ? currentAnswer : '';

    switch (currentQuestion.question_type) {
      case "multiple_choice":
        return (
          <div className="space-y-3">
            {currentQuestion.options?.map((option) => (
              <div key={option.id} className="flex items-center space-x-2">
                <input
                  type="radio"
                  name={`question-${currentQuestion.id}`}
                  value={option.text.toString()}
                  id={`option-${option.id}`}
                  checked={currentAnswerString === option.text.toString()}
                  onChange={(e: any) => handleAnswerChange(currentQuestion.id, e.target.value)}
                  className="w-4 h-4"
                />
                <label 
                  htmlFor={`option-${option.id}`}
                  className="text-sm font-medium leading-relaxed cursor-pointer"
                >
                  {option.text}
                </label>
              </div>
            ))}
          </div>
        );

      case "essay":
        return (
          <Textarea
            value={currentAnswerString}
            onChange={(e) => handleAnswerChange(currentQuestion.id, e.target.value)}
            placeholder="Write your answer here..."
            className="min-h-[120px]"
            disabled={isSubmitted}
          />
        );

      case "blank":
        return (
          <Input
            value={currentAnswerString}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleAnswerChange(currentQuestion.id, e.target.value)}
            placeholder="Type your answer..."
            disabled={isSubmitted}
          />
        );

      case "matching":
        if (!currentQuestion.matching_data) {
          return <div className="text-red-500">Matching data not available</div>;
        }
        
        const matchingAnswers = Array.isArray(currentAnswer) ? currentAnswer : [];
        const currentMatchingAnswers = matchingAnswers.reduce((acc, answer) => {
          acc[answer.left_id] = answer.right_id;
          return acc;
        }, {} as Record<number, number>);

        return (
          <MatchingQuestion
            leftItems={currentQuestion.matching_data.left_items}
            rightItems={currentQuestion.matching_data.right_items}
            onSubmit={(newAnswers) => handleMatchingAnswerChange(currentQuestion.id, newAnswers)}
            disabled={isSubmitted}
            showResetButton={false}
            showShuffleButton={false}
          />
        );

      default:
        return null;
    }
  };

  if (isSubmitted) {
    return (
      <Card className="max-w-4xl mx-auto">
        <CardContent className="p-8 text-center">
          <CheckCircle className="h-16 w-16 text-green-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Exam Submitted!</h2>
          <p className="text-gray-600 mb-6">
            Your exam has been submitted successfully. You will receive your results shortly.
          </p>
          <div className="w-full bg-gray-200 rounded-full h-2 mt-4">
            <div 
              className="bg-[#594fb6] h-2 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-xl">{examTitle}</CardTitle>
              <p className="text-sm text-gray-500 mt-1">
                Question {currentQuestionIndex + 1} of {questions.length}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4" />
                <span className={`font-mono font-medium ${
                  timeRemaining < 300 ? "text-red-600" : "text-gray-700"
                }`}>
                  {formatTime(timeRemaining)}
                </span>
              </div>
              <Badge variant="outline">
                {currentQuestion.points} points
              </Badge>
            </div>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2 mt-4">
            <div 
              className="bg-[#594fb6] h-2 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </CardHeader>
      </Card>

      {/* Passage (if exists) */}
      {currentQuestion.passage && (
        <Card className="border-purple-200 bg-purple-50/30 overflow-hidden shadow-sm">
          <CardHeader className="bg-purple-50 py-3 border-b border-purple-100">
            <CardTitle className="text-sm font-bold text-purple-800 flex items-center gap-2">
              <BookOpen className="h-4 w-4" />
              {currentQuestion.passage.title || "Read the Passage Below"}
            </CardTitle>
          </CardHeader>
          <CardContent className="py-4">
            <div className="text-slate-800 leading-relaxed whitespace-pre-wrap text-base max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
              {currentQuestion.passage.content}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Question */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <Badge variant="secondary">{currentQuestion.topic_name}</Badge>
                <Badge variant={
                  currentQuestion.difficulty === 'easy' ? 'default' :
                  currentQuestion.difficulty === 'medium' ? 'secondary' : 'destructive'
                }>
                  {currentQuestion.difficulty}
                </Badge>
              </div>
              {mergedInstructions.length > 0 && (
                <div className="mb-4 space-y-2 bg-amber-50/50 p-3 rounded-md border border-amber-100">
                  <h4 className="text-xs font-bold text-amber-800 uppercase tracking-wider flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" />
                    Instructions
                  </h4>
                  <ul className="list-disc list-inside space-y-1">
                    {mergedInstructions.map((ins, idx) => (
                      <li key={ins.id || idx} className="text-sm text-amber-900 leading-relaxed">
                        <span className="font-semibold text-xs bg-amber-200 px-1.5 py-0.5 rounded mr-1 uppercase">
                          {ins.type}
                        </span>
                        {ins.content}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <CardTitle className="text-lg leading-relaxed">
                <SafeHTML html={currentQuestion.question_text} />
              </CardTitle>
            </div>
            <div className="flex gap-2 ml-4">
              <Button
                variant="outline"
                size="sm"
                onClick={handleGetHint}
                disabled={isLoadingHint || isLoadingExplanation}
                className="flex items-center gap-1"
              >
                {isLoadingHint ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Lightbulb className="h-3 w-3" />
                )}
                Hint
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleGetExplanation}
                disabled={isLoadingHint || isLoadingExplanation}
                className="flex items-center gap-1"
              >
                {isLoadingExplanation ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <BookOpen className="h-3 w-3" />
                )}
                Explain
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* AI Hint */}
          {showHint && (
            <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
              <div className="flex items-start gap-2">
                <Lightbulb className="h-4 w-4 text-[#594fb6] mt-0.5" />
                <div>
                  <h4 className="font-medium text-purple-900 mb-1">Hint</h4>
                  <p className="text-sm text-purple-800">{aiHint}</p>
                </div>
              </div>
            </div>
          )}

          {/* AI Explanation */}
          {showExplanation && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <div className="flex items-start gap-2">
                <BookOpen className="h-4 w-4 text-green-600 mt-0.5" />
                <div>
                  <h4 className="font-medium text-green-900 mb-1">Explanation</h4>
                  <p className="text-sm text-green-800">{aiExplanation}</p>
                </div>
              </div>
            </div>
          )}

          {/* Question Answer */}
          {renderQuestion()}
        </CardContent>
      </Card>

      {/* Navigation */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <Button
              variant="outline"
              onClick={handlePrevious}
              disabled={currentQuestionIndex === 0}
              className="flex items-center gap-2"
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>

            <div className="flex items-center gap-2">
              {Array.from({ length: questions.length }, (_, i) => (
                <div
                  key={i}
                  className={`w-2 h-2 rounded-full ${
                    i === currentQuestionIndex
                      ? "bg-[#594fb6]"
                      : answers[questions[i].id]
                      ? "bg-green-500"
                      : "bg-gray-300"
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              {currentQuestionIndex === questions.length - 1 ? (
                <Button
                  onClick={handleSubmit}
                  className="flex items-center gap-2"
                >
                  <CheckCircle className="h-4 w-4" />
                  Submit Exam
                </Button>
              ) : (
                <Button
                  onClick={handleNext}
                  className="flex items-center gap-2"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Warning for low time */}
      {timeRemaining < 300 && timeRemaining > 0 && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-red-700">
              <AlertCircle className="h-4 w-4" />
              <span className="font-medium">
                Less than 5 minutes remaining! Make sure to submit your exam on time.
              </span>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
