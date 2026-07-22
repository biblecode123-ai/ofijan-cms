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
    'https://ofijan.barakaagroplc.com/api/v1'; // Default to production backend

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
  type: "exam" | "question" | "admin" | "student" | "general";
  userId?: number;
  userRole?: "admin" | "encoder" | "teacher" | "student";
  subject?: string;
  difficulty?: string;
  metadata?: Record<string, any>;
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
  async enhanceContent(content: string, type: 'question', context?: AIContext): Promise<AIResponse> {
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
   * Extract existing questions from document content
   */
  async extractQuestionsFromDocument(content: string, config?: {
    extractExisting?: boolean;
    generateFromContent?: boolean;
    questionTypes?: string[];
    difficulty?: string;
  }, context?: AIContext): Promise<AIResponse> {
    try {
      const response = await fetchApi<any>("/ai/extract-questions", {
        method: "POST",
        body: JSON.stringify({
          content,
          config: {
            extractExisting: config?.extractExisting ?? true,
            generateFromContent: config?.generateFromContent ?? true,
            questionTypes: config?.questionTypes || ['multiple_choice', 'true_false', 'short_answer'],
            difficulty: config?.difficulty || 'mixed'
          },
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
          content: response.content || "",
          data: response.data // Array of extracted questions
        };
      } else {
        return {
          success: false,
          content: "",
          error: response?.error || "Failed to extract questions from document."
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
   * Generate questions from study material
   */
  async generateQuestionsFromMaterial(content: string, config?: {
    count?: number;
    questionTypes?: string[];
    difficulty?: string;
    topic?: string;
    includeExplanations?: boolean;
  }, context?: AIContext): Promise<AIResponse> {
    try {
      const response = await fetchApi<any>("/ai/generate-questions", {
        method: "POST",
        body: JSON.stringify({
          content,
          config: {
            count: config?.count || 10,
            questionTypes: config?.questionTypes || ['multiple_choice', 'true_false', 'short_answer'],
            difficulty: config?.difficulty || 'mixed',
            topic: config?.topic,
            includeExplanations: config?.includeExplanations ?? true
          },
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
          content: response.content || "",
          data: response.data // Array of generated questions
        };
      } else {
        return {
          success: false,
          content: "",
          error: response?.error || "Failed to generate questions from material."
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
   * Process document chunk for question extraction
   */
  async processChunk(chunk: string, chunkNumber: number, config?: any, context?: AIContext): Promise<AIResponse> {
    try {
      const response = await fetchApi<any>("/ai/process-chunk", {
        method: "POST",
        body: JSON.stringify({
          chunk,
          chunkNumber,
          config,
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
          content: response.content || "",
          data: response.data // Extracted questions from this chunk
        };
      } else {
        return {
          success: false,
          content: "",
          error: response?.error || "Failed to process chunk."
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
};
