import { NextRequest, NextResponse } from 'next/server';
import { aiImportStorage } from '@/lib/ai-import-storage';

// POST /api/ai-import/[id]/import - Import extracted questions to database
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: idParam } = await params;
    const id = parseInt(idParam);
    const body = await request.json();
    
    if (isNaN(id)) {
      return NextResponse.json(
        { error: 'Invalid document ID' },
        { status: 400 }
      );
    }

    // Fetch document from in-memory storage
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

    // Get selected questions from request body
    const selectedQuestionIndices = body.selectedIndices || [];
    const extractedQuestions = document.extracted_questions || [];
    
    // Filter questions based on selection
    const questionsToImport = selectedQuestionIndices.length > 0
      ? selectedQuestionIndices.map((index: number) => extractedQuestions[index]).filter(Boolean)
      : extractedQuestions;

    // TODO: Import questions to database
    // 1. Create question records using questionApi
    // 2. Create option records using questionOptionApi
    // 3. Link to topics/exams using examQuestionApi
    // 4. Update document status to 'imported'

    const result = {
      imported: questionsToImport.length,
      failed: 0,
      errors: []
    };

    // Update document status
    document.status = 'imported';
    document.questions_imported = questionsToImport.length;
    document.updated_at = new Date().toISOString();
    aiImportStorage.set(id, document);

    return NextResponse.json(result);
  } catch (error: any) {
    console.error('Error importing questions:', error);
    return NextResponse.json(
      { error: 'Failed to import questions', message: error.message },
      { status: 500 }
    );
  }
}
