import { blogApi } from './api';

/**
 * AI Service for content enhancement
 * This service provides methods to enhance blog and question content using AI.
 * Integrates with backend API that uses Gemini/OpenAI for intelligent processing.
 */

export interface AIResponse {
  success: boolean;
  content: string;
  error?: string;
  data?: any;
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

export const aiService = {
  /**
   * Enhances the providing content using AI.
   * Calls the backend API endpoint for content enhancement.
   */
  async enhanceContent(content: string, type: 'blog' | 'question'): Promise<AIResponse> {
    if (!content || content.trim().length < 10) {
      return {
        success: false,
        content: content,
        error: "Content too short to enhance."
      };
    }

    try {
      console.log(`[AI] Enhancing ${type} content...`);
      // Default to professional tone for now, could be made configurable
      const response = await blogApi.enhanceContent(content, 'professional');
      
      return {
        success: response.success,
        content: response.data?.content || content,
        error: response.success ? undefined : (response.message || "Failed to enhance content"),
        data: response.data
      };
    } catch (error: any) {
      return {
        success: false,
        content: content,
        error: error.message || "Failed to connect to AI service"
      };
    }
  },

  /**
   * Optimizes headlines for maximum engagement using AI.
   */
  async optimizeHeadline(title: string, content: string): Promise<OptimizeHeadlineResponse> {
    if (!title) {
      return {
        success: false,
        content: '',
        error: "Title is required"
      };
    }

    try {
      console.log(`[AI] Optimizing headline...`);
      const response = await blogApi.optimizeHeadline(title, content);

      return {
        success: response.success,
        content: response.data?.options?.[0]?.headline || title,
        options: response.data?.options || [],
        error: response.success ? undefined : (response.message || "Failed to optimize headline")
      };
    } catch (error: any) {
      return {
        success: false,
        content: title,
        error: error.message || "Failed to optimize headline"
      };
    }
  },

  /**
   * Fixes grammar and spelling errors using AI.
   */
  async fixGrammar(content: string): Promise<AIResponse> {
    if (!content || content.trim().length < 10) {
      return {
        success: false,
        content: content,
        error: "Content too short to correct."
      };
    }

    try {
      console.log(`[AI] Fixing grammar...`);
      const response = await blogApi.fixGrammar(content);

      return {
        success: response.success,
        content: response.data?.content || content,
        error: response.success ? undefined : (response.message || "Failed to fix grammar")
      };
    } catch (error: any) {
      return {
        success: false,
        content: content,
        error: error.message || "Failed to fix grammar"
      };
    }
  },

  /**
   * Validates content for originality and value using AI.
   */
  async validateContent(title: string, content: string): Promise<ValidateContentResponse> {
    if (!title || !content) {
      return {
        success: false,
        content: '',
        error: "Title and content are required"
      };
    }

    try {
      console.log(`[AI] Validating content...`);
      const response = await blogApi.validateContent(content);

      return {
        success: response.success,
        content: '',
        scores: response.data?.scores || { originality: 0, value: 0, engagement: 0 },
        notes: response.data?.notes || response.message || "",
        error: response.success ? undefined : (response.message || "Failed to validate content")
      };
    } catch (error: any) {
      return {
        success: false,
        content: '',
        error: error.message || "Failed to validate content"
      };
    }
  }
};

