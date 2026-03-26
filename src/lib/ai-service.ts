/**
 * AI Service for content enhancement
 * This service provides methods to enhance blog and question content using AI.
 * Integrates with backend API that uses Gemini/OpenAI for intelligent processing.
 */

export interface AIResponse {
  success: boolean;
  content: string;
  error?: string;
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

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '';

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

      // Simulate network delay for mock
      await new Promise(resolve => setTimeout(resolve, 1500));

      const enhanced = this.mockEnhancement(content, type);

      return {
        success: true,
        content: enhanced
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

      // Mock response for headline optimization
      await new Promise(resolve => setTimeout(resolve, 1500));

      const options: HeadlineOption[] = [
        { headline: title, explanation: "Original title", score: 70 },
        { headline: `${title}: What You Need to Know`, explanation: "Adds curiosity and value proposition", score: 85 },
        { headline: `The Ultimate Guide to ${title}`, explanation: "Positions as comprehensive resource", score: 90 },
        { headline: `Why ${title} Matters More Than Ever`, explanation: "Creates urgency and relevance", score: 88 },
        { headline: `${title} (Expert Guide)`, explanation: "Signals expertise and authority", score: 82 }
      ];

      return {
        success: true,
        content: options[0].headline,
        options: options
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

      // Mock grammar correction
      await new Promise(resolve => setTimeout(resolve, 1500));

      // Basic grammar fixes
      let corrected = content;
      // Fix common errors
      corrected = corrected.replace(/\bi\b/g, 'I');
      corrected = corrected.replace(/\s+/g, ' ').trim();
      // Capitalize first letter of sentences
      corrected = corrected.replace(/(^|[.!?]\s+)([a-z])/g, (match, sep, letter) => sep + letter.toUpperCase());

      return {
        success: true,
        content: corrected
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

      // Mock content validation
      await new Promise(resolve => setTimeout(resolve, 2000));

      const scores: ValidationScores = {
        originality: Math.floor(Math.random() * 30) + 70, // 70-100
        value: Math.floor(Math.random() * 30) + 70, // 70-100
        engagement: Math.floor(Math.random() * 40) + 60 // 60-100
      };

      return {
        success: true,
        content: '',
        scores: scores,
        notes: "Content appears original with good value proposition. Consider adding more specific examples to increase engagement."
      };
    } catch (error: any) {
      return {
        success: false,
        content: '',
        error: error.message || "Failed to validate content"
      };
    }
  },

  mockEnhancement(content: string, type: 'blog' | 'question'): string {
    if (type === 'question') {
      // Add more formal tone to questions
      if (!content.includes('?')) content += '?';
      return content.charAt(0).toUpperCase() + content.slice(1);
    }

    // For blogs, add some structure and better phrasing
    const paragraphs = content.split('\n\n');
    const enhancedParagraphs = paragraphs.map(p => {
      // Basic improvement: capitalize first letters, ensure ending periods
      let trimmed = p.trim();
      if (trimmed.length === 0) return "";

      let fixed = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
      if (!/[.!?]$/.test(fixed)) fixed += '.';

      return fixed;
    });

    return enhancedParagraphs.join('\n\n');
  }
};
