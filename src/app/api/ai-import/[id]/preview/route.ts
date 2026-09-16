import { NextRequest, NextResponse } from 'next/server';
import { aiImportStorage } from '@/lib/ai-import-storage';

// GET /api/ai-import/[id]/preview - Get preview of extracted questions
export async function GET(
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

    // Fetch document from shared storage
    const document = aiImportStorage.get(id);
    if (!document) {
      return NextResponse.json(
        { error: 'Document not found' },
        { status: 404 }
      );
    }

    // Check if document has been processed
    if (document.status !== 'processed') {
      return NextResponse.json(
        { error: 'Document not yet processed', status: document.status },
        { status: 400 }
      );
    }

    // Extract questions from document
    const extractedQuestions = document.extracted_questions || [];
    
    // Calculate summary
    const summary = {
      total: extractedQuestions.length,
      valid: extractedQuestions.filter((q: any) => q.question_text && q.question_text.trim()).length,
      duplicates: 0 // TODO: Implement duplicate detection
    };

    const preview = {
      summary,
      questions: extractedQuestions
    };

    return NextResponse.json(preview);
  } catch (error: any) {
    console.error('Error fetching preview:', error);
    return NextResponse.json(
      { error: 'Failed to fetch preview', message: error.message },
      { status: 500 }
    );
  }
}
