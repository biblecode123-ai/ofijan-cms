"use client";

import React, { useState } from "react";
<<<<<<< HEAD
import { aiService } from "@/lib/api";
=======
import { aiService } from "@/lib/ai-service";
>>>>>>> 45b2de9b91906ccf16ae7559c5eadbb881028cee
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
    Bot,
    Sparkles,
    Loader2,
    ChevronDown,
    ChevronUp,
    Lightbulb,
    BookOpen,
    Target,
    Zap,
    Copy,
    Check,
    MessageSquare,
    RefreshCw
} from "lucide-react";
import { toast } from "sonner";

interface QuestionExplanationProps {
    questionId: number;
    questionText: string;
    correctAnswer?: string;
    options?: Array<{
        id: number;
        text: string;
        isCorrect: boolean;
    }>;
    explanation?: string;
    initialExplanation?: string;
    onRegenerate?: () => void;
}

interface ExplanationLevel {
    id: string;
    label: string;
    icon: React.ElementType;
    description: string;
}

const EXPLANATION_LEVELS: ExplanationLevel[] = [
    {
        id: "brief",
        label: "Brief",
        icon: Zap,
        description: "Quick summary of the correct answer"
    },
    {
        id: "detailed",
        label: "Detailed",
        icon: BookOpen,
        description: "In-depth explanation with concepts"
    },
    {
        id: "comprehensive",
        label: "Comprehensive",
        icon: Lightbulb,
        description: "Full breakdown with examples and tips"
    },
];

