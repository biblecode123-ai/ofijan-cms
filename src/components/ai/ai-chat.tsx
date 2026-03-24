"use client";

import React, { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
    Bot,
    User,
    Send,
    Sparkles,
    Loader2,
    MessageSquare,
    X,
    Minimize2,
    Maximize2,
    RefreshCw,
    Trash2,
    Copy,
    Check
} from "lucide-react";
import { toast } from "sonner";

interface Message {
    id: string;
    role: "user" | "assistant";
    content: string;
    timestamp: Date;
}

interface AIChatProps {
    context?: {
        type: "exam" | "question" | "blog" | "general";
        title?: string;
        content?: string;
        questionId?: number;
    };
    onClose?: () => void;
}

export function AIChat({ context, onClose }: AIChatProps) {
    const [messages, setMessages] = useState<Message[]>([
        {
            id: "1",
            role: "assistant",
            content: getInitialMessage(context?.type),
            timestamp: new Date(),
        },
    ]);
    const [input, setInput] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [isMinimized, setIsMinimized] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    function getInitialMessage(type?: string): string {
        switch (type) {
            case "exam":
                return "Hello! I'm your AI study assistant. I can help you understand exam questions, explain concepts, and provide study tips. What would you like to know about your exam?";
            case "question":
                return "Hi! I'm here to help explain this question. Ask me about the correct answer, the concepts involved, or anything else you'd like to understand better.";
            case "blog":
                return "Welcome! I'm your AI reading assistant. I can help summarize blog posts, explain complex ideas, or answer questions about the content you're reading.";
            default:
                return "Hello! I'm your AI assistant. How can I help you today? I can assist with studying, explain concepts, answer questions, or provide guidance on various topics.";
        }
    }

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const handleSend = async () => {
        if (!input.trim() || isLoading) return;

        const userMessage: Message = {
            id: Date.now().toString(),
            role: "user",
            content: input.trim(),
            timestamp: new Date(),
        };

        setMessages(prev => [...prev, userMessage]);
        setInput("");
        setIsLoading(true);

        try {
            // Simulate AI response
            await new Promise(resolve => setTimeout(resolve, 1500));

            const aiResponse = generateAIResponse(input.trim(), context);

            const assistantMessage: Message = {
                id: (Date.now() + 1).toString(),
                role: "assistant",
                content: aiResponse,
                timestamp: new Date(),
            };

            setMessages(prev => [...prev, assistantMessage]);
        } catch (error) {
            toast.error("Failed to get response. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    const generateAIResponse = (question: string, context?: AIChatProps["context"]): string => {
        const lowerQuestion = question.toLowerCase();

        // Context-specific responses
        if (context?.type === "question") {
            if (lowerQuestion.includes("answer") || lowerQuestion.includes("correct")) {
                return "The correct answer is determined by analyzing the question's requirements and applying the relevant concepts. Would you like me to explain why this is the correct answer?";
            }
            if (lowerQuestion.includes("explain") || lowerQuestion.includes("why")) {
                return "This question tests your understanding of key concepts. The correct answer demonstrates mastery of the subject matter. Let me break down the reasoning step by step...";
            }
        }

        // General responses
        if (lowerQuestion.includes("help")) {
            return "I can help you with:\n\n📚 **Study Assistance** - Explain concepts and answer questions\n\n💡 **Exam Prep** - Break down questions and provide insights\n\n📖 **Content Summary** - Summarize and explain blog posts\n\n🎯 **Study Tips** - Provide effective learning strategies\n\nWhat would you like to explore?";
        }

        if (lowerQuestion.includes("study") || lowerQuestion.includes("learn")) {
            return "Here are some effective study strategies:\n\n1. **Active Recall** - Test yourself instead of re-reading\n2. **Spaced Repetition** - Review material at increasing intervals\n3. **Practice Questions** - Apply concepts to real problems\n4. **Teach Others** - Explain concepts to solidify understanding\n5. **Break It Down** - Divide complex topics into smaller parts\n\nWould you like me to elaborate on any of these?";
        }

        // Default helpful response
        return `That's a great question about "${question.substring(0, 50)}..."\n\nBased on the context, here's what I can tell you:\n\nThe key is to break down the problem into smaller parts and understand the underlying concepts. Would you like me to provide more specific guidance or examples?`;
    };

    const handleCopyMessage = (content: string) => {
        navigator.clipboard.writeText(content);
        toast.success("Copied to clipboard!");
    };

    const handleClearChat = () => {
        setMessages([
            {
                id: "1",
                role: "assistant",
                content: getInitialMessage(context?.type),
                timestamp: new Date(),
            },
        ]);
        toast.success("Chat cleared!");
    };

    if (isMinimized) {
        return (
            <Button
                className="fixed bottom-4 right-4 rounded-full w-12 h-12 bg-violet-600 hover:bg-violet-700 shadow-lg"
                onClick={() => setIsMinimized(false)}
            >
                <MessageSquare className="h-5 w-5" />
            </Button>
        );
    }

    return (
        <Card className="fixed bottom-4 right-4 w-96 h-[500px] shadow-xl border-violet-200 dark:border-violet-800 flex flex-col">
            {/* Header */}
            <CardHeader className="pb-3 border-b bg-gradient-to-r from-violet-50 to-indigo-50 dark:from-violet-950/20 dark:to-indigo-950/20 rounded-t-lg">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <div className="relative">
                            <Bot className="h-6 w-6 text-violet-600" />
                            <span className="absolute -top-1 -right-1 h-3 w-3 bg-green-500 rounded-full border-2 border-white dark:border-slate-900" />
                        </div>
                        <div>
                            <CardTitle className="text-base flex items-center gap-2">
                                AI Assistant
                                <Badge variant="secondary" className="text-xs bg-violet-100 text-violet-700">
                                    <Sparkles className="h-3 w-3 mr-1" />
                                    AI
                                </Badge>
                            </CardTitle>
                            {context?.title && (
                                <p className="text-xs text-muted-foreground truncate max-w-[200px]">
                                    {context.title}
                                </p>
                            )}
                        </div>
                    </div>
                    <div className="flex items-center gap-1">
                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={handleClearChat}
                        >
                            <Trash2 className="h-4 w-4" />
                        </Button>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => setIsMinimized(true)}
                        >
                            <Minimize2 className="h-4 w-4" />
                        </Button>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={onClose}
                        >
                            <X className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
            </CardHeader>

            {/* Messages */}
            <ScrollArea className="flex-1 p-4">
                <div className="space-y-4">
                    {messages.map((message) => (
                        <div
                            key={message.id}
                            className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}
                        >
                            {message.role === "assistant" && (
                                <div className="w-8 h-8 rounded-full bg-violet-100 dark:bg-violet-900 flex items-center justify-center flex-shrink-0">
                                    <Bot className="h-4 w-4 text-violet-600" />
                                </div>
                            )}

                            <div
                                className={`max-w-[80%] rounded-lg p-3 ${message.role === "user"
                                        ? "bg-violet-600 text-white"
                                        : "bg-slate-100 dark:bg-slate-800"
                                    }`}
                            >
                                <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                                <div className={`flex items-center justify-end gap-2 mt-2 ${message.role === "user" ? "text-violet-200" : "text-muted-foreground"}`}>
                                    <button
                                        className="text-xs hover:underline"
                                        onClick={() => handleCopyMessage(message.content)}
                                    >
                                        <Copy className="h-3 w-3" />
                                    </button>
                                    <span className="text-xs">
                                        {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                </div>
                            </div>

                            {message.role === "user" && (
                                <div className="w-8 h-8 rounded-full bg-violet-600 flex items-center justify-center flex-shrink-0">
                                    <User className="h-4 w-4 text-white" />
                                </div>
                            )}
                        </div>
                    ))}

                    {isLoading && (
                        <div className="flex gap-3 justify-start">
                            <div className="w-8 h-8 rounded-full bg-violet-100 dark:bg-violet-900 flex items-center justify-center flex-shrink-0">
                                <Bot className="h-4 w-4 text-violet-600" />
                            </div>
                            <div className="bg-slate-100 dark:bg-slate-800 rounded-lg p-3">
                                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    Thinking...
                                </div>
                            </div>
                        </div>
                    )}

                    <div ref={messagesEndRef} />
                </div>
            </ScrollArea>

            {/* Input */}
            <div className="p-3 border-t bg-slate-50 dark:bg-slate-900 rounded-b-lg">
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        handleSend();
                    }}
                    className="flex gap-2"
                >
                    <Input
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="Ask me anything..."
                        className="flex-1"
                        disabled={isLoading}
                    />
                    <Button type="submit" size="icon" className="bg-violet-600 hover:bg-violet-700" disabled={isLoading || !input.trim()}>
                        <Send className="h-4 w-4" />
                    </Button>
                </form>
            </div>
        </Card>
    );
}

/**
 * Floating chat button that opens the chat
 */
export function AIChatButton({ context }: { context?: AIChatProps["context"] }) {
    const [isOpen, setIsOpen] = useState(false);

    return (
        <>
            <Button
                className="fixed bottom-6 right-6 rounded-full w-14 h-14 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 shadow-lg shadow-violet-500/25 animate-pulse"
                onClick={() => setIsOpen(true)}
            >
                <Bot className="h-6 w-6" />
                <span className="absolute top-0 right-0 -mt-1 -mr-1">
                    <span className="relative flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
                    </span>
                </span>
            </Button>

            {isOpen && <AIChat context={context} onClose={() => setIsOpen(false)} />}
        </>
    );
}
