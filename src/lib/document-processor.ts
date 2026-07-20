import { PDFParse } from 'pdf-parse';
import mammoth from 'mammoth';

export interface ExtractedText {
  text: string;
  pages: number;
  metadata?: {
    title?: string;
    author?: string;
    subject?: string;
  };
}

export class DocumentProcessor {
  /**
   * Extract text from PDF file
   */
  static async extractFromPDF(buffer: Buffer): Promise<ExtractedText> {
    try {
      const parser = new PDFParse({ data: buffer });
      const textResult = await parser.getText();
      const info = await parser.getInfo();
      
      return {
        text: textResult.text,
        pages: info?.total ?? 0,
        metadata: {
          title: info?.info?.Title ?? info?.metadata?.title,
          author: info?.info?.Author ?? info?.metadata?.creator,
          subject: info?.info?.Subject ?? info?.metadata?.subject
        }
      };
    } catch (error: any) {
      console.error('Error extracting text from PDF:', error);
      throw new Error(`PDF extraction failed: ${error.message}`);
    }
  }

  /**
   * Extract text from DOCX file
   */
  static async extractFromDOCX(buffer: Buffer): Promise<ExtractedText> {
    try {
      const result = await mammoth.extractRawText({ buffer });
      
      // Estimate pages (rough approximation: 300 words per page)
      const wordCount = result.value.split(/\s+/).length;
      const estimatedPages = Math.ceil(wordCount / 300);
      
      return {
        text: result.value,
        pages: estimatedPages,
        metadata: {}
      };
    } catch (error: any) {
      console.error('Error extracting text from DOCX:', error);
      throw new Error(`DOCX extraction failed: ${error.message}`);
    }
  }

  /**
   * Extract text from TXT file
   */
  static async extractFromTXT(buffer: Buffer): Promise<ExtractedText> {
    try {
      const text = buffer.toString('utf-8');
      
      // Estimate pages
      const wordCount = text.split(/\s+/).length;
      const estimatedPages = Math.ceil(wordCount / 300);
      
      return {
        text,
        pages: estimatedPages,
        metadata: {}
      };
    } catch (error: any) {
      console.error('Error extracting text from TXT:', error);
      throw new Error(`TXT extraction failed: ${error.message}`);
    }
  }

  /**
   * Extract text from file based on type
   */
  static async extractFromFile(buffer: Buffer, fileType: string, fileName: string): Promise<ExtractedText> {
    const extension = fileName.split('.').pop()?.toLowerCase() || '';
    
    switch (extension) {
      case 'pdf':
        return this.extractFromPDF(buffer);
      case 'docx':
        return this.extractFromDOCX(buffer);
      case 'doc':
        // For .doc files, we might need a different library
        // For now, treat as error or try DOCX extraction
        throw new Error('Legacy .doc files are not yet supported. Please convert to .docx or PDF.');
      case 'txt':
        return this.extractFromTXT(buffer);
      default:
        throw new Error(`Unsupported file type: ${extension}`);
    }
  }

  /**
   * Split text into chunks for AI processing
   */
  static splitIntoChunks(text: string, chunkSize: number = 2000, overlap: number = 200): Array<{
    id: number;
    text: string;
    startPage?: number;
    endPage?: number;
  }> {
    const chunks: Array<{
      id: number;
      text: string;
      startPage?: number;
      endPage?: number;
    }> = [];
    
    const sentences = text.split(/(?<=[.!?])\s+/);
    let currentChunk = '';
    let chunkIndex = 0;
    
    for (const sentence of sentences) {
      if ((currentChunk + sentence).length > chunkSize) {
        if (currentChunk.trim()) {
          chunks.push({
            id: chunkIndex,
            text: currentChunk.trim()
          });
          chunkIndex++;
        }
        // Keep overlap from previous chunk
        const words = currentChunk.split(' ');
        const overlapWords = words.slice(-Math.floor(overlap / 5)); // Rough overlap estimation
        currentChunk = overlapWords.join(' ') + ' ' + sentence;
      } else {
        currentChunk += sentence + ' ';
      }
    }
    
    // Add final chunk
    if (currentChunk.trim()) {
      chunks.push({
        id: chunkIndex,
        text: currentChunk.trim()
      });
    }
    
    return chunks;
  }

  /**
   * Clean and normalize extracted text
   */
  static cleanText(text: string): string {
    return text
      .replace(/\s+/g, ' ') // Normalize whitespace
      .replace(/\n\s*\n/g, '\n\n') // Normalize line breaks
      .replace(/[^\x20-\x7E\n]/g, '') // Remove non-ASCII characters (optional)
      .trim();
  }
}
