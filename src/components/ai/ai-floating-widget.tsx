"use client";

import React, { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { 
  Bot, 
  MessageSquare, 
  Sparkles, 
  X, 
  Minimize2, 
  Maximize2,
  Send,
  Loader2,
  Lightbulb,
  BookOpen,
  TrendingUp,
  Settings,
  HelpCircle
} from "lucide-react";
import { aiService, type AIContext } from "@/lib/ai-service";
import { toast } from "sonner";

interface AIMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  context?: string;
}

interface AIFloatingWidgetProps {
  context?: AIContext;
  className?: string;
}

export function AIFloatingWidget({ context, className }: AIFloatingWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"chat" | "hints" | "insights">("chat");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Initialize with context-aware greeting
  useEffect(() => {
    if (messages.length === 0 && context) {
      const greeting = getContextualGreeting(context);
      setMessages([{
        id: "1",
        role: "assistant",
        content: greeting,
        timestamp: new Date(),
        context: context.type
      }]);
    }
  }, [context]);

  const getContextualGreeting = (ctx: AIContext): string => {
    switch (ctx.type) {
      case "exam":
        return `Hi! I'm your AI exam assistant. I can help you understand questions and provide hints without giving away answers. What would you like to explore?`;
      case "question":
        return `Hello! I can help you improve this question or generate similar ones. What specific aspect would you like to work on?`;
      case "blog":
        return `Hi! I'm here to help enhance your blog content. I can improve writing, fix grammar, or optimize your content for better engagement.`;
      case "admin":
        return `Welcome! I can provide insights about your content, analyze exam quality, and suggest improvements for better student engagement.`;
      default:
        return `Hello! I'm your AI assistant. How can I help you today?`;
    }
  };

  const handleSendMessage = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: AIMessage = {
      id: Date.now().toString(),
      role: "user",
      content: input.trim(),
      timestamp: new Date(),
      context: context?.type
    };

    setMessages(prev => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      // Simulate AI response based on context
      const response = await simulateAIResponse(input.trim(), context);
      
      const assistantMessage: AIMessage = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: response,
        timestamp: new Date(),
        context: context?.type
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      console.error("AI response failed:", error);
      toast.error("AI response failed. Please try again.");
      
      const errorMessage: AIMessage = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: "I'm having trouble responding right now. Please try again.",
        timestamp: new Date(),
        context: context?.type
      };
      
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const simulateAIResponse = async (message: string, ctx?: AIContext): Promise<string> => {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Context-aware responses
    if (ctx?.type === "exam") {
      if (message.toLowerCase().includes("hint") || message.toLowerCase().includes("help")) {
        return "I can provide guidance! Think about what the question is really asking. What concept is being tested here? Try to break down the problem into smaller steps.";
      }
      if (message.toLowerCase().includes("explain")) {
        return "Let me explain this concept step by step. First, identify what the question is asking, then think about the relevant principles that apply.";
      }
    }

    if (ctx?.type === "question") {
      if (message.toLowerCase().includes("improve") || message.toLowerCase().includes("better")) {
        return "I can help improve this question! Consider making it clearer, more specific, and ensuring it tests the intended learning objective.";
      }
      if (message.toLowerCase().includes("similar")) {
        return "I can generate similar questions that test the same concept but with different scenarios or wording.";
      }
    }

    // Default responses
    const responses = [
      "That's an interesting question! Let me think about the best way to help you.",
      "I understand what you're looking for. Here's how I can assist you with that.",
      "Great question! Based on the context, I'd suggest approaching it this way.",
      "I can definitely help with that. Let me provide some guidance."
    ];

    return responses[Math.floor(Math.random() * responses.length)];
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const getContextIcon = () => {
    switch (context?.type) {
      case "exam": return <Lightbulb className="h-4 w-4" />;
      case "question": return <BookOpen className="h-4 w-4" />;
      case "blog": return <Sparkles className="h-4 w-4" />;
      case "admin": return <TrendingUp className="h-4 w-4" />;
      default: return <Bot className="h-4 w-4" />;
    }
  };

  const getContextBadge = () => {
    switch (context?.type) {
      case "exam": return "Exam Helper";
      case "question": return "Question Assistant";
      case "blog": return "Content Enhancer";
      case "admin": return "Admin Insights";
      default: return "AI Assistant";
    }
  };

  if (!isOpen) {
    return (
      <div className={`fixed bottom-6 right-6 z-50 ${className}`}>
        <Button
          onClick={() => setIsOpen(true)}
          size="lg"
          className="rounded-full w-14 h-14 shadow-lg bg-gradient-to-r from-[#594fb6] to-purple-600 hover:from-[#4a41a0] hover:to-purple-700 border-2 border-white"
        >
          <Bot className="h-6 w-6 text-white" />
        </Button>
        {context && (
          <Badge className="absolute -top-2 -right-2 text-xs bg-green-500">
            {getContextBadge()}
          </Badge>
        )}
      </div>
    );
  }

  return (
    <div className={`fixed bottom-6 right-6 z-50 ${className}`}>
      <Card className={`w-96 shadow-2xl border-0 ${isMinimized ? 'h-14' : 'h-[600px]'} transition-all duration-300 bg-white`}>
        {/* Header */}
        <CardHeader className="pb-2 bg-gradient-to-r from-[#594fb6] to-purple-600 text-white rounded-t-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {getContextIcon()}
              <CardTitle className="text-sm font-semibold">AI Assistant</CardTitle>
              {context && (
                <Badge variant="secondary" className="text-xs bg-white/20 text-white border-white/30">
                  {getContextBadge()}
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsMinimized(!isMinimized)}
                className="h-8 w-8 p-0 text-white hover:bg-white/20"
              >
                {isMinimized ? <Maximize2 className="h-4 w-4" /> : <Minimize2 className="h-4 w-4" />}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsOpen(false)}
                className="h-8 w-8 p-0 text-white hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {!isMinimized && (
            <div className="flex gap-1 mt-2">
              <Button
                variant={activeTab === "chat" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setActiveTab("chat")}
                className={`text-xs ${activeTab === "chat" ? "bg-white/20 text-white" : "text-white/70 hover:text-white"}`}
              >
                <MessageSquare className="h-3 w-3 mr-1" />
                Chat
              </Button>
              <Button
                variant={activeTab === "hints" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setActiveTab("hints")}
                className={`text-xs ${activeTab === "hints" ? "bg-white/20 text-white" : "text-white/70 hover:text-white"}`}
              >
                <Lightbulb className="h-3 w-3 mr-1" />
                Hints
              </Button>
              <Button
                variant={activeTab === "insights" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setActiveTab("insights")}
                className={`text-xs ${activeTab === "insights" ? "bg-white/20 text-white" : "text-white/70 hover:text-white"}`}
              >
                <TrendingUp className="h-3 w-3 mr-1" />
                Insights
              </Button>
            </div>
          )}
        </CardHeader>

        {!isMinimized && (
          <>
            <Separator />

            {/* Content */}
            <CardContent className="p-0 flex flex-col h-[500px]">
              {activeTab === "chat" && (
                <>
                  <ScrollArea className="flex-1 p-4">
                    <div className="space-y-4">
                      {messages.map((message) => (
                        <div
                          key={message.id}
                          className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
                        >
                          <div
                            className={`max-w-[80%] rounded-lg p-3 ${
                              message.role === "user"
                                ? "bg-[#594fb6] text-white"
                                : "bg-gray-100 text-gray-900"
                            }`}
                          >
                            <p className="text-sm">{message.content}</p>
                            <p className="text-xs opacity-70 mt-1">
                              {message.timestamp.toLocaleTimeString()}
                            </p>
                          </div>
                        </div>
                      ))}
                      {isLoading && (
                        <div className="flex justify-start">
                          <div className="bg-gray-100 rounded-lg p-3">
                            <Loader2 className="h-4 w-4 animate-spin text-gray-600" />
                          </div>
                        </div>
                      )}
                      <div ref={messagesEndRef} />
                    </div>
                  </ScrollArea>

                  <Separator />

                  {/* Input */}
                  <div className="p-4">
                    <div className="flex gap-2">
                      <Input
                        ref={inputRef}
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyPress={handleKeyPress}
                        placeholder="Ask me anything..."
                        disabled={isLoading}
                        className="flex-1"
                      />
                      <Button
                        onClick={handleSendMessage}
                        disabled={isLoading || !input.trim()}
                        size="sm"
                        className="bg-[#594fb6] hover:bg-[#4a41a0]"
                      >
                        {isLoading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>
                </>
              )}

              {activeTab === "hints" && (
                <div className="p-4">
                  <div className="text-center py-8">
                    <Lightbulb className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                    <h3 className="font-semibold text-gray-900 mb-2">Quick Hints</h3>
                    <p className="text-sm text-gray-600 mb-4">
                      Contextual hints and guidance for your current task
                    </p>
                    <div className="space-y-2">
                      <Button variant="outline" className="w-full justify-start" onClick={() => {
                        setMessages(prev => [...prev, {
                          id: Date.now().toString(),
                          role: "assistant", 
                          content: "Here's a hint: Break down the problem into smaller, manageable steps. What's the first thing you need to identify?",
                          timestamp: new Date()
                        }]);
                      }}>
                        💡 Get a hint
                      </Button>
                      <Button variant="outline" className="w-full justify-start" onClick={() => {
                        setMessages(prev => [...prev, {
                          id: Date.now().toString(),
                          role: "assistant",
                          content: "Let me explain the key concept: Focus on understanding the 'why' behind the answer, not just memorizing it.",
                          timestamp: new Date()
                        }]);
                      }}>
                        📚 Explain concept
                      </Button>
                      <Button variant="outline" className="w-full justify-start" onClick={() => {
                        setMessages(prev => [...prev, {
                          id: Date.now().toString(),
                          role: "assistant",
                          content: "Try this approach: Look for patterns and connections to what you already know. What familiar concepts apply here?",
                          timestamp: new Date()
                        }]);
                      }}>
                        🎯 Suggest approach
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "insights" && (
                <div className="p-4">
                  <div className="text-center py-8">
                    <TrendingUp className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                    <h3 className="font-semibold text-gray-900 mb-2">AI Insights</h3>
                    <p className="text-sm text-gray-600 mb-4">
                      Analysis and suggestions based on current context
                    </p>
                    <div className="space-y-3">
                      <div className="bg-purple-50 p-3 rounded-lg">
                        <h4 className="font-medium text-purple-900 mb-1">Performance Analysis</h4>
                        <p className="text-sm text-purple-700">
                          Your progress is improving! Keep focusing on understanding concepts rather than memorization.
                        </p>
                      </div>
                      <div className="bg-green-50 p-3 rounded-lg">
                        <h4 className="font-medium text-green-900 mb-1">Study Tip</h4>
                        <p className="text-sm text-green-700">
                          Try explaining concepts in your own words - it's a great way to check understanding.
                        </p>
                      </div>
                      <div className="bg-purple-50 p-3 rounded-lg">
                        <h4 className="font-medium text-purple-900 mb-1">Next Steps</h4>
                        <p className="text-sm text-purple-700">
                          Focus on areas where you're struggling. Practice makes perfect!
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </>
        )}
      </Card>
    </div>
  );
}
