import { NextRequest, NextResponse } from 'next/server';
import { callAI, parseAIJSON, fetchAISettings } from '@/lib/server-ai';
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

const DEFAULT_EXTRACTION_PROMPT = `You are an expert exam question extractor. Extract exam questions from the provided text chunk.

Return a JSON object with this exact structure:
{
  "questions": [
    {
      "question_text": "The question text",
      "question_type": "multiple_choice" | "true_false" | "short_answer" | "essay",
      "options": ["A", "B", "C", "D"] | null,
      "correct_answer": "The correct answer",
      "difficulty": "easy" | "medium" | "hard",
      "explanation": "Why this answer is correct",
      "topic": "Detected topic"
    }
  ]
}

Rules:
- Extract questions that are clearly present in the text
- If no questions found, return {"questions": []}
- Ensure valid JSON output
- Each question must have question_text and correct_answer`;

const DEFAULT_GENERATION_PROMPT = `You are an expert exam question generator. Generate high-quality exam questions from the provided educational content.

Return a JSON object with this exact structure:
{
  "questions": [
    {
      "question_text": "The question text",
      "question_type": "multiple_choice" | "true_false" | "short_answer",
      "options": ["A", "B", "C", "D"] | null,
      "correct_answer": "The correct answer",
      "difficulty": "easy" | "medium" | "hard",
      "explanation": "Why this answer is correct",
      "topic": "Detected topic"
    }
  ]
}

Rules:
- Generate questions of mixed difficulty levels
- Ensure questions are factually accurate based on the content
- For multiple_choice, provide exactly 4 options
- For true_false, options should be ["True", "False"]
- For short_answer, options should be null
- Ensure valid JSON output`;

// Background processing function
async function processDocumentAsync(id: number, document: any) {
  try {
    const config = document.config || {};
    const extractedText = document.extracted_text || '';
    
    if (!extractedText) {
      throw new Error('No extracted text found in document');
    }

    // Load AI settings (prompts, model, keys, etc.)
    const aiSettings = await fetchAISettings();
    const extractionPrompt = aiSettings.ai_extraction_prompt || DEFAULT_EXTRACTION_PROMPT;
    const generationPrompt = aiSettings.ai_generation_prompt || DEFAULT_GENERATION_PROMPT;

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
    const allExtractedQuestions: any[] = [];
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      
      document.current_chunk = i + 1;
      document.progress = 30 + Math.floor((i / chunks.length) * 50);
      aiImportStorage.set(id, document);

      try {
        // Extract questions from chunk using AI directly
        const response = await callAI(
          [
            { role: "system", content: extractionPrompt },
            { role: "user", content: `Extract exam questions from this text chunk (#${i + 1}):\n\n${chunk.text}` },
          ],
          { temperature: 0.2, max_tokens: 4096 }
        );

        const parsed = parseAIJSON(response.content);
        if (parsed?.questions && Array.isArray(parsed.questions)) {
          allExtractedQuestions.push(
            ...parsed.questions.map((q: any) => ({
              ...q,
              source: 'extraction',
              chunk_number: i + 1,
            }))
          );
        }
      } catch (chunkError: any) {
        console.error(`Chunk ${i + 1} processing error:`, chunkError.message);
        // Continue with other chunks
      }

      // Small delay to avoid rate limiting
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

      try {
        const questionCount = config.question_count || 10;
        const response = await callAI(
          [
            { role: "system", content: generationPrompt },
            {
              role: "user",
              content: `Generate ${questionCount} exam questions from this educational content:\n\n${extractedText.substring(0, 8000)}`,
            },
          ],
          { temperature: 0.3, max_tokens: 4096 }
        );

        const parsed = parseAIJSON(response.content);
        if (parsed?.questions && Array.isArray(parsed.questions)) {
          allExtractedQuestions.push(
            ...parsed.questions.map((q: any) => ({
              ...q,
              source: 'generated',
            }))
          );
        }
      } catch (genError: any) {
        console.error('Question generation error:', genError.message);
        // Continue - extraction results are still valid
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