export function AIExplanation({
    questionId,
    questionText,
    correctAnswer,
    options,
    initialExplanation,
    onRegenerate
}: QuestionExplanationProps) {
    const [isExpanded, setIsExpanded] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [explanation, setExplanation] = useState<string>(initialExplanation || "");
    const [selectedLevel, setSelectedLevel] = useState<string>("detailed");
    const [copied, setCopied] = useState(false);

    // AI explanation based on level
    const generateExplanation = async (level: string) => {
        setIsLoading(true);

        try {
            const response = await aiService.explainQuestion({
                question: questionText,
                answer: correctAnswer || "",
                options: options || [],
                level: level as any
            });

            if (response.success && response.explanation) {
                setExplanation(response.explanation);
                toast.success("Explanation generated successfully!");
            } else {
                throw new Error(response.error || "Failed to generate explanation");
            }
        } catch (error: any) {
            console.error("[AI] Error generating explanation:", error);
            toast.error(error.message || "Failed to generate explanation. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleCopy = () => {
        navigator.clipboard.writeText(explanation);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        toast.success("Copied to clipboard!");
    };

    const handleRegenerate = () => {
        generateExplanation(selectedLevel);
        onRegenerate?.();
    };

    return (
        <Card className="bg-gradient-to-br from-violet-50 to-indigo-50 dark:from-violet-950/20 dark:to-indigo-950/20 border-violet-200">
            <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                    <CardTitle className="text-lg flex items-center gap-2 text-violet-700 dark:text-violet-300">
                        <Bot className="h-5 w-5" />
                        AI Explanation
                    </CardTitle>
                    <Badge variant="secondary" className="bg-violet-100 text-violet-700 dark:bg-violet-900 dark:text-violet-300">
                        <Sparkles className="h-3 w-3 mr-1" />
                        AI-Powered
                    </Badge>
                </div>
            </CardHeader>

            <CardContent className="space-y-4">
                {/* Expand/Collapse Button */}
                <Button
                    variant="outline"
                    className="w-full justify-between border-violet-200 hover:bg-violet-50 dark:border-violet-800 dark:hover:bg-violet-900/20"
                    onClick={() => setIsExpanded(!isExpanded)}
                >
                    <span className="flex items-center gap-2">
                        <MessageSquare className="h-4 w-4 text-violet-500" />
                        {isExpanded ? "Hide Explanation" : "Show AI Explanation"}
                    </span>
                    {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </Button>

                {/* Expanded Content */}
                {isExpanded && (
                    <div className="space-y-4 animate-in slide-in-from-top-2 duration-300">
                        {/* Explanation Level Selector */}
                        <div className="flex flex-wrap gap-2">
                            {EXPLANATION_LEVELS.map((level) => (
                                <Button
                                    key={level.id}
                                    variant={selectedLevel === level.id ? "default" : "outline"}
                                    size="sm"
                                    className={`gap-1 ${selectedLevel === level.id
                                        ? "bg-violet-600 hover:bg-violet-700"
                                        : "border-violet-200 hover:bg-violet-50"
                                        }`}
                                    onClick={() => {
                                        setSelectedLevel(level.id);
                                        generateExplanation(level.id);
                                    }}
                                    disabled={isLoading}
                                >
                                    <level.icon className="h-3 w-3" />
                                    {level.label}
                                </Button>
                            ))}
                        </div>

                        {/* Explanation Content */}
                        {isLoading ? (
                            <div className="flex items-center justify-center py-8">
                                <div className="text-center">
                                    <Loader2 className="h-8 w-8 animate-spin text-violet-500 mx-auto mb-2" />
                                    <p className="text-sm text-violet-600 dark:text-violet-400">
                                        Generating {selectedLevel} explanation...
                                    </p>
                                </div>
                            </div>
                        ) : explanation ? (
                            <div className="space-y-3">
                                <div className="prose prose-sm dark:prose-invert max-w-none">
                                    <div className="bg-white dark:bg-slate-900 rounded-lg p-4 border border-violet-100 dark:border-violet-800 whitespace-pre-wrap text-sm">
                                        {explanation}
                                    </div>
                                </div>

                                {/* Action Buttons */}
                                <div className="flex gap-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="gap-1 border-violet-200 hover:bg-violet-50"
                                        onClick={handleCopy}
                                    >
                                        {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                                        {copied ? "Copied!" : "Copy"}
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="gap-1 border-violet-200 hover:bg-violet-50"
                                        onClick={handleRegenerate}
                                    >
                                        <RefreshCw className="h-3 w-3" />
                                        Regenerate
                                    </Button>
                                </div>
                            </div>
                        ) : (
                            <div className="text-center py-4">
                                <Button
                                    className="bg-violet-600 hover:bg-violet-700"
                                    onClick={() => generateExplanation(selectedLevel)}
                                >
                                    <Sparkles className="h-4 w-4 mr-2" />
                                    Generate Explanation
                                </Button>
                            </div>
                        )}

                        {/* Tips */}
                        <div className="text-xs text-muted-foreground bg-slate-50 dark:bg-slate-800/50 p-3 rounded-lg">
                            <p className="font-medium flex items-center gap-1 mb-1">
                                <Target className="h-3 w-3" />
                                Study Tip
                            </p>
                            <p>Use this explanation to understand the underlying concepts. Focus on why the correct answer is right, not just what it is.</p>
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}

/**
 * Compact version for inline use
 */
export function AIExplanationInline({
    questionId,
    questionText,
    correctAnswer
}: {
    questionId: number;
    questionText: string;
    correctAnswer?: string;
}) {
    const [isLoading, setIsLoading] = useState(false);
    const [explanation, setExplanation] = useState<string | null>(null);

    const getQuickExplanation = async () => {
        setIsLoading(true);
        try {
            const response = await aiService.explainQuestion({
                question: questionText,
                answer: correctAnswer || "",
                level: 'brief'
            });
            
            if (response.success && response.explanation) {
                setExplanation(response.explanation);
            }
        } catch (error) {
            console.error("[AI] Error getting quick explanation:", error);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="flex items-center gap-2">
            {!explanation ? (
                <Button
                    variant="ghost"
                    size="sm"
                    className="text-violet-600 hover:text-violet-700 hover:bg-violet-50"
                    onClick={getQuickExplanation}
                    disabled={isLoading}
                >
                    {isLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                        <Sparkles className="h-4 w-4 mr-1" />
                    )}
                    Explain
                </Button>
            ) : (
                <div className="text-sm bg-violet-50 dark:bg-violet-900/20 px-3 py-2 rounded-lg border border-violet-200 dark:border-violet-800">
                    <Sparkles className="h-3 w-3 inline mr-1 text-violet-500" />
                    {explanation}
                </div>
            )}
        </div>
    );
}
