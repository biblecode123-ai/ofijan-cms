"use client";

import React, { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { 
  Sparkles, 
  RefreshCw, 
  CheckCircle, 
  BookOpen, 
  Lightbulb,
  Loader2,
  X
} from "lucide-react";
import { aiService, type AIContext } from "@/lib/ai-service";
import { toast } from "sonner";

interface AITextToolbarProps {
  selectedText: string;
  position: { x: number; y: number };
  onClose: () => void;
  context?: AIContext;
  onReplaceText?: (originalText: string, newText: string) => void;
}

interface ToolbarAction {
  id: string;
  label: string;
  icon: React.ElementType;
  action: string;
  description: string;
}

export function AITextToolbar({ 
  selectedText, 
  position, 
  onClose, 
  context, 
  onReplaceText 
}: AITextToolbarProps) {
  const [isLoading, setIsLoading] = useState<string | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [result, setResult] = useState("");
  const toolbarRef = useRef<HTMLDivElement>(null);

  const actions: ToolbarAction[] = [
    {
      id: "improve",
      label: "Improve",
      icon: Sparkles,
      action: "enhance",
      description: "Enhance clarity and quality"
    },
    {
      id: "rewrite",
      label: "Rewrite", 
      icon: RefreshCw,
      action: "rewrite",
      description: "Rewrite with better flow"
    },
    {
      id: "grammar",
      label: "Fix Grammar",
      icon: CheckCircle,
      action: "grammar",
      description: "Fix grammar and spelling"
    },
    {
      id: "explain",
      label: "Explain",
      icon: BookOpen,
      action: "explain",
      description: "Explain this concept"
    },
    {
      id: "simplify",
      label: "Simplify",
      icon: Lightbulb,
      action: "simplify",
      description: "Make it easier to understand"
    }
  ];

  // Close toolbar when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  // Adjust position if toolbar goes off-screen
  const adjustedPosition = React.useMemo(() => {
    if (typeof window === 'undefined') return position;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const toolbarWidth = 280; // Approximate width
    const toolbarHeight = 400; // Approximate height when expanded

    let x = position.x;
    let y = position.y;

    // Adjust horizontal position
    if (x + toolbarWidth > viewportWidth) {
      x = viewportWidth - toolbarWidth - 10;
    }
    if (x < 10) {
      x = 10;
    }

    // Adjust vertical position
    if (y + toolbarHeight > viewportHeight) {
      y = position.y - 50; // Position above the selection
    }
    if (y < 10) {
      y = 10;
    }

    return { x, y };
  }, [position]);

  const handleAction = async (action: ToolbarAction) => {
    if (isLoading) return;

    setIsLoading(action.id);
    setShowResult(false);

    try {
      let response;

      switch (action.action) {
        case "enhance":
          response = await aiService.enhanceContent(selectedText, context?.type === "blog" ? "blog" : "question", context);
          break;
        case "grammar":
          response = await aiService.fixGrammar(selectedText);
          break;
        case "explain":
          response = await aiService.explainQuestion(
            { question: selectedText, level: "brief" },
            context
          );
          break;
        default:
          // For rewrite and simplify, use enhance with different context
          const aiContext: AIContext = {
            type: context?.type || "general",
            userRole: context?.userRole,
            subject: context?.subject,
            difficulty: context?.difficulty,
            metadata: { ...context?.metadata, action: action.action }
          };
          response = await aiService.enhanceContent(selectedText, "question", aiContext);
      }

      if (response.success && response.content) {
        setResult(response.content);
        setShowResult(true);
      } else {
        toast.error(response.error || "Failed to process text");
      }
    } catch (error) {
      console.error("AI action failed:", error);
      toast.error("AI processing failed. Please try again.");
    } finally {
      setIsLoading(null);
    }
  };

  const handleApplyChange = () => {
    if (result && onReplaceText) {
      onReplaceText(selectedText, result);
      toast.success("Text updated successfully");
      onClose();
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(result);
    toast.success("Text copied to clipboard");
  };

  if (showResult) {
    return (
      <Card 
        ref={toolbarRef}
        className="fixed z-50 w-80 shadow-2xl border-0 bg-white"
        style={{ 
          left: `${adjustedPosition.x}px`, 
          top: `${adjustedPosition.y}px` 
        }}
      >
        <CardContent className="p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-blue-600" />
              <span className="font-medium text-sm">AI Enhanced Text</span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="h-6 w-6 p-0"
            >
              <X className="h-3 w-3" />
            </Button>
          </div>

          <div className="space-y-3">
            <div>
              <p className="text-xs text-gray-500 mb-1">Original:</p>
              <div className="p-2 bg-gray-50 rounded text-sm text-gray-700 max-h-20 overflow-y-auto">
                {selectedText}
              </div>
            </div>

            <div>
              <p className="text-xs text-gray-500 mb-1">Enhanced:</p>
              <div className="p-2 bg-blue-50 rounded text-sm text-gray-900 max-h-32 overflow-y-auto">
                {result}
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              {onReplaceText && (
                <Button
                  size="sm"
                  onClick={handleApplyChange}
                  className="flex-1 bg-blue-600 hover:bg-blue-700"
                >
                  Apply
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={handleCopy}
              >
                Copy
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setShowResult(false)}
              >
                Back
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card 
      ref={toolbarRef}
      className="fixed z-50 shadow-2xl border-0 bg-white"
      style={{ 
        left: `${adjustedPosition.x}px`, 
        top: `${adjustedPosition.y}px` 
      }}
    >
      <CardContent className="p-2">
        <div className="flex items-center gap-1">
          {actions.map((action, index) => (
            <React.Fragment key={action.id}>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleAction(action)}
                disabled={isLoading !== null}
                className="h-8 px-2 hover:bg-gray-100"
                title={action.description}
              >
                {isLoading === action.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <action.icon className="h-4 w-4" />
                )}
              </Button>
              {index < actions.length - 1 && <Separator orientation="vertical" className="h-6" />}
            </React.Fragment>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// Hook to detect text selection
export function useTextSelection() {
  const [selection, setSelection] = useState<{
    text: string;
    position: { x: number; y: number };
  } | null>(null);

  useEffect(() => {
    const handleSelectionChange = () => {
      const sel = window.getSelection();
      if (sel && sel.toString().trim().length > 0) {
        const range = sel.getRangeAt(0);
        const rect = range.getBoundingClientRect();
        
        setSelection({
          text: sel.toString().trim(),
          position: {
            x: rect.left + window.scrollX,
            y: rect.bottom + window.scrollY + 5
          }
        });
      } else {
        setSelection(null);
      }
    };

    document.addEventListener('mouseup', handleSelectionChange);
    document.addEventListener('keyup', handleSelectionChange);

    return () => {
      document.removeEventListener('mouseup', handleSelectionChange);
      document.removeEventListener('keyup', handleSelectionChange);
    };
  }, []);

  return selection;
}
