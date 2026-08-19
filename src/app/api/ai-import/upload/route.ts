import { NextRequest, NextResponse } from 'next/server';
import { DocumentProcessor } from '@/lib/document-processor';
import { aiImportStorage } from '@/lib/ai-import-storage';
import os from 'os';
import path from 'path';
import { writeFile, mkdir } from 'fs/promises';
import { existsSync } from 'fs';

// POST /api/ai-import/upload - Upload document for AI processing
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const config = formData.get('config') as string;

    if (!file) {
      return NextResponse.json(
        { error: 'No file provided' },
        { status: 400 }
      );
    }

    // Validate file type
    const allowedTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/msword', 'text/plain'];
    if (!allowedTypes.includes(file.type) && !file.name.endsWith('.pdf') && !file.name.endsWith('.docx') && !file.name.endsWith('.doc') && !file.name.endsWith('.txt')) {
      return NextResponse.json(
        { error: 'Invalid file type. Only PDF, DOCX, DOC, and TXT files are allowed.' },
        { status: 400 }
      );
    }

    // Read file into buffer
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Try to save file to disk (use temp dir on serverless, public dir locally)
    let filepath = '';
    try {
      const isServerless = !!process.env.VERCEL || !!process.env.AWS_LAMBDA_FUNCTION_NAME;
      const uploadDir = isServerless
        ? path.join(os.tmpdir(), 'ai-import')
        : path.join(process.cwd(), 'public', 'uploads', 'ai-import');
      if (!existsSync(uploadDir)) {
        await mkdir(uploadDir, { recursive: true });
      }
      filepath = path.join(uploadDir, `${Date.now()}-${file.name}`);
      await writeFile(filepath, buffer);
    } catch (fsError) {
      console.warn('[AI Import] Could not save file to disk (serverless?):', (fsError as Error).message);
      // Continue without saving - text extraction works from the buffer
    }

    // Extract text from document
    let extractedText;
    try {
      extractedText = await DocumentProcessor.extractFromFile(buffer, file.type, file.name);
    } catch (extractError: any) {
      console.error('Error extracting text:', extractError);
      return NextResponse.json(
        { error: 'Failed to extract text from document', message: extractError.message },
        { status: 400 }
      );
    }

    // Clean the extracted text
    const cleanedText = DocumentProcessor.cleanText(extractedText.text);

    // Parse config
    let parsedConfig = {};
    if (config) {
      try {
        parsedConfig = JSON.parse(config);
      } catch (e) {
        console.error('Error parsing config:', e);
      }
    }

    // Split text into chunks based on config or default
    const chunkSize = (parsedConfig as any).chunk_size || 2000;
    const chunks = DocumentProcessor.splitIntoChunks(cleanedText, chunkSize);

    // TODO: Save document record to database
    const documentId = Math.floor(Math.random() * 1000000); // Temporary ID
    const documentRecord = {
      id: documentId,
      original_name: file.name,
      file_path: filepath,
      size: file.size,
      size_formatted: `${(file.size / 1024 / 1024).toFixed(2)} MB`,
      file_type: file.type,
      config: parsedConfig,
      extracted_text: cleanedText,
      status: 'extracted',
      total_pages: extractedText.pages,
      total_chunks: chunks.length,
      questions_found: 0,
      questions_imported: 0,
      progress: 20, // 20% progress after extraction
      metadata: extractedText.metadata,
      chunks: chunks.map((chunk, index) => ({
        id: index,
        chunk_number: index + 1,
        text: chunk.text,
        status: 'waiting'
      })),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    // Store in shared storage for processing
    aiImportStorage.set(documentId, documentRecord);

    return NextResponse.json(documentRecord);
  } catch (error: any) {
    console.error('Error uploading document:', error);
    return NextResponse.json(
      { error: 'Failed to upload document', message: error.message },
      { status: 500 }
    );
  }
}
