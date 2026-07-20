import { NextRequest, NextResponse } from 'next/server';
import { aiService } from '@/lib/ai-service';
import { aiImportStorage } from '@/lib/ai-import-storage';

// POST /api/ai-import/[id]/process - Start processing document
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: idParam } = await params;
    const id = parseInt(idParam);
    
    if (isNaN(id)) {
      return NextResponse.json(
        { error: 'Invalid document ID' },
        { status: 400 }
      );
    }

    // Get document from shared storage
    const document = aiImportStorage.get(id);
    if (!document) {
      return NextResponse.json(
        { error: 'Document not found' },
        { status: 404 }
      );
    }

    // Update status to processing
    document.status = 'processing';
    document.progress = 10;
    document.updated_at = new Date().toISOString();
    aiImportStorage.set(id, document);

    // Start background processing (non-blocking)
    processDocumentAsync(id, document).catch(error => {
      console.error('Background processing error:', error);
      document.status = 'failed';
      document.errors = [error.message];
      document.updated_at = new Date().toISOString();
      aiImportStorage.set(id, document);
    });

    return NextResponse.json(document);
  } catch (error: any) {
    console.error('Error starting processing:', error);
    return NextResponse.json(
      { error: 'Failed to start processing', message: error.message },
      { status: 500 }
    );
  }
}

// Background processing function
async function processDocumentAsync(id: number, document: any) {
  try {
    const config = document.config || {};
    const extractedText = document.extracted_text || '';
    
    if (!extractedText) {
      throw new Error('No extracted text found in document');
    }

    // Update progress
    document.progress = 20;
    document.status = 'extracting';
    aiImportStorage.set(id, document);

    // Split text into chunks
    const chunkSize = config.chunk_size || 2000;
    const chunks = splitIntoChunks(extractedText, chunkSize);
    document.total_chunks = chunks.length;
    aiImportStorage.set(id, document);

    // Process each chunk
    const allExtractedQuestions = [];
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      
      document.current_chunk = i + 1;
      document.progress = 30 + Math.floor((i / chunks.length) * 50);
      aiImportStorage.set(id, document);

      // Process chunk with AI
      const aiResponse = await aiService.processChunk(
        chunk.text,
        i + 1,
        config,
        { type: 'admin', userRole: 'encoder', subject: config.topic }
      );

      if (aiResponse.success && aiResponse.data) {
        allExtractedQuestions.push(...(aiResponse.data.questions || []));
      }

      // Small delay to avoid overwhelming the AI service
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    // Update document with extracted questions
    document.status = 'processing';
    document.progress = 85;
    document.questions_found = allExtractedQuestions.length;
    document.extracted_questions = allExtractedQuestions;
    aiImportStorage.set(id, document);

    // If generate_from_content is enabled, generate additional questions
    if (config.generate_from_content) {
      document.status = 'generating';
      document.progress = 90;
      aiImportStorage.set(id, document);

      const generateResponse = await aiService.generateQuestionsFromMaterial(
        extractedText,
        {
          count: config.question_count || 10,
          questionTypes: config.question_types || ['multiple_choice', 'true_false'],
          difficulty: config.difficulty || 'mixed',
          topic: config.topic,
          includeExplanations: config.generate_explanation ?? true
        },
        { type: 'admin', userRole: 'encoder', subject: config.topic }
      );

      if (generateResponse.success && generateResponse.data) {
        allExtractedQuestions.push(...(generateResponse.data.questions || []));
      }
    }

    // Finalize
    document.status = 'processed';
    document.progress = 100;
    document.questions_found = allExtractedQuestions.length;
    document.extracted_questions = allExtractedQuestions;
    document.updated_at = new Date().toISOString();
    aiImportStorage.set(id, document);

  } catch (error: any) {
    console.error('Processing error:', error);
    document.status = 'failed';
    document.errors = [error.message];
    document.updated_at = new Date().toISOString();
    aiImportStorage.set(id, document);
  }
}

// Helper function to split text into chunks
function splitIntoChunks(text: string, chunkSize: number): Array<{ id: number; text: string }> {
  const chunks: Array<{ id: number; text: string }> = [];
  const sentences = text.split(/(?<=[.!?])\s+/);
  let currentChunk = '';
  let chunkIndex = 0;

  for (const sentence of sentences) {
    if ((currentChunk + sentence).length > chunkSize) {
      if (currentChunk.trim()) {
        chunks.push({ id: chunkIndex, text: currentChunk.trim() });
        chunkIndex++;
      }
      currentChunk = sentence + ' ';
    } else {
      currentChunk += sentence + ' ';
    }
  }

  if (currentChunk.trim()) {
    chunks.push({ id: chunkIndex, text: currentChunk.trim() });
  }

  return chunks;
}
