/**
 * Enhanced AI Service for context-aware content enhancement
 * This service provides methods to enhance content using AI with context awareness.
 * Integrates with backend API that uses Gemini/OpenAI for intelligent processing.
 */

// Import the internal fetchApi function
import type { Question, Topic, Exam } from './api';

// Re-implement fetchApi since it's not exported
async function fetchApi<T>(
  endpoint: string,
  options: RequestInit = {},
  cacheMode?: string
): Promise<T> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  const API_URL = process.env.APP_URL || process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 
    'https://ofijan.barakaagroplc.com/api'; // Default to production backend

  const headers: HeadersInit = {
    "Content-Type": "application/json",
    "Accept": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  try {
    const response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers,
      credentials: 'include',
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return await response.json();
  } catch (error) {
    console.error('API request failed:', error);
    throw error;
  }
}

export interface AIResponse {
  success: boolean;
  content: string;
  error?: string;
  data?: any;
}

export interface AIContext {
  type: "exam" | "question" | "admin" | "student" | "general" | "blog";
  userId?: number;
  userRole?: "admin" | "encoder" | "teacher" | "student";
  subject?: string;
  difficulty?: string;
  metadata?: Record<string, any>;
}

export interface HeadlineOption {
  headline: string;
  explanation: string;
  score: number;
}

export interface ValidationScores {
  originality: number;
  value: number;
  engagement: number;
}

export interface OptimizeHeadlineResponse extends AIResponse {
  options?: HeadlineOption[];
}

export interface ValidateContentResponse extends AIResponse {
  scores?: ValidationScores;
  notes?: string;
}

export interface ExplainQuestionResponse extends AIResponse {
  explanation: string;
  level: "brief" | "detailed" | "step-by-step";
  hints?: string[];
  followUpQuestions?: string[];
}

export interface HintResponse extends AIResponse {
  hint: string;
  nextStep?: string;
  conceptualClue?: string;
}

export interface AnalyzeExamResponse extends AIResponse {
  difficulty: number;
  qualityScore: number;
  suggestions: string[];
  topicBalance: Record<string, number>;
}

