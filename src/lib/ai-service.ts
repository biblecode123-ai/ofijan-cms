/**
 * AI Service for content enhancement
 * This service provides methods to enhance blog and question content using AI.
 * Future implementation: Integrate with Google Gemini API using an API key.
 */

export interface AIResponse {
  success: boolean;
  content: string;
  error?: string;
}

export const aiService = {
  /**
   * Enhances the providing content using AI.
   * Currently uses a sophisticated prompt-based mock if no API key is set.
   */
  async enhanceContent(content: string, type: 'blog' | 'question'): Promise<AIResponse> {
    const apiKey = typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_GEMINI_API_KEY : null;

    if (!content || content.trim().length < 10) {
      return {
        success: false,
        content: content,
        error: "Content too short to enhance."
      };
    }

    try {
      // If we had a real integration, it would look like this:
      /*
      if (apiKey) {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `Enhance this ${type} content to be more engaging and professional: ${content}` }] }]
          })
        });
        const data = await response.json();
        return { success: true, content: data.candidates[0].content.parts[0].text };
      }
      */

      // SOPHISTICATED MOCK LOGIC for demonstration
      // In a real environment, you'd call a completions API.
      
      console.log(`[AI] Enhancing ${type} content...`);
      
      // Simulate network delay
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
