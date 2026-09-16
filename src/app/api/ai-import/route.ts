import { NextRequest, NextResponse } from 'next/server';

// GET /api/ai-import - Get all AI import documents
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const page = parseInt(searchParams.get('page') || '1');
    const per_page = parseInt(searchParams.get('per_page') || '10');
    const status = searchParams.get('status');
    const search = searchParams.get('search');

    // TODO: Implement database query to fetch documents
    // For now, return empty response
    const response = {
      data: [],
      current_page: page,
      last_page: 1,
      total: 0,
      per_page: per_page
    };

    return NextResponse.json(response);
  } catch (error: any) {
    console.error('Error fetching AI import documents:', error);
    return NextResponse.json(
      { error: 'Failed to fetch documents', message: error.message },
      { status: 500 }
    );
  }
}