export const aiService = {
  /**
   * Enhanced content improvement with context awareness
   */
  async enhanceContent(content: string, type: 'blog' | 'question', context?: AIContext): Promise<AIResponse> {
    if (!content || content.trim().length < 10) {
      return {
        success: false,
        content: content,
        error: "Content too short to enhance."
      };
    }

    try {
      const response = await fetchApi<any>("/ai/enhance-content", {
        method: "POST",
        body: JSON.stringify({
          content,
          type,
          context: {
            userRole: context?.userRole || 'encoder',
            subject: context?.subject,
            metadata: context?.metadata
          }
        })
      });

      if (response?.success) {
        return {
          success: true,
          content: response.content || content,
          data: response.data
        };
      } else {
        return {
          success: false,
          content: content,
          error: response?.error || "Failed to enhance content."
        };
      }
    } catch (error: any) {
      console.error("AI enhancement failed:", error);
      return {
        success: false,
        content: content,
        error: error.message || "Network error occurred."
      };
    }
  },

  /**
   * Generate contextual hints for exam questions (anti-cheating aware)
   */
  async generateHint(questionText: string, studentId: number, context?: AIContext): Promise<HintResponse> {
    try {
      const response = await fetchApi<any>("/ai/generate-hint", {
        method: "POST",
        body: JSON.stringify({
          questionText,
          studentId,
          context: {
            userRole: 'student',
            subject: context?.subject,
            difficulty: context?.difficulty,
            metadata: context?.metadata
          }
        })
      });

      if (response?.success) {
        return {
          success: true,
          content: response.hint || "",
          hint: response.hint,
          nextStep: response.nextStep,
          conceptualClue: response.conceptualClue
        };
      } else {
        return {
          success: false,
          content: "",
          hint: "I can't provide a hint right now. Please try again.",
          error: response?.error
        };
      }
    } catch (error: any) {
      return {
        success: false,
        content: "",
        hint: "Network error occurred. Please try again.",
        error: error.message
      };
    }
  },

  /**
   * Enhanced question explanations with multiple levels
   */
  async explainQuestion(questionData: {
    question: string;
    answer?: string;
    options?: any[];
    level?: "brief" | "detailed" | "step-by-step";
  }, context?: AIContext): Promise<ExplainQuestionResponse> {
    try {
      const response = await fetchApi<any>("/ai/explain-question", {
        method: "POST",
        body: JSON.stringify({
          ...questionData,
          context: {
            userRole: context?.userRole || 'student',
            subject: context?.subject,
            metadata: context?.metadata
          }
        })
      });

      if (response?.success) {
        return {
          success: true,
          content: response.explanation || "",
          explanation: response.explanation,
          level: response.level || questionData.level || "brief",
          hints: response.hints,
          followUpQuestions: response.followUpQuestions
        };
      } else {
        return {
          success: false,
          content: "",
          explanation: "Unable to generate explanation.",
          level: "brief",
          error: response?.error
        };
      }
    } catch (error: any) {
      return {
        success: false,
        content: "",
        explanation: "Network error occurred.",
        level: "brief",
        error: error.message
      };
    }
  },

  /**
   * Analyze exam performance and quality
   */
  async analyzeExam(examData: {
    questions: any[];
    title: string;
    category: string;
  }, context?: AIContext): Promise<AnalyzeExamResponse> {
    try {
      const response = await fetchApi<any>("/ai/analyze-exam", {
        method: "POST",
        body: JSON.stringify({
          ...examData,
          context: {
            userRole: context?.userRole || 'admin',
            metadata: context?.metadata
          }
        })
      });

      if (response?.success) {
        return {
          success: true,
          content: JSON.stringify(response.suggestions || []),
          difficulty: response.difficulty,
          qualityScore: response.qualityScore,
          suggestions: response.suggestions || [],
          topicBalance: response.topicBalance || {}
        };
      } else {
        return {
          success: false,
          content: "",
          difficulty: 0,
          qualityScore: 0,
          suggestions: [],
          topicBalance: {},
          error: response?.error
        };
      }
    } catch (error: any) {
      return {
        success: false,
        content: "",
        difficulty: 0,
        qualityScore: 0,
        suggestions: [],
        topicBalance: {},
        error: error.message
      };
    }
  },

  /**
   * Generate similar questions based on existing one
   */
  async generateSimilarQuestions(questionText: string, count: number = 3, context?: AIContext): Promise<AIResponse> {
    try {
      const response = await fetchApi<any>("/ai/generate-similar", {
        method: "POST",
        body: JSON.stringify({
          questionText,
          count,
          context: {
            userRole: context?.userRole || 'encoder',
            subject: context?.subject,
            difficulty: context?.difficulty,
            metadata: context?.metadata
          }
        })
      });

      if (response?.success) {
        return {
          success: true,
          content: response.content,
          data: response.data // Array of generated questions
        };
      } else {
        return {
          success: false,
          content: "",
          error: response?.error || "Failed to generate similar questions."
        };
      }
    } catch (error: any) {
      return {
        success: false,
        content: "",
        error: error.message || "Network error occurred."
      };
    }
  },

  /**
   * Existing methods (preserved for compatibility)
   */
  async optimizeHeadline(content: string): Promise<OptimizeHeadlineResponse> {
    if (!content || content.trim().length < 5) {
      return {
        success: false,
        content: content,
        error: "Headline too short to optimize."
      };
    }

    try {
      const response = await fetchApi<any>("/ai/optimize-headline", {
        method: "POST",
        body: JSON.stringify({ content })
      });

      if (response?.success) {
        return {
          success: true,
          content: response.content || content,
          options: response.options
        };
      } else {
        return {
          success: false,
          content: content,
          error: response?.error || "Failed to optimize headline."
        };
      }
    } catch (error: any) {
      console.error("Headline optimization failed:", error);
      return {
        success: false,
        content: content,
        error: error.message || "Network error occurred."
      };
    }
  },

  async validateContent(title: string, content: string): Promise<ValidateContentResponse> {
    if ((!title || title.trim().length < 3) && (!content || content.trim().length < 20)) {
      return {
        success: false,
        content: content,
        error: "Title and content too short to validate."
      };
    }

    try {
      const response = await fetchApi<any>("/ai/validate-content", {
        method: "POST",
        body: JSON.stringify({ title, content })
      });

      if (response?.success) {
        return {
          success: true,
          content: response.content || content,
          scores: response.scores,
          notes: response.notes
        };
      } else {
        return {
          success: false,
          content: content,
          error: response?.error || "Failed to validate content."
        };
      }
    } catch (error: any) {
      console.error("Content validation failed:", error);
      return {
        success: false,
        content: content,
        error: error.message || "Network error occurred."
      };
    }
  },

  async fixGrammar(content: string): Promise<AIResponse> {
    if (!content || content.trim().length < 10) {
      return {
        success: false,
        content: content,
        error: "Content too short to fix."
      };
    }

    try {
      const response = await fetchApi<any>("/ai/fix-grammar", {
        method: "POST",
        body: JSON.stringify({ content })
      });

      if (response?.success) {
        return {
          success: true,
          content: response.content || content,
          data: response.data
        };
      } else {
        return {
          success: false,
          content: content,
          error: response?.error || "Failed to fix grammar."
        };
      }
    } catch (error: any) {
      return {
        success: false,
        content: content,
        error: error.message || "Network error occurred."
      };
    }
  }
};
